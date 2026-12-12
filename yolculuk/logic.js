/* Uzay Yolculuğu: bütün modüllerin ortak ilerleme ve ödül döngüsü. Saf hesaplama, ağ yok.
   - Yakıt: bir modülde o günün işi bitince 1 yakıt (aynı modül günde en çok 1). Yeni veri toplanmaz;
     modüllerin kendi kayıtlarındaki sessions:[{date}] okunur (Nova ile Dersler: yalnız biten ders "tamam",
     Konuşma Atölyesi: en az 1 dakikalık sohbet, Hikâye atölyesi: biten kitap ya da en az 1 dakikalık Nova oturumu).
   - Gemi yakıt dolunca bir sonraki durağa gider: ilk durak 4, ikinci 6, sonrakiler 8 yakıt
     (günde 3-4 modül çalışınca 2-3 günde bir durak).
   - Kayıt "gulce.yolculuk" (Gulce.store; bulut eşitlemesi diğer gulce.* anahtarlarıyla aynı):
     { v:1, gunler:{"YYYY-MM-DD":[progressKey,...]}, rozetler:{rozetId:"YYYY-MM-DD"}, gorulen:[durakId] }
     gunler, modüllerin kısalan oturum listelerinden (ör. çarpım son 150 oturum) bağımsız kalsın diye saklanır;
     yeni hesapla birleşir, hiç azalmaz. Rozetler bir kez kazanılınca kalır.
   Tarayıcıda window.GulceYolculuk, Node'da module.exports (scripts/test-yolculuk.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceYolculuk = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ANAHTAR = "gulce.yolculuk";
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/;

  /* Rota. Görsel, künye ve bilgiler yolculuk/content/duraklar.json'da (aynı sıra, aynı id). */
  var DURAKLAR = [
    { id: "ay", ad: "Ay", yonelme: "Ay'a" },
    { id: "venus", ad: "Venüs", yonelme: "Venüs'e" },
    { id: "merkur", ad: "Merkür", yonelme: "Merkür'e" },
    { id: "gunes", ad: "Güneş", yonelme: "Güneş'e" },
    { id: "mars", ad: "Mars", yonelme: "Mars'a" },
    { id: "jupiter", ad: "Jüpiter", yonelme: "Jüpiter'e" },
    { id: "io", ad: "Io", yonelme: "Io'ya" },
    { id: "europa", ad: "Europa", yonelme: "Europa'ya" },
    { id: "ganymede", ad: "Ganymede", yonelme: "Ganymede'ye" },
    { id: "kallisto", ad: "Kallisto", yonelme: "Kallisto'ya" },
    { id: "saturn", ad: "Satürn", yonelme: "Satürn'e" },
    { id: "titan", ad: "Titan", yonelme: "Titan'a" },
    { id: "enceladus", ad: "Enceladus", yonelme: "Enceladus'a" },
    { id: "uranus", ad: "Uranüs", yonelme: "Uranüs'e" },
    { id: "neptun", ad: "Neptün", yonelme: "Neptün'e" },
    { id: "triton", ad: "Triton", yonelme: "Triton'a" },
    { id: "pluton", ad: "Plüton", yonelme: "Plüton'a" },
    { id: "voyager", ad: "Yıldızlararası uzay", yonelme: "Yıldızlararası uzaya" },
    { id: "ulker", ad: "Ülker", yonelme: "Ülker'e" },
    { id: "orion", ad: "Orion Bulutsusu", yonelme: "Orion Bulutsusu'na" },
    { id: "samanyolu", ad: "Samanyolu'nun merkezi", yonelme: "Samanyolu'nun merkezine" },
    { id: "andromeda", ad: "Andromeda Galaksisi", yonelme: "Andromeda Galaksisi'ne" }
  ];

  /* i. durağa (0'dan) gitmek için gereken yakıt */
  function maliyet(i) { return i <= 0 ? 4 : i === 1 ? 6 : 8; }

  var SERILER = [3, 7, 14, 30];
  var ROZETLER = [
    { id: "seri3", ad: "3 gün üst üste", ikon: "3" },
    { id: "seri7", ad: "7 gün üst üste", ikon: "7" },
    { id: "seri14", ad: "14 gün üst üste", ikon: "14" },
    { id: "seri30", ad: "30 gün üst üste", ikon: "30" },
    { id: "dolu4", ad: "Bir günde 4 yakıt", ikon: "4" },
    { id: "kasif", ad: "Her uygulamadan yakıt", ikon: "★" }
  ];

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function gunEkle(gun, n) {
    var p = gun.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }

  /* Bu oturum o günün işini bitirmiş sayılır mı */
  function sayilir(anahtar, s) {
    if (!s || typeof s.date !== "string" || !GUN_RE.test(s.date)) return false;
    if (anahtar === "gulce.dersler") return !!s.tamam;
    if (anahtar === "gulce.konusma") return (Number(s.secs) || 0) >= 60;
    if (anahtar === "gulce.hikaye") return s.tur === "bitti" || (Number(s.secs) || 0) >= 60;
    if (anahtar === "gulce.piyano") return (Number(s.dk) || 0) >= 2 || !!s.tamam;   // piyano/logic.js yakitSayilir ile aynı
    return true;
  }

  /* Modül kayıtlarından gün gün yakıt: { gun: [progressKey, ...] } (sıralı, tekrarsız) */
  function gunlukYakit(anahtarlar, kayitlar) {
    var out = {};
    dizi(anahtarlar).forEach(function (k) {
      if (typeof k !== "string" || k === ANAHTAR) return;
      dizi(obj(obj(kayitlar)[k]).sessions).forEach(function (s) {
        if (!sayilir(k, s)) return;
        var g = out[s.date] || (out[s.date] = []);
        if (g.indexOf(k) < 0) g.push(k);
      });
    });
    Object.keys(out).forEach(function (g) { out[g].sort(); });
    return out;
  }

  /* İki gün tablosunun birleşimi (hiçbir şey kaybolmaz) */
  function birlestir(a, b) {
    var out = {};
    [obj(a), obj(b)].forEach(function (t) {
      Object.keys(t).forEach(function (g) {
        if (!GUN_RE.test(g)) return;
        dizi(t[g]).forEach(function (k) {
          if (typeof k !== "string") return;
          var l = out[g] || (out[g] = []);
          if (l.indexOf(k) < 0) l.push(k);
        });
      });
    });
    Object.keys(out).forEach(function (g) { out[g].sort(); });
    return out;
  }

  function toplamYakit(gunler) {
    return Object.keys(obj(gunler)).reduce(function (a, g) { return a + dizi(gunler[g]).length; }, 0);
  }

  /* Yakıtlı günlerden en uzun ve şimdiki seri (bugün yakıt yoksa dünden geriye bakar) */
  function seriler(gunler, bugun) {
    var gl = Object.keys(obj(gunler)).filter(function (g) { return dizi(gunler[g]).length; }).sort();
    var var_ = {}, enUzun = 0, n = 0, onceki = null;
    gl.forEach(function (g) {
      var_[g] = true;
      n = onceki && gunEkle(onceki, 1) === g ? n + 1 : 1;
      if (n > enUzun) enUzun = n;
      onceki = g;
    });
    var simdi = 0;
    if (bugun && GUN_RE.test(bugun)) {
      var d = var_[bugun] ? bugun : gunEkle(bugun, -1);
      while (var_[d]) { simdi++; d = gunEkle(d, -1); }
    }
    return { simdi: simdi, enUzun: enUzun };
  }

  /* Toplam yakıttan gemi nerede: ulasilan = ulaşılan durak sayısı (0: henüz Dünya'da) */
  function konum(toplam) {
    var kalanYakit = Math.max(0, Math.floor(Number(toplam) || 0)), i = 0;
    while (i < DURAKLAR.length && kalanYakit >= maliyet(i)) { kalanYakit -= maliyet(i); i++; }
    var bitti = i >= DURAKLAR.length;
    return {
      ulasilan: i,
      bitti: bitti,
      sonraki: bitti ? null : DURAKLAR[i],
      bacak: bitti ? 0 : maliyet(i),       // şimdiki yolun toplam yakıtı
      dolu: bitti ? 0 : kalanYakit,        // bu yolda biriken
      kalan: bitti ? 0 : maliyet(i) - kalanYakit
    };
  }

  /* Bütün durum: kayıt (gulce.yolculuk) + modül kayıtları → yeni kayıt ve gösterilecekler */
  function hesapla(kayit, anahtarlar, kayitlar, bugun) {
    var eski = obj(kayit);
    var gunler = birlestir(eski.gunler, gunlukYakit(anahtarlar, kayitlar));
    var toplam = toplamYakit(gunler);
    var k = konum(toplam), sr = seriler(gunler, bugun);
    var er = {}, ham = obj(eski.rozetler);
    Object.keys(ham).forEach(function (r) { if (typeof ham[r] === "string") er[r] = ham[r]; });
    var rozetler = JSON.parse(JSON.stringify(er));
    var tarih = bugun && GUN_RE.test(bugun) ? bugun : "";
    var ver = function (id) { if (!rozetler[id]) rozetler[id] = tarih; };
    for (var i = 0; i < k.ulasilan; i++) ver("durak-" + DURAKLAR[i].id);
    SERILER.forEach(function (n) { if (sr.enUzun >= n) ver("seri" + n); });
    if (Object.keys(gunler).some(function (g) { return gunler[g].length >= 4; })) ver("dolu4");
    var hepsi = dizi(anahtarlar).filter(function (a) { return typeof a === "string" && a !== ANAHTAR; });
    if (hepsi.length && hepsi.every(function (a) { return Object.keys(gunler).some(function (g) { return gunler[g].indexOf(a) >= 0; }); })) ver("kasif");
    var gorulen = dizi(eski.gorulen).filter(function (id) { return typeof id === "string"; });
    var yeni = { v: 1, gunler: gunler, rozetler: rozetler, gorulen: gorulen };
    var yeniRozetler = Object.keys(rozetler).filter(function (r) { return !er[r]; });
    return {
      kayit: yeni,
      /* yalnız gerçekten değiştiyse yazılır (boş kayıt buluta gönderilmez) */
      degisti: JSON.stringify(yeni) !== JSON.stringify({ v: 1, gunler: birlestir(eski.gunler, {}), rozetler: er, gorulen: gorulen }),
      toplam: toplam,
      konum: k,
      seri: sr,
      bugunYakit: tarih && gunler[tarih] ? gunler[tarih].length : 0,
      yeniRozetler: yeniRozetler,
      /* ulaşılmış ama kartı henüz açılmamış duraklar (kutlama için) */
      gorulmemis: DURAKLAR.slice(0, k.ulasilan).map(function (d) { return d.id; }).filter(function (id) { return gorulen.indexOf(id) < 0; })
    };
  }

  /* Kart açılınca durak "görüldü" olur */
  function gordu(kayit, id) {
    var k = obj(kayit), g = dizi(k.gorulen).slice();
    if (g.indexOf(id) < 0) g.push(id);
    return { v: 1, gunler: obj(k.gunler), rozetler: obj(k.rozetler), gorulen: g };
  }

  /* Ana sayfa şeridinin cümlesi */
  function serit(k) {
    if (k.bitti) return "Bütün rota tamam!";
    return k.sonraki.yonelme + " " + k.kalan + " yakıt kaldı";
  }

  function durakIndex(id) {
    for (var i = 0; i < DURAKLAR.length; i++) if (DURAKLAR[i].id === id) return i;
    return -1;
  }

  return {
    ANAHTAR: ANAHTAR, DURAKLAR: DURAKLAR, ROZETLER: ROZETLER, maliyet: maliyet, sayilir: sayilir,
    gunlukYakit: gunlukYakit, birlestir: birlestir, toplamYakit: toplamYakit, seriler: seriler,
    konum: konum, hesapla: hesapla, gordu: gordu, serit: serit, durakIndex: durakIndex
  };
});
