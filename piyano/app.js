/* Piyano Stüdyosu: Gülce'nin piyano pratiğine yardım (ders alıyor; oyuncak değil).
   Bölümler: serbest çalma (klavye + "duyduğum nota" + porte), nota okuma (sol/fa anahtarı, Leitner), kulak eğitimi
   (hangisi yüksek, aralık, melodi tekrarı), ritim (metronom, kalıp tekrarı), şarkılar (düşen notalar, beni bekle / akış,
   el el). "Gerçek piyano" açıkken mikrofondan perde algılanır (mikrofon.js): şarkı, nota okuma ve melodi tekrarında
   gerçek piyanoda çalınan nota cevap sayılır. Mantık logic.js'te (PiyanoLogic), ses ses.js'te, klavye klavye.js'te.
   İlerleme: Gulce.store "gulce.piyano" (+ isim soneki). Her bölüm ziyareti bir pratik oturumudur (dakika); en az 2 dakika
   ya da biten bir tur/şarkı Uzay Yolculuğu'na günde 1 yakıt verir. */
(function () {
  "use strict";
  var G = window.Gulce, L = window.PiyanoLogic, S = window.PiyanoSes, K = window.PiyanoKlavye, P = window.PiyanoPorte, M = window.PiyanoMikrofon;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function karistir(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function saat() { var d = new Date(); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }

  var kayit = L.kayitOku(G.store.get(L.ANAHTAR, null));
  function kaydet() { G.store.set(L.ANAHTAR, kayit); }

  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " Piyano Stüdyosu";
    $("title").textContent = G.KIDS + " Piyano Stüdyosu";
    $("homeLink").href = G.withKid("../");
  }

  /* ---------------- pratik oturumu ---------------- */
  var akt = null;
  function aktBasla(tur) { aktBitir(); akt = { tur: tur, bas: Date.now(), soru: 0, dogru: 0, tamam: false, sarki: null, mic: false }; }
  function aktBitir() {
    if (!akt) return;
    var o = akt; akt = null;
    if (L.oturumEkle(kayit, { date: G.today(), time: saat(), secs: (Date.now() - o.bas) / 1000, tur: o.tur, soru: o.soru, dogru: o.dogru, tamam: o.tamam, sarki: o.sarki, mic: o.mic })) kaydet();
    bugunRozet();
  }
  var gizlenenTur = null;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { gizlenenTur = akt && akt.tur; aktBitir(); metronomDur(); S.hepsiniSustur(); }
    else if (gizlenenTur) { aktBasla(gizlenenTur); gizlenenTur = null; }
  });
  addEventListener("pagehide", function () { aktBitir(); });

  function bugunRozet() {
    var ok = kayit.sessions.some(function (s) { return s.date === G.today() && L.yakitSayilir(s); }), b = $("todayBadge");
    b.textContent = ok ? "Bugün tamam ✓" : "Bugün yapılmadı"; b.classList.toggle("on", ok);
  }

  /* ---------------- ekranlar ---------------- */
  var EKRANLAR = ["home", "serbest", "notaSec", "nota", "kulak", "kSoru", "simon", "ritim", "metronom", "ritimOyun", "sarkilar", "sarki", "sonuc"];
  var girdi = null;          // aktif ekranın nota girişi: function(midi, kaynak "ekran"|"mic")
  /* Üst geri düğmesi (shared/geri.js): bir önceki ekranın adı; Android geri tuşu da aynı yere gider */
  var GERI_AD = { home: "Piyano Stüdyosu", notaSec: "Kademeler", kulak: "Kulak eğitimi", ritim: "Ritim", sarkilar: "Şarkılar" };
  function geriGit(h) {
    aktBitir(); S.hepsiniSustur();
    if (h === "home") anaEkran(); else if (h === "notaSec") notaSecEkrani(); else if (h === "kulak") kulakMenu();
    else if (h === "ritim") ritimMenu(); else if (h === "sarkilar") sarkiListesi(); else anaEkran();
  }
  function goster(id, geri) {
    EKRANLAR.forEach(function (s) { $(s).classList.toggle("on", s === id); });
    GulceGeri.ayarla(geri ? GERI_AD[geri] || "Piyano Stüdyosu" : null, function () { geriGit(geri); }, geri === "home" ? 1 : 2);
    if (id !== "sarki") sarkiDur();
    if (id !== "metronom") metronomDur();
    if (id !== "ritimOyun") ritimDur();
    girdi = null;
    requestAnimationFrame(function () { window.dispatchEvent(new Event("resize")); });
  }

  /* ---------------- klavyeler ---------------- */
  function klavye(kapId, bas, son, opts) {
    opts = opts || {};
    var k = K.olustur($(kapId), {
      bas: bas, son: son, isim: opts.isim != null ? opts.isim : kayit.ayar.isim, harf: kayit.ayar.harf,
      onBas: function (m) { if (M.acik) M.sustur(700); if (girdi) girdi(m, "ekran"); }
    });
    S.hazirla(bas, son);
    return k;
  }

  /* ---------------- gerçek piyano (mikrofon) ---------------- */
  function micGoster(durum, mesaj) {
    var b = $("micBtn"), acik = durum === "dinliyor";
    b.classList.toggle("on", acik);
    b.setAttribute("aria-pressed", String(acik));
    $("micYazi").textContent = acik ? "Gerçek piyano: dinliyorum" : "Gerçek piyano: kapalı";
    var n = $("micNot");
    n.textContent = mesaj || "";
    n.hidden = !mesaj || durum === "dinliyor" || durum === "kapali";
    n.classList.toggle("hata", durum === "hata" || durum === "yok");
    if (durum === "hata" || durum === "yok") { kayit.ayar.mic = false; kaydet(); setTimeout(function () { n.hidden = true; }, 7000); }
  }
  function micAc() {
    return M.baslat({
      onDurum: micGoster,
      onSeviye: function (r) { $("micBtn").style.setProperty("--seviye", Math.min(1, r * 12).toFixed(2)); },
      onNota: function (m) { if (akt) akt.mic = true; if (girdi) girdi(m, "mic"); }
    });
  }
  $("micBtn").addEventListener("click", function () {
    S.baglam();
    if (M.acik) { M.durdur(); kayit.ayar.mic = false; kaydet(); return; }
    micAc().then(function (ok) { kayit.ayar.mic = !!ok; kaydet(); });
  });
  /* Uygulama kendisi ses çalarken mikrofon kısa süre dinlemez */
  function calSustur(m, opts) { if (M.acik) M.sustur(((opts && opts.sure) || 0.6) * 1000 + 500); return S.cal(m, opts); }

  /* ---------------- STÜDYO ---------------- */
  var BOLUMLER = [
    { id: "sarkilar", ad: "Şarkılar", alt: "Düşen notalarla çal; sağ el, sol el, iki el", ikon: "🎼" },
    { id: "nota", ad: "Nota okuma", alt: "Sol ve fa anahtarı", ikon: "𝅘𝅥", svg: true },
    { id: "kulak", ad: "Kulak eğitimi", alt: "Yüksek-alçak, aralık, melodi tekrarı", ikon: "👂" },
    { id: "ritim", ad: "Ritim ve metronom", alt: "Tempo tut, kalıbı tekrar et", ikon: "🥁" },
    { id: "serbest", ad: "Serbest çal", alt: "Klavye; hangi nota, portede nerede", ikon: "🎹" }
  ];
  function notaIkonu() { return '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="15" cy="29" rx="7.5" ry="5.5" transform="rotate(-20 15 29)" fill="currentColor"/><path d="M21.6 27V5c3 4 9 5 9 12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>'; }
  function anaEkran() {
    aktBitir();
    bugunRozet();
    var kap = $("kartlar"); kap.textContent = "";
    BOLUMLER.forEach(function (b, i) {
      var k = el("button", "panel bolum-kart" + (i === 0 ? " ilk" : "")); k.type = "button";
      var ik = el("span", "bikon");
      if (b.svg) ik.innerHTML = notaIkonu(); else ik.textContent = b.ikon;
      k.appendChild(ik);
      var y = el("span", "byazi"); y.appendChild(el("b", null, b.ad)); y.appendChild(el("small", null, b.alt)); k.appendChild(y);
      k.addEventListener("click", function () { S.baglam(); bolumAc(b.id); });
      kap.appendChild(k);
    });
    var o = L.ozet(kayit, G.today(), sarkiVeri ? sarkiVeri.sarkilar : []);
    $("hDk").textContent = String(o.haftaDk);
    var ogr = o.ogrenilen.sol.length + o.ogrenilen.fa.length;
    $("hAlt").textContent = ogr + " nota öğrenildi · " + o.sarkilar.length + " şarkı çalışıldı" + (o.simon ? " · en uzun melodi " + o.simon : "");
    goster("home");
  }
  function bolumAc(id) {
    if (id === "serbest") serbestEkrani();
    else if (id === "nota") notaSecEkrani();
    else if (id === "kulak") kulakMenu();
    else if (id === "ritim") ritimMenu();
    else if (id === "sarkilar") sarkiListesi();
  }

  /* ---------------- SERBEST ÇALMA ---------------- */
  var kSerbest = null, serbestBas = 48;
  function serbestEkrani() {
    goster("serbest", "home");
    aktBasla("serbest");
    if (!kSerbest) kSerbest = klavye("kSerbest", serbestBas, serbestBas + 35);
    kSerbest.ayarla({ isim: kayit.ayar.isim, harf: kayit.ayar.harf });
    anahGoster();
    girdi = function (m, kaynak) {
      var b = L.bilgi(m);
      $("dKaynak").textContent = kaynak === "mic" ? "Gerçek piyanoda duydum" : "Bastığın nota";
      $("dAd").textContent = b.ad;
      $("dHarf").textContent = b.harf + b.oktav;
      var anahtar = m >= 60 ? "s" : "f";
      $("dPorte").innerHTML = b.diyez ? '<div class="diyez-not">Siyah tuş: ' + b.ad + " (" + L.adi(m - 1) + "'nin yarım ses tizi)</div>" :
        P.porte({ anahtar: anahtar, notalar: [{ midi: m }], genislik: 230 });
      if (kaynak === "mic") kSerbest.gosterCal(m, 500);
    };
  }
  function anahGoster() {
    $("isimBtn").setAttribute("aria-pressed", String(kayit.ayar.isim));
    $("harfBtn").setAttribute("aria-pressed", String(kayit.ayar.harf));
  }
  $("isimBtn").addEventListener("click", function () { kayit.ayar.isim = !kayit.ayar.isim; kaydet(); anahGoster(); if (kSerbest) kSerbest.ayarla({ isim: kayit.ayar.isim }); });
  $("harfBtn").addEventListener("click", function () { kayit.ayar.harf = !kayit.ayar.harf; kaydet(); anahGoster(); if (kSerbest) kSerbest.ayarla({ harf: kayit.ayar.harf }); });
  $("oktavAlt").addEventListener("click", function () { if (serbestBas > 36) { serbestBas -= 12; kSerbest.aralik(serbestBas, serbestBas + 35); S.hazirla(serbestBas, serbestBas + 35); } });
  $("oktavUst").addEventListener("click", function () { if (serbestBas < 72) { serbestBas += 12; kSerbest.aralik(serbestBas, serbestBas + 35); S.hazirla(serbestBas, serbestBas + 35); } });

  /* ---------------- NOTA OKUMA ---------------- */
  var TUR_SORU = 12, kNota = null, nt = null;
  function notaSecEkrani() {
    aktBitir();
    var kap = $("notaKademeler"); kap.textContent = "";
    var oneri = L.onerilenKademe(kayit);
    L.KADEMELER.forEach(function (k) {
      var p = L.kademeIlerleme(kayit, k.no);
      var b = el("button", "kademe" + (k.no === oneri ? " oneri" : "") + (p.ogrenilen === p.toplam ? " bitti" : "")); b.type = "button";
      var ust = el("span", "kust"); ust.appendChild(el("b", null, k.no + ". " + k.ad)); ust.appendChild(el("span", "ksayi", p.ogrenilen + "/" + p.toplam)); b.appendChild(ust);
      var bar = el("span", "kbar"), i = el("i"); i.style.width = Math.round(100 * p.ogrenilen / p.toplam) + "%"; bar.appendChild(i); b.appendChild(bar);
      b.appendChild(el("small", null, (k.no === oneri ? "Önerilen · " : "") + k.alt));
      b.addEventListener("click", function () { notaBasla(k.no); });
      kap.appendChild(b);
    });
    goster("notaSec", "home");
  }
  function notaBasla(no) {
    var h = L.havuz(no), ar = L.klavyeAraligi(h.map(function (x) { return x.midi; }));
    nt = { no: no, havuz: h, i: 0, dogru: 0, sure: 0, onceki: null, soru: null, ilk: true, bas: 0, yeniOgrenilen: [], ipucu: false };
    goster("nota", "notaSec");
    aktBasla("nota");
    if (!kNota) kNota = klavye("kNota", ar.bas, ar.son, { isim: false });
    else kNota.aralik(ar.bas, ar.son);
    S.hazirla(ar.bas, ar.son);
    kNota.ayarla({ isim: false });
    $("nIpucuBtn").setAttribute("aria-pressed", "false");
    $("nKademe").textContent = L.KADEMELER[no - 1].ad;
    girdi = notaCevap;
    notaSoru();
  }
  $("nIpucuBtn").addEventListener("click", function () {
    if (!nt) return;
    nt.ipucu = !nt.ipucu;
    kNota.ayarla({ isim: nt.ipucu });
    this.setAttribute("aria-pressed", String(nt.ipucu));
  });
  function notaSoru() {
    if (nt.i >= TUR_SORU) return notaBitti();
    var s = L.notaSec(kayit, nt.havuz, nt.onceki);
    nt.soru = s; nt.onceki = s.id; nt.ilk = true; nt.bas = performance.now(); nt.kilit = false;
    kNota.temizle();
    $("nPorte").innerHTML = P.porte({ anahtar: s.anahtar, notalar: [{ midi: s.midi }], genislik: 300 });
    $("nGeri").textContent = M.acik ? "Klavyede ya da gerçek piyanonda çal." : "Bu nota hangi tuş?";
    $("nGeri").className = "nota-geri";
    $("nSayi").textContent = (nt.i + 1) + " / " + TUR_SORU;
    $("nProg").style.width = Math.round(100 * nt.i / TUR_SORU) + "%";
  }
  function notaCevap(m, kaynak) {
    if (!nt || !nt.soru || nt.kilit) return;
    var s = nt.soru, dogru = L.ayniNota(m, s.midi, kaynak === "mic");
    var ms = performance.now() - nt.bas;
    if (dogru) {
      nt.kilit = true;
      if (nt.ilk) {
        var once = (kayit.notaOkuma[s.id] || {}).box || 0;
        L.notaCevap(kayit, s.id, true, ms, G.today());
        if (once < L.OGRENILDI_KUTU && kayit.notaOkuma[s.id].box >= L.OGRENILDI_KUTU) nt.yeniOgrenilen.push(s.id);
        nt.dogru++; nt.sure += ms; akt.soru++; akt.dogru++;
        kaydet();
      }
      kNota.isaretle(s.midi, "dogru", 700);
      if (kaynak === "mic") calSustur(s.midi, { sure: 0.5, guc: 0.5 });
      var b = L.bilgi(s.midi);
      $("nPorte").innerHTML = P.porte({ anahtar: s.anahtar, notalar: [{ midi: s.midi, sinif: "dogru", etiket: b.ad + b.oktav }], genislik: 300 });
      $("nGeri").textContent = (nt.ilk ? "Doğru! " : "Evet, ") + b.ad + b.oktav + (kaynak === "mic" && m !== s.midi ? " (bir oktav farklı çaldın)" : "");
      $("nGeri").className = "nota-geri iyi";
      nt.i++;
      setTimeout(notaSoru, nt.ilk ? 650 : 900);
    } else {
      if (nt.ilk) {
        nt.ilk = false;
        L.notaCevap(kayit, s.id, false, 0, G.today()); akt.soru++; kaydet();
        S.bip(false);
      }
      kNota.isaretle(m, "yanlis", 600);
      kNota.isaretle(s.midi, "ipucu");
      var bb = L.bilgi(s.midi), mb = L.bilgi(m);
      $("nPorte").innerHTML = P.porte({ anahtar: s.anahtar, notalar: [{ midi: s.midi, sinif: "yanlis", etiket: bb.ad + bb.oktav }], genislik: 300 });
      $("nGeri").textContent = "Bastığın " + mb.ad + mb.oktav + ". Bu nota " + bb.ad + bb.oktav + ": parlayan tuşa bas.";
      $("nGeri").className = "nota-geri kotu";
    }
  }
  function notaBitti() {
    akt.tamam = true;
    var ort = nt.dogru ? (nt.sure / nt.dogru / 1000) : 0;
    sonucGoster({
      ikon: nt.dogru >= TUR_SORU - 1 ? "🌟" : "🎼",
      baslik: nt.dogru + " / " + TUR_SORU + " ilk denemede doğru",
      alt: nt.dogru ? "Ortalama süre " + ort.toFixed(1).replace(".", ",") + " sn" : "",
      ayrinti: nt.yeniOgrenilen.length ? "Yeni öğrenilen: " + nt.yeniOgrenilen.map(L.notaIdAdi).join(", ") : "Notalar 3 kez doğru bilinince öğrenilmiş sayılır.",
      tekrar: function () { notaBasla(nt.no); }, geri: "notaSec"
    });
  }

  /* ---------------- KULAK EĞİTİMİ ---------------- */
  function kulakMenu() {
    aktBitir();
    var kap = $("kulakMenu"); kap.textContent = "";
    [
      { id: "yukseklik", ad: "Hangisi daha yüksek?", alt: "İki ses dinle · seviye " + kayit.kulak.yukseklik + "/" + L.YUKSEKLIK_ARALIKLARI.length, ikon: "↕️" },
      { id: "aralik", ad: "Aralık tanı", alt: "İkili, üçlü, beşli, oktav… · seviye " + kayit.kulak.aralik + "/" + L.ARALIK_KADEMELERI.length, ikon: "📏" },
      { id: "simon", ad: "Melodiyi tekrar et", alt: "3'ten 8 notaya · en iyi: " + (kayit.kulak.simon || "–"), ikon: "🔁" }
    ].forEach(function (o) {
      var b = el("button", "panel secim-kart"); b.type = "button";
      b.appendChild(el("span", "bikon", o.ikon));
      var y = el("span", "byazi"); y.appendChild(el("b", null, o.ad)); y.appendChild(el("small", null, o.alt)); b.appendChild(y);
      b.addEventListener("click", function () { if (o.id === "simon") simonBasla(); else kulakBasla(o.id); });
      kap.appendChild(b);
    });
    goster("kulak", "home");
  }
  var ks = null, KULAK_SORU = 10;
  function kulakBasla(tur) {
    ks = { tur: tur, i: 0, dogru: 0, seri: 0, soru: null, cevaplandi: false };
    goster("kSoru", "kulak");
    aktBasla("kulak");
    $("kOyun").textContent = tur === "yukseklik" ? "Hangisi daha yüksek?" : "Aralık tanı";
    kulakSoru();
  }
  function kulakCal() {
    var q = ks.soru;
    S.hepsiniSustur();
    var t = S.simdi() + 0.05;
    if (ks.tur === "yukseklik") { calSustur(q.ilk, { zaman: t, sure: 0.8 }); calSustur(q.ikinci, { zaman: t + 1.0, sure: 0.9 }); }
    else { calSustur(q.kok, { zaman: t, sure: 0.8 }); calSustur(q.ust, { zaman: t + 0.9, sure: 0.9 }); }
  }
  function kulakSoru() {
    if (ks.i >= KULAK_SORU) return kulakBitti();
    var sev = ks.tur === "yukseklik" ? kayit.kulak.yukseklik : kayit.kulak.aralik;
    ks.soru = ks.tur === "yukseklik" ? L.yukseklikSorusu(sev) : L.aralikSorusu(sev);
    ks.cevaplandi = false;
    S.hazirla(48, 84);
    $("kSayi").textContent = (ks.i + 1) + " / " + KULAK_SORU + " · seviye " + sev;
    $("kProg").style.width = Math.round(100 * ks.i / KULAK_SORU) + "%";
    $("kGeri").textContent = ""; $("kGeri").className = "kulak-geri";
    var sec = $("kSecenek"); sec.textContent = "";
    if (ks.tur === "yukseklik") {
      $("kMetin").textContent = "İki ses çalacağım. Hangisi daha yüksek (ince)?";
      sec.className = "secenekler iki";
      [[1, "1. ses"], [2, "2. ses"]].forEach(function (x) {
        var b = el("button", "key opt", x[1] + " daha yüksek"); b.type = "button";
        b.addEventListener("click", function () { kulakCevap(x[0], b); });
        sec.appendChild(b);
      });
    } else {
      $("kMetin").textContent = "İki ses arasındaki aralık ne?";
      sec.className = "secenekler aralik";
      ks.soru.secenekler.forEach(function (id) {
        var a = L.ARALIKLAR.filter(function (x) { return x.id === id; })[0];
        var b = el("button", "key opt", a.ad); b.type = "button";
        b.addEventListener("click", function () { kulakCevap(id, b); });
        sec.appendChild(b);
      });
    }
    setTimeout(kulakCal, 350);
  }
  $("kDinle").addEventListener("click", function () { if (ks && ks.soru) kulakCal(); });
  function kulakCevap(c, btn) {
    if (ks.cevaplandi) return;
    ks.cevaplandi = true;
    var dogru = c === ks.soru.cevap;
    akt.soru++; if (dogru) { akt.dogru++; ks.dogru++; }
    btn.classList.add(dogru ? "right" : "wrong");
    S.bip(dogru);
    var key = ks.tur === "yukseklik" ? "yukseklik" : "aralik";
    var enUst = ks.tur === "yukseklik" ? L.YUKSEKLIK_ARALIKLARI.length : L.ARALIK_KADEMELERI.length;
    var y = L.seviyeAyarla(kayit.kulak[key], ks.seri, dogru, enUst);
    var yukseldi = y.seviye > kayit.kulak[key];
    kayit.kulak[key] = y.seviye; ks.seri = y.seri; kaydet();
    var msg;
    if (ks.tur === "yukseklik") {
      msg = dogru ? "Doğru!" : "Bu sefer " + ks.soru.cevap + ". ses daha yüksekti.";
      msg += " (" + L.adi(ks.soru.ilk) + " → " + L.adi(ks.soru.ikinci) + ")";
    } else {
      var a = L.ARALIKLAR.filter(function (x) { return x.id === ks.soru.cevap; })[0];
      msg = (dogru ? "Doğru: " : "Bu bir ") + a.ad.toLocaleLowerCase("tr-TR") + (dogru ? "." : ".") + " " + L.adi(ks.soru.kok) + " → " + L.adi(ks.soru.ust) + ". İpucu: " + a.ipucu;
      if (!dogru) { var bs = $("kSecenek").children; for (var i = 0; i < bs.length; i++) if (bs[i].textContent === a.ad) bs[i].classList.add("right"); }
    }
    if (yukseldi) msg += " Seviye atladın!";
    $("kGeri").textContent = msg; $("kGeri").className = "kulak-geri " + (dogru ? "iyi" : "kotu");
    ks.i++;
    setTimeout(kulakSoru, dogru ? 1300 : 2600);
  }
  function kulakBitti() {
    akt.tamam = true;
    sonucGoster({ ikon: ks.dogru >= 8 ? "🌟" : "👂", baslik: ks.dogru + " / " + KULAK_SORU + " doğru",
      alt: "Seviye: " + (ks.tur === "yukseklik" ? kayit.kulak.yukseklik : kayit.kulak.aralik), ayrinti: "",
      tekrar: function () { kulakBasla(ks.tur); }, geri: "kulak" });
  }

  /* Melodi tekrarı (Simon) */
  var kSimon = null, sm = null;
  function simonBasla() {
    sm = { uzunluk: L.SIMON_EN_AZ, melodi: null, j: 0, hata: 0, cal: false, enIyi: 0 };
    goster("simon", "kulak");
    aktBasla("kulak");
    var ar = L.klavyeAraligi([60, 72]);
    if (!kSimon) kSimon = klavye("kSimon", ar.bas, ar.son);
    kSimon.ayarla({ isim: kayit.ayar.isim });
    girdi = simonGirdi;
    simonYeni();
  }
  function simonYeni() {
    sm.melodi = L.melodiUret(sm.uzunluk); sm.j = 0;
    simonSira();
    setTimeout(simonCal, 500);
  }
  function simonSira(yanlisJ) {
    var kap = $("sSira"); kap.textContent = "";
    sm.melodi.forEach(function (m, i) {
      var d = el("i", i < sm.j ? "ok" : i === yanlisJ ? "yanlis" : "");
      if (i < sm.j) d.textContent = L.adi(m);
      kap.appendChild(d);
    });
    $("sDurum").textContent = sm.uzunluk + " nota · hak " + (3 - sm.hata) + " · en iyi " + Math.max(kayit.kulak.simon, sm.enIyi);
  }
  function simonCal() {
    sm.cal = true; sm.j = 0; simonSira();
    $("sMetin").textContent = "Dinle…";
    var t = S.simdi() + 0.1, ara = 0.62;
    sm.melodi.forEach(function (m, i) {
      calSustur(m, { zaman: t + i * ara, sure: 0.5 });
      setTimeout(function () { kSimon.gosterCal(m, 450); }, (i * ara + 0.1) * 1000);
    });
    setTimeout(function () { sm.cal = false; $("sMetin").textContent = M.acik ? "Şimdi sen çal: klavyede ya da gerçek piyanonda." : "Şimdi sen çal."; }, (sm.melodi.length * ara + 0.2) * 1000);
  }
  $("sDinle").addEventListener("click", function () { if (sm && !sm.cal) simonCal(); });
  function simonGirdi(m, kaynak) {
    if (!sm || sm.cal) return;
    var hedef = sm.melodi[sm.j];
    if (L.ayniNota(m, hedef, kaynak === "mic")) {
      if (kaynak === "mic") kSimon.gosterCal(hedef, 400);
      sm.j++;
      simonSira();
      if (sm.j >= sm.melodi.length) {
        akt.soru++; akt.dogru++;
        sm.enIyi = Math.max(sm.enIyi, sm.uzunluk);
        if (sm.uzunluk > kayit.kulak.simon) { kayit.kulak.simon = sm.uzunluk; kaydet(); }
        S.bip(true);
        if (sm.uzunluk >= L.SIMON_EN_COK) return simonBitti(true);
        sm.uzunluk++;
        $("sMetin").textContent = "Harika! Şimdi " + sm.uzunluk + " nota.";
        sm.cal = true;
        setTimeout(simonYeni, 1100);
      }
    } else {
      akt.soru++;
      sm.hata++;
      kSimon.isaretle(m, "yanlis", 600);
      kSimon.isaretle(hedef, "ipucu", 1200);
      simonSira(sm.j);
      S.bip(false);
      if (sm.hata >= 3) return setTimeout(function () { simonBitti(false); }, 900);
      $("sMetin").textContent = "Olmadı, sıradaki " + L.adi(hedef) + " idi. Bir daha dinle.";
      sm.cal = true;
      setTimeout(simonCal, 1500);
    }
  }
  function simonBitti(hepsi) {
    akt.tamam = true;
    sonucGoster({ ikon: hepsi ? "🏆" : "🔁", baslik: hepsi ? "8 notalık melodiyi tekrarladın!" : "En uzun melodi: " + sm.enIyi + " nota",
      alt: "Rekorun: " + kayit.kulak.simon + " nota", ayrinti: "", tekrar: simonBasla, geri: "kulak" });
  }

  /* ---------------- RİTİM ---------------- */
  function ritimMenu() {
    aktBitir();
    var kap = $("ritimMenu"); kap.textContent = "";
    var b = el("button", "panel secim-kart buyuk"); b.type = "button";
    b.appendChild(el("span", "bikon", "⏱️"));
    var y = el("span", "byazi"); y.appendChild(el("b", null, "Metronom")); y.appendChild(el("small", null, "Gerçek piyanoda çalışırken: büyük, net vuruş")); b.appendChild(y);
    b.addEventListener("click", metronomEkrani);
    kap.appendChild(b);
    L.RITIM_KADEMELERI.forEach(function (k) {
      var c = el("button", "panel secim-kart" + (k.no === kayit.ritim.kademe ? " oneri" : "")); c.type = "button";
      c.appendChild(el("span", "bikon", ["👏", "🎶", "🤫"][k.no - 1]));
      var yz = el("span", "byazi"); yz.appendChild(el("b", null, "Ritmi tekrar et: " + k.ad)); yz.appendChild(el("small", null, k.no + ". kademe · dinle, sonra dokunarak çal")); c.appendChild(yz);
      c.addEventListener("click", function () { ritimBasla(k.no); });
      kap.appendChild(c);
    });
    goster("ritim", "home");
  }

  /* Metronom */
  var metro = null, kilit = null, mTaps = [];
  function metronomEkrani() {
    goster("metronom", "ritim");
    aktBasla("metronom");
    metroCiz();
  }
  function metroCiz() {
    var bpm = kayit.ayar.bpm, olcu = kayit.ayar.olcu;
    $("mBpm").textContent = bpm; $("mKaydir").value = bpm; $("mTempo").textContent = L.tempoAdi(bpm);
    var v = $("mVuruslar"); v.textContent = "";
    for (var i = 0; i < olcu; i++) v.appendChild(el("i", i === 0 ? "ilk" : ""));
    Array.prototype.forEach.call($("mOlcu").children, function (b) { b.setAttribute("aria-pressed", String(+b.dataset.o === olcu)); });
    $("mBasla").textContent = metro && metro.acik ? "■ Durdur" : "▶ Başlat";
    $("mBasla").classList.toggle("calisiyor", !!(metro && metro.acik));
  }
  function bpmAyarla(b) {
    kayit.ayar.bpm = L.bpmSinirla(b); kaydet();
    if (metro && metro.acik) metro.ayarla({ bpm: kayit.ayar.bpm });
    metroCiz();
  }
  Array.prototype.forEach.call(document.querySelectorAll(".bpm-dugme button"), function (b) {
    b.addEventListener("click", function () { bpmAyarla(kayit.ayar.bpm + Number(b.dataset.d)); });
  });
  $("mKaydir").addEventListener("input", function () { bpmAyarla(this.value); });
  $("mOlcu").addEventListener("click", function (e) {
    var o = e.target.dataset && e.target.dataset.o; if (!o) return;
    kayit.ayar.olcu = +o; kaydet();
    if (metro && metro.acik) metro.ayarla({ olcu: +o });
    metroCiz();
  });
  $("mAra").addEventListener("change", function () { if (metro && metro.acik) metro.ayarla({ ara: this.checked }); });
  $("mVurgu").addEventListener("change", function () { if (metro && metro.acik) metro.ayarla({ vurgu: this.checked }); });
  $("mTap").addEventListener("click", function () {
    S.tok();
    mTaps.push(performance.now());
    var b = L.tempoDokun(mTaps);
    if (b) bpmAyarla(b);
  });
  $("mBasla").addEventListener("click", function () {
    if (metro && metro.acik) { metronomDur(); return; }
    S.baglam();
    metro = metro || S.Metronom();
    metro.baslat({ bpm: kayit.ayar.bpm, olcu: kayit.ayar.olcu, ara: $("mAra").checked, vurgu: $("mVurgu").checked,
      onVurus: function (v) {
        var d = $("mVuruslar").children;
        for (var i = 0; i < d.length; i++) d[i].classList.toggle("yan", i === v);
      } });
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { kilit = w; }).catch(function () {}); } catch (e) {}
    metroCiz();
  });
  function metronomDur() {
    if (metro && metro.acik) metro.durdur();
    if (kilit) { try { kilit.release(); } catch (e) {} kilit = null; }
    var d = $("mVuruslar").children;
    for (var i = 0; i < d.length; i++) d[i].classList.remove("yan");
    if ($("metronom").classList.contains("on")) metroCiz();
  }

  /* Ritim kalıbı tekrarı */
  var rt = null, RITIM_SORU = 8;
  function ritimBasla(no) {
    var k = L.RITIM_KADEMELERI[no - 1];
    rt = { no: no, kaliplar: karistir(k.kaliplar.slice()).concat(karistir(k.kaliplar.slice())).slice(0, RITIM_SORU), i: 0, dogru: 0, durum: "bos", dokunus: [], bas: 0, zam: [], dinlendi: false };
    kayit.ritim.kademe = no; kaydet();
    goster("ritimOyun", "ritim");
    aktBasla("ritim");
    $("rKademe").textContent = k.ad;
    ritimSoru();
  }
  function ritimBpm() { return +$("rBpm").value; }
  $("rBpm").addEventListener("input", function () { $("rBpmYazi").textContent = this.value; });
  function ritimSoru(sonuc) {
    if (rt.i >= RITIM_SORU) return ritimBitti();
    var k = rt.kaliplar[rt.i];
    $("rKalip").innerHTML = P.ritim(k, sonuc ? { dogru: sonuc } : {});
    $("rAdlar").textContent = k.map(function (v) { return v < 0 ? "sus" : L.DEGER_ADI[v]; }).join(" · ");
    $("rSayi").textContent = (rt.i + 1) + " / " + RITIM_SORU;
    $("rProg").style.width = Math.round(100 * rt.i / RITIM_SORU) + "%";
  }
  function ritimZamanla(fn, t) { rt.zam.push(setTimeout(fn, Math.max(0, (t - S.simdi()) * 1000))); }
  function ritimDur() {
    if (!rt) return;
    rt.zam.forEach(clearTimeout); rt.zam = []; rt.durum = "bos";
    $("rPed").classList.remove("dinliyor", "sayiyor");
  }
  /* Bir ölçü sayım (tık + büyük sayı) */
  function sayim(t0, vurus) {
    for (var i = 0; i < 4; i++) {
      S.tik(t0 + i * vurus, i === 0 ? "vurgu" : "normal", 0.8);
      (function (n, t) { ritimZamanla(function () { $("rSay").textContent = String(n); }, t); })(i + 1, t0 + i * vurus);
    }
  }
  $("rDinle").addEventListener("click", function () {
    if (!rt || rt.durum !== "bos") return;
    S.baglam();
    var k = rt.kaliplar[rt.i], bpm = ritimBpm(), v = 60 / bpm, t0 = S.simdi() + 0.15;
    rt.durum = "dinle";
    $("rPed").classList.add("sayiyor");
    sayim(t0, v);
    var bas = t0 + 4 * v;
    L.kalipZamanlari(k).forEach(function (b, j) {
      S.tok(bas + b * v);
      ritimZamanla(function () { $("rKalip").innerHTML = P.ritim(k, { vurgu: notaIndex(k, j) }); $("rSay").textContent = "♪"; }, bas + b * v);
    });
    for (var i = 0; i < 4; i++) S.tik(bas + i * v, "ara", 0.6);
    ritimZamanla(function () { rt.durum = "bos"; rt.dinlendi = true; $("rPed").classList.remove("sayiyor"); $("rSay").textContent = "Şimdi \"Sıra sende\""; $("rKalip").innerHTML = P.ritim(k); }, bas + 4 * v + 0.1);
  });
  /* j. ses vuruşunun kalıptaki indeksi (suslar atlanarak) */
  function notaIndex(k, j) { var n = -1; for (var i = 0; i < k.length; i++) { if (k[i] > 0) n++; if (n === j) return i; } return null; }
  $("rSira").addEventListener("click", function () {
    if (!rt || rt.durum !== "bos") return;
    S.baglam();
    var bpm = ritimBpm(), v = 60 / bpm, t0 = S.simdi() + 0.15;
    rt.durum = "sayim"; rt.dokunus = []; rt.bas = t0 + 4 * v; rt.v = v; rt.bpm = bpm;
    $("rKalip").innerHTML = P.ritim(rt.kaliplar[rt.i]);
    $("rPed").classList.add("sayiyor");
    sayim(t0, v);
    for (var i = 0; i < 4; i++) S.tik(rt.bas + i * v, "ara", 0.5);
    ritimZamanla(function () { rt.durum = "dinliyor"; $("rPed").classList.remove("sayiyor"); $("rPed").classList.add("dinliyor"); $("rSay").textContent = "Çal!"; }, rt.bas - Math.min(0.2, v / 3));
    ritimZamanla(ritimDegerlendir, rt.bas + 4 * v + Math.min(0.25, v / 3));
  });
  $("rPed").addEventListener("pointerdown", function (e) {
    e.preventDefault();
    if (!rt || rt.durum !== "dinliyor") return;
    S.tok();
    rt.dokunus.push(S.simdi() - rt.bas);
    this.classList.remove("vurdu"); void this.offsetWidth; this.classList.add("vurdu");
  });
  function ritimDegerlendir() {
    $("rPed").classList.remove("dinliyor");
    var k = rt.kaliplar[rt.i], r = L.ritimDegerlendir(k, rt.dokunus, rt.bpm);
    var isaret = k.map(function () { return null; }), n = 0;
    k.forEach(function (x, i) { if (x > 0) { isaret[i] = r.sapmalar[n] !== null; n++; } });
    akt.soru++;
    if (r.dogru) { akt.dogru++; rt.dogru++; }
    S.bip(r.dogru);
    $("rSay").textContent = r.dogru ? "Tam ritminde!" : r.isabet + " / " + r.toplam + " vuruş yerinde" + (r.fazla ? ", " + r.fazla + " fazla dokunuş" : "") + ". Bir daha dene ya da devam et.";
    $("rKalip").innerHTML = P.ritim(k, { dogru: isaret });
    if (r.dogru) { rt.i++; rt.durum = "bekle"; setTimeout(function () { rt.durum = "bos"; rt.dinlendi = false; ritimSoru(); $("rSay").textContent = "Önce dinle, sonra \"Sıra sende\""; }, 1600); }
    else { rt.yanlis = (rt.yanlis || 0) + 1; rt.durum = "bos"; if (rt.yanlis >= 3) { rt.yanlis = 0; rt.i++; setTimeout(function () { ritimSoru(); $("rSay").textContent = "Bu kalıbı sonra yine deneriz. Sıradaki!"; }, 1800); } }
  }
  function ritimBitti() {
    akt.tamam = true;
    if (rt.dogru > kayit.ritim.enIyi) { kayit.ritim.enIyi = rt.dogru; kaydet(); }
    sonucGoster({ ikon: rt.dogru >= 7 ? "🥁" : "👏", baslik: rt.dogru + " / " + RITIM_SORU + " kalıp tam ritminde", alt: "Tempo " + ritimBpm(), ayrinti: "",
      tekrar: function () { ritimBasla(rt.no); }, geri: "ritim" });
  }

  /* ---------------- ŞARKILAR ---------------- */
  var sarkiVeri = null;
  function sarkiYukle() {
    return fetch("content/sarkilar.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("sarkilar"); return r.json(); })
      .then(function (j) { sarkiVeri = j; return j; });
  }
  function yildiz(p) { return p >= 90 ? "★★★" : p >= 70 ? "★★☆" : p > 0 ? "★☆☆" : "☆☆☆"; }
  function sarkiListesi() {
    aktBitir();
    var kap = $("sarkiListe"); kap.textContent = "";
    (sarkiVeri ? sarkiVeri.sarkilar : []).forEach(function (s) {
      var x = kayit.sarkilar[s.id], b = el("button", "panel sarki-kart"); b.type = "button";
      var ust = el("span", "sk-ust"); ust.appendChild(el("b", null, s.ad)); ust.appendChild(el("span", "yildiz", yildiz(x ? x.best : 0))); b.appendChild(ust);
      b.appendChild(el("small", "sk-alt", s.alt));
      b.appendChild(el("span", "sk-alt2", "Seviye " + s.seviye + (s.sol ? " · iki el" : " · sağ el") + (x ? " · en iyi %" + x.best : "")));
      b.addEventListener("click", function () { sarkiAc(s); });
      kap.appendChild(b);
    });
    goster("sarkilar", "home");
  }

  var kSarki = null, sg = null, cizim = null;
  var sgAyar = { el: "sag", hiz: 0.6, mod: "bekle" };
  function seciciGoster(id, v) { Array.prototype.forEach.call($(id).children, function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === String(v))); }); }
  function sarkiAc(s) {
    if (!s.sol && sgAyar.el !== "sag") sgAyar.el = "sag";
    sg = { s: s, durum: "hazir" };
    goster("sarki", "sarkilar");
    aktBasla("sarki");
    akt.sarki = s.id;
    $("sgAd").textContent = s.ad;
    var ar = L.klavyeAraligi(L.sarkiOlaylari(s, "sag").map(function (o) { return o.midi; }));
    if (!kSarki) kSarki = klavye("kSarki", ar.bas, ar.son);
    kSarki.ayarla({ isim: kayit.ayar.isim, harf: kayit.ayar.harf });
    Array.prototype.forEach.call($("sgEl").children, function (b) { b.disabled = !s.sol && b.dataset.v !== "sag"; });
    seciciGoster("sgEl", sgAyar.el); seciciGoster("sgHiz", sgAyar.hiz); seciciGoster("sgMod", sgAyar.mod);
    girdi = sarkiGirdi;
    sarkiHazirla();
  }
  ["sgEl", "sgHiz", "sgMod"].forEach(function (id) {
    $(id).addEventListener("click", function (e) {
      var v = e.target.dataset && e.target.dataset.v; if (!v || e.target.disabled) return;
      if (id === "sgEl") { if (v === "iki" && M.acik) { durumYaz("Gerçek piyano açıkken tek el çalışılır (akor algılanmaz). İki el için mikrofonu kapat."); return; } sgAyar.el = v; }
      if (id === "sgHiz") sgAyar.hiz = +v;
      if (id === "sgMod") sgAyar.mod = v;
      seciciGoster(id, v);
      sarkiHazirla();
    });
  });
  function durumYaz(t) { $("sgDurum").textContent = t; }
  function sarkiHazirla() {
    sarkiDur();
    var s = sg.s, el2 = sgAyar.el;
    if (M.acik && el2 === "iki") { el2 = sgAyar.el = "sag"; seciciGoster("sgEl", "sag"); }
    var olaylar = L.sarkiOlaylari(s, el2);
    /* klavye yalnız çalınan elin aralığını gösterir (tuşlar büyük kalsın); eşlik eden elin notaları düşmez, yalnız duyulur */
    var ar = L.klavyeAraligi(olaylar.map(function (o) { return o.midi; }));
    kSarki.aralik(ar.bas, ar.son);
    S.hazirla(ar.bas, ar.son);
    if (eslikVar(s, el2)) { var ea = L.klavyeAraligi(L.sarkiOlaylari(s, "iki").map(function (o) { return o.midi; })); S.hazirla(ea.bas, ea.son); }
    var eslik = eslikVar(s, el2) ? L.sarkiOlaylari(s, el2 === "sag" ? "sol" : "sag") : [];
    sg.olaylar = olaylar; sg.gruplar = L.gruplar(olaylar); sg.eslik = eslik;
    sg.parmak = L.doKonumunda(s, el2 === "iki" ? "sag" : el2) && el2 !== "iki";
    sg.son = L.sarkiSuresi(s);
    sg.t = -s.olcu[0]; sg.g = 0; sg.durum = "hazir"; sg.basili = {}; sg.hatali = {}; sg.isabet = 0; sg.ilkDogru = 0; sg.eslikI = 0;
    olaylar.forEach(function (o) { o.vuruldu = false; o.kacti = false; });
    kSarki.temizle();
    durumYaz(sgAyar.mod === "bekle" ? "Beni bekle: doğru tuşa basana kadar notalar durur. ▶ Çal'a dokun." : "Akış: notalar tempoda akar, çizgiye gelince bas. ▶ Çal'a dokun.");
    $("sgBasla").textContent = "▶ Çal";
    hedefleriGoster();
    ciz();
  }
  function bpm() { return sg.s.bpm * sgAyar.hiz; }
  /* Tek el çalışılırken öbür el uygulamadan kısık eşlik olarak duyulur (gerçek piyano dinlenirken çalmaz: mikrofon karışmasın) */
  function eslikVar(s, el) { return !M.acik && el !== "iki" && !!s.sol; }
  function hedefleriGoster() {
    kSarki.temizle("hedef");
    if (sgAyar.mod !== "bekle" || sg.durum === "demo") return;
    var g = sg.gruplar[sg.g];
    if (g) g.notalar.forEach(function (o) { if (!sg.basili[o.midi]) kSarki.isaretle(o.midi, "hedef"); });
  }
  $("sgDinle").addEventListener("click", function () {
    if (!sg) return;
    S.baglam();
    if (sg.durum === "demo") { sarkiHazirla(); return; }
    sarkiHazirla();
    sg.durum = "demo"; sg.t = -1; sg.demoI = 0;
    durumYaz("Dinle ve izle…");
    $("sgDinle").textContent = "■ Dur";
    dongu();
  });
  $("sgBasla").addEventListener("click", function () {
    if (!sg) return;
    S.baglam();
    if (sg.durum === "caliyor") { sarkiHazirla(); return; }
    sarkiHazirla();
    sg.durum = "caliyor";
    $("sgBasla").textContent = "■ Dur";
    /* sayım: bir ölçü tık */
    var v = 60 / bpm(), t0 = S.simdi() + 0.05;
    if (sgAyar.mod === "akis") for (var i = 0; i < sg.s.olcu[0]; i++) S.tik(t0 + i * v, i === 0 ? "vurgu" : "normal", 0.6);
    else sg.t = -0.5;
    durumYaz(M.acik ? "Gerçek piyanonda çal, dinliyorum." : "");
    hedefleriGoster();
    dongu();
  });
  var sonZaman = 0, raf = 0;
  function dongu() {
    cancelAnimationFrame(raf);
    sonZaman = performance.now();
    var adim = function (simdi) {
      if (!sg || (sg.durum !== "caliyor" && sg.durum !== "demo")) return;
      var dt = Math.min(0.1, (simdi - sonZaman) / 1000); sonZaman = simdi;
      var dv = dt * bpm() / 60;
      if (sg.durum === "demo") demoAdim(dv);
      else if (sgAyar.mod === "bekle") bekleAdim(dv);
      else akisAdim(dv);
      eslikAdim();
      ciz();
      raf = requestAnimationFrame(adim);
    };
    raf = requestAnimationFrame(adim);
  }
  function demoAdim(dv) {
    sg.t += dv;
    while (sg.demoI < sg.olaylar.length && sg.olaylar[sg.demoI].bas <= sg.t) {
      var o = sg.olaylar[sg.demoI++];
      calSustur(o.midi, { sure: o.sure * 60 / bpm() * 0.95, guc: 0.7 });
      kSarki.gosterCal(o.midi, o.sure * 60 / bpm() * 900);
      o.vuruldu = true;
    }
    if (sg.t > sg.son + 0.5) { sarkiHazirla(); }
  }
  function bekleAdim(dv) {
    var g = sg.gruplar[sg.g];
    if (!g) return sarkiBitti();
    sg.t = Math.min(sg.t + dv, g.bas);
  }
  function akisAdim(dv) {
    sg.t += dv;
    var tol = akisTol();
    sg.olaylar.forEach(function (o) { if (!o.vuruldu && !o.kacti && sg.t > o.bas + tol) { o.kacti = true; } });
    if (sg.t > sg.son + 1) sarkiBitti();
  }
  function akisTol() { var v = 60 / bpm(); return Math.max(0.15, Math.min(0.3, 0.3 * v)) / v; }   // vuruş cinsinden
  function eslikAdim() {
    if (sg.durum !== "caliyor" || !sg.eslik.length) return;
    while (sg.eslikI < sg.eslik.length && sg.eslik[sg.eslikI].bas <= sg.t + 1e-6) {
      var o = sg.eslik[sg.eslikI++];
      S.cal(o.midi, { sure: o.sure * 60 / bpm() * 0.9, guc: 0.35 });
    }
  }
  function sarkiGirdi(m, kaynak) {
    if (!sg || sg.durum !== "caliyor") return;
    var oktav = kaynak === "mic";
    if (kaynak === "mic") kSarki.gosterCal(m, 300);
    if (sgAyar.mod === "bekle") {
      var g = sg.gruplar[sg.g];
      if (!g) return;
      var es = g.notalar.filter(function (o) { return !sg.basili[o.midi] && L.ayniNota(m, o.midi, oktav); })[0];
      if (es) {
        sg.basili[es.midi] = true; es.vuruldu = true;
        kSarki.isaretle(es.midi, "dogru", 300);
        if (g.notalar.every(function (o) { return sg.basili[o.midi]; })) {
          if (!sg.hatali[sg.g]) sg.ilkDogru++;
          sg.g++; sg.basili = {};
          if (sg.t < g.bas) sg.t = g.bas;
          if (sg.g >= sg.gruplar.length) { setTimeout(sarkiBitti, 500); }
        }
        hedefleriGoster();
      } else if (!g.notalar.some(function (o) { return L.ayniNota(m, o.midi, oktav); })) {
        sg.hatali[sg.g] = true;
        kSarki.isaretle(m, "yanlis", 400);
      }
    } else {
      var tol = akisTol(), en = null, enF = Infinity;
      sg.olaylar.forEach(function (o) {
        if (o.vuruldu || !L.ayniNota(m, o.midi, oktav)) return;
        var f = Math.abs(o.bas - sg.t);
        if (f <= tol && f < enF) { en = o; enF = f; }
      });
      if (en) { en.vuruldu = true; sg.isabet++; kSarki.isaretle(en.midi, "dogru", 300); }
      else kSarki.isaretle(m, "yanlis", 400);
    }
  }
  function sarkiBitti() {
    if (!sg || sg.durum !== "caliyor") return;
    sg.durum = "bitti";
    cancelAnimationFrame(raf);
    var toplam = sgAyar.mod === "bekle" ? sg.gruplar.length : sg.olaylar.length;
    var dogru = sgAyar.mod === "bekle" ? sg.ilkDogru : sg.isabet;
    var p = L.puan(dogru, toplam);
    var yeni = L.sarkiSonuc(kayit, sg.s.id, p, G.today());
    kaydet();
    akt.tamam = true; akt.soru += toplam; akt.dogru += dogru;
    var s = sg.s, ayar = Object.assign({}, sgAyar);
    sonucGoster({ ikon: p >= 90 ? "🌟" : p >= 70 ? "🎶" : "🎹", baslik: s.ad + ": %" + p + " " + yildiz(p),
      alt: (sgAyar.mod === "bekle" ? "İlk denemede doğru: " : "Zamanında çalınan: ") + dogru + " / " + toplam + (yeni && p > 0 ? " · yeni rekor!" : ""),
      ayrinti: (sgAyar.hiz < 1 ? "Yavaşta rahat çalıyorsan Normal hıza geç. " : "") + (sgAyar.el === "sag" && s.sol ? "Sağ el oturunca sol eli, sonra iki eli dene." : ""),
      tekrar: function () { sgAyar = ayar; sarkiAc(s); }, geri: "sarkilar" });
  }
  function sarkiDur() {
    cancelAnimationFrame(raf);
    if (sg && (sg.durum === "caliyor" || sg.durum === "demo")) sg.durum = "hazir";
    $("sgDinle").textContent = "🔊 Dinle";
    $("sgBasla").textContent = "▶ Çal";
  }

  /* Düşen notalar (canvas) */
  function ciz() {
    var cv = $("sgCanvas"), kap = $("sgDusus");
    if (!sg || !kap.clientWidth) return;
    var dpr = window.devicePixelRatio || 1, W = kap.clientWidth, H = kap.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px"; }
    var c = cv.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    var gorunen = 5, ppb = H / gorunen;
    /* ölçü çizgileri */
    c.strokeStyle = "rgba(255,255,255,.08)"; c.lineWidth = 1;
    var olcu = sg.s.olcu[0];
    for (var b = Math.ceil(sg.t / olcu) * olcu; b < sg.t + gorunen; b += olcu) {
      var yy = H - (b - sg.t) * ppb;
      c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke();
    }
    var kw = kSarki.el.clientWidth || W, ox = (W - kw) / 2;
    var aktifG = sg.gruplar[sg.g];
    sg.olaylar.forEach(function (o) {
      if (o.bas > sg.t + gorunen || o.bas + o.sure < sg.t - 1) return;
      var k = kSarki.tusKonum(o.midi); if (!k) return;
      var x = ox + kw * k.sol / 100, w = kw * k.gen / 100;
      var y1 = H - (o.bas - sg.t) * ppb, y0 = H - (o.bas + o.sure - sg.t) * ppb + 3;
      var renk = o.vuruldu ? "#A8E86A" : o.kacti ? "#FF8A6B" : o.el === "sol" ? "#6FC8FF" : "#FFD166";
      if (sgAyar.mod === "bekle" && sg.durum === "caliyor" && aktifG && aktifG.notalar.indexOf(o) >= 0 && !o.vuruldu) renk = "#FFE9A8";
      c.fillStyle = renk;
      c.globalAlpha = o.vuruldu ? 0.55 : 1;
      yuvarlak(c, x + 2, y0, w - 4, Math.max(8, y1 - y0), 7);
      c.fill();
      c.globalAlpha = 1;
      if (y1 - y0 > 22 && w > 22) {
        c.fillStyle = "#1A1430"; c.font = "700 " + Math.min(18, Math.max(11, w * 0.34)) + "px Avenir Next, Segoe UI, Roboto, sans-serif";
        c.textAlign = "center"; c.textBaseline = "bottom";
        var b2 = L.bilgi(o.midi), et = kayit.ayar.isim ? b2.ad.replace("♯", "#") : b2.harf.replace("♯", "#");
        c.fillText(et, x + w / 2, y1 - 4);
        if (sg.parmak && y1 - y0 > 44) { var pn = L.parmak(o.midi, o.el); if (pn) { c.font = "600 12px Avenir Next, Segoe UI, sans-serif"; c.fillText(String(pn), x + w / 2, y1 - 24); } }
      }
    });
    /* vuruş çizgisi */
    c.fillStyle = "rgba(255,209,102,.9)"; c.fillRect(0, H - 3, W, 3);
    if (sg.t < 0 && sg.durum === "caliyor" && sgAyar.mod === "akis") {
      c.fillStyle = "#fff"; c.font = "800 64px Avenir Next, Segoe UI, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(String(Math.floor(sg.t + olcu) + 1), W / 2, H / 2);
    }
  }
  function yuvarlak(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  window.addEventListener("resize", function () { if (sg && $("sarki").classList.contains("on")) ciz(); });

  /* ---------------- SONUÇ ---------------- */
  var sonucOpts = null;
  function sonucGoster(o) {
    sonucOpts = o;
    aktBitir();
    $("soIkon").textContent = o.ikon; $("soBaslik").textContent = o.baslik; $("soAlt").textContent = o.alt || "";
    $("soAyrinti").textContent = o.ayrinti || "";
    goster("sonuc", o.geri);
  }
  $("soTekrar").addEventListener("click", function () { if (sonucOpts && sonucOpts.tekrar) sonucOpts.tekrar(); });
  $("soDon").addEventListener("click", anaEkran);

  /* ---------------- başlat ---------------- */
  sarkiYukle().catch(function () { sarkiVeri = { sarkilar: [] }; }).then(function () {
    $("loading").hidden = true;
    anaEkran();
    /* Mikrofon izni daha önce verildiyse ve ayar açıksa: ilk dokunuşta yeniden aç (tarayıcı ses bağlamı dokunuş ister) */
    if (kayit.ayar.mic) {
      var ilk = function () { document.removeEventListener("pointerdown", ilk, true); micAc().then(function (ok) { if (!ok) { kayit.ayar.mic = false; kaydet(); } }); };
      document.addEventListener("pointerdown", ilk, true);
    }
  });
  G.registerSW("../sw.js");
})();
