/* Aile Yarışması (arayüz). Mantık yarisma/logic.js, iki cihaz kanalı yarisma/kanal.js.
   - Giriş: "Tek başıma oyna" ya da "Ailemle yarış".
   - Kurulum: konu (Karışık ya da en çok 3 konu, "2/3 konu" sayacı; 4. konuda nazik uyarı), soru sayısı ve zorluk
     (Kolay / Orta / Zor, varsayılan Orta, hatırlanır). Herkes aynı soruyu aynı sürede cevaplar.
   - Tek başına: Gülce tek oyuncu; süre varsayılan kapalı ("Süreli" anahtarı), kendi skoru, oyun sonunda
     konu+tur sayısı+zorluk rekoru ("Yeni rekor!"), doğru/yanlış sayısı ve yanlışların doğrusuyla kısa tekrarı. Kayıt mod "tek".
   - Aynı tablet: 2-4 oyuncu sırayla; her turda bir soru, herkes sırayla aynı soruyu cevaplar ("Sıra X'te" ekranı, tableti uzat).
     Cevap verilince doğru şık gösterilmez ("Cevabın alındı"); tur sonunda herkes cevaplayınca doğru cevap, açıklama ve
     kimin bildiği gösterilir, puanlar o zaman artar.
   - İki cihaz (tablet): "Ailemi davet et" oda açar (kod gösterilmez) (Gülce hesabıyla girişli tablette ya da ?sahte=1).
     Veli kendi cihazında Veli ekranı → "Aile yarışmasına katıl" (bu sayfa ?katil=1). Her turda ikisi aynı anda kendi
     aynı soruyu cevaplar; doğru cevap tur ikisi de cevaplayınca ya da süre bitince kapanınca iki ekranda görünür.
   - Kayıt yalnız oyunu yöneten cihazda: Gulce.store "gulce.yarisma" (veli cihazında .veli ekiyle ayrılır, buluta gitmez).
   - Ses Web Audio ile üretilir. Müzik sorusunun notaları Piyano Stüdyosu'nun Salamander örnekleriyle (../piyano/ses/,
     CC BY 3.0) çalınır; örnek inmezse sentez çalar.
   - Soru çizimleri (saat, şekil, örüntü) yarisma/cizim.js ile soru nesnesindeki veriden üretilir (veli cihazında da). */
(function () {
  "use strict";
  var G = window.Gulce, B = window.GulceBulut, L = window.GulceYarisma, K = window.GulceYarismaKanal, Y = window.GulceYolculuk, C = window.GulceYarismaCizim;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var PARAM = new URLSearchParams(location.search);
  var SAHTE = PARAM.get("sahte") === "1";
  var VELI_SAYFASI = PARAM.get("katil") === "1";
  var RENK = ["#FFD166", "#6FC8FF", "#A8E86A", "#FF8A6B"];
  var HAZIR_ADLAR = ["Baba", "Anne", "Dede", "Nine", "Abla", "Abi", "Teyze", "Hala"];

  /* Kanal: deneme (sahte) ya da bulut (oturum açıksa) */
  var kanal = SAHTE ? K.sahte(window.localStorage) : (B && B.enabled && B.session() && B.oda ? K.bulut(B) : null);
  if (SAHTE) $("kanalRozet").hidden = false;
  function ekle(href) { return SAHTE ? href + (href.indexOf("?") >= 0 ? "&" : "?") + "sahte=1" : href; }

  /* ---------------- ekranlar ---------------- */
  var aktifEkran = null;
  function goster(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".ekran"), function (s) { s.classList.toggle("on", s.id === id); });
    aktifEkran = id;
    if (geriEkran) geriEkran(id);
  }
  /* Üst geri düğmesi (shared/geri.js), yalnız tablet tarafında: tabletBaslat ekran → geri eşlemesini kurar */
  var Geri = window.GulceGeri || { ayarla: function () {} }, geriEkran = null;

  /* ---------------- ses (Web Audio) ---------------- */
  var sesAcik = true, actx = null;
  try { sesAcik = localStorage.getItem("yarisma.ses") !== "0"; } catch (e) {}
  function sesBtn() { var b = $("sesBtn"); b.textContent = sesAcik ? "🔊" : "🔈"; b.setAttribute("aria-pressed", String(sesAcik)); b.setAttribute("aria-label", sesAcik ? "Sesi kapat" : "Sesi aç"); }
  $("sesBtn").addEventListener("click", function () { sesAcik = !sesAcik; try { localStorage.setItem("yarisma.ses", sesAcik ? "1" : "0"); } catch (e) {} sesBtn(); });
  sesBtn();
  function ctx() {
    if (!sesAcik) return null;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch (e) { actx = null; }
    return actx;
  }
  function nota(f, bas, sure, tip, vol) {
    var c = ctx(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + bas;
    o.type = tip || "triangle"; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + sure + 0.05);
  }
  var SES = {
    dogru: function () { [523, 659, 784, 1047].forEach(function (f, i) { nota(f, i * 0.08, 0.22); }); },
    yanlis: function () { nota(220, 0, 0.25, "sawtooth", 0.08); nota(175, 0.16, 0.35, "sawtooth", 0.08); },
    tik: function () { nota(1200, 0, 0.05, "square", 0.05); },
    sira: function () { [392, 523].forEach(function (f, i) { nota(f, i * 0.1, 0.18, "sine"); }); },
    zafer: function () { [523, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { nota(f, i * 0.13, i === 6 ? 0.7 : 0.2, "triangle", 0.2); }); },
    katildi: function () { [659, 880].forEach(function (f, i) { nota(f, i * 0.12, 0.25, "sine"); }); }
  };
  /* Piyano örnekleri (Piyano Stüdyosu ile aynı dosyalar): en yakın örnek hızı değiştirilerek çalınır */
  var PIYANO = [["A3", 57], ["C4", 60], ["Ds4", 63], ["Fs4", 66], ["A4", 69], ["C5", 72], ["Ds5", 75], ["Fs5", 78], ["A5", 81], ["C6", 84]];
  var piyanoTampon = {};
  function piyanoYukle(ad) {
    var c = ctx(); if (!c) return Promise.resolve(null);
    if (!piyanoTampon[ad]) piyanoTampon[ad] = fetch("../piyano/ses/" + ad + ".ogg").then(function (r) { if (!r.ok) throw new Error("ornek"); return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (res, rej) { c.decodeAudioData(b, res, rej); }); }).catch(function () { piyanoTampon[ad] = null; return null; });
    return piyanoTampon[ad];
  }
  function enYakin(m) { var en = PIYANO[0]; PIYANO.forEach(function (p) { if (Math.abs(p[1] - m) < Math.abs(en[1] - m)) en = p; }); return en; }
  function notaCal(m, bas, tampon, ornekMidi) {
    var c = ctx(); if (!c) return;
    if (!tampon) { nota(440 * Math.pow(2, (m - 69) / 12), bas, 0.8, "triangle", 0.22); return; }
    var src = c.createBufferSource(), g = c.createGain(), t = c.currentTime + bas;
    src.buffer = tampon; src.playbackRate.value = Math.pow(2, (m - ornekMidi) / 12);
    g.gain.setValueAtTime(0.9, t); g.gain.setTargetAtTime(0.0001, t + 0.7, 0.12);
    src.connect(g); g.connect(c.destination); src.start(t); src.stop(t + 1.4);
  }
  var calmaZaman = [];
  /* notalar sırayla çalar; her notada isaret(i) çağrılır (şıkkı parlatmak için) */
  function sesleriCal(notalar, isaret) {
    calmaZaman.forEach(clearTimeout); calmaZaman = [];
    if (!ctx()) return;
    var ornekler = notalar.map(enYakin);
    var bekle = new Promise(function (r) { setTimeout(r, 1500); });
    Promise.race([Promise.all(ornekler.map(function (o) { return piyanoYukle(o[0]); })), bekle.then(function () { return []; })]).then(function (tamponlar) {
      notalar.forEach(function (m, i) {
        notaCal(m, 0.05 + i * 0.95, tamponlar[i] || null, ornekler[i][1]);
        calmaZaman.push(setTimeout(function () { if (isaret) isaret(i); }, 50 + i * 950));
      });
      calmaZaman.push(setTimeout(function () { if (isaret) isaret(-1); }, 50 + notalar.length * 950));
    });
  }
  function konus(text, lang) {
    if (!("speechSynthesis" in window) || !text) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = lang || "en-GB"; u.rate = 0.9; speechSynthesis.speak(u); } catch (e) {}
  }

  /* ---------------- içerik ---------------- */
  var havuz = null, acikKat = L.KATEGORILER;
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var icerikP = VELI_SAYFASI ? Promise.resolve() : Promise.all([
    getJSON("../content/bilgi.json").catch(function () { return null; }),
    getJSON("../yolculuk/content/duraklar.json").catch(function () { return null; }),
    getJSON("../kelime/content/kelimeler.json").catch(function () { return null; }),
    getJSON("../img/kelime/index.json").catch(function () { return null; }),
    getJSON("../dunya/content/ulkeler.json").catch(function () { return null; }),
    getJSON("content/sorular.json").catch(function () { return null; }),
    getJSON("../duygu/content/duygular.json").catch(function () { return null; })
  ]).then(function (r) {
    havuz = L.havuzKur({ bilgi: r[0], duraklar: r[1], durakAdlari: Y ? Y.DURAKLAR : [], kelimeler: r[2], kelimeGorsel: r[3], ulkeler: r[4], sorular: r[5], duygular: r[6] });
    acikKat = L.kategoriler(havuz);
  });

  /* ---------------- ortak parçalar ---------------- */
  function avatar(ad, i, cls) {
    var a = el("div", "avatar" + (cls ? " " + cls : ""), (ad || "?").charAt(0).toLocaleUpperCase("tr-TR"));
    a.style.setProperty("--c", RENK[i % RENK.length]);
    return a;
  }
  function skorCiz(kutu, oyuncular, puan, aktif, artan) {
    kutu.textContent = "";
    oyuncular.forEach(function (o, i) {
      var artti = Array.isArray(artan) ? artan.indexOf(i) >= 0 : artan === i;
      var d = el("div", "oy" + (i === aktif ? " aktif" : "") + (artti ? " puan-artti" : ""));
      d.style.setProperty("--c", RENK[i % RENK.length]);
      d.appendChild(avatar(o.ad, i)); d.appendChild(el("span", null, o.ad)); d.appendChild(el("b", null, String(puan[i])));
      kutu.appendChild(d);
    });
  }
  function katAdi(id) { var k = L.KATEGORILER.filter(function (x) { return x.id === id; })[0]; return k ? k.kisa : id; }
  function seviyeYazi(soru) { return soru.seviye === "zor" ? " · zor" : soru.seviye === "cocuk" ? " · kolay" : ""; }
  function yildizPatlat() {
    var kart = $("soruKart"), y = el("div", "yildizlar");
    for (var i = 0; i < 14; i++) {
      var s = el("i"); var a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 160;
      s.style.left = "50%"; s.style.top = "55%"; s.style.setProperty("--dx", Math.cos(a) * r + "px"); s.style.setProperty("--dy", Math.sin(a) * r + "px");
      y.appendChild(s);
    }
    kart.appendChild(y); setTimeout(function () { y.remove(); }, 1000);
  }
  function konfeti() {
    var k = $("konfeti"); k.textContent = "";
    for (var i = 0; i < 70; i++) {
      var c = el("i"); c.style.left = Math.random() * 100 + "%"; c.style.background = RENK[i % 4];
      c.style.animationDuration = (2.2 + Math.random() * 2.2) + "s"; c.style.animationDelay = (Math.random() * 1.2) + "s";
      k.appendChild(c);
    }
  }

  /* ---------------- soru ekranı ---------------- */
  var zaman = { raf: 0, bitis: 0, sure: 0, sonTik: 0, bitince: null };
  function zamanDurdur() { cancelAnimationFrame(zaman.raf); zaman.raf = 0; zaman.bitince = null; }
  function zamanBaslat(sureMs, bitince) {
    zamanDurdur();
    zaman.sure = sureMs; zaman.bitis = performance.now() + sureMs; zaman.bitince = bitince; zaman.sonTik = 0;
    var bar = $("sureBar");
    (function kare() {
      var kalan = zaman.bitis - performance.now(), oran = Math.max(0, kalan / zaman.sure);
      bar.style.transform = "scaleX(" + oran + ")"; bar.classList.toggle("az", kalan < 5000);
      if (kalan < 5000 && kalan > 0 && Math.ceil(kalan / 1000) !== zaman.sonTik) { zaman.sonTik = Math.ceil(kalan / 1000); SES.tik(); }
      if (kalan <= 0) { var f = zaman.bitince; zamanDurdur(); if (f) f(); return; }
      zaman.raf = requestAnimationFrame(kare);
    })();
  }

  var GORSEL_RE = /^(img\/[a-z]+|dunya\/bayrak)\/[a-z0-9-]+\.(webp|png|jpg|svg)$/;
  function svgKoy(kutu, cizim) { var t = C ? C.svg(cizim) : ""; kutu.innerHTML = t; return !!t; }
  /* soru: logic soru nesnesi; ust: {kim, renk, turYazi, suresiz}; cevapla(secim) → secim -1 süre bitti */
  var soruAcik = null;
  function soruGoster(soru, ust, cevapla) {
    goster("soru");
    var kart = $("soruKart"); kart.classList.remove("cevaplandi");
    $("geri").hidden = true; $("geriDiger").hidden = true;
    $("soruEtiket").textContent = katAdi(soru.kategori) + seviyeYazi(soru);
    $("soruKim").textContent = ust.kim || ""; kart.style.setProperty("--c", ust.renk || "var(--text)");
    $("turSay").textContent = ust.turYazi || "";
    $("soruBaslik").textContent = soru.baslik;
    var m = $("soruMetin"); m.textContent = soru.metin || ""; m.hidden = !soru.metin;
    m.className = "soru-metin" + (soru.tur === "islem" ? " islem" : (soru.metin || "").length > 60 ? " uzun" : "");
    var im = $("soruResim");
    if (soru.gorsel && GORSEL_RE.test(soru.gorsel)) { im.onerror = function () { im.hidden = true; }; im.hidden = false; im.src = "../" + soru.gorsel; }
    else { im.hidden = true; im.removeAttribute("src"); }
    var cz = $("soruCizim"); cz.hidden = !(soru.cizim && svgKoy(cz, soru.cizim));
    cz.className = "soru-cizim" + (soru.cizim && soru.cizim.t === "dizi" ? " dizi" : "");
    var notalar = soru.ses && Array.isArray(soru.ses.notalar) ? soru.ses.notalar.filter(function (m) { return Number.isInteger(m) && m >= 36 && m <= 96; }).slice(0, 6) : [];
    var d = $("dinle"); d.hidden = !soru.seslendir && !notalar.length;
    d.textContent = notalar.length ? "🔊 Yeniden dinle" : "🔊 Dinle";
    var box = $("secenekler");
    function isaret(i) { Array.prototype.forEach.call(box.children, function (b, j) { b.classList.toggle("caliyor", j === i); }); }
    d.onclick = function () { if (notalar.length) sesleriCal(notalar, isaret); else if (soru.seslendir) konus(soru.seslendir.text, soru.seslendir.lang); };
    if (soru.seslendir) setTimeout(function () { konus(soru.seslendir.text, soru.seslendir.lang); }, 300);
    if (notalar.length) setTimeout(function () { sesleriCal(notalar, isaret); }, 500);
    var n = soru.secenekler.length;
    var gorselSik = Array.isArray(soru.secenekGorsel) && soru.secenekGorsel.length === n && soru.secenekGorsel.every(function (g) { return GORSEL_RE.test(g); });
    var cizimSik = !gorselSik && Array.isArray(soru.secenekCizim) && soru.secenekCizim.length === n;
    box.textContent = ""; box.className = "secenekler" + (n === 3 ? " uc" : "") + (gorselSik || cizimSik ? " resimli" + (n === 4 ? " dort" : "") : "");
    var bitti = false;
    soruAcik = { soru: soru, kilitle: function () { bitti = true; } };
    soru.secenekler.forEach(function (s, i) {
      var b = el("button", "secenek", gorselSik || cizimSik ? null : s); b.type = "button";
      if (gorselSik) { var img = el("img"); img.src = "../" + soru.secenekGorsel[i]; img.alt = (i + 1) + ". seçenek"; b.appendChild(img); b.setAttribute("aria-label", (i + 1) + ". seçenek"); }
      else if (cizimSik) { svgKoy(b, soru.secenekCizim[i]); b.setAttribute("aria-label", (i + 1) + ". seçenek"); }
      b.onclick = function () { if (bitti) return; bitti = true; zamanDurdur(); calmaZaman.forEach(clearTimeout); isaret(-1); cevapla(i); };
      box.appendChild(b);
    });
    $("soruKart").classList.toggle("suresiz", !!ust.suresiz);
    if (ust.suresiz) { zamanDurdur(); $("sureBar").style.transform = "scaleX(1)"; }
    else zamanBaslat(soru.sureMs, function () { if (bitti) return; bitti = true; cevapla(-1); });
  }
  /* Cevap alındı, doğru şık gösterilmez (aynı soruyu sonra cevaplayacak biri var ya da tur kapanmadı).
     opts: { bilgi, diger, devam, devamYazi } */
  function cevapAlindi(soru, secim, opts) {
    opts = opts || {};
    zamanDurdur(); calmaZaman.forEach(clearTimeout);
    if (soruAcik) soruAcik.kilitle();
    Array.prototype.forEach.call($("secenekler").children, function (b, i) {
      b.disabled = true; b.classList.remove("caliyor", "dogru", "yanlis", "soluk", "secildi");
      b.classList.add(i === secim ? "secildi" : "soluk");
    });
    $("soruKart").classList.add("cevaplandi", "gizli");
    var gb = $("geriBaslik");
    gb.textContent = secim < 0 ? "Süre bitti!" : "Cevabın alındı ✓";
    gb.className = "geri-baslik notr";
    $("geriBilgi").textContent = opts.bilgi || "Doğru cevap tur sonunda görünecek.";
    $("geriDiger").hidden = !opts.diger; $("geriDiger").textContent = opts.diger || "";
    var dv = $("devam"); dv.hidden = !opts.devam; dv.textContent = opts.devamYazi || "Devam"; dv.onclick = opts.devam || null;
    $("geri").hidden = false;
    SES.tik();
  }
  /* Seçenekleri boyar, geri bildirimi yazar. secim null: yalnız doğru şık gösterilir (aynı tablette tur sonu);
     opts.baslik verilirse geri bildirim başlığı odur. */
  function soruSonucu(soru, secim, opts) {
    opts = opts || {};
    zamanDurdur();
    if (soruAcik) soruAcik.kilitle();
    var dogruMu = opts.dogruMu != null ? opts.dogruMu : secim === soru.dogru;
    Array.prototype.forEach.call($("secenekler").children, function (b, i) {
      b.disabled = true; b.classList.remove("caliyor", "dogru", "yanlis", "soluk", "secildi");
      b.classList.add(i === soru.dogru ? "dogru" : secim != null && i === secim ? "yanlis" : "soluk");
    });
    $("soruKart").classList.add("cevaplandi"); $("soruKart").classList.remove("gizli");
    /* boşluklu cümle açıklamada tam hâliyle yazar: dar ekranda iki kez yazılmasın */
    if (soru.tur === "bosluk") $("soruMetin").hidden = true;
    var gb = $("geriBaslik");
    gb.textContent = opts.baslik || (secim < 0 ? "Süre bitti!" : dogruMu ? "Doğru! +" + L.PUAN : "Olmadı");
    gb.className = "geri-baslik " + (dogruMu ? "iyi" : "kotu");
    $("geriBilgi").textContent = soru.tur === "islem" && dogruMu && !opts.baslik ? "" : soru.aciklama || "";
    $("geriDiger").hidden = !opts.diger; $("geriDiger").textContent = opts.diger || "";
    var dv = $("devam"); dv.hidden = !opts.devam; dv.textContent = opts.devamYazi || "Devam"; dv.onclick = opts.devam || null;
    $("geri").hidden = false;
    if (!opts.sessiz) { if (dogruMu) { SES.dogru(); yildizPatlat(); } else SES.yanlis(); }
  }

  /* ---------------- son ekranı ---------------- */
  function sonGoster(oyuncular, puan, dogru, tekrar, cik) {
    zamanDurdur();
    goster("son"); konfeti(); SES.zafer();
    $("son").classList.remove("tek"); $("podyum").hidden = false; $("tekOzet").hidden = true;
    var k = L.kazananlar(puan);
    $("sonBaslik").textContent = k.length > 1 ? "Berabere! Hepiniz harikasınız" : oyuncular[k[0]].ad + " kazandı!";
    var ol = $("podyum"); ol.textContent = "";
    L.siralama(puan).forEach(function (x) {
      var li = el("li", x.yer === 1 ? "bir" : null);
      li.appendChild(el("span", "yer", String(x.yer)));
      li.appendChild(avatar(oyuncular[x.i].ad, x.i));
      var ad = el("span", "ad", oyuncular[x.i].ad); ad.appendChild(el("small", null, dogru[x.i] + " doğru"));
      li.appendChild(ad); li.appendChild(el("span", "p", String(x.puan)));
      ol.appendChild(li);
    });
    $("tekrar").hidden = !tekrar; $("tekrar").onclick = tekrar;
    $("sonCik").onclick = cik;
  }

  function kaydet(oyuncular, puan, kategori, mod, zorluk) {
    var d = new Date(), saat = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    var ot = L.oturum(oyuncular, puan, kategori, mod, G.today(), saat, zorluk);
    G.store.set(L.ANAHTAR, L.kayitEkle(G.store.get(L.ANAHTAR, null), ot, mod === "tablet" ? oyuncular : null));
  }

  if (VELI_SAYFASI) veliBaslat(); else tabletBaslat();

  /* =============================================================== */
  /* TABLET                                                           */
  /* =============================================================== */
  function tabletBaslat() {
    $("homeLink").href = G.withKid("../");
    var kayit = L.kayitOku(G.store.get(L.ANAHTAR, null));
    var oyuncular = kayit.oyuncular.length >= 2 ? kayit.oyuncular : [{ ad: G.KID, seviye: "cocuk" }, { ad: "Baba", seviye: "yetiskin" }];
    var ayar = { konular: [], kategori: "karisik", turSayisi: 5, mod: "aile", sureli: false, zorluk: L.VARSAYILAN_ZORLUK };
    try { ayar.sureli = localStorage.getItem("yarisma.sureli") === "1"; ayar.zorluk = L.zorlukOf(localStorage.getItem("yarisma.zorluk")); } catch (e) {}

    function oyuncuCiz() {
      var box = $("oyuncular"); box.textContent = "";
      oyuncular.forEach(function (o, i) {
        var r = el("div", "oyuncu");
        r.appendChild(avatar(o.ad, i));
        var inp = el("input"); inp.value = o.ad; inp.maxLength = 12; inp.setAttribute("aria-label", (i + 1) + ". oyuncunun adı"); inp.autocomplete = "off";
        inp.oninput = function () { o.ad = inp.value; r.firstChild.textContent = (L.adTemizle(inp.value) || "?").charAt(0); };
        inp.onblur = function () { o.ad = L.adTemizle(inp.value) || o.ad; inp.value = o.ad; };
        r.appendChild(inp);
        if (oyuncular.length > 2) { var x = el("button", "cikar", "×"); x.type = "button"; x.setAttribute("aria-label", o.ad + " çıksın"); x.onclick = function () { oyuncular.splice(i, 1); oyuncuCiz(); }; r.appendChild(x); }
        box.appendChild(r);
      });
      var ek = $("ekleSatir"); ek.textContent = "";
      if (oyuncular.length < 4) {
        var var_ = oyuncular.map(function (o) { return L.adTemizle(o.ad); });
        HAZIR_ADLAR.filter(function (a) { return var_.indexOf(a) < 0; }).slice(0, 3).forEach(function (a) {
          var b = el("button", null, "+ " + a); b.type = "button";
          b.onclick = function () { oyuncular.push({ ad: a, seviye: "yetiskin" }); oyuncuCiz(); };
          ek.appendChild(b);
        });
      }
    }
    var uyariZaman = 0;
    function sayacYaz(uyari) {
      var sy = $("konuSayac"); clearTimeout(uyariZaman);
      sy.classList.toggle("uyari", !!uyari);
      if (uyari) {
        sy.textContent = "En çok " + L.EN_COK_KONU + " konu! Önce birini kaldır.";
        uyariZaman = setTimeout(function () { sayacYaz(false); }, 2600);
        return;
      }
      sy.textContent = ayar.konular.length ? ayar.konular.length + "/" + L.EN_COK_KONU + " konu" : "Hepsinden karışık";
    }
    function cipCiz() {
      var kb = $("kategoriler"); kb.textContent = "";
      var acikIdler = acikKat.map(function (k) { return k.id; });
      ayar.konular = ayar.konular.filter(function (id) { return acikIdler.indexOf(id) >= 0; });
      ayar.kategori = L.konuAnahtari(ayar.konular);
      [L.KARISIK].concat(acikKat).forEach(function (k) {
        var secili = k.id === L.KARISIK.id ? !ayar.konular.length : ayar.konular.indexOf(k.id) >= 0;
        var b = el("button", "cip" + (k.id === L.KARISIK.id ? " karisik" : "")); b.type = "button"; b.setAttribute("aria-pressed", String(secili));
        b.setAttribute("data-konu", k.id);
        b.title = k.ad; b.appendChild(el("b", null, k.ikon)); b.appendChild(el("span", null, k.kisa));
        b.onclick = function () {
          var r = L.konuSec(ayar.konular, k.id);
          if (r.uyari) { sayacYaz(true); b.classList.remove("salla"); void b.offsetWidth; b.classList.add("salla"); return; }
          ayar.konular = r.secili; cipCiz(); if (ayar.mod === "tek") rekorYaz();
        };
        kb.appendChild(b);
      });
      sayacYaz(false);
      var zb = $("zorluklar"); zb.textContent = "";
      L.ZORLUKLAR.forEach(function (z) {
        var b = el("button", "cip", z.ad); b.type = "button"; b.setAttribute("aria-pressed", String(ayar.zorluk === z.id));
        b.onclick = function () { ayar.zorluk = z.id; try { localStorage.setItem("yarisma.zorluk", z.id); } catch (e) {} cipCiz(); if (ayar.mod === "tek") rekorYaz(); };
        zb.appendChild(b);
      });
      var tb = $("turlar"); tb.textContent = "";
      L.TUR_SECENEK.forEach(function (n) {
        var b = el("button", "cip", String(n)); b.type = "button"; b.appendChild(el("span", "tur-yazi", " soru")); b.setAttribute("aria-pressed", String(ayar.turSayisi === n));
        b.onclick = function () { ayar.turSayisi = n; cipCiz(); if (ayar.mod === "tek") rekorYaz(); };
        tb.appendChild(b);
      });
    }
    function sonOyunYaz() {
      var s = L.kayitOku(G.store.get(L.ANAHTAR, null)).sessions, x = s[s.length - 1];
      $("sonOyun").textContent = x ? "Son oyun: " + x.oyuncular.join(", ") + " · " + (x.kazanan === "berabere" ? "berabere" : x.kazanan + " kazandı") : "";
    }
    function sureliCiz() {
      var sw = $("sureliBtn"); sw.setAttribute("aria-checked", String(ayar.sureli));
      $("sureliYazi").textContent = ayar.sureli ? "Açık: her soruya " + (L.SEVIYELER.cocuk.sureMs / 1000) + " saniye" : "Kapalı: acele yok, düşünerek cevapla";
    }
    $("sureliBtn").onclick = function () { ayar.sureli = !ayar.sureli; try { localStorage.setItem("yarisma.sureli", ayar.sureli ? "1" : "0"); } catch (e) {} sureliCiz(); };
    function rekorYaz() {
      var r = L.kayitOku(G.store.get(L.ANAHTAR, null)).rekorlar[L.rekorAnahtari(ayar.kategori, ayar.turSayisi, ayar.zorluk)];
      var ne = L.zorlukAdi(ayar.zorluk) + ", " + ayar.turSayisi + " soru";
      $("tekRekor").textContent = r ? "Bu seçimde (" + ne + ") rekorun: " + r.dogru + " doğru" : "Bu seçimde (" + ne + ") ilk oyunun: rekor seni bekliyor!";
    }
    function giris() {
      goster("giris"); sonOyunYaz();
      $("girisAd").textContent = G.KID;
    }
    $("tekSec").onclick = function () { ayar.mod = "tek"; kurulum(); };
    $("aileSec").onclick = function () { ayar.mod = "aile"; kurulum(); };
    $("modDegis").onclick = giris;
    function kurulum() {
      var tek = ayar.mod === "tek";
      goster("kurulum"); oyuncuCiz(); cipCiz(); sureliCiz();
      $("kurulum").classList.toggle("tek", tek);
      $("aileKutu").hidden = tek; $("tekKutu").hidden = !tek;
      $("tekAvatar").textContent = G.KID.charAt(0).toLocaleUpperCase("tr-TR"); $("tekAd").textContent = G.KID;
      $("basla").textContent = tek ? "Başla" : "Aynı tablette başla";
      if (tek) rekorYaz();
      /* Ailemi davet et: bulut oturumu Gülce profilindeyse (veli cihazında değil) ya da deneme kanalında */
      $("davetBtn").hidden = tek || !(kanal && (SAHTE || B.profile() === "gulce"));
    }
    function temizOyuncular() {
      oyuncular.forEach(function (o) { o.ad = L.adTemizle(o.ad) || "Oyuncu"; });
      return oyuncular;
    }

    /* ---------- aynı tablet ---------- */
    var oyun = null, kullanilan = {}, rnd = null;
    $("basla").onclick = function () {
      ctx();
      icerikP.then(function () {
        var tek = ayar.mod === "tek";
        oyun = L.oyunKur({ oyuncular: tek ? [{ ad: G.KID }] : temizOyuncular(), kategori: ayar.kategori, zorluk: ayar.zorluk, turSayisi: ayar.turSayisi, tek: tek, sureli: ayar.sureli });
        if (!oyun) return;
        kullanilan = {}; rnd = L.rastgele(Date.now()); turSoru = null; turCevap = [];
        oyun.karisikSira = L.karisikSira(rnd, acikKat, oyun.kategori);
        if (oyun.tek) tekSoru(); else siraGoster();
      });
    };
    /* ---------- tek başına ---------- */
    function tekSkor(artti) {
      var k = $("skor"); k.textContent = "";
      var d = el("div", "oy aktif tek" + (artti ? " puan-artti" : "")); d.style.setProperty("--c", RENK[0]);
      d.appendChild(avatar(oyun.oyuncular[0].ad, 0)); d.appendChild(el("span", null, oyun.dogru[0] + " doğru"));
      d.appendChild(el("b", null, String(oyun.puan[0]))); k.appendChild(d);
    }
    function tekSoru() {
      var kat = L.turKategorisi(oyun.kategori, oyun.tur, acikKat, oyun.karisikSira);
      var soru = L.soruUret(havuz, kat, oyun.seviye, rnd, kullanilan);
      if (!soru) { oyunBitti(); return; }
      tekSkor(false);
      soruGoster(soru, { kim: oyun.oyuncular[0].ad, renk: RENK[0], turYazi: "Soru " + (oyun.tur + 1) + "/" + oyun.turSayisi, suresiz: !oyun.sureli }, function (secim) {
        var p = L.oyunCevap(oyun, soru, secim);
        tekSkor(!!p);
        soruSonucu(soru, secim, { devam: function () { if (oyun.bitti) oyunBitti(); else tekSoru(); }, devamYazi: oyun.bitti ? "Sonuçlar" : "Sıradaki" });
      });
    }
    function tekBitti() {
      var d = new Date(), saat = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2), sonuc = null;
      if (oyun.bitti) {
        sonuc = L.tekKaydet(G.store.get(L.ANAHTAR, null), oyun, G.today(), saat);
        G.store.set(L.ANAHTAR, sonuc.kayit);
      }
      zamanDurdur(); goster("son");
      var dogru = oyun.dogru[0], yanlis = oyun.tur - dogru, yeni = sonuc && sonuc.yeniRekor;
      $("son").classList.add("tek");
      if (yeni) { konfeti(); SES.zafer(); } else SES.sira();
      $("sonBaslik").textContent = yeni ? "Yeni rekor!" : dogru === oyun.turSayisi ? "Hepsi doğru!" : "Bitti, aferin!";
      $("podyum").hidden = true; $("tekOzet").hidden = false;
      $("tekSayi").textContent = "";
      [["dogru", dogru, "doğru"], ["yanlis", yanlis, "yanlış"]].forEach(function (x) {
        var k = el("div", "tek-sayi " + x[0]); k.appendChild(el("b", null, String(x[1]))); k.appendChild(el("span", null, x[2])); $("tekSayi").appendChild(k);
      });
      var r = sonuc && sonuc.rekor, katYazi = L.konuAdi(oyun.kategori) + " · " + L.zorlukAdi(oyun.zorluk);
      $("tekRekorSon").textContent = !sonuc ? "" : yeni ? katYazi + " · " + oyun.turSayisi + " soru: yeni rekorun " + r.dogru + " doğru" + (sonuc.onceki ? " (önceki " + sonuc.onceki.dogru + ")" : "") + "!"
        : r ? katYazi + " · " + oyun.turSayisi + " soru rekorun: " + r.dogru + " doğru" : "";
      var ul = $("tekYanlis"); ul.textContent = "";
      $("tekYanlisBaslik").hidden = !oyun.yanlislar.length;
      oyun.yanlislar.forEach(function (y) {
        var li = el("li");
        li.appendChild(el("span", "s", [y.baslik, y.metin].filter(Boolean).join(" · ")));
        var dy = y.dogru ? "Doğrusu: " + y.dogru : "", ek = y.aciklama && y.aciklama !== dy ? y.aciklama : "";
        li.appendChild(el("span", "c", [dy, ek].filter(Boolean).join(" · ")));
        ul.appendChild(li);
      });
      $("tekrar").hidden = false; $("tekrar").onclick = function () { $("basla").onclick(); };
      $("sonCik").onclick = function () { location.href = G.withKid("../"); };
    }
    /* Aynı tablet: turun sorusu turun ilk oyuncusunda bir kez üretilir, herkes aynı soruyu cevaplar. Puanlar ve doğru
       cevap tur sonunda gösterilir (turBasPuan: turun başındaki puanlar, tur boyunca ekranda bunlar durur). */
    var turSoru = null, turCevap = [], turBasPuan = [];
    function siraGoster() {
      var i = oyun.sira, o = oyun.oyuncular[i], kat = L.turKategorisi(oyun.kategori, oyun.tur, acikKat, oyun.karisikSira);
      if (i === 0) {
        turSoru = L.soruUret(havuz, kat, oyun.seviye, rnd, kullanilan); turCevap = []; turBasPuan = oyun.puan.slice();
        if (!turSoru) { oyunBitti(); return; }
      }
      goster("sira"); SES.sira();
      var av = $("siraAvatar"); av.textContent = o.ad.charAt(0).toLocaleUpperCase("tr-TR"); av.style.setProperty("--c", RENK[i % 4]);
      $("siraBaslik").textContent = "Sıra " + o.ad + "'" + ekKes(o.ad) + "!";
      $("siraAlt").textContent = "Soru " + (oyun.tur + 1) + "/" + oyun.turSayisi + " · " + katAdi(kat) + " · " + L.zorlukAdi(oyun.zorluk) +
        (i > 0 ? " · herkes aynı soruyu cevaplıyor" : "");
      skorCiz($("siraSkor"), oyun.oyuncular, turBasPuan, i);
      $("hazir").onclick = function () {
        var soru = turSoru, son = i === oyun.oyuncular.length - 1;
        skorCiz($("skor"), oyun.oyuncular, turBasPuan, i);
        soruGoster(soru, { kim: o.ad, renk: RENK[i % 4], turYazi: "Soru " + (oyun.tur + 1) + "/" + oyun.turSayisi }, function (secim) {
          turCevap[i] = secim;
          L.oyunCevap(oyun, soru, secim);
          if (!son) {
            var sonraki = oyun.oyuncular[i + 1].ad;
            cevapAlindi(soru, secim, { devam: siraGoster, devamYazi: "Sıra " + sonraki + "'" + ekKes(sonraki) });
            return;
          }
          turSonu(soru);
        });
      };
    }
    /* Herkes cevapladı: doğru şık, açıklama, kimin bildiği; puanlar artar */
    function turSonu(soru) {
      var bilen = [], ozet = oyun.oyuncular.map(function (o, j) {
        var c = turCevap[j], d = c === soru.dogru; if (d) bilen.push(j);
        return o.ad + " " + (d ? "✓" : c < 0 ? "⏱" : "✗");
      });
      skorCiz($("skor"), oyun.oyuncular, oyun.puan, -1, bilen);
      var baslik = bilen.length === oyun.oyuncular.length ? "Herkes bildi!" : bilen.length ? bilen.map(function (j) { return oyun.oyuncular[j].ad; }).join(", ") + " bildi! +" + L.PUAN : "Bu soruyu kimse bilemedi";
      soruSonucu(soru, null, { baslik: baslik, dogruMu: bilen.length > 0, diger: ozet.join(" · "),
        devam: function () { if (oyun.bitti) oyunBitti(); else siraGoster(); }, devamYazi: oyun.bitti ? "Sonuçlar" : "Sıradaki soru" });
    }
    function oyunBitti() {
      if (oyun.tek) { tekBitti(); return; }
      if (oyun.tur > 0 || oyun.bitti) kaydet(oyun.oyuncular, oyun.puan, oyun.kategori, "tablet", oyun.zorluk);
      sonGoster(oyun.oyuncular, oyun.puan, oyun.dogru, function () { $("basla").onclick(); }, function () { location.href = G.withKid("../"); });
    }

    /* ---------- iki cihaz (tablet tarafı) ---------- */
    var ev = null, yoklama = 0, bekleGosterildi = false, oyunKullanilan = {}, oyunRnd = null, oyunSira = null;
    function yoklamaDurdur() { clearInterval(yoklama); yoklama = 0; }
    $("davetBtn").onclick = function () {
      ctx();
      icerikP.then(function () {
        var tab = temizOyuncular()[0], vel = oyuncular[1] && oyuncular[1].ad !== tab.ad ? oyuncular[1] : { ad: "Baba" };
        ev = new K.EvSahibi(kanal);
        goster("davet"); $("odaKod").textContent = "····"; $("davetUst").textContent = "Oda açılıyor…";
        $("davetBasla").disabled = true; $("davetDurum").classList.remove("tamam"); $("davetYazi").textContent = "Bekleniyor…";
        ev.ac({ tablet: tab, veli: vel, kategori: ayar.kategori, zorluk: ayar.zorluk, turSayisi: ayar.turSayisi, acik: acikKat.map(function (k) { return k.id; }) }).then(function (oda) {
          $("odaKod").textContent = oda.kod;
          $("davetUst").textContent = "Oyun açıldı";
          $("davetYazi").textContent = oda.oyuncular[1].ad + " bekleniyor…";
          yoklama = setInterval(lobiAdim, 1500);
        }).catch(function () {
          $("davetUst").textContent = "Oda açılamadı. İnternet bağlantısını kontrol et.";
        });
      });
    };
    function lobiAdim() {
      ev.adim().then(function () {
        var oda = ev.oda;
        if (oda.veliKatildi && $("davetBasla").disabled) {
          $("davetBasla").disabled = false; $("davetDurum").classList.add("tamam");
          $("davetYazi").textContent = oda.oyuncular[1].ad + " katıldı!"; SES.katildi();
        }
      });
    }
    $("davetIptal").onclick = function () { yoklamaDurdur(); if (ev) { ev.bitir().then(function () { return ev.sil(); }); ev = null; } kurulum(); };
    $("davetBasla").onclick = function () {
      yoklamaDurdur(); oyunKullanilan = {}; oyunRnd = L.rastgele(Date.now()); oyunSira = L.karisikSira(oyunRnd, acikKat, ev.oda.kategori);
      uzakTur();
      yoklama = setInterval(oyunAdim, 1000);
    };
    function uzakTur() {
      var oda = ev.oda, kat = L.turKategorisi(oda.kategori, oda.tur + 1, acikKat, oyunSira);
      /* ikisi de aynı soruyu alır (eski veli sürümü de soru nesnesini aynen çizer) */
      var soru = L.soruUret(havuz, kat, L.zorlukSeviye(oda.zorluk), oyunRnd, oyunKullanilan);
      if (!soru) { uzakBitti(); return; }
      var sorular = { tablet: soru, veli: soru };
      ev.turBaslat(sorular).then(function () {
        var o = ev.oda.oyuncular;
        bekleGosterildi = false;
        skorCiz($("skor"), o, ev.oda.puan, 0);
        soruGoster(sorular.tablet, { kim: o[0].ad, renk: RENK[0], turYazi: "Tur " + (ev.oda.tur + 1) + "/" + ev.oda.turSayisi }, function (secim) {
          if (secim < 0) { bekleYaz(); return; } /* süre bitti: tur bir sonraki yoklamada kapanır */
          ev.cevap(secim).then(function (r) { if (r && r.kapandi) uzakSonuc(); else bekleYaz(secim); });
        });
      });
    }
    /* tablet cevapladı, veli daha cevaplamadı: doğru şık tur kapanınca gösterilir */
    function bekleYaz(secim) {
      var soru = ev.oda.sorular.tablet;
      bekleGosterildi = true;
      cevapAlindi(soru, secim == null ? -1 : secim, { diger: ev.oda.oyuncular[1].ad + (ev.oda.cevaplar.veli ? " cevapladı ✓" : " düşünüyor…") });
    }
    function oyunAdim() {
      if (!ev || !ev.oda) return;
      ev.adim().then(function (r) {
        if (r.kapandi) uzakSonuc();
        else if (ev.oda.faz === "soru" && ev.oda.cevaplar.veli && !$("geri").hidden) $("geriDiger").textContent = ev.oda.oyuncular[1].ad + " cevapladı ✓";
      });
    }
    function uzakSonuc() {
      var oda = ev.oda, g = oda.gecmis[oda.gecmis.length - 1], o = oda.oyuncular;
      var c = oda.cevaplar.tablet, vq = oda.sorular.veli;
      skorCiz($("skor"), o, oda.puan, -1, g.sonuc[0] ? 0 : -1);
      var ayni = vq && oda.sorular.tablet && vq.id === oda.sorular.tablet.id;
      var diger = o[1].ad + ": " + (g.sonuc[1] ? "doğru ✓" : oda.cevaplar.veli ? "olmadı ✗" : "süre bitti") + (ayni ? "" : " · " + vq.aciklama);
      var son = L.sonTurMu(oda);
      soruSonucu(oda.sorular.tablet, c ? c.secim : -1, { diger: diger, devamYazi: son ? "Sonuçlar" : "Sıradaki tur", devam: function () {
        if (L.sonTurMu(ev.oda)) uzakBitti(); else uzakTur();
      } });
    }
    function uzakBitti() {
      yoklamaDurdur();
      var oda = ev.oda, yerel = ev;
      yerel.bitir().then(function () { setTimeout(function () { yerel.sil(); }, 20000); });
      if (oda.gecmis.length) kaydet(oda.oyuncular, oda.puan, oda.kategori, "iki-cihaz", oda.zorluk);
      sonGoster(oda.oyuncular, oda.puan, oda.dogru, function () { yerel.sil(); ev = null; kurulum(); }, function () { yerel.sil().then(function () { location.href = G.withKid("../"); }); });
    }
    addEventListener("pagehide", function () { if (ev && ev.oda && ev.oda.durum !== "bitti") { ev.bitir(); } });

    /* Geri: kurulum → "‹ Oyun seçimi"; davet, oyun ve sonuç → "‹ Oyun ayarları". Oyunun ortasında önce sorar;
       iki cihazlı odayı Vazgeç gibi kapatır. Android geri tuşu da aynı yere gider. */
    function oyundanCik() {
      if (!confirm("Oyundan çıkılsın mı? Bu oyun kaydedilmez.")) return;
      zamanDurdur(); calmaZaman.forEach(clearTimeout); try { speechSynthesis.cancel(); } catch (e) {}
      yoklamaDurdur(); if (ev) { var e2 = ev; ev = null; e2.bitir().then(function () { return e2.sil(); }); }
      oyun = null; kurulum();
    }
    function sondanDon() { if (ev) { ev.sil(); ev = null; } kurulum(); }
    geriEkran = function (id) {
      if (id === "kurulum") Geri.ayarla("Oyun seçimi", giris, 1);
      else if (id === "davet") Geri.ayarla("Oyun ayarları", function () { $("davetIptal").onclick(); }, 2);
      else if (id === "sira" || id === "soru") Geri.ayarla("Oyun ayarları", oyundanCik, 2);
      else if (id === "son") Geri.ayarla("Oyun ayarları", sondanDon, 2);
      else Geri.ayarla(null);
    };

    giris();
    icerikP.then(cipCiz);
  }

  /* Türkçe bulunma eki (Gülce'de, Baba'da, Dede'de, Anne'de) */
  function ekKes(ad) {
    var s = ad.toLocaleLowerCase("tr-TR"), un = "", sert = "fstkçşhp".indexOf(s.charAt(s.length - 1)) >= 0;
    for (var i = s.length - 1; i >= 0; i--) if ("aeıioöuü".indexOf(s.charAt(i)) >= 0) { un = s.charAt(i); break; }
    return (sert ? "t" : "d") + ("aıou".indexOf(un) >= 0 ? "a" : "e");
  }

  /* =============================================================== */
  /* VELİ CİHAZI (?katil=1)                                           */
  /* =============================================================== */
  function veliBaslat() {
    $("homeLink").href = ekle("../veli/"); $("homeYazi").textContent = "Veli ekranı";
    goster("katil");
    /* Kod yok: veli ekranından tek dokunuşla en yeni açık odaya katılır; kim oynuyor (Baba/Anne) bir dokunuşla, hatırlanır */
    var secilenAd = "Baba";
    try { secilenAd = localStorage.getItem("yarisma.veliAd") === "Anne" ? "Anne" : "Baba"; } catch (e) {}
    function kimCiz() {
      Array.prototype.forEach.call(document.querySelectorAll("#kimSec .kimbtn"), function (b) {
        var on = b.getAttribute("data-ad") === secilenAd; b.classList.toggle("secili", on); b.setAttribute("aria-checked", on ? "true" : "false");
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll("#kimSec .kimbtn"), function (b) {
      b.onclick = function () { secilenAd = b.getAttribute("data-ad"); kimCiz(); };
    });
    kimCiz();
    if (!kanal) {
      $("katilDurum").textContent = "Katılmak için bu cihazda veli hesabıyla giriş yapılmış olmalı (Gülce Hub şifre ekranı).";
      $("katilBtn").disabled = true;
      return;
    }
    var m = new K.Misafir(kanal), ara = 0, yok = 0, gosterilen = -1, sonucGosterilen = -1, bulunan = null;
    function hata(t) { $("katilHata").textContent = t || ""; }
    function odaAra() {
      m.odalar().then(function (l) {
        bulunan = l[0] || null;
        $("odaBulundu").hidden = !bulunan;
        if (bulunan) {
          $("odaKim").textContent = bulunan.oyuncular[0].ad; $("bulunanKod").textContent = "";
          $("katilDurum").textContent = "Oyun hazır.";
        } else $("katilDurum").textContent = "Açık oyun yok. Gülce tabletinde Aile Yarışması → \"Ailemi davet et\"e dokunsun; bu ekran kendiliğinden bulur.";
        $("katilBtn").disabled = !bulunan;
      }).catch(function () { $("katilDurum").textContent = "Buluta ulaşılamadı; internet bağlantısını kontrol et."; });
    }
    odaAra(); ara = setInterval(odaAra, 2500);
    $("katilBtn").onclick = function () {
      ctx(); hata("");
      if (!bulunan) { hata("Açık oyun yok."); return; }
      var kod = bulunan.kod, ad = secilenAd;
      try { localStorage.setItem("yarisma.veliAd", ad); } catch (e) {}
      $("katilBtn").disabled = true;
      m.katil(kod, ad).then(function (gor) {
        clearInterval(ara);
        var av = $("bekleAvatar"); av.textContent = ad.charAt(0); av.style.setProperty("--c", RENK[1]);
        $("bekleBaslik").textContent = "Katıldın, " + ad + "!";
        $("bekleAlt").textContent = gor.oyuncular[gor.cocuk].ad + " başlatınca soru burada görünecek.";
        goster("bekle"); SES.katildi();
        setInterval(veliAdim, 1000);
      }).catch(function (e) {
        $("katilBtn").disabled = false;
        if (e && e.message === "ODA_YOK") hata("Oyun kapanmış; Gülce yeniden davet etsin.");
        else if (e && (e.status === 403 || /403/.test(e.message))) hata("Katılma izni yok: bulut kuralı henüz yayınlanmadı (firestore.rules, kurucu onayı bekliyor).");
        else hata("Bağlanamadı; internet bağlantısını kontrol et.");
      });
    };
    function veliAdim() {
      m.adim().then(function (g) {
        if (!g) { if (++yok >= 3 && aktifEkran !== "son") kapandi(); return; }
        yok = 0;
        if (g.durum === "bitti") { if (aktifEkran !== "son") veliSon(g); return; }
        if (g.durum === "oyun" && g.faz === "soru" && g.tur !== gosterilen && g.soru) {
          gosterilen = g.tur;
          skorCiz($("skor"), g.oyuncular, g.puan, g.ben);
          var soru = g.soru;
          /* yoklama gecikmesi için 1 sn eksik süre; tablet 3 sn pay bırakır */
          var s2 = {}; for (var k in soru) s2[k] = soru[k]; s2.sureMs = Math.max(5000, soru.sureMs - 1000);
          soruGoster(s2, { kim: g.oyuncular[g.ben].ad, renk: RENK[1], turYazi: "Tur " + (g.tur + 1) + "/" + g.turSayisi }, function (secim) {
            if (secim >= 0) m.cevap(g.tur, secim);
            /* doğru şık tur kapanınca (sonuç fazı) gösterilir */
            cevapAlindi(soru, secim, { diger: g.oyuncular[g.cocuk].ad + (g.tabletCevapladi ? " cevapladı ✓" : " düşünüyor…") });
          });
        } else if (g.faz === "soru" && g.tur === gosterilen && !$("geri").hidden && sonucGosterilen !== g.tur) {
          $("geriDiger").textContent = g.oyuncular[g.cocuk].ad + (g.tabletCevapladi ? " cevapladı ✓" : " düşünüyor…");
        }
        if (g.faz === "sonuc" && g.sonuc && sonucGosterilen !== g.tur && gosterilen === g.tur) {
          sonucGosterilen = g.tur;
          var benDogru = g.sonuc.sonuc[g.ben], cDogru = g.sonuc.sonuc[g.cocuk];
          skorCiz($("skor"), g.oyuncular, g.puan, -1, benDogru ? g.ben : -1);
          var cevabim = m.katilim && m.katilim.cevaplar[String(g.tur)];
          /* kendi cevabının sesi zaten çaldı (cevap ya da süre bitimi) */
          soruSonucu(g.soru, typeof cevabim === "number" ? cevabim : -1, {
            diger: g.oyuncular[g.cocuk].ad + ": " + (cDogru ? "doğru ✓ (+" + L.PUAN + ")" : "bu sefer olmadı") + ". Sıradaki tur tabletten başlar." });
        }
      }).catch(function () {});
    }
    function veliSon(g) {
      zamanDurdur();
      var dogru = g.oyuncular.map(function () { return 0; });
      sonGoster(g.oyuncular, g.puan, (m.oda && m.oda.dogru) || dogru, null, function () { location.href = ekle("../veli/"); });
      $("sonCik").textContent = "Veli ekranı";
    }
    function kapandi() {
      zamanDurdur(); goster("bekle");
      $("bekleBaslik").textContent = "Oyun kapandı";
      $("bekleAlt").textContent = "Tablet odayı kapattı. Yeni oyun için Veli ekranından yine katılabilirsin.";
    }
  }

  G.registerSW("../sw.js");
})();
