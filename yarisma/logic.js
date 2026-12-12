/* Aile Yarışması: saf mantık (ağ yok, DOM yok).
   - Soru üretimi: yalnız depodaki doğrulanmış içerikten.
       matematik  çarpma/bölme; çocuk: çarpım tablosu (2-10), yetişkin: iki basamaklı çarpma, üç basamaklı bölme
       kelime     kelime/content/kelimeler.json; çocuk: A1 (onaylı resmi varsa resme bak, İngilizcesini seç; yoksa
                  İngilizcesinden Türkçesini seç), yetişkin: B1 (Türkçesinden İngilizcesini seç)
       bilgi      content/bilgi.json (Günün bilgisi, Uzay konusu hariç): cümledeki sayı boşluğa çevrilir, seçenekler
                  doğru sayının çevresinden üretilir. Doğru cevap her zaman cümlenin kendisindedir; cevaptan sonra
                  cümlenin tamamı gösterilir. Çocukta 3 uzak seçenek, yetişkinde 4 yakın seçenek.
       uzay       yolculuk durakları; çocuk: gezegen resmi → adı, yetişkin: uydu/bulutsu resmi → adı ya da
                  duraklar.json ve Günün bilgisi Uzay cümlelerinde sayı boşluğu
       dunya      dunya/content/ulkeler.json (Dünya Kâşifi); çocuk: 1. kademe (Türkiye, komşular, büyük ülkeler) bayrağı → ülke,
                  yetişkin: 2-3. kademe bayrak → ülke ya da ülke → başkent (baskentSoru:false olanlar başkent sorusu olmaz)
   - Adalet: herkes kendi seviyesindeki soruyu cevaplar; hız puanı yok (yalnız doğruya 10 puan), çocuğun süresi uzun.
   - Aynı tablet oyunu: sırayla, oyuncu başına N tur. İki cihaz odası: Gülce tablette, veli kendi cihazında; aynı turda
     ikisi aynı anda kendi sorusunu cevaplar. Oda durum makinesi burada (odaKur, katilimUygula, turBaslat, cevapKaydet,
     turTamamMi, turKapat, bitir, eskiMi); ağ katmanı yarisma/kanal.js.
   - Kayıt "gulce.yarisma": { sessions: [{date, time, oyuncular:[ad], kazanan, kategori, mod, puan:[sayı]}], oyuncular: [{ad, seviye}] }
   Tarayıcıda window.GulceYarisma, Node'da module.exports (scripts/test-yarisma.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceYarisma = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ANAHTAR = "gulce.yarisma";
  var KATEGORILER = [
    { id: "matematik", ad: "Çarpma ve bölme", kisa: "Matematik", ikon: "×" },
    { id: "kelime", ad: "İngilizce kelime", kisa: "Kelime", ikon: "Aa" },
    { id: "bilgi", ad: "Genel kültür", kisa: "Genel kültür", ikon: "?" },
    { id: "uzay", ad: "Uzay", kisa: "Uzay", ikon: "✦" },
    { id: "dunya", ad: "Bayraklar ve dünya", kisa: "Dünya", ikon: "⚑" }
  ];
  var KARISIK = { id: "karisik", ad: "Karışık", kisa: "Karışık", ikon: "★" };
  var SEVIYELER = { cocuk: { ad: "Çocuk", secenek: 3, sureMs: 30000 }, yetiskin: { ad: "Yetişkin", secenek: 4, sureMs: 20000 } };
  var PUAN = 10;
  var ODA_OMRU = 2 * 3600 * 1000;      /* oda 2 saat sonra eski sayılır, silinir */
  var VELI_PAYI = 3000;                /* veli cevabı ağdan gelir: süre bitiminden sonra 3 sn daha kabul */
  var TUR_SECENEK = [3, 5, 8];

  /* ---------------- yardımcılar ---------------- */

  function rastgele(tohum) {
    var a = (Number(tohum) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function tam(rnd, a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function sec(rnd, liste) { return liste[Math.floor(rnd() * liste.length)]; }
  function karistir(rnd, liste) {
    var a = liste.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function kucuk(s) { return String(s).toLocaleLowerCase("tr-TR").trim(); }

  /* Oyuncu adı: harf, boşluk, tire; en çok 12 karakter (soyad, e-posta yazılmasın diye kısa) */
  function adTemizle(ad) {
    var s = String(ad == null ? "" : ad).replace(/[^A-Za-zÇĞİÖŞÜçğıöşü \-]/g, "").replace(/\s+/g, " ").trim().slice(0, 12).trim();
    return s ? s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1) : "";
  }
  function seviyeOf(s) { return s === "yetiskin" ? "yetiskin" : "cocuk"; }

  /* Doğru cevap + çeldiriciler → karışık seçenekler */
  function secenekKur(rnd, dogru, celdiriciler, n) {
    var liste = [dogru], gor = {}; gor[kucuk(dogru)] = 1;
    for (var i = 0; i < celdiriciler.length && liste.length < n; i++) {
      var c = celdiriciler[i], k = kucuk(c);
      if (c == null || c === "" || gor[k]) continue;
      gor[k] = 1; liste.push(c);
    }
    if (liste.length < n) return null;
    var k2 = karistir(rnd, liste);
    return { secenekler: k2, dogru: k2.indexOf(dogru) };
  }

  /* ---------------- sayı boşluğu (Günün bilgisi, duraklar) ---------------- */

  var AY_ADLARI = "Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık";
  var SAYI_RE = /[−-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?|[−-]?\d+(?:,\d+)?/g;
  var HARF = /[A-Za-zÇĞİÖŞÜçğıöşü]/;

  function sayiDeger(s) { return Number(String(s).replace(/−/g, "-").replace(/\./g, "").replace(",", ".")); }

  /* Cümlede boşluk yapılacak sayıyı bulur. Uygun değilse null.
     Atlananlar: işlem/liste cümleleri (×, =, +, "2, 3, 5"), ay adından önceki gün, araç adından sonraki numara
     (Apollo 11, Voyager 1), harfe bitişik sayı (3D), cümlede iki kez geçen sayı (boşluk cevabı ele verirdi). */
  function sayiBosluk(text) {
    text = String(text || "");
    if (/[×=+]/.test(text) || /\d, \d/.test(text)) return null;
    var m, adaylar = [];
    SAYI_RE.lastIndex = 0;
    while ((m = SAYI_RE.exec(text))) adaylar.push({ s: m[0], i: m.index });
    for (var a = 0; a < adaylar.length; a++) {
      var t = adaylar[a], once = text.slice(0, t.i), sonra = text.slice(t.i + t.s.length);
      if (t.s.charAt(0) === "-" && /\d$/.test(once)) continue;
      if (HARF.test(once.slice(-1)) || HARF.test(sonra.charAt(0))) continue;
      if (/(Apollo|Voyager|Clipper|Horizons)\s$/.test(once)) continue;
      if (new RegExp("^\\s(" + AY_ADLARI + ")").test(sonra)) continue;
      if (adaylar.some(function (b, j) { return j !== a && sayiDeger(b.s) === sayiDeger(t.s); })) continue;
      var deger = sayiDeger(t.s);
      if (!isFinite(deger)) continue;
      var bicim = {
        nokta: /\d\.\d{3}/.test(t.s), ondalik: (t.s.split(",")[1] || "").length,
        eksi: t.s.charAt(0) === "−" ? "−" : "-",
        yil: /^\d{4}$/.test(t.s) && deger >= 1000 && deger <= 2100,
        yuzde: /yüzde\s$/i.test(once)
      };
      var digerleri = adaylar.filter(function (b, j) { return j !== a; }).map(function (b) { return sayiDeger(b.s); });
      return { once: once, sayi: t.s, sonra: sonra, deger: deger, bicim: bicim, digerleri: digerleri };
    }
    return null;
  }

  function sayiYaz(v, b) {
    var neg = v < 0, x = Math.abs(v), ond = b.ondalik;
    var s = ond ? x.toFixed(ond) : String(Math.round(x));
    if (ond && /\.0+$/.test(s)) s = s.replace(/\.0+$/, "");
    var p = s.split("."), tamK = p[0];
    if (b.nokta && tamK.length > 3) tamK = tamK.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (neg ? b.eksi : "") + tamK + (p[1] ? "," + p[1] : "");
  }
  function anlamli(x) { var s = String(Math.abs(x)).replace(".", "").replace(/^0+/, "").replace(/0+$/, ""); return Math.max(1, Math.min(3, s.length)); }
  function yuvarla(x, basamak, ond) {
    if (x === 0) return 0;
    var us = Math.floor(Math.log10(Math.abs(x))) - basamak + 1, k = Math.pow(10, us);
    var y = Math.round(x / k) * k;
    return ond ? Number(y.toFixed(ond)) : Math.round(y);
  }

  /* Doğru sayının çevresinde çeldiriciler: çocukta uzak (×2, ÷2, ×10), yetişkinde yakın (±%20-50) */
  function sayiCeldirici(bos, seviye, rnd, n) {
    var d = bos.deger, b = bos.bicim, out = [], gor = {};
    var yasak = [d].concat(bos.digerleri || []);
    function ekle(v) {
      if (!isFinite(v)) return;
      if (b.ondalik) v = Number(v.toFixed(b.ondalik)); else v = Math.round(v);
      if (d > 0 && v <= 0) return;
      if (d < 0 && v >= 0) return;
      if (b.yuzde && (v <= 0 || v >= 100)) return;
      if (b.yil && v > 2026) return;
      if (yasak.indexOf(v) >= 0 || gor[v]) return;
      gor[v] = 1; out.push(sayiYaz(v, b));
    }
    var cocuk = seviye === "cocuk", adaylar = [];
    if (b.yil) {
      var ofs = cocuk ? [-60, -40, -30, -20, 20, 30, 40, 60] : [-9, -6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 9];
      adaylar = karistir(rnd, ofs).map(function (o) { return d + o; });
    } else if (b.yuzde) {
      var ofsY = cocuk ? [-40, -30, -20, 20, 30] : [-15, -10, -5, 5, 10, 15];
      adaylar = karistir(rnd, ofsY).map(function (o) { return d + o; });
    } else {
      var basamak = anlamli(d), carp = cocuk ? [0.5, 2, 10, 0.1, 3, 5] : [0.6, 0.75, 1.25, 1.5, 0.8, 1.2, 2];
      adaylar = karistir(rnd, carp).map(function (c) { return yuvarla(d * c, basamak, b.ondalik); });
      /* küçük sayılarda yuvarlama aynı değere düşebilir: tamsayı adımlarla tamamla */
      var adim = b.ondalik ? Math.pow(10, -b.ondalik) : 1;
      var ekAdim = cocuk ? [3, 5, 8, 10, 2] : [1, 2, 3, 4, 5];
      ekAdim.forEach(function (k) { adaylar.push(d + k * adim * (d < 0 ? -1 : 1)); adaylar.push(d - k * adim * (d < 0 ? -1 : 1)); });
    }
    adaylar.forEach(function (v) { if (out.length < n) ekle(v); });
    return out;
  }

  function boslukSorusu(rnd, kaynak, seviye, kategori, idOnek) {
    var bos = sayiBosluk(kaynak.text);
    if (!bos) return null;
    var n = SEVIYELER[seviye].secenek;
    var s = secenekKur(rnd, bos.sayi, sayiCeldirici(bos, seviye, rnd, n - 1), n);
    if (!s) return null;
    return {
      id: idOnek + ":" + kaynak.id, kategori: kategori, seviye: seviye, tur: "bosluk",
      baslik: "Boşluğa hangi sayı gelmeli?", metin: bos.once + "____" + bos.sonra,
      secenekler: s.secenekler, dogru: s.dogru, aciklama: kaynak.text, sureMs: SEVIYELER[seviye].sureMs
    };
  }

  /* ---------------- havuz ---------------- */

  /* veri: { bilgi: content/bilgi.json, duraklar: yolculuk/content/duraklar.json, durakAdlari: GulceYolculuk.DURAKLAR,
             kelimeler: kelime/content/kelimeler.json, kelimeGorsel: img/kelime/index.json,
             ulkeler: dunya/content/ulkeler.json } (eksik olan kategori kapanır) */
  var UZAY_COCUK = ["ay", "gunes", "merkur", "venus", "mars", "jupiter", "saturn", "uranus", "neptun", "pluton"];
  var UZAY_YETISKIN = ["io", "europa", "ganymede", "kallisto", "titan", "enceladus", "triton", "ulker", "orion", "samanyolu", "andromeda"];

  function havuzKur(veri) {
    veri = obj(veri);
    var h = { bilgi: [], uzayBilgi: [], uzayResim: { cocuk: [], yetiskin: [] }, kelime: { cocuk: [], yetiskin: [] }, ulke: { cocuk: [], yetiskin: [] } };
    dizi(obj(veri.ulkeler).ulkeler).forEach(function (u) {
      if (!u || !/^[a-z]{2}$/.test(u.id) || !u.tr || !(u.kademe >= 1)) return;
      var x = { id: u.id, ad: u.tr, baskent: u.baskentSoru === false ? null : u.baskent || null, bayrak: "dunya/bayrak/" + u.id + ".svg" };
      h.ulke[u.kademe === 1 ? "cocuk" : "yetiskin"].push(x);
    });
    dizi(obj(veri.bilgi).facts).forEach(function (f, i) {
      if (!f || typeof f.text !== "string" || !sayiBosluk(f.text)) return;
      var k = { id: "b" + i, text: f.text, konu: f.konu || "" };
      if (f.konu === "Uzay") h.uzayBilgi.push(k); else h.bilgi.push(k);
    });
    var adlar = {};
    dizi(veri.durakAdlari).forEach(function (d) { if (d && d.id) adlar[d.id] = d.ad; });
    dizi(obj(veri.duraklar).duraklar).forEach(function (d) {
      if (!d || !d.id) return;
      /* öznesi yazmayan cümleye ("Yüzeyi −235 °C…") durağın adı önden eklenir; cümle değişmez */
      var etiket = d.id === "voyager" ? "Voyager 1" : adlar[d.id] || "";
      dizi(d.bilgiler).forEach(function (b, j) {
        if (!b || typeof b.tr !== "string" || !sayiBosluk(b.tr)) return;
        var ilk = etiket.split(/[ ']/)[0];
        var text = !etiket || b.tr.indexOf(ilk) >= 0 ? b.tr : etiket + ": " + b.tr;
        if (!sayiBosluk(text)) return;
        h.uzayBilgi.push({ id: d.id + j, text: text, konu: "Uzay" });
      });
      if (!adlar[d.id] || typeof d.gorsel !== "string") return;
      var r = { id: d.id, ad: adlar[d.id], gorsel: d.gorsel };
      if (UZAY_COCUK.indexOf(d.id) >= 0) h.uzayResim.cocuk.push(r);
      if (UZAY_YETISKIN.indexOf(d.id) >= 0) h.uzayResim.yetiskin.push(r);
    });
    var gorsel = obj(veri.kelimeGorsel);
    dizi(obj(veri.kelimeler).groups).forEach(function (g) {
      if (!g || g.source === "nova-ders") return;
      dizi(g.words).forEach(function (w) {
        if (!w || !w.id || !w.en || !w.tr) return;
        var x = { id: w.id, en: w.en, tr: w.tr, gorsel: /^img\/kelime\/[a-z0-9-]+\.(webp|png|jpg)$/.test(gorsel[w.id] || "") ? gorsel[w.id] : null };
        if (w.cefr === "A1") h.kelime.cocuk.push(x);
        else if (w.cefr === "B1") h.kelime.yetiskin.push(x);
      });
    });
    /* aynı cümle hem Günün bilgisi'nde hem duraklarda olabilir */
    var gorT = {}; h.uzayBilgi = h.uzayBilgi.filter(function (x) { var k = x.text.replace(/^[^:]+: /, ""); if (gorT[k]) return false; gorT[k] = 1; return true; });
    /* aynı kelime iki grupta olabilir; İngilizcesi Türkçesiyle aynı olan (tablet = tablet) soru olmaz */
    ["cocuk", "yetiskin"].forEach(function (s) {
      var gor = {}; h.kelime[s] = h.kelime[s].filter(function (w) {
        var k = kucuk(w.en);
        if (gor[k] || kucuk(w.tr).indexOf(k) >= 0) return false;
        gor[k] = 1; return true;
      });
    });
    return h;
  }

  /* Bu havuzla oynanabilen kategoriler (her seviyede en az bir oyunluk soru) */
  function kategoriler(h) {
    return KATEGORILER.filter(function (k) {
      if (k.id === "matematik") return true;
      if (k.id === "kelime") return h.kelime.cocuk.length >= 8 && h.kelime.yetiskin.length >= 8;
      if (k.id === "bilgi") return h.bilgi.length >= 8;
      if (k.id === "uzay") return h.uzayResim.cocuk.length >= 4 && (h.uzayResim.yetiskin.length + h.uzayBilgi.length) >= 8;
      if (k.id === "dunya") return h.ulke.cocuk.length >= 8 && h.ulke.yetiskin.length >= 8;
      return false;
    });
  }

  /* ---------------- soru üreticileri ---------------- */

  function matematik(rnd, seviye) {
    var n = SEVIYELER[seviye].secenek, a, b, dogru, metin, id, cel = [];
    var bolme = rnd() < 0.4;
    if (seviye === "cocuk") {
      a = tam(rnd, 2, 10); b = tam(rnd, 2, 10);
      if (bolme) { dogru = b; metin = (a * b) + " ÷ " + a + " = ?"; id = "m:" + (a * b) + "/" + a; cel = [b + 1, b - 1, b + 2, b - 2, a]; }
      else { dogru = a * b; metin = a + " × " + b + " = ?"; id = "m:" + Math.min(a, b) + "x" + Math.max(a, b); cel = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, dogru + 1, dogru - 1]; }
    } else if (bolme) {
      b = tam(rnd, 3, 9); a = tam(rnd, Math.ceil(100 / b), Math.floor(999 / b)); dogru = a;
      metin = (a * b) + " ÷ " + b + " = ?"; id = "m:" + (a * b) + "/" + b; cel = [a + 1, a - 1, a + 10, a - 10, a + 2, a - 2];
    } else if (rnd() < 0.5) {
      a = tam(rnd, 13, 49); b = tam(rnd, 3, 9); dogru = a * b; metin = a + " × " + b + " = ?"; id = "m:" + a + "x" + b;
      cel = [dogru + b, dogru - b, dogru + 10, dogru - 10, (a + 1) * b, dogru + 2];
    } else {
      a = tam(rnd, 11, 19); b = tam(rnd, 11, 19); dogru = a * b; metin = a + " × " + b + " = ?"; id = "m:" + Math.min(a, b) + "x" + Math.max(a, b);
      cel = [dogru + a, dogru - a, dogru + b, dogru - 10, dogru + 10, dogru + 1];
    }
    cel = karistir(rnd, cel.filter(function (x) { return x > 0 && x !== dogru; })).map(String);
    var s = secenekKur(rnd, String(dogru), cel, n);
    return { id: id, kategori: "matematik", seviye: seviye, tur: "islem", baslik: bolme ? "Bölme" : "Çarpma", metin: metin,
      secenekler: s.secenekler, dogru: s.dogru, aciklama: metin.replace("?", String(dogru)), sureMs: SEVIYELER[seviye].sureMs };
  }

  function kelime(rnd, seviye, h, kullanilan) {
    var n = SEVIYELER[seviye].secenek, havuz = h.kelime[seviye];
    var w = adayAl(rnd, havuz, kullanilan, function (x) { return "k:" + x.id; });
    if (!w) return null;
    var digerleri = karistir(rnd, havuz.filter(function (x) { return x.id !== w.id; }));
    var q = { id: "k:" + w.id, kategori: "kelime", seviye: seviye, sureMs: SEVIYELER[seviye].sureMs };
    var s;
    if (seviye === "cocuk" && w.gorsel) {
      s = secenekKur(rnd, w.en, digerleri.map(function (x) { return x.en; }), n);
      q.tur = "resim"; q.baslik = "Resimdeki ne? İngilizcesini seç."; q.metin = ""; q.gorsel = w.gorsel;
    } else if (seviye === "cocuk") {
      s = secenekKur(rnd, w.tr, digerleri.filter(function (x) { return kucuk(x.tr) !== kucuk(w.tr); }).map(function (x) { return x.tr; }), n);
      q.tur = "anlam"; q.baslik = "Bu kelime ne demek?"; q.metin = w.en; q.seslendir = { lang: "en-GB", text: w.en };
    } else {
      s = secenekKur(rnd, w.en, digerleri.map(function (x) { return x.en; }), n);
      q.tur = "ceviri"; q.baslik = "İngilizcesi hangisi?"; q.metin = w.tr;
    }
    if (!s) return null;
    q.secenekler = s.secenekler; q.dogru = s.dogru; q.aciklama = w.en + " = " + w.tr;
    return q;
  }

  function resimSorusu(rnd, seviye, havuz, kullanilan) {
    var n = SEVIYELER[seviye].secenek;
    var r = adayAl(rnd, havuz, kullanilan, function (x) { return "u:" + x.id; });
    if (!r) return null;
    var s = secenekKur(rnd, r.ad, karistir(rnd, havuz.filter(function (x) { return x.id !== r.id; })).map(function (x) { return x.ad; }), n);
    if (!s) return null;
    return { id: "u:" + r.id, kategori: "uzay", seviye: seviye, tur: "resim", baslik: "Bu gök cismi hangisi?", metin: "", gorsel: r.gorsel,
      secenekler: s.secenekler, dogru: s.dogru, aciklama: "Bu " + r.ad + ".", sureMs: SEVIYELER[seviye].sureMs };
  }

  /* Dünya: bayrak → ülke (çocuk ve yetişkin), ülke → başkent (yalnız yetişkin) */
  function dunya(rnd, seviye, h, kullanilan) {
    var n = SEVIYELER[seviye].secenek, havuz = h.ulke[seviye];
    var baskentMi = seviye === "yetiskin" && rnd() < 0.5;
    var aday = baskentMi ? havuz.filter(function (x) { return x.baskent; }) : havuz;
    var u = adayAl(rnd, aday, kullanilan, function (x) { return "d:" + x.id; });
    if (!u) return null;
    var digerleri = karistir(rnd, aday.filter(function (x) { return x.id !== u.id; }));
    var q = { id: "d:" + u.id, kategori: "dunya", seviye: seviye, sureMs: SEVIYELER[seviye].sureMs }, s;
    if (baskentMi) {
      s = secenekKur(rnd, u.baskent, digerleri.map(function (x) { return x.baskent; }), n);
      q.tur = "baskent"; q.baslik = "Başkenti hangisi?"; q.metin = u.ad; q.gorsel = u.bayrak; q.aciklama = u.ad + " · başkent: " + u.baskent;
    } else {
      s = secenekKur(rnd, u.ad, digerleri.map(function (x) { return x.ad; }), n);
      q.tur = "resim"; q.baslik = "Bu bayrak hangi ülkenin?"; q.metin = ""; q.gorsel = u.bayrak; q.aciklama = "Bu " + u.ad + " bayrağı.";
    }
    if (!s) return null;
    q.secenekler = s.secenekler; q.dogru = s.dogru;
    return q;
  }

  /* Kullanılmamış rastgele öğe; hepsi kullanıldıysa null */
  function adayAl(rnd, havuz, kullanilan, idf) {
    var bos = havuz.filter(function (x) { return !kullanilan[idf(x)]; });
    return bos.length ? sec(rnd, bos) : null;
  }

  function boslukHavuzdan(rnd, seviye, havuz, kullanilan, kategori, onek) {
    var adaylar = karistir(rnd, havuz.filter(function (x) { return !kullanilan[onek + ":" + x.id]; }));
    for (var i = 0; i < adaylar.length; i++) {
      var q = boslukSorusu(rnd, adaylar[i], seviye, kategori, onek);
      if (q) return q;
    }
    return null;
  }

  /* Bir soru üretir. kullanilan: {soruId: true} (oyun boyunca tekrar yok; havuz biterse sıfırlanır). */
  function soruUret(h, kategori, seviye, rnd, kullanilan) {
    seviye = seviyeOf(seviye); kullanilan = kullanilan || {};
    var q = null, deneme = 0;
    function bir() {
      if (kategori === "matematik") {
        for (var i = 0; i < 40; i++) { var m = matematik(rnd, seviye); if (!kullanilan[m.id]) return m; }
        return null;
      }
      if (kategori === "kelime") return kelime(rnd, seviye, h, kullanilan);
      if (kategori === "dunya") return dunya(rnd, seviye, h, kullanilan);
      if (kategori === "bilgi") return boslukHavuzdan(rnd, seviye, h.bilgi, kullanilan, "bilgi", "b");
      if (kategori === "uzay") {
        if (seviye === "cocuk") return resimSorusu(rnd, seviye, h.uzayResim.cocuk, kullanilan);
        var resimFirsat = h.uzayResim.yetiskin.length && rnd() < 0.5;
        return (resimFirsat && resimSorusu(rnd, seviye, h.uzayResim.yetiskin, kullanilan)) ||
          boslukHavuzdan(rnd, seviye, h.uzayBilgi, kullanilan, "uzay", "ub") ||
          resimSorusu(rnd, seviye, h.uzayResim.yetiskin, kullanilan);
      }
      return null;
    }
    while (!q && deneme < 2) {
      q = bir();
      if (!q) {
        /* havuz bitti: bu kategorinin kullanılanlarını unut (uzun oyunda tekrar kaçınılmaz) */
        var on = { matematik: "m:", kelime: "k:", bilgi: "b:", uzay: "u", dunya: "d:" }[kategori];
        Object.keys(kullanilan).forEach(function (k) { if (on && k.indexOf(on) === 0) delete kullanilan[k]; });
      }
      deneme++;
    }
    if (q) kullanilan[q.id] = true;
    return q;
  }

  /* Karışık oyunda turun kategorisi: tur sırasıyla döner (aynı turda herkese aynı kategori) */
  function turKategorisi(kategori, tur, acik) {
    if (kategori !== "karisik") return kategori;
    var l = acik && acik.length ? acik : KATEGORILER;
    return l[tur % l.length].id;
  }

  function puanla(soru, secim) { return soru && secim === soru.dogru ? PUAN : 0; }

  /* ---------------- aynı tablet oyunu ---------------- */

  /* ayar: { oyuncular: [{ad, seviye}], kategori, turSayisi } */
  function oyunKur(ayar) {
    ayar = obj(ayar);
    var oy = dizi(ayar.oyuncular).map(function (o) { return { ad: adTemizle(o && o.ad), seviye: seviyeOf(o && o.seviye) }; })
      .filter(function (o) { return o.ad; }).slice(0, 4);
    if (oy.length < 2) return null;
    var tur = TUR_SECENEK.indexOf(Number(ayar.turSayisi)) >= 0 ? Number(ayar.turSayisi) : 5;
    return { oyuncular: oy, kategori: ayar.kategori || "karisik", turSayisi: tur, tur: 0, sira: 0,
      puan: oy.map(function () { return 0; }), dogru: oy.map(function () { return 0; }), bitti: false };
  }
  /* Sıradaki oyuncu cevapladı: puanı yaz, sırayı ilerlet. Dönüş: kazanılan puan */
  function oyunCevap(oyun, soru, secim) {
    if (!oyun || oyun.bitti) return 0;
    var p = puanla(soru, secim);
    oyun.puan[oyun.sira] += p;
    if (p) oyun.dogru[oyun.sira]++;
    oyun.sira++;
    if (oyun.sira >= oyun.oyuncular.length) { oyun.sira = 0; oyun.tur++; }
    if (oyun.tur >= oyun.turSayisi) oyun.bitti = true;
    return p;
  }
  /* En yüksek puanlıların sırası (birden çoksa berabere) */
  function kazananlar(puan) {
    var en = Math.max.apply(null, puan);
    return puan.map(function (p, i) { return p === en ? i : -1; }).filter(function (i) { return i >= 0; });
  }
  /* Sıralama: [{i, puan, yer}] (aynı puan aynı yer) */
  function siralama(puan) {
    var l = puan.map(function (p, i) { return { i: i, puan: p }; }).sort(function (a, b) { return b.puan - a.puan || a.i - b.i; });
    l.forEach(function (x, k) { x.yer = k && l[k - 1].puan === x.puan ? l[k - 1].yer : k + 1; });
    return l;
  }

  /* ---------------- kayıt ---------------- */

  function oturum(oyuncular, puan, kategori, mod, tarih, saat) {
    var k = kazananlar(puan);
    return { date: tarih, time: saat || "", oyuncular: oyuncular.map(function (o) { return adTemizle(o.ad); }),
      kazanan: k.length > 1 ? "berabere" : adTemizle(oyuncular[k[0]].ad), kategori: kategori, mod: mod, puan: puan.slice() };
  }
  function kayitOku(v) {
    v = obj(v);
    return {
      sessions: dizi(v.sessions).filter(function (s) { return s && typeof s.date === "string"; }),
      oyuncular: dizi(v.oyuncular).map(function (o) { return { ad: adTemizle(o && o.ad), seviye: seviyeOf(o && o.seviye) }; }).filter(function (o) { return o.ad; }).slice(0, 4)
    };
  }
  /* Oturumu ekler (son 100 oyun kalır) ve oyuncu listesini hatırlar */
  function kayitEkle(v, ot, oyuncular) {
    var k = kayitOku(v);
    if (ot) k.sessions = k.sessions.concat([ot]).slice(-100);
    if (oyuncular) k.oyuncular = oyuncular.map(function (o) { return { ad: adTemizle(o.ad), seviye: seviyeOf(o.seviye) }; }).filter(function (o) { return o.ad; }).slice(0, 4);
    return k;
  }
  /* Veli kartı için özet */
  function ozet(v, cocukAdi) {
    var k = kayitOku(v), s = k.sessions;
    var cocuk = cocukAdi || "Gülce";
    return {
      oyun: s.length,
      cocukKazandi: s.filter(function (x) { return x.kazanan === cocuk; }).length,
      berabere: s.filter(function (x) { return x.kazanan === "berabere"; }).length,
      son: s.slice(-5).reverse()
    };
  }

  /* ---------------- iki cihaz odası (durum makinesi) ----------------
     Oda belgesi (hub/gulce/oda/{kod}, yalnız tablet yazar):
       { v:1, kod, durum: "bekliyor"|"oyun"|"bitti", olusturma, guncel, kategori, turSayisi, acik:[kategori id],
         oyuncular: [{ad, seviye, yer:"tablet"|"veli"}], veliKatildi, tur, faz: "soru"|"sonuc", baslangic,
         sorular: {tablet: soru, veli: soru}, cevaplar: {tablet: {secim}, veli: {secim}}, puan: [], dogru: [], gecmis: [] }
     Katılım belgesi (hub/gulce/oda/{kod}/katilim/veli, yalnız veli yazar): { v:1, ad, katildi, cevaplar: {"<tur>": secim} } */

  var KOD_RE = /^\d{4}$/;
  function odaKodu(rnd, mevcut) {
    mevcut = dizi(mevcut);
    for (var i = 0; i < 50; i++) { var k = String(tam(rnd, 1000, 9999)); if (mevcut.indexOf(k) < 0) return k; }
    return null;
  }
  function odaKur(kod, ayar, simdi) {
    ayar = obj(ayar);
    if (!KOD_RE.test(String(kod))) return null;
    var tablet = obj(ayar.tablet), veli = obj(ayar.veli);
    return {
      v: 1, kod: String(kod), durum: "bekliyor", olusturma: simdi, guncel: simdi,
      kategori: ayar.kategori || "karisik", turSayisi: TUR_SECENEK.indexOf(Number(ayar.turSayisi)) >= 0 ? Number(ayar.turSayisi) : 5,
      acik: dizi(ayar.acik),
      oyuncular: [
        { ad: adTemizle(tablet.ad) || "Gülce", seviye: seviyeOf(tablet.seviye || "cocuk"), yer: "tablet" },
        { ad: adTemizle(veli.ad) || "Baba", seviye: seviyeOf(veli.seviye || "yetiskin"), yer: "veli" }
      ],
      veliKatildi: false, tur: -1, faz: null, baslangic: 0, sorular: {}, cevaplar: {}, puan: [0, 0], dogru: [0, 0], gecmis: []
    };
  }
  function yerIndex(oda, yer) { for (var i = 0; i < oda.oyuncular.length; i++) if (oda.oyuncular[i].yer === yer) return i; return -1; }

  /* Velinin katılım belgesini odaya işler: katılım (bekliyorken) ve bu turun cevabı. Dönüş: değişti mi */
  function katilimUygula(oda, katilim, simdi) {
    if (!oda || !katilim || typeof katilim !== "object") return false;
    var degisti = false, vi = yerIndex(oda, "veli");
    if (!oda.veliKatildi && oda.durum === "bekliyor") {
      var ad = adTemizle(katilim.ad);
      if (ad) oda.oyuncular[vi].ad = ad;
      oda.veliKatildi = true; degisti = true;
    }
    if (oda.durum === "oyun" && oda.faz === "soru") {
      var c = obj(katilim.cevaplar)[String(oda.tur)];
      if (typeof c === "number" && cevapKaydet(oda, "veli", c, simdi)) degisti = true;
    }
    if (degisti) oda.guncel = simdi;
    return degisti;
  }
  /* Yeni tur: sorular {tablet, veli} */
  function turBaslat(oda, sorular, simdi) {
    if (!oda || oda.durum === "bitti" || !oda.veliKatildi) return false;
    if (oda.durum === "oyun" && oda.faz === "soru") return false;
    if (oda.tur + 1 >= oda.turSayisi) return false;
    oda.durum = "oyun"; oda.tur++; oda.faz = "soru"; oda.baslangic = simdi; oda.guncel = simdi;
    oda.sorular = { tablet: sorular.tablet, veli: sorular.veli }; oda.cevaplar = {};
    return true;
  }
  function sureSonu(oda, yer) {
    var q = oda.sorular[yer], sure = q && q.sureMs || 20000;
    return oda.baslangic + sure + (yer === "veli" ? VELI_PAYI : 0);
  }
  /* Bir cevabı kaydeder (ilk cevap geçerli, süre dolduysa reddedilir) */
  function cevapKaydet(oda, yer, secim, simdi) {
    if (!oda || oda.durum !== "oyun" || oda.faz !== "soru") return false;
    if (yer !== "tablet" && yer !== "veli") return false;
    if (oda.cevaplar[yer]) return false;
    var q = oda.sorular[yer];
    if (!q || typeof secim !== "number" || secim < 0 || secim >= q.secenekler.length) return false;
    if (simdi > sureSonu(oda, yer)) return false;
    oda.cevaplar[yer] = { secim: secim }; oda.guncel = simdi;
    return true;
  }
  function turTamamMi(oda, simdi) {
    if (!oda || oda.durum !== "oyun" || oda.faz !== "soru") return false;
    return ["tablet", "veli"].every(function (y) { return oda.cevaplar[y] || simdi > sureSonu(oda, y); });
  }
  /* Turu kapatır: puanlar, sonuç fazı. Dönüş: [tablet doğru mu, veli doğru mu] */
  function turKapat(oda, simdi) {
    if (!oda || oda.durum !== "oyun" || oda.faz !== "soru") return null;
    var sonuc = oda.oyuncular.map(function (o, i) {
      var c = oda.cevaplar[o.yer], p = puanla(oda.sorular[o.yer], c ? c.secim : -1);
      oda.puan[i] += p; if (p) oda.dogru[i]++;
      return !!p;
    });
    oda.gecmis.push({ tur: oda.tur, sonuc: sonuc });
    oda.faz = "sonuc"; oda.guncel = simdi;
    return sonuc;
  }
  function sonTurMu(oda) { return !!oda && oda.tur + 1 >= oda.turSayisi; }
  function bitir(oda, simdi) {
    if (!oda || oda.durum === "bitti") return false;
    oda.durum = "bitti"; oda.faz = null; oda.guncel = simdi; oda.bitis = simdi;
    return true;
  }
  function eskiMi(oda, simdi) {
    if (!oda || typeof oda.olusturma !== "number") return true;
    if (simdi - oda.olusturma > ODA_OMRU) return true;
    return oda.durum === "bitti" && simdi - (oda.bitis || oda.guncel || 0) > 10 * 60 * 1000;
  }
  /* Velinin katılabileceği odalar (bekleyen ya da süren, eski olmayan), en yeni önce */
  function acikOdalar(odalar, simdi) {
    return dizi(odalar).filter(function (o) { return o && KOD_RE.test(o.kod) && o.durum !== "bitti" && !eskiMi(o, simdi); })
      .sort(function (a, b) { return b.olusturma - a.olusturma; });
  }
  /* Veliye gösterilecek oda görünümü: kendi sorusu, cevap sonrası doğru şık yalnız sonuç fazında */
  function veliGorunumu(oda) {
    if (!oda) return null;
    var vi = yerIndex(oda, "veli"), ti = yerIndex(oda, "tablet");
    return { durum: oda.durum, faz: oda.faz, tur: oda.tur, turSayisi: oda.turSayisi, soru: oda.sorular.veli || null,
      cevaplandi: !!oda.cevaplar.veli, tabletCevapladi: !!oda.cevaplar.tablet, puan: oda.puan, ben: vi, cocuk: ti, oyuncular: oda.oyuncular,
      sonuc: oda.faz === "sonuc" ? oda.gecmis[oda.gecmis.length - 1] : null };
  }

  return {
    ANAHTAR: ANAHTAR, KATEGORILER: KATEGORILER, KARISIK: KARISIK, SEVIYELER: SEVIYELER, PUAN: PUAN, ODA_OMRU: ODA_OMRU,
    VELI_PAYI: VELI_PAYI, TUR_SECENEK: TUR_SECENEK, UZAY_COCUK: UZAY_COCUK, UZAY_YETISKIN: UZAY_YETISKIN,
    rastgele: rastgele, karistir: karistir, adTemizle: adTemizle, seviyeOf: seviyeOf,
    sayiBosluk: sayiBosluk, sayiCeldirici: sayiCeldirici, sayiYaz: sayiYaz,
    havuzKur: havuzKur, kategoriler: kategoriler, soruUret: soruUret, turKategorisi: turKategorisi, puanla: puanla,
    oyunKur: oyunKur, oyunCevap: oyunCevap, kazananlar: kazananlar, siralama: siralama,
    oturum: oturum, kayitOku: kayitOku, kayitEkle: kayitEkle, ozet: ozet,
    odaKodu: odaKodu, odaKur: odaKur, katilimUygula: katilimUygula, turBaslat: turBaslat, cevapKaydet: cevapKaydet,
    turTamamMi: turTamamMi, turKapat: turKapat, sonTurMu: sonTurMu, bitir: bitir, eskiMi: eskiMi, acikOdalar: acikOdalar,
    veliGorunumu: veliGorunumu, sureSonu: sureSonu
  };
});
