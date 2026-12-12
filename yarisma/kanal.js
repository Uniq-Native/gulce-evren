/* Aile Yarışması: iki cihaz kanalı ve oda denetçileri.
   Kanal arayüzü (hepsi Promise): oku(yol) → nesne|null, yaz(yol, nesne), sil(yol), liste() → [oda].
   yol hub/gulce altına göredir: "oda/1234" (oda belgesi), "oda/1234/katilim/veli" (velinin katılımı).
   - bulut(GulceBulut): Firestore REST (shared/bulut.js api.oda; Firebase SDK yok, onSnapshot yok). Gerçek zaman yerine
     yoklama: oyunda saniyede bir okuma (Firestore ücretsiz kotası günde 50.000 okuma; 10 dakikalık oyun ~1.200).
   - sahte(depo): localStorage (ya da Node'da bellek) üstünde aynı arayüz; aynı tarayıcıda iki sekme birbirini görür.
     Sayfada ?sahte=1 ile açılır (tarayıcı denemesi ve scripts/test-yarisma.mjs); anahtarlar "yarisma-sahte:" önekli,
     gulce.* olmadığı için buluta hiç gitmez.
   - EvSahibi (tablet) ve Misafir (veli cihazı) oda protokolünü yürütür; durum makinesi yarisma/logic.js'te.
   Tarayıcıda window.GulceYarismaKanal, Node'da module.exports. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceYarismaKanal = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var L = root.GulceYarisma || (typeof require === "function" ? require("./logic.js") : null);

  function odaYolu(kod) { return "oda/" + kod; }
  function katilimYolu(kod) { return "oda/" + kod + "/katilim/veli"; }

  function bulut(B) {
    return { tur: "bulut", oku: B.oda.oku, yaz: B.oda.yaz, sil: B.oda.sil, liste: B.oda.liste };
  }

  /* depo: getItem/setItem/removeItem/key/length (localStorage) ya da yoksa bellek */
  function sahte(depo) {
    var ON = "yarisma-sahte:", bellek = {};
    depo = depo || {
      getItem: function (k) { return k in bellek ? bellek[k] : null; },
      setItem: function (k, v) { bellek[k] = String(v); },
      removeItem: function (k) { delete bellek[k]; },
      key: function (i) { return Object.keys(bellek)[i]; },
      get length() { return Object.keys(bellek).length; }
    };
    function gecikme(v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 0); }); }
    return {
      tur: "sahte",
      oku: function (yol) { var v = depo.getItem(ON + yol); return gecikme(v == null ? null : JSON.parse(v)); },
      yaz: function (yol, nesne) { depo.setItem(ON + yol, JSON.stringify(nesne)); return gecikme(); },
      sil: function (yol) { depo.removeItem(ON + yol); return gecikme(); },
      liste: function () {
        var out = [];
        for (var i = 0; i < depo.length; i++) {
          var k = depo.key(i);
          if (k && /^yarisma-sahte:oda\/\d{4}$/.test(k)) { try { out.push(JSON.parse(depo.getItem(k))); } catch (e) {} }
        }
        return gecikme(out);
      }
    };
  }

  /* Eski ya da biten odaları siler (tablet açılışta çağırır). Dönüş: silinen kodlar */
  function temizle(kanal, simdi) {
    return kanal.liste().then(function (odalar) {
      var eski = odalar.filter(function (o) { return o && /^\d{4}$/.test(o.kod) && L.eskiMi(o, simdi); });
      return Promise.all(eski.map(function (o) {
        return kanal.sil(katilimYolu(o.kod)).then(function () { return kanal.sil(odaYolu(o.kod)); });
      })).then(function () { return eski.map(function (o) { return o.kod; }); });
    });
  }

  /* ---------------- tablet ---------------- */

  function EvSahibi(kanal, saat) {
    this.kanal = kanal; this.saat = saat || function () { return Date.now(); }; this.oda = null;
  }
  /* Odayı açar (eski odaları temizleyip yeni kod seçer). ayar: odaKur ayarı. */
  EvSahibi.prototype.ac = function (ayar, rnd) {
    var self = this, simdi = this.saat();
    return temizle(this.kanal, simdi).catch(function () { return []; }).then(function () {
      return self.kanal.liste().catch(function () { return []; });
    }).then(function (odalar) {
      var kod = L.odaKodu(rnd || Math.random, odalar.map(function (o) { return o && o.kod; }));
      self.oda = L.odaKur(kod, ayar, simdi);
      return self.kanal.yaz(odaYolu(kod), self.oda).then(function () { return self.oda; });
    });
  };
  EvSahibi.prototype.kaydet = function () { return this.kanal.yaz(odaYolu(this.oda.kod), this.oda); };
  /* Yoklama adımı: velinin katılım belgesini okur, odaya işler, tur bittiyse kapatır.
     Dönüş: { degisti, kapandi (bu adımda kapanan turun sonucu ya da null) } */
  EvSahibi.prototype.adim = function () {
    var self = this, oda = this.oda;
    if (!oda || oda.durum === "bitti") return Promise.resolve({ degisti: false, kapandi: null });
    return this.kanal.oku(katilimYolu(oda.kod)).catch(function () { return null; }).then(function (k) {
      var simdi = self.saat(), degisti = k ? L.katilimUygula(oda, k, simdi) : false, kapandi = null;
      if (L.turTamamMi(oda, simdi)) { kapandi = L.turKapat(oda, simdi); degisti = true; }
      return (degisti ? self.kaydet() : Promise.resolve()).then(function () { return { degisti: degisti, kapandi: kapandi }; });
    });
  };
  EvSahibi.prototype.turBaslat = function (sorular) {
    if (!L.turBaslat(this.oda, sorular, this.saat())) return Promise.resolve(false);
    return this.kaydet().then(function () { return true; });
  };
  /* Tablettteki oyuncunun cevabı; ikisi de cevapladıysa tur hemen kapanır */
  EvSahibi.prototype.cevap = function (secim) {
    var simdi = this.saat();
    if (!L.cevapKaydet(this.oda, "tablet", secim, simdi)) return Promise.resolve(false);
    var kapandi = L.turTamamMi(this.oda, simdi) ? L.turKapat(this.oda, simdi) : null;
    return this.kaydet().then(function () { return { kapandi: kapandi }; });
  };
  EvSahibi.prototype.bitir = function () {
    if (!L.bitir(this.oda, this.saat())) return Promise.resolve();
    return this.kaydet();
  };
  /* Oda ve katılım belgesini siler (oyun sonu ekranından çıkınca) */
  EvSahibi.prototype.sil = function () {
    var oda = this.oda, k = this.kanal;
    if (!oda) return Promise.resolve();
    return k.sil(katilimYolu(oda.kod)).catch(function () {}).then(function () { return k.sil(odaYolu(oda.kod)); }).catch(function () {});
  };

  /* ---------------- veli cihazı ---------------- */

  function Misafir(kanal, saat) {
    this.kanal = kanal; this.saat = saat || function () { return Date.now(); };
    this.kod = null; this.katilim = null; this.oda = null;
  }
  /* Katılınabilecek odalar (en yeni önce) */
  Misafir.prototype.odalar = function () {
    var simdi = this.saat();
    return this.kanal.liste().then(function (l) { return L.acikOdalar(l, simdi); });
  };
  Misafir.prototype.katil = function (kod, ad) {
    var self = this;
    if (!/^\d{4}$/.test(String(kod))) return Promise.reject(new Error("KOD"));
    return this.kanal.oku(odaYolu(kod)).then(function (oda) {
      if (!oda || oda.durum === "bitti" || L.eskiMi(oda, self.saat())) { var e = new Error("ODA_YOK"); throw e; }
      self.kod = String(kod); self.oda = oda;
      self.katilim = { v: 1, ad: L.adTemizle(ad) || "Baba", katildi: self.saat(), cevaplar: {} };
      return self.kanal.yaz(katilimYolu(kod), self.katilim).then(function () { return L.veliGorunumu(oda); });
    });
  };
  /* Yoklama: oda belgesini okur. Dönüş: veliGorunumu ya da null (oda silindi) */
  Misafir.prototype.adim = function () {
    var self = this;
    return this.kanal.oku(odaYolu(this.kod)).then(function (oda) {
      self.oda = oda;
      return oda ? L.veliGorunumu(oda) : null;
    });
  };
  Misafir.prototype.cevap = function (tur, secim) {
    if (!this.katilim || this.katilim.cevaplar[String(tur)] != null) return Promise.resolve(false);
    this.katilim.cevaplar[String(tur)] = secim;
    return this.kanal.yaz(katilimYolu(this.kod), this.katilim).then(function () { return true; });
  };

  return { bulut: bulut, sahte: sahte, temizle: temizle, EvSahibi: EvSahibi, Misafir: Misafir, odaYolu: odaYolu, katilimYolu: katilimYolu };
});
