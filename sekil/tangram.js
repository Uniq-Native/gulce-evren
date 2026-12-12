/* Şekil Atölyesi · Tangram. 7 parça: sürükle, dokun-döndür (seçili parçaya yeniden dokun: 45°), iki parmakla çevir,
   araç düğmeleri (sola/sağa 45°, ters çevir yalnız paralelkenarda, parçaları topla).
   - Tek SVG: solda (dikeyde altta) parça kutusu, yanında gölge (siluet). Birim: küçük üçgenin dik kenarı; parçalar ve gölge aynı ölçekte.
   - Bırakılan parça mıknatısla oturur (GulceSekil.miknatis): çözümdeki aynı biçimli yere yakınsa tam oraya, değilse en yakın köşeye.
   - Gölgenin neredeyse tamamı örtülünce (GulceSekil.tangramTamam) bulmaca biter; başka diziliş de kabul edilir.
   - İlk kademede gölgenin içinde parça çizgileri görünür; ipucu düğmesi sıradaki boş parçanın yerini kesik çizgiyle gösterir. */
(function () {
  "use strict";
  var OY = window.SekilOyunlar = window.SekilOyunlar || {};
  var NS = "http://www.w3.org/2000/svg";
  /* Takım sırası: L L M S S Q P */
  var RENK = ["#FF8A6B", "#6FC8FF", "#A8E86A", "#FFD166", "#FF9AD5", "#9B8CFF", "#5EE6C8"];
  var ADI = { L: "büyük üçgen", M: "orta üçgen", S: "küçük üçgen", Q: "kare", P: "paralelkenar" };
  function r3(n) { return Math.round(n * 1000) / 1000; }
  function pts(ks) { return ks.map(function (p) { return r3(p[0]) + "," + r3(p[1]); }).join(" "); }
  function svgEl(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  /* Liste ve kutlama için küçük resim (SVG metni). renkli: parçalar renkli (kutlamada) */
  function kucuk(sil, renkler, renkli) {
    var S = window.GulceSekil, yer = S.cozumYerleri(sil), b = S.kutu(yer), p = 0.3;
    var s = '<svg viewBox="' + r3(b[0] - p) + " " + r3(b[1] - p) + " " + r3(b[2] - b[0] + 2 * p) + " " + r3(b[3] - b[1] + 2 * p) + '">';
    var sira = { L: [0, 1], M: [2], S: [3, 4], Q: [5], P: [6] }, kul = {};
    yer.forEach(function (y) {
      var i = (kul[y.t] = (kul[y.t] || 0) + 1) - 1, c = renkli ? RENK[sira[y.t][i] || 0] : "#9FB0FF";
      s += '<polygon points="' + pts(S.koseler(y)) + '" fill="' + c + '" stroke="' + (renkli ? "#0A0F24" : c) + '" stroke-width="' + (renkli ? 0.05 : 0.04) + '" stroke-linejoin="round"/>';
    });
    return s + "</svg>";
  }

  function ac(alan, sil, ctx) {
    var S = ctx.S, coz = S.cozumYerleri(sil), b = S.kutu(coz), silW = b[2] - b[0], silH = b[3] - b[1];
    var kok = el("div", "tg"), sahne = el("div", "tg-sahne"), arac = el("div", "tg-arac");
    var svg = svgEl("svg", { "class": "tg-svg", role: "img", "aria-label": "Tangram tahtası: " + sil.ad });
    var tepsiBg = svgEl("rect", { "class": "tg-tepsi", rx: 0.3 });
    var dunya = svgEl("g", {}), gSil = svgEl("g", { "class": "tg-sil" }), gIp = svgEl("g", { "class": "tg-ipucu" }), gPar = svgEl("g", {});
    dunya.appendChild(gSil); dunya.appendChild(gIp); dunya.appendChild(gPar);
    svg.appendChild(tepsiBg); svg.appendChild(dunya);
    sahne.appendChild(svg); kok.appendChild(sahne); kok.appendChild(arac); alan.appendChild(kok);

    /* gölge: parçalar aynı renkte (ek yerleri aynı renkli kenarla kapanır); ilk kademede ince iç çizgiler */
    coz.forEach(function (y) { gSil.appendChild(svgEl("polygon", { points: pts(S.koseler(y)), "class": "tg-golge" })); });
    if (sil.ipucu) coz.forEach(function (y) { gSil.appendChild(svgEl("polygon", { points: pts(S.koseler(y)), "class": "tg-cizgi" })); });

    /* parçalar */
    var tohum = 0; for (var i = 0; i < sil.id.length; i++) tohum = (tohum * 31 + sil.id.charCodeAt(i)) % 9973;
    var P = S.TAKIM.map(function (t, i) {
      var p = { i: i, t: t, r: [0, 2, 4, 6][(tohum + i * 7) % 4], f: 0, x: 0, y: 0, aci: 0, tepsi: true };
      p.el = svgEl("polygon", { "class": "tg-parca", fill: RENK[i], "data-i": i });
      gPar.appendChild(p.el);
      return p;
    });
    var V = { w: 10, h: 8, T: [0, 0], tepsi: [0, 0, 5, 6.4], yatay: true, slot: [] };
    var secili = null, aktif = null, kilit = false;

    function yer(p) { return { t: p.t, r: p.r, f: p.f, x: p.x, y: p.y }; }
    function goruntu(p) {
      var ks = S.koseler(yer(p));
      if (!p.aci) return ks;
      var c = S.ortala(ks), a = p.aci * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      return ks.map(function (q) { var dx = q[0] - c[0], dy = q[1] - c[1]; return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]; });
    }
    function ciz(p) { p.el.setAttribute("points", pts(goruntu(p))); }
    function oneGetir(p) { gPar.appendChild(p.el); }

    /* yerleşim: kap boyutuna göre görünüm kutusu, parça kutusu ve gölgenin yeri */
    function yerlesim() {
      var r = sahne.getBoundingClientRect(), cw = Math.max(r.width, 50), ch = Math.max(r.height, 50), m = 0.4;
      var yatay = cw / ch >= 1.15, TW = yatay ? 5.0 : 9.4, TH = yatay ? 6.4 : 3.8;
      var needW = yatay ? TW + silW + 3 * m + 0.4 : Math.max(TW, silW) + 2 * m;
      var needH = yatay ? Math.max(TH, silH) + 2 * m : silH + TH + 3 * m + 0.4;
      var k = Math.min(cw / needW, ch / needH), VW = cw / k, VH = ch / k, tx, ty, ox, oy;
      if (yatay) {
        tx = m; ty = (VH - TH) / 2;
        var sag = tx + TW + m; ox = sag + (VW - m - sag - silW) / 2; oy = (VH - silH) / 2;
      } else {
        tx = (VW - TW) / 2; ty = VH - TH - m;
        ox = (VW - silW) / 2; oy = m + (ty - m - m - silH) / 2;
      }
      V = { w: VW, h: VH, k: k, T: [ox - b[0], oy - b[1]], tepsi: [tx, ty, TW, TH], yatay: yatay };
      svg.setAttribute("viewBox", "0 0 " + r3(VW) + " " + r3(VH));
      dunya.setAttribute("transform", "translate(" + r3(V.T[0]) + " " + r3(V.T[1]) + ")");
      tepsiBg.setAttribute("x", r3(tx - 0.1)); tepsiBg.setAttribute("y", r3(ty - 0.1));
      tepsiBg.setAttribute("width", r3(TW + 0.2)); tepsiBg.setAttribute("height", r3(TH + 0.2));
      /* yuvalar (kök koordinat, kutu merkezi): L L M P (2,2×2,2), S S Q (1,1×1,1) */
      var Y = yatay ?
        [[1.1, 1.1], [3.9, 1.1], [1.1, 3.4], [0.55, 5.7], [1.75, 5.7], [3.9, 5.7], [3.9, 3.4]] :
        [[1.1, 1.1], [3.4, 1.1], [5.7, 1.1], [3.0, 3.1], [4.4, 3.1], [5.8, 3.1], [8.1, 1.1]];
      V.slot = Y.map(function (q) { return [tx + q[0] - V.T[0], ty + q[1] - V.T[1]]; });
      P.forEach(function (p) {
        if (p.tepsi) tepsiyeKoy(p);
        else { /* görünür alanda kalsın */
          var c = S.ortala(S.koseler(yer(p))), x0 = -V.T[0] + 0.5, y0 = -V.T[1] + 0.5, x1 = V.w - V.T[0] - 0.5, y1 = V.h - V.T[1] - 0.5;
          p.x += Math.min(Math.max(c[0], x0), x1) - c[0]; p.y += Math.min(Math.max(c[1], y0), y1) - c[1];
        }
        ciz(p);
      });
    }
    function tepsiyeKoy(p) {
      p.tepsi = true; p.aci = 0;
      var ks = S.koseler({ t: p.t, r: p.r, f: p.f, x: 0, y: 0 }), mx = Infinity, my = Infinity, Mx = -Infinity, My = -Infinity;
      ks.forEach(function (q) { mx = Math.min(mx, q[0]); my = Math.min(my, q[1]); Mx = Math.max(Mx, q[0]); My = Math.max(My, q[1]); });
      var s = V.slot[p.i] || [0, 0];
      p.x = s[0] - (mx + Mx) / 2; p.y = s[1] - (my + My) / 2;
    }
    function tepsideMi(p) {
      var c = S.ortala(S.koseler(yer(p))), x = c[0] + V.T[0], y = c[1] + V.T[1], t = V.tepsi;
      return x >= t[0] && x <= t[0] + t[2] && y >= t[1] && y <= t[1] + t[3];
    }
    function yerleri() { var l = [], idx = {}; P.forEach(function (p) { if (!p.tepsi) { idx[p.i] = l.length; l.push(yer(p)); } }); return { l: l, idx: idx }; }

    /* bırakma: kutuya bırakılırsa yuvasına, değilse mıknatısla oturur */
    function birak(p, sesli) {
      if (tepsideMi(p)) { tepsiyeKoy(p); ciz(p); return; }
      p.tepsi = false;
      var y = yerleri(), m = S.miknatis(sil, y.l, y.idx[p.i]);
      if (m.tur) { p.x = m.yer.x; p.y = m.yer.y; if (sesli !== false) ctx.tik(); }
      ciz(p);
      kontrol();
    }
    function dondur(p, adim) {
      var n = S.merkezde(yer(p), p.r + adim, p.f);
      p.r = n.r; p.x = n.x; p.y = n.y;
      if (p.tepsi) { tepsiyeKoy(p); ciz(p); } else birak(p, false);
    }
    function cevir(p) {
      if (p.t !== "P") return;
      var n = S.merkezde(yer(p), p.r, p.f ? 0 : 1);
      p.f = n.f; p.r = n.r; p.x = n.x; p.y = n.y;
      if (p.tepsi) { tepsiyeKoy(p); ciz(p); } else birak(p, false);
    }
    function sec(p) {
      if (secili) secili.el.classList.remove("secili");
      secili = p;
      if (p) { p.el.classList.add("secili"); oneGetir(p); }
      dugmeler();
    }
    function kontrol() {
      var y = yerleri();
      if (y.l.length === 7 && S.tangramTamam(sil, y.l)) {
        kilit = true; sec(null);
        kok.classList.add("tamam"); gIp.textContent = "";
        ctx.mesaj("Gölge doldu!", "iyi");
        ctx.bitti();
      }
    }

    /* ---------- dokunma ---------- */
    function kokNokta(e) {
      var r = svg.getBoundingClientRect();
      return [(e.clientX - r.left) * V.w / r.width, (e.clientY - r.top) * V.h / r.height];
    }
    function yerel(e) { var q = kokNokta(e); return [q[0] - V.T[0], q[1] - V.T[1]]; }
    function aci(a, c) { return Math.atan2(c[1] - a[1], c[0] - a[0]); }
    svg.addEventListener("pointerdown", function (e) {
      if (kilit) return;
      var q = yerel(e);
      if (aktif) {
        if (Object.keys(aktif.ptr).length === 1 && !aktif.rot) {
          aktif.ptr[e.pointerId] = q;
          try { svg.setPointerCapture(e.pointerId); } catch (x) {}
          var ids = Object.keys(aktif.ptr);
          aktif.rot = { a0: aci(aktif.ptr[ids[0]], aktif.ptr[ids[1]]) };
          aktif.moved = true;
        }
        return;
      }
      var i = e.target && e.target.getAttribute && e.target.getAttribute("data-i");
      if (i == null) { sec(null); return; }
      e.preventDefault();
      var p = P[+i];
      try { svg.setPointerCapture(e.pointerId); } catch (x) {}
      aktif = { p: p, ptr: {}, bas: q, x0: p.x, y0: p.y, t0: Date.now(), moved: false, rot: null };
      aktif.ptr[e.pointerId] = q;
      oneGetir(p);
      p.el.classList.add("tutuluyor");
    });
    svg.addEventListener("pointermove", function (e) {
      if (!aktif || !(e.pointerId in aktif.ptr)) return;
      var q = yerel(e), p = aktif.p;
      aktif.ptr[e.pointerId] = q;
      if (aktif.rot) {
        var ids = Object.keys(aktif.ptr);
        if (ids.length < 2) return;
        p.aci = (aci(aktif.ptr[ids[0]], aktif.ptr[ids[1]]) - aktif.rot.a0) * 180 / Math.PI;
        ciz(p); return;
      }
      var dx = q[0] - aktif.bas[0], dy = q[1] - aktif.bas[1];
      if (!aktif.moved && Math.hypot(dx, dy) < 0.12) return;
      aktif.moved = true;
      p.x = aktif.x0 + dx; p.y = aktif.y0 + dy;
      ciz(p);
    });
    function birakti(e) {
      if (!aktif || !(e.pointerId in aktif.ptr)) return;
      var p = aktif.p;
      delete aktif.ptr[e.pointerId];
      if (aktif.rot) {
        var adim = Math.round(p.aci / 45); p.aci = 0;
        aktif.rot = null;
        var kalan = Object.keys(aktif.ptr);
        if (kalan.length) { aktif.bas = aktif.ptr[kalan[0]]; aktif.x0 = p.x; aktif.y0 = p.y; }
        if (adim) { var n = S.merkezde(yer(p), p.r + adim, p.f); p.r = n.r; p.x = n.x; p.y = n.y; aktif.x0 = p.x; aktif.y0 = p.y; }
        ciz(p);
        if (kalan.length) return;
      } else if (Object.keys(aktif.ptr).length) return;
      var dokunma = !aktif.moved && Date.now() - aktif.t0 < 450;
      aktif = null;
      p.el.classList.remove("tutuluyor");
      if (dokunma) { if (secili === p) dondur(p, 1); else sec(p); return; }
      sec(p);
      birak(p);
    }
    svg.addEventListener("pointerup", birakti);
    svg.addEventListener("pointercancel", birakti);

    /* ---------- araç düğmeleri ---------- */
    function dugme(yazi, ipucu, fn) {
      var d = el("button", "key tg-d"); d.type = "button"; d.innerHTML = yazi; d.setAttribute("aria-label", ipucu); d.title = ipucu;
      d.addEventListener("click", function () { if (!kilit) fn(); });
      arac.appendChild(d); return d;
    }
    var dSol = dugme('<span aria-hidden="true">↺</span><small>Sola</small>', "Seçili parçayı sola döndür (45°)", function () { if (secili) dondur(secili, -1); });
    var dSag = dugme('<span aria-hidden="true">↻</span><small>Sağa</small>', "Seçili parçayı sağa döndür (45°)", function () { if (secili) dondur(secili, 1); });
    var dCev = dugme('<span aria-hidden="true">⇋</span><small>Ters çevir</small>', "Paralelkenarı ters çevir", function () { if (secili) cevir(secili); });
    dugme('<span aria-hidden="true">⤺</span><small>Topla</small>', "Bütün parçaları kutuya topla", function () {
      sec(null); gIp.textContent = "";
      P.forEach(function (p) { tepsiyeKoy(p); ciz(p); });
      ctx.mesaj("");
    });
    function dugmeler() {
      dSol.disabled = dSag.disabled = !secili;
      dCev.disabled = !secili || secili.t !== "P";
    }
    dugmeler();

    function ipucu() {
      var c = S.tangramIpucu(sil, yerleri().l);
      if (!c) return;
      gIp.textContent = "";
      gIp.appendChild(svgEl("polygon", { points: pts(S.koseler(c)), "class": "tg-ip" }));
      ctx.ipucuOldu();
      ctx.mesaj("Kesik çizgili yere " + ADI[c.t] + " gelecek.");
    }

    var ro = window.ResizeObserver ? new ResizeObserver(function () { yerlesim(); }) : null;
    if (ro) ro.observe(sahne); else addEventListener("resize", yerlesim);
    yerlesim();
    ctx.mesaj(sil.ipucu ? "Parçaları çizgili yerlerine sürükle." : "Parçaları gölgeye sürükle.");

    return {
      ipucu: ipucu,
      kapat: function () { if (ro) ro.disconnect(); else removeEventListener("resize", yerlesim); },
      /* deneme kancası: parçaları çözüme koy (tarayıcı denetimi) */
      coz: function (n) {
        var kul = {};
        coz.slice(0, n == null ? 7 : n).forEach(function (c) {
          var p = P.filter(function (q) { return q.t === c.t && !kul[q.i]; })[0]; kul[p.i] = 1;
          p.r = c.r; p.f = c.f; p.x = c.x; p.y = c.y; p.tepsi = false; ciz(p);
        });
        kontrol();
      }
    };
  }

  OY.tangram = { ac: ac, kucuk: kucuk };
})();
