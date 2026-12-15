/* Captain Nova Konuşma Atölyesi: Gemini Live protokolü (çıplak WebSocket, SDK yok).
   Tarayıcıda window.GulceCanli, Node'da module.exports (scripts/test-konusma.mjs ve gerçek bağlantı denemesi
   aynı kodu kullanır).

   Belgeler (resmî): ai.google.dev/gemini-api/docs/live-guide, live-api/ephemeral-tokens, live-api/session-management,
   ai.google.dev/api/live. Kısaca:
   - Kısa ömürlü token (auth_tokens/...) yalnız v1beta'da ve "BidiGenerateContentConstrained" ucunda,
     access_token sorgu parametresiyle kullanılır.
   - İlk mesaj {setup}; sunucu {setupComplete} der. Ses: realtimeInput.audio {data: base64, mimeType: "audio/pcm;rate=16000"}
     (16-bit PCM, 16 kHz, little-endian). Model sesi serverContent.modelTurn.parts[].inlineData (24 kHz 16-bit PCM).
   - Araya girme: sunucu tarafı ses etkinliği algılama (VAD) Gülce'nin konuşmasını görünce üretimi keser,
     serverContent.interrupted gelir; çalınmayı bekleyen ses atılır.
   - Bağlantı ~10 dakikada kapanır (önce goAway {timeLeft}). sessionResumption açıkken sunucu
     sessionResumptionUpdate {newHandle, resumable} yollar; yeni bağlantının setup'ına handle verilince konuşma
     kaldığı yerden sürer. Belgeye göre aynı token (uses: 1 olsa da) expireTime içinde yeniden bağlanmak için
     kullanılabilir; yine de olmazsa getToken() ile yeni token alınır. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceCanli = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var HOST = "wss://generativelanguage.googleapis.com";
  var GIRIS_HIZI = 16000, CIKIS_HIZI = 24000;
  var GIRIS_MIME = "audio/pcm;rate=16000";

  /* Süre: günlük sınır Worker'da (konusma-worker, KV). Token isteği o günün kalan süresini (kalanSn) söyler;
     istemci geri sayar, 2 dk kala modele veda notu yollar, süre bitince kapatır. Token'ın ömrü kalan + 1 dk olduğundan
     istemci kapatmasa da Gemini keser.
     Sessizlik: Gülce 2 dk hiç konuşmazsa (girişte ses etkinliği yok) model "Are you still there?" diye sorar,
     sonraki 1 dk da sessizse oturum kapanır. Sayaç: bağlıyken dakikada bir Worker'a kullanılan süre bildirilir. */
  var SURE = { veda: 120, vedaEnErken: 15, sessizSor: 120, sessizKapat: 60, sayac: 60, sonPay: 15 };
  /* kalanBas: oturum başındaki kalan saniye, gecen: oturumda geçen saniye */
  function sureDurumu(kalanBas, gecen) {
    gecen = Math.max(0, gecen || 0);
    var kalan = Math.max(0, (Number(kalanBas) || 0) - gecen);
    return { gecen: gecen, kalan: kalan, veda: kalan <= SURE.veda && gecen >= SURE.vedaEnErken, bitti: kalan <= 0 };
  }
  /* son: Gülce'nin son konuştuğu an (ya da oturum başı), soruldu: "still there" notunun gittiği an (yoksa 0); saniye.
     Dönüş: "sor" | "kapat" | null */
  function sessizlik(son, simdi, soruldu) {
    if (soruldu) return simdi - soruldu >= SURE.sessizKapat && simdi - son >= SURE.sessizKapat ? "kapat" : null;
    return simdi - son >= SURE.sessizSor ? "sor" : null;
  }
  /* Bağlantı beklenmedik kapanınca: kalan süre bitmek üzereyse Gemini süre dolduğu için kesmiştir */
  function kapanisNedeni(kalan) { return kalan <= SURE.sonPay ? "sure" : "koptu"; }
  /* Veda notundan sonra modelin vedalaştığı tur (İngilizce; Hikâye atölyesinde Türkçe "hoşça kal", "görüşürüz") */
  function vedaMi(t) {
    t = String(t || "");
    return /\b(good ?bye|bye|see you)\b/i.test(t) || /(^|[^a-zçğıöşü])(hoşça ?kal|görüşürüz|güle güle)/i.test(t.toLocaleLowerCase("tr-TR"));
  }
  function sureYazi(sn) {
    sn = Math.max(0, Math.ceil(sn));
    var m = Math.floor(sn / 60), s = sn % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function wsUrl(token, surum) {
    return HOST + "/ws/google.ai.generativelanguage." + (surum || "v1beta") +
      ".GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(token);
  }

  /* setup mesajı. Alan yerleri SDK'nın (liveConnectConfigToMldev) tel biçimiyle aynı:
     responseModalities ve speechConfig generationConfig içinde, transkripsiyon ve sessionResumption setup'ın kökünde. */
  function setupMesaji(o) {
    o = o || {};
    var s = {
      model: o.model || "models/gemini-4-live",
      generationConfig: { responseModalities: ["AUDIO"] },
      systemInstruction: { parts: [{ text: String(o.talimat || "") }] },
      realtimeInputConfig: {
        automaticActivityDetection: {
          /* Çocuk düşünürken durur: model hemen atlamasın */
          endOfSpeechSensitivity: "END_SENSITIVITY_LOW",
          silenceDurationMs: 800
        }
      },
      sessionResumption: o.handle ? { handle: o.handle } : {},
      contextWindowCompression: { slidingWindow: {} }
    };
    /* Araçlar (function calling): [{name, description, parameters?, behavior?}] → tools[0].functionDeclarations.
       Ör. sesli okumada sonraki_sayfa: Nova sayfa doğru okununca çağırır, istemci sayfayı geçirir. */
    if (o.araclar && o.araclar.length) s.tools = [{ functionDeclarations: o.araclar }];
    if (o.ses) s.generationConfig.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: o.ses } } };
    if (o.altyazi !== false) { s.inputAudioTranscription = {}; s.outputAudioTranscription = {}; }
    return { setup: s };
  }

  function sesMesaji(b64) { return { realtimeInput: { audio: { data: b64, mimeType: GIRIS_MIME } } }; }
  function sesBittiMesaji() { return { realtimeInput: { audioStreamEnd: true } }; }
  function metinMesaji(t) { return { realtimeInput: { text: String(t) } }; }
  /* Yanıt beklemeyen bağlam notu (ör. sesli okumada yeni sayfanın metni): clientContent, turnComplete: false */
  function bilgiMesaji(t) { return { clientContent: { turns: [{ role: "user", parts: [{ text: String(t) }] }], turnComplete: false } }; }
  /* Araç çağrısının yanıtı: toolResponse.functionResponses[{id, name, response}] */
  function aracYanitMesaji(id, ad, yanit) {
    var r = { name: String(ad || ""), response: yanit || { result: "ok" } };
    if (id) r.id = id;
    return { toolResponse: { functionResponses: [r] } };
  }

  /* Sunucu mesajını sade olaylara çevirir. */
  function coz(m) {
    var o = { ses: [] };
    if (!m || typeof m !== "object") return o;
    if (m.setupComplete) o.hazir = true;
    var sc = m.serverContent;
    if (sc) {
      var parts = (sc.modelTurn && sc.modelTurn.parts) || [];
      parts.forEach(function (p) {
        var d = p && (p.inlineData || p.inline_data);
        if (d && d.data && /^audio\//.test(d.mimeType || d.mime_type || "audio/")) o.ses.push(d.data);
      });
      if (sc.interrupted) o.kesildi = true;
      if (sc.turnComplete) o.turBitti = true;
      if (sc.generationComplete) o.uretimBitti = true;
      if (sc.inputTranscription && sc.inputTranscription.text) o.girisYazi = sc.inputTranscription.text;
      if (sc.outputTranscription && sc.outputTranscription.text) o.cikisYazi = sc.outputTranscription.text;
    }
    /* Araç çağrısı: toolCall.functionCalls[{id, name, args}]; iptal: toolCallCancellation.ids */
    var tc = m.toolCall;
    if (tc && Array.isArray(tc.functionCalls) && tc.functionCalls.length) {
      o.arac = tc.functionCalls.filter(function (f) { return f && f.name; })
        .map(function (f) { return { id: f.id || null, ad: String(f.name), args: f.args || {} }; });
    }
    if (m.toolCallCancellation && Array.isArray(m.toolCallCancellation.ids)) o.aracIptal = m.toolCallCancellation.ids.slice();
    if (m.goAway) o.ayril = sureSn(m.goAway.timeLeft);
    var r = m.sessionResumptionUpdate;
    if (r) o.devam = { handle: r.newHandle || null, resumable: !!r.resumable };
    if (m.error) o.hata = m.error;
    return o;
  }
  /* "8s", "1.5s" ya da {seconds} → saniye */
  function sureSn(v) {
    if (v == null) return 0;
    if (typeof v === "number") return v;
    if (typeof v === "string") return parseFloat(v) || 0;
    if (typeof v === "object") return Number(v.seconds || 0) + Number(v.nanos || 0) / 1e9;
    return 0;
  }

  /* ---------------- ses yardımcıları ---------------- */
  function b64Bayt(bytes) {
    var s = "", N = 0x8000;
    for (var i = 0; i < bytes.length; i += N) s += String.fromCharCode.apply(null, bytes.subarray(i, i + N));
    return btoa(s);
  }
  function baytB64(b64) {
    var s = atob(b64), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  /* Int16 little-endian PCM → Float32 [-1, 1] */
  function pcmFloat(bytes) {
    var n = bytes.length >> 1, out = new Float32Array(n), dv = new DataView(bytes.buffer, bytes.byteOffset, n * 2);
    for (var i = 0; i < n; i++) out[i] = dv.getInt16(i * 2, true) / 32768;
    return out;
  }

  /* ---------------- oturum ---------------- */
  /* Oturum({ getToken: () => Promise<token>, WebSocket, setup: {talimat, model, ses, altyazi, araclar}, surum,
              olay: function(ad, veri) })
     Olaylar: "durum" (baglaniyor | hazir | yeniden | kapandi), "kapandi" (neden), "koptu" ({code, reason}: sunucu kapattı,
              yeniden bağlanma denenecek; token süresi dolunca da gelir), "ses" (base64 PCM 24k), "kesildi", "turBitti",
              "girisYazi", "cikisYazi", "arac" ({id, ad, args}: model bir araç çağırdı, aracYaniti ile yanıtlanır),
              "aracIptal" ([id]), "hata" ({kod, mesaj}), "ham" (her sunucu mesajı, deneme için). */
  function Oturum(o) {
    this.o = o;
    this.WS = o.WebSocket || (typeof WebSocket !== "undefined" ? WebSocket : null);
    this.token = null;
    this.handle = null;
    this.ws = null;
    this.hazir = false;
    this.bitti = false;
    this.deneme = 0;
    this.baglanti = 0;
  }
  Oturum.prototype.olay = function (ad, veri) { if (this.o.olay) try { this.o.olay(ad, veri); } catch (e) {} };

  Oturum.prototype.baslat = function () {
    var self = this;
    this.olay("durum", "baglaniyor");
    return Promise.resolve(this.o.getToken()).then(function (t) { self.token = t; return self._baglan(false); });
  };

  /* yeniden: true ise handle ile devam edilir. Dönüş: setupComplete gelince çözülen söz. */
  Oturum.prototype._baglan = function (yeniden) {
    var self = this, WS = this.WS;
    var no = ++this.baglanti;
    return new Promise(function (coz_, red) {
      var ws, acildi = false, tamam = false;
      try { ws = new WS(wsUrl(self.token, self.o.surum)); }
      catch (e) { red(e); return; }
      ws.binaryType = "arraybuffer";
      var eski = self.ws;
      ws.onopen = function () {
        acildi = true;
        ws.send(JSON.stringify(setupMesaji({
          talimat: self.o.setup.talimat, model: self.o.setup.model, ses: self.o.setup.ses,
          altyazi: self.o.setup.altyazi, araclar: self.o.setup.araclar, handle: yeniden ? self.handle : null
        })));
      };
      ws.onmessage = function (ev) {
        metin(ev.data).then(function (txt) {
          var m; try { m = JSON.parse(txt); } catch (e) { return; }
          self.olay("ham", m);
          var x = coz(m);
          if (x.hazir && !tamam) {
            tamam = true;
            self.ws = ws; self.hazir = true; self.deneme = 0;
            if (eski && eski !== ws) { try { eski.close(1000, "devam"); } catch (e) {} }
            self.olay("durum", "hazir");
            coz_();
          }
          if (ws !== self.ws) return; /* eski bağlantıdan gelen artıklar */
          if (x.devam && x.devam.resumable && x.devam.handle) self.handle = x.devam.handle;
          x.ses.forEach(function (b) { self.olay("ses", b); });
          if (x.kesildi) self.olay("kesildi");
          if (x.girisYazi) self.olay("girisYazi", x.girisYazi);
          if (x.cikisYazi) self.olay("cikisYazi", x.cikisYazi);
          if (x.arac) x.arac.forEach(function (a) { self.olay("arac", a); });
          if (x.aracIptal) self.olay("aracIptal", x.aracIptal);
          if (x.turBitti) self.olay("turBitti");
          if (x.hata) self.olay("hata", { kod: "sunucu", mesaj: JSON.stringify(x.hata) });
          if (x.ayril != null && !self.bitti) self._yenidenBaglan();
        });
      };
      ws.onerror = function () {};
      ws.onclose = function (ev) {
        if (!tamam) {
          red(Object.assign(new Error("baglanti " + (ev && ev.code) + " " + (ev && ev.reason || "")), { code: ev && ev.code, acildi: acildi }));
          return;
        }
        if (ws !== self.ws || self.bitti) return;
        self.hazir = false;
        self.sonKopma = { code: ev && ev.code, reason: (ev && ev.reason) || "" };
        self.olay("koptu", self.sonKopma);
        self._yenidenBaglan();
      };
    });
  };

  /* goAway ya da beklenmedik kapanış: handle ile yeniden bağlan. Önce aynı token, olmazsa yeni token. */
  Oturum.prototype._yenidenBaglan = function () {
    var self = this;
    if (this.bitti || this._baglaniyor) return;
    if (!this.handle) { this.kapat("devam-yok"); return; }
    this._baglaniyor = true;
    this.olay("durum", "yeniden");
    function dene(yeniToken) {
      var p = yeniToken ? Promise.resolve(self.o.getToken()).then(function (t) { self.token = t; }) : Promise.resolve();
      return p.then(function () { return self._baglan(true); });
    }
    dene(false).catch(function () { return dene(true); }).then(function () {
      self._baglaniyor = false;
    }, function (e) {
      self._baglaniyor = false;
      self.olay("hata", { kod: "yeniden", mesaj: String(e && e.message) });
      self.kapat("yeniden-olmadi");
    });
  };

  Oturum.prototype.gonder = function (m) {
    if (!this.hazir || !this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  };
  Oturum.prototype.ses = function (b64) { return this.gonder(sesMesaji(b64)); };
  Oturum.prototype.metin = function (t) { return this.gonder(metinMesaji(t)); };
  Oturum.prototype.bilgi = function (t) { return this.gonder(bilgiMesaji(t)); };
  Oturum.prototype.aracYaniti = function (id, ad, yanit) { return this.gonder(aracYanitMesaji(id, ad, yanit)); };
  Oturum.prototype.sesBitti = function () { return this.gonder(sesBittiMesaji()); };

  Oturum.prototype.kapat = function (neden) {
    if (this.bitti) return;
    this.bitti = true; this.hazir = false;
    try { if (this.ws) this.ws.close(1000, "bitti"); } catch (e) {}
    this.olay("durum", "kapandi");
    this.olay("kapandi", neden || "");
  };

  /* Model bazen araç çağrısını gerçek function call yerine yazıya döker ("<tools><hedef_tamamindex:1 /></tools>").
     aracYazisi(ham, adlar, son): turun ham yazısından etiketleri ayıklar. metin = ekrana gidecek temiz yazı (yarım kalmış
     "<…" etiketi tur bitmeden gösterilmez); cagrilar = etiketlerden çıkan bilinen araç çağrıları [{ad, args}] (ad, adlar
     listesinden; ad ile argüman bitişik yazılmış olabilir). son: tur bitti, bekleyen yarım parça da karar verilir. */
  var ETIKET = /<\/?[A-Za-z_][^<>]{0,200}>/g;
  function aracYazisi(ham, adlar, son) {
    ham = String(ham || "");
    var kes = ham.lastIndexOf("<"), bas = ham;
    if (kes >= 0 && ham.indexOf(">", kes) < 0) {
      var kuyruk = ham.slice(kes);
      if (!son && kuyruk.length <= 200 && /^<\/?[A-Za-z_]*/.test(kuyruk)) bas = ham.slice(0, kes);
      else if (/^<\/?[A-Za-z_]/.test(kuyruk)) bas = ham.slice(0, kes) + (son ? "" : kuyruk);
    }
    var cagrilar = [];
    (bas.match(ETIKET) || []).forEach(function (e) {
      var govde = e.replace(/^<\/?|\/?>$/g, "").trim();
      (adlar || []).forEach(function (ad) {
        if (govde.slice(0, ad.length) !== ad) return;
        var args = {}, re = /([A-Za-z_]+)\s*[:=]\s*"?([^"\s\/,>]+)"?/g, m, kalan = govde.slice(ad.length);
        while ((m = re.exec(kalan))) args[m[1]] = /^-?\d+$/.test(m[2]) ? Number(m[2]) : m[2];
        cagrilar.push({ ad: ad, args: args });
      });
    });
    var temiz = bas.replace(ETIKET, " ").replace(/[ \t]{2,}/g, " ");
    return { metin: temiz, cagrilar: cagrilar };
  }

  function metin(d) {
    if (typeof d === "string") return Promise.resolve(d);
    if (d && typeof d.text === "function") return d.text();
    if (d instanceof ArrayBuffer) return Promise.resolve(new TextDecoder().decode(new Uint8Array(d)));
    if (d && d.buffer) return Promise.resolve(new TextDecoder().decode(d));
    return Promise.resolve(String(d));
  }

  return {
    HOST: HOST, GIRIS_HIZI: GIRIS_HIZI, CIKIS_HIZI: CIKIS_HIZI, GIRIS_MIME: GIRIS_MIME, SURE: SURE,
    sureDurumu: sureDurumu, sureYazi: sureYazi, sessizlik: sessizlik, kapanisNedeni: kapanisNedeni, vedaMi: vedaMi, wsUrl: wsUrl, setupMesaji: setupMesaji,
    sesMesaji: sesMesaji, sesBittiMesaji: sesBittiMesaji, metinMesaji: metinMesaji, bilgiMesaji: bilgiMesaji, aracYanitMesaji: aracYanitMesaji, coz: coz, aracYazisi: aracYazisi,
    b64Bayt: b64Bayt, baytB64: baytB64, pcmFloat: pcmFloat, Oturum: Oturum
  };
});
