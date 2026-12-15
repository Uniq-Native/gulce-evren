/* Dünya Kâşifi: harita, kıtalar, okyanuslar, ülkeler, bayraklar, başkentler ve pasaport damgaları.
   Mantık logic.js'te (DunyaLogic), harita çizimi ve dokunma harita.js'te (DunyaHarita).
   İçerik: content/ulkeler.json (adlar, başkentler, bilgiler), content/harita.json (scripts/dunya-veri.mjs üretir), bayrak/*.svg.
   İlerleme: Gulce.store "gulce.dunya" (+ isim soneki). Her tur bir oturumdur; Uzay Yolculuğu'na günde 1 yakıt verir. */
(function () {
  "use strict";
  var G = window.Gulce, L = window.DunyaLogic;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var kayit = L.kayitOku(G.store.get(L.ANAHTAR, null));
  function kaydet() { G.store.set(L.ANAHTAR, kayit); }

  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " Dünya Kâşifi";
    $("title").textContent = G.KIDS + " Dünya Kâşifi";
    $("homeLink").href = G.withKid("../");
  }

  var OYUNLAR = [
    { id: "kita", ad: "Kıtalar ve okyanuslar", alt: "Haritada bul", ikon: "🌍" },
    { id: "harita", ad: "Ülkeyi bul", alt: "Haritada dokun", ikon: "📍" },
    { id: "bayrak", ad: "Bayraklar", alt: "Bayrağı eşleştir", ikon: "🚩" },
    { id: "baskent", ad: "Başkentler", alt: "Başkenti seç", ikon: "🏛️" },
    { id: "ingilizce", ad: "İngilizce adlar", alt: "Dinle ve seç", ikon: "🔊" }
  ];
  var KITA_RENK = { as: "#FFD166", eu: "#6FC8FF", af: "#FF8A6B", na: "#A8E86A", sa: "#5EE6C8", oc: "#D7A8FF", an: "#EEF1FF" };

  /* ---------------- ses ---------------- */
  var ses = null, sesTr = null;
  function sesSec() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices() || [];
    var gb = vs.filter(function (v) { return /^en[-_]GB/i.test(v.lang); }), en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var iyi = function (l) { return l.filter(function (v) { return /google|natural|enhanced|premium/i.test(v.name); })[0] || l[0]; };
    ses = iyi(gb) || iyi(en) || null;
    var tr = vs.filter(function (v) { return /^tr/i.test(v.lang); });
    sesTr = iyi(tr) || null;
  }
  if (window.speechSynthesis) { sesSec(); speechSynthesis.onvoiceschanged = sesSec; }
  /* turkce: başkent adları Türkçe yazımla (Vaşington, Londra) olduğu için Türkçe sesle okunur */
  function soyle(metin, turkce) {
    if (!window.speechSynthesis || !metin) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(metin);
      if (turkce) { u.lang = "tr-TR"; if (sesTr) u.voice = sesTr; u.rate = 0.9; }
      else { u.lang = "en-GB"; if (ses) u.voice = ses; u.rate = 0.85; }
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  var actx = null;
  function bip(iyi) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = "sine"; o.connect(g); g.connect(actx.destination);
      if (iyi) { o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + .09); }
      else { o.frequency.setValueAtTime(240, t); o.frequency.setValueAtTime(180, t + .12); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28);
      o.start(t); o.stop(t + .3);
    } catch (e) {}
  }

  /* ---------------- içerik ---------------- */
  var veri = null, U = {}, hrt = null, harita = null, soruDisi = {};
  function yukle() {
    var a = fetch("content/ulkeler.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("ulkeler"); return r.json(); });
    var b = fetch("content/harita.json").then(function (r) { if (!r.ok) throw new Error("harita"); return r.json(); });
    return Promise.all([a, b]).then(function (r) {
      veri = r[0]; hrt = r[1]; U = L.harita(veri.ulkeler);
      veri.ulkeler.forEach(function (u) { if (!L.sorulur(u)) soruDisi[u.id] = true; });
    });
  }
  function bayrakImg(id, cls) { var im = el("img", cls); im.alt = ""; im.src = "bayrak/" + id + ".svg"; im.draggable = false; return im; }
  function ad(id) { var u = U[id]; return u ? u.tr : ""; }

  /* ---------------- ekranlar ---------------- */
  function goster(id) {
    ["home", "oyun", "bitti", "pasaport"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    if (id === "oyun" && harita) setTimeout(function () { harita.boyutla(); }, 0);
    Geri.ayarla(id === "home" ? null : "Dünya Kâşifi", id === "oyun" ? araVer : function () { tur = null; anaEkran(); }, 1);
  }
  /* Üst geri düğmesi (shared/geri.js): oyun, bitiş ve pasaporttan ana ekrana; Android geri tuşu da aynı */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function bugunRozet() {
    var ok = G.doneOn(kayit.sessions, G.today()), b = $("todayBadge");
    b.textContent = ok ? "Bugün tamam ✓" : "Bugün yapılmadı"; b.classList.toggle("on", ok);
  }

  var secKademe = null;
  function anaEkran() {
    bugunRozet();
    var ks = L.kademeler(veri, kayit);
    if (!secKademe || !ks[secKademe - 1].acik) secKademe = L.enUstAcik(ks);
    var oy = $("oyunlar"); oy.textContent = "";
    OYUNLAR.forEach(function (o) {
      var b = el("button", "panel oyun-kart"); b.type = "button";
      b.appendChild(el("span", "oikon", o.ikon));
      var y = el("span", "oyazi"); y.appendChild(el("b", null, o.ad)); y.appendChild(el("small", null, o.alt)); b.appendChild(y);
      b.addEventListener("click", function () { basla(o.id); });
      oy.appendChild(b);
    });
    var kd = $("kademeler"); kd.textContent = "";
    ks.forEach(function (k) {
      var b = el("button", "kademe" + (k.no === secKademe ? " sec" : "") + (k.acik ? "" : " kilitli")); b.type = "button";
      b.setAttribute("aria-pressed", String(k.no === secKademe));
      var ust = el("span", "kust"); ust.appendChild(el("b", null, k.no + ". " + k.ad)); ust.appendChild(el("span", "ksayi", k.damga + "/" + k.toplam)); b.appendChild(ust);
      var bar = el("span", "kbar"), i = el("i"); i.style.width = Math.round(100 * k.damga / k.toplam) + "%"; bar.appendChild(i); b.appendChild(bar);
      b.appendChild(el("small", null, k.acik ? k.alt : "🔒 " + (k.no - 1) + ". kademede " + k.gerek + " damga daha"));
      b.disabled = !k.acik;
      b.addEventListener("click", function () { secKademe = k.no; anaEkran(); });
      kd.appendChild(b);
    });
    var d = L.damgalar(veri, kayit).length;
    $("pasSayi").textContent = d + " damga";
    $("pasAlt").textContent = d ? "Pasaportunu aç, damgalarına bak." : "Her ülkeyi 3 kez bil, damgası pasaportuna girsin.";
    goster("home");
  }

  /* ---------------- tur ---------------- */
  var tur = null;
  function basla(oyun) {
    var sorular;
    if (oyun === "kita") sorular = L.kitaTuru(kayit, L.TUR_UZUNLUGU);
    else sorular = L.turSec(veri, kayit, secKademe, oyun, L.TUR_UZUNLUGU).map(function (id, i) { return { tur: "ulke", id: id, cesit: i % 2 }; });
    tur = { oyun: oyun, kademe: oyun === "kita" ? 0 : secKademe, sorular: sorular, i: 0, dogru: 0, cevap: 0, bas: Date.now(), damgalar: [] };
    $("qOyun").textContent = OYUNLAR.filter(function (o) { return o.id === oyun; })[0].ad;
    goster("oyun");
    soru();
  }

  function haritaHazirla() {
    if (!harita) {
      harita = window.DunyaHarita.olustur($("haritaKap"), hrt, { soruDisi: soruDisi, onTap: dokunus });
      $("zArti").addEventListener("click", function () { harita.yakinlas(1 / 1.5); });
      $("zEksi").addEventListener("click", function () { harita.yakinlas(1.5); });
      $("zSifir").addEventListener("click", function () { harita.sifirla(); });
    }
    harita.temizle();
  }
  /* Kademe 2 (Avrupa) soruları Avrupa'ya yakın açılır (Atlas Okyanusu'ndaki adalar ve Svalbard hariç sabit kutu) */
  function avrupaKutu() {
    var a = L.haritaya(hrt, -11, 71), b = L.haritaya(hrt, 42, 35), c = L.haritaya(hrt, -11, 35);
    return [Math.min(a[0], c[0]), a[1], b[0], b[1]];
  }

  var bekle = false;   // cevap verildi, Devam bekleniyor
  function soru() {
    var q = tur.sorular[tur.i];
    bekle = false;
    $("progBar").style.width = Math.round(100 * tur.i / tur.sorular.length) + "%";
    $("qSayi").textContent = (tur.i + 1) + " / " + tur.sorular.length;
    $("feedback").hidden = true;
    $("ipucu").hidden = true;
    var sb = $("sBayrak"); sb.hidden = true; sb.removeAttribute("src");
    $("sDinle").hidden = true; $("sAlt").textContent = "";
    var harit = tur.oyun === "kita" || tur.oyun === "harita";
    $("haritaKap").hidden = !harit;
    $("secenekler").hidden = harit;
    $("soru").classList.toggle("haritali", harit);
    if (harit) {
      haritaHazirla();
      if (tur.oyun === "harita" && tur.kademe === 2) harita.odakla(avrupaKutu(), 0.05); else harita.sifirla();
    }
    var m = $("sMetin");
    if (tur.oyun === "kita") {
      var t = q.tur === "kita" ? L.kitaAdi(q.id) : L.okyanusAdi(q.id);
      m.textContent = L.belirtme(t.ad) + " bul";
      $("sAlt").textContent = (t.alt ? t.alt + " · " : "") + t.en;
      $("sDinle").hidden = false; $("sDinle").onclick = function () { soyle(t.en); };
      $("ipucu").textContent = q.tur === "kita" ? "Kıtadaki bir ülkeye dokun." : "Okyanusun suyuna dokun."; $("ipucu").hidden = false;
      return;
    }
    var u = U[q.id];
    if (tur.oyun === "harita") {
      m.textContent = L.belirtme(u.tr) + " bul";
      $("ipucu").textContent = "İki parmakla yakınlaştırabilirsin."; $("ipucu").hidden = false;
      return;
    }
    var sec = $("secenekler"); sec.textContent = ""; sec.className = "secenekler";
    var ids;
    if (tur.oyun === "bayrak") {
      ids = L.secenekler(veri, q.id, "id", 4);
      if (q.cesit === 0) {
        m.textContent = L.tamlayan(u.tr) + " bayrağı hangisi?";
        sec.classList.add("bayraklar");
        ids.forEach(function (id) { var b = secenek(id, q.id); b.appendChild(bayrakImg(id, "obayrak")); sec.appendChild(b); });
      } else {
        m.textContent = "Bu hangi ülkenin bayrağı?";
        sb.src = "bayrak/" + q.id + ".svg"; sb.hidden = false; sb.classList.add("buyuk");
        ids.forEach(function (id) { var b = secenek(id, q.id); b.textContent = ad(id); sec.appendChild(b); });
      }
    } else if (tur.oyun === "baskent") {
      ids = L.secenekler(veri, q.id, "baskent", 4);
      m.textContent = L.tamlayan(u.tr) + " başkenti neresi?";
      sb.src = "bayrak/" + q.id + ".svg"; sb.hidden = false; sb.classList.remove("buyuk");
      ids.forEach(function (id) { var b = secenek(id, q.id); b.textContent = U[id].baskent; sec.appendChild(b); });
    } else if (tur.oyun === "ingilizce") {
      ids = L.secenekler(veri, q.id, "en", 4);
      $("sDinle").hidden = false; $("sDinle").onclick = function () { soyle(u.en); };
      if (q.cesit === 0) {
        m.textContent = "Dinle: hangi ülke?";
        $("sAlt").textContent = "Listen and choose the country.";
        sec.classList.add("bayraklar", "adli");
        ids.forEach(function (id) { var b = secenek(id, q.id); b.appendChild(bayrakImg(id, "obayrak")); b.appendChild(el("span", "oad", ad(id))); sec.appendChild(b); });
        setTimeout(function () { soyle(u.en); }, 350);
      } else {
        m.textContent = L.tamlayan(u.tr) + " İngilizce adı ne?";
        $("sAlt").textContent = "What is it in English?";
        $("sDinle").hidden = true;
        sb.src = "bayrak/" + q.id + ".svg"; sb.hidden = false; sb.classList.remove("buyuk");
        ids.forEach(function (id) { var b = secenek(id, q.id); b.textContent = U[id].en; b.lang = "en"; sec.appendChild(b); });
      }
    }
    if (!sb.hidden) sb.classList.toggle("buyuk", tur.oyun === "bayrak");
  }

  function secenek(id, dogruId) {
    var b = el("button", "key opt"); b.type = "button"; b.setAttribute("data-id", id);
    b.addEventListener("click", function () {
      if (bekle) return;
      var ok = id === dogruId;
      b.classList.add(ok ? "right" : "wrong");
      if (!ok) { var d = $("secenekler").querySelector('[data-id="' + dogruId + '"]'); if (d) d.classList.add("right"); }
      ulkeCevap(dogruId, ok, ok ? null : id);
    });
    return b;
  }

  /* ---- haritaya dokunuş ---- */
  function ipucu(metin) { var e = $("ipucu"); e.textContent = metin; e.hidden = false; e.classList.remove("titre"); void e.offsetWidth; e.classList.add("titre"); }
  function dokunus(t) {
    if (bekle || !tur) return;
    var q = tur.sorular[tur.i];
    if (tur.oyun === "kita") {
      if (q.tur === "kita") {
        if (!t.id) { ipucu(t.kara ? "Bu küçük bir ada. Büyük bir kara parçasına dokun." : "Burası deniz. Karaya dokun."); return; }
        var u = U[t.id];
        if (!u || !u.kita.length) { ipucu("Burası bir ada. Büyük bir kara parçasına dokun."); return; }
        var ok = L.kitadaMi(u, q.id);
        kitaGoster(q.id, ok ? null : u.kita[0]);
        kitaCevap(q, ok, ok ? (u.kita.length > 1 && L.sorulur(u) ? u.tr + " birden çok kıtada!" : "") : "Bu " + L.kitaAdi(u.kita[0]).ad + ".");
      } else {
        if (t.id || t.kara) { ipucu("Burası kara. Okyanusun suyuna dokun."); return; }
        var s = L.suBul(t.lon, t.lat);
        if (!s || s.tur === "gol") { ipucu("Burası bir göl ya da iç deniz. Okyanusa dokun."); return; }
        if (s.tur === "deniz") { ipucu("Burası " + s.ad + ". Okyanusu bul!"); return; }
        var ok2 = s.id === q.id;
        harita.halka(t.x, t.y, ok2 ? "dogru" : "yanlis");
        okyanusGoster(q.id);
        kitaCevap(q, ok2, ok2 ? "" : "Burası " + L.okyanusAdi(s.id).ad + ".");
      }
      return;
    }
    /* ülkeyi bul */
    var hedef = q.id;
    if (!t.id && !t.kara && !harita.yakin(hedef, t.x, t.y)) { ipucu("Denize dokundun. Bir ülkeye dokun."); return; }
    var dogru = t.id === hedef || harita.yakin(hedef, t.x, t.y);
    if (!dogru && t.id) harita.sinif(t.id, "yanlis");
    harita.oneAl(hedef);
    harita.sinif(hedef, dogru ? "dogru" : "hedef");
    if (!dogru) harita.odakla(hrt.kutular[hedef], 1.6);
    var yanlisId = !dogru && t.id && !soruDisi[t.id] ? t.id : null;
    ulkeCevap(hedef, dogru, yanlisId, !dogru && !yanlisId ? "Orası değildi." : "");
  }

  function kitaGoster(dogruKita, yanlisKita) {
    veri.ulkeler.forEach(function (u) {
      if (u.kita[0] === dogruKita) harita.sinif(u.id, "kita-on");
      else if (yanlisKita && u.kita[0] === yanlisKita) harita.sinif(u.id, "yanlis");
    });
    var c = L.KITA_MERKEZ[dogruKita], p = L.haritaya(hrt, c[0], c[1]);
    harita.etiket(p[0], p[1], L.kitaAdi(dogruKita).ad, "kita");
  }
  function okyanusGoster(id) {
    var c = L.OKYANUS_MERKEZ[id], p = L.haritaya(hrt, c[0], c[1]);
    harita.etiket(p[0], p[1], L.okyanusAdi(id).ad, "okyanus");
  }

  function kitaCevap(q, ok, not) {
    bekle = true;
    L.kitaIsle(kayit, q.id, ok); kaydet();
    var t = q.tur === "kita" ? L.kitaAdi(q.id) : L.okyanusAdi(q.id);
    sonuc(ok, ok ? "Doğru! " + t.ad + (not ? " " + not : "") : (not ? not + " " : "") + t.ad + " burada.", t.en);
  }
  function ulkeCevap(id, ok, yanlisId, not) {
    bekle = true;
    var u = U[id], r = L.cevapIsle(kayit, id, ok, G.today());
    if (r.yeniDamga) tur.damgalar.push(id);
    kaydet();
    var metin;
    if (tur.oyun === "baskent") metin = (ok ? "Doğru! " : "Doğrusu: ") + L.tamlayan(u.tr) + " başkenti " + u.baskent + ".";
    else if (tur.oyun === "ingilizce") metin = (ok ? "Doğru! " : "Doğrusu: ") + u.tr + " = " + u.en;
    else if (tur.oyun === "harita") metin = ok ? "Doğru! Burası " + u.tr + "." : (yanlisId ? "Bu " + U[yanlisId].tr + ". " : (not ? not + " " : "")) + u.tr + " burada.";
    else metin = ok ? "Doğru! " + u.tr + "." : "Doğrusu: " + u.tr + ".";
    if (r.yeniDamga) metin += " 🛂 Pasaportuna damga!";
    /* Başkent oyununda doğru/yanlış sonrası şehrin adı okunur (ülkenin İngilizce adı değil) */
    if (tur.oyun === "baskent") { sonuc(ok, metin, null, id, u.baskent); soyle(u.baskent, true); return; }
    sonuc(ok, metin, u.en, id);
    if (tur.oyun === "ingilizce" || ok) soyle(u.en);
  }

  function sonuc(ok, metin, en, id, trSoz) {
    tur.cevap++; if (ok) tur.dogru++;
    bip(ok);
    var f = $("feedback"), m = $("fbMetin");
    f.className = "feedback " + (ok ? "good" : "bad"); f.hidden = false;
    m.textContent = "";
    if (id) m.appendChild(bayrakImg(id, "fbayrak"));
    var y = el("div"); y.appendChild(el("b", null, metin));
    if (en) { var e = el("span", "fben", en); e.lang = "en"; y.appendChild(e); }
    m.appendChild(y);
    if (en) { var s = el("button", "say", "🔊"); s.type = "button"; s.setAttribute("aria-label", "İngilizcesini dinle"); s.addEventListener("click", function () { soyle(en); }); m.appendChild(s); }
    if (trSoz) { var t = el("button", "say", "🔊"); t.type = "button"; t.setAttribute("aria-label", "Dinle"); t.addEventListener("click", function () { soyle(trSoz, true); }); m.appendChild(t); }
    $("ipucu").hidden = true;
    $("devamBtn").focus({ preventScroll: true });
  }

  $("devamBtn").addEventListener("click", function () {
    if (!tur) return;
    tur.i++;
    if (tur.i >= tur.sorular.length) bitir(); else soru();
  });
  function araVer() {
    if (tur && tur.cevap >= 4) oturumYaz();
    tur = null; anaEkran();
  }

  function oturumYaz() {
    var d = new Date();
    L.oturumEkle(kayit, {
      date: G.today(), time: (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes(),
      oyun: tur.oyun, kademe: tur.kademe, total: tur.cevap, correct: tur.dogru,
      secs: Math.round((Date.now() - tur.bas) / 1000), title: OYUNLAR.filter(function (o) { return o.id === tur.oyun; })[0].ad
    });
    kaydet();
  }
  function bitir() {
    oturumYaz();
    bugunRozet();
    $("bitBaslik").textContent = tur.dogru === tur.sorular.length ? "Hepsi doğru, harika kâşif!" : "Tur tamam!";
    $("bitAlt").textContent = tur.sorular.length + " sorudan " + tur.dogru + " doğru.";
    var bd = $("bitDamga"); bd.textContent = "";
    if (tur.damgalar.length) {
      bd.appendChild(el("div", "et", "Yeni damgalar"));
      var s = el("div", "damgalar kucuk");
      tur.damgalar.forEach(function (id) { s.appendChild(damga(id, G.today())); });
      bd.appendChild(s);
    }
    goster("bitti");
  }
  $("tekrarBtn").addEventListener("click", function () { var o = tur ? tur.oyun : "harita"; basla(o); });
  $("bitPasBtn").addEventListener("click", function () { tur = null; pasaport(); });

  /* ---------------- pasaport ---------------- */
  function tarihYaz(g) {
    var AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
    return (+g.slice(8)) + " " + AY[+g.slice(5, 7) - 1] + " " + g.slice(0, 4);
  }
  function damga(id, tarih) {
    var u = U[id], b = el("button", "damga"); b.type = "button";
    var k = u.kita[0];
    b.style.setProperty("--dr", KITA_RENK[k] || "#6FC8FF");
    b.style.setProperty("--don", ((id.charCodeAt(0) * 7 + id.charCodeAt(1) * 3) % 13 - 6) + "deg");
    b.appendChild(bayrakImg(id, "dbayrak"));
    b.appendChild(el("b", null, u.kisa || u.tr));
    b.appendChild(el("small", null, tarihYaz(tarih)));
    b.addEventListener("click", function () { kartAc(id); });
    return b;
  }
  var pasKita = "";
  function pasaport() {
    var hepsi = L.damgalar(veri, kayit), toplam = veri.ulkeler.filter(L.sorulur).length;
    $("pasOzet").textContent = hepsi.length + " / " + toplam + " ülke";
    var dag = L.kitaDagilimi(veri, kayit), ks = $("pasKita"); ks.textContent = "";
    var hepsiB = el("button", "kcip" + (pasKita ? "" : " sec"), "Hepsi " + hepsi.length); hepsiB.type = "button";
    hepsiB.addEventListener("click", function () { pasKita = ""; pasaport(); }); ks.appendChild(hepsiB);
    L.KITALAR.forEach(function (k) {
      if (k.id === "an") return;
      var b = el("button", "kcip" + (pasKita === k.id ? " sec" : ""), k.ad + " " + (dag[k.id] || 0)); b.type = "button";
      b.style.setProperty("--dr", KITA_RENK[k.id]);
      b.addEventListener("click", function () { pasKita = k.id; pasaport(); }); ks.appendChild(b);
    });
    var box = $("damgalar"); box.textContent = "";
    var liste = hepsi.filter(function (d) { return !pasKita || d.ulke.kita[0] === pasKita; });
    if (!liste.length) {
      var bos = el("div", "pas-bos");
      bos.appendChild(el("div", "huge", "🛂"));
      bos.appendChild(el("p", null, hepsi.length ? "Bu kıtadan henüz damga yok." : "Pasaportun boş. Oyunlarda bir ülkeyi 3 kez doğru bilince damgası buraya basılır."));
      box.appendChild(bos);
    }
    liste.forEach(function (d) { box.appendChild(damga(d.id, d.tarih)); });
    goster("pasaport");
  }
  $("pasBtn").addEventListener("click", pasaport);


  function kartAc(id) {
    var u = U[id], r = kayit.countries[id];
    $("kBayrak").src = "bayrak/" + id + ".svg";
    $("kAd").textContent = u.tr;
    $("kEn").textContent = u.en + (u.enNot ? " · " + u.enNot : "");
    $("kDinle").onclick = function () { soyle(u.en); };
    $("kBaskent").textContent = u.baskent + (u.not ? " (" + u.not + ")" : "");
    $("kKita").textContent = u.kita.map(function (k) { return L.kitaAdi(k).ad; }).join(" ve ");
    $("kBilgi").textContent = L.bilgiMetni(u);
    $("kDamga").textContent = r && r.damga ? "Damga: " + tarihYaz(r.damga) + " · " + r.right + " doğru" : "";
    $("kartArka").hidden = false;
    soyle(u.en);
  }
  function kartKapat() { $("kartArka").hidden = true; }
  $("kKapat").addEventListener("click", kartKapat);
  $("kartArka").addEventListener("click", function (e) { if (e.target === $("kartArka")) kartKapat(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") kartKapat(); });

  /* başka sekmede/cihazda kayıt değişirse (bulut) */
  window.addEventListener("storage", function (e) {
    if (e.key && e.key.indexOf(L.ANAHTAR) === 0 && !tur) { kayit = L.kayitOku(G.store.get(L.ANAHTAR, null)); if ($("home").classList.contains("on")) anaEkran(); }
  });

  yukle().then(function () {
    $("loading").hidden = true;
    anaEkran();
  }).catch(function () {
    $("loading").textContent = "Harita yüklenemedi. İnternete bağlanıp sayfayı yenile.";
  });
  G.registerSW("../sw.js");
})();
