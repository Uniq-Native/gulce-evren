/* Şekil Atölyesi: menü, bulmaca listeleri, oyun ekranı çerçevesi, kutlama, kayıt.
   - Oyunlar ayrı dosyalarda (tangram.js, pentomino.js, simetri.js, kup.js); her biri window.SekilOyunlar[ad] = { ac, kucuk } verir.
     ac(alan, seviye, ctx) oyunu kurar, { ipucu(), kapat(), yeniden() } döndürür; ctx.bitti() ile çözümü bildirir.
   - İçerik content/tangram.json, pentomino.json, simetri.json; mantık logic.js (GulceSekil).
   - Kayıt Gulce.store "gulce.sekil" (localStorage'a doğrudan yazılmaz). Her çözülen bulmaca bir oturum (Uzay Yolculuğu yakıtı).
   - Ekranlar tarayıcı geçmişine yazılır: tabletin geri tuşu bir önceki ekrana döner.
   - Ses: yalnız Web Audio ile kısa "tık" (parça yerine oturunca) ve kutlama sesi; dosya yok. */
(function () {
  "use strict";
  var G = window.Gulce, S = window.GulceSekil, OY = window.SekilOyunlar || {};
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  if (G.KID !== G.DEFAULT_KID) $("homeLink").href = G.withKid("../");
  $("title").textContent = G.KID === G.DEFAULT_KID ? "Şekil Atölyesi" : G.KIDS + " Şekil Atölyesi";

  var data = S.oku(G.store.get(S.KEY, null));
  function save() { G.store.set(S.KEY, data); }

  var icerik = { tangram: null, pentomino: null, simetri: null };
  var renkler = {};
  var TUR = {
    tangram: { ad: "Tangram", alt: "7 parçayla gölgeyi doldur", ikon: "◭", renk: "coral" },
    pentomino: { ad: "Pentomino", alt: "Beşli kareleri kutuya sığdır", ikon: "▦", renk: "lime" },
    simetri: { ad: "Simetri", alt: "Aynadaki yarıyı boya", ikon: "◐", renk: "sky" },
    kup: { ad: "Küp açınımı", alt: "Hangi kâğıt katlanınca küp olur?", ikon: "⬚", renk: "amber" }
  };
  var tur = null, liste = [], idx = -1, ctl = null, ipucuSay = 0, basla = 0, bitti = false;

  function listesi(t) {
    if (t === "tangram") return (icerik.tangram || {}).siluetler || [];
    if (t === "pentomino") return (icerik.pentomino || {}).bulmacalar || [];
    if (t === "simetri") return (icerik.simetri || {}).seviyeler || [];
    return [];
  }

  function badge() {
    var n = data.sessions.filter(function (s) { return s.date === G.today(); }).length;
    var b = $("todayBadge");
    b.textContent = n ? "Bugün " + n + " bulmaca ✓" : "Bugün yapılmadı";
    b.classList.toggle("on", n > 0);
  }

  /* ---------------- ses (Web Audio, dosyasız) ---------------- */
  var AC = null;
  function ton(frek, sure, gec, tip) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + (gec || 0);
      o.type = tip || "sine"; o.frequency.value = frek;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + sure + 0.02);
    } catch (e) {}
  }
  function tik() { ton(880, 0.08, 0, "triangle"); }
  function kutlamaSesi() { [523, 659, 784, 1047].forEach(function (f, i) { ton(f, 0.22, i * 0.11, "triangle"); }); }

  /* ---------------- ekranlar ve geçmiş ---------------- */
  function goster(id) {
    ["menu", "liste", "oyun"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    window.scrollTo(0, 0);
  }
  function oyunuKapat() { if (ctl) { try { ctl.kapat(); } catch (e) {} ctl = null; } $("alan").textContent = ""; $("party").hidden = true; }
  function git(ekran, push) {
    if (ekran !== "oyun") oyunuKapat();
    if (ekran === "menu") { tur = null; renderMenu(); goster("menu"); }
    else if (ekran === "liste") { renderListe(); goster("liste"); }
    if (push) history.pushState({ ekran: ekran, tur: tur, idx: idx }, "");
  }
  history.replaceState({ ekran: "menu" }, "");
  addEventListener("popstate", function (e) {
    var st = e.state || { ekran: "menu" };
    if (st.ekran === "oyun" && st.tur && (st.tur === "kup" || listesi(st.tur)[st.idx])) { tur = st.tur; oyunAc(st.idx, false); return; }
    if (st.ekran === "liste" && st.tur) { tur = st.tur; git("liste", false); return; }
    git("menu", false);
  });
  function geri() { if (history.state && history.state.ekran !== "menu") history.back(); else git("menu", false); }

  /* ---------------- menü ---------------- */
  function renderMenu() {
    var oz = S.ozet(icerik, data, G.today()), box = $("kartlar");
    box.textContent = "";
    var toplam = oz.tangram.cozulen + oz.pentomino.cozulen + oz.simetri.cozulen;
    $("menuBaslik").textContent = toplam ? "Harika gidiyorsun, " + G.KID + "!" : "Şekil Atölyesi'ne hoş geldin";
    $("menuAlt").textContent = toplam ? toplam + " bulmaca çözdün. Hangi atölyeye gidelim?" : "Parçaları çevir, döndür, yerleştir. Gözün ve aklın birlikte çalışsın!";
    ["tangram", "pentomino", "simetri", "kup"].forEach(function (t) {
      var T = TUR[t], b = el("button", "kart panel k-" + T.renk); b.type = "button";
      var ik = el("span", "kart-resim"); ik.setAttribute("aria-hidden", "true");
      ik.innerHTML = kartResmi(t);
      b.appendChild(ik);
      var y = el("span", "kart-yazi"); y.appendChild(el("b", null, T.ad)); y.appendChild(el("small", null, T.alt));
      b.appendChild(y);
      var say = t === "kup" ? (oz.kup.toplam ? oz.kup.dogru + "/" + oz.kup.toplam + " doğru" : "Yeni") : oz[t].cozulen + "/" + oz[t].toplam;
      var bar = el("span", "kart-bar"), i = el("i");
      if (t !== "kup") i.style.width = (oz[t].toplam ? Math.round(100 * oz[t].cozulen / oz[t].toplam) : 0) + "%";
      else i.style.width = (oz.kup.toplam ? Math.round(100 * oz.kup.dogru / oz.kup.toplam) : 0) + "%";
      bar.appendChild(i);
      y.appendChild(bar);
      b.appendChild(el("span", "kart-say", say));
      b.addEventListener("click", function () {
        tur = t;
        if (t === "kup") oyunAc(0, true); else git("liste", true);
      });
      box.appendChild(b);
    });
  }
  /* Menü kartı resimleri (sabit SVG, dışarıdan metin girmez) */
  function kartResmi(t) {
    if (t === "tangram") return '<svg viewBox="0 0 100 100"><g stroke="#0A0F24" stroke-width="1.5" stroke-linejoin="round">' +
      '<polygon points="28,30 72,30 50,8" fill="#6FC8FF"/><polygon points="28,30 72,30 28,74" fill="#FF8A6B"/><polygon points="72,30 72,74 28,74" fill="#FFD166"/>' +
      '<polygon points="28,52 28,92 8,92" fill="#A8E86A"/><polygon points="72,52 72,92 92,92" fill="#5EE6C8"/><polygon points="38,74 62,74 50,94" fill="#FF9AD5"/></g></svg>';
    if (t === "pentomino") return (icerik.pentomino || {}).bulmacalar || [];
    if (t === "simetri") return (icerik.simetri || {}).seviyeler || [];
    return [];
  }

  function badge() {
    var n = data.sessions.filter(function (s) { return s.date === G.today(); }).length;
    var b = $("todayBadge");
    b.textContent = n ? "Bugün " + n + " bulmaca ✓" : "Bugün yapılmadı";
    b.classList.toggle("on", n > 0);
  }

  /* ---------------- ses (Web Audio, dosyasız) ---------------- */
  var AC = null;
  function ton(frek, sure, gec, tip) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + (gec || 0);
      o.type = tip || "sine"; o.frequency.value = frek;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + sure + 0.02);
    } catch (e) {}
  }
  function tik() { ton(880, 0.08, 0, "triangle"); }
  function kutlamaSesi() { [523, 659, 784, 1047].forEach(function (f, i) { ton(f, 0.22, i * 0.11, "triangle"); }); }

  /* ---------------- ekranlar ve geçmiş ---------------- */
  function goster(id) {
    ["menu", "liste", "oyun"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    window.scrollTo(0, 0);
  }
  function oyunuKapat() { if (ctl) { try { ctl.kapat(); } catch (e) {} ctl = null; } $("alan").textContent = ""; $("party").hidden = true; }
  function git(ekran, push) {
    if (ekran !== "oyun") oyunuKapat();
    if (ekran === "menu") { tur = null; renderMenu(); goster("menu"); }
    else if (ekran === "liste") { renderListe(); goster("liste"); }
    if (push) history.pushState({ ekran: ekran, tur: tur, idx: idx }, "");
  }
  history.replaceState({ ekran: "menu" }, "");
  addEventListener("popstate", function (e) {
    var st = e.state || { ekran: "menu" };
    if (st.ekran === "oyun" && st.tur && (st.tur === "kup" || listesi(st.tur)[st.idx])) { tur = st.tur; oyunAc(st.idx, false); return; }
    if (st.ekran === "liste" && st.tur) { tur = st.tur; git("liste", false); return; }
    git("menu", false);
  });
  function geri() { if (history.state && history.state.ekran !== "menu") history.back(); else git("menu", false); }

  /* ---------------- menü ---------------- */
  function renderMenu() {
    var oz = S.ozet(icerik, data, G.today()), box = $("kartlar");
    box.textContent = "";
    var toplam = oz.tangram.cozulen + oz.pentomino.cozulen + oz.simetri.cozulen;
    $("menuBaslik").textContent = toplam ? "Harika gidiyorsun, " + G.KID + "!" : "Şekil Atölyesi'ne hoş geldin";
    $("menuAlt").textContent = toplam ? toplam + " bulmaca çözdün. Hangi atölyeye gidelim?" : "Parçaları çevir, döndür, yerleştir. Gözün ve aklın birlikte çalışsın!";
    ["tangram", "pentomino", "simetri", "kup"].forEach(function (t) {
      var T = TUR[t], b = el("button", "kart panel k-" + T.renk); b.type = "button";
      var ik = el("span", "kart-resim"); ik.setAttribute("aria-hidden", "true");
      ik.innerHTML = kartResmi(t);
      b.appendChild(ik);
      var y = el("span", "kart-yazi"); y.appendChild(el("b", null, T.ad)); y.appendChild(el("small", null, T.alt));
      b.appendChild(y);
      var say = t === "kup" ? (oz.kup.toplam ? oz.kup.dogru + "/" + oz.kup.toplam + " doğru" : "Yeni") : oz[t].cozulen + "/" + oz[t].toplam;
      var bar = el("span", "kart-bar"), i = el("i");
      if (t !== "kup") i.style.width = (oz[t].toplam ? Math.round(100 * oz[t].cozulen / oz[t].toplam) : 0) + "%";
      else i.style.width = (oz.kup.toplam ? Math.round(100 * oz.kup.dogru / oz.kup.toplam) : 0) + "%";
      bar.appendChild(i);
      y.appendChild(bar);
      b.appendChild(el("span", "kart-say", say));
      b.addEventListener("click", function () {
        tur = t;
        if (t === "kup") oyunAc(0, true); else git("liste", true);
      });
      box.appendChild(b);
    });
  }
  /* Menü kartı resimleri (sabit SVG, dışarıdan metin girmez) */
  function kartResmi(t) {
    if (t === "tangram") return '<svg viewBox="0 0 100 100"><polygon points="50,8 72,30 28,30" fill="#6FC8FF"/><polygon points="28,30 72,30 72,52 28,52" fill="#FFD166"/>' +
      '<polygon points="28,52 50,52 28,74" fill="#FF8A6B"/><polygon points="50,52 72,52 72,74" fill="#FF9AD5"/><polygon points="28,74 50,52 50,96 28,96" fill="#9B8CFF" opacity="0"/>' +
      '<polygon points="10,92 28,74 28,92" fill="#A8E86A"/><polygon points="90,92 72,74 72,92" fill="#5EE6C8"/><polygon points="28,74 72,74 72,92 28,92" fill="#FF8A6B" opacity=".85"/></svg>';
    if (t === "pentomino") return '<svg viewBox="0 0 100 100"><g stroke="#0A0F24" stroke-width="2">' +
      '<path d="M10 10h48v16H26v32H10z" fill="#A8E86A"/><path d="M58 10h32v48H74V26H58z" fill="#FF8A6B"/><path d="M26 26h48v16H58v16H26z" fill="#6FC8FF"/>' +
      '<path d="M10 58h64v16H10z" fill="#FFD166"/><path d="M74 58h16v32H10V74h64z" fill="#9B8CFF"/></g></svg>';
    if (t === "simetri") return '<svg viewBox="0 0 100 100"><g fill="#6FC8FF"><rect x="34" y="14" width="14" height="14"/><rect x="20" y="28" width="28" height="14"/><rect x="6" y="42" width="42" height="14"/><rect x="34" y="56" width="14" height="14"/><rect x="20" y="70" width="14" height="14"/></g>' +
      '<g fill="none" stroke="#6FC8FF" stroke-width="2" stroke-dasharray="3 3"><rect x="52" y="14" width="14" height="14"/><rect x="52" y="28" width="28" height="14"/><rect x="52" y="42" width="42" height="14"/><rect x="52" y="56" width="14" height="14"/><rect x="66" y="70" width="14" height="14"/></g>' +
      '<line x1="50" y1="4" x2="50" y2="96" stroke="#FFD166" stroke-width="3"/></svg>';
    return '<svg viewBox="0 0 100 100"><g stroke="#0A0F24" stroke-width="2" fill="#FFD166"><rect x="38" y="8" width="22" height="22"/><rect x="16" y="30" width="22" height="22"/><rect x="38" y="30" width="22" height="22" fill="#FF8A6B"/><rect x="60" y="30" width="22" height="22"/><rect x="38" y="52" width="22" height="22"/><rect x="38" y="74" width="22" height="22"/></g></svg>';
  }

  /* ---------------- liste ---------------- */
  function gruplar(t) {
    var l = listesi(t);
    if (t === "tangram") return ((icerik.tangram || {}).kademeler || []).map(function (k) {
      return { ad: k.ad, aciklama: k.aciklama, ogeler: l.filter(function (s) { return s.kademe === k.id; }) };
    });
    if (t === "pentomino") return [
      { ad: "Küçük kutular", aciklama: "3 ya da 4 parça. Parçayı tutup kutuya sürükle.", ogeler: l.filter(function (b) { return b.parcalar.length <= 4; }) },
      { ad: "Orta kutular", aciklama: "5-7 parça. Köşelerden başlamak işe yarar.", ogeler: l.filter(function (b) { return b.parcalar.length >= 5 && b.parcalar.length <= 7; }) },
      { ad: "Büyük kutular", aciklama: "8-12 parça. En sonda bütün 12 parçayla 6×10.", ogeler: l.filter(function (b) { return b.parcalar.length >= 8; }) }
    ];
    return [
      { ad: "Dikey ve yatay ayna", aciklama: "Sarı çizgi ayna. Öbür yarıyı aynı renklerle boya.", ogeler: l.filter(function (s) { return s.eksen === "dikey" || s.eksen === "yatay"; }) },
      { ad: "Çapraz ayna", aciklama: "Ayna eğik duruyor: her kare çizginin öbür yanında, aynı uzaklıkta.", ogeler: l.filter(function (s) { return /capraz/.test(s.eksen); }) }
    ];
  }
  function renderListe() {
    var T = TUR[tur], l = listesi(tur), kt = data[tur] || {}, box = $("gruplar");
    $("listeBaslik").textContent = T.ad;
    $("listeSayi").textContent = Object.keys(kt).length + "/" + l.length + " çözüldü";
    box.textContent = "";
    var siradaki = null;
    l.forEach(function (s, i) { if (!siradaki && !kt[s.id] && S.acik(l, kt, i)) siradaki = s; });
    gruplar(tur).forEach(function (g, gi) {
      if (!g.ogeler.length) return;
      var bol = el("section", "grup");
      var h = el("h3"); h.appendChild(el("span", "g-no", String(gi + 1))); h.appendChild(document.createTextNode(g.ad));
      h.appendChild(el("span", "g-say", g.ogeler.filter(function (s) { return kt[s.id]; }).length + "/" + g.ogeler.length));
      bol.appendChild(h);
      bol.appendChild(el("p", "muted small g-ac", g.aciklama));
      var izgara = el("div", "lgrid");
      g.ogeler.forEach(function (s) {
        var i = l.indexOf(s), r = kt[s.id], acik = S.acik(l, kt, i);
        var b = el("button", "lv" + (r ? " bitti" : "") + (acik ? "" : " kilit") + (s === siradaki ? " sira" : "")); b.type = "button";
        var res = el("span", "lv-resim"); res.innerHTML = OY[tur].kucuk(s, renkler); b.appendChild(res);
        b.appendChild(el("span", "lv-ad", ad(s, i)));
        b.appendChild(el("span", "lv-durum", r ? (r.hint ? "✓" : "★") : acik ? "" : "🔒"));
        b.setAttribute("aria-label", ad(s, i) + (r ? ", çözüldü" : acik ? "" : ", kilitli"));
        if (acik) b.addEventListener("click", function () { oyunAc(i, true); }); else b.disabled = true;
        izgara.appendChild(b);
      });
      bol.appendChild(izgara);
      box.appendChild(bol);
    });
    box.appendChild(el("p", "muted small not", tur === "tangram" ? "★ ipucusuz çözdün, ✓ ipucuyla çözdün. Parçayı sürükle; döndürmek için bir kez dokunup yeniden dokun ya da iki parmakla çevir." :
      tur === "pentomino" ? "★ ipucusuz çözdün, ✓ ipucuyla çözdün. Seçili parçaya yeniden dokunursan döner." : "★ ipucusuz çözdün, ✓ ipucuyla çözdün. Parmağını kaydırarak art arda boyayabilirsin."));
  }
  function ad(s, i) {
    if (tur === "tangram") return s.ad;
    if (tur === "pentomino") return s.w + "×" + s.h + " · " + s.parcalar.length + " parça";
    return (i + 1) + ". " + s.ad;
  }

  /* ---------------- oyun ---------------- */
  function mesaj(t, cls) { var m = $("mesaj"); m.textContent = t || ""; m.className = "mesaj" + (cls ? " " + cls : ""); }
  function ipucuYaz() { $("ipucuSay").textContent = ipucuSay ? "×" + ipucuSay : ""; }
  function oyunAc(i, push) {
    oyunuKapat();
    idx = i; ipucuSay = 0; bitti = false; basla = Date.now();
    var l = listesi(tur), s = tur === "kup" ? { id: "tur" } : l[i];
    if (!s) { git("liste", false); return; }
    $("oAd").textContent = tur === "kup" ? "Küp açınımı" : (tur === "tangram" ? s.ad : ad(s, i));
    var chip = tur === "tangram" ? (((icerik.tangram.kademeler || []).filter(function (k) { return k.id === s.kademe; })[0] || {}).ad || "") :
      tur === "pentomino" ? "Pentomino" : tur === "simetri" ? ({ dikey: "Dikey ayna", yatay: "Yatay ayna", capraz: "Çapraz ayna", "ters-capraz": "Ters çapraz" })[s.eksen] : "6 soru";
    $("oChip").textContent = chip;
    $("oyunGeri").textContent = tur === "kup" ? "‹ Atölye" : "‹ Liste";
    $("ipucuBtn").hidden = tur === "kup";
    ipucuYaz(); mesaj("");
    goster("oyun");
    if (push) history.pushState({ ekran: "oyun", tur: tur, idx: i }, "");
    ctl = OY[tur].ac($("alan"), s, {
      S: S, renkler: renkler, tik: tik, mesaj: mesaj, kid: G.KID,
      ipucuOldu: function () { ipucuSay++; ipucuYaz(); },
      bitti: function (ek) { cozumBitti(s, ek || {}); }
    });
  }
  function cozumBitti(s, ek) {
    if (bitti) return; bitti = true;
    var tarih = G.today(), saat = new Date().toTimeString().slice(0, 5), secs = (Date.now() - basla) / 1000;
    var sonuc;
    if (tur === "kup") sonuc = S.kupBitti(data, ek.dogru, ek.toplam, tarih, { time: saat, secs: secs });
    else sonuc = S.cozuldu(data, tur, s.id, ipucuSay, tarih, { time: saat, secs: secs });
    data = sonuc.kayit; save(); badge();
    kutlamaSesi();
    setTimeout(function () { parti(s, ek, sonuc); }, tur === "kup" ? 0 : 650);
  }
  function parti(s, ek, sonuc) {
    var l = listesi(tur), son = tur === "kup" || idx >= l.length - 1;
    $("partyResim").innerHTML = tur === "kup" ? kartResmi("kup") : OY[tur].kucuk(s, renkler, true);
    if (tur === "kup") {
      $("partyTitle").textContent = ek.dogru === ek.toplam ? "Hepsi doğru!" : "Tur bitti!";
      $("partySub").textContent = ek.toplam + " sorudan " + ek.dogru + " doğru.";
    } else {
      $("partyTitle").textContent = tur === "tangram" ? s.ad + " tamam!" : "Harika!";
      $("partySub").textContent = (ipucuSay ? ipucuSay + " ipucuyla çözdün." : "Hiç ipucu almadan çözdün!") + (tur === "tangram" && s.en ? " İngilizcesi: " + s.en + "." : "");
    }
    var not = $("partyNot");
    not.hidden = !(sonuc && sonuc.ilk);
    not.textContent = "Yeni bulmaca çözüldü · uzay gemine yakıt!";
    $("partySonraki").textContent = tur === "kup" ? "Yeni tur ›" : son ? "Listeye dön" : "Sonraki ›";
    $("partyListe").hidden = tur !== "kup" && son;
    $("partyListe").textContent = tur === "kup" ? "Atölyeye dön" : "Listeye dön";
    var burst = $("burst"); burst.textContent = "";
    ["★", "✦", "◆", "▲", "■", "●", "★", "✦", "◆", "▲"].forEach(function (c, i) {
      var sp = el("span", null, c), a = (i / 10) * Math.PI * 2;
      sp.style.setProperty("--x", Math.round(Math.cos(a) * 190) + "px"); sp.style.setProperty("--y", Math.round(Math.sin(a) * 150) + "px");
      sp.style.color = ["#FFD166", "#6FC8FF", "#FF8A6B", "#A8E86A", "#9B8CFF"][i % 5];
      burst.appendChild(sp);
    });
    $("party").hidden = false;
  }
  $("partySonraki").addEventListener("click", function () {
    $("party").hidden = true;
    if (tur === "kup") { oyunAc(0, false); return; }
    var l = listesi(tur);
    if (idx < l.length - 1) { history.replaceState({ ekran: "oyun", tur: tur, idx: idx + 1 }, ""); oyunAc(idx + 1, false); }
    else geri();
  });
  $("partyListe").addEventListener("click", function () { $("party").hidden = true; geri(); });
  $("oyunGeri").addEventListener("click", geri);
  $("listeGeri").addEventListener("click", geri);
  $("ipucuBtn").addEventListener("click", function () { if (ctl && !bitti) ctl.ipucu(); });

  /* ---------------- yükleme ---------------- */
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  Promise.all([getJSON("content/tangram.json"), getJSON("content/pentomino.json"), getJSON("content/simetri.json")])
    .then(function (j) {
      icerik.tangram = j[0]; icerik.pentomino = j[1]; icerik.simetri = j[2];
      renkler = j[2].renkler || {};
      $("loading").hidden = true;
      badge(); renderMenu();
    })
    .catch(function () { $("loading").textContent = "Bulmacalar yüklenemedi. İnternete bağlanıp yeniden dene."; });

  addEventListener("pageshow", function (e) { if (e.persisted && icerik.tangram) { data = S.oku(G.store.get(S.KEY, null)); badge(); if (!tur) renderMenu(); } });
  /* Deneme kancası (yalnız tarayıcı denetimi için) */
  window.GulceSekilDeneme = { ac: function (t, i) { tur = t; oyunAc(i, true); return !!ctl; }, ctl: function () { return ctl; } };
  G.registerSW("../sw.js");
})();
