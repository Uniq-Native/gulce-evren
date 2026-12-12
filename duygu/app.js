/* Duygu Pusulası: menü, günlük seçim, üç kısa etkinlik, nefes molası, duygu kelimeleri.
   - İçerik content/duygular.json; mantık logic.js (GulceDuygu).
   - İlerleme Gulce.store "gulce.duygu": yalnız etkinlik türü, süre ve eşleştirme sayısı (duygu içeriği yok).
   - Günlük seçim yalnız bu cihazda: localStorage "duygupusulasi.gunluk" + Gulce.NS (gulce.* değil, buluta gitmez).
     Bu dosyada localStorage'a yazan tek yer gunlukKaydet()'tir.
   - Ses: İngilizce kelimeler cihazın speechSynthesis'i ile; nefes molasında isteğe bağlı yumuşak ton (Web Audio). Ses dosyası yok.
   - Hareket azaltma tercihinde nefes şekli büyüyüp küçülmez; adım yazısı ve sayaç kalır, renk yavaşça değişir.
   - Ekranlar tarayıcı geçmişine yazılır: tabletin geri tuşu bir önceki ekrana döner. */
(function () {
  "use strict";
  var G = window.Gulce, D = window.GulceDuygu;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  if (G.KID !== G.DEFAULT_KID) $("homeLink").href = G.withKid("../");
  $("title").textContent = G.KID === G.DEFAULT_KID ? "Duygu Pusulası" : G.KIDS + " Duygu Pusulası";
  var AZ_HAREKET = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  var icerik = null, DH = {};
  var data = D.oku(G.store.get(D.KEY, null));
  function oturum(s) {
    var now = new Date();
    s.date = G.today(); s.time = (now.getHours() < 10 ? "0" : "") + now.getHours() + ":" + (now.getMinutes() < 10 ? "0" : "") + now.getMinutes();
    var r = D.oturumEkle(data, s);
    if (r.eklendi) { data = r.kayit; G.store.set(D.KEY, data); }
    badge();
    return r.eklendi;
  }
  function badge() {
    var n = data.sessions.filter(function (s) { return s.date === G.today(); }).length, b = $("todayBadge");
    b.textContent = n ? "Bugün " + n + " etkinlik ✓" : "Bugün yapılmadı";
    b.classList.toggle("on", n > 0);
  }

  /* ---------------- ses ---------------- */
  var ses = null;
  function sesSec() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices() || [];
    var gb = vs.filter(function (v) { return /^en[-_]GB/i.test(v.lang); }), en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var iyi = function (l) { return l.filter(function (v) { return /google|natural|enhanced|premium/i.test(v.name); })[0] || l[0]; };
    ses = iyi(gb) || iyi(en) || null;
  }
  if (window.speechSynthesis) { sesSec(); speechSynthesis.onvoiceschanged = sesSec; }
  function soyle(metin) {
    if (!window.speechSynthesis || !metin) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(metin);
      u.lang = "en-GB"; if (ses) u.voice = ses; u.rate = 0.8;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function sustur() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }

  /* ---------------- ortak parçalar ---------------- */
  function resim(d, cls) {
    var yol = D.gorselYolu(d);
    var k = el("span", "yuz" + (cls ? " " + cls : "") + (yol ? "" : " yazili"));
    if (yol) { var im = new Image(); im.alt = ""; im.src = "../" + yol; im.draggable = false; k.appendChild(im); }
    else k.appendChild(el("span", "yuz-harf", d.tr.charAt(0)));
    return k;
  }
  function goster(id) {
    ["menu", "etkinlik", "nefes", "kelimeler"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    window.scrollTo(0, 0);
  }
  function kapatHepsi() { nefesDurdur(); sustur(); $("bitis").hidden = true; $("hepsi").hidden = true; }
  function git(ekran, push, arg) {
    kapatHepsi();
    if (ekran === "menu") { renderMenu(); goster("menu"); }
    else if (ekran === "nefes") { nefesKur(); goster("nefes"); }
    else if (ekran === "kelimeler") { renderKelimeler(); goster("kelimeler"); }
    else if (ekran === "etkinlik") { etkinlikAc(arg); goster("etkinlik"); }
    if (push) history.pushState({ ekran: ekran, arg: arg || null }, "");
  }
  history.replaceState({ ekran: "menu" }, "");
  addEventListener("popstate", function (e) { var st = e.state || { ekran: "menu" }; git(st.ekran || "menu", false, st.arg); });
  function geri() { if (history.state && history.state.ekran !== "menu") history.back(); else git("menu", false); }
  $("etkinlikGeri").onclick = geri; $("nefesGeri").onclick = geri; $("kelimeGeri").onclick = geri;
  $("bitisMenu").onclick = geri;
  $("bitisNefes").onclick = function () { history.replaceState({ ekran: "nefes" }, ""); git("nefes", false); };

  function bitis(baslik, alt, nefesOner) {
    $("bitisBaslik").textContent = baslik;
    $("bitisAlt").textContent = alt;
    $("bitisNefes").hidden = !nefesOner;
    $("bitis").hidden = false;
    setTimeout(function () { $("bitisMenu").focus(); }, 50);
  }

  /* ---------------- günlük seçim (yalnız bu cihaz) ---------------- */
  var GUNLUK_KEY = D.gunlukAnahtar(G.NS);
  var HIZLI = ["mutlu", "heyecanli", "sakin", "yorgun", "sikilmis", "uzgun", "kizgin", "endiseli"];
  function gunlukOku() {
    var ham = null;
    try { ham = JSON.parse(localStorage.getItem(GUNLUK_KEY) || "null"); } catch (e) { ham = null; }
    return D.gunlukOku(ham, G.today());
  }
  function gunlukKaydet(id) {
    var yeni = D.gunlukYaz(gunlukOku(), G.today(), id);
    try {
      if (Object.keys(yeni).length) localStorage.setItem(GUNLUK_KEY, JSON.stringify(yeni));
      else localStorage.removeItem(GUNLUK_KEY);
    } catch (e) {}
  }
  function gunlukNotu(d) {
    if (d.zor) return "Böyle hissetmek olur. İstersen bir nefes molası ver ya da güvendiğin bir büyüğe anlat.";
    if (d.grup === "nese") return "Ne güzel! Seni böyle hissettiren şeyi düşünebilirsin.";
    return "Fark ettin, bu güzel. Duygular gün içinde değişebilir.";
  }
  function gunlukSec(id) {
    gunlukKaydet(id);
    var d = DH[id]; if (d) soyle("I feel " + d.en + ".");
    $("hepsi").hidden = true;
    renderGunluk();
  }
  function renderGunluk() {
    var kayit = gunlukOku(), bugun = kayit[G.today()], d = bugun && DH[bugun];
    var sec = $("gunlukSec"); sec.textContent = "";
    $("gunlukCevap").hidden = !d; sec.hidden = !!d;
    if (!d) {
      HIZLI.forEach(function (id) {
        var x = DH[id]; if (!x) return;
        var b = el("button", "g-yuz"); b.type = "button"; b.setAttribute("aria-label", x.tr);
        b.appendChild(resim(x)); b.appendChild(el("small", null, x.tr));
        b.onclick = function () { gunlukSec(id); };
        sec.appendChild(b);
      });
      var baska = el("button", "g-yuz g-baska"); baska.type = "button";
      baska.appendChild(el("span", "yuz yazili", "…")); baska.appendChild(el("small", null, "Başka"));
      baska.onclick = hepsiAc;
      sec.appendChild(baska);
      return;
    }
    var im = $("gunlukResim");
    if (D.gorselYolu(d)) { im.hidden = false; im.src = "../" + D.gorselYolu(d); } else im.hidden = true;
    $("gunlukAd").textContent = "Bugün: " + d.tr + " · " + d.en;
    $("gunlukNot").textContent = gunlukNotu(d);
    var h = $("gunlukHafta"); h.textContent = "";
    for (var i = 6; i >= 0; i--) {
      var g = new Date(); g.setDate(g.getDate() - i);
      var gk = G.dayKey(g), x = DH[kayit[gk]], c = el("span", "g-gun" + (i === 0 ? " bugun" : ""));
      if (x && D.gorselYolu(x)) { var m = new Image(); m.alt = x.tr; m.src = "../" + D.gorselYolu(x); c.appendChild(m); }
      else if (x) c.appendChild(el("i", null, x.tr.charAt(0)));
      c.appendChild(el("small", null, ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"][g.getDay()]));
      h.appendChild(c);
    }
  }
  function hepsiAc() {
    var box = $("hepsiIzgara"); box.textContent = "";
    var bugun = gunlukOku()[G.today()];
    icerik.duygular.forEach(function (d) {
      var b = el("button", "g-yuz" + (bugun === d.id ? " on" : "")); b.type = "button";
      b.appendChild(resim(d)); b.appendChild(el("small", null, d.tr));
      b.onclick = function () { gunlukSec(d.id); };
      box.appendChild(b);
    });
    $("gunlukSil").hidden = !bugun;
    $("hepsi").hidden = false;
  }
  $("gunlukDegis").onclick = hepsiAc;
  $("hepsiKapat").onclick = function () { $("hepsi").hidden = true; };
  $("gunlukSil").onclick = function () { gunlukKaydet(null); $("hepsi").hidden = true; renderGunluk(); };

  /* ---------------- menü ---------------- */
  var KARTLAR = [
    { id: "durum", ad: "Ne hissederdin?", alt: "Durumu oku, duygularını seç", renk: "coral" },
    { id: "eslestir", ad: "Yüz ve kelime", alt: "Duyguyu yüzle eşleştir", renk: "sky" },
    { id: "termometre", ad: "Duygu termometresi", alt: "Ne kadar güçlü? 1'den 5'e", renk: "amber" },
    { id: "nefes", ad: "Nefes molası", alt: "1-3 dakika sakin nefes", renk: "aurora" },
    { id: "kelimeler", ad: "Duygu kelimeleri", alt: "20 duygu, Türkçe ve İngilizce", renk: "nova" }
  ];
  function kartResmi(id) {
    if (id === "durum") return '<svg viewBox="0 0 100 100"><rect x="10" y="16" width="62" height="44" rx="10" fill="#FF8A6B"/><path d="M24 60 L22 74 L38 60Z" fill="#FF8A6B"/>' +
      '<rect x="20" y="28" width="40" height="5" rx="2.5" fill="#0A0F24" opacity=".55"/><rect x="20" y="40" width="28" height="5" rx="2.5" fill="#0A0F24" opacity=".55"/>' +
      '<circle cx="72" cy="70" r="18" fill="#FFD166" stroke="#0A0F24" stroke-width="2.5"/><circle cx="66" cy="66" r="2.4" fill="#0A0F24"/><circle cx="78" cy="66" r="2.4" fill="#0A0F24"/><path d="M65 75 Q72 81 79 75" fill="none" stroke="#0A0F24" stroke-width="2.5" stroke-linecap="round"/></svg>';
    if (id === "eslestir") return '<svg viewBox="0 0 100 100"><circle cx="30" cy="34" r="20" fill="#6FC8FF" stroke="#0A0F24" stroke-width="2.5"/><circle cx="23" cy="30" r="2.6" fill="#0A0F24"/><circle cx="37" cy="30" r="2.6" fill="#0A0F24"/><path d="M22 41 Q30 48 38 41" fill="none" stroke="#0A0F24" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="52" y="60" width="40" height="22" rx="8" fill="#EEF1FF"/><rect x="58" y="68" width="28" height="6" rx="3" fill="#0A0F24" opacity=".6"/>' +
      '<path d="M44 46 Q58 46 64 58" fill="none" stroke="#FFD166" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 7"/></svg>';
    if (id === "termometre") return '<svg viewBox="0 0 100 100"><rect x="40" y="10" width="20" height="62" rx="10" fill="#EEF1FF"/><circle cx="50" cy="78" r="14" fill="#FF8A6B"/><rect x="45" y="40" width="10" height="36" rx="5" fill="#FF8A6B"/>' +
      '<g stroke="#A3AACD" stroke-width="3" stroke-linecap="round"><path d="M66 20h10"/><path d="M66 32h7"/><path d="M66 44h10"/><path d="M66 56h7"/></g></svg>';
    if (id === "nefes") return '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="none" stroke="#5EE6C8" stroke-width="3" opacity=".35"/><circle cx="50" cy="50" r="28" fill="none" stroke="#5EE6C8" stroke-width="3" opacity=".6"/><circle cx="50" cy="50" r="17" fill="#5EE6C8"/>' +
      '<path d="M43 50 Q46.5 54 50 50 Q53.5 46 57 50" fill="none" stroke="#0A0F24" stroke-width="2.5" stroke-linecap="round"/></svg>';
    return '<svg viewBox="0 0 100 100"><rect x="12" y="22" width="76" height="56" rx="12" fill="#9B8CFF"/><text x="50" y="62" text-anchor="middle" font-family="Avenir Next, sans-serif" font-weight="800" font-size="30" fill="#0A0F24">Aa</text></svg>';
  }
  function renderMenu() {
    var box = $("kartlar"); box.textContent = "";
    var h = D.haftalik(data, G.today());
    KARTLAR.forEach(function (k) {
      var b = el("button", "kart panel k-" + k.renk); b.type = "button";
      var r = el("span", "kart-resim"); r.setAttribute("aria-hidden", "true"); r.innerHTML = kartResmi(k.id); b.appendChild(r);
      var y = el("span", "kart-yazi"); y.appendChild(el("b", null, k.ad)); y.appendChild(el("small", null, k.alt)); b.appendChild(y);
      if (k.id === "nefes" && h.nefes) b.appendChild(el("span", "kart-say", "Bu hafta " + h.nefes));
      b.onclick = function () {
        if (k.id === "nefes" || k.id === "kelimeler") git(k.id, true);
        else git("etkinlik", true, k.id);
      };
      box.appendChild(b);
    });
    renderGunluk();
  }

  /* ---------------- etkinlik çerçevesi ---------------- */
  var tur = null;   // { tip, liste, i, ... }
  function adimCiz(i, n) {
    var a = $("eAdim"); a.textContent = "";
    for (var k = 0; k < n; k++) a.appendChild(el("i", k < i ? "ok" : k === i ? "simdi" : ""));
    $("eSayac").textContent = Math.min(i + 1, n) + "/" + n;
  }
  function etkinlikAc(tip) {
    var alan = $("alan"); alan.textContent = ""; alan.className = "alan panel e-" + tip;
    if (tip === "durum") { tur = { tip: tip, liste: D.durumTuru(icerik, 3), i: 0, basla: Date.now() }; $("eBaslik").textContent = "Ne hissederdin?"; durumCiz(); }
    else if (tip === "eslestir") { tur = { tip: tip, liste: D.eslestirmeTuru(icerik, 6), i: 0, dogru: 0, basla: Date.now() }; $("eBaslik").textContent = "Yüz ve kelime"; eslestirCiz(); }
    else { tur = { tip: "termometre", liste: D.termometreTuru(icerik, 3), i: 0, guclu: false, basla: Date.now() }; $("eBaslik").textContent = "Duygu termometresi"; termoCiz(); }
  }
  function sonraki(ciz) {
    tur.i++;
    if (tur.i < tur.liste.length) { ciz(); return; }
    adimCiz(tur.liste.length, tur.liste.length);
    var secs = Math.round((Date.now() - tur.basla) / 1000);
    if (tur.tip === "durum") {
      oturum({ tur: "durum", secs: secs });
      bitis("Duyguları düşündün", "Aynı durumda farklı duygular hissedilebilir. Duygulara ad koymak onları anlamayı kolaylaştırır.", false);
    } else if (tur.tip === "eslestir") {
      oturum({ tur: "eslestir", secs: secs, dogru: tur.dogru, toplam: tur.liste.length });
      bitis(tur.liste.length + " yüzden " + tur.dogru + " tanesini eşleştirdin", tur.dogru === tur.liste.length ? "Hepsi doğru! Duygu kelimelerini çok iyi tanıyorsun." : "Yüzlere dikkatle bakmak duyguları tanımaya yardım eder.", false);
    } else {
      oturum({ tur: "termometre", secs: secs });
      bitis("Termometre tamam", "Duyguların gücü değişebilir; güçlü bir duygu da zamanla hafifler.", tur.guclu);
    }
  }
  function altSatir(alan) {
    var alt = el("div", "e-alt"); alan.appendChild(alt);
    return alt;
  }
  function sonrakiDugme(alt, ciz) {
    var b = el("button", "key primary", tur.i + 1 < tur.liste.length ? "Sonraki ›" : "Bitir"); b.type = "button";
    b.onclick = function () { sonraki(ciz); };
    alt.appendChild(b);
    setTimeout(function () { b.focus(); }, 30);
    return b;
  }

  /* (1) Ne hissederdin? Doğru/yanlış yok: 1-3 duygu seç, sonra ne yapabileceğini seç. */
  function durumCiz() {
    var s = tur.liste[tur.i], alan = $("alan"); alan.textContent = "";
    adimCiz(tur.i, tur.liste.length);
    var kart = el("div", "d-kart");
    kart.appendChild(el("div", "d-metin", s.metin));
    alan.appendChild(kart);
    var govde = el("div", "d-govde"); alan.appendChild(govde);
    var secilen = [];
    var soru = el("div", "d-soru"); soru.appendChild(el("b", null, "Bu durumda ne hissedebilirsin?")); soru.appendChild(el("span", "muted", " Bir, iki ya da üç duygu seç."));
    govde.appendChild(soru);
    var ciplar = el("div", "d-ciplar"); govde.appendChild(ciplar);
    var alt = altSatir(alan), devam = el("button", "key primary", "Devam ›"); devam.type = "button"; devam.disabled = true;
    s.duygular.forEach(function (id) {
      var d = DH[id]; if (!d) return;
      var b = el("button", "d-cip"); b.type = "button"; b.setAttribute("aria-pressed", "false");
      b.appendChild(resim(d, "kucuk"));
      var y = el("span", "d-cip-yazi"); y.appendChild(el("b", null, d.tr)); y.appendChild(el("small", null, d.en)); b.appendChild(y);
      b.onclick = function () {
        var i = secilen.indexOf(id);
        if (i >= 0) secilen.splice(i, 1);
        else { if (secilen.length >= 3) return; secilen.push(id); soyle(d.en); }
        b.setAttribute("aria-pressed", secilen.indexOf(id) >= 0 ? "true" : "false");
        devam.disabled = !secilen.length;
      };
      ciplar.appendChild(b);
    });
    var emin = el("button", "key small d-emin", "Emin değilim"); emin.type = "button";
    emin.onclick = function () { secilen = []; durumIkinci(s, secilen); };
    alt.appendChild(emin);
    devam.onclick = function () { durumIkinci(s, secilen); };
    alt.appendChild(devam);
  }
  function durumIkinci(s, secilen) {
    var alan = $("alan"), govde = alan.querySelector(".d-govde"), alt = alan.querySelector(".e-alt");
    govde.textContent = ""; alt.textContent = "";
    var hep = el("div", "d-hepsi");
    var adlar = function (l) { return l.map(function (id) { return DH[id] ? DH[id].tr.toLocaleLowerCase("tr-TR") : ""; }).join(", "); };
    hep.appendChild(el("b", null, secilen.length ? "Hepsi olabilir!" : "Emin olmamak da olur."));
    var digerleri = s.duygular.filter(function (id) { return secilen.indexOf(id) < 0; });
    hep.appendChild(el("span", null, (secilen.length ? "Sen " + adlar(secilen) + " seçtin. " : "") +
      "Aynı durumda farklı kişiler farklı şeyler hissedebilir" + (digerleri.length ? (secilen.length ? ", ör. " : ": ") + adlar(digerleri) + "." : ".")));
    govde.appendChild(hep);
    if (s.buyuge) {
      var g = el("div", "guven");
      g.appendChild(el("span", null, "💛")); g.appendChild(el("span", null, "Böyle bir şey olursa güvendiğin bir büyüğe anlat: annene, babana ya da öğretmenine. Yardım istemek cesaret ister."));
      govde.appendChild(g);
    }
    var soru = el("div", "d-soru"); soru.appendChild(el("b", null, "Ne yapabilirsin?")); soru.appendChild(el("span", "muted", " Sana uygun olanı seç."));
    govde.appendChild(soru);
    var sec = el("div", "d-secenek"); govde.appendChild(sec);
    var bitti = false;
    s.yapabilirsin.forEach(function (m) {
      var b = el("button", "d-yap", m); b.type = "button";
      b.onclick = function () {
        if (bitti) return; bitti = true;
        Array.prototype.forEach.call(sec.children, function (c) { c.classList.toggle("on", c === b); c.disabled = true; });
        var not = el("div", "d-not", "Güzel bir fikir! Öbür seçenekler de işe yarayabilir.");
        govde.appendChild(not);
        sonrakiDugme(alt, durumCiz);
      };
      sec.appendChild(b);
    });
  }

  /* (2) Yüz ve kelime: bu bölümde doğru cevap var (resme bak-kelimeyi seç; İngilizceyi dinle-resmi seç) */
  function eslestirCiz() {
    var q = tur.liste[tur.i], d = DH[q.dogru], alan = $("alan"); alan.textContent = "";
    adimCiz(tur.i, tur.liste.length);
    var ust = el("div", "m-ust"), sec = el("div", "m-sec mod-" + q.mod), not = el("div", "m-not"), alt;
    not.setAttribute("role", "status");
    if (q.mod === "resim") {
      ust.appendChild(resim(d, "buyuk"));
      ust.appendChild(el("div", "m-soru", "Bu yüz hangi duyguyu gösteriyor?"));
    } else {
      var k = el("button", "m-kelime"); k.type = "button";
      k.appendChild(el("span", "m-hop", "🔊")); k.appendChild(el("b", null, d.en));
      k.onclick = function () { soyle(d.en); };
      ust.appendChild(k);
      ust.appendChild(el("div", "m-soru", "Hangi yüz \"" + d.en + "\"?"));
      setTimeout(function () { soyle(d.en); }, 250);
    }
    alan.appendChild(ust); alan.appendChild(sec); alt = altSatir(alan); alt.appendChild(not);
    var cevaplandi = false;
    q.secenekler.forEach(function (id) {
      var x = DH[id], b = el("button", "m-btn"); b.type = "button"; b.dataset.id = id;
      if (q.mod === "resim") { b.appendChild(el("b", null, x.tr)); b.appendChild(el("small", null, x.en)); }
      else { b.appendChild(resim(x)); b.setAttribute("aria-label", "Seçenek"); }
      b.onclick = function () {
        if (cevaplandi) return; cevaplandi = true;
        var dogru = id === q.dogru;
        if (dogru) tur.dogru++;
        Array.prototype.forEach.call(sec.children, function (c) {
          c.disabled = true;
          if (c.dataset.id === q.dogru) c.classList.add("dogru"); else if (c === b) c.classList.add("yanlis");
          if (q.mod === "kelime") { var dx = DH[c.dataset.id]; c.appendChild(el("small", "m-ad", dx.tr + " · " + dx.en)); }
        });
        not.className = "m-not " + (dogru ? "iyi" : "kotu");
        not.textContent = dogru ? "Doğru! " + d.tr + " = " + d.en + "." : "Doğrusu: " + d.tr + " (" + d.en + "). Sorun değil, birlikte öğreniyoruz.";
        soyle(d.en);
        sonrakiDugme(alt, eslestirCiz);
      };
      sec.appendChild(b);
    });
  }

  /* (3) Termometre: duygunun gücünü 1-5 göster. Seçim kaydedilmez. */
  function termoCiz() {
    var s = tur.liste[tur.i], d = DH[s.duygu], alan = $("alan"); alan.textContent = "";
    adimCiz(tur.i, tur.liste.length);
    var sol = el("div", "t-sol");
    sol.appendChild(el("div", "d-metin", s.metin));
    var dy = el("div", "t-duygu"); dy.appendChild(resim(d, "orta"));
    var yy = el("div"); yy.appendChild(el("b", null, d.tr)); yy.appendChild(el("small", null, d.en)); dy.appendChild(yy);
    dy.onclick = function () { soyle(d.en); };
    sol.appendChild(dy);
    sol.appendChild(el("div", "d-soru", "Bu durumda bu duygu sende ne kadar güçlü olurdu?"));
    var not = el("div", "t-not"); not.setAttribute("role", "status"); sol.appendChild(not);
    var term = el("div", "t-term"), tup = el("div", "t-tup"), dolu = el("i", "t-dolu"), hazne = el("div", "t-hazne");
    tup.appendChild(dolu);
    var basamak = el("div", "t-basamak");
    for (var v = 5; v >= 1; v--) (function (v) {
      var b = el("button", "t-b t" + v); b.type = "button";
      b.appendChild(el("b", null, String(v))); b.appendChild(el("small", null, D.SEVIYE_AD[v]));
      b.onclick = function () {
        var n = D.termometreNotu(v, d.zor);
        dolu.style.height = (v * 20) + "%"; term.dataset.seviye = v;
        Array.prototype.forEach.call(basamak.children, function (c) { c.classList.toggle("on", c === b); });
        not.textContent = n.metin + " Aynı durumda herkesin termometresi farklı olabilir.";
        if (n.nefes) tur.guclu = true;
        if (!alt.querySelector(".primary")) sonrakiDugme(alt, termoCiz);
      };
      basamak.appendChild(b);
    })(v);
    term.appendChild(basamak); term.appendChild(tup); tup.appendChild(hazne);
    alan.appendChild(sol); alan.appendChild(term);
    var alt = altSatir(alan);
  }

  /* ---------------- nefes molası ---------------- */
  var nAyar = { desen: "kutu", dk: 1, ses: false };
  var nDurum = null;    // { desen, dk, t0, gecen, son, raf, durdu }
  function nefesKur() {
    $("nKur").hidden = false; $("nOyna").hidden = true; $("nKalan").textContent = "";
    var ds = $("nDesen"); ds.textContent = "";
    icerik.nefes.forEach(function (n) {
      var b = el("button", "n-btn n-desen" + (nAyar.desen === n.id ? " on" : "")); b.type = "button";
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", nAyar.desen === n.id ? "true" : "false");
      b.appendChild(el("b", null, n.ad)); b.appendChild(el("small", null, n.alt));
      b.onclick = function () { nAyar.desen = n.id; nefesKur(); };
      ds.appendChild(b);
    });
    var su = $("nSure"); su.textContent = "";
    [1, 2, 3].forEach(function (dk) {
      var b = el("button", "n-btn" + (nAyar.dk === dk ? " on" : ""), dk + " dakika"); b.type = "button";
      b.setAttribute("role", "radio"); b.setAttribute("aria-checked", nAyar.dk === dk ? "true" : "false");
      b.onclick = function () { nAyar.dk = dk; nefesKur(); };
      su.appendChild(b);
    });
    var sb = $("nSes");
    sb.textContent = "Yumuşak ses: " + (nAyar.ses ? "açık" : "kapalı");
    sb.setAttribute("aria-checked", nAyar.ses ? "true" : "false"); sb.classList.toggle("on", nAyar.ses);
  }
  $("nSes").onclick = function () { nAyar.ses = !nAyar.ses; nefesKur(); };
  function desenBul() { return icerik.nefes.filter(function (n) { return n.id === nAyar.desen; })[0] || icerik.nefes[0]; }

  /* Web Audio: nefes alırken yükselen, verirken alçalan çok kısık bir ton; tutarken sessiz. */
  var AC = null;
  function nefesTonu(boy, sn, tutma) {
    if (!nAyar.ses || tutma) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === "suspended") AC.resume();
      var o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime;
      o.type = "sine"; f.type = "lowpass"; f.frequency.value = 700;
      o.frequency.setValueAtTime(boy ? 196 : 294, t); o.frequency.linearRampToValueAtTime(boy ? 294 : 196, t + sn);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + Math.min(1.2, sn / 3));
      g.gain.setValueAtTime(0.05, t + sn * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + sn);
      o.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + sn + 0.05);
    } catch (e) {}
  }
  function fmt(sn) { sn = Math.max(0, Math.ceil(sn)); return Math.floor(sn / 60) + ":" + (sn % 60 < 10 ? "0" : "") + (sn % 60); }
  function nefesBasla() {
    var desen = desenBul();
    nDurum = { desen: desen, dk: nAyar.dk, gecen: 0, t0: performance.now(), son: "", raf: 0, durdu: false };
    $("nKur").hidden = true; $("nOyna").hidden = false;
    var sk = $("nSekil");
    sk.className = "n-sekil n-" + desen.id + (AZ_HAREKET ? " sabit" : "");
    sk.style.transitionDuration = "0s"; sk.classList.add("kucuk");
    $("nIpucu").textContent = desen.id === "kutu" ? "Burnundan al, ağzından yavaşça ver." : "Elini karnına koy: nefes alırken karnın balon gibi şişsin.";
    $("nDur").textContent = "Ara ver";
    if (AC && AC.state === "suspended") AC.resume();
    requestAnimationFrame(function () { nefesAdim(); });
  }
  function nefesAdim() {
    if (!nDurum || nDurum.durdu) return;
    var t = nDurum.gecen + (performance.now() - nDurum.t0) / 1000;
    var an = D.nefesAn(nDurum.desen, nDurum.dk, t), plan = D.nefesPlan(nDurum.desen, nDurum.dk);
    $("nKalan").textContent = fmt(plan.sure - t);
    if (an.bitti) { nefesBitti(plan.sure); return; }
    var adim = nDurum.desen.adimlar[an.adim], anahtar = an.dongu + ":" + an.adim;
    if (anahtar !== nDurum.son) {
      nDurum.son = anahtar;
      var onceki = an.adim ? nDurum.desen.adimlar[an.adim - 1] : nDurum.desen.adimlar[nDurum.desen.adimlar.length - 1];
      var tutma = onceki && onceki.boy === adim.boy && (an.adim > 0 || an.dongu > 0);
      var sk = $("nSekil");
      sk.style.transitionDuration = adim.sn + "s";
      sk.classList.toggle("buyuk", adim.boy === 1); sk.classList.toggle("kucuk", adim.boy !== 1);
      sk.classList.toggle("tut", !!tutma);
      $("nAdim").textContent = adim.ad;
      nefesTonu(adim.boy, adim.sn, tutma);
    }
    $("nSayi").textContent = an.kalan;
    nDurum.raf = requestAnimationFrame(nefesAdim);
  }
  /* Ekrandan çıkınca: nefes molası kaydedilmeden durur */
  function nefesDurdur() {
    if (!nDurum) return;
    if (nDurum.raf) cancelAnimationFrame(nDurum.raf);
    nDurum = null;
  }
  function nefesAra() {
    if (!nDurum) return;
    if (!nDurum.durdu) {
      nDurum.gecen += (performance.now() - nDurum.t0) / 1000; nDurum.durdu = true;
      if (nDurum.raf) cancelAnimationFrame(nDurum.raf);
      $("nAdim").textContent = "Ara verdin"; $("nDur").textContent = "Devam et";
      var sk = $("nSekil"); var cs = getComputedStyle(sk).transform; sk.style.transitionDuration = "0s"; sk.style.transform = cs === "none" ? "" : cs;
    } else {
      nDurum.durdu = false; nDurum.t0 = performance.now(); nDurum.son = "";
      $("nSekil").style.transform = ""; $("nDur").textContent = "Ara ver";
      nefesAdim();
    }
  }
  function nefesBitti(secs) {
    if (nDurum && nDurum.raf) cancelAnimationFrame(nDurum.raf);
    nDurum = null;
    var sayildi = oturum({ tur: "nefes", secs: Math.round(secs) });
    var dk = Math.round(secs / 60);
    if (sayildi) bitis("Nefes molası bitti", (dk >= 1 ? dk + " dakika" : Math.round(secs) + " saniye") + " sakin nefes aldın. Bedenin şimdi nasıl hissediyor?", false);
    else bitis("Kısa bir mola", "Bir dahaki sefere biraz daha uzun deneyebilirsin.", false);
  }
  $("nBasla").onclick = nefesBasla;
  $("nDur").onclick = nefesAra;
  $("nBitir").onclick = function () {
    if (!nDurum) return;
    var dur = nDurum.durdu ? nDurum.gecen : nDurum.gecen + (performance.now() - nDurum.t0) / 1000;
    nefesBitti(dur);
  };
  document.addEventListener("visibilitychange", function () { if (document.hidden && nDurum && !nDurum.durdu) nefesAra(); });

  /* ---------------- duygu kelimeleri ---------------- */
  function renderKelimeler() {
    var box = $("kIzgara"); box.textContent = "";
    icerik.duygular.forEach(function (d) {
      var b = el("button", "k-kart"); b.type = "button";
      b.appendChild(resim(d));
      var y = el("span", "k-yazi"); y.appendChild(el("b", null, d.tr)); y.appendChild(el("small", null, "🔊 " + d.en)); b.appendChild(y);
      b.onclick = function () { soyle(d.en); };
      box.appendChild(b);
    });
  }

  /* ---------------- açılış ---------------- */
  fetch("content/duygular.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
    icerik = j; DH = D.duyguHaritasi(j);
    $("loading").hidden = true;
    badge(); renderMenu();
  }).catch(function () { $("loading").textContent = "Duygu Pusulası yüklenemedi. İnternete bağlanıp yeniden dene."; });

  G.registerSW("../sw.js");
})();
