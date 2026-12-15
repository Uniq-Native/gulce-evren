/* Aile Yarışması: saf mantık (ağ yok, DOM yok).
   - Soru üretimi: yalnız depodaki doğrulanmış içerikten ya da kendi ürettiğimiz (hesaplanan) sorulardan.
       matematik  çarpma/bölme; çocuk: çarpım tablosu (2-10) ve tablodan bölme, yetişkin: iki basamaklı çarpma, üç basamaklı bölme
       kelime     kelime/content/kelimeler.json; çocuk: A1 (onaylı resmi varsa resme bak, İngilizcesini seç; yoksa
                  İngilizcesinden Türkçesini seç), yetişkin: B1 (Türkçesinden İngilizcesini seç)
       turkce     yarisma/content/sorular.json (elle yazılmış): çocuk zıt/eş anlamlı ve bilmece, yetişkin deyim, atasözü, dil bilgisi
       bilgi      çocuk: sorular.json'daki yaşa uygun çoktan seçmeli sorular (sayı tahmini yok); yetişkin: content/bilgi.json
                  (Günün bilgisi, Uzay konusu hariç) cümlesindeki sayı boşluğa çevrilir, seçenekler doğru sayının çevresinden
                  üretilir; doğru cevap her zaman cümlenin kendisindedir, cevaptan sonra cümle tam gösterilir.
       uzay       çocuk: gezegen resmi → adı ya da sorular.json; yetişkin: uydu/bulutsu resmi → adı ya da
                  duraklar.json ve Günün bilgisi Uzay cümlelerinde sayı boşluğu
       dunya      çocuk: elle seçilmiş tanıdık ülkeler (COCUK_ULKE), bayrak → ülke ya da ülke → bayrak (resimli şıklar);
                  çeldiriciler bayrağı belirgin farklı olanlardan (bayrakBenzer). Yetişkin: geri kalan ülkeler, bayrak → ülke
                  ya da ülke → başkent (baskentSoru:false olanlar başkent sorusu olmaz). Kaynak dunya/content/ulkeler.json.
       hayvan     çocuk: onaylı kelime görselinden hayvanı bul (HAYVAN_RESIM) ya da sorular.json sınıflama; yetişkin: sorular.json
       duygu      duygu/content/duygular.json görseli olan duygular (resim → duygu; çeldirici başka duygu grubundan) ya da sorular.json
       sekil      kendi SVG çizimimiz (yarisma/cizim.js): kenar sayısı, şeklin adı, hangisi farklı, örüntü; yetişkinde toplam kenar,
                  yakın kenarlı "hangisi farklı", büyüyen/iki kurallı örüntü
       muzik      hangi ses en ince (Web Audio ile çalınır), nota sırası (Do Re Mi), sorular.json çalgı ve müzik bilgisi
       saat       SVG analog saat; çocuk: tam, buçuk, çeyrek (sözle), yetişkin: 5 dakikalık okuma ve "… dakika sonra"
       fen        Fen Bilimleri, sorular.json (elle yazılmış); çocuk: MEB 3. sınıf Fen Bilimleri üniteleri, yetişkin biraz daha zor
       hayat      Hayat Bilgisi, sorular.json (elle yazılmış); çocuk: MEB 3. sınıf Hayat Bilgisi üniteleri, yetişkin biraz daha zor
   - Konu seçimi: "karisik" (bütün açık konular) ya da en çok 3 konu; çoklu seçim "matematik+uzay" gibi KATEGORILER
     sırasıyla yazılır (konuAnahtari). Çoklu ve karışık oyunda turun konusu oyun başında karıştırılan sıradan döner
     (karisikSira), aynı konu art arda gelmez. Karışık seçilince öteki konular kalkar, bir konu seçilince karışık kalkar
     (konuSec); 4. konu eklenmez, nazik uyarı verilir.
   - Soru nesnesi (oda belgesinde veli cihazına da aynen gider): { id, kategori, seviye, tur, baslik, metin, gorsel?,
     cizim? (cizim.js verisi), ses? ({notalar:[midi]}), secenekler:[metin], secenekGorsel?:[yol], secenekCizim?:[cizim],
     dogru, aciklama, sureMs }. secenekGorsel/secenekCizim varsa şıklar resim olarak çizilir.
   - Zorluk (Kolay / Orta / Zor, varsayılan Orta): oyunda herkes aynı soruyu aynı sürede cevaplar; hız puanı yok (yalnız
     doğruya 10 puan). Kolay = çocuk seviyesi üreticileri, Orta = yetişkin seviyesi, Zor = matematik ve saatte daha zor
     üretici, elle yazılmış konularda "zor" listesi (yoksa Orta ile aynı). Aynı tablette doğru cevap tur sonunda,
     herkes cevaplayınca gösterilir (app.js).
   - Aynı tablet oyunu: sırayla, oyuncu başına N tur. Tek kişilik oyun (tek:true): yalnız çocuk, isteğe bağlı süre,
     kategori+tur sayısı başına kişisel rekor, yanlışların tekrarı. İki cihaz odası: Gülce tablette, veli kendi cihazında; aynı
     turda ikisi aynı anda kendi sorusunu cevaplar. Oda durum makinesi burada (odaKur, katilimUygula, turBaslat, cevapKaydet,
     turTamamMi, turKapat, bitir, eskiMi); ağ katmanı yarisma/kanal.js.
   - Kayıt "gulce.yarisma": { sessions: [{date, time, oyuncular:[ad], kazanan, kategori, mod: "tablet"|"iki-cihaz"|"tek",
     puan:[sayı], dogru?, toplam?}], oyuncular: [{ad, seviye}], rekorlar: {"<kategori>/<tur>": {dogru, toplam, date}} }
     kategori tek konu ("uzay"), "karisik" ya da çoklu seçim ("matematik+uzay"); rekor anahtarı da aynı biçimde
     ("matematik+uzay/5"), eski tek konulu anahtarlar olduğu gibi geçerli.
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
    { id: "turkce", ad: "Türkçe", kisa: "Türkçe", ikon: "Ç" },
    { id: "fen", ad: "Fen Bilimleri", kisa: "Fen Bilimleri", ikon: "🔬" },
    { id: "hayat", ad: "Hayat Bilgisi", kisa: "Hayat Bilgisi", ikon: "🏡" },
    { id: "bilgi", ad: "Genel kültür", kisa: "Genel kültür", ikon: "?" },
    { id: "uzay", ad: "Uzay", kisa: "Uzay", ikon: "✦" },
    { id: "dunya", ad: "Bayraklar", kisa: "Dünya", ikon: "⚑" },
    { id: "hayvan", ad: "Hayvanlar", kisa: "Hayvanlar", ikon: "🐾" },
    { id: "duygu", ad: "Duygular", kisa: "Duygular", ikon: "☺" },
    { id: "sekil", ad: "Şekiller", kisa: "Şekiller", ikon: "▲" },
    { id: "muzik", ad: "Müzik", kisa: "Müzik", ikon: "♪" },
    { id: "saat", ad: "Saat okuma", kisa: "Saat", ikon: "◷" }
  ];
  var KARISIK = { id: "karisik", ad: "Karışık", kisa: "Karışık", ikon: "★" };
  /* Soru seviyeleri (üreticilerin dili). Oyunda seçilen zorluk bunlardan birine eşlenir (ZORLUKLAR). */
  var SEVIYELER = { cocuk: { ad: "Çocuk", secenek: 3, sureMs: 30000 }, yetiskin: { ad: "Yetişkin", secenek: 4, sureMs: 25000 },
    zor: { ad: "Zor", secenek: 4, sureMs: 25000 } };
  /* Oyunun zorluğu: herkes aynı soruyu aynı sürede cevaplar. Kolay = eski çocuk düzeyi, Orta = eski yetişkin düzeyi,
     Zor = matematik ve saatte daha zor üretici, elle yazılmış soruların "zor" listesi (Fen, Hayat); ötekilerde Orta ile aynı. */
  var ZORLUKLAR = [{ id: "kolay", ad: "Kolay", seviye: "cocuk" }, { id: "orta", ad: "Orta", seviye: "yetiskin" }, { id: "zor", ad: "Zor", seviye: "zor" }];
  var VARSAYILAN_ZORLUK = "orta";
  var PUAN = 10;
  var ODA_OMRU = 2 * 3600 * 1000;      /* oda 2 saat sonra eski sayılır, silinir */
  var VELI_PAYI = 3000;                /* veli cevabı ağdan gelir: süre bitiminden sonra 3 sn daha kabul */
  var TUR_SECENEK = [3, 5, 8];
  var EN_COK_KONU = 3;                 /* çoklu konu seçiminde üst sınır */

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
  function seviyeOf(s) { return s === "yetiskin" || s === "zor" ? s : "cocuk"; }
  function zorlukOf(z) { return z === "kolay" || z === "zor" ? z : VARSAYILAN_ZORLUK; }
  function zorlukSeviye(z) { z = zorlukOf(z); for (var i = 0; i < ZORLUKLAR.length; i++) if (ZORLUKLAR[i].id === z) return ZORLUKLAR[i].seviye; return "yetiskin"; }
  function zorlukAdi(z) { z = zorlukOf(z); return ZORLUKLAR.filter(function (x) { return x.id === z; })[0].ad; }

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
             ulkeler: dunya/content/ulkeler.json, sorular: yarisma/content/sorular.json, duygular: duygu/content/duygular.json }
     (eksik olan kategori kapanır) */
  var UZAY_COCUK = ["ay", "gunes", "merkur", "venus", "mars", "jupiter", "saturn", "uranus", "neptun", "pluton"];
  var UZAY_YETISKIN = ["io", "europa", "ganymede", "kallisto", "titan", "enceladus", "triton", "ulker", "orion", "samanyolu", "andromeda"];

  /* Çocuğun dünya listesi: 3. sınıf çocuğunun tanıyacağı ülkeler. r: bayraktaki renkler (k kırmızı, b beyaz, m mavi,
     c açık mavi, y yeşil, s siyah, a sarı, t turuncu), d: desen. Benzer bayraklar (bayrakBenzer) aynı soruda şık olmaz. */
  var COCUK_ULKE = {
    tr: { r: "kb", d: "hilal" }, gr: { r: "mb", d: "cizgi" }, bg: { r: "byk", d: "yatay" }, ge: { r: "bk", d: "hac" },
    az: { r: "mky", d: "yatay" }, ir: { r: "ybk", d: "yatay" }, de: { r: "ska", d: "yatay" }, fr: { r: "mbk", d: "dikey" },
    it: { r: "ybk", d: "dikey" }, gb: { r: "mbk", d: "hac" }, es: { r: "ka", d: "yatay" }, us: { r: "kbm", d: "cizgi" },
    ca: { r: "kb", d: "dikey" }, br: { r: "yam", d: "elmas" }, jp: { r: "bk", d: "daire" }, cn: { r: "ka", d: "yildiz" },
    "in": { r: "tby", d: "yatay" }, eg: { r: "kbs", d: "yatay" }, au: { r: "mbk", d: "hac" }, ru: { r: "bmk", d: "yatay" },
    mx: { r: "ybk", d: "dikey" }, ar: { r: "cb", d: "yatay" }, kr: { r: "bkms", d: "daire" }, nl: { r: "kbm", d: "yatay" }
  };
  /* Renk kümeleri çok örtüşüyorsa (Jaccard ≥ 0,75) ya da desen aynı ve yarısı örtüşüyorsa benzer sayılır */
  function bayrakBenzer(a, b) {
    var x = COCUK_ULKE[a.id], y = COCUK_ULKE[b.id];
    if (!x || !y) return false;
    var ra = x.r.split(""), rb = y.r.split(""), kesisim = ra.filter(function (c) { return rb.indexOf(c) >= 0; }).length;
    var j = kesisim / (ra.length + rb.length - kesisim);
    return j >= 0.75 || (x.d === y.d && j >= 0.5);
  }

  /* Resimden hayvan: onaylı kelime görselleri (img/kelime, gözle doğrulanmış). g: birbirine benzeyen çizimler aynı soruda
     şık olmaz (kedigiller, deniz hayvanları, yavrular, sürünen küçükler). Kın kanatlı böcek "sinek"le karıştığı için yok. */
  var HAYVAN_RESIM = [
    { id: "lion", ad: "Aslan", g: "kedi" }, { id: "cheetah", ad: "Çita", g: "kedi" }, { id: "kitten", ad: "Yavru kedi", g: "kedi" },
    { id: "puppy", ad: "Yavru köpek", g: "yavru" }, { id: "kangaroo", ad: "Kanguru" }, { id: "panda", ad: "Panda" },
    { id: "parrot", ad: "Papağan" }, { id: "penguin", ad: "Penguen" }, { id: "rabbit", ad: "Tavşan" },
    { id: "shark", ad: "Köpekbalığı", g: "deniz" }, { id: "dolphin", ad: "Yunus", g: "deniz" }, { id: "whale", ad: "Balina", g: "deniz" },
    { id: "snail", ad: "Salyangoz", g: "kucuk" }, { id: "caterpillar", ad: "Tırtıl", g: "kucuk" }, { id: "bat", ad: "Yarasa" },
    { id: "fly", ad: "Sinek" }, { id: "eagle", ad: "Kartal" }, { id: "owl", ad: "Baykuş" }, { id: "camel", ad: "Deve" },
    { id: "lamb", ad: "Kuzu" }, { id: "butterfly", ad: "Kelebek" }, { id: "octopus", ad: "Ahtapot" }, { id: "swan", ad: "Kuğu" },
    { id: "tortoise", ad: "Kaplumbağa" }, { id: "frog", ad: "Kurbağa" }, { id: "dinosaur", ad: "Dinozor" }
  ];
  /* Çocuğa sorulan duygu resimleri (yüzü açık, kelimesi tanıdık); yetişkine görseli olan hepsi */
  var DUYGU_COCUK = ["mutlu", "uzgun", "kizgin", "korkmus", "saskin", "heyecanli", "sikilmis", "gururlu", "utanmis", "yorgun",
    "merakli", "igrenmis", "sakin", "yalniz", "sevilmis", "endiseli"];
  var ELLE_KATEGORI = ["bilgi", "uzay", "hayvan", "turkce", "duygu", "muzik", "fen", "hayat"];
  var GORSEL_RE = /^(img\/(kelime|yolculuk|duygu)\/[a-z0-9-]+\.webp|dunya\/bayrak\/[a-z]{2}\.svg)$/;

  function havuzKur(veri) {
    veri = obj(veri);
    var h = { bilgi: [], uzayBilgi: [], uzayResim: { cocuk: [], yetiskin: [] }, kelime: { cocuk: [], yetiskin: [] }, ulke: { cocuk: [], yetiskin: [] },
      elle: {}, baslik: {}, hayvanResim: [], duyguResim: { cocuk: [], yetiskin: [] }, duygular: [] };
    dizi(obj(veri.ulkeler).ulkeler).forEach(function (u) {
      if (!u || !/^[a-z]{2}$/.test(u.id) || !u.tr || !(u.kademe >= 1)) return;
      var x = { id: u.id, ad: u.tr, baskent: u.baskentSoru === false ? null : u.baskent || null, bayrak: "dunya/bayrak/" + u.id + ".svg" };
      h.ulke[COCUK_ULKE.hasOwnProperty(u.id) ? "cocuk" : "yetiskin"].push(x);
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
    /* elle yazılmış sorular: geçersiz satır sessizce atlanır (test hepsini ayrıca denetler) */
    var sorular = obj(veri.sorular);
    ELLE_KATEGORI.forEach(function (kat) {
      h.elle[kat] = { cocuk: [], yetiskin: [], zor: [] };
      h.baslik[kat] = String(obj(sorular.varsayilanBaslik)[kat] || "Soru");
      ["cocuk", "yetiskin", "zor"].forEach(function (sev) {
        var gor = {};
        dizi(obj(sorular[kat])[sev]).forEach(function (it) {
          if (!elleGecerli(it, sev) || gor[it.id]) return;
          gor[it.id] = 1; h.elle[kat][sev].push(it);
        });
      });
    });
    HAYVAN_RESIM.forEach(function (x) {
      var g = gorsel[x.id];
      if (typeof g === "string" && GORSEL_RE.test(g)) h.hayvanResim.push({ id: x.id, ad: x.ad, g: x.g || x.id, gorsel: g });
    });
    dizi(obj(veri.duygular).duygular).forEach(function (d) {
      if (!d || !/^[a-z]+$/.test(d.id) || typeof d.tr !== "string" || !d.grup) return;
      var x = { id: d.id, ad: d.tr, grup: d.grup, gorsel: d.gorsel ? "img/duygu/" + d.id + ".webp" : null };
      h.duygular.push(x);
      if (!x.gorsel) return;
      h.duyguResim.yetiskin.push(x);
      if (DUYGU_COCUK.indexOf(d.id) >= 0) h.duyguResim.cocuk.push(x);
    });
    return h;
  }

  function elleGecerli(it, sev) {
    if (!it || typeof it !== "object" || typeof it.id !== "string" || !/^[a-z0-9-]+$/.test(it.id)) return false;
    if (typeof it.s !== "string" || typeof it.d !== "string" || !it.d.trim()) return false;
    if (!it.s.trim() && !it.g) return false;
    if (it.g != null && !(typeof it.g === "string" && GORSEL_RE.test(it.g))) return false;
    var y = dizi(it.y).filter(function (x) { return typeof x === "string" && x.trim() && kucuk(x) !== kucuk(it.d); });
    var tekil = {}; y.forEach(function (x) { tekil[kucuk(x)] = 1; });
    return Object.keys(tekil).length >= SEVIYELER[sev].secenek - 1;
  }

  /* Bu havuzla oynanabilen kategoriler (her seviyede en az bir oyunluk soru) */
  function kategoriler(h) {
    var e = function (kat, sev) { return h.elle && h.elle[kat] ? h.elle[kat][sev].length : 0; };
    return KATEGORILER.filter(function (k) {
      switch (k.id) {
        case "matematik": case "sekil": case "saat": case "muzik": return true;
        case "kelime": return h.kelime.cocuk.length >= 8 && h.kelime.yetiskin.length >= 8;
        case "turkce": case "fen": case "hayat": return e(k.id, "cocuk") >= 8 && e(k.id, "yetiskin") >= 8;
        case "bilgi": return e("bilgi", "cocuk") >= 8 && h.bilgi.length >= 8;
        case "uzay": return (h.uzayResim.cocuk.length + e("uzay", "cocuk")) >= 8 && (h.uzayResim.yetiskin.length + h.uzayBilgi.length) >= 8;
        case "dunya": return h.ulke.cocuk.length >= 8 && h.ulke.yetiskin.length >= 8;
        case "hayvan": return (h.hayvanResim.length + e("hayvan", "cocuk")) >= 8 && e("hayvan", "yetiskin") >= 8;
        case "duygu": return (h.duyguResim.cocuk.length + e("duygu", "cocuk")) >= 8 && (h.duyguResim.yetiskin.length + e("duygu", "yetiskin")) >= 8;
      }
      return false;
    });
  }

  /* ---------------- soru üreticileri ---------------- */

  function soruTaban(id, kategori, seviye, tur, baslik, metin) {
    return { id: id, kategori: kategori, seviye: seviye, tur: tur, baslik: baslik, metin: metin || "", sureMs: SEVIYELER[seviye].sureMs };
  }

  function matematik(rnd, seviye) {
    var n = SEVIYELER[seviye].secenek, a, b, dogru, metin, id, cel = [];
    var bolme = rnd() < 0.4;
    if (seviye === "cocuk") {
      a = tam(rnd, 2, 10); b = tam(rnd, 2, 10);
      if (bolme) { dogru = b; metin = (a * b) + " ÷ " + a + " = ?"; id = "m:" + (a * b) + "/" + a; cel = [b + 1, b - 1, b + 2, b - 2, a]; }
      else { dogru = a * b; metin = a + " × " + b + " = ?"; id = "m:" + Math.min(a, b) + "x" + Math.max(a, b); cel = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, dogru + 1, dogru - 1]; }
    } else if (seviye === "zor") {
      if (bolme) {
        b = tam(rnd, 3, 9); a = tam(rnd, Math.ceil(1000 / b), Math.floor(9999 / b)); dogru = a;
        metin = (a * b) + " ÷ " + b + " = ?"; id = "m:" + (a * b) + "/" + b; cel = [a + 1, a - 1, a + 10, a - 10, a + 100, a - 100];
      } else if (rnd() < 0.5) {
        a = tam(rnd, 101, 499); b = tam(rnd, 3, 9); dogru = a * b; metin = a + " × " + b + " = ?"; id = "m:" + a + "x" + b;
        cel = [dogru + b, dogru - b, dogru + 10, dogru - 10, dogru + 100, dogru - 100];
      } else {
        a = tam(rnd, 21, 59); b = tam(rnd, 21, 59); dogru = a * b; metin = a + " × " + b + " = ?"; id = "m:" + Math.min(a, b) + "x" + Math.max(a, b);
        cel = [dogru + a, dogru - a, dogru + b, dogru - b, dogru + 10, dogru - 10];
      }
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

  /* Dünya (yetişkin): bayrak → ülke ya da ülke → başkent */
  function dunya(rnd, seviye, h, kullanilan) {
    var n = SEVIYELER[seviye].secenek, havuz = h.ulke[seviye];
    var baskentMi = rnd() < 0.5;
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

  /* Dünya (çocuk): tanıdık ülkeler; bayrak → ülke ("d:<id>") ya da ülke → bayrak ("db:<id>", resimli şıklar).
     Şıkların bayrakları birbirine benzemez. Yön tükenirse öteki yön denenir. */
  function dunyaCocuk(rnd, seviye, h, kullanilan) {
    var n = SEVIYELER[seviye].secenek, havuz = h.ulke.cocuk, ters = rnd() < 0.5;
    var u = adayAl(rnd, havuz, kullanilan, function (x) { return (ters ? "db:" : "d:") + x.id; });
    if (!u) { ters = !ters; u = adayAl(rnd, havuz, kullanilan, function (x) { return (ters ? "db:" : "d:") + x.id; }); }
    if (!u) return null;
    var secilen = [u];
    karistir(rnd, havuz).forEach(function (x) {
      if (secilen.length < n && secilen.every(function (y) { return y.id !== x.id && !bayrakBenzer(x, y); })) secilen.push(x);
    });
    if (secilen.length < n) return null;
    var l = karistir(rnd, secilen), q = soruTaban((ters ? "db:" : "d:") + u.id, "dunya", seviye, "resim", "Bu bayrak hangi ülkenin?", "");
    q.secenekler = l.map(function (x) { return x.ad; }); q.dogru = l.indexOf(u);
    if (ters) {
      q.tur = "bayrakSec"; q.baslik = "Bu ülkenin bayrağı hangisi?"; q.metin = u.ad; q.secenekGorsel = l.map(function (x) { return x.bayrak; });
      q.aciklama = u.ad + " bayrağı bu.";
    } else { q.gorsel = u.bayrak; q.aciklama = "Bu " + u.ad + " bayrağı."; }
    return q;
  }

  /* Elle yazılmış soru (sorular.json) */
  function elle(rnd, seviye, h, kullanilan, kat) {
    var havuz = h.elle[kat] ? h.elle[kat][seviye] || [] : [], n = SEVIYELER[seviye].secenek;
    var it = adayAl(rnd, havuz, kullanilan, function (x) { return "e:" + kat + ":" + x.id; });
    if (!it) return null;
    var s = secenekKur(rnd, it.d, karistir(rnd, it.y), n);
    if (!s) return null;
    var q = soruTaban("e:" + kat + ":" + it.id, kat, seviye, "elle", it.b || h.baslik[kat], it.s);
    if (it.g) q.gorsel = it.g;
    q.secenekler = s.secenekler; q.dogru = s.dogru; q.aciklama = it.a || ("Doğrusu: " + it.d);
    return q;
  }

  /* Resim → ad (hayvan, duygu): çeldiriciler başka gruptan, birbirinden de farklı gruptan */
  function resimAd(rnd, seviye, kullanilan, kat, havuz, celHavuz, onek, baslik) {
    var n = SEVIYELER[seviye].secenek;
    var r = adayAl(rnd, havuz, kullanilan, function (x) { return onek + x.id; });
    if (!r) return null;
    var cel = [], gruplar = [r.g || r.grup];
    karistir(rnd, celHavuz).forEach(function (x) {
      var g = x.g || x.grup;
      if (cel.length < n - 1 && x.id !== r.id && gruplar.indexOf(g) < 0 && kucuk(x.ad) !== kucuk(r.ad)) { cel.push(x.ad); gruplar.push(g); }
    });
    var s = secenekKur(rnd, r.ad, cel, n);
    if (!s) return null;
    var q = soruTaban(onek + r.id, kat, seviye, "resim", baslik, "");
    q.gorsel = r.gorsel; q.secenekler = s.secenekler; q.dogru = s.dogru; q.aciklama = "Doğrusu: " + r.ad;
    return q;
  }

  /* ---- şekiller (yarisma/cizim.js çizer) ---- */
  var SEKIL_KENAR = { ucgen: 3, kare: 4, dikdortgen: 4, besgen: 5, altigen: 6, yedigen: 7, sekizgen: 8, daire: 0, yildiz: 10 };
  var SEKIL_AD = { ucgen: "Üçgen", kare: "Kare", dikdortgen: "Dikdörtgen", besgen: "Beşgen", altigen: "Altıgen", yedigen: "Yedigen", sekizgen: "Sekizgen", daire: "Daire", yildiz: "Yıldız" };
  var RENK_ADLARI = ["kirmizi", "mavi", "sari", "yesil", "mor", "turuncu"];
  var KENAR_SEKLI = { 3: "ucgen", 4: "kare", 5: "besgen", 6: "altigen", 7: "yedigen", 8: "sekizgen" };
  function sk(k, r) { return { t: "sekil", k: k, r: r }; }
  function skAnahtar(o) { return o.k + "-" + o.r; }
  function kucukAd(k) { return SEKIL_AD[k].toLocaleLowerCase("tr-TR"); }

  function sekilSorusu(rnd, seviye) {
    var cocuk = seviye === "cocuk", n = SEVIYELER[seviye].secenek, tip = sec(rnd, cocuk ? ["kenar", "ad", "farkli", "oruntu"] : ["toplam", "farkli", "oruntu", "kenar"]);
    var renk = sec(rnd, RENK_ADLARI), q, s, k, i;
    if (tip === "kenar") {
      k = sec(rnd, cocuk ? ["ucgen", "kare", "dikdortgen", "besgen", "altigen"] : ["besgen", "altigen", "yedigen", "sekizgen"]);
      var d = SEKIL_KENAR[k], aday = cocuk ? [3, 4, 5, 6] : [5, 6, 7, 8, 9];
      s = secenekKur(rnd, String(d), karistir(rnd, aday.filter(function (x) { return x !== d; })).map(String), n);
      q = soruTaban("s:k:" + k, "sekil", seviye, "cizim", "Bu şeklin kaç kenarı var?", "");
      q.cizim = sk(k, renk); q.aciklama = SEKIL_AD[k] + ": " + d + " kenar.";
    } else if (tip === "ad") {
      k = sec(rnd, ["ucgen", "kare", "dikdortgen", "besgen", "altigen", "daire"]);
      /* kare de bir dikdörtgendir: kare sorusunda "Dikdörtgen" şık olmaz */
      var adlar = ["ucgen", "kare", "dikdortgen", "besgen", "altigen", "daire"].filter(function (x) { return x !== k && !(k === "kare" && x === "dikdortgen"); });
      s = secenekKur(rnd, SEKIL_AD[k], karistir(rnd, adlar).map(function (x) { return SEKIL_AD[x]; }), n);
      q = soruTaban("s:a:" + k, "sekil", seviye, "cizim", "Bu şeklin adı ne?", "");
      q.cizim = sk(k, renk); q.aciklama = "Bu bir " + kucukAd(k) + ".";
    } else if (tip === "toplam") {
      var l = [], adet = tam(rnd, 2, 3), havuzT = ["ucgen", "kare", "dikdortgen", "besgen", "altigen", "yedigen", "sekizgen", "daire"];
      for (i = 0; i < adet; i++) l.push(sk(sec(rnd, havuzT), RENK_ADLARI[(RENK_ADLARI.indexOf(renk) + i) % RENK_ADLARI.length]));
      var top = l.reduce(function (a, o) { return a + SEKIL_KENAR[o.k]; }, 0);
      s = secenekKur(rnd, String(top), karistir(rnd, [top + 1, top - 1, top + 2, top - 2, top + 3].filter(function (x) { return x >= 0; })).map(String), n);
      q = soruTaban("s:t:" + l.map(function (o) { return o.k; }).sort().join("+"), "sekil", seviye, "cizim", "Bu şekillerin toplam kaç kenarı var?", "");
      q.cizim = { t: "dizi", o: l.map(function (o) { return { k: o.k, r: o.r }; }) };
      q.aciklama = l.map(function (o) { return SEKIL_AD[o.k] + " " + SEKIL_KENAR[o.k]; }).join(" + ") + " = " + top + " kenar.";
    } else if (tip === "farkli") {
      var A, B;
      if (cocuk) {
        A = sec(rnd, ["ucgen", "kare", "besgen", "altigen", "daire"]);
        B = sec(rnd, ["ucgen", "kare", "besgen", "altigen", "daire"].filter(function (x) { return x !== A && (x === "daire" || A === "daire" || Math.abs(SEKIL_KENAR[x] - SEKIL_KENAR[A]) >= 2); }));
      } else {
        var kA = tam(rnd, 5, 8), kB = kA === 8 ? 7 : kA === 5 ? 6 : kA + (rnd() < 0.5 ? 1 : -1);
        A = KENAR_SEKLI[kA]; B = KENAR_SEKLI[kB];
      }
      var yer = tam(rnd, 0, n - 1);
      q = soruTaban("s:f:" + A + "-" + B + "-" + yer, "sekil", seviye, "farkli", "Hangisi farklı?", "");
      q.secenekCizim = []; q.secenekler = [];
      for (i = 0; i < n; i++) { q.secenekCizim.push(sk(i === yer ? B : A, renk)); q.secenekler.push(String(i + 1)); }
      q.dogru = yer; q.aciklama = "Farklı olan " + kucukAd(B) + "; ötekiler " + kucukAd(A) + ".";
      return q;
    } else {
      return oruntu(rnd, seviye);
    }
    if (!s) return null;
    q.secenekler = s.secenekler; q.dogru = s.dogru;
    return q;
  }

  /* Örüntü: dizinin sonundaki soru işaretine ne gelir (şıklar çizim) */
  function oruntu(rnd, seviye) {
    var cocuk = seviye === "cocuk", n = SEVIYELER[seviye].secenek, seq = [], dogru, cel = [], ad, i;
    var sekiller = karistir(rnd, ["ucgen", "kare", "besgen", "altigen", "daire", "yildiz"]), renkler = karistir(rnd, RENK_ADLARI);
    if (cocuk) {
      var kalip = sec(rnd, ["AB", "AAB", "ABC", "ABB"]);
      var el = [0, 1, 2, 3].map(function (j) { return sk(sekiller[j], renkler[j]); });
      var harf = function (c) { return el["ABC".indexOf(c)]; };
      for (i = 0; i < 6; i++) seq.push(harf(kalip.charAt(i % kalip.length)));
      dogru = seq[5]; ad = "kalip-" + kalip;
      cel = el.filter(function (o) { return skAnahtar(o) !== skAnahtar(dogru); });
    } else if (rnd() < 0.5) {
      var bas = tam(rnd, 3, 4), r = renkler[0];
      for (i = 0; i < 5; i++) seq.push(sk(KENAR_SEKLI[bas + i], r));
      dogru = seq[4]; seq = seq.slice(0, 5); ad = "artan-" + bas;
      cel = [sk(KENAR_SEKLI[bas + 3], r), sk(KENAR_SEKLI[bas + 2], r), sk("daire", r), sk(KENAR_SEKLI[bas + 4], renkler[1])];
    } else {
      var S = [sekiller[0], sekiller[1]], C = [renkler[0], renkler[1], renkler[2]];
      for (i = 0; i < 6; i++) seq.push(sk(S[i % 2], C[i % 3]));
      dogru = seq[5]; ad = "iki-kural";
      cel = [sk(S[1], C[0]), sk(S[0], C[2]), sk(S[1], C[1]), sk(S[0], C[0])];
    }
    var gor = {}; gor[skAnahtar(dogru)] = 1;
    var secenek = [dogru];
    karistir(rnd, cel).forEach(function (o) { if (secenek.length < n && !gor[skAnahtar(o)]) { gor[skAnahtar(o)] = 1; secenek.push(o); } });
    if (secenek.length < n) return null;
    secenek = karistir(rnd, secenek);
    var gosterilen = seq.slice(0, seq.length - 1).map(function (o) { return { k: o.k, r: o.r }; }).concat([null]);
    var q = soruTaban("s:o:" + ad + ":" + gosterilen.slice(0, -1).map(skAnahtar).join(","), "sekil", seviye, "oruntu", "Sıradaki hangisi?", "");
    q.cizim = { t: "dizi", o: gosterilen };
    q.secenekCizim = secenek; q.secenekler = secenek.map(function (o, j) { return String(j + 1); });
    q.dogru = secenek.indexOf(dogru);
    q.aciklama = "Sıradaki: " + RENK_AD_TR[dogru.r] + " " + kucukAd(dogru.k) + ".";
    return q;
  }
  var RENK_AD_TR = { kirmizi: "kırmızı", mavi: "mavi", sari: "sarı", yesil: "yeşil", mor: "mor", turuncu: "turuncu" };

  /* ---- saat ---- */
  var SAAT_AD = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on", "on bir", "on iki"];
  var SAAT_I = ["", "biri", "ikiyi", "üçü", "dördü", "beşi", "altıyı", "yediyi", "sekizi", "dokuzu", "onu", "on biri", "on ikiyi"];
  var SAAT_E = ["", "bire", "ikiye", "üçe", "dörde", "beşe", "altıya", "yediye", "sekize", "dokuza", "ona", "on bire", "on ikiye"];
  function bas12(h) { return ((h - 1) % 12 + 12) % 12 + 1; }
  function buyukHarf(s) { return s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1); }
  /* Saati sözle söyler: tam, buçuk, çeyrek geçiyor, çeyrek var */
  function saatSoz(h, d) {
    if (d === 0) return "Saat " + SAAT_AD[h];
    if (d === 30) return "Saat " + SAAT_AD[h] + " buçuk";
    if (d === 15) return buyukHarf(SAAT_I[h]) + " çeyrek geçiyor";
    if (d === 45) return buyukHarf(SAAT_E[bas12(h + 1)]) + " çeyrek var";
    return "";
  }
  function saatYaz(h, d) { return h + ":" + (d < 10 ? "0" : "") + d; }

  function saatSorusu(rnd, seviye) {
    var n = SEVIYELER[seviye].secenek, h = tam(rnd, 1, 12), q, s, cel;
    if (seviye === "cocuk") {
      var d = sec(rnd, [0, 15, 30, 45]);
      cel = [0, 15, 30, 45].filter(function (x) { return x !== d; }).map(function (x) { return saatSoz(h, x); })
        .concat([saatSoz(bas12(h + 1), d), saatSoz(bas12(h - 1), d)]);
      s = secenekKur(rnd, saatSoz(h, d), karistir(rnd, cel), n);
      q = soruTaban("st:" + h + ":" + d, "saat", seviye, "saat", "Saat kaç?", "");
      q.cizim = { t: "saat", s: h, d: d }; q.aciklama = saatYaz(h, d) + " · " + saatSoz(h, d).toLocaleLowerCase("tr-TR");
    } else {
      var zor = seviye === "zor";
      var dk = zor ? tam(rnd, 0, 59) : 5 * tam(rnd, 0, 11);
      var sonra = rnd() < (zor ? 0.45 : 0.35) ? sec(rnd, zor ? [7, 13, 18, 24, 35, 42, 48, 55] : [10, 15, 20, 25, 35, 40, 45]) : 0;
      var top = (h % 12) * 60 + dk + sonra, h2 = bas12(Math.floor(top / 60) % 12 || 12), d2 = top % 60;
      var swH = dk === 0 ? 12 : bas12(Math.floor(dk / 5) || 12), swD = (h % 12) * 5, adim = zor ? 1 : 5;
      cel = sonra ? [saatYaz(h2, (d2 + adim) % 60), saatYaz(bas12(h2 + 1), d2), saatYaz(h, d2), saatYaz(h2, (d2 + 60 - adim) % 60), saatYaz(bas12(h2 - 1), d2)]
        : [saatYaz(swH, swD), saatYaz(h, (dk + adim) % 60), saatYaz(h, (dk + 60 - adim) % 60), saatYaz(bas12(h + 1), dk), saatYaz(bas12(h - 1), dk)];
      cel = (sonra ? karistir(rnd, cel) : [cel[0]].concat(karistir(rnd, cel.slice(1))));
      s = secenekKur(rnd, saatYaz(h2, d2), cel, n);
      q = soruTaban("st:" + h + ":" + dk + (sonra ? "+" + sonra : ""), "saat", seviye, "saat", sonra ? "Bu saatten " + sonra + " dakika sonra saat kaç olur?" : "Saat kaç?", "");
      q.cizim = { t: "saat", s: h, d: dk };
      q.aciklama = sonra ? saatYaz(h, dk) + " + " + sonra + " dakika = " + saatYaz(h2, d2) : "Saat " + saatYaz(h, dk);
    }
    if (!s) return null;
    q.secenekler = s.secenekler; q.dogru = s.dogru;
    return q;
  }

  /* ---- müzik ---- */
  var NOTA_AD = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
  var NOTA_MIDI = [60, 62, 64, 65, 67, 69, 71];
  function muzikSorusu(rnd, seviye, h, kullanilan) {
    var cocuk = seviye === "cocuk", n = SEVIYELER[seviye].secenek, q, i;
    if (rnd() < 0.5) {
      /* Dinle: hangi ses en ince / en kalın? Çocukta 3 uzak ses, yetişkinde 4 yakın ses */
      var notalar = [], alt = cocuk ? 57 : 60, ust = cocuk ? 84 : 76, ara = cocuk ? 5 : 2;
      for (var dene = 0; dene < 50 && notalar.length < n; dene++) {
        var m = tam(rnd, alt, ust);
        if (notalar.every(function (x) { return Math.abs(x - m) >= ara; })) notalar.push(m);
      }
      if (notalar.length < n) return null;
      var ince = cocuk || rnd() < 0.5, hedef = ince ? Math.max.apply(null, notalar) : Math.min.apply(null, notalar);
      q = soruTaban("mz:i:" + (ince ? "+" : "-") + notalar.join("-"), "muzik", seviye, "dinle",
        ince ? "Dinle: hangi ses en ince (en yüksek)?" : "Dinle: hangi ses en kalın (en pes)?", n + " ses sırayla çalacak.");
      q.ses = { notalar: notalar };
      q.secenekler = notalar.map(function (x, j) { return (j + 1) + ". ses"; });
      q.dogru = notalar.indexOf(hedef);
      q.aciklama = "En " + (ince ? "ince" : "kalın") + " ses " + (q.dogru + 1) + ". sesti.";
      return q;
    }
    /* Nota sırası: Do Re Mi Fa Sol La Si (yetişkinde geriye ya da birer atlayarak) */
    var adim = cocuk ? 1 : sec(rnd, [-1, 2]), uz = cocuk ? 5 : 4, basN = tam(rnd, 0, 6), dizi7 = [];
    for (i = 0; i < uz; i++) dizi7.push(((basN + i * adim) % 7 + 7) % 7);
    var bosYer = cocuk ? tam(rnd, 2, uz - 1) : uz - 1, dogruAd = NOTA_AD[dizi7[bosYer]];
    var metin = dizi7.map(function (x, j) { return j === bosYer ? "?" : NOTA_AD[x]; }).join(" · ");
    var s = secenekKur(rnd, dogruAd, karistir(rnd, NOTA_AD.filter(function (x) { return x !== dogruAd; })), n);
    if (!s) return null;
    q = soruTaban("mz:s:" + metin, "muzik", seviye, "nota", adim === 1 ? "Soru işaretinin yerine hangi nota gelir?" : adim === -1 ? "Notalar geriye doğru: sıradaki hangisi?" : "Notalar birer atlayarak: sıradaki hangisi?", metin);
    q.secenekler = s.secenekler; q.dogru = s.dogru;
    q.aciklama = dizi7.map(function (x) { return NOTA_AD[x]; }).join(" · ");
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

  /* Hesaplanan sorular: kullanılmamış bir id bulana kadar dener */
  function tekrarsiz(f) {
    return function (rnd, seviye, h, kullanilan) {
      for (var i = 0; i < 60; i++) { var q = f(rnd, seviye, h, kullanilan); if (q && !kullanilan[q.id]) return q; }
      return null;
    };
  }
  var matematikU = tekrarsiz(function (rnd, seviye) { return matematik(rnd, seviye); });
  var sekilU = tekrarsiz(function (rnd, seviye) { return sekilSorusu(rnd, seviye); });
  var saatU = tekrarsiz(function (rnd, seviye) { return saatSorusu(rnd, seviye); });
  var muzikU = tekrarsiz(muzikSorusu);
  function elleU(kat) { return function (rnd, seviye, h, kullanilan) { return elle(rnd, seviye, h, kullanilan, kat); }; }

  /* Kategori + seviye için soru üreticileri; her soruda karışık sırayla denenir, ilk soru veren kazanır */
  function ureticiler(kategori, seviye) {
    var c = seviye === "cocuk";
    switch (kategori) {
      case "matematik": return [matematikU];
      case "kelime": return [kelime];
      case "turkce": case "fen": case "hayat": return [elleU(kategori)];
      case "bilgi": return c ? [elleU("bilgi")] : [function (rnd, s, h, k) { return boslukHavuzdan(rnd, s, h.bilgi, k, "bilgi", "b"); }];
      case "uzay":
        if (c) return [function (rnd, s, h, k) { return resimSorusu(rnd, s, h.uzayResim.cocuk, k); }, elleU("uzay")];
        return [function (rnd, s, h, k) {
          var resimFirsat = h.uzayResim.yetiskin.length && rnd() < 0.5;
          return (resimFirsat && resimSorusu(rnd, s, h.uzayResim.yetiskin, k)) || boslukHavuzdan(rnd, s, h.uzayBilgi, k, "uzay", "ub") ||
            resimSorusu(rnd, s, h.uzayResim.yetiskin, k);
        }];
      case "dunya": return [c ? dunyaCocuk : dunya];
      case "hayvan": return c ? [function (rnd, s, h, k) { return resimAd(rnd, s, k, "hayvan", h.hayvanResim, h.hayvanResim, "h:", "Resimdeki hayvan hangisi?"); }, elleU("hayvan")] : [elleU("hayvan")];
      case "duygu": return [function (rnd, s, h, k) {
        var cel = c ? h.duygular.filter(function (x) { return DUYGU_COCUK.indexOf(x.id) >= 0; }) : h.duygular;
        return resimAd(rnd, s, k, "duygu", h.duyguResim[s], cel, "y:", "Resimdeki duygu hangisi?");
      }, elleU("duygu")];
      case "sekil": return [sekilU];
      case "muzik": return [muzikU, elleU("muzik")];
      case "saat": return [saatU];
    }
    return [];
  }

  /* Bir soru üretir. kullanilan: {soruId: kategori} (oyun boyunca tekrar yok; kategorinin havuzu biterse yalnız o kategori sıfırlanır). */
  /* Zor seviyesinin kendi üreticisi olan konular: matematik, saat; elle yazılmışlarda "zor" listesi yeterliyse */
  function zorVar(h, kategori) {
    if (kategori === "matematik" || kategori === "saat") return true;
    return !!(h && h.elle && h.elle[kategori] && h.elle[kategori].zor.length >= 8);
  }
  function soruUret(h, kategori, seviye, rnd, kullanilan) {
    seviye = seviyeOf(seviye); kullanilan = kullanilan || {};
    if (!h) return null;
    var q = null, uretSev = seviye === "zor" && !zorVar(h, kategori) ? "yetiskin" : seviye;
    for (var deneme = 0; deneme < 2 && !q; deneme++) {
      var l = karistir(rnd, ureticiler(kategori, uretSev));
      for (var i = 0; i < l.length && !q; i++) q = l[i](rnd, uretSev, h, kullanilan);
      /* havuz bitti: bu kategorinin kullanılanlarını unut (uzun oyunda tekrar kaçınılmaz) */
      if (!q) Object.keys(kullanilan).forEach(function (k) { if (kullanilan[k] === kategori) delete kullanilan[k]; });
    }
    if (q) { kullanilan[q.id] = kategori; q.seviye = seviye; q.sureMs = SEVIYELER[seviye].sureMs; }
    return q;
  }

  /* ---- konu seçimi (karışık ya da en çok 3 konu) ---- */
  function katIndex(id) { for (var i = 0; i < KATEGORILER.length; i++) if (KATEGORILER[i].id === id) return i; return -1; }
  /* Kayıttaki kategori yazısından konu listesi: "karisik" ya da geçersiz → [] (karışık), "uzay" → ["uzay"],
     "matematik+uzay" → ["matematik", "uzay"]. Bilinmeyen ve tekrarlanan konular atılır, en çok 3, KATEGORILER sırasıyla. */
  function konuListesi(kategori) {
    var gor = {}, l = String(kategori == null ? "" : kategori).split("+").filter(function (id) {
      if (katIndex(id) < 0 || gor[id]) return false;
      gor[id] = 1; return true;
    });
    l.sort(function (a, b) { return katIndex(a) - katIndex(b); });
    return l.length > EN_COK_KONU ? [] : l;
  }
  /* Konu listesinden kayıt yazısı: [] → "karisik", ["uzay"] → "uzay", ["uzay", "matematik"] → "matematik+uzay" */
  function konuAnahtari(konular) {
    var l = konuListesi(dizi(konular).join("+"));
    return l.length ? l.join("+") : "karisik";
  }
  /* Konu düğmesine dokunuş. secili: seçili konular ([] = karışık). Dönüş { secili, uyari }:
     "karisik" → [] (öteki seçimler kalkar); seçili konu → çıkar (son konu çıkınca karışığa döner);
     yeni konu → eklenir (karışık kalkar); 3 konu doluyken yeni konu eklenmez, uyari: "en-cok". */
  function konuSec(secili, id) {
    var l = konuListesi(dizi(secili).join("+"));
    if (id === KARISIK.id) return { secili: [], uyari: null };
    if (katIndex(id) < 0) return { secili: l, uyari: null };
    if (l.indexOf(id) >= 0) return { secili: l.filter(function (x) { return x !== id; }), uyari: null };
    if (l.length >= EN_COK_KONU) return { secili: l, uyari: "en-cok" };
    return { secili: konuListesi(l.concat([id]).join("+")), uyari: null };
  }
  /* Ekranda konu adı: "Karışık", "Uzay", "Matematik + Uzay" */
  function konuAdi(kategori) {
    var l = konuListesi(kategori);
    if (!l.length) return KARISIK.kisa;
    return l.map(function (id) { return KATEGORILER[katIndex(id)].kisa; }).join(" + ");
  }

  /* Konu sırası: oyun başında bir kez karıştırılır. Karışıkta açık konuların hepsi, çoklu seçimde seçilenler
     (açık olanlar) sırayla gelir; turlar bu sırada döner, aynı konu art arda gelmez. */
  function karisikSira(rnd, acik, kategori) {
    var l = acik && acik.length ? acik : KATEGORILER;
    var ids = l.map(function (k) { return k.id; }), sec = konuListesi(kategori);
    if (sec.length) {
      var acikSec = sec.filter(function (id) { return ids.indexOf(id) >= 0; });
      ids = acikSec.length ? acikSec : ids;
    }
    return karistir(rnd, ids);
  }
  /* Turun kategorisi: tek konuda hep o; karışık ve çoklu seçimde tur sırasıyla döner (aynı turda herkese aynı konu).
     sira: karisikSira sonucu */
  function turKategorisi(kategori, tur, acik, sira) {
    var sec = konuListesi(kategori);
    if (sec.length === 1) return sec[0];
    if (sira && sira.length) return sira[tur % sira.length];
    if (sec.length) return sec[tur % sec.length];
    var l = acik && acik.length ? acik : KATEGORILER;
    return l[tur % l.length].id;
  }

  function puanla(soru, secim) { return soru && secim === soru.dogru ? PUAN : 0; }

  /* ---------------- aynı tablet oyunu ---------------- */

  /* ayar: { oyuncular: [{ad, seviye}], kategori, turSayisi, tek?, sureli? }
     tek: tek kişilik oyun (ilk oyuncu, seviye her zaman çocuk); süre yalnız sureli:true ise işler */
  function oyunKur(ayar) {
    ayar = obj(ayar);
    var tek = ayar.tek === true;
    var oy = dizi(ayar.oyuncular).map(function (o) { return { ad: adTemizle(o && o.ad), seviye: seviyeOf(o && o.seviye) }; })
      .filter(function (o) { return o.ad; }).slice(0, tek ? 1 : 4);
    if (oy.length < (tek ? 1 : 2)) return null;
    var zorluk = zorlukOf(ayar.zorluk);
    /* herkes aynı soruyu alır: oyuncunun seviyesi oyunun zorluğundan gelir */
    oy.forEach(function (o) { o.seviye = zorlukSeviye(zorluk); });
    var tur = TUR_SECENEK.indexOf(Number(ayar.turSayisi)) >= 0 ? Number(ayar.turSayisi) : 5;
    return { oyuncular: oy, kategori: konuAnahtari(konuListesi(ayar.kategori)), zorluk: zorluk, seviye: zorlukSeviye(zorluk), turSayisi: tur, tur: 0, sira: 0, tek: tek, sureli: tek ? ayar.sureli === true : true,
      puan: oy.map(function () { return 0; }), dogru: oy.map(function () { return 0; }), yanlislar: [], bitti: false };
  }
  /* Sıradaki oyuncu cevapladı: puanı yaz, sırayı ilerlet. Dönüş: kazanılan puan.
     Tek kişide yanlış (ya da süresi biten) sorular oyun sonunda tekrar için yanlislar'a yazılır. */
  function oyunCevap(oyun, soru, secim) {
    if (!oyun || oyun.bitti) return 0;
    var p = puanla(soru, secim);
    oyun.puan[oyun.sira] += p;
    if (p) oyun.dogru[oyun.sira]++;
    else if (oyun.tek && soru && Array.isArray(soru.secenekler)) oyun.yanlislar.push(yanlisOzeti(soru, secim));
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

  /* Oyun sonu tekrarı için yanlış sorunun kısa özeti (soru metni, doğru cevap, açıklama) */
  function yanlisOzeti(soru, secim) {
    var gorselSik = Array.isArray(soru.secenekGorsel) || Array.isArray(soru.secenekCizim);
    var dogruYazi = gorselSik ? "" : String(soru.secenekler[soru.dogru]);
    return { kategori: soru.kategori, baslik: soru.baslik, metin: soru.tur === "bosluk" ? "" : soru.metin || "",
      dogru: dogruYazi, aciklama: soru.aciklama || "", sureBitti: secim < 0 };
  }

  /* ---------------- kayıt ---------------- */

  /* zorluk verilirse oturuma yazılır (eski kayıtlarda yok: o oyunlar kişiye göre seviyeliydi) */
  function oturum(oyuncular, puan, kategori, mod, tarih, saat, zorluk) {
    var k = kazananlar(puan);
    var ot = { date: tarih, time: saat || "", oyuncular: oyuncular.map(function (o) { return adTemizle(o.ad); }),
      kazanan: k.length > 1 ? "berabere" : adTemizle(oyuncular[k[0]].ad), kategori: kategori, mod: mod, puan: puan.slice() };
    if (zorluk) ot.zorluk = zorlukOf(zorluk);
    return ot;
  }
  var REKOR_RE = /^[a-z]+(\+[a-z]+){0,2}\/\d+(\/(orta|zor))?$/;
  function rekorlarOku(r) {
    var out = {};
    Object.keys(obj(r)).forEach(function (k) {
      var x = r[k];
      if (!REKOR_RE.test(k) || !x || typeof x !== "object") return;
      var d = Number(x.dogru), t = Number(x.toplam);
      if (!(Number.isInteger(d) && Number.isInteger(t) && d >= 0 && t > 0 && d <= t)) return;
      out[k] = { dogru: d, toplam: t, date: typeof x.date === "string" ? x.date : "" };
    });
    return out;
  }
  function kayitOku(v) {
    v = obj(v);
    return {
      sessions: dizi(v.sessions).filter(function (s) { return s && typeof s.date === "string"; }),
      oyuncular: dizi(v.oyuncular).map(function (o) { return { ad: adTemizle(o && o.ad), seviye: seviyeOf(o && o.seviye) }; }).filter(function (o) { return o.ad; }).slice(0, 4),
      rekorlar: rekorlarOku(v.rekorlar)
    };
  }
  /* Oturumu ekler (son 100 oyun kalır) ve oyuncu listesini hatırlar */
  function kayitEkle(v, ot, oyuncular) {
    var k = kayitOku(v);
    if (ot) k.sessions = k.sessions.concat([ot]).slice(-100);
    if (oyuncular) k.oyuncular = oyuncular.map(function (o) { return { ad: adTemizle(o.ad), seviye: seviyeOf(o.seviye) }; }).filter(function (o) { return o.ad; }).slice(0, 4);
    return k;
  }
  /* "uzay/5", "karisik/3", "matematik+uzay/8/orta" (konu sırası seçim sırasından bağımsız). Kolay oyunun anahtarı
     eski biçimdedir (eski tek kişilik oyunlar çocuk seviyesiydi = Kolay, rekorları olduğu gibi geçerli); Orta ve Zor ekli. */
  function rekorAnahtari(kategori, tur, zorluk) {
    var z = zorluk == null ? "kolay" : zorlukOf(zorluk);
    return konuAnahtari(konuListesi(kategori)) + "/" + Number(tur) + (z === "kolay" ? "" : "/" + z);
  }
  /* Tek kişilik oyunun kaydı: oturum (mod "tek", dogru/toplam) + kategori ve tur sayısı başına rekor.
     Rekor: daha çok doğru (ilk oyunda en az bir doğru). Dönüş: { kayit, yeniRekor, onceki (eski rekor ya da null), rekor } */
  function tekKaydet(v, oyun, tarih, saat) {
    var k = kayitOku(v);
    var dogru = oyun.dogru[0], toplam = oyun.turSayisi, an = rekorAnahtari(oyun.kategori, toplam, oyun.zorluk);
    var ot = { date: tarih, time: saat || "", oyuncular: [adTemizle(oyun.oyuncular[0].ad)], kazanan: "", kategori: oyun.kategori, mod: "tek",
      puan: [oyun.puan[0]], dogru: dogru, toplam: toplam, sureli: !!oyun.sureli };
    if (oyun.zorluk) ot.zorluk = zorlukOf(oyun.zorluk);
    k.sessions = k.sessions.concat([ot]).slice(-100);
    var onceki = k.rekorlar[an] || null, yeni = dogru > 0 && (!onceki || dogru > onceki.dogru);
    if (yeni) k.rekorlar[an] = { dogru: dogru, toplam: toplam, date: tarih };
    return { kayit: k, yeniRekor: yeni, onceki: onceki, rekor: k.rekorlar[an] || null };
  }
  /* Veli kartı için özet */
  /* Aile oyunları (aynı tablet, iki cihaz) ve tek kişilik oyunlar ayrı sayılır */
  function ozet(v, cocukAdi) {
    var k = kayitOku(v), s = k.sessions.filter(function (x) { return x.mod !== "tek"; }), t = k.sessions.filter(function (x) { return x.mod === "tek"; });
    var cocuk = cocukAdi || "Gülce";
    return {
      oyun: s.length,
      cocukKazandi: s.filter(function (x) { return x.kazanan === cocuk; }).length,
      berabere: s.filter(function (x) { return x.kazanan === "berabere"; }).length,
      son: s.slice(-5).reverse(),
      tek: { oyun: t.length, dogru: t.reduce(function (a, x) { return a + (Number(x.dogru) || 0); }, 0), toplam: t.reduce(function (a, x) { return a + (Number(x.toplam) || 0); }, 0),
        son: t.slice(-5).reverse(), rekorSayisi: Object.keys(k.rekorlar).length }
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
    var tablet = obj(ayar.tablet), veli = obj(ayar.veli), zorluk = ayar.zorluk ? zorlukOf(ayar.zorluk) : null;
    return {
      v: 1, kod: String(kod), durum: "bekliyor", olusturma: simdi, guncel: simdi, zorluk: zorluk,
      kategori: konuAnahtari(konuListesi(ayar.kategori)), turSayisi: TUR_SECENEK.indexOf(Number(ayar.turSayisi)) >= 0 ? Number(ayar.turSayisi) : 5,
      acik: dizi(ayar.acik),
      oyuncular: [
        { ad: adTemizle(tablet.ad) || "Gülce", seviye: zorluk ? zorlukSeviye(zorluk) : seviyeOf(tablet.seviye || "cocuk"), yer: "tablet" },
        { ad: adTemizle(veli.ad) || "Baba", seviye: zorluk ? zorlukSeviye(zorluk) : seviyeOf(veli.seviye || "yetiskin"), yer: "veli" }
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
    ANAHTAR: ANAHTAR, KATEGORILER: KATEGORILER, KARISIK: KARISIK, EN_COK_KONU: EN_COK_KONU,
    ZORLUKLAR: ZORLUKLAR, VARSAYILAN_ZORLUK: VARSAYILAN_ZORLUK, zorlukOf: zorlukOf, zorlukSeviye: zorlukSeviye, zorlukAdi: zorlukAdi,
    konuListesi: konuListesi, konuAnahtari: konuAnahtari, konuSec: konuSec, konuAdi: konuAdi, SEVIYELER: SEVIYELER, PUAN: PUAN, ODA_OMRU: ODA_OMRU,
    VELI_PAYI: VELI_PAYI, TUR_SECENEK: TUR_SECENEK, UZAY_COCUK: UZAY_COCUK, UZAY_YETISKIN: UZAY_YETISKIN,
    rastgele: rastgele, karistir: karistir, adTemizle: adTemizle, seviyeOf: seviyeOf,
    sayiBosluk: sayiBosluk, sayiCeldirici: sayiCeldirici, sayiYaz: sayiYaz,
    havuzKur: havuzKur, kategoriler: kategoriler, soruUret: soruUret, turKategorisi: turKategorisi, karisikSira: karisikSira, puanla: puanla,
    COCUK_ULKE: COCUK_ULKE, bayrakBenzer: bayrakBenzer, HAYVAN_RESIM: HAYVAN_RESIM, DUYGU_COCUK: DUYGU_COCUK, ELLE_KATEGORI: ELLE_KATEGORI,
    SEKIL_KENAR: SEKIL_KENAR, SEKIL_AD: SEKIL_AD, NOTA_AD: NOTA_AD, NOTA_MIDI: NOTA_MIDI, saatSoz: saatSoz, saatYaz: saatYaz, elleGecerli: elleGecerli,
    oyunKur: oyunKur, oyunCevap: oyunCevap, kazananlar: kazananlar, siralama: siralama,
    oturum: oturum, kayitOku: kayitOku, kayitEkle: kayitEkle, tekKaydet: tekKaydet, rekorAnahtari: rekorAnahtari, ozet: ozet,
    odaKodu: odaKodu, odaKur: odaKur, katilimUygula: katilimUygula, turBaslat: turBaslat, cevapKaydet: cevapKaydet,
    turTamamMi: turTamamMi, turKapat: turKapat, sonTurMu: sonTurMu, bitir: bitir, eskiMi: eskiMi, acikOdalar: acikOdalar,
    veliGorunumu: veliGorunumu, sureSonu: sureSonu
  };
});
