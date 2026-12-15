/* Nova ile Dersler: Captain Nova (Gemini Live; Captain Nova Konuşma Atölyesi'nin oturum motoru konusma/oturum.js) Amerikan
   ilkokulu 2-3. sınıf matematik ve fen konularını İngilizce anlatır; Gülce terimleri öğrenir, soruları cevaplar.
   - İçerik content/dersler.json (ders: konu, başlık, seviye, hedefler, terimler, örnekler). Saf mantık logic.js (GulceDersler).
   - Ders seçimi: Math / Science sekmeleri, ders kartları (biten derste yıldız), en az ders bitirilen konudan "Sıradaki ders".
   - Ders kartına dokununca Nova aynı dokunuşta kendiliğinden başlar (ses bağlamı ve mikrofon izni bu kullanıcı hareketinde
     açılır; "Nova geliyor…"). Talimat konusma/talimat.js dersTalimati; araçlar dersAraclari: terimi_goster (terim kartı
     öne çıkar), hedef_tamam (hedef işaretlenir), ders_bitti (Nova'nın sözü bitince oturum kapanır, kutlama açılır).
     Araç yanıtı SILENT; çift tetikleme logic.js aracIsle'de süzülür. 8 dk dolunca Nova'ya toparlama notu gider.
   - Süre, sessizlik, 2 dk kala veda, sekme gizlenince kapanma oturum.js'ten (aynı günlük Nova süresi, /token ve /sayac).
   - Analiz: en az 1 dk süren dersin dökümü POST /analiz'e tur:"ders" ile gider (ders başlığı, terimler, hedefler);
     sonuç gulce.nova'ya (veli raporu), doğru/soru gulce.dersler'e. Döküm saklanmaz.
   - Nova gelemezse (girişsiz, süre dolmuş, izin yok, internet yok) ders ekranı yine açılır: terimler (dokununca okunur)
     ve örnekler kendi kendine çalışılır; kısa not nedenini söyler. Ders yalnız Nova ile bitmiş sayılır.
   - Kayıt Gulce.store "gulce.dersler" (logic.js başındaki biçim). Biten dersin terimleri Kelime Kâşifi'nde açılır.
   - Deneyle: content/deneyler.json'daki PhET simülasyonu (dersler/phet/, scripts/phet-indir.py) dersle eşleşiyorsa ders
     ekranında "Deneyle" düğmesi çıkar; sim tam ekran iframe'de yerelden açılır (dış istek yok, ilk açılışta önbelleğe
     girer), "‹ Derse dön" ya da geri tuşu kapatır. Künye (CC BY 4.0) sim'in hemen altında. Nova açıksa sim açılıp
     kapanınca ona sessiz bağlam notu gider (K.bilgi). */
(function () {
  "use strict";
  var G = window.Gulce, B = window.GulceBulut, T = window.GulceTalimat, C = window.GulceCanli, N = window.GulceNova, D = window.GulceDersler;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* ---------------- kayıt ---------------- */
  var data = D.oku(G.store.get(D.KEY, null));
  function save() { G.store.set(D.KEY, data); }

  if (G.KID !== G.DEFAULT_KID) $("homeLink").href = G.withKid("../");

  var lessons = [], ders = null, durum = null, deneyler = null, simDers = {};
  var KONU_AD = { math: "Math", science: "Science" };

  function badge() {
    var n = data.sessions.filter(function (s) { return s.date === G.today() && s.tamam; }).length;
    var b = $("todayBadge");
    b.textContent = n ? "Bugün " + n + " ders ✓" : "Bugün ders yok";
    b.classList.toggle("on", n > 0);
  }
  /* İşlem emojileri (➕ ➖ ✖️ ➗) koyu zeminde siyah çizilir: onları renkli yazı işareti olarak göster */
  var ISLEM = { "➕": "+", "➖": "−", "✖️": "×", "✖": "×", "➗": "÷" };
  function emoKoy(n, e) {
    n.textContent = ISLEM[e] || e;
    n.classList.toggle("islem", !!ISLEM[e]);
    return n;
  }

  function yildizYazi(n) { return n ? new Array(Math.min(3, n) + 1).join("⭐") : ""; }

  /* ---------------- ders seçimi ---------------- */
  function renderSecim() {
    var il = D.ilerleme(lessons, data);
    $("ilerMath").textContent = il.math.tamam + "/" + il.math.toplam;
    $("ilerScience").textContent = il.science.tamam + "/" + il.science.toplam;
    ["math", "science"].forEach(function (k) {
      $(k === "math" ? "sekmeMath" : "sekmeScience").setAttribute("aria-selected", String(data.sekme === k));
    });
    var sir = D.siradaki(lessons, data), sb = $("siradaki");
    sb.hidden = !sir;
    if (sir) {
      emoKoy($("sEmo"), sir.emoji || "🚀");
      $("sBaslik").textContent = sir.baslik;
      $("sTr").textContent = KONU_AD[sir.konu] + " · " + sir.baslikTr;
      sb.onclick = function () { dersAc(sir); };
    }
    var box = $("kartlar"); box.textContent = "";
    lessons.filter(function (d) { return d.konu === data.sekme; }).forEach(function (d) {
      var rec = data.dersler[d.id], bitti = !!(rec && rec.tamam);
      var k = el("button", "kart" + (bitti ? " bitti" : "")); k.type = "button";
      k.appendChild(emoKoy(el("span", "k-emo"), d.emoji || "📘"));
      var y = el("span", "k-yazi");
      var b = el("b", null, d.baslik); b.lang = "en"; y.appendChild(b);
      y.appendChild(el("span", "k-tr", d.baslikTr));
      y.appendChild(el("small", null, (d.seviye === "G3" ? "Grade 3" : "Grade 2") + " · " + d.terimler.length + " terim"));
      k.appendChild(y);
      k.appendChild(el("span", "k-yildiz", bitti ? yildizYazi(rec.yildiz || 1) : ""));
      k.setAttribute("aria-label", d.baslik + ", " + d.baslikTr + (bitti ? ", bitti" : ""));
      k.addEventListener("click", function () { dersAc(d); });
      box.appendChild(k);
    });
    var top = il.math.tamam + il.science.tamam;
    $("secimNot").textContent = top ? top + " ders bitirdin. Biten dersin terimleri Kelime Kâşifi'nde seni bekliyor."
      : "Bir derse dokun, Captain Nova gelsin. Biten dersin terimleri Kelime Kâşifi'ne düşer.";
    badge();
  }
  function sekme(k) { data.sekme = k; save(); renderSecim(); }
  $("sekmeMath").addEventListener("click", function () { sekme("math"); });
  $("sekmeScience").addEventListener("click", function () { sekme("science"); });

  function show(id) {
    ["secim", "ders"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    window.scrollTo(0, 0);
    if (id === "secim") Geri.ayarla(null);
  }
  /* Üst geri düğmesi (shared/geri.js): ders → "‹ Dersler", deney → "‹ Ders"; Android geri tuşu da aynı yere gider */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function dersGeri() { Geri.ayarla("Dersler", dersKapat, 1); }

  /* ---------------- ders ekranı ---------------- */
  function dersAc(d) {
    ders = d; durum = D.yeniDurum(d); ornekNo = 0; cevapAcik = false; novaTur = "";
    emoKoy($("dEmo"), d.emoji || "");
    $("dBaslik").textContent = d.baslik;
    $("dTr").textContent = d.baslikTr;
    $("party").hidden = true;
    cizTerimler(); cizHedefler();
    $("deneyleBtn").hidden = !simDers[d.id];
    soz(d.baslikTr + " dersi başlıyor…");
    $("ornekNav").hidden = true;
    novaNot("");
    show("ders");
    dersGeri();
    novaBaslat();
  }

  function cizTerimler() {
    var box = $("terimler"); box.textContent = "";
    box.style.setProperty("--n", String(ders.terimler.length));
    ders.terimler.forEach(function (t, i) {
      var c = el("button", "terim" + (durum.terim === i ? " simdi" : "") + (durum.gorulen[i] ? " gorulen" : ""));
      c.type = "button";
      var b = el("b", null, t.en); b.lang = "en"; c.appendChild(b);
      c.appendChild(el("small", null, t.tr));
      c.addEventListener("click", function () { if (!novaAktif()) oku(t.en); });
      box.appendChild(c);
    });
  }
  function cizHedefler() {
    var box = $("hedefler"); box.textContent = "";
    ders.hedefler.forEach(function (h, i) {
      var li = el("li", durum.hedefler[i] ? "tamam" : "");
      li.appendChild(el("span", "h-isaret", durum.hedefler[i] ? "✓" : String(i + 1)));
      var t = el("span", null, h); t.lang = "en"; li.appendChild(t);
      box.appendChild(li);
    });
  }
  function soz(t) { $("soz").textContent = t || ""; }
  /* Nova'nın şu anki turundan son bir-iki cümle (büyük yazı) */
  function sonCumle(t) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    var p = t.match(/[^.!?]+[.!?]*/g) || [];
    var son = p.slice(-2).join("").trim();
    if (son.length > 170) son = (p[p.length - 1] || "").trim();
    return son.length > 220 ? "…" + son.slice(-220) : son;
  }
  function oku(en) {
    try { var u = new SpeechSynthesisUtterance(en); u.lang = "en-US"; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
  }
  function novaNot(t, tur) { var e = $("novaNot"); e.textContent = t || ""; e.className = "nova-not small" + (tur ? " " + tur : ""); e.hidden = !t; }

  /* Nova gelemezse: örnekler kendi kendine (soru, "Cevabı göster", sonraki) */
  var ornekNo = 0, cevapAcik = false;
  function ornekModu() {
    $("ornekNav").hidden = !ders.ornekler.length;
    ornekGoster();
  }
  function ornekGoster() {
    var x = ders.ornekler[ornekNo % ders.ornekler.length];
    soz(cevapAcik ? x.soru + " → " + x.cevap : x.soru);
    $("cevapBtn").disabled = cevapAcik;
  }
  $("cevapBtn").addEventListener("click", function () { cevapAcik = true; ornekGoster(); });
  $("ornekBtn").addEventListener("click", function () { ornekNo++; cevapAcik = false; ornekGoster(); });

  /* ---------------- Captain Nova (konusma/oturum.js) ---------------- */
  var novaTur = "", sureSaat = 0, bitisSaat = 0, bitis = null;
  /* Kurucu: Nova yeni konuya geçince soru sormadan susup Gülce'den "OK" bekliyordu. Tur soru işaretsiz biterse ve
     Gülce 3,5 sn konuşmazsa Nova'ya "devam et" notu gider (tur başına bir kez; veda/bitişte yok). */
  var DEVAM_MS = 3500, devamSaat = 0;
  function devamPlanla(tur) {
    clearTimeout(devamSaat);
    var t = String(tur || "").trim();
    if (!t || /\?["')\s]*$/.test(t) || /\b(good ?bye|bye)\b/i.test(t) || bitis || durum.bitti) return;
    /* süre Nova'nın sesi bitince başlar (tur yazısı sesten önce biter) */
    var sessiz = 0;
    (function bak() {
      devamSaat = setTimeout(function () {
        if (!novaAktif() || bitis || durum.bitti) return;
        if (K.caliyor()) { sessiz = 0; return bak(); }
        sessiz += 500;
        if (sessiz >= DEVAM_MS) K.metin(T.NOT.dersDevam); else bak();
      }, 500);
    })();
  }
  var K = window.GulceKapsul ? window.GulceKapsul.olustur({
    worklet: "../konusma/ses-worklet.js",
    notlar: { veda: T.NOT.dersVeda, sessiz: T.NOT.sessiz },
    kur: function () {
      return { talimat: T.dersTalimati(ders, G.KID, N.dersHafizasi(G.store.get(N.KEY, null))),
        acilis: T.dersBasNotu(G.KID, ders), araclar: T.dersAraclari() };
    },
    ui: {
      basliyor: function (s) {
        s.ders = ders; s.durum = durum;
        novaTur = ""; bitis = null;
        $("novaBar").hidden = false; $("ornekNav").hidden = true;
        $("bitirBtn").hidden = false; $("novaKalan").textContent = ""; $("novaKalan").hidden = false;
      },
      durum: function (d) {
        $("novaBar").setAttribute("data-durum", d);
        if (NOVA_YAZI[d]) $("novaDurum").textContent = NOVA_YAZI[d];
      },
      yazi: function (kim, parca) {
        clearTimeout(devamSaat);
        if (kim !== "nova") return;
        novaTur += parca; soz(sonCumle(novaTur));
      },
      turKapat: function () { devamPlanla(novaTur); novaTur = ""; if (bitis) bitis.hazir = true; },
      arac: aracCagrisi,
      duzey: function (x) { $("novaBar").style.setProperty("--duzey", x.toFixed(2)); },
      kalan: function (sn, az) { var e = $("novaKalan"); e.textContent = C.sureYazi(sn); e.classList.toggle("az", az); },
      basladi: function () {
        izinKapali = false;
        clearTimeout(sureSaat);
        /* ders 6-8 dk: 8 dk dolunca toparlama notu */
        sureSaat = setTimeout(function () { if (novaAktif() && !durum.bitti) K.metin(T.NOT.dersSure); }, 8 * 60 * 1000);
      },
      kalanDegisti: function (sn) { if (sn === 0 && ders && !novaAktif() && $("novaNot").hidden && $("ders").classList.contains("on")) { novaNot(SURE_DOLDU); ornekModu(); } },
      bitti: novaBitti,
      hata: function (m) { $("novaBar").hidden = true; $("bitirBtn").hidden = true; $("novaKalan").hidden = true; novaNot(m ? m + " " + KENDIN : "", "err"); ornekModu(); }
    }
  }) : null;
  var NOVA_YAZI = { izin: "Nova geliyor… Tarayıcı mikrofonu sorarsa Allow (İzin ver) de.", baglaniyor: "Nova geliyor…",
    dinliyorum: "Captain Nova dinliyor, cevap ver!", konusuyor: "Captain Nova konuşuyor", yeniden: "Bağlantı tazeleniyor…" };

  /* Araç çağrısı: etkisi ekrana, yanıt SILENT. ders_bitti: Nova'nın sözü bitince (tur sonu + ses sustu; gelmezse 10 sn)
     oturum kapanır ve kutlama açılır. */
  function aracCagrisi(a, s) {
    if (!s || s.ders !== ders) return { result: "ok", scheduling: "SILENT" };
    var r = D.aracIsle(durum, ders, a), e = r.etki;
    if (e && e.tur === "terim") cizTerimler();
    else if (e && e.tur === "hedef") cizHedefler();
    else if (e && e.tur === "bitti") {
      bitis = { zaman: Date.now(), hazir: false };
      clearInterval(bitisSaat);
      bitisSaat = setInterval(bitisDenetle, 150);
    }
    return r.yanit;
  }
  function bitisDenetle() {
    if (!bitis || !novaAktif()) { clearInterval(bitisSaat); return; }
    var gecen = Date.now() - bitis.zaman;
    if ((bitis.hazir && !K.caliyor() && gecen > 400) || gecen > 10000) { clearInterval(bitisSaat); K.bitir("bitti"); }
  }

  function novaAktif() { return !!(K && K.aktif()); }
  var izinKapali = false, KENDIN = "Terimlere dokunup dinleyebilir, örneklerle kendin çalışabilirsin.";
  var SURE_DOLDU = "Bugünlük Nova süren doldu. Terimlere ve örneklere kendin bakabilirsin, yarın Nova ile ders yaparız!";
  function novaEngeli() {
    if (!K) return "Bu tarayıcıda Captain Nova gelemiyor. " + KENDIN;
    if (!K.girisVar()) return B && B.enabled ? "Captain Nova'nın gelmesi için ana sayfada şifreyle giriş yapılmalı. " + KENDIN
      : "Captain Nova bu cihazda kapalı (Gülce Hub girişi gerekir). " + KENDIN;
    if (K.kalan() === 0) return SURE_DOLDU;
    if (navigator.onLine === false) return "İnternet yok, Captain Nova bu sefer gelemedi. " + KENDIN;
    if (izinKapali) return "Mikrofon izni kapalı, Captain Nova seni duyamıyor. " + KENDIN +
      " (İzin için: adres çubuğundaki simge → Site settings → Microphone → Allow)";
    return "";
  }
  /* Ders kartına dokunuşun içinde çağrılır (ses ve mikrofon bu kullanıcı hareketinde açılsın) */
  function novaBaslat() {
    var engel = novaEngeli();
    if (engel) { $("novaBar").hidden = true; novaNot(engel); ornekModu(); return; }
    $("novaBar").hidden = false; $("novaBar").setAttribute("data-durum", "izin"); $("novaDurum").textContent = NOVA_YAZI.izin;
    K.baslat();
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function novaBitti(neden, s, meta) {
    clearTimeout(sureSaat); clearInterval(bitisSaat); bitis = null;
    $("novaBar").hidden = true; $("bitirBtn").hidden = true; $("novaKalan").hidden = true;
    var d = s.ders, du = s.durum;
    if (!d || meta.secs < 5) return;
    var o = D.oturumKaydet(data, d, du, { date: meta.date, time: meta.time, secs: meta.secs, t: Date.now() });
    save(); badge();
    var ekran = ders === d && $("ders").classList.contains("on");
    if (o.tamam) kutla(d, o);
    else if (ekran) {
      novaNot(neden === "sure" ? SURE_DOLDU
        : neden === "sessiz" ? "Captain Nova sesini duyamayınca ayrıldı. Derslere dönüp yeniden açınca yine gelir."
        : neden === "koptu" ? "Bağlantı koptu. Derslere dönüp dersi yeniden açınca Nova yine gelir."
        : "Bu ders yarım kaldı. Derslere dönüp yeniden açınca Nova baştan anlatır.", neden === "koptu" ? "err" : "");
      ornekModu();
    }
    if (meta.secs >= 60) {
      var m = { date: meta.date, time: meta.time, secs: meta.secs, tur: "ders", ders: { id: d.id, baslik: d.baslik, konu: d.konu } };
      K.analizGonder(s, m, { tur: "ders", ders: { baslik: d.baslik, konu: d.konu, terimler: d.terimler.map(function (t) { return t.en; }), hedefler: d.hedefler } })
        .then(function (a) {
          if (!a) return;
          data = D.oku(G.store.get(D.KEY, null));
          var x = D.analizIsle(data, o.t, a);
          save();
          if (x && x.soru && !$("party").hidden && partyDers === d) {
            $("partyNot").textContent = "Nova'nın " + x.soru + " sorusundan " + x.dogru + " tanesini bildin." +
              (data.dersler[d.id] ? " " + yildizYazi(data.dersler[d.id].yildiz) : "");
            $("partyNot").hidden = false;
          }
          if ($("secim").classList.contains("on")) renderSecim();
        });
    }
  }

  var partyDers = null;
  function kutla(d, o) {
    partyDers = d;
    var rec = data.dersler[d.id] || {};
    $("partyYildiz").textContent = yildizYazi(rec.yildiz || 1);
    $("partyTitle").textContent = "Ders bitti, " + G.KID + "!";
    $("partySub").textContent = "“" + d.baslik + "” dersini bitirdin. " + d.terimler.length + " terim artık Kelime Kâşifi'nde." +
      (o.hedefSayisi ? " Hedefler: " + o.hedef + "/" + o.hedefSayisi + "." : "");
    $("partyNot").hidden = true;
    burst(); fanfare();
    $("party").hidden = false;
  }

  /* ---------------- Deneyle: PhET simülasyonu ---------------- */
  var acikSim = null;
  /* iframe'in src'sini değiştirmek tarayıcı geçmişine kayıt ekler (geri tuşu önce iframe'i geri alırdı).
     Bunun yerine her açılış ve kapanışta yeni bir iframe konur: ilk yüklemesi geçmişe girmez. */
  function cerceveKoy(src) {
    var eski = $("deneyCerceve"), yeni = eski.cloneNode(false);
    yeni.src = src;
    eski.parentNode.replaceChild(yeni, eski);
  }
  function deneyAc() {
    var sim = ders && simDers[ders.id];
    if (!sim) return;
    acikSim = sim;
    $("deneyBaslik").textContent = sim.title;
    $("deneyKunye").textContent = deneyler.attribution + ". " + deneyler.changesTr;
    cerceveKoy(sim.file + "?yotta=false");
    $("deney").style.top = Math.ceil(document.querySelector(".bar").getBoundingClientRect().bottom + 4) + "px";
    $("deney").hidden = false;
    Geri.ayarla("Ders", deneyKapat, 2);
    if (novaAktif()) K.bilgi("Note: " + G.KID + " opened a PhET simulation for this lesson. " + sim.nova +
      " She is exploring it now. When she talks, ask one short, simple question about what she sees, then go on with the lesson.");
  }
  function deneyKapat() {
    if (!acikSim) return;
    acikSim = null;
    $("deney").hidden = true;
    cerceveKoy("about:blank");
    if (ders) dersGeri();
    if (novaAktif()) K.bilgi("Note: " + G.KID + " closed the simulation and is back in the lesson.");
  }
  $("deneyleBtn").addEventListener("click", deneyAc);

  function dersKapat() {
    deneyKapat();
    if (novaAktif()) K.bitir("dugme");
    ders = null; $("party").hidden = true;
    try { speechSynthesis.cancel(); } catch (e) {}
    renderSecim(); show("secim");
  }
  $("bitirBtn").addEventListener("click", function () { if (K) K.bitir("dugme"); });

  function burst() {
    var b = $("burst"); b.textContent = "";
    var glyphs = ["★", "✦", "✧", "•"], colors = ["var(--star)", "var(--aurora)", "var(--nova)", "var(--sky)", "var(--coral)"];
    for (var i = 0; i < 26; i++) {
      var s = el("span", null, glyphs[i % glyphs.length]);
      var a = (i / 26) * Math.PI * 2, r = 120 + Math.random() * 180;
      s.style.setProperty("--x", Math.round(Math.cos(a) * r) + "px");
      s.style.setProperty("--y", Math.round(Math.sin(a) * r) + "px");
      s.style.color = colors[i % colors.length];
      b.appendChild(s);
    }
  }
  function fanfare() {
    try {
      var actx = new (window.AudioContext || window.webkitAudioContext)();
      [523, 659, 784, 1046].forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.12;
        o.type = "triangle"; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.start(t); o.stop(t + 0.4);
      });
      setTimeout(function () { try { actx.close(); } catch (e) {} }, 1500);
    } catch (e) {}
  }

  if (K) {
    K.durumYukle();
    K.izinDurumu(function (st) { izinKapali = st === "denied"; });
  }

  /* ---------------- yükleme ---------------- */
  fetch("content/dersler.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (b) {
      lessons = (b.lessons || []).filter(function (d) { return d && d.id && (d.konu === "math" || d.konu === "science"); });
      $("loading").hidden = true;
      renderSecim();
      return fetch("content/deneyler.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (x) {
        if (!x || !Array.isArray(x.sims)) return;
        deneyler = x;
        x.sims.forEach(function (sim) { (sim.lessons || []).forEach(function (id) { simDers[id] = sim; }); });
        if (ders) $("deneyleBtn").hidden = !simDers[ders.id];
      }, function () {});
    })
    .catch(function () { $("loading").textContent = "Dersler yüklenemedi. İnternete bağlanıp yeniden dene."; });

  addEventListener("pageshow", function (e) { if (e.persisted && lessons.length) { data = D.oku(G.store.get(D.KEY, null)); renderSecim(); } });
  /* Deneme kancası (yalnız tarayıcı denetimi için): sahte veriyle ders ekranı, Nova olmadan */
  window.GulceDerslerDeneme = {
    ac: function (id) { var d = lessons.filter(function (x) { return x.id === id; })[0]; if (d) dersAc(d); return !!d; },
    arac: function (ad, args) { return aracCagrisi({ ad: ad, args: args || {} }, { ders: ders }); },
    soz: soz, kutla: function () { kutla(ders, { hedef: 3, hedefSayisi: 3 }); }, deney: deneyAc
  };
  G.registerSW("../sw.js");
})();
