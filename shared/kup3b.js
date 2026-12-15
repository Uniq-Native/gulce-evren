/* Küp yüz/yön modeli (saf hesaplama + açınım katlama + izometrik SVG çizimi). BİLSEM "Küp çevirme" ve "Küp açınımı" soruları ve Şekil Atölyesi "Küp çevir" oyunu kullanır.
   - Dünya ekseni: x sağa, y yukarı, z bize doğru (öne). Görünen yüzler: U (üst), F (ön, resimde solda), R (sağ).
   - Küpün duruşu 3x3 tamsayı dönme matrisi (satır sıralı 9 sayı): gövde yönünü dünya yönüne götürür. 24 duruş vardır.
   - Gövde yüzleri U D F B R L (duruş birim matrisken dünyadaki yerleri). Her yüzdeki sembolün "yukarısı" GOVDE_UST'te:
     CSS 3B küpteki yüz yerleşimiyle aynı (üst yüzün yukarısı arkaya, alt yüzün yukarısı öne, yan yüzlerinki yukarıya).
   - Dönmeler dünya ekseninde uygulanır: yeni = M · eski. Tarayıcıda window.Kup3B, Node'da module.exports. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Kup3B = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var YON = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };
  var YUZLER = ["U", "D", "F", "B", "R", "L"];
  var KARSI = { U: "D", D: "U", F: "B", B: "F", R: "L", L: "R" };
  var GOVDE_UST = { U: [0, 0, -1], D: [0, 0, 1], F: [0, 1, 0], B: [0, 1, 0], R: [0, 1, 0], L: [0, 1, 0] };
  /* Görünen yüzlerin yerel ekseni (dışarıdan bakınca): e1 sağ, e2 yukarı */
  var TABAN = { U: [[1, 0, 0], [0, 0, -1]], F: [[1, 0, 0], [0, 1, 0]], R: [[0, 0, -1], [0, 1, 0]] };
  var GORUNEN = ["U", "F", "R"];

  var I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function carp(A, B) {
    var C = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) C.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]);
    return C;
  }
  function uygula(M, v) { return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]]; }
  function devrik(M) { return [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]]; }
  function anahtar(M) { return M.join(","); }
  function esit(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
  function yonAdi(v) { for (var i = 0; i < 6; i++) if (esit(YON[YUZLER[i]], v)) return YUZLER[i]; return null; }
  function eksi(v) { return [-v[0], -v[1], -v[2]]; }

  /* 90° temel dönmeler (sağ el kuralı, + yön) */
  var RX = [1, 0, 0, 0, 0, -1, 0, 1, 0];   // üst → ön
  var RY = [0, 0, 1, 0, 1, 0, -1, 0, 0];   // ön → sağ
  var RZ = [0, -1, 0, 1, 0, 0, 0, 0, 1];   // sağ → üst
  function ters(M) { return devrik(M); }
  /* Adlı hamleler. Resimde ön yüz solda görünür. */
  var HAMLE = {
    topacSag: RY, topacSol: ters(RY),        // dikey eksende (topaç): üst yerinde, renkler soldan sağa / sağdan sola
    taklaSagaUst: RZ, taklaUstSag: ters(RZ),  // ön (sol) yüz yerinde: sağdaki üste / üstteki sağa
    taklaUstSol: RX, taklaSolUst: ters(RX)    // sağ yüz yerinde: üstteki sola (öne) / soldaki üste
  };

  /* 24 duruş */
  var DONMELER = (function () {
    var l = [I], gor = {}; gor[anahtar(I)] = 1;
    for (var i = 0; i < l.length; i++) [RX, RY, RZ].forEach(function (g) {
      var m = carp(g, l[i]); if (!gor[anahtar(m)]) { gor[anahtar(m)] = 1; l.push(m); }
    });
    return l;
  })();
  function us(M, n) { var o = I; n = ((n % 4) + 4) % 4; for (var i = 0; i < n; i++) o = carp(M, o); return o; }

  /* Dünyadaki P yerine gelen gövde yüzü */
  function govdeYuzu(R, P) { return yonAdi(uygula(devrik(R), YON[P])); }
  /* Görünüm: { U: {yuz, k}, F: ..., R: ... }; k = sembolün yüzdeki çeyrek dönüşü (saat yönünde, 0 dik) */
  function gorunum(R) {
    var o = {};
    GORUNEN.forEach(function (P) {
      var g = govdeYuzu(R, P), w = uygula(R, GOVDE_UST[g]), t = TABAN[P], k;
      if (esit(w, t[1])) k = 0; else if (esit(w, t[0])) k = 1; else if (esit(w, eksi(t[1]))) k = 2; else k = 3;
      o[P] = { yuz: g, k: k };
    });
    return o;
  }

  /* ---------------- açınım katlama ----------------
     Açınım çizimde (x sağa, y aşağı) karelerdir; renkli yüzü bize bakar. İlk kare küpün ön yüzü (F) olur, öteki kareler
     arkaya katlanır: sağdaki kare sağ yüz (R), üstteki üst yüz (U) olur. Katlama küpü kâğıdın arkasında yuvarlamaktır:
     sağa yuvarlanınca küpün sağ yüzü kâğıda (öne) gelir. Dönen: her kareye düşen gövde yüzü (cells sırasıyla) ya da null
     (6 kare değil, bağlı değil ya da iki kare aynı yüze düşüyor: küp olmaz). Renk yüzü dışarıda kalır, ayna düzeni korunur. */
  var KATLA_ADIM = [[1, 0, ters(RY)], [-1, 0, RY], [0, -1, RX], [0, 1, ters(RX)]];
  function katla(cells) {
    if (!cells || cells.length !== 6) return null;
    var yer = {}, yuz = [], tutulan = {};
    cells.forEach(function (c, i) { yer[c[0] + "," + c[1]] = i; });
    if (Object.keys(yer).length !== 6) return null;
    var kuyruk = [[0, I]];
    yuz[0] = govdeYuzu(I, "F");
    while (kuyruk.length) {
      var s = kuyruk.shift(), c = cells[s[0]];
      KATLA_ADIM.forEach(function (a) {
        var j = yer[(c[0] + a[0]) + "," + (c[1] + a[1])];
        if (j === undefined || yuz[j]) return;
        var M = carp(a[2], s[1]);
        yuz[j] = govdeYuzu(M, "F");
        kuyruk.push([j, M]);
      });
    }
    for (var i = 0; i < 6; i++) { if (!yuz[i] || tutulan[yuz[i]]) return null; tutulan[yuz[i]] = 1; }
    return yuz;
  }

  /* ---------------- izometrik çizim ---------------- */
  var C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  function r1(n) { return Math.round(n * 10) / 10; }
  function izd(v) { return [(v[0] - v[2]) * C30, (v[0] + v[2]) * S30 - v[1]]; }
  var KOSE = {
    U: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]],
    F: [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]],
    R: [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]]
  };
  /* Küp çizimi (SVG gövdesi). cx, cy: küp merkezi; a: kenar; yuz: { U: {renk, sembol?, k?}, F, R }; sembolCiz(ad): [-1,1] karede SVG */
  function izoKup(cx, cy, a, yuz, sembolCiz) {
    var h = a / 2, s = "";
    GORUNEN.forEach(function (P) {
      var y = yuz[P] || {};
      var pts = KOSE[P].map(function (v) { var p = izd(v); return r1(cx + p[0] * h) + "," + r1(cy + p[1] * h); }).join(" ");
      s += '<polygon points="' + pts + '" fill="' + (y.renk || "#2B3566") + '" stroke="#0A0F24" stroke-width="' + r1(Math.max(2, a * 0.035)) + '" stroke-linejoin="round"/>';
      if (y.sembol && sembolCiz) {
        var n = YON[P], t = TABAN[P], m = izd(n), p1 = izd(t[0]), p2 = izd(t[1]);
        var mat = [p1[0] * h, p1[1] * h, -p2[0] * h, -p2[1] * h, cx + m[0] * h, cy + m[1] * h].map(function (x) { return Math.round(x * 1000) / 1000; });
        s += '<g transform="matrix(' + mat.join(" ") + ") rotate(" + ((y.k || 0) * 90) + ')">' + sembolCiz(y.sembol) + "</g>";
      }
    });
    return s;
  }
  /* izoKup çiziminin kapladığı kutu (merkeze göre): genişlik ve yükseklik */
  function izoBoyut(a) { return { w: 2 * C30 * a, h: 2 * a }; }

  return {
    YON: YON, YUZLER: YUZLER, KARSI: KARSI, GOVDE_UST: GOVDE_UST, TABAN: TABAN, GORUNEN: GORUNEN, I: I,
    RX: RX, RY: RY, RZ: RZ, HAMLE: HAMLE, DONMELER: DONMELER,
    carp: carp, uygula: uygula, devrik: devrik, anahtar: anahtar, us: us, yonAdi: yonAdi,
    govdeYuzu: govdeYuzu, gorunum: gorunum, katla: katla, izoKup: izoKup, izoBoyut: izoBoyut
  };
});
