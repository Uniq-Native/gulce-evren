/* Captain Nova canlı oturum motoru: Captain Nova Konuşma Atölyesi (konusma/app.js) ve Okuma köşesindeki "Nova ile sesli oku"
   (okuma/app.js) aynı kodu kullanır. Sayfaya özgü olan yalnız talimat, açılış notu ve görünümdür (ui geri çağrıları).
   - Token: konusma-worker (POST /token, Firebase ID token ile). API anahtarı sayfaya gelmez.
   - Protokol: canli.js (çıplak WebSocket), ses: ses-worklet.js (AudioWorklet).
   - Süre: günlük toplam sınır (veli seçer, varsayılan 30 dk) Worker'da sayılır: bağlıyken dakikada bir POST /sayac.
     Token yanıtındaki kalanSn geri sayılır; 2 dk kala modele veda notu gider, süre bitince oturum kapanır.
     Sesli okuma da aynı günlük süreden düşer (aynı Worker, aynı sayaç). ~10 dk'lık bağlantı sınırı canli.js'te
     sessionResumption ile aşılır.
   - Sessizlik: Gülce 2 dk konuşmazsa Nova "Are you still there?" der, 1 dk daha sessizse oturum kapanır.
   - Analiz: analizGonder dökümü (yalnız altyazı metni) POST /analiz ile Worker'a yollar; dönen analiz shared/nova.js ile
     "gulce.nova"ya yazılır (veli raporu, Kelime Kâşifi "Nova'dan tekrar", Nova'nın hafızası). Döküm saklanmaz.
   - Sekme arkaya giderse oturum kapanır (mikrofon arka planda açık kalmasın).
   Kullanım: GulceKapsul.olustur({ worklet, notlar: {veda, sessiz}, kur(s) → Promise<{talimat, acilis, araclar?}>, ui: {...} })
   ui: basliyor(s), durum(d: izin|baglaniyor|dinliyorum|konusuyor|yeniden), yazi(kim: "ben"|"nova", parca), turKapat(),
       arac({id, ad, args}, s) → toolResponse içeriği (araç çağrısı; yanıt istemciden hemen gider),
       kalan(sn, az), duzey(0-1), basladi(s), kalanDegisti(sn, aktif), bitti(neden, s, meta), hata(mesaj) */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceKapsul = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WORKER = "https://gulce-konusma.erkayaemre.workers.dev";
  var ESKI_WORKER_SN = 15 * 60;
  var DOKUM_UST = 38000; /* karakter; Worker 40 KB'tan büyüğünü almaz */

  function olustur(o) {
    var G = window.Gulce, B = window.GulceBulut, C = window.GulceCanli, N = window.GulceNova;
    var ui = o.ui || {};
    var dokumUst = o.dokumUst || DOKUM_UST;
    function cagir(ad) { var f = ui[ad]; if (f) return f.apply(null, Array.prototype.slice.call(arguments, 1)); }

    function girisVar() { return !!(B && B.enabled && B.session() && B.idToken); }

    /* ---------------- Worker ---------------- */
    /* yol: "/token" ...; govde verilirse POST. Dönüş {r, j}. keepalive: sayfa kapanırken de gitsin. */
    function istek(yol, govde, keepalive) {
      return B.idToken().then(function (id) {
        var h = { Authorization: "Bearer " + id };
        if (govde) h["Content-Type"] = "application/json";
        return fetch(WORKER + yol, { method: govde ? "POST" : "GET", headers: h, body: govde ? JSON.stringify(govde) : undefined, cache: "no-store", keepalive: !!keepalive });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; });
      });
    }

    /* Bugün kalan süre (saniye); null: bilinmiyor */
    var kalanSn = null;
    function kalanAyarla(sn) {
      kalanSn = sn == null ? null : Math.max(0, Math.round(sn));
      cagir("kalanDegisti", kalanSn, !!S);
    }
    function durumYukle() {
      if (!girisVar()) return;
      istek("/durum").then(function (x) {
        var d = x.r.ok && x.j && x.j[x.j.ben];
        if (d && typeof d.kalanSn === "number") kalanAyarla(d.kalanSn);
      }).catch(function () {});
    }

    /* Worker'dan tek kullanımlık Gemini token'ı (s: etkin oturum; kalan süre token yanıtından güncellenir) */
    function tokenAl(s) {
      return istek("/token", {}).then(function (x) {
        var j = x.j;
        if (typeof j.kalanSn === "number") { s.kalanBas = j.kalanSn + gecen(s); kalanSn = j.kalanSn; }
        else if (!s.kalanBas) s.kalanBas = ESKI_WORKER_SN; /* kalanSn vermeyen eski Worker: eski 15 dk sınırı */
        if (!x.r.ok || !j.token) { var e = new Error("token " + x.r.status); e.status = x.r.status; e.hata = j.hata; throw e; }
        return j.token;
      });
    }
    function gecen(s) { return s.basladi ? (Date.now() - s.basladi) / 1000 : 0; }

    /* ---------------- oturum ---------------- */
    var S = null; /* etkin oturumun her şeyi */

    function baslat() {
      if (S || !girisVar()) return;
      if (kalanSn === 0) { kalanAyarla(0); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.AudioWorkletNode) {
        cagir("hata", "Bu tarayıcı canlı sesi desteklemiyor. Tablette Chrome ile aç."); return;
      }
      S = { basladi: 0, kalanBas: kalanSn || 0, veda: false, vedaTur: false, turMetni: "", bitti: false,
            dokum: [], son: 0, soruldu: 0, sayacSon: 0, gorunum: "" };
      var s = S;
      cagir("basliyor", s);
      gorunum(s, "izin");
      var ctx;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }); }
      catch (e) { hata("Ses açılamadı. Sayfayı yenileyip tekrar dene."); return; }
      s.ctx = ctx;
      /* baslat() bir dokunuşun içinde çağrılır (Atölye'de düğme, Okuma köşesinde hikâye kartı): ses bağlamı hemen o
         kullanıcı hareketinde açılsın, yoksa tarayıcı sesi engelleyebilir */
      try { var acil = ctx.resume(); if (acil && acil.catch) acil.catch(function () {}); } catch (e) {}
      /* Mikrofon: yankı giderme, gürültü azaltma, otomatik kazanç açık */
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
        .then(function (stream) {
          if (s.bitti) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
          s.stream = stream;
          gorunum(s, "baglaniyor");
          return Promise.all([ctx.audioWorklet.addModule(o.worklet || "ses-worklet.js"), Promise.resolve(o.kur(s)), ctx.resume()]);
        }, function (e) {
          var n = e && e.name;
          if (n === "NotAllowedError" || n === "SecurityError") throw uyar("Mikrofon izni verilmedi. Adres çubuğundaki simgeye dokun → Site settings → Microphone → Allow, sonra tekrar dene.");
          if (n === "NotFoundError" || n === "OverconstrainedError") throw uyar("Mikrofon bulunamadı.");
          throw uyar("Mikrofon açılamadı. Başka bir uygulama kullanıyor olabilir.");
        })
        .then(function (r) {
          if (!r || s.bitti) return;
          s.kurulum = r[1] || {};
          sesKur(s);
          s.o = new C.Oturum({
            getToken: function () { return tokenAl(s); },
            setup: { talimat: s.kurulum.talimat, araclar: s.kurulum.araclar },
            olay: function (ad, v) { olay(s, ad, v); }
          });
          return s.o.baslat();
        })
        .then(function () {
          if (s.bitti || !s.o) return;
          s.basladi = s.son = s.sayacSon = Date.now();
          if (s.kurulum.acilis) s.o.metin(s.kurulum.acilis);
          gorunum(s, "dinliyorum");
          s.saat = setInterval(function () { tik(s); }, 250);
          kilitAl(s);
          cagir("basladi", s);
        })
        .catch(function (e) {
          if (s.bitti) return;
          if (e && e.uyari) { hata(e.message); return; }
          if (e && e.status === 429) { hata(""); kalanAyarla(0); return; }
          if (e && e.status === 401) hata("Giriş süresi dolmuş olabilir. Ana sayfayı açıp tekrar dene.");
          else if (e && e.status) hata("Captain Nova şu an açılamadı (" + e.status + "). Biraz sonra tekrar dene.");
          else if (e && /baglanti/.test(e.message || "")) hata("Captain Nova'ya bağlanılamadı. Biraz sonra tekrar dene.");
          else hata("İnternete bağlanıp tekrar dene.");
        });
    }
    function uyar(m) { var e = new Error(m); e.uyari = true; return e; }
    function gorunum(s, d) { s.gorunum = d; cagir("durum", d); }

    function sesKur(s) {
      var ctx = s.ctx;
      var src = ctx.createMediaStreamSource(s.stream);
      var mic = new AudioWorkletNode(ctx, "mikrofon", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      var sessiz = ctx.createGain(); sessiz.gain.value = 0;
      src.connect(mic); mic.connect(sessiz); sessiz.connect(ctx.destination);
      mic.port.onmessage = function (e) {
        if (s.bitti) return;
        if (s.o && s.o.hazir) s.o.ses(C.b64Bayt(new Uint8Array(e.data.pcm)));
        cagir("duzey", Math.min(1, e.data.duzey * 6));
      };
      var oyn = new AudioWorkletNode(ctx, "oynatici", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
      oyn.connect(ctx.destination);
      oyn.port.onmessage = function (e) {
        if (s.bitti) return;
        s.caliyor = e.data.caliyor;
        if (s.gorunum !== "yeniden") gorunum(s, s.caliyor ? "konusuyor" : "dinliyorum");
        /* Veda notundan sonraki model turu bitip ses de susunca oturum kapanır */
        if (!s.caliyor && s.vedaTur) bitir("veda");
      };
      s.src = src; s.mic = mic; s.oyn = oyn;
    }

    function olay(s, ad, v) {
      if (s.bitti) return;
      if (ad === "ses") {
        var f = C.pcmFloat(C.baytB64(v));
        s.oyn.port.postMessage({ ses: f }, [f.buffer]);
        if (s.veda) s.vedaSes = true;
      } else if (ad === "kesildi") {
        s.oyn.port.postMessage({ temizle: true });
        novaYazi(s, "", true);
        cagir("turKapat");
        etkinlik(s);
      } else if (ad === "turBitti") {
        s.oyn.port.postMessage({ son: true });
        novaYazi(s, "", true);
        cagir("turKapat");
        /* Veda notundan sonra model vedalaştıysa (goodbye/bye) ses bitince kapanır */
        if (s.veda && s.vedaSes && C.vedaMi(s.turMetni)) { s.vedaTur = true; if (!s.caliyor) bitir("veda"); }
        s.turMetni = "";
      } else if (ad === "arac") {
        /* Model bir araç çağırdı (ör. sesli okumada sonraki_sayfa): sayfa karar verir, yanıt hemen gider (model beklemesin) */
        var yanit = cagir("arac", v, s);
        if (s.o) s.o.aracYaniti(v.id, v.ad, yanit || { result: "ok" });
      } else if (ad === "girisYazi") { cagir("yazi", "ben", v); dokumEkle(s, "cocuk", v); etkinlik(s); }
      else if (ad === "cikisYazi") novaYazi(s, v, false);
      else if (ad === "durum") {
        if (v === "yeniden") gorunum(s, "yeniden");
        else if (v === "hazir" && s.basladi) gorunum(s, s.caliyor ? "konusuyor" : "dinliyorum");
      } else if (ad === "kapandi") {
        if (!s.bitti && s.basladi) bitir(C.kapanisNedeni(C.sureDurumu(s.kalanBas, gecen(s)).kalan));
      }
    }
    /* Gülce konuştu: sessizlik sayacı baştan */
    function etkinlik(s) { s.son = Date.now(); s.soruldu = 0; }
    /* Analiz için döküm: yalnız altyazı metni, sırayla; aynı konuşmacının parçaları birleşir */
    /* Nova'nın yazısı: yazıya dökülmüş araç etiketleri ekrana/döküme gitmez; bilinen araçsa gerçek çağrı gibi işlenir
       (yanıt gönderilmez, id yok). Her tur kendi ham yazısını tutar; ekrana yalnız yeni temiz parça gider. */
    function novaYazi(s, v, son) {
      s.hamTur = (s.hamTur || "") + v;
      var adlar = ((s.kurulum && s.kurulum.araclar) || []).map(function (a) { return a && a.name; }).filter(Boolean);
      var r = C.aracYazisi(s.hamTur, adlar, son), parca = r.metin.slice(s.yayTur || 0);
      s.yayTur = r.metin.length;
      if (parca) { cagir("yazi", "nova", parca); dokumEkle(s, "nova", parca); s.turMetni += parca; }
      s.aracYazildi = s.aracYazildi || {};
      r.cagrilar.forEach(function (a) {
        var k = a.ad + JSON.stringify(a.args);
        if (s.aracYazildi[k]) return;
        s.aracYazildi[k] = true; cagir("arac", { id: null, ad: a.ad, args: a.args }, s);
      });
      if (son) { s.hamTur = ""; s.yayTur = 0; s.aracYazildi = {}; }
    }
    function dokumEkle(s, kim, parca) {
      var d = s.dokum, son_ = d[d.length - 1];
      if (son_ && son_.kim === kim) son_.metin += parca; else d.push({ kim: kim, metin: parca });
      var top = 0; for (var i = 0; i < d.length; i++) top += d[i].metin.length;
      while (top > dokumUst && d.length > 1) top -= d.shift().metin.length;
    }

    function tik(s) {
      var simdi = Date.now();
      var d = C.sureDurumu(s.kalanBas, gecen(s));
      cagir("kalan", d.kalan, d.kalan <= C.SURE.veda);
      if (d.veda && !s.veda) { s.veda = true; s.turMetni = ""; s.o.metin(o.notlar.veda); }
      if (d.bitti) { bitir("sure"); return; }
      var sz = C.sessizlik(s.son / 1000, simdi / 1000, s.soruldu / 1000);
      if (sz === "sor") { s.soruldu = simdi; s.o.metin(o.notlar.sessiz); }
      else if (sz === "kapat") { bitir("sessiz"); return; }
      if (simdi - s.sayacSon >= C.SURE.sayac * 1000) sayacGonder(s, false);
    }
    /* Kullanılan süreyi Worker'a bildirir; yanıttaki kalan süreyle geri sayımı düzeltir */
    function sayacGonder(s, son_) {
      var simdi = Date.now(), sn = Math.round((simdi - s.sayacSon) / 1000);
      s.sayacSon = simdi;
      if (sn <= 0) return;
      istek("/sayac", { sn: sn }, son_).then(function (x) {
        if (!x.r.ok || typeof x.j.kalanSn !== "number") return;
        kalanSn = x.j.kalanSn;
        if (!son_ && !s.bitti) s.kalanBas = x.j.kalanSn + gecen(s);
        if (son_ && !S) kalanAyarla(x.j.kalanSn);
      }).catch(function () {});
    }

    function kilitAl(s) {
      try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { s.kilit = l; }, function () {}); } catch (e) {}
    }

    function temizle(s) {
      clearInterval(s.saat);
      try { if (s.o) s.o.kapat("bitir"); } catch (e) {}
      try { if (s.stream) s.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      try { if (s.ctx) s.ctx.close(); } catch (e) {}
      try { if (s.kilit) s.kilit.release(); } catch (e) {}
    }

    function pad2(n) { return ("0" + n).slice(-2); }
    function bitir(neden) {
      var s = S; if (!s || s.bitti) return;
      s.bitti = true; S = null;
      var secs = s.basladi ? Math.round((Date.now() - s.basladi) / 1000) : 0;
      temizle(s);
      if (s.basladi) sayacGonder(s, true);
      var now = new Date(), meta = { date: G.today(), time: pad2(now.getHours()) + ":" + pad2(now.getMinutes()), secs: secs };
      kalanSn = Math.max(0, Math.round(C.sureDurumu(s.kalanBas, secs).kalan));
      cagir("bitti", neden, s, meta);
    }

    /* Analiz: Worker'a döküm (+ ek alanlar, ör. sesli okumada tur ve sayfalar), dönen analiz gulce.nova'ya.
       Döküm burada da saklanmaz. Dönüş: analiz ya da null (söz). */
    function analizGonder(s, meta, ek) {
      var dokum = s.dokum.map(function (x) { return { kim: x.kim, metin: x.metin.replace(/\s+/g, " ").trim() }; }).filter(function (x) { return x.metin; });
      if (!dokum.some(function (x) { return x.kim === "cocuk"; })) return Promise.resolve(null);
      var govde = { dokum: dokum, sureSn: meta.secs, ad: G.KID };
      Object.keys(ek || {}).forEach(function (k) { govde[k] = ek[k]; });
      return istek("/analiz", govde, true).then(function (x) {
        if (!x.r.ok || !x.j.analiz) return null;
        var kayit = N.oku(G.store.get(N.KEY, null));
        var kelime = G.store.get("gulce.kelime", null) || {};
        N.oturumEkle(kayit, x.j.analiz, meta, kelime.words);
        G.store.set(N.KEY, kayit);
        return x.j.analiz;
      }).catch(function () { return null; });
    }
    function hata(m) {
      var s = S; if (s) { s.bitti = true; S = null; temizle(s); }
      cagir("hata", m);
    }

    /* İlk açılışta: mikrofon izni biliniyorsa (granted | denied) bildirir */
    function izinDurumu(cb) {
      try {
        if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "microphone" }).then(function (p) { cb(p.state); }, function () {});
      } catch (e) {}
    }

    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") bitir("arka"); });
    addEventListener("pagehide", function () { bitir("arka"); });

    return {
      baslat: baslat, bitir: bitir, girisVar: girisVar, durumYukle: durumYukle, analizGonder: analizGonder, izinDurumu: izinDurumu,
      aktif: function () { return S; },
      /* Nova'nın sesi şu an çalıyor mu (sayfa geçişi sözü bitince yapılsın) */
      caliyor: function () { return !!(S && S.caliyor); },
      kalan: function () { return kalanSn; },
      /* Modele not: metin (realtimeInput.text, yanıt bekler) ya da bilgi (clientContent, sessiz bağlam) */
      metin: function (t) { return !!(S && S.o && S.o.metin(t)); },
      bilgi: function (t) { return !!(S && S.o && S.o.bilgi(t)); }
    };
  }

  return { WORKER: WORKER, ESKI_WORKER_SN: ESKI_WORKER_SN, DOKUM_UST: DOKUM_UST, olustur: olustur };
});
