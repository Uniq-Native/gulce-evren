/* Duygu Pusulası: saf mantık (DOM yok, ağ yok). Tur kurma, nefes zamanlaması, kayıt, haftalık sayı.
   MAHREMİYET (bilerek iki ayrı kayıt):
   - "gulce.duygu" (Gulce.store, bulut eşitlemesi kapsar, veli ekranı okur): YALNIZ SAYILAR.
     { v:1, sessions: [{ date, time, tur, secs, dogru?, toplam? }] }. tur: durum | eslestir | termometre | nefes.
     Hangi duygunun seçildiği, termometrede kaç dendiği, hangi durumun açıldığı YAZILMAZ; oku() bilinmeyen her alanı atar.
   - Günlük "bugün nasıl hissediyorum" seçimi: GUNLUK_ANAHTAR + Gulce.NS, doğrudan localStorage (Gulce.store DEĞİL).
     Anahtar "gulce." ile başlamaz: shared/bulut.js yalnız /^gulce\.[A-Za-z0-9]+$/ anahtarlarını eşitler, bu kayıt cihazda kalır.
     { "YYYY-MM-DD": duyguId } en çok son 7 gün; daha eskisi okunurken atılır. Oturum sayılmaz, yakıt vermez, veli ekranı okumaz.
   - Uzay Yolculuğu yakıtı: biten her etkinlik bir oturumdur; nefes molası en az 30 sn sürdüyse oturum olur.
   Tarayıcıda window.GulceDuygu, Node'da module.exports (scripts/test-duygu.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceDuygu = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var KEY = "gulce.duygu";
  var GUNLUK_ANAHTAR = "duygupusulasi.gunluk";
  var GUNLUK_GUN = 7;
  var TURLER = ["durum", "eslestir", "termometre", "nefes"];
  var NEFES_EN_AZ = 30;          // sn; daha kısa nefes molası oturum sayılmaz
  var OTURUM_UST = 300;
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/, SAAT_RE = /^\d{2}:\d{2}$/, ID_RE = /^[a-z]{2,20}$/;

  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function tam(v, ust) { v = Number(v); return isFinite(v) && v > 0 ? Math.min(Math.floor(v), ust) : 0; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function gunEkle(gun, n) {
    var p = gun.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }
  function haftaBasi(gun) {
    var p = gun.split("-"), hg = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
    return gunEkle(gun, -((hg + 6) % 7));
  }
  function karistir(a, rnd) {
    a = a.slice(); rnd = rnd || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ================= kayıt (yalnız sayılar) ================= */
  function temizOturum(s) {
    s = obj(s);
    if (typeof s.date !== "string" || !GUN_RE.test(s.date) || TURLER.indexOf(s.tur) < 0) return null;
    var o = { date: s.date, time: typeof s.time === "string" && SAAT_RE.test(s.time) ? s.time : "", tur: s.tur, secs: tam(s.secs, 3600) };
    if (s.tur === "eslestir") { o.toplam = tam(s.toplam, 50); o.dogru = Math.min(tam(s.dogru, 50), o.toplam); }
    return o;
  }
  function oku(ham) {
    var out = { v: 1, sessions: [] };
    dizi(obj(ham).sessions).forEach(function (s) { var t = temizOturum(s); if (t) out.sessions.push(t); });
    out.sessions = out.sessions.slice(-OTURUM_UST);
    return out;
  }
  /* Biten etkinliği ekler. Dönüş { kayit, eklendi }. Nefes molası NEFES_EN_AZ sn'den kısaysa eklenmez. */
  function oturumEkle(ham, s) {
    var k = oku(ham), t = temizOturum(s);
    if (!t || (t.tur === "nefes" && t.secs < NEFES_EN_AZ)) return { kayit: k, eklendi: false };
    k.sessions.push(t);
    if (k.sessions.length > OTURUM_UST) k.sessions = k.sessions.slice(-OTURUM_UST);
    return { kayit: k, eklendi: true };
  }
  /* Veli kartı ve menü için: bugünün haftasında (pazartesi başlar) nefes molası ve diğer etkinlik sayısı */
  function haftalik(ham, bugun) {
    var bas = haftaBasi(bugun), son = gunEkle(bas, 6), out = { nefes: 0, nefesSn: 0, etkinlik: 0, bugun: 0, toplam: 0, bas: bas, son: son };
    oku(ham).sessions.forEach(function (s) {
      out.toplam++;
      if (s.date === bugun) out.bugun++;
      if (s.date < bas || s.date > son) return;
      if (s.tur === "nefes") { out.nefes++; out.nefesSn += s.secs; } else out.etkinlik++;
    });
    return out;
  }

  /* ================= günlük seçim (yalnız cihazda) ================= */
  function gunlukAnahtar(ns) { return GUNLUK_ANAHTAR + (ns || ""); }
  function gunlukOku(ham, bugun) {
    var h = obj(ham), alt = gunEkle(bugun, -(GUNLUK_GUN - 1)), out = {};
    Object.keys(h).forEach(function (g) {
      if (GUN_RE.test(g) && g >= alt && g <= bugun && typeof h[g] === "string" && ID_RE.test(h[g])) out[g] = h[g];
    });
    return out;
  }
  function gunlukYaz(ham, bugun, id) {
    var out = gunlukOku(ham, bugun);
    if (id && ID_RE.test(id)) out[bugun] = id; else delete out[bugun];
    return out;
  }

  /* ================= içerik ve turlar ================= */
  function duyguHaritasi(icerik) {
    var m = {}; dizi(obj(icerik).duygular).forEach(function (d) { m[d.id] = d; }); return m;
  }
  function resimli(icerik) { return dizi(obj(icerik).duygular).filter(function (d) { return !!d.gorsel; }); }
  function gorselYolu(d) { return d && d.gorsel ? "img/duygu/" + d.id + ".webp" : null; }

  /* Eşleştirme turu: n soru, her biri bir resimli duygu (tekrarsız) ve 3 şık. Yanlış şıklar doğru cevabın
     grubundan seçilmez (mutlu-heyecanlı gibi yakın duygular aynı soruda karşılaşmaz), şıklar da birbirinin grubundan olmaz.
     mod: "resim" (resme bak, kelimeyi seç) ve "kelime" (İngilizce kelimeyi dinle/oku, resmi seç) sırayla. */
  function eslestirmeTuru(icerik, n, rnd) {
    var havuz = resimli(icerik); n = Math.min(n || 6, havuz.length);
    return karistir(havuz, rnd).slice(0, n).map(function (d, i) {
      var gruplar = [d.grup], yanlis = [];
      karistir(havuz, rnd).forEach(function (x) {
        if (yanlis.length < 2 && gruplar.indexOf(x.grup) < 0) { yanlis.push(x.id); gruplar.push(x.grup); }
      });
      return { dogru: d.id, secenekler: karistir([d.id].concat(yanlis), rnd), mod: i % 2 ? "kelime" : "resim" };
    });
  }
  function durumTuru(icerik, n, rnd) { return karistir(dizi(obj(icerik).durumlar), rnd).slice(0, n || 3); }
  function termometreTuru(icerik, n, rnd) { return karistir(dizi(obj(icerik).termometre), rnd).slice(0, n || 3); }

  /* Termometre: seçilen güce göre kısa, yargısız not. Kaydedilmez. */
  var SEVIYE_AD = ["", "Biraz", "Az", "Orta", "Güçlü", "Çok güçlü"];
  /* zor: duygu zor bir duygu mu (üzgün, kızgın, korkmuş…). Güçlü zor duyguda nefes önerilir, güçlü hoş duyguda paylaşmak. */
  function termometreNotu(seviye, zor) {
    seviye = Math.max(1, Math.min(5, Math.round(Number(seviye) || 1)));
    if (seviye <= 2) return { seviye: seviye, ad: SEVIYE_AD[seviye], metin: "Küçük bir duygu. Onu fark etmen bile çok güzel.", nefes: false };
    if (seviye === 3) return { seviye: seviye, ad: SEVIYE_AD[seviye], metin: "Orta güçte bir duygu. Ona bir ad koymak anlamayı kolaylaştırır.", nefes: false };
    if (!zor) return { seviye: seviye, ad: SEVIYE_AD[seviye], metin: "Güçlü bir duygu! Güzel duyguları birine anlatmak onları büyütür.", nefes: false };
    return { seviye: seviye, ad: SEVIYE_AD[seviye], metin: "Güçlü bir duygu. Önce yavaş bir nefes, sonra konuşmak iyi gelebilir.", nefes: true };
  }

  /* ================= nefes ================= */
  function nefesDongu(desen) { return dizi(obj(desen).adimlar).reduce(function (a, s) { return a + (Number(s.sn) || 0); }, 0); }
  /* dk dakikaya en yakın tam döngü sayısı (en az 1) ve toplam süre (sn) */
  function nefesPlan(desen, dk) {
    var d = nefesDongu(desen), n = d ? Math.max(1, Math.round((Number(dk) || 1) * 60 / d)) : 0;
    return { dongu: n, sure: n * d, dongusn: d };
  }
  /* Geçen t saniyede hangi adımdayız: { bitti, dongu (0'dan), adim, kalan (adımın kalan sn'si, yukarı yuvarlı), boy } */
  function nefesAn(desen, dk, t) {
    var p = nefesPlan(desen, dk), adimlar = dizi(obj(desen).adimlar);
    if (!p.dongu || t >= p.sure) return { bitti: true, dongu: p.dongu, adim: -1, kalan: 0, boy: 0 };
    t = Math.max(0, t);
    var dongu = Math.floor(t / p.dongusn), r = t - dongu * p.dongusn, i = 0;
    while (i < adimlar.length - 1 && r >= adimlar[i].sn) { r -= adimlar[i].sn; i++; }
    return { bitti: false, dongu: dongu, adim: i, kalan: Math.max(1, Math.ceil(adimlar[i].sn - r - 1e-9)), boy: adimlar[i].boy };
  }

  return {
    KEY: KEY, GUNLUK_ANAHTAR: GUNLUK_ANAHTAR, GUNLUK_GUN: GUNLUK_GUN, TURLER: TURLER, NEFES_EN_AZ: NEFES_EN_AZ, SEVIYE_AD: SEVIYE_AD,
    oku: oku, oturumEkle: oturumEkle, haftalik: haftalik, haftaBasi: haftaBasi,
    gunlukAnahtar: gunlukAnahtar, gunlukOku: gunlukOku, gunlukYaz: gunlukYaz,
    duyguHaritasi: duyguHaritasi, resimli: resimli, gorselYolu: gorselYolu,
    eslestirmeTuru: eslestirmeTuru, durumTuru: durumTuru, termometreTuru: termometreTuru, termometreNotu: termometreNotu,
    nefesDongu: nefesDongu, nefesPlan: nefesPlan, nefesAn: nefesAn, karistir: karistir
  };
});
