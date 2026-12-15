/* Dünya Kâşifi: saf mantık (ağ ve DOM yok). Tarayıcıda window.DunyaLogic, Node'da module.exports
   (scripts/test-dunya.mjs ve harita üreten scripts/dunya-veri.mjs aynı izdüşümü kullanır).
   - İzdüşüm: Natural Earth I (Šavrič ve ark. 2011), tersi Newton yöntemiyle; harita birimi harita.json'daki ölçek ve kaydırmayla.
   - Kayıt "gulce.dunya" (Gulce.store): { countries: {id: {box, right, wrong, last, damga?}}, kitalar: {id: {right, wrong}},
     sessions: [{date, time, oyun, kademe, total, correct, secs}] }. box 0-5: doğru cevap +1, yanlış -1.
     box DAMGA_KUTU'ya (3) ilk çıktığında ülke pasaporta damga olur (damga: "YYYY-MM-DD"); damga bir kez verilince kalır.
     gezi (Keşfet modu, sonradan eklendi; eski kayıtta yoksa boş): { ulkeler: {id: gün}, kitalar: {kıta ya da okyanus id: gün},
     bolgeler: {Türkiye bölgesi id: gün} }. Haritada ilk dokunulduğu gün yazılır, sonra değişmez; pasaportta "görüldü" olur.
   - Oyunlar: kita (kıta ve okyanus haritada), harita (ülkeyi haritada bul), bayrak, baskent, ingilizce.
   - Kademeler: 1 Türkiye ve komşuları + büyük ülkeler, 2 Avrupa, 3 dünya. Bir kademe, öncekinin yarısı damgalanınca açılır. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DunyaLogic = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ANAHTAR = "gulce.dunya";
  var DAMGA_KUTU = 3, EN_UST_KUTU = 5, OTURUM_SINIRI = 200, TUR_UZUNLUGU = 8;
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/;

  var KITALAR = [
    { id: "as", ad: "Asya", en: "Asia" },
    { id: "eu", ad: "Avrupa", en: "Europe" },
    { id: "af", ad: "Afrika", en: "Africa" },
    { id: "na", ad: "Kuzey Amerika", en: "North America" },
    { id: "sa", ad: "Güney Amerika", en: "South America" },
    { id: "oc", ad: "Okyanusya", en: "Oceania" },
    { id: "an", ad: "Antarktika", en: "Antarctica" }
  ];
  var OKYANUSLAR = [
    { id: "pasifik", ad: "Büyük Okyanus", alt: "Pasifik", en: "Pacific Ocean" },
    { id: "atlas", ad: "Atlas Okyanusu", alt: "Atlantik", en: "Atlantic Ocean" },
    { id: "hint", ad: "Hint Okyanusu", en: "Indian Ocean" },
    { id: "arktik", ad: "Arktik Okyanusu", alt: "Kuzey Buz Denizi", en: "Arctic Ocean" },
    { id: "guney", ad: "Güney Okyanusu", alt: "Antarktik", en: "Southern Ocean" }
  ];
  /* Okyanusların ortası (etiket ve "burada" işareti için), boylam/enlem */
  var OKYANUS_MERKEZ = {
    pasifik: [-150, 5], atlas: [-35, 20], hint: [78, -22], arktik: [0, 76], guney: [60, -63]
  };
  /* Kıtaların etiket yeri */
  var KITA_MERKEZ = {
    as: [95, 47], eu: [18, 52], af: [20, 4], na: [-100, 46], sa: [-60, -14], oc: [134, -25], an: [40, -80]
  };
  /* Kapalı ve kenar denizler: okyanus sorusunda buraya dokunulursa yanlış sayılmaz, adı söylenir */
  var DENIZLER = [
    { ad: "Karadeniz", kutu: [27.3, 40.8, 41.8, 46.8] },
    { ad: "Hazar Denizi", kutu: [46.6, 36.5, 54.9, 47.2] },
    { ad: "Kızıldeniz", kutu: [32.2, 12.4, 43.6, 30.0] },
    { ad: "Basra Körfezi", kutu: [47.8, 23.5, 56.5, 30.5] },
    { ad: "Akdeniz", kutu: [-5.6, 30.0, 3.5, 43.0] },
    { ad: "Akdeniz", kutu: [3.5, 30.0, 36.3, 46.0] },
    { ad: "Baltık Denizi", kutu: [10.0, 53.5, 30.5, 60.5] },
    { ad: "Baltık Denizi", kutu: [17.0, 60.5, 26.0, 66.0] },
    { ad: "Hudson Körfezi", kutu: [-95.5, 51.0, -76.5, 64.5] }
  ];

  /* ---------------- izdüşüm ---------------- */
  var RAD = Math.PI / 180;
  function neX(l, p) { var p2 = p * p, p4 = p2 * p2; return l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))); }
  function neY(p) { var p2 = p * p, p4 = p2 * p2; return p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))); }
  function neYt(p) { var p2 = p * p, p4 = p2 * p2; return 1.007226 + p2 * (3 * 0.015085 + p4 * (-7 * 0.044475 + 9 * 0.028874 * p2 - 11 * 0.005916 * p4)); }
  /* ham izdüşüm (radyansız birim): boylam, enlem (derece) → [x, y], y kuzeye doğru artar */
  function izdusum(lon, lat) { return [neX(lon * RAD, lat * RAD), neY(lat * RAD)]; }
  function tersIzdusum(x, y) {
    var p = y, i, d;
    for (i = 0; i < 25; i++) { d = (neY(p) - y) / neYt(p); p -= d; if (Math.abs(d) < 1e-10) break; }
    var p2 = p * p, p4 = p2 * p2;
    var k = 0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4));
    return [x / k / RAD, p / RAD];
  }
  /* harita birimi: meta = {olcek, x0, y0} (harita.json) */
  function haritaya(meta, lon, lat) { var r = izdusum(lon, lat); return [meta.x0 + meta.olcek * r[0], meta.y0 - meta.olcek * r[1]]; }
  function haritadan(meta, x, y) { return tersIzdusum((x - meta.x0) / meta.olcek, (meta.y0 - y) / meta.olcek); }

  /* Denizde bir nokta: hangi okyanus (ya da kapalı/kenar deniz). Kara üzerinde çağrılmaz (karayı harita ayırır). */
  function suBul(lon, lat) {
    if (!(lat >= -90 && lat <= 90) || !isFinite(lon)) return null;
    lon = ((lon + 540) % 360) - 180;
    var i, k;
    for (i = 0; i < DENIZLER.length; i++) {
      k = DENIZLER[i].kutu;
      if (lon >= k[0] && lon <= k[2] && lat >= k[1] && lat <= k[3]) return { tur: "deniz", ad: DENIZLER[i].ad };
    }
    if (lat <= -60) return { tur: "okyanus", id: "guney" };
    if (lat >= 66) return { tur: "okyanus", id: "arktik" };
    /* Avrupa ile Asya'nın ortası (kuzeyde): Beyaz Deniz Arktik'tir, gerisi göl ya da iç deniz */
    if (lon >= 20 && lon < 100 && lat >= 31) return lat >= 60 ? { tur: "okyanus", id: "arktik" } : { tur: "gol" };
    /* Hint: Afrika'nın güney ucu (20° D) ile Avustralya'nın güneydoğusu (147° D) arası, Asya'nın güneyi */
    if (lon >= 20 && lon < 147 && lat < 31) {
      if (lon >= 100 && lat > -8) return { tur: "okyanus", id: "pasifik" };                 // Güneydoğu Asya denizleri
      if (lon >= 129 && lat > -32 && lat <= -8) return { tur: "okyanus", id: "pasifik" };   // Avustralya'nın kuzeydoğusu
      return { tur: "okyanus", id: "hint" };
    }
    if (lon >= 100 || lon < sinir(lat)) return { tur: "okyanus", id: "pasifik" };
    return { tur: "okyanus", id: "atlas" };
  }
  /* Amerika kıtasında Atlas ile Büyük Okyanus arasındaki boylam sınırı (enleme göre, çoğu yerde kara üstünden geçer) */
  function sinir(lat) {
    if (lat >= 16) return -100;                          // Meksika: Meksika Körfezi doğuda, Kaliforniya Körfezi batıda
    if (lat >= 9.2) return -80 - (lat - 8) * (10.5 / 8); // Orta Amerika
    if (lat >= 2) return -77;                            // Panama Körfezi ile Kolombiya kıyısı
    return -69;                                          // Güney Amerika'nın batı kıyısı ile And Dağları
  }

  /* ---------------- Türkçe ekler (özel ad + kesme işareti) ---------------- */
  var UNLU = "aeıioöuüâîû";
  function sonUnlu(ad) {
    var s = String(ad).toLocaleLowerCase("tr-TR");
    for (var i = s.length - 1; i >= 0; i--) if (UNLU.indexOf(s.charAt(i)) >= 0) return s.charAt(i);
    return "e";
  }
  function unluBiter(ad) { return UNLU.indexOf(String(ad).toLocaleLowerCase("tr-TR").slice(-1)) >= 0; }
  function dortlu(u) { return /[aıâ]/.test(u) ? "ı" : /[eiîê]/.test(u) ? "i" : /[ouû]/.test(u) ? "u" : "ü"; }
  /* Fransa'nın, Irak'ın, Peru'nun, Türkiye'nin */
  function tamlayan(ad) { var u = dortlu(sonUnlu(ad)); return ad + "'" + (unluBiter(ad) ? "n" : "") + u + "n"; }
  /* Fransa'yı, Irak'ı, Peru'yu, Türkiye'yi */
  /* Çok sözcüklü ve iyelik ekiyle biten adlarda (Atlas Okyanusu, Fildişi Sahili) kaynaştırma "n" olur: Okyanusu'nu */
  function belirtme(ad) {
    var u = dortlu(sonUnlu(ad)), son = String(ad).slice(-1);
    var kay = !unluBiter(ad) ? "" : (/\s/.test(ad) && /[ıiuü]/.test(son) ? "n" : "y");
    return ad + "'" + kay + u;
  }

  /* ---------------- yardımcılar ---------------- */
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function sayi(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function karistir(a, rnd) {
    rnd = rnd || Math.random; a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------------- kayıt ---------------- */
  var GEZI_TUR = { ulke: "ulkeler", kita: "kitalar", bolge: "bolgeler" };
  var GEZI_ID_RE = /^[a-z]{2,12}$/;
  function geziOku(g) {
    g = obj(g);
    var out = { ulkeler: {}, kitalar: {}, bolgeler: {} };
    Object.keys(out).forEach(function (alan) {
      var m = obj(g[alan]);
      Object.keys(m).forEach(function (id) { if (GEZI_ID_RE.test(id) && typeof m[id] === "string" && GUN_RE.test(m[id])) out[alan][id] = m[id]; });
    });
    return out;
  }
  function kayitOku(ham) {
    var h = obj(ham), out = { countries: {}, kitalar: {}, sessions: [], gezi: geziOku(h.gezi) };
    var c = obj(h.countries);
    Object.keys(c).forEach(function (id) {
      var x = obj(c[id]);
      var r = { box: Math.min(EN_UST_KUTU, sayi(x.box)), right: sayi(x.right), wrong: sayi(x.wrong), last: typeof x.last === "string" ? x.last : "" };
      if (typeof x.damga === "string" && GUN_RE.test(x.damga)) r.damga = x.damga;
      out.countries[id] = r;
    });
    var k = obj(h.kitalar);
    Object.keys(k).forEach(function (id) { out.kitalar[id] = { right: sayi(obj(k[id]).right), wrong: sayi(obj(k[id]).wrong) }; });
    out.sessions = dizi(h.sessions).filter(function (s) { return s && typeof s.date === "string" && GUN_RE.test(s.date); });
    return out;
  }

  /* Bir ülkeye cevap: kutu, sayaç, damga. Dönen: { yeniDamga: bool, box } */
  function cevapIsle(kayit, id, dogru, gun) {
    var r = kayit.countries[id] || (kayit.countries[id] = { box: 0, right: 0, wrong: 0, last: "" });
    if (dogru) { r.right++; r.box = Math.min(EN_UST_KUTU, r.box + 1); }
    else { r.wrong++; r.box = Math.max(0, r.box - 1); }
    r.last = gun || "";
    var yeni = false;
    if (dogru && !r.damga && r.box >= DAMGA_KUTU) { r.damga = gun && GUN_RE.test(gun) ? gun : "1970-01-01"; yeni = true; }
    return { yeniDamga: yeni, box: r.box };
  }
  function kitaIsle(kayit, id, dogru) {
    var r = kayit.kitalar[id] || (kayit.kitalar[id] = { right: 0, wrong: 0 });
    if (dogru) r.right++; else r.wrong++;
  }
  function oturumEkle(kayit, s) {
    kayit.sessions.push(s);
    if (kayit.sessions.length > OTURUM_SINIRI) kayit.sessions = kayit.sessions.slice(-OTURUM_SINIRI);
  }

  /* ---------------- Keşfet: gezilen yerler ---------------- */
  /* Haritada dokunulan yer "görüldü" olur. tur: "ulke" | "kita" (kıta ya da okyanus) | "bolge". Dönen: ilk kez mi */
  function geziIsle(kayit, tur, id, gun) {
    var alan = GEZI_TUR[tur];
    if (!alan || !GEZI_ID_RE.test(String(id || ""))) return false;
    var g = kayit.gezi || (kayit.gezi = { ulkeler: {}, kitalar: {}, bolgeler: {} });
    var m = g[alan] || (g[alan] = {});
    if (m[id]) return false;
    m[id] = gun && GUN_RE.test(gun) ? gun : "1970-01-01";
    return true;
  }
  /* Sayaç: yalnız oyundaki ülkeler (tartışmalı yerler sayılmaz), 7 kıta, 5 okyanus, 7 bölge */
  function geziOzet(veri, kayit) {
    var g = geziOku(kayit && kayit.gezi), m = harita(veri && veri.ulkeler);
    var kita = 0, okyanus = 0;
    Object.keys(g.kitalar).forEach(function (id) { if (kitaAdi(id)) kita++; else if (okyanusAdi(id)) okyanus++; });
    return {
      ulke: Object.keys(g.ulkeler).filter(function (id) { return sorulur(m[id]); }).length,
      kita: kita, okyanus: okyanus, bolge: Object.keys(g.bolgeler).length
    };
  }
  /* Pasaportta "görüldü": gezilmiş ama damgası olmayan ülkeler, en yeni önce */
  function gorulenler(veri, kayit) {
    var m = harita(veri.ulkeler), g = geziOku(kayit.gezi);
    return Object.keys(g.ulkeler).filter(function (id) { return sorulur(m[id]) && !(kayit.countries[id] && kayit.countries[id].damga); })
      .map(function (id) { return { id: id, tarih: g.ulkeler[id], ulke: m[id] }; })
      .sort(function (a, b) { return b.tarih.localeCompare(a.tarih) || a.ulke.tr.localeCompare(b.ulke.tr, "tr"); });
  }
  /* İki kıtada olan ülkede dokunulan noktanın kıtası (yaklaşık sınırlar: Trakya, Ural, Ural Nehri, Süveyş). Tek kıtalıda ilk kıta. */
  function kitaNoktada(u, lon, lat) {
    if (!u || !dizi(u.kita).length) return null;
    var k = u.kita;
    if (k.length < 2 || !isFinite(lon) || !isFinite(lat)) return k[0];
    if (u.id === "tr") return lat > 40.6 && lon < 29.05 ? "eu" : "as";
    if (u.id === "ru") return lon < 60 ? "eu" : "as";
    if (u.id === "kz") return lon < 51.5 ? "eu" : "as";
    if (u.id === "eg") return lon > 32.4 && lat > 27.6 ? "as" : "af";
    return k[0];
  }

  /* ---------------- ülke listesi ---------------- */
  function sorulur(u) { return !!u && u.kademe >= 1; }
  function harita(ulkeler) { var m = {}; dizi(ulkeler).forEach(function (u) { m[u.id] = u; }); return m; }
  /* Oyuna göre soru olabilecek ülkeler */
  function uygun(u, oyun) {
    if (!sorulur(u)) return false;
    if (oyun === "baskent") return u.baskentSoru !== false && !!u.baskent;
    if (oyun === "harita") return u.id !== "tr";          // Türkiye haritada hep vurgulu
    return true;
  }

  function damgaSayisi(kayit, liste) {
    return liste.filter(function (u) { var r = kayit.countries[u.id]; return r && r.damga; }).length;
  }
  /* Kademeler: [{no, ad, alt, toplam, damga, acik}] */
  function kademeler(veri, kayit) {
    var uk = dizi(veri.ulkeler), onceki = null;
    return dizi(veri.kademeler).map(function (k) {
      var liste = uk.filter(function (u) { return u.kademe === k.no; });
      var d = damgaSayisi(kayit, liste);
      var acik = !onceki || onceki.damga * 2 >= onceki.toplam;
      if (onceki && !onceki.acik) acik = false;
      var r = { no: k.no, ad: k.ad, alt: k.alt || "", toplam: liste.length, damga: d, acik: acik, gerek: onceki ? Math.max(0, Math.ceil(onceki.toplam / 2) - onceki.damga) : 0 };
      onceki = r;
      return r;
    });
  }
  function enUstAcik(ks) { var n = 1; ks.forEach(function (k) { if (k.acik) n = k.no; }); return n; }

  /* Bir turun ülkeleri: seçilen kademeden öncelikle (damgasız, düşük kutulu, uzun süredir sorulmamış),
     alt kademelerden 1-2 tekrar. rnd: test için. */
  function turSec(veri, kayit, kademe, oyun, n, rnd) {
    rnd = rnd || Math.random; n = n || TUR_UZUNLUGU;
    var hepsi = dizi(veri.ulkeler).filter(function (u) { return uygun(u, oyun); });
    var bu = hepsi.filter(function (u) { return u.kademe === kademe; });
    var alt = hepsi.filter(function (u) { return u.kademe < kademe; });
    function puan(u) {
      var r = kayit.countries[u.id];
      if (!r) return 2 + rnd();                                   // hiç sorulmamış
      return (r.damga ? 0 : 3) + (EN_UST_KUTU - r.box) * 0.6 + (r.wrong > r.right ? 1 : 0) + rnd() * 1.5;
    }
    var sirali = function (l) { return l.map(function (u) { return { u: u, p: puan(u) }; }).sort(function (a, b) { return b.p - a.p; }).map(function (x) { return x.u; }); };
    var tekrar = alt.length ? Math.min(2, Math.floor(n / 4)) : 0;
    var secim = sirali(bu).slice(0, n - tekrar).concat(sirali(alt).slice(0, tekrar));
    if (secim.length < n) {
      var kalan = sirali(hepsi.filter(function (u) { return secim.indexOf(u) < 0; }));
      secim = secim.concat(kalan.slice(0, n - secim.length));
    }
    return karistir(secim, rnd).map(function (u) { return u.id; });
  }

  /* Yanlış şıklar: önce aynı kıtadan, aynı alan değeri tekrar etmez. alan: "tr" | "en" | "baskent" | "id" */
  function secenekler(veri, hedefId, alan, n, rnd) {
    rnd = rnd || Math.random; n = n || 4;
    var m = harita(veri.ulkeler), h = m[hedefId];
    var deger = function (u) { return alan === "id" ? u.id : u[alan]; };
    var aday = dizi(veri.ulkeler).filter(function (u) { return sorulur(u) && u.id !== hedefId && deger(u) && (alan !== "baskent" || u.baskentSoru !== false); });
    var ayniKita = karistir(aday.filter(function (u) { return u.kita[0] === h.kita[0]; }), rnd);
    var diger = karistir(aday.filter(function (u) { return u.kita[0] !== h.kita[0]; }), rnd);
    var out = [h], gorulen = {};
    gorulen[deger(h)] = true;
    ayniKita.concat(diger).forEach(function (u) {
      if (out.length >= n || gorulen[deger(u)]) return;
      gorulen[deger(u)] = true; out.push(u);
    });
    return karistir(out, rnd).map(function (u) { return u.id; });
  }

  /* Kıta ve okyanus turu: her kıtadan ve okyanustan karışık, n soru. [{tur:"kita"|"okyanus", id}] */
  function kitaTuru(kayit, n, rnd) {
    rnd = rnd || Math.random; n = n || TUR_UZUNLUGU;
    var hepsi = KITALAR.map(function (k) { return { tur: "kita", id: k.id }; })
      .concat(OKYANUSLAR.map(function (o) { return { tur: "okyanus", id: o.id }; }));
    var puan = function (q) { var r = kayit.kitalar[q.id] || { right: 0, wrong: 0 }; return r.wrong * 2 - r.right + rnd() * 3; };
    var sirali = hepsi.map(function (q) { return { q: q, p: puan(q) }; }).sort(function (a, b) { return b.p - a.p; }).map(function (x) { return x.q; });
    return karistir(sirali.slice(0, Math.min(n, sirali.length)), rnd);
  }
  function kitaAdi(id) { for (var i = 0; i < KITALAR.length; i++) if (KITALAR[i].id === id) return KITALAR[i]; return null; }
  function okyanusAdi(id) { for (var i = 0; i < OKYANUSLAR.length; i++) if (OKYANUSLAR[i].id === id) return OKYANUSLAR[i]; return null; }

  /* Haritada dokunulan ülke kıta sorusunun cevabı mı (Türkiye hem Asya hem Avrupa) */
  function kitadaMi(u, kitaId) { return !!u && dizi(u.kita).indexOf(kitaId) >= 0; }

  /* Pasaport: damgalı ülkeler, en yeni önce */
  function damgalar(veri, kayit) {
    var m = harita(veri.ulkeler);
    return Object.keys(kayit.countries).filter(function (id) { return kayit.countries[id].damga && m[id]; })
      .map(function (id) { return { id: id, tarih: kayit.countries[id].damga, ulke: m[id] }; })
      .sort(function (a, b) { return b.tarih.localeCompare(a.tarih) || a.ulke.tr.localeCompare(b.ulke.tr, "tr"); });
  }
  /* Kıta dağılımı (ilk kıtaya göre): {as: n, ...} */
  function kitaDagilimi(veri, kayit) {
    var out = {};
    damgalar(veri, kayit).forEach(function (d) { var k = d.ulke.kita[0]; out[k] = (out[k] || 0) + 1; });
    return out;
  }

  /* Pasaport sayfasındaki bilgi: elle yazılmış bilgi, yoksa kıta ve kıyı bilgisinden */
  function bilgiMetni(u) {
    if (!u) return "";
    if (u.bilgi) return u.bilgi;
    var k = kitaAdi(u.kita[0]);
    var s = (u.kisa || u.tr) + " " + (k ? k.ad : "dünya") + " kıtasındadır.";
    if (u.kiyisiz) s += " Denize kıyısı yoktur.";
    return s;
  }

  /* Veli ekranı özeti */
  function ozet(veri, kayit, bugun) {
    var k = kayitOku(kayit), d = damgalar(veri, k);
    var ogreniliyor = Object.keys(k.countries).filter(function (id) { return !k.countries[id].damga && (k.countries[id].right + k.countries[id].wrong) > 0; }).length;
    return {
      damga: d.length,
      toplam: dizi(veri.ulkeler).filter(sorulur).length,
      ogreniliyor: ogreniliyor,
      tur: k.sessions.length,
      bugun: k.sessions.filter(function (s) { return s.date === bugun; }).length,
      kitalar: kitaDagilimi(veri, k),
      son: d.slice(0, 6),
      kademeler: kademeler(veri, k)
    };
  }

  return {
    ANAHTAR: ANAHTAR, DAMGA_KUTU: DAMGA_KUTU, EN_UST_KUTU: EN_UST_KUTU, TUR_UZUNLUGU: TUR_UZUNLUGU,
    KITALAR: KITALAR, OKYANUSLAR: OKYANUSLAR, OKYANUS_MERKEZ: OKYANUS_MERKEZ, KITA_MERKEZ: KITA_MERKEZ, DENIZLER: DENIZLER,
    izdusum: izdusum, tersIzdusum: tersIzdusum, haritaya: haritaya, haritadan: haritadan, suBul: suBul,
    tamlayan: tamlayan, belirtme: belirtme,
    kayitOku: kayitOku, cevapIsle: cevapIsle, geziIsle: geziIsle, geziOzet: geziOzet, gorulenler: gorulenler, kitaNoktada: kitaNoktada, kitaIsle: kitaIsle, oturumEkle: oturumEkle,
    sorulur: sorulur, uygun: uygun, harita: harita, kademeler: kademeler, enUstAcik: enUstAcik,
    turSec: turSec, secenekler: secenekler, kitaTuru: kitaTuru, kitaAdi: kitaAdi, okyanusAdi: okyanusAdi, kitadaMi: kitadaMi,
    damgalar: damgalar, kitaDagilimi: kitaDagilimi, bilgiMetni: bilgiMetni, ozet: ozet, karistir: karistir
  };
});
