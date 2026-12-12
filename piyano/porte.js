/* Porte ve ritim çizimi (SVG metni). window.PiyanoPorte
   - porte({ anahtar: "s"|"f", notalar: [{ midi, sinif?, etiket? }], genislik? }): beş çizgi, anahtar, notalar, ek çizgiler.
   - ritim(kalip, { vurgu: index? }): 4/4 ölçüde birlik/ikilik/dörtlük/sekizlik ve dörtlük sus çizimi.
   Anahtar işaretleri kendi çizimimiz (yazı tipine bağlı değil: tablette müzik sembolü yazı tipi olmayabilir). */
(function (global) {
  "use strict";
  var L = global.PiyanoLogic;
  var A = 12;                    // çizgi aralığı
  var UST = 48;                  // üst çizginin y'si (üstte ek çizgilere yer)
  var ALT = UST + 4 * A;         // alt çizgi
  function y(konum) { return ALT - konum * A / 2; }
  function kacis(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* Sol anahtarı: sarmal Sol çizgisinde (alttan 2. çizgi) biter */
  function solAnahtari(x) {
    var g = ALT - A;   // Sol çizgisi
    var p = function (dx, dy) { return (x + dx) + " " + (g + dy); };
    return '<g class="anahtar">' +
      '<path d="M' + p(10, 4) + " C" + p(2, 4) + " " + p(1, -6) + " " + p(9, -8) + " C" + p(19, -10) + " " + p(23, 2) + " " + p(14, 8) +
      " C" + p(1, 14) + " " + p(-8, 0) + " " + p(-1, -12) + " C" + p(5, -22) + " " + p(17, -30) + " " + p(17, -46) +
      " C" + p(17, -58) + " " + p(9, -60) + " " + p(7, -50) + " C" + p(5, -38) + " " + p(10, 4) + " " + p(12, 26) +
      " C" + p(13, 34) + " " + p(7, 38) + " " + p(2, 33) + '" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + (x + 3.5) + '" cy="' + (g + 31) + '" r="4" fill="currentColor"/></g>';
  }
  /* Fa anahtarı: büyük nokta ve iki küçük nokta Fa çizgisinin (üstten 2. çizgi) iki yanında */
  function faAnahtari(x) {
    var f = UST + A;
    return '<g class="anahtar">' +
      '<circle cx="' + (x + 5) + '" cy="' + f + '" r="5" fill="currentColor"/>' +
      '<path d="M' + (x + 1) + " " + (f + 1) + " C" + (x + 0) + " " + (f - 14) + " " + (x + 26) + " " + (f - 16) + " " + (x + 28) + " " + (f + 1) +
      " C" + (x + 30) + " " + (f + 18) + " " + (x + 16) + " " + (f + 32) + " " + (x + 1) + " " + (f + 40) + '" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="' + (x + 37) + '" cy="' + (f - 6) + '" r="2.8" fill="currentColor"/><circle cx="' + (x + 37) + '" cy="' + (f + 6) + '" r="2.8" fill="currentColor"/></g>';
  }
  function notaBasi(cx, cy, dolu, sinif) {
    return '<ellipse class="bas ' + (sinif || "") + '" cx="' + cx + '" cy="' + cy + '" rx="8" ry="5.8" transform="rotate(-20 ' + cx + " " + cy + ')"' +
      (dolu ? "" : ' fill="none" stroke="currentColor" stroke-width="2.4"') + "/>";
  }

  function porte(o) {
    o = o || {};
    var anahtar = o.anahtar === "f" ? "f" : "s", notalar = o.notalar || [];
    var W = o.genislik || Math.max(220, 90 + notalar.length * 56), H = ALT + 48;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" class="porte" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      (anahtar === "f" ? "Fa anahtarı" : "Sol anahtarı") + ' portesi">';
    for (var i = 0; i < 5; i++) s += '<line class="cizgi" x1="4" x2="' + (W - 4) + '" y1="' + (UST + i * A) + '" y2="' + (UST + i * A) + '"/>';
    s += anahtar === "f" ? faAnahtari(14) : solAnahtari(14);
    var x0 = 74, adim = notalar.length > 1 ? (W - x0 - 30) / (notalar.length - 1) : 0;
    notalar.forEach(function (n, j) {
      var cx = notalar.length > 1 ? x0 + j * adim : (x0 + W) / 2, k = L.porteKonum(n.midi, anahtar), cy = y(k);
      var g = '<g class="nota ' + (n.sinif || "") + '">';
      L.ekCizgiler(k).forEach(function (e) { g += '<line class="ek" x1="' + (cx - 14) + '" x2="' + (cx + 14) + '" y1="' + y(e) + '" y2="' + y(e) + '"/>'; });
      g += notaBasi(cx, cy, true);
      if (k < 4) g += '<line class="sap" x1="' + (cx + 7.2) + '" x2="' + (cx + 7.2) + '" y1="' + (cy - 2) + '" y2="' + (cy - 36) + '"/>';
      else g += '<line class="sap" x1="' + (cx - 7.2) + '" x2="' + (cx - 7.2) + '" y1="' + (cy + 2) + '" y2="' + (cy + 36) + '"/>';
      if (n.etiket) g += '<text class="etiket" x="' + cx + '" y="' + (k < 4 ? Math.min(H - 4, cy + 24) : Math.max(14, cy - 22)) + '" text-anchor="middle">' + kacis(n.etiket) + "</text>";
      s += g + "</g>";
    });
    return s + "</svg>";
  }

  /* Ritim kalıbı: tek çizgi üstünde notalar; sekizlik çiftleri kirişle bağlanır */
  function ritim(kalip, o) {
    o = o || {};
    var W = 420, H = 110, cy = 72, x = 40, birim = (W - 70) / 4;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" class="ritim-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Ritim kalıbı">';
    s += '<line class="cizgi" x1="10" x2="' + (W - 10) + '" y1="' + cy + '" y2="' + cy + '"/>';
    s += '<text class="olcu" x="16" y="' + (cy - 6) + '">4</text><text class="olcu" x="16" y="' + (cy + 22) + '">4</text>';
    var konumlar = [], t = 0;
    kalip.forEach(function (v, i) { konumlar.push({ v: v, x: x + 10 + t * birim, i: i }); t += Math.abs(v); });
    konumlar.forEach(function (k, j) {
      var v = k.v, cls = "rn" + (o.vurgu === j ? " vurgu" : "") + (o.dogru && o.dogru[j] === true ? " dogru" : o.dogru && o.dogru[j] === false ? " yanlis" : "");
      var g = '<g class="' + cls + '">';
      if (v < 0) {
        /* dörtlük sus: zikzak */
        g += '<path d="M' + (k.x - 3) + " " + (cy - 26) + " l8 10 l-7 8 l8 10 c-6 -3 -11 1 -6 7" + '" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>';
      } else {
        g += notaBasi(k.x, cy, v <= 1);
        if (v < 4) g += '<line class="sap" x1="' + (k.x + 7.2) + '" x2="' + (k.x + 7.2) + '" y1="' + (cy - 2) + '" y2="' + (cy - 46) + '"/>';
        if (v === 0.5) {
          var es = konumlar[j + 1], once = konumlar[j - 1];
          var ciftBas = es && es.v === 0.5 && (Math.round((k.x - x - 10) / birim * 2) % 2 === 0);
          var ciftSon = once && once.v === 0.5 && (Math.round((once.x - x - 10) / birim * 2) % 2 === 0);
          if (ciftBas) g += '<line class="kiris" x1="' + (k.x + 7.2) + '" x2="' + (es.x + 7.2) + '" y1="' + (cy - 44) + '" y2="' + (cy - 44) + '"/>';
          else if (!ciftSon) g += '<path d="M' + (k.x + 7.2) + " " + (cy - 46) + " c4 8 14 10 10 24" + '" fill="none" stroke="currentColor" stroke-width="3"/>';
        }
      }
      s += g + "</g>";
    });
    return s + "</svg>";
  }

  global.PiyanoPorte = { porte: porte, ritim: ritim };
})(window);
