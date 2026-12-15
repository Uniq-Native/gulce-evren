/* BİLSEM Deneme Uçuşu: soru üretimi ve çizim (SVG metni).
   Tarayıcıda window.BilsemLogic, Node'da module.exports (scripts/test-bilsem.mjs).
   Sorular her açılışta yeniden üretilir; hiçbir yayınevi sorusu kopyalanmadı.
   Türler, hazırlık kaynaklarında sık anılan tablet sınavı soru tiplerine göre seçildi
   (MEB soru içeriğini, sayısını ve süresini yayımlamıyor; 2026-2027 Kılavuzu md. 4.2/b). */
(function (root, factory) {
  var node = typeof module === "object" && module.exports;
  var api = factory(node ? require("../shared/kup3b.js") : root.Kup3B);
  if (node) module.exports = api;
  else root.BilsemLogic = api;
})(typeof self !== "undefined" ? self : this, function (K3) {
  "use strict";

  var COLORS = { lime: "#A8E86A", sky: "#6FC8FF", amber: "#FFD166", coral: "#FF8A6B", nova: "#B9AEFF" };
  var CNAMES = ["lime", "sky", "amber", "coral", "nova"];
  var SHAPES = ["circle", "square", "triangle", "star", "hex", "diamond"];
  var TEXT = "#EEF1FF", FRAME = "#2E3866", CELL = "#121937";
  var TYPES = ["oruntu", "matris", "analoji", "farkli", "sayi", "kodlama", "ayna", "kup", "kup-cevir", "hafiza"];
  var TYPE_NAME = {
    oruntu: "Örüntü", matris: "Tablo", analoji: "Şekil benzetme", farkli: "Farklı olan",
    sayi: "Sayı dizisi", kodlama: "Şifre çözme", ayna: "Ayna ve su", kup: "Küp sayma", "kup-cevir": "Küp çevirme", hafiza: "Görsel hafıza"
  };
  var TYPE_ICON = { oruntu: "🔁", matris: "▦", analoji: "⇄", farkli: "🔎", sayi: "🔢", kodlama: "🔐", ayna: "🪞", kup: "🧊", "kup-cevir": "🎲", hafiza: "🧠" };
  /* Tam deneme: 40 soru (sayı resmi değil), 10 türün her birinden 4. Kısa deneme: her türden 2 (20 soru). */
  var FULL = { oruntu: 4, matris: 4, analoji: 4, farkli: 4, sayi: 4, kodlama: 4, ayna: 4, kup: 4, "kup-cevir": 4, hafiza: 4 };
  var SECS = { oruntu: 45, matris: 50, analoji: 45, farkli: 35, sayi: 50, kodlama: 60, ayna: 45, kup: 50, "kup-cevir": 60, hafiza: 25 };

  /* ---------------- rastgele ---------------- */
  function int(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
  function shuffle(rng, a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function sample(rng, a, n) { return shuffle(rng, a).slice(0, n); }
  function mod(n, m) { return ((n % m) + m) % m; }

  /* ---------------- şekil tanımı ---------------- */
  function fig(o) {
    var f = { shape: "circle", color: "sky", fill: "solid", rot: 0, size: "l", count: 1 };
    for (var k in o) f[k] = o[k];
    return f;
  }
  function with_(f, o) { var g = fig(f); for (var k in o) g[k] = o[k]; return g; }
  function rotates(f) { return f.shape === "arrow" || f.fill === "half"; }
  function key(f) {
    return [f.shape, f.color, f.fill, rotates(f) ? mod(f.rot, 360) : 0, f.size, f.count].join("|");
  }

  /* ---------------- çizim ---------------- */
  function r1(n) { return Math.round(n * 10) / 10; }
  function pts(list) { return list.map(function (p) { return r1(p[0]) + "," + r1(p[1]); }).join(" "); }
  function poly(n, cx, cy, r, start) {
    var out = [];
    for (var i = 0; i < n; i++) { var a = start + i * 2 * Math.PI / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return out;
  }
  function starPts(cx, cy, r) {
    var out = [];
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return out;
  }
  function outline(shape, cx, cy, r) {
    switch (shape) {
      case "circle": return '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(r) + '"';
      case "square": return '<rect x="' + r1(cx - r * 0.82) + '" y="' + r1(cy - r * 0.82) + '" width="' + r1(r * 1.64) + '" height="' + r1(r * 1.64) + '" rx="' + r1(r * 0.12) + '"';
      case "triangle": return '<polygon points="' + pts(poly(3, cx, cy + r * 0.12, r * 1.05, -Math.PI / 2)) + '"';
      case "star": return '<polygon points="' + pts(starPts(cx, cy + r * 0.05, r * 1.05)) + '"';
      case "hex": return '<polygon points="' + pts(poly(6, cx, cy, r, 0)) + '"';
      case "diamond": return '<polygon points="' + pts(poly(4, cx, cy, r * 1.05, -Math.PI / 2)) + '"';
      case "arrow": return '<polygon points="' + pts([[cx, cy - r], [cx + r * 0.78, cy - r * 0.1], [cx + r * 0.3, cy - r * 0.1], [cx + r * 0.3, cy + r], [cx - r * 0.3, cy + r], [cx - r * 0.3, cy - r * 0.1], [cx - r * 0.78, cy - r * 0.1]]) + '"';
    }
    return "";
  }
  function one(f, cx, cy, r) {
    var c = COLORS[f.color], sw = Math.max(1.5, r * 0.14), s = "";
    var rot = rotates(f) && f.rot ? ' transform="rotate(' + mod(f.rot, 360) + " " + r1(cx) + " " + r1(cy) + ')"' : "";
    if (f.fill === "half") {
      var half = f.shape === "square"
        ? '<rect x="' + r1(cx) + '" y="' + r1(cy - r * 0.82) + '" width="' + r1(r * 0.82) + '" height="' + r1(r * 1.64) + '"'
        : '<path d="M' + r1(cx) + "," + r1(cy - r) + " A" + r1(r) + "," + r1(r) + " 0 0 1 " + r1(cx) + "," + r1(cy + r) + ' Z"';
      s += "<g" + rot + ">" + half + ' fill="' + c + '"/>' + outline(f.shape, cx, cy, r) + ' fill="none" stroke="' + c + '" stroke-width="' + r1(sw) + '"/></g>';
      return s;
    }
    var fill = f.fill === "empty" ? "none" : c;
    return "<g" + rot + ">" + outline(f.shape, cx, cy, r) + ' fill="' + fill + '" stroke="' + c + '" stroke-width="' + r1(sw) + '" stroke-linejoin="round"/></g>';
  }
  var LAYOUT = {
    1: [[0, 0]], 2: [[-0.5, 0], [0.5, 0]], 3: [[0, -0.48], [-0.5, 0.4], [0.5, 0.4]],
    4: [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]],
    5: [[-0.55, -0.55], [0.55, -0.55], [0, 0], [-0.55, 0.55], [0.55, 0.55]],
    6: [[-0.6, -0.45], [0, -0.45], [0.6, -0.45], [-0.6, 0.45], [0, 0.45], [0.6, 0.45]]
  };
  var CSCALE = { 1: 1, 2: 0.42, 3: 0.4, 4: 0.38, 5: 0.3, 6: 0.27 };
  var SIZE = { l: 1, m: 0.75, s: 0.5 };
  function drawFig(f, cx, cy, R) {
    var n = Math.min(6, Math.max(1, f.count || 1)), r = R * SIZE[f.size] * CSCALE[n];
    return LAYOUT[n].map(function (p) { return one(f, cx + p[0] * R, cy + p[1] * R, r); }).join("");
  }
  function svg(w, h, body, label) {
    return '<svg viewBox="0 0 ' + r1(w) + " " + r1(h) + '" xmlns="http://www.w3.org/2000/svg" role="img"' + (label ? ' aria-label="' + label + '"' : "") + ">" + body + "</svg>";
  }
  function frame(x, y, w, h, hi) {
    return '<rect x="' + r1(x + 3) + '" y="' + r1(y + 3) + '" width="' + r1(w - 6) + '" height="' + r1(h - 6) + '" rx="12" fill="' + CELL + '" stroke="' + (hi ? "#FFD166" : FRAME) + '" stroke-width="' + (hi ? 3 : 2) + '"' + (hi ? ' stroke-dasharray="7 5"' : "") + "/>";
  }
  function qmark(cx, cy, s) {
    return '<text x="' + r1(cx) + '" y="' + r1(cy + s * 0.36) + '" text-anchor="middle" font-size="' + s + '" font-weight="800" fill="#FFD166">?</text>';
  }
  function label(x, y, t, s, color) {
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" text-anchor="middle" font-size="' + (s || 30) + '" font-weight="800" fill="' + (color || TEXT) + '">' + t + "</text>";
  }
  function figSvg(f) { return svg(100, 100, drawFig(f, 50, 50, 36)); }
  function textSvg(t) { return svg(120, 70, label(60, 47, t, t.length > 4 ? 26 : 34)); }
  /* yan yana kutular; q: soru işaretli kutunun sırası */
  function rowSvg(items, q) {
    var body = items.map(function (f, i) {
      return frame(i * 100, 0, 100, 100, i === q) + (i === q ? qmark(i * 100 + 50, 50, 52) : drawFig(f, i * 100 + 50, 50, 34));
    }).join("");
    return svg(items.length * 100, 100, body);
  }
  function numRowSvg(nums, q) {
    var body = nums.map(function (n, i) {
      var cx = i * 100 + 50;
      return '<circle cx="' + cx + '" cy="50" r="40" fill="' + (i === q ? CELL : "#1E2750") + '" stroke="' + (i === q ? "#FFD166" : "#6FC8FF") + '" stroke-width="3"' + (i === q ? ' stroke-dasharray="7 5"' : "") + "/>" +
        (i === q ? qmark(cx, 50, 46) : label(cx, 61, String(n), String(n).length > 2 ? 28 : 34));
    }).join("");
    return svg(nums.length * 100, 100, body);
  }
  function arrowSvg(x, y) {
    return '<path d="M' + (x - 22) + "," + y + " H" + (x + 14) + " M" + (x + 4) + "," + (y - 11) + " L" + (x + 16) + "," + y + " L" + (x + 4) + "," + (y + 11) + '" fill="none" stroke="#A3AACD" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  /* ---------------- çeldirici ---------------- */
  function mutate(rng, f) {
    var k = pick(rng, f.shape === "arrow" ? ["color", "rot", "fill"] : ["color", "shape", "fill", "size"]);
    if (k === "color") return with_(f, { color: pick(rng, CNAMES.filter(function (c) { return c !== f.color; })) });
    if (k === "shape") return with_(f, { shape: pick(rng, SHAPES.filter(function (s) { return s !== f.shape; })), fill: f.fill === "half" && !/circle|square/.test(f.shape) ? "solid" : f.fill });
    if (k === "rot") return with_(f, { rot: f.rot + pick(rng, [45, 90, 135, 180, 225, 270, 315]) });
    if (k === "size") return with_(f, { size: f.size === "l" ? "s" : "l" });
    return with_(f, { fill: f.fill === "solid" ? "empty" : "solid" });
  }
  /* cevap + aday çeldiriciler → 4 farklı seçenek (karışık) */
  function choices(rng, ans, cands) {
    var seen = {}, list = [ans];
    seen[key(ans)] = 1;
    cands.forEach(function (c) { if (list.length < 4 && c && !seen[key(c)]) { seen[key(c)] = 1; list.push(c); } });
    var guard = 0;
    while (list.length < 4 && guard++ < 200) { var m = mutate(rng, pick(rng, list)); if (!seen[key(m)]) { seen[key(m)] = 1; list.push(m); } }
    var order = shuffle(rng, [0, 1, 2, 3]);
    var opts = order.map(function (i) { return list[i]; });
    return { options: opts.map(figSvg), keys: opts.map(key), answer: order.indexOf(0) };
  }
  function numChoices(rng, ans, cands) {
    var list = [ans], seen = {}; seen[ans] = 1;
    cands.forEach(function (c) { if (list.length < 4 && c != null && c >= 0 && !seen[c]) { seen[c] = 1; list.push(c); } });
    var d = 1;
    while (list.length < 4) { var c = ans + (d % 2 ? 1 : -1) * Math.ceil(d / 2) * 2; d++; if (c >= 0 && !seen[c]) { seen[c] = 1; list.push(c); } }
    var order = shuffle(rng, [0, 1, 2, 3]), opts = order.map(function (i) { return list[i]; });
    return { options: opts.map(function (n) { return textSvg(String(n)); }), keys: opts.map(String), answer: order.indexOf(0), values: opts };
  }
  function distinctColors(rng, n) { return sample(rng, CNAMES, n); }
  function distinctShapes(rng, n) { return sample(rng, SHAPES, n); }

  /* ---------------- 1. örüntü ---------------- */
  function oruntu(rng, level) {
    var kinds = level === 1 ? ["cycle2", "count"] : level === 2 ? ["cycle3", "rot90", "count"] : ["rot45", "double", "cycle3"];
    var kind = pick(rng, kinds), seq = [], ans, cands = [], why;
    if (kind === "cycle2" || kind === "cycle3") {
      var k = kind === "cycle2" ? 2 : 3, sh = distinctShapes(rng, k), co = distinctColors(rng, k);
      var cyc = sh.map(function (s, i) { return fig({ shape: s, color: co[i], fill: level === 3 && i === 1 ? "empty" : "solid" }); });
      for (var i = 0; i < 6; i++) seq.push(cyc[i % k]);
      ans = seq[5];
      cands = cyc.filter(function (c) { return c !== ans; }).concat([with_(ans, { color: co[0] === ans.color ? co[1] : co[0] }), with_(ans, { fill: ans.fill === "solid" ? "empty" : "solid" })]);
      why = k + " şekil sırayla tekrar ediyor.";
    } else if (kind === "count") {
      var up = rng() < 0.6, base = fig({ shape: pick(rng, ["circle", "star", "square", "triangle"]), color: pick(rng, CNAMES) });
      for (var j = 0; j < 6; j++) seq.push(with_(base, { count: up ? j + 1 : 6 - j }));
      ans = seq[5];
      cands = [with_(ans, { count: up ? 5 : 2 }), with_(ans, { count: up ? 4 : 3 }), mutate(rng, ans)];
      why = up ? "Her adımda bir tane artıyor." : "Her adımda bir tane azalıyor.";
    } else if (kind === "rot90" || kind === "rot45") {
      var step = kind === "rot90" ? 90 : pick(rng, [45, 135]), cw = rng() < 0.5 ? 1 : -1, r0 = pick(rng, [0, 45, 90, 180, 270]);
      var a = fig({ shape: "arrow", color: pick(rng, CNAMES) });
      for (var m = 0; m < 6; m++) seq.push(with_(a, { rot: r0 + cw * step * m }));
      ans = seq[5];
      cands = [with_(ans, { rot: ans.rot + 180 }), with_(ans, { rot: ans.rot + cw * step }), seq[4], with_(ans, { rot: ans.rot - cw * 90 })];
      why = "Ok her adımda " + (step === 90 ? "çeyrek tur" : step === 45 ? "sekizde bir tur" : "sekizde üç tur") + (cw > 0 ? " saat yönünde" : " saatin tersine") + " dönüyor.";
    } else {
      var S = distinctShapes(rng, 2), C = distinctColors(rng, 3);
      for (var n = 0; n < 6; n++) seq.push(fig({ shape: S[n % 2], color: C[n % 3] }));
      ans = seq[5];
      cands = [fig({ shape: S[1], color: C[0] }), fig({ shape: S[0], color: C[2] }), fig({ shape: S[1], color: C[1] })];
      why = "Şekil 2'li, renk 3'lü düzenle tekrar ediyor.";
    }
    var ch = choices(rng, ans, cands);
    return finish("oruntu", level, "Sıra bir kurala göre gidiyor. Soru işaretinin yerine hangisi gelmeli?", rowSvg(seq.slice(0, 5).concat([null]), 5), ch, why);
  }

  /* ---------------- 2. tablo (3x3 matris) ---------------- */
  function gridSvg(cells, q) {
    var body = "";
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      var i = r * 3 + c;
      body += frame(c * 100, r * 100, 100, 100, i === q) + (i === q ? qmark(c * 100 + 50, r * 100 + 50, 52) : drawFig(cells[i], c * 100 + 50, r * 100 + 50, 33));
    }
    return svg(300, 300, body);
  }
  function matris(rng, level) {
    var S = distinctShapes(rng, 3), C = distinctColors(rng, 3), cells = [], why, mode;
    mode = level === 1 ? pick(rng, ["rowcol", "count"]) : level === 2 ? pick(rng, ["latin", "count"]) : "latin2";
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      if (mode === "rowcol") cells.push(fig({ shape: S[r], color: C[c] }));
      else if (mode === "count") cells.push(fig({ shape: S[r], color: C[r], count: c + 1 }));
      else if (mode === "latin") cells.push(fig({ shape: S[(r + c) % 3], color: C[c] }));
      else cells.push(fig({ shape: S[(r + c) % 3], color: C[(r + 2 * c) % 3] }));
    }
    var q = level === 1 ? 8 : int(rng, 0, 8), ans = cells[q], cands = [];
    if (mode === "count") cands = [with_(ans, { count: mod(ans.count, 3) + 1 }), with_(ans, { count: mod(ans.count + 1, 3) + 1 }), with_(ans, { shape: S[(S.indexOf(ans.shape) + 1) % 3] })];
    else cands = [with_(ans, { color: C[(C.indexOf(ans.color) + 1) % 3] }), with_(ans, { shape: S[(S.indexOf(ans.shape) + 1) % 3] }), with_(ans, { color: C[(C.indexOf(ans.color) + 2) % 3], shape: S[(S.indexOf(ans.shape) + 2) % 3] })];
    why = mode === "rowcol" ? "Her satırda şekil, her sütunda renk aynı." :
      mode === "count" ? "Her satırda şekil aynı, sağa doğru sayı bir artıyor." :
      mode === "latin" ? "Her satırda üç şekil birer kez var; her sütunda renk aynı." :
      "Her satırda ve her sütunda her şekil ve her renk birer kez var.";
    return finish("matris", level, "Tablodaki şekiller bir kurala göre dizilmiş. Boş kutuya hangisi gelmeli?", gridSvg(cells, q), choices(rng, ans, cands), why);
  }

  /* ---------------- 3. şekil benzetme (A:B = C:?) ---------------- */
  function analoji(rng, level) {
    var T = level === 1 ? ["color", "fill", "size", "shape"] : level === 2 ? ["rot", "count", "shape", "color"] : ["color+fill", "rot", "shape+size"];
    var t = pick(rng, T), A, B, Cf, ans, cands, why;
    var sh = distinctShapes(rng, 3), co = distinctColors(rng, 3);
    function apply(f, t, ref) {
      var g = fig(f);
      t.split("+").forEach(function (p) {
        if (p === "color") g.color = ref.to.color;
        if (p === "fill") g.fill = g.fill === "solid" ? "empty" : "solid";
        if (p === "size") g.size = g.size === "l" ? "s" : "l";
        if (p === "shape") g.shape = ref.to.shape;
        if (p === "rot") g.rot = g.rot + ref.dr;
        if (p === "count") g.count = g.count + ref.dc;
      });
      return g;
    }
    var ref = {};
    if (t === "rot") {
      ref.dr = pick(rng, level === 3 ? [45, 135, -45] : [90, 180, -90]);
      A = fig({ shape: "arrow", color: co[0], rot: pick(rng, [0, 90, 180, 270]) });
      Cf = fig({ shape: "arrow", color: co[1], rot: A.rot + pick(rng, [90, 180, 270]) });
    } else if (t === "count") {
      ref.dc = pick(rng, [1, 2]);
      A = fig({ shape: sh[0], color: co[0], count: int(rng, 1, 2) });
      Cf = fig({ shape: sh[1], color: co[1], count: int(rng, 1, 6 - ref.dc) });
      if (Cf.count === A.count) Cf.count = A.count === 1 ? 2 : 1;
    } else {
      A = fig({ shape: sh[0], color: co[0], fill: rng() < 0.7 ? "solid" : "empty", size: "l" });
      ref.to = { color: co[2], shape: sh[2] };
      Cf = fig({ shape: sh[1], color: t.indexOf("color") >= 0 ? co[0] : co[1], fill: A.fill, size: "l" });
      if (t.indexOf("shape") >= 0) { Cf.shape = sh[0]; Cf.color = co[1]; Cf.fill = A.fill === "solid" ? "empty" : "solid"; }
    }
    B = apply(A, t, ref);
    ans = apply(Cf, t, ref);
    cands = [Cf, with_(ans, { color: ans.color === co[1] ? co[0] : co[1] }), mutate(rng, ans)];
    if (t === "rot") cands = [Cf, with_(ans, { rot: ans.rot + 180 }), with_(ans, { rot: Cf.rot - ref.dr }), with_(ans, { color: co[0] })];
    if (t === "count") cands = [Cf, with_(ans, { count: ans.count - 1 }), with_(ans, { count: Math.min(6, ans.count + 1) }), with_(ans, { color: co[0] })];
    if (t === "size") cands = [Cf, with_(ans, { color: co[2] }), with_(Cf, { fill: Cf.fill === "solid" ? "empty" : "solid" })];
    if (t === "fill") cands = [Cf, with_(ans, { size: "s" }), with_(ans, { color: co[2] })];
    why = {
      color: "Renk değişiyor, şekil aynı kalıyor.", fill: "İçi dolu olan boşalıyor (ya da boş olan doluyor).", size: "Şekil küçülüyor (ya da büyüyor).",
      shape: "Şekil değişiyor, renk ve doluluk aynı kalıyor.", rot: "Ok aynı miktarda dönüyor.", count: "Sayı aynı miktarda artıyor.",
      "color+fill": "Hem renk değişiyor hem içi boşalıyor ya da doluyor.", "shape+size": "Hem şekil değişiyor hem boyut değişiyor."
    }[t];
    var body = frame(0, 0, 100, 100) + drawFig(A, 50, 50, 34) + arrowSvg(122, 50) + frame(145, 0, 100, 100) + drawFig(B, 195, 50, 34) +
      '<line x1="266" y1="14" x2="266" y2="86" stroke="' + FRAME + '" stroke-width="3" stroke-linecap="round"/>' +
      frame(287, 0, 100, 100) + drawFig(Cf, 337, 50, 34) + arrowSvg(409, 50) + frame(432, 0, 100, 100, true) + qmark(482, 50, 52);
    return finish("analoji", level, "Birinci şekil ikinciye nasıl dönüştüyse, üçüncü şekil de öyle dönüşmeli. Soru işaretinin yerine hangisi gelmeli?", svg(532, 100, body), choices(rng, ans, cands), why);
  }

  /* ---------------- 4. farklı olanı bul ---------------- */
  function farkli(rng, level) {
    var props = level === 1 ? ["shape", "color", "fill"] : level === 2 ? ["rot", "count", "fill", "shape"] : ["rot", "count", "size"];
    var p = pick(rng, props), items = [], sh = distinctShapes(rng, 4), co = distinctColors(rng, 4), why;
    for (var i = 0; i < 4; i++) items.push(fig({ shape: sh[i], color: co[i] }));
    var odd = int(rng, 0, 3);
    if (p === "shape") { var s2 = distinctShapes(rng, 2); items.forEach(function (f, i) { f.shape = i === odd ? s2[1] : s2[0]; }); why = "Üçü aynı şekil, biri farklı."; }
    if (p === "color") { var c2 = distinctColors(rng, 2); items.forEach(function (f, i) { f.color = i === odd ? c2[1] : c2[0]; }); why = "Üçü aynı renk, biri farklı."; }
    if (p === "fill") { items.forEach(function (f, i) { f.fill = i === odd ? "empty" : "solid"; }); if (rng() < 0.5) items.forEach(function (f) { f.fill = f.fill === "solid" ? "empty" : "solid"; }); why = "Doluluğu farklı olan tek şekil o."; }
    if (p === "size") { items.forEach(function (f, i) { f.size = i === odd ? "s" : "l"; }); why = "Boyutu farklı olan tek şekil o."; }
    if (p === "count") { var n = int(rng, 2, 4), n2 = n + pick(rng, [-1, 1]); items.forEach(function (f, i) { f.count = i === odd ? n2 : n; }); why = "Diğerlerinde " + n + " tane var, onda " + n2 + "."; }
    if (p === "rot") {
      var r0 = pick(rng, [0, 90, 180, 270]), d = pick(rng, level === 3 ? [45, 90, 135, 180] : [90, 180]);
      items.forEach(function (f, i) { f.shape = "arrow"; f.rot = i === odd ? r0 + d : r0; });
      why = "Üç ok aynı yöne bakıyor, biri başka yöne.";
    }
    var keys = items.map(key);
    return finish("farkli", level, "Hangisi diğerlerinden farklı?", null,
      { options: items.map(figSvg), keys: keys, answer: odd }, why);
  }

  /* ---------------- 5. sayı dizisi ---------------- */
  function sayi(rng, level) {
    var kinds = level === 1 ? ["add", "sub"] : level === 2 ? ["double", "alt", "add"] : ["grow", "altsub", "double"];
    var kind = pick(rng, kinds), s = [], why, wrong = [];
    for (var tries = 0; tries < 50; tries++) {
      s = [];
      if (kind === "add") { var k = int(rng, 2, level === 1 ? 5 : 9), a = int(rng, 1, 12); for (var i = 0; i < 6; i++) s.push(a + i * k); why = "Her sayı " + k + " artıyor."; wrong = [s[5] + 1, s[5] - 1, s[4] + k + k]; }
      if (kind === "sub") { var k2 = int(rng, 2, 5), a2 = int(rng, 6 * k2, 6 * k2 + 20); for (var j = 0; j < 6; j++) s.push(a2 - j * k2); why = "Her sayı " + k2 + " azalıyor."; wrong = [s[5] + 1, s[5] - 1, s[4] + k2]; }
      if (kind === "double") { var a3 = int(rng, 1, 3); for (var m = 0; m < 6; m++) s.push(a3 * Math.pow(2, m)); why = "Her sayı bir öncekinin 2 katı."; wrong = [s[4] + (s[4] - s[3]), s[5] - 2, s[5] + 2]; }
      if (kind === "alt") { var p = int(rng, 2, 6), q = int(rng, 1, 4), a4 = int(rng, 1, 10); s.push(a4); for (var n = 1; n < 6; n++) s.push(s[n - 1] + (n % 2 ? p : q)); why = "Sırayla bir +" + p + ", bir +" + q + "."; wrong = [s[4] + p, s[4] + p + q, s[5] + 1]; }
      if (kind === "grow") { var a5 = int(rng, 1, 10); s.push(a5); for (var g = 1; g < 6; g++) s.push(s[g - 1] + g); why = "Artış her adımda bir fazla: +1, +2, +3, +4, +5."; wrong = [s[4] + 4, s[4] + 6, s[5] + 1]; }
      if (kind === "altsub") { var u = int(rng, 4, 8), v = int(rng, 1, u - 2), a6 = int(rng, 5, 20); s.push(a6); for (var h = 1; h < 6; h++) s.push(s[h - 1] + (h % 2 ? u : -v)); why = "Sırayla bir +" + u + ", bir -" + v + "."; wrong = [s[4] + u, s[4] - v - 2, s[5] + v]; }
      if (s.every(function (x) { return x >= 0 && x <= 100; })) break;
    }
    var ch = numChoices(rng, s[5], wrong);
    return finish("sayi", level, "Sayılar bir kurala göre ilerliyor. Soru işaretinin yerine hangi sayı gelmeli?", numRowSvg(s.slice(0, 5).concat([null]), 5), ch, why);
  }

  /* ---------------- 6. şifre çözme ---------------- */
  function kodlama(rng, level) {
    var sh = distinctShapes(rng, 3), co = distinctColors(rng, 3), syms = sh.map(function (s, i) { return fig({ shape: s, color: co[i] }); });
    var vals = sample(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9], 3), body = "", ask, ans, why, ch;
    function keyRow(y, list) {   // şekil = sayı anahtarı
      return list.map(function (it, i) { var x = 20 + i * 165; return frame(x, y, 70, 70) + drawFig(it.f, x + 35, y + 35, 22) + label(x + 95, y + 46, "=", 28, "#A3AACD") + label(x + 130, y + 47, it.t, 30); }).join("");
    }
    if (level === 1) {
      var idx = [0, 1, 2], code = shuffle(rng, idx);
      body = keyRow(0, syms.map(function (f, i) { return { f: f, t: String(vals[i]) }; }));
      body += code.map(function (c, i) { var x = 105 + i * 100; return frame(x, 100, 90, 90) + drawFig(syms[c], x + 45, 145, 30); }).join("") + label(420, 158, "= ?", 34, "#FFD166");
      var digits = code.map(function (c) { return vals[c]; }), sAns = digits.join("");
      var w1 = [digits[1], digits[0], digits[2]].join(""), w2 = digits.slice().reverse().join(""), w3 = [digits[0], digits[2], digits[1]].join("");
      var list = [sAns], seen = {}; seen[sAns] = 1;
      [w1, w2, w3, [digits[2], digits[0], digits[1]].join("")].forEach(function (w) { if (list.length < 4 && !seen[w]) { seen[w] = 1; list.push(w); } });
      var order = shuffle(rng, [0, 1, 2, 3]), opts = order.map(function (i) { return list[i]; });
      ch = { options: opts.map(textSvg), keys: opts, answer: order.indexOf(0) };
      ask = "Her şeklin bir rakamı var. Alttaki şifre hangi sayıyı gösteriyor?";
      why = "Şekilleri soldan sağa sırayla rakama çevir: " + sAns + ".";
      return finish("kodlama", level, ask, svg(500, 192, body), ch, why);
    }
    if (level === 2) {
      body = keyRow(0, syms.map(function (f, i) { return { f: f, t: String(vals[i]) }; }));
      var pickI = [int(rng, 0, 2), int(rng, 0, 2), int(rng, 0, 2)];
      ans = vals[pickI[0]] + vals[pickI[1]] + vals[pickI[2]];
      body += pickI.map(function (c, i) { var x = 40 + i * 120; return frame(x, 100, 80, 80) + drawFig(syms[c], x + 40, 140, 26) + (i < 2 ? label(x + 100, 152, "+", 34, "#A3AACD") : ""); }).join("") + label(420, 152, "= ?", 34, "#FFD166");
      ask = "Her şeklin bir değeri var. Toplam kaç eder?";
      why = "Değerleri topla: " + pickI.map(function (c) { return vals[c]; }).join(" + ") + " = " + ans + ".";
      ch = numChoices(rng, ans, [ans + 1, ans - 1, vals[pickI[0]] + vals[pickI[1]], ans + 2]);
      return finish("kodlama", level, ask, svg(500, 182, body), ch, why);
    }
    /* seviye 3: terazi, bir şekil ötekinin kaç katı */
    var a = int(rng, 2, 4), k = int(rng, 2, 3), b = a * k;
    body = frame(20, 0, 70, 70) + drawFig(syms[0], 55, 35, 22) + label(115, 46, "=", 28, "#A3AACD") + label(150, 47, String(a), 30) +
      frame(200, 0, 70, 70) + drawFig(syms[1], 235, 35, 22) + label(295, 46, "=", 28, "#A3AACD");
    for (var i = 0; i < k; i++) body += drawFig(syms[0], 330 + i * 46, 35, 18);
    var nB = int(rng, 1, 2), nA = int(rng, 1, 2);
    var parts = []; for (var j = 0; j < nB; j++) parts.push(1); for (var m = 0; m < nA; m++) parts.push(0);
    parts = shuffle(rng, parts);
    ans = nB * b + nA * a;
    body += parts.map(function (c, i) { var x = 30 + i * 105; return frame(x, 100, 74, 74) + drawFig(syms[c], x + 37, 137, 24) + (i < parts.length - 1 ? label(x + 89, 150, "+", 30, "#A3AACD") : ""); }).join("") + label(30 + (parts.length - 1) * 105 + 112, 150, "= ?", 32, "#FFD166");
    ask = "İlk satıra bak: bir şeklin değeri belli, diğeri onun kaç tanesine eşit. Aşağıdaki toplam kaç eder?";
    why = "İkinci şekil " + k + " tane birinci şekil eder, yani " + b + ". Toplam: " + ans + ".";
    ch = numChoices(rng, ans, [nB * k + nA * a, nB * a + nA * a, ans + a, ans - 1]);
    return finish("kodlama", level, ask, svg(Math.max(500, 30 + (parts.length - 1) * 105 + 150), 180, body), ch, why);
  }

  /* ---------------- 7. ayna ve su yansıması ---------------- */
  function patSvg(g, n, x, y, size) {
    var c = size / n, s = '<rect x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" rx="8" fill="' + CELL + '" stroke="' + FRAME + '" stroke-width="2"/>';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) {
      var v = g[r * n + k];
      s += '<rect x="' + r1(x + k * c + 2) + '" y="' + r1(y + r * c + 2) + '" width="' + r1(c - 4) + '" height="' + r1(c - 4) + '" rx="4" fill="' + (v ? COLORS[v] : "#1A2246") + '"/>';
    }
    return s;
  }
  function flipH(g, n) { var o = []; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) o.push(g[r * n + (n - 1 - c)]); return o; }
  function flipV(g, n) { var o = []; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) o.push(g[(n - 1 - r) * n + c]); return o; }
  function gkey(g) { return g.map(function (v) { return v || "."; }).join(""); }
  function ayna(rng, level) {
    var n = level === 1 ? 3 : 4, water = level === 3 && rng() < 0.5, g, cand, ans, ok = false;
    var cols = distinctColors(rng, level === 1 ? 1 : 2);
    for (var t = 0; t < 300 && !ok; t++) {
      g = []; for (var i = 0; i < n * n; i++) g.push(null);
      var cells = sample(rng, g.map(function (_, i) { return i; }), level === 1 ? 4 : int(rng, 5, 7));
      cells.forEach(function (c, i) { g[c] = cols[i % cols.length]; });
      ans = water ? flipV(g, n) : flipH(g, n);
      var moved = ans.slice(), from = cells.map(function (c) { return water ? (n - 1 - Math.floor(c / n)) * n + c % n : Math.floor(c / n) * n + (n - 1 - c % n); })[0];
      var empties = moved.map(function (v, i) { return v ? -1 : i; }).filter(function (i) { return i >= 0; });
      var to = pick(rng, empties); moved[to] = moved[from]; moved[from] = null;
      cand = [g, water ? flipH(g, n) : flipV(g, n), flipH(flipV(g, n), n), moved];
      var keys = [ans].concat(cand).map(gkey), uniq = {};
      keys.forEach(function (k) { uniq[k] = 1; });
      ok = Object.keys(uniq).length === 5;
    }
    var list = [ans, cand[0], cand[1], level === 1 ? cand[3] : pick(rng, [cand[2], cand[3]])];
    var order = shuffle(rng, [0, 1, 2, 3]), opts = order.map(function (i) { return list[i]; });
    var stem;
    if (water) {
      stem = svg(200, 330, patSvg(g, n, 25, 0, 150) +
        '<rect x="0" y="162" width="200" height="8" rx="4" fill="#6FC8FF" opacity=".8"/>' +
        '<rect x="25" y="180" width="150" height="150" rx="8" fill="none" stroke="#FFD166" stroke-width="3" stroke-dasharray="7 5"/>' + qmark(100, 255, 60));
    } else {
      stem = svg(340, 150, patSvg(g, n, 0, 0, 150) +
        '<rect x="164" y="-4" width="10" height="158" rx="5" fill="#B9E6FF"/><rect x="167" y="-4" width="3" height="158" fill="#fff" opacity=".7"/>' +
        '<rect x="188" y="0" width="150" height="150" rx="8" fill="none" stroke="#FFD166" stroke-width="3" stroke-dasharray="7 5"/>' + qmark(263, 75, 60));
    }
    return finish("ayna", level,
      water ? "Şekil suya yansıyor. Sudaki görüntüsü hangisi?" : "Şekil aynaya tutuluyor. Aynadaki görüntüsü hangisi?",
      stem, { options: opts.map(function (o) { return svg(150, 150, patSvg(o, n, 0, 0, 150)); }), keys: opts.map(gkey), answer: order.indexOf(0) },
      water ? "Su yansımasında üst alta geçer, sağ ile sol değişmez." : "Aynada sağ ile sol yer değiştirir, üst ve alt değişmez.");
  }

  /* ---------------- 8. küp sayma (izometrik) ---------------- */
  function heights(rng, W, D, maxH) {
    /* arkadan öne ve soldan sağa yükseklik artmaz: her sütunun üstü görünür */
    var h = [];
    for (var y = 0; y < D; y++) {
      h[y] = [];
      for (var x = 0; x < W; x++) {
        var lim = maxH;
        if (x > 0) lim = Math.min(lim, h[y][x - 1]);
        if (y > 0) lim = Math.min(lim, h[y - 1][x]);
        h[y][x] = x === 0 && y === 0 ? int(rng, 2, maxH) : int(rng, Math.max(y === D - 1 && x === 0 ? 1 : 0, Math.ceil(lim / 2)), lim);
      }
    }
    return h;
  }
  function cubesSvg(h, W, D) {
    var a = 30, cw = a * 0.866, chh = a * 0.5, list = [];
    for (var y = 0; y < D; y++) for (var x = 0; x < W; x++) for (var z = 0; z < h[y][x]; z++) list.push([x, y, z]);
    list.sort(function (p, q) { return (p[0] + p[1] + p[2]) - (q[0] + q[1] + q[2]) || p[2] - q[2]; });
    function P(X, Y, Z) { return [(X - Y) * cw, (X + Y) * chh - Z * a]; }
    var polys = [], minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    list.forEach(function (c) {
      var x = c[0], y = c[1], z = c[2];
      var top = [P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)];
      var right = [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)];
      var left = [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)];
      [[top, "#9FD8FF"], [left, "#4F8FD0"], [right, "#2F5E9E"]].forEach(function (f) {
        f[0].forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
        polys.push([f[0], f[1]]);
      });
    });
    var pad = 10, body = polys.map(function (p) {
      return '<polygon points="' + pts(p[0].map(function (q) { return [q[0] - minX + pad, q[1] - minY + pad]; })) + '" fill="' + p[1] + '" stroke="#0A0F24" stroke-width="2" stroke-linejoin="round"/>';
    }).join("");
    return svg(maxX - minX + 2 * pad, maxY - minY + 2 * pad, body);
  }
  function kup(rng, level) {
    var W, D, maxH;
    if (level === 1) { W = 3; D = 1; maxH = 3; } else if (level === 2) { W = pick(rng, [2, 3]); D = 2; maxH = 3; } else { W = 3; D = 2; maxH = 4; }
    var h, total = 0, hidden = 0;
    for (var t = 0; t < 100; t++) {
      h = heights(rng, W, D, maxH); total = 0;
      h.forEach(function (row) { row.forEach(function (v) { total += v; }); });
      if (total >= (level === 1 ? 4 : 6) && total <= (level === 3 ? 20 : 14)) break;
    }
    /* önden yalnız üst yüzü görünen sütunlarda alttaki küpler gizli */
    var tops = 0; h.forEach(function (row) { row.forEach(function (v) { if (v) tops++; }); });
    hidden = total - tops;
    var ch = numChoices(rng, total, [total - 1, total + 1, tops + (D > 1 ? h[D - 1].reduce(function (a, b) { return a + b; }, 0) : 0), total + 2]);
    return finish("kup", level, "Bu yapıda kaç küp var? Arkadaki ve alttaki görünmeyen küpleri de say.", cubesSvg(h, W, D), ch,
      "Her sütunun yüksekliğini topla: " + h.map(function (r) { return r.filter(Boolean).join(" + "); }).filter(Boolean).join(" + ") + " = " + total + ".");
  }

  /* ---------------- 9. küp çevirme (dönen küp dizisi) ----------------
     Hazırlık kaynaklarında anlatılan biçim: yan yana beş kutuda aynı küp her adımda aynı yöne çeyrek tur döner
     (topaç gibi dikey eksende ya da takla atarak), kutulardan biri soru işaretli. Yüzler düz renk (sembol yok).
     Çeldiriciler: ayna görüntüsü (sol ile sağ yer değiştirmiş), karşılıklı iki rengin birlikte görünmesi, başka kutunun kopyası.
     Cevabın tek olduğu kupCevirCoz ile denetlenir: 24 olası adım dönmesinden görünen kutulara uyan her biri
     soru kutusu için aynı görünümü vermeli ve o görünümün her rengi kutulardan okunabilmeli. */
  var KRENK = { kirmizi: "#F0483E", sari: "#FFD23F", mavi: "#2F8FEA", yesil: "#34C759", mor: "#A35BE0", turuncu: "#FF8C1A", pembe: "#FF6FB5" };
  var KRENK_AD = { kirmizi: "kırmızı", sari: "sarı", mavi: "mavi", yesil: "yeşil", mor: "mor", turuncu: "turuncu", pembe: "pembe" };
  var KC_KURAL = {
    topacSag: function (g) { return "Üst yüz hep " + KRENK_AD[g.U] + ": küp topaç gibi dönüyor, renkler soldan sağa kayıyor."; },
    topacSol: function (g) { return "Üst yüz hep " + KRENK_AD[g.U] + ": küp topaç gibi dönüyor, renkler sağdan sola kayıyor."; },
    taklaSagaUst: function (g) { return "Sol yüz hep " + KRENK_AD[g.F] + ": küp takla atıyor, sağdaki renk üste çıkıyor."; },
    taklaUstSag: function (g) { return "Sol yüz hep " + KRENK_AD[g.F] + ": küp takla atıyor, üstteki renk sağa iniyor."; },
    taklaUstSol: function (g) { return "Sağ yüz hep " + KRENK_AD[g.R] + ": küp takla atıyor, üstteki renk sola iniyor."; },
    taklaSolUst: function (g) { return "Sağ yüz hep " + KRENK_AD[g.R] + ": küp takla atıyor, soldaki renk üste çıkıyor."; }
  };
  function kcKey(g) { return g.U + "-" + g.F + "-" + g.R; }
  /* Küpün R duruşundaki renkli görünümü: { U, F, R } renk adları */
  function kcGorunum(renk, R) {
    var v = K3.gorunum(R);
    return { U: renk[v.U.yuz], F: renk[v.F.yuz], R: renk[v.R.yuz] };
  }
  function kcSvg(g, a) {
    return svg(100, 100, K3.izoKup(50, 50, a || 38, { U: { renk: KRENK[g.U] }, F: { renk: KRENK[g.F] }, R: { renk: KRENK[g.R] } }));
  }
  /* kutular: 5 görünüm (soru kutusu null). Dönen: { tek, gorunum, kurallar } */
  function kupCevirCoz(kutular, q) {
    var tahmin = {}, kurallar = 0, belirsiz = false;
    K3.DONMELER.forEach(function (Q) {
      var govde = {}, kim = {}, ok = true;
      for (var k = 0; k < kutular.length && ok; k++) {
        if (k === q || !kutular[k]) continue;
        var Rk = K3.us(Q, k);
        K3.GORUNEN.forEach(function (P) {
          var b = K3.govdeYuzu(Rk, P), c = kutular[k][P];
          if (govde[b] !== undefined && govde[b] !== c) ok = false;
          if (kim[c] !== undefined && kim[c] !== b) ok = false;
          govde[b] = c; kim[c] = b;
        });
      }
      if (!ok) return;
      kurallar++;
      var Rq = K3.us(Q, q), g = {};
      K3.GORUNEN.forEach(function (P) { var b = K3.govdeYuzu(Rq, P); if (govde[b] === undefined) belirsiz = true; g[P] = govde[b]; });
      tahmin[kcKey(g)] = g;
    });
    var ks = Object.keys(tahmin);
    return { tek: !belirsiz && ks.length === 1, gorunum: ks.length === 1 ? tahmin[ks[0]] : null, kurallar: kurallar };
  }
  function kupCevir(rng, level) {
    var kurallar = level === 1 ? ["topacSag", "topacSol"] : Object.keys(KC_KURAL);
    var yerler = level === 1 ? [2] : level === 2 ? [1, 2, 3] : [0, 4, 1, 3];
    for (var t = 0; t < 400; t++) {
      var renkAd = sample(rng, Object.keys(KRENK), 6), renk = {};
      K3.YUZLER.forEach(function (y, i) { renk[y] = renkAd[i]; });
      var R0 = pick(rng, K3.DONMELER), kural = pick(rng, kurallar), Q = K3.HAMLE[kural];
      var dizi = [], R = R0;
      for (var k = 0; k < 5; k++) { dizi.push(kcGorunum(renk, R)); R = K3.carp(Q, R); }
      var q = level === 3 && t < 200 ? pick(rng, yerler.slice(0, 2)) : pick(rng, yerler);
      var goster = dizi.map(function (g, i) { return i === q ? null : g; });
      var coz = kupCevirCoz(goster, q);
      if (!coz.tek || kcKey(coz.gorunum) !== kcKey(dizi[q])) continue;
      var ans = dizi[q], Rq = K3.carp(K3.us(Q, q), R0), adaylar = [];
      adaylar.push({ U: ans.U, F: ans.R, R: ans.F });                                   // ayna: sol ile sağ yer değiştirmiş
      var komsu = shuffle(rng, [q - 1, q + 1, q - 2, q + 2].filter(function (i) { return i >= 0 && i < 5; }));
      komsu.forEach(function (i) { adaylar.push(dizi[i]); });                           // başka kutunun kopyası (ya da ters yön)
      ["F", "R"].forEach(function (P) {                                                  // karşılıklı iki renk birlikte
        var b = K3.govdeYuzu(Rq, P), karsi = renk[K3.KARSI[b]], g = { U: ans.U, F: ans.F, R: ans.R };
        g[P === "F" ? "R" : "F"] = karsi; adaylar.push(g);
      });
      adaylar.push(kcGorunum(renk, K3.carp(K3.us(Q, -1), Rq)));
      var secim = [ans], gor = {}; gor[kcKey(ans)] = 1;
      var ayna = adaylar[0], digerleri = shuffle(rng, adaylar.slice(1));
      [ayna].concat(digerleri).forEach(function (g) {
        if (secim.length < 4 && !gor[kcKey(g)] && g.U !== g.F && g.F !== g.R && g.U !== g.R) { gor[kcKey(g)] = 1; secim.push(g); }
      });
      if (secim.length < 4) continue;
      var order = shuffle(rng, [0, 1, 2, 3]), opts = order.map(function (i) { return secim[i]; });
      var body = dizi.map(function (g, i) { return frame(i * 100, 0, 100, 100, i === q) + (i === q ? qmark(i * 100 + 50, 50, 52) : K3.izoKup(i * 100 + 50, 50, 38, { U: { renk: KRENK[g.U] }, F: { renk: KRENK[g.F] }, R: { renk: KRENK[g.R] } })); }).join("");
      var qq = finish("kup-cevir", level, "Küp dönünce hangi yüz görünür? Soru işaretinin yerine hangisi gelmeli?", svg(500, 100, body),
        { options: opts.map(function (g) { return kcSvg(g); }), keys: opts.map(kcKey), answer: order.indexOf(0) },
        KC_KURAL[kural](dizi[0]));
      qq.kural = kural; qq.dizi = dizi; qq.q = q; qq.renk = renk;
      return qq;
    }
    throw new Error("küp çevirme sorusu kurulamadı");
  }

  /* ---------------- 10. görsel hafıza ---------------- */
  function hafiza(rng, level) {
    var n = level === 1 ? 3 : level === 2 ? 4 : 5;
    var sh = distinctShapes(rng, n), co = [];
    for (var i = 0; i < n; i++) co.push(CNAMES[i % CNAMES.length]);
    co = shuffle(rng, co);
    var items = sh.map(function (s, i) { return fig({ shape: s, color: co[i] }); });
    if (level === 3) items[1] = with_(items[1], { shape: items[0].shape });   // aynı şekil, farklı renk: dikkat ister
    var cells = sample(rng, [0, 1, 2, 3, 4, 5, 6, 7, 8], n), grid = [null, null, null, null, null, null, null, null, null];
    cells.forEach(function (c, i) { grid[c] = items[i]; });
    var target = int(rng, 0, n - 1), ans = items[target];
    var others = items.filter(function (_, i) { return i !== target; });
    var extra = fig({ shape: pick(rng, SHAPES.filter(function (s) { return sh.indexOf(s) < 0; })) || "diamond", color: ans.color });
    var ch = choices(rng, ans, shuffle(rng, others).slice(0, 2).concat([extra, with_(ans, { color: pick(rng, CNAMES.filter(function (c) { return c !== ans.color; })) })]));
    function g(showAll) {
      var body = "";
      for (var k = 0; k < 9; k++) {
        var x = (k % 3) * 100, y = Math.floor(k / 3) * 100, isQ = k === cells[target];
        body += frame(x, y, 100, 100, !showAll && isQ);
        if (showAll && grid[k]) body += drawFig(grid[k], x + 50, y + 50, 32);
        if (!showAll && isQ) body += qmark(x + 50, y + 50, 52);
      }
      return svg(300, 300, body);
    }
    var q = finish("hafiza", level, "Soru işaretli kutuda hangi şekil vardı?", g(false), ch, "O kutuda " + ({ circle: "daire", square: "kare", triangle: "üçgen", star: "yıldız", hex: "altıgen", diamond: "eşkenar dörtgen" })[ans.shape] + " vardı.");
    q.memo = g(true);
    q.memoAsk = "Şekillere ve yerlerine iyi bak. Birazdan kaybolacaklar.";
    q.memoSecs = level === 3 ? 6 : 5;
    return q;
  }

  /* ---------------- ortak ---------------- */
  function finish(type, level, ask, stem, ch, why) {
    return { type: type, level: level, ask: ask, stem: stem, options: ch.options, keys: ch.keys, answer: ch.answer, why: why, secs: SECS[type] };
  }
  var GEN = { oruntu: oruntu, matris: matris, analoji: analoji, farkli: farkli, sayi: sayi, kodlama: kodlama, ayna: ayna, kup: kup, "kup-cevir": kupCevir, hafiza: hafiza };
  function make(type, level, rng) { return GEN[type](rng || Math.random, level || 1); }

  /* Deneme: türler karışık, aynı tür art arda gelmez; zorluk sona doğru artar. */
  function exam(size, rng) {
    rng = rng || Math.random;
    var counts = {};
    if (size === "full") counts = FULL; else TYPES.forEach(function (t) { counts[t] = 2; });
    var bag = [];
    TYPES.forEach(function (t) { for (var i = 0; i < counts[t]; i++) bag.push(t); });
    var order = null;
    for (var tries = 0; tries < 500 && !order; tries++) {
      var s = shuffle(rng, bag), ok = true;
      for (var j = 1; j < s.length; j++) if (s[j] === s[j - 1]) { ok = false; break; }
      if (ok) order = s;
    }
    if (!order) order = bag;
    var n = order.length;
    return order.map(function (t, i) { return make(t, i < n / 3 ? 1 : i < 2 * n / 3 ? 2 : 3, rng); });
  }
  /* Tür çalışması: 6 soru, kolaydan zora, süre yok, anında geri bildirim */
  function practice(type, rng) {
    rng = rng || Math.random;
    return [1, 1, 2, 2, 3, 3].map(function (lv) { return make(type, lv, rng); });
  }

  return {
    TYPES: TYPES, TYPE_NAME: TYPE_NAME, TYPE_ICON: TYPE_ICON, FULL: FULL, SECS: SECS,
    make: make, exam: exam, practice: practice, key: key, fig: fig, figSvg: figSvg,
    KRENK: KRENK, kupCevirCoz: kupCevirCoz, kcGorunum: kcGorunum, kcKey: kcKey
  };
});
