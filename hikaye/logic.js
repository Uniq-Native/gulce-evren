/* Hikâye atölyesi: saf mantık (ağ ve DOM yok). Atölye sayfası, veli ekranı ve testler (scripts/test-hikaye.mjs) kullanır.
   Kayıt Gulce.store "gulce.hikaye" (bulut eşitlemesi kapsar; yalnız metin, banka resim kimliği ve küçük kapak):
     { kitaplar: [{ id, baslik, dil: "tr"|"en", olustu, guncel (ms), bitti, bitisTarih ("YYYY-MM-DD"),
                    sayfalar: [{ metin, kim: "nova"|"ben", resim: null | {tur: "banka", id: "0006-03"} | {tur: "cizim", anahtar, ai?, eski?} }],
                    kapak: null | "data:image/jpeg;base64,..." (yalnız kapak çizimi, en çok KAPAK_UST karakter),
                    kunye: null | {v, i} (karakterlerin sabit görünümü; Worker imzalı) }],   en yeni başta
       sessions: [{ date, time, kitap, baslik, sayfa, secs, nova, tur: "bitti"|"nova" }],                     son OTURUM_UST
       acik: kitap kimliği (yarım kalan, açık kitap) | null,
       silinen: [{ id, zaman (ms) }] }   silinen kitapların işareti (tombstone), son SILINEN_UST: başka cihazdaki eski kopya
                                         eşitlemede kitabı geri getirmesin (birleştirme shared/bulut.js hikayeBirlestir)
   Yapay zekâ resmi (Nova çizer, konusma-worker POST /resim) çizim gibi saklanır: {tur: "cizim", anahtar, ai: true}; sayfanın
   yazısı sonradan değişirse eski: true olur ("yeniden çiz" önerisi; kendiliğinden yeniden çizilmez).
   Çizimler ve AI resimleri bulutta ayrı belgelerde de durur (hub/gulce/hikayeResim/<kitap>_<sayfa>-<zaman>, bulut.js
   hikayeResim): veli ekranı biten kitapları resimleriyle okur, başka cihaz eksik resmi oradan indirir.
   Çizimlerin kendisi cihazda kalır (IndexedDB, hikaye/depo.js; anahtar "<kitap>/<sayfa>-<zaman>"); buluta gitmez.
   Kapak çiziminin küçük kopyası (en çok 192x144 JPEG, KAPAK_UST) rafta ve veli ekranında görünsün diye kayıtta durur.
   Kayıt bulut belgesinin sınırını aşmasın: bulutSigdir en eski kitapların kapak kopyasını, sonra eski oturumları atar.
   Araçlar (Gemini Live function calling, NON_BLOCKING, yanıt SILENT): sayfa_yaz({no, metin}), baslik_yaz({baslik}), hikaye_bitti().
   aracIsle çift tetiklemeyi ve sınır dışını süzer (aynı metin aynı sayfaya, 6'dan fazla sayfa, boş metin, ikinci hikaye_bitti).
   Tarayıcıda window.GulceHikaye, Node'da module.exports. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceHikaye = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var KEY = "gulce.hikaye";
  /* Kurucu (15 Ara): sayfa sınırı olmasın, hikâye istediği kadar uzasın. 50 yalnız teknik emniyet (bulut kaydı ~400 KB). */
  var SAYFA_EN_AZ = 4, SAYFA_EN_COK = 50, METIN_UST = 240, BASLIK_UST = 60;
  var KITAP_UST = 40, OTURUM_UST = 200, KAPAK_UST = 14000, BULUT_UST = 400000, SILINEN_UST = 200;
  var SAYFA_YAZ = "sayfa_yaz", BASLIK_YAZ = "baslik_yaz", BITTI = "hikaye_bitti";
  var DILLER = ["tr", "en"];
  var BANKA_ID = /^\d{4}-\d{2}$/;

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function sayi(v) { var n = Number(v); return isFinite(n) && n > 0 ? Math.round(n) : 0; }

  /* Metin temizliği: kontrol karakterleri, fazla boşluk; e-posta, bağlantı ve uzun rakam dizileri (telefon gibi) hikâyeye
     yazılmaz (talimat da yasaklar, bu son süzgeç). max: karakter üst sınırı, kelime sınırında kesilir. */
  function metinTemizle(t, max) {
    max = max || METIN_UST;
    t = String(t == null ? "" : t)
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\S+@\S+\.\S+/g, "…")
      .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "…")
      .replace(/(?:\+?\d[\d\s().-]{5,}\d)/g, function (m) { return m.replace(/\D/g, "").length >= 6 ? "…" : m; })
      .replace(/\s+/g, " ").trim();
    if (t.length > max) {
      var kes = t.slice(0, max), bosluk = kes.lastIndexOf(" ");
      t = (bosluk > max * 0.6 ? kes.slice(0, bosluk) : kes).replace(/[\s,;:]+$/, "") + "…";
    }
    return t;
  }

  /* Soyadı süzgeci: art arda büyük harfle başlayan kelimelerin (Ayşe Yılmaz) sonuncusu (soyadı) düşer; unvan ve masal
     sözcükleri (Mavi Kedi, Ayşe Teyze, Captain Nova) soyadı sayılmaz. konusma-worker/src/mantik.js adSoyadSil ile aynı kural. */
  var UNVAN = ["nova", "kaptan", "captain", "prenses", "prens", "kral", "kraliçe", "hanım", "bey", "teyze", "amca", "dede", "nine",
    "abla", "abi", "ağabey", "kedi", "köpek", "ayı", "tavşan", "tilki", "kuş", "balık", "robot", "ejderha", "peri", "cadı", "dev", "cüce",
    "yıldız", "ay", "güneş", "bulut", "princess", "prince", "king", "queen", "cat", "dog", "bear", "rabbit", "fox", "bird", "fish", "dragon", "fairy"];
  var AD_SOYAD = /([A-ZÇĞİÖŞÜÂÎÛ][a-zçğıöşüâîû]+)((?:\s+[A-ZÇĞİÖŞÜÂÎÛ][a-zçğıöşüâîû]+)+)/g;
  function soyadSil(t) {
    return String(t == null ? "" : t).replace(AD_SOYAD, function (m, ilk, kalan) {
      if (/^captain$/i.test(ilk)) return m;
      /* soyadı dizinin son kelimesidir ("Komşusu Zeynep Demir" → "Komşusu Zeynep"); unvan/masal sözcüğüyse dokunulmaz */
      var w = [ilk].concat(kalan.trim().split(/\s+/)), son = w[w.length - 1];
      return UNVAN.indexOf(son.toLocaleLowerCase("tr-TR")) >= 0 ? m : w.slice(0, -1).join(" ");
    });
  }

  function resimOku(r) {
    r = obj(r);
    if (r.tur === "banka" && BANKA_ID.test(String(r.id || ""))) return { tur: "banka", id: String(r.id) };
    if (r.tur === "cizim" && typeof r.anahtar === "string" && r.anahtar) {
      var c = { tur: "cizim", anahtar: r.anahtar };
      if (r.ai === true) { c.ai = true; if (r.eski === true) c.eski = true;
        var ist = dizi(r.istekler).map(function (x) { return typeof x === "string" ? duzeltIstek(x) : ""; }).filter(Boolean).slice(-ISTEK_EN_COK);
        if (ist.length) c.istekler = ist;
        /* esit: karakterin görünümü "ref" resminde değişti, bu sayfa da uydurulacak (sırada) */
        var es = obj(r.esit), ek = dizi(es.kimler).filter(function (x) { return typeof x === "string" && x; }).slice(0, 6);
        if (ek.length) c.esit = { kimler: ek, ref: String(es.ref || "") }; }
      return c;
    }
    return null;
  }
  /* Kitabın karakter/mekân künyesi: Worker yazar ve imzalar ({v, i}); burada yalnız saklanır ve her resim isteğiyle geri gider,
     karakterler sayfadan sayfaya aynı görünsün. */
  function kunyeOku(x) {
    x = obj(x);
    return typeof x.v === "string" && x.v && x.v.length <= 6000 && /^[0-9a-f]{64}$/.test(String(x.i || "")) ? { v: x.v, i: x.i } : null;
  }
  function kunyeKoy(kitap, x) { var y = kunyeOku(x); if (y) kitap.kunye = y; return !!y; }
  function kitapOku(k) {
    k = obj(k);
    if (!k.id) return null;
    var kapak = typeof k.kapak === "string" && /^data:image\/(jpeg|webp|png);base64,/.test(k.kapak) && k.kapak.length <= KAPAK_UST ? k.kapak : null;
    return {
      id: String(k.id), baslik: metinTemizle(k.baslik || "", BASLIK_UST), dil: DILLER.indexOf(k.dil) >= 0 ? k.dil : "tr",
      olustu: sayi(k.olustu), guncel: sayi(k.guncel) || sayi(k.olustu), bitti: !!k.bitti, bitisTarih: k.bitisTarih || "",
      sayfalar: dizi(k.sayfalar).slice(0, SAYFA_EN_COK).map(function (s) {
        s = obj(s);
        return { metin: metinTemizle(s.metin || ""), kim: s.kim === "nova" ? "nova" : "ben", resim: resimOku(s.resim) };
      }),
      kapak: kapak, kunye: kunyeOku(k.kunye)
    };
  }
  function silinenOku(v) {
    var gor = {};
    return dizi(v).filter(function (x) { return x && x.id && !gor[x.id] && (gor[x.id] = 1); })
      .map(function (x) { return { id: String(x.id), zaman: sayi(x.zaman) }; }).slice(-SILINEN_UST);
  }
  function oku(v) {
    v = obj(v);
    var silinen = silinenOku(v.silinen), sil = {};
    silinen.forEach(function (x) { sil[x.id] = 1; });
    var kitaplar = dizi(v.kitaplar).map(kitapOku).filter(function (k) { return k && !sil[k.id]; });
    var acik = kitaplar.some(function (k) { return k.id === v.acik && !k.bitti; }) ? v.acik : null;
    return { kitaplar: kitaplar, sessions: dizi(v.sessions).filter(function (s) { return s && s.date; }).slice(-OTURUM_UST), acik: acik, silinen: silinen };
  }

  function bul(kayit, id) { return kayit.kitaplar.filter(function (k) { return k.id === id; })[0] || null; }

  /* Yeni boş kitap (en başa). o: {dil, simdi (ms)} */
  function yeniKitap(kayit, o) {
    o = o || {};
    var simdi = o.simdi || Date.now();
    var id = "k" + simdi.toString(36);
    while (bul(kayit, id)) id += "x";
    var k = { id: id, baslik: "", dil: DILLER.indexOf(o.dil) >= 0 ? o.dil : "tr", olustu: simdi, guncel: simdi, bitti: false, bitisTarih: "",
      sayfalar: [], kapak: null, kunye: null };
    kayit.kitaplar.unshift(k);
    kayit.acik = id;
    /* çok kitap birikirse en eski BİTMEMİŞ boş taslaklar atılır; biten kitap atılmaz */
    while (kayit.kitaplar.length > KITAP_UST) {
      var bos = -1;
      for (var i = kayit.kitaplar.length - 1; i > 0; i--) if (!kayit.kitaplar[i].bitti) { bos = i; break; }
      if (bos < 0) break;
      kayit.kitaplar.splice(bos, 1);
    }
    return k;
  }

  /* Sayfaya metin yazar. no: 1'den; boşluk bırakılmaz (no en çok sayfa sayısı + 1). Dönüş {ok, no, yeni, hata} */
  function sayfaYaz(kitap, no, metin, kim, simdi) {
    var t = metinTemizle(soyadSil(metin));
    if (!t) return { ok: false, hata: "bos" };
    no = Math.floor(Number(no));
    if (!isFinite(no) || no < 1) no = kitap.sayfalar.length + 1;
    if (no > kitap.sayfalar.length + 1) no = kitap.sayfalar.length + 1;
    if (no > SAYFA_EN_COK) return { ok: false, hata: "dolu" };
    var yeni = no > kitap.sayfalar.length;
    if (yeni) kitap.sayfalar.push({ metin: t, kim: kim === "nova" ? "nova" : "ben", resim: null });
    else {
      if (kitap.sayfalar[no - 1].metin === t) return { ok: false, no: no, hata: "ayni" };
      kitap.sayfalar[no - 1].metin = t; kitap.sayfalar[no - 1].kim = kim === "nova" ? "nova" : "ben";
      var rs = kitap.sayfalar[no - 1].resim;
      if (rs && rs.ai) rs.eski = true; /* yazı değişti: AI resmi "yeniden çiz" önerisiyle işaretlenir */
    }
    kitap.guncel = simdi || Date.now();
    return { ok: true, no: no, yeni: yeni };
  }
  function sayfaSil(kitap, no) {
    if (no < 1 || no > kitap.sayfalar.length) return false;
    kitap.sayfalar.splice(no - 1, 1);
    kitap.guncel = Date.now();
    return true;
  }
  /* Sayfanın yerini değiştirir (yon -1 yukarı/öne, +1 aşağı/arkaya). Dönüş: yeni sayfa numarası ya da 0 */
  function sayfaTasi(kitap, no, yon) {
    var hedef = no + (yon < 0 ? -1 : 1);
    if (no < 1 || no > kitap.sayfalar.length || hedef < 1 || hedef > kitap.sayfalar.length) return 0;
    var s = kitap.sayfalar.splice(no - 1, 1)[0];
    kitap.sayfalar.splice(hedef - 1, 0, s);
    kitap.guncel = Date.now();
    return hedef;
  }
  function resimKoy(kitap, no, resim) {
    var s = kitap.sayfalar[no - 1]; if (!s) return false;
    s.resim = resimOku(resim);
    kitap.guncel = Date.now();
    return true;
  }
  function baslikYaz(kitap, b) {
    var t = metinTemizle(b, BASLIK_UST).replace(/^["“'«]+|["”'»]+$/g, "");
    if (!t) return false;
    kitap.baslik = t; kitap.guncel = Date.now();
    return true;
  }
  /* Kapak çiziminin küçük kopyası (dataURL). Sınırı aşan kopya alınmaz (null). */
  function kapakAyarla(kitap, veri) {
    kitap.kapak = typeof veri === "string" && /^data:image\/(jpeg|webp|png);base64,/.test(veri) && veri.length <= KAPAK_UST ? veri : null;
    return !!kitap.kapak;
  }

  /* Uzun sayfa metnini (3'ten çok cümle) sayfalara böler: her parça en çok 2 cümle. Nova bazen bütün hikâyeyi tek sayfaya
     yazmak istiyor (12 Ara 2026 gerçek denemesi); parçalar sıradaki sayfalara yazılır. Dönüş: [metin] */
  var SAYFA_CUMLE = 3;
  function cumleler(t) { return (String(t || "").match(/[^.!?…]+[.!?…]+["'”»)]*|[^.!?…]+$/g) || []).map(function (x) { return x.trim(); }).filter(Boolean); }
  function sayfalaraBol(t) {
    var c = cumleler(metinTemizle(t, 2000));
    if (c.length <= SAYFA_CUMLE) return [c.join(" ")].filter(Boolean);
    var out = [];
    for (var i = 0; i < c.length; i += 2) out.push(c.slice(i, i + 2).join(" "));
    return out;
  }

  /* Araç durumu (oturum başına) */
  function yeniDurum() { return { bitti: false }; }
  /* Gemini Live araç çağrısı → {etki, yanit}. etki: {tur: "sayfa", no, yeni} | {tur: "baslik"} | {tur: "bitti"} | null.
     Yanıt her zaman SILENT gider (model yanıta konuşmaz); hata yanıtı modelin bir sonraki çağrısını düzeltmesine yarar. */
  function aracIsle(durum, kitap, a) {
    a = a || {};
    var args = obj(a.args), etki = null, yanit = { result: "ok" };
    if (!kitap || kitap.bitti) yanit = { result: "ignored: the book is closed" };
    else if (a.ad === SAYFA_YAZ) {
      var parca = sayfalaraBol(args.metin != null ? args.metin : args.text);
      var r = sayfaYaz(kitap, args.no, parca[0] || "", "nova"), ilk = r.no, son = r.no, bolundu = false;
      /* bölünen metnin kalanı sıradaki sayfalara (var olanın üstüne yazar, en çok SAYFA_EN_COK) */
      for (var i = 1; r.ok && i < parca.length; i++) {
        var r2 = sayfaYaz(kitap, son + 1, parca[i], "nova");
        if (!r2.ok) break;
        son = r2.no; bolundu = true;
      }
      if (r.ok) {
        etki = { tur: "sayfa", no: ilk, yeni: r.yeni, son: son };
        yanit = { result: bolundu ? "ok: the text was too long for one page, the app split it into pages " + ilk + "-" + son + ". Write one short page at a time." : "ok",
          page: ilk, pages: kitap.sayfalar.length };
      }
      else if (r.hata === "dolu") yanit = { result: "error: the book already has " + SAYFA_EN_COK + " pages; change an existing page instead", pages: kitap.sayfalar.length };
      else if (r.hata === "ayni") yanit = { result: "ok (unchanged)", page: r.no, pages: kitap.sayfalar.length };
      else yanit = { result: "error: empty text" };
    } else if (a.ad === BASLIK_YAZ) {
      if (baslikYaz(kitap, args.baslik != null ? args.baslik : args.title)) { etki = { tur: "baslik" }; yanit = { result: "ok", title: kitap.baslik }; }
      else yanit = { result: "error: empty title" };
    } else if (a.ad === BITTI) {
      if (!durum.bitti) { durum.bitti = true; etki = { tur: "bitti" }; }
    } else yanit = { result: "error: unknown function" };
    yanit.scheduling = "SILENT";
    return { etki: etki, yanit: yanit };
  }

  /* Kitap bitebilir mi: en az SAYFA_EN_AZ yazılı sayfa ve başlık. eksikResim: resmi olmayan sayfa numaraları (uyarı içindir) */
  function hazirMi(kitap) {
    var yazili = kitap.sayfalar.filter(function (s) { return s.metin; }).length;
    var eksik = [];
    if (yazili < SAYFA_EN_AZ) eksik.push("sayfa");
    if (!kitap.baslik) eksik.push("baslik");
    var eksikResim = [];
    kitap.sayfalar.forEach(function (s, i) { if (!s.resim) eksikResim.push(i + 1); });
    return { tamam: !eksik.length, eksik: eksik, yazili: yazili, eksikResim: eksikResim };
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function gun(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function saat(d) { return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }

  /* Kitabı bitirir (rafa girer). meta: {simdi (Date)} */
  function kitapBitir(kayit, kitap, meta) {
    var h = hazirMi(kitap);
    if (!h.tamam) return false;
    var d = (meta && meta.simdi) || new Date();
    if (!kitap.bitti) {
      kitap.bitti = true; kitap.bitisTarih = gun(d); kitap.guncel = d.getTime();
      kayit.sessions.push({ date: gun(d), time: saat(d), kitap: kitap.id, baslik: kitap.baslik, sayfa: kitap.sayfalar.length, tur: "bitti" });
      if (kayit.sessions.length > OTURUM_UST) kayit.sessions = kayit.sessions.slice(-OTURUM_UST);
    }
    if (kayit.acik === kitap.id) kayit.acik = null;
    return true;
  }
  /* Nova ile çalışılan süre (pano gün kaydı ve veli özeti için) */
  function novaOturumu(kayit, kitap, meta) {
    if (!meta || !meta.date || !(meta.secs >= 5)) return null;
    var o = { date: meta.date, time: meta.time || "", kitap: kitap ? kitap.id : "", baslik: kitap ? kitap.baslik : "", sayfa: kitap ? kitap.sayfalar.length : 0,
      secs: meta.secs, nova: true, tur: "nova" };
    kayit.sessions.push(o);
    if (kayit.sessions.length > OTURUM_UST) kayit.sessions = kayit.sessions.slice(-OTURUM_UST);
    return o;
  }
  /* Kitabı siler ve silinme işareti bırakır (başka cihazdaki kopya eşitlemede geri gelmesin) */
  function kitapSil(kayit, id, simdi) {
    var n = kayit.kitaplar.length;
    kayit.kitaplar = kayit.kitaplar.filter(function (k) { return k.id !== id; });
    if (kayit.acik === id) kayit.acik = null;
    if (kayit.kitaplar.length < n && id) {
      kayit.silinen = dizi(kayit.silinen).filter(function (x) { return x && x.id !== id; });
      kayit.silinen.push({ id: id, zaman: simdi || Date.now() });
      if (kayit.silinen.length > SILINEN_UST) kayit.silinen = kayit.silinen.slice(-SILINEN_UST);
    }
    return kayit.kitaplar.length < n;
  }

  /* Çizim anahtarı her çizimde yenidir (sayfa silinip kayınca eski çizimin üstüne yazılmasın) */
  function cizimAnahtari(kitapId, no, simdi) { return kitapId + "/" + no + "-" + (simdi || Date.now()).toString(36); }
  /* Kitaptaki çizim anahtarları (silinince cihazdan da silinsin) */
  function cizimler(kitap) {
    return dizi(kitap && kitap.sayfalar).map(function (s) { return s.resim && s.resim.tur === "cizim" ? s.resim.anahtar : null; }).filter(Boolean);
  }

  /* Bulut belgesi sınırı: kayıt JSON'u BULUT_UST karakteri aşarsa önce en eski kitapların kapak kopyası, sonra en eski
     oturumlar atılır. Kitap ve metin asla atılmaz. Dönüş: atılan kapak sayısı. */
  function bulutSigdir(kayit, ust) {
    ust = ust || BULUT_UST;
    var atilan = 0;
    for (var i = kayit.kitaplar.length - 1; i >= 0 && JSON.stringify(kayit).length > ust; i--) {
      if (kayit.kitaplar[i].kapak) { kayit.kitaplar[i].kapak = null; atilan++; }
    }
    while (JSON.stringify(kayit).length > ust && kayit.sessions.length) kayit.sessions.splice(0, Math.max(1, Math.ceil(kayit.sessions.length / 4)));
    return atilan;
  }

  /* Raf sırası: biten kitaplar, en yeni biten önce */
  function raf(kayit) {
    return kayit.kitaplar.filter(function (k) { return k.bitti; }).slice().sort(function (a, b) { return b.guncel - a.guncel; });
  }
  function taslaklar(kayit) {
    return kayit.kitaplar.filter(function (k) { return !k.bitti; }).slice().sort(function (a, b) { return b.guncel - a.guncel; });
  }
  /* Kapak resmi: kapak çizimi kopyası > ilk sayfanın banka resmi > ilk banka resmi olan sayfa. {tur: "veri"|"banka", deger} | null */
  function kapakResmi(kitap) {
    if (!kitap) return null;
    var ilk = kitap.sayfalar[0];
    if (ilk && ilk.resim && ilk.resim.tur === "cizim" && kitap.kapak) return { tur: "veri", deger: kitap.kapak };
    for (var i = 0; i < kitap.sayfalar.length; i++) {
      var r = kitap.sayfalar[i].resim;
      if (r && r.tur === "banka") return { tur: "banka", deger: r.id };
    }
    return kitap.kapak ? { tur: "veri", deger: kitap.kapak } : null;
  }
  /* Veli ekranındaki "Gülce'nin kitapları": yalnız biten (yayınlanan) kitaplar, silinme işaretliler hariç; taslak görünmez */
  function veliKitaplari(kayitHam) { return raf(oku(kayitHam)); }
  /* Veli ekranı özeti */
  function ozet(kayitHam, bugun) {
    var k = oku(kayitHam), r = raf(k);
    var son = r[0] || null;
    var novaSn = 0, novaGun = 0, gunler = {};
    k.sessions.forEach(function (s) { if (s.nova) { novaSn += Number(s.secs) || 0; gunler[s.date] = 1; } });
    novaGun = Object.keys(gunler).length;
    return {
      biten: r.length, taslak: taslaklar(k).filter(function (x) { return x.sayfalar.length; }).length,
      sayfa: r.reduce(function (t, x) { return t + x.sayfalar.length; }, 0),
      bugun: r.filter(function (x) { return x.bitisTarih === bugun; }).length,
      novaDk: Math.round(novaSn / 60), novaGun: novaGun,
      son: son ? { baslik: son.baslik, tarih: son.bitisTarih, sayfa: son.sayfalar.length, kapak: kapakResmi(son), ilk: (son.sayfalar[0] || {}).metin || "" } : null,
      kitaplar: r.slice(0, 12).map(function (x) { return { baslik: x.baslik, tarih: x.bitisTarih, sayfa: x.sayfalar.length }; })
    };
  }

  /* Resim bankası araması: q (Türkçe/İngilizce), etiket (kimlik ya da ""). Türkçe karakterler ve büyük/küçük harf eşlenir. */
  function sade(t) {
    return String(t || "").toLocaleLowerCase("tr-TR").replace(/[çğıöşüâî]/g, function (c) { return { "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i" }[c]; });
  }
  function resimAra(resimler, q, etiket) {
    var kel = sade(q).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 2; });
    return dizi(resimler).filter(function (r) {
      if (etiket && dizi(r.etiket).indexOf(etiket) < 0) return false;
      if (!kel.length) return true;
      var hay = " " + sade(dizi(r.ara).join(" ") + " " + (r.en || "")) + " ";
      return kel.every(function (w) { return hay.indexOf(" " + w) >= 0; });
    });
  }
  /* Kitapta kullanılan banka resimlerinin künyesi (tekrarsız), okuyucunun son sayfası için */
  function kunyeler(kitap, resimler) {
    var by = {}; dizi(resimler).forEach(function (r) { by[r.id] = r; });
    var out = [], gor = {};
    dizi(kitap && kitap.sayfalar).forEach(function (s) {
      var r = s.resim && s.resim.tur === "banka" && by[s.resim.id];
      if (!r || gor[r.id]) return; gor[r.id] = 1;
      out.push(r.kunye || {});
    });
    return out;
  }

  /* ---------------- yapay zekâ resimleri (Nova çizer) ---------------- */
  function aiMi(s) { return !!(s && s.resim && s.resim.tur === "cizim" && s.resim.ai); }
  /* Çizilecek sayfalar: resmi olmayan ve yazısı değişmiş (eski) AI resmi olan yazılı sayfalar, sırayla */
  function aiSirasi(kitap) {
    var out = [];
    dizi(kitap && kitap.sayfalar).forEach(function (s, i) { if (s.metin && (!s.resim || (aiMi(s) && s.resim.eski))) out.push(i + 1); });
    return out;
  }
  /* Tutarlılık için referans: kitabın ilk güncel AI resmi (kapak) ve sayfadan önceki en yakın AI resmi; en çok 2 anahtar */
  function aiReferans(kitap, no) {
    var ss = dizi(kitap && kitap.sayfalar), out = [];
    for (var i = 0; i < ss.length; i++) if (i + 1 !== no && aiMi(ss[i]) && !ss[i].resim.eski) { out.push(ss[i].resim.anahtar); break; }
    for (var j = Math.min(no, ss.length) - 2; j >= 0; j--) {
      if (aiMi(ss[j]) && !ss[j].resim.eski) { if (out.indexOf(ss[j].resim.anahtar) < 0) out.push(ss[j].resim.anahtar); break; }
    }
    return out.slice(0, 2);
  }
  /* Resim düzeltme (biten AI resmi "şurasını değiştir") için komşu referanslar: sayfanın hemen önündeki ve arkasındaki güncel
     AI resimleri (biri yoksa öbür yandan bir sonraki); en çok 2 anahtar, yakından uzağa. */
  function aiKomsular(kitap, no) {
    var ss = dizi(kitap && kitap.sayfalar), once = [], sonra = [], out = [];
    for (var i = no - 2; i >= 0; i--) if (aiMi(ss[i]) && !ss[i].resim.eski) once.push(ss[i].resim.anahtar);
    for (var j = no; j < ss.length; j++) if (aiMi(ss[j]) && !ss[j].resim.eski) sonra.push(ss[j].resim.anahtar);
    if (once.length) out.push(once.shift());
    if (sonra.length) out.push(sonra.shift());
    while (out.length < 2 && (once.length || sonra.length)) out.push(once.length ? once.shift() : sonra.shift());
    return out;
  }
  /* Düzeltilebilir resim: yalnız Nova'nın çizdiği (elle çizilen ve bankadan seçilen değil) */
  function duzeltilebilir(s) { return aiMi(s); }
  var DUZELT_UST = 200, ISTEK_EN_COK = 8;
  /* Bu resme şimdiye dek yapılan istekler (resim.istekler, en yeni 8): yeni istek bunların üstüne konur. Resim baştan çizilince sıfırlanır. */
  function istekEkle(resim, istek) { return dizi(resim && resim.istekler).concat([duzeltIstek(istek)]).filter(Boolean).slice(-ISTEK_EN_COK); }
  /* Worker'ın {kimler, sayfalar} yanıtı: karakterin göründüğü öbür güncel AI sayfaları işaretlenir. Dönüş: işaretlenen sayfa numaraları */
  function esitIsaretle(kitap, no, esitle, ref) {
    var e = obj(esitle), kimler = dizi(e.kimler).filter(function (x) { return typeof x === "string" && x; });
    if (!kimler.length) return [];
    return dizi(e.sayfalar).filter(function (n) {
      var s = n !== no && kitap.sayfalar[n - 1];
      if (!s || !aiMi(s) || s.resim.eski) return false;
      var on = s.resim.esit ? s.resim.esit.kimler : [];
      s.resim.esit = { kimler: on.concat(kimler.filter(function (k) { return on.indexOf(k) < 0; })).slice(0, 6), ref: ref };
      return true;
    });
  }
  function esitSirasi(kitap) {
    var out = [];
    dizi(kitap && kitap.sayfalar).forEach(function (s, i) { if (aiMi(s) && !s.resim.eski && s.resim.esit) out.push(i + 1); });
    return out;
  }
  function istekGeri(resim) { return dizi(resim && resim.istekler).slice(0, -1); }
  var DUZELT_CIP = ["Renkleri değiştir", "Arkaya bir şey ekle", "Gülümsesin", "Gece olsun", "Daha büyük çiz"];
  var DUZELT_BASKA = ["Gökyüzüne yıldızlar ekle", "Herkes gülümsesin", "Yere çiçekler ekle", "Arkaya gökkuşağı ekle", "Renkler daha parlak olsun"];
  /* Düzeltme isteği: metin süzgeci + soyadı süzgeci, en çok 200 karakter ("" = boş) */
  function duzeltIstek(t) { return metinTemizle(soyadSil(t), DUZELT_UST - 1); }
  /* POST /resim gövdesi: yalnız kitabın metni, sayfa numarası ve referans görseller (serbest prompt alanı yok).
     duzelt {istek, resim, onceki}: biten resmi değiştirme; istek Worker'da önce metin modelinden geçer, resim modeline ham gitmez. */
  function aiGovde(kitap, no, referanslar, duzelt) {
    var g = { kitap: { baslik: kitap.baslik || "", dil: kitap.dil, sayfalar: kitap.sayfalar.map(function (s) { return s.metin; }) }, no: no,
      referans: dizi(referanslar).filter(function (r) { return typeof r === "string" && /^data:image\//.test(r); }).slice(0, 2) };
    if (kitap.kunye) g.kunye = kitap.kunye;
    if (duzelt) g.duzelt = { istek: duzeltIstek(duzelt.istek), resim: typeof duzelt.resim === "string" && /^data:image\//.test(duzelt.resim) ? duzelt.resim : "",
      onceki: dizi(duzelt.onceki).map(duzeltIstek).filter(Boolean).slice(-ISTEK_EN_COK) };
    if (duzelt && duzelt.esitle) g.duzelt = { esitle: duzelt.esitle, resim: g.duzelt.resim };
    return g;
  }
  var UYGUN_DEGIL = "Bu isteği çizemem, başka bir şey deneyelim mi?";
  /* Worker yanıtından çocuğa nazik mesaj ("" = başarılı). durum: HTTP kodu (0: ağ yok). duzelt: resim değiştirme isteği */
  function aiHata(durum, j, duzelt) {
    j = obj(j);
    if (durum === 200 && typeof j.resim === "string" && /^data:image\//.test(j.resim)) return "";
    if (j.hata === "istek-uygun-degil" || (duzelt && durum === 422)) return UYGUN_DEGIL;
    if (!durum) return "İnternet yok gibi. Bağlanınca yeniden dene; istersen kendin çiz ya da seç.";
    if (durum === 401) return "Nova'nın çizmesi için ana sayfada şifreyle giriş yapılmalı.";
    if (durum === 429 || j.hata === "resim-sinir") return "Bugünlük resim hakkın doldu. Yarın Nova yine çizer! İstersen kendin çiz ya da bir resim seç.";
    if (durum === 422 || j.hata === "engel") return "Nova bu sayfayı çizemedi. Yazıyı biraz değiştirip yeniden dene ya da kendin çiz.";
    if (durum === 404) return "Nova'nın resim çizmesi henüz hazır değil. Şimdilik kendin çiz ya da seç.";
    return "Nova şu an çizemiyor. Biraz sonra yeniden dene ya da kendin çiz.";
  }
  function aiVar(kitap) { return dizi(kitap && kitap.sayfalar).some(aiMi); }
  /* Kitabın künye notu: AI resmi varsa */
  var AI_NOT = "Bu kitaptaki bazı resimler yapay zekâ (Google Gemini) ile üretildi.";
  var AI_NOT_HEPSI = "Bu kitabın resimleri yapay zekâ (Google Gemini) ile üretildi.";
  function aiNotu(kitap) {
    var ss = dizi(kitap && kitap.sayfalar);
    if (!ss.some(aiMi)) return "";
    return ss.every(aiMi) ? AI_NOT_HEPSI : AI_NOT;
  }

  return {
    KEY: KEY, SILINEN_UST: SILINEN_UST, soyadSil: soyadSil, sayfaTasi: sayfaTasi, aiMi: aiMi, aiSirasi: aiSirasi, aiReferans: aiReferans,
    aiGovde: aiGovde, aiHata: aiHata, aiKomsular: aiKomsular, duzeltilebilir: duzeltilebilir, duzeltIstek: duzeltIstek, kunyeKoy: kunyeKoy, esitIsaretle: esitIsaretle, esitSirasi: esitSirasi, istekEkle: istekEkle, istekGeri: istekGeri, DUZELT_UST: DUZELT_UST,
    DUZELT_CIP: DUZELT_CIP, DUZELT_BASKA: DUZELT_BASKA, UYGUN_DEGIL: UYGUN_DEGIL, aiVar: aiVar, aiNotu: aiNotu, veliKitaplari: veliKitaplari, SAYFA_EN_AZ: SAYFA_EN_AZ, SAYFA_EN_COK: SAYFA_EN_COK, METIN_UST: METIN_UST, BASLIK_UST: BASLIK_UST,
    KITAP_UST: KITAP_UST, OTURUM_UST: OTURUM_UST, KAPAK_UST: KAPAK_UST, BULUT_UST: BULUT_UST, ARACLAR: [SAYFA_YAZ, BASLIK_YAZ, BITTI],
    metinTemizle: metinTemizle, oku: oku, bul: bul, yeniKitap: yeniKitap, sayfaYaz: sayfaYaz, sayfaSil: sayfaSil, resimKoy: resimKoy,
    baslikYaz: baslikYaz, kapakAyarla: kapakAyarla, yeniDurum: yeniDurum, aracIsle: aracIsle, hazirMi: hazirMi, kitapBitir: kitapBitir,
    novaOturumu: novaOturumu, kitapSil: kitapSil, cizimAnahtari: cizimAnahtari, cizimler: cizimler, bulutSigdir: bulutSigdir,
    raf: raf, taslaklar: taslaklar, sayfalaraBol: sayfalaraBol, kapakResmi: kapakResmi, ozet: ozet, resimAra: resimAra, kunyeler: kunyeler, sade: sade
  };
});
