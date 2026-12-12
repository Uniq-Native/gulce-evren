/* Veli ekranı "Bu hafta" kartı ve Kelime Kâşifi seviye ilerlemesi: saf hesaplama, sunucu yok.
   Hafta pazartesi başlar; "bugün" Europe/Istanbul saatine göre bulunur (cihazın saat dilimi ne olursa olsun).
   Modüllerin kayıtlarındaki tarihler zaten "YYYY-MM-DD" metnidir (Gülce'nin cihazının yerel günü), dönüştürülmez.
   Girdi: veli ekranının okuduğu kayıtlar { "gulce.stats": {...}, "gulce.kelime": {...}, "gulce.nova": {...}, "gulce.dersler": {...}, ... }.
   Eksik ya da bozuk kayıt hata vermez, yalnız o alan boş kalır.
   Tarayıcıda window.GulceHafta, Node'da module.exports (scripts/test-hafta.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceHafta = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var TZ = "Europe/Istanbul";
  var MODULLER = [
    { key: "gulce.stats", ad: "Çarpım Makinesi", birim: "soru" },
    { key: "gulce.bolme", ad: "Bölme Atölyesi", birim: "soru" },
    { key: "gulce.en", ad: "Novakid çalışması", birim: "soru" },
    { key: "gulce.kelime", ad: "Kelime Kâşifi", birim: "soru" },
    { key: "gulce.ses", ad: "Ses ve kelime oyunları", birim: "soru" },
    { key: "gulce.bilsem", ad: "BİLSEM denemesi", birim: "soru" },
    { key: "gulce.okuma", ad: "Okuma köşesi", birim: "hikâye" },
    { key: "gulce.konusma", ad: "Captain Nova Konuşma Atölyesi", birim: "sohbet" },
    { key: "gulce.dersler", ad: "Nova ile Dersler", birim: "ders" },
    { key: "gulce.rover", ad: "Rover Görevleri", birim: "görev" },
    { key: "gulce.sekil", ad: "Şekil Atölyesi", birim: "bulmaca" },
    { key: "gulce.piyano", ad: "Piyano Stüdyosu", birim: "çalışma" }
  ];
  var SEVIYELER = ["A1", "A2", "B1"];
  var OGRENILDI_KUTU = 4;   // kelime/logic.js LEARNED_BOX ile aynı
  var GUN_RE = /^\d{4}-\d{2}-\d{2}$/;

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function obj(v) { return v && typeof v === "object" ? v : {}; }
  function dizi(v) { return Array.isArray(v) ? v : []; }
  function sayi(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }

  /* Verilen anın İstanbul'daki takvim günü. Intl yoksa sabit UTC+3 (Türkiye 2016'dan beri yaz saati uygulamıyor). */
  function istanbulGunu(an) {
    var d = an instanceof Date ? an : new Date(an == null ? Date.now() : an);
    try {
      var p = {};
      new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" })
        .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      if (p.year && p.month && p.day) return p.year + "-" + p.month + "-" + p.day;
    } catch (e) {}
    var u = new Date(d.getTime() + 3 * 3600 * 1000);
    return u.getUTCFullYear() + "-" + pad2(u.getUTCMonth() + 1) + "-" + pad2(u.getUTCDate());
  }

  function gunEkle(gun, n) {
    var p = gun.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }
  /* Günün haftasının pazartesisi */
  function haftaBasi(gun) {
    var p = gun.split("-"), hg = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();   // 0 pazar
    return gunEkle(gun, -((hg + 6) % 7));
  }
  function haftaGunleri(bas) {
    var out = [];
    for (var i = 0; i < 7; i++) out.push(gunEkle(bas, i));
    return out;
  }

  function oturumlar(kayit) {
    return dizi(obj(kayit).sessions).filter(function (s) { return s && typeof s.date === "string" && GUN_RE.test(s.date); });
  }

  /* Bir haftanın ham sayıları */
  function hesapla(data, gunler) {
    var icinde = function (g) { return gunler.indexOf(g) >= 0; };
    var aktif = {}, moduller = [];
    MODULLER.forEach(function (m) {
      var ses = oturumlar(data[m.key]).filter(function (s) { return icinde(s.date); });
      if (!ses.length) return;
      var gun = {}, gunSn = {}, soru = 0, dogru = 0, sn = 0;
      ses.forEach(function (s) {
        gun[s.date] = aktif[s.date] = true;
        soru += sayi(m.key === "gulce.stats" ? s.asked : s.total);
        dogru += sayi(s.correct);
        sn += sayi(s.secs);
        gunSn[s.date] = (gunSn[s.date] || 0) + sayi(s.secs);
      });
      moduller.push({ key: m.key, ad: m.ad, birim: m.birim, gun: Object.keys(gun).length, oturum: ses.length,
        soru: m.birim === "soru" ? soru : 0, dogru: m.birim === "soru" ? dogru : 0, sn: Math.round(sn), gunSn: gunSn });
    });

    /* Kelime Kâşifi: ilk karşılaşma (ilk) ve öğrenme (ogr, 4. yörünge) günü. Eski kayıtta ilk yoksa:
       bu hafta yalnız bir kez görülen kelime yenidir. */
    var kw = obj(obj(data["gulce.kelime"]).words), yeni = 0, ogrenilen = 0, ogrVar = false;
    Object.keys(kw).forEach(function (id) {
      var s = obj(kw[id]);
      if (s.ogr) ogrVar = true;
      if (s.ilk ? icinde(s.ilk) : (s.seen === 1 && icinde(s.last))) yeni++;
      if (s.ogr && icinde(s.ogr)) ogrenilen++;
    });

    var nova = obj(data["gulce.nova"]);
    var novaEklenen = dizi(nova.kelimeler).filter(function (w) { return w && icinde(w.eklendi); }).length;

    var dk = function (key) {
      var m = moduller.filter(function (x) { return x.key === key; })[0];
      return m ? { sn: m.sn, sayi: m.oturum } : { sn: 0, sayi: 0 };
    };
    var soru = moduller.reduce(function (a, m) { return a + m.soru; }, 0);
    var sn = moduller.reduce(function (a, m) { return a + m.sn; }, 0);
    /* Gün gün modül saniyeleri (yığılmış çubuk grafik için): [{gun, sn, parcalar: [{key, ad, sn}]}] */
    var gunluk = gunler.map(function (g) {
      var parcalar = moduller.filter(function (m) { return m.gunSn[g]; }).map(function (m) { return { key: m.key, ad: m.ad, sn: Math.round(m.gunSn[g]) }; });
      return { gun: g, sn: parcalar.reduce(function (a, p) { return a + p.sn; }, 0), parcalar: parcalar };
    });
    return {
      gunler: gunler, aktifGun: Object.keys(aktif).length, moduller: moduller, gunluk: gunluk,
      soru: soru, sn: sn,
      kelime: { yeni: yeni, ogrenilen: ogrenilen, ogrKaydiVar: ogrVar, novaEklenen: novaEklenen },
      konusma: dk("gulce.konusma"), okuma: dk("gulce.okuma"),
      /* Nova ile Dersler: süre ve oturum sayısı, bu hafta biten (tamam) ders sayısı */
      dersler: (function () { var x = dk("gulce.dersler"); x.tamam = oturumlar(data["gulce.dersler"]).filter(function (s) { return s.tamam && icinde(s.date); }).length; return x; })(),
      zorlanan: zorlananlar(nova, gunler, 8)
    };
  }

  /* Haftada hiç kayıt var mı (kıyasta "geçen hafta veri yok" demek için) */
  function veriVar(h) {
    return !!(h && (h.moduller.length || h.kelime.yeni || h.kelime.ogrenilen || h.kelime.novaEklenen || h.zorlanan.length));
  }

  /* Nova analizlerinde (sohbet ve sesli okuma) en sık zorlandıkları: [{metin, sayi}], çok görülen önce.
     Bir oturumda iki kez geçen tek sayılır; büyük/küçük harf fark etmez. */
  function zorlananlar(nova, gunler, ust) {
    var say = {}, ilk = {};
    dizi(obj(nova).oturumlar).forEach(function (o) {
      if (!o || gunler.indexOf(o.date) < 0) return;
      var bu = {};
      var liste = dizi(o.zorlandigi).concat(dizi(obj(o.okuma).takildigi));
      liste.forEach(function (x) {
        if (typeof x !== "string" && typeof x !== "number") return;
        var k = String(x).toLowerCase().trim(); if (!k || bu[k]) return;
        bu[k] = true; say[k] = (say[k] || 0) + 1; if (!ilk[k]) ilk[k] = String(x).trim();
      });
    });
    return Object.keys(say).sort(function (a, b) { return (say[b] - say[a]) || a.localeCompare(b); })
      .slice(0, ust).map(function (k) { return { metin: ilk[k], sayi: say[k] }; });
  }

  /* Haftalık özet. an: şimdiki an (Date ya da ms). geri: 0 bu hafta, 1 geçen hafta...
     Dönüş: { bas, son, bugun, buHafta, ...hesapla(), gunluk: [{gun, sn, parcalar}], novaSn, onceki: hesapla(önceki hafta),
     kiyas: [...], bos, oncekiVeriVar } */
  function ozet(data, an, geri) {
    data = obj(data);
    var bugun = istanbulGunu(an), bas = gunEkle(haftaBasi(bugun), -7 * (geri || 0));
    var gunler = haftaGunleri(bas), oncekiGunler = haftaGunleri(gunEkle(bas, -7));
    var bu = hesapla(data, gunler), on = hesapla(data, oncekiGunler);
    var kiyas = [];
    var ekle = function (ad, b, o, birim) { if (b || o) kiyas.push({ ad: ad, bu: b, onceki: o, birim: birim }); };
    ekle("Çalıştığı gün", bu.aktifGun, on.aktifGun, "gün");
    ekle("Toplam süre", Math.round(bu.sn / 60), Math.round(on.sn / 60), "dk");
    ekle("Çözdüğü soru", bu.soru, on.soru, "soru");
    ekle("Yeni kelime", bu.kelime.yeni, on.kelime.yeni, "kelime");
    ekle("Nova ile dakika", Math.round((bu.konusma.sn + bu.dersler.sn) / 60), Math.round((on.konusma.sn + on.dersler.sn) / 60), "dk");
    bu.bas = bas; bu.son = gunler[6]; bu.bugun = bugun; bu.buHafta = !geri;
    bu.onceki = on; bu.kiyas = kiyas;
    bu.bos = !veriVar(bu);
    bu.oncekiVeriVar = veriVar(on);
    /* Nova dakikası: Captain Nova Konuşma Atölyesi + Nova ile Dersler */
    bu.novaSn = bu.konusma.sn + bu.dersler.sn; on.novaSn = on.konusma.sn + on.dersler.sn;
    return bu;
  }

  /* Kelime Kâşifi seviye ilerlemesi: bank kelimeler.json, kelimeDurum gulce.kelime.words.
     [{seviye, ogrenilen, toplam}], toplamı 0 olan seviye çıkmaz. Öğrenildi: 4. yörünge ve üstü. */
  function seviyeIlerlemesi(bank, kelimeDurum) {
    var w = obj(kelimeDurum), say = {};
    SEVIYELER.forEach(function (s) { say[s] = { seviye: s, ogrenilen: 0, toplam: 0 }; });
    dizi(obj(bank).groups).forEach(function (g) {
      dizi(obj(g).words).forEach(function (x) {
        if (!x || !say[x.cefr]) return;
        say[x.cefr].toplam++;
        if (sayi(obj(w[x.id]).box) >= OGRENILDI_KUTU) say[x.cefr].ogrenilen++;
      });
    });
    return SEVIYELER.map(function (s) { return say[s]; }).filter(function (x) { return x.toplam; });
  }

  return { TZ: TZ, MODULLER: MODULLER, SEVIYELER: SEVIYELER, istanbulGunu: istanbulGunu, gunEkle: gunEkle,
    haftaBasi: haftaBasi, haftaGunleri: haftaGunleri, zorlananlar: zorlananlar, ozet: ozet, seviyeIlerlemesi: seviyeIlerlemesi };
});
