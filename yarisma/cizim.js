/* Aile Yarışması: soru çizimleri (SVG, kendi çizimimiz; görsel dosyası yok).
   Soru nesnesi çizimi veri olarak taşır (oda belgesinden veli cihazına da öyle gider), SVG her cihazda burada üretilir.
   Bütün değerler beyaz listeden geçer (sayılar sınırlanır, renk ve şekil adları sabit tablodan): üretilen SVG metnine
   dışarıdan hiçbir metin girmez.
     { t: "saat", s: 1-12, d: 0-59 }                     analog saat (akrep s + d/60 konumunda)
     { t: "sekil", k: SEKILLER anahtarı, r: RENKLER anahtarı }
     { t: "dizi", o: [ {k, r} | null ] }                 yan yana şekiller; null = soru işaretli kutu (en çok 6)
   Tarayıcıda window.GulceYarismaCizim, Node'da module.exports (scripts/test-yarisma.mjs). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GulceYarismaCizim = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var RENKLER = { kirmizi: "#FF6B6B", mavi: "#4DABF7", sari: "#FFD43B", yesil: "#69DB7C", mor: "#B197FC", turuncu: "#FFA94D" };
  var RENK_AD = { kirmizi: "kırmızı", mavi: "mavi", sari: "sarı", yesil: "yeşil", mor: "mor", turuncu: "turuncu" };
  /* kenar: kenar sayısı (daire 0, yıldız 10) */
  var SEKILLER = {
    ucgen: { ad: "Üçgen", kenar: 3 }, kare: { ad: "Kare", kenar: 4 }, dikdortgen: { ad: "Dikdörtgen", kenar: 4 },
    besgen: { ad: "Beşgen", kenar: 5 }, altigen: { ad: "Altıgen", kenar: 6 }, yedigen: { ad: "Yedigen", kenar: 7 },
    sekizgen: { ad: "Sekizgen", kenar: 8 }, daire: { ad: "Daire", kenar: 0 }, yildiz: { ad: "Yıldız", kenar: 10 }
  };

  function n2(x) { return Math.round(x * 10) / 10; }
  function sekilGecerli(o) { return !!o && typeof o === "object" && SEKILLER.hasOwnProperty(o.k) && RENKLER.hasOwnProperty(o.r); }

  /* cx, cy merkezli, yarıçap r'lik şeklin SVG parçası */
  function sekilParca(o, cx, cy, r) {
    var renk = RENKLER[o.r], cizgi = ' fill="' + renk + '" stroke="#1B2140" stroke-width="' + n2(r * 0.07) + '" stroke-linejoin="round"';
    if (o.k === "daire") return '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r * 0.9) + '"' + cizgi + "/>";
    if (o.k === "kare") { var a = r * 0.78; return '<rect x="' + n2(cx - a) + '" y="' + n2(cy - a) + '" width="' + n2(2 * a) + '" height="' + n2(2 * a) + '"' + cizgi + "/>"; }
    if (o.k === "dikdortgen") { var w = r * 0.95, h = r * 0.55; return '<rect x="' + n2(cx - w) + '" y="' + n2(cy - h) + '" width="' + n2(2 * w) + '" height="' + n2(2 * h) + '"' + cizgi + "/>"; }
    var noktalar = [], i, k;
    if (o.k === "yildiz") {
      for (i = 0; i < 10; i++) { var rr = i % 2 ? r * 0.42 : r * 0.95, aa = -Math.PI / 2 + i * Math.PI / 5; noktalar.push(n2(cx + rr * Math.cos(aa)) + "," + n2(cy + rr * Math.sin(aa))); }
    } else {
      k = SEKILLER[o.k].kenar;
      /* tabanı düz: tek kenarlıda tepe yukarıda, çift kenarlıda yarım adım döndürülür */
      var bas = -Math.PI / 2 + (k % 2 ? 0 : Math.PI / k), rk = k === 3 ? r * 1.0 : r * 0.92, dy = k === 3 ? r * 0.18 : 0;
      for (i = 0; i < k; i++) { var a2 = bas + i * 2 * Math.PI / k; noktalar.push(n2(cx + rk * Math.cos(a2)) + "," + n2(cy + dy + rk * Math.sin(a2))); }
    }
    return '<polygon points="' + noktalar.join(" ") + '"' + cizgi + "/>";
  }

  function saat(o) {
    var s = Math.floor(Number(o.s)), d = Math.floor(Number(o.d));
    if (!(s >= 1 && s <= 12) || !(d >= 0 && d <= 59)) return "";
    var p = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="Analog saat">',
      '<circle cx="100" cy="100" r="94" fill="#FFFDF5" stroke="#1B2140" stroke-width="6"/>'];
    for (var i = 0; i < 60; i++) {
      var a = i * Math.PI / 30, buyuk = i % 5 === 0, r1 = buyuk ? 78 : 84;
      p.push('<line x1="' + n2(100 + r1 * Math.sin(a)) + '" y1="' + n2(100 - r1 * Math.cos(a)) + '" x2="' + n2(100 + 89 * Math.sin(a)) + '" y2="' + n2(100 - 89 * Math.cos(a)) +
        '" stroke="#1B2140" stroke-width="' + (buyuk ? 3 : 1.2) + '" stroke-linecap="round"/>');
    }
    for (var h = 1; h <= 12; h++) {
      var b = h * Math.PI / 6;
      p.push('<text x="' + n2(100 + 64 * Math.sin(b)) + '" y="' + n2(100 - 64 * Math.cos(b) + 7) + '" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="20" fill="#1B2140">' + h + "</text>");
    }
    var akrep = ((s % 12) + d / 60) * 30, yelkovan = d * 6;
    p.push('<line x1="100" y1="100" x2="' + n2(100 + 40 * Math.sin(akrep * Math.PI / 180)) + '" y2="' + n2(100 - 40 * Math.cos(akrep * Math.PI / 180)) + '" stroke="#E8590C" stroke-width="9" stroke-linecap="round"/>');
    p.push('<line x1="100" y1="100" x2="' + n2(100 + 70 * Math.sin(yelkovan * Math.PI / 180)) + '" y2="' + n2(100 - 70 * Math.cos(yelkovan * Math.PI / 180)) + '" stroke="#1971C2" stroke-width="5" stroke-linecap="round"/>');
    p.push('<circle cx="100" cy="100" r="6" fill="#1B2140"/></svg>');
    return p.join("");
  }

  function sekil(o) {
    if (!sekilGecerli(o)) return "";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Şekil">' + sekilParca(o, 50, 50, 42) + "</svg>";
  }

  function dizi(o) {
    var l = Array.isArray(o.o) ? o.o : [];
    if (!l.length || l.length > 6 || !l.every(function (x) { return x === null || sekilGecerli(x); })) return "";
    var w = l.length * 100;
    var p = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' 100" role="img" aria-label="Şekil dizisi">'];
    l.forEach(function (x, i) {
      var cx = i * 100 + 50;
      if (x) p.push(sekilParca(x, cx, 50, 38));
      else p.push('<rect x="' + (cx - 38) + '" y="12" width="76" height="76" rx="12" fill="none" stroke="#FFD166" stroke-width="5" stroke-dasharray="10 7"/>' +
        '<text x="' + cx + '" y="66" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="900" font-size="46" fill="#FFD166">?</text>');
    });
    p.push("</svg>");
    return p.join("");
  }

  /* Çizim nesnesinden SVG metni; geçersizse "" */
  function svg(o) {
    if (!o || typeof o !== "object") return "";
    if (o.t === "saat") return saat(o);
    if (o.t === "sekil") return sekil(o);
    if (o.t === "dizi") return dizi(o);
    return "";
  }

  return { RENKLER: RENKLER, RENK_AD: RENK_AD, SEKILLER: SEKILLER, svg: svg, sekilGecerli: sekilGecerli };
});
