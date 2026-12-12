/* Şekil Atölyesi · Simetri. Izgarada şeklin yarısı verilir; sarı çizgi ayna (dikey, yatay, çapraz, ters çapraz).
   Gülce öbür yarıyı boyar: renk seç, kareye dokun ya da parmağını kaydır. Aynı renkli kareye dokunmak siler; silgi de var.
   Boyama hedefle tam eşleşince biter. İpucu: yanlış ya da eksik bir kareyi yanıp söndürür. */
(function () {
  "use strict";
  var OY = window.SekilOyunlar = window.SekilOyunlar || {};
  var NS = "http://www.w3.org/2000/svg";
  var AD = { a: "sarı", b: "mavi", c: "turuncu", d: "yeşil", e: "mor" };
  function svgEl(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function eksenCizgisi(w, h, eksen) {
    if (eksen === "dikey") return [w / 2, -0.3, w / 2, h + 0.3];
    if (eksen === "yatay") return [-0.3, h / 2, w + 0.3, h / 2];
    if (eksen === "capraz") return [-0.3, -0.3, w + 0.3, h + 0.3];
    return [w + 0.3, -0.3, -0.3, h + 0.3];
  }
  function guvenli(c) { return /^#[0-9a-fA-F]{3,8}$/.test(c || "") ? c : "#9FB0FF"; }

  function kucuk(sev, renkler, renkli) {
    var S = window.GulceSekil, b = S.boyut(sev), s = '<svg viewBox="-0.3 -0.3 ' + (b.w + 0.6) + " " + (b.h + 0.6) + '">';
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      var c = sev.resim[y].charAt(x), ver = S.verilen(x, y, b.w, b.h, sev.eksen, sev.taraf);
      var f = c !== "." && (renkli || ver) ? guvenli(renkler[c]) : ver ? "rgba(159,176,255,.16)" : "rgba(159,176,255,.34)";
      s += '<rect x="' + (x + 0.05) + '" y="' + (y + 0.05) + '" width=".9" height=".9" rx=".1" fill="' + f + '"/>';
    }
    var l = eksenCizgisi(b.w, b.h, sev.eksen);
    if (!renkli) s += '<line x1="' + l[0] + '" y1="' + l[1] + '" x2="' + l[2] + '" y2="' + l[3] + '" stroke="#FFD166" stroke-width=".18" stroke-linecap="round"/>';
    return s + "</svg>";
  }

  function ac(alan, sev, ctx) {
    var S = ctx.S, b = S.boyut(sev), renkler = ctx.renkler || {};
    var kok = el("div", "sm"), sahne = el("div", "tg-sahne sm-sahne"), arac = el("div", "tg-arac sm-palet");
    var svg = svgEl("svg", { "class": "tg-svg sm-svg", viewBox: "-0.4 -0.4 " + (b.w + 0.8) + " " + (b.h + 0.8), role: "img", "aria-label": "Simetri ızgarası" });
    sahne.appendChild(svg); kok.appendChild(sahne); kok.appendChild(arac); alan.appendChild(kok);

    var boya = {}, hucre = {}, kilit = false, secRenk = null;
    for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) {
      var ver = S.verilen(x, y, b.w, b.h, sev.eksen, sev.taraf), c = sev.resim[y].charAt(x);
      var r = svgEl("rect", { x: x + 0.05, y: y + 0.05, width: 0.9, height: 0.9, rx: 0.12, "class": ver ? "sm-ver" : "sm-bos" });
      if (ver && c !== ".") r.style.fill = guvenli(renkler[c]);
      svg.appendChild(r);
      if (!ver) hucre[x + "," + y] = r;
    }
    var l = eksenCizgisi(b.w, b.h, sev.eksen);
    svg.appendChild(svgEl("line", { x1: l[0], y1: l[1], x2: l[2], y2: l[3], "class": "sm-eksen-isik" }));
    svg.appendChild(svgEl("line", { x1: l[0], y1: l[1], x2: l[2], y2: l[3], "class": "sm-eksen" }));

    /* palet */
    var dugmeler = [];
    S.simetriRenkleri(sev).concat(["sil"]).forEach(function (k) {
      var d = el("button", "key sm-renk" + (k === "sil" ? " silgi" : "")); d.type = "button";
      if (k === "sil") { d.innerHTML = '<span aria-hidden="true">⌫</span><small>Silgi</small>'; d.setAttribute("aria-label", "Silgi"); }
      else { var t = el("i"); t.style.background = guvenli(renkler[k]); d.appendChild(t); d.appendChild(el("small", null, AD[k] || k)); d.setAttribute("aria-label", (AD[k] || k) + " boya"); }
      d.addEventListener("click", function () { renkSec(k); });
      d.dataset.k = k;
      arac.appendChild(d); dugmeler.push(d);
    });
    function renkSec(k) { secRenk = k; dugmeler.forEach(function (d) { d.classList.toggle("on", d.dataset.k === k); }); }
    renkSec(S.simetriRenkleri(sev)[0] || "a");

    function koy(k, deger) {
      var r = hucre[k]; if (!r) return;
      if (deger) { boya[k] = deger; r.style.fill = guvenli(renkler[deger]); r.classList.add("boyali"); }
      else { delete boya[k]; r.style.fill = ""; r.classList.remove("boyali"); }
      r.classList.remove("parla");
    }
    function kontrol() {
      if (!S.simetriFark(sev, boya).length) {
        kilit = true; kok.classList.add("tamam");
        ctx.mesaj("Ayna tamam!", "iyi");
        ctx.bitti();
      }
    }

    var cizim = null;
    function hucreAl(e) {
      var rc = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      /* preserveAspectRatio meet: görünüm kutusu ortalanır */
      var k = Math.min(rc.width / vb.width, rc.height / vb.height), ox = rc.left + (rc.width - vb.width * k) / 2, oy = rc.top + (rc.height - vb.height * k) / 2;
      var x = Math.floor((e.clientX - ox) / k + vb.x), y = Math.floor((e.clientY - oy) / k + vb.y);
      return x + "," + y;
    }
    svg.addEventListener("pointerdown", function (e) {
      if (kilit) return;
      var k = hucreAl(e);
      if (!hucre[k]) return;
      e.preventDefault();
      try { svg.setPointerCapture(e.pointerId); } catch (x) {}
      var sil = secRenk === "sil" || boya[k] === secRenk;
      cizim = { id: e.pointerId, deger: sil ? null : secRenk, son: k };
      koy(k, cizim.deger); ctx.tik();
    });
    svg.addEventListener("pointermove", function (e) {
      if (!cizim || e.pointerId !== cizim.id) return;
      var k = hucreAl(e);
      if (k === cizim.son || !hucre[k]) return;
      cizim.son = k; koy(k, cizim.deger);
    });
    function bitir(e) { if (!cizim || e.pointerId !== cizim.id) return; cizim = null; ctx.mesaj(""); kontrol(); }
    svg.addEventListener("pointerup", bitir);
    svg.addEventListener("pointercancel", bitir);

    var parlaZ = null;
    function ipucu() {
      var f = S.simetriFark(sev, boya);
      if (!f.length) return;
      var q = f[0], k = q[0] + "," + q[1], hedef = sev.resim[q[1]].charAt(q[0]), r = hucre[k];
      Object.keys(hucre).forEach(function (x) { hucre[x].classList.remove("parla"); });
      r.getBoundingClientRect(); r.classList.add("parla");
      clearTimeout(parlaZ); parlaZ = setTimeout(function () { r.classList.remove("parla"); }, 3200);
      ctx.ipucuOldu();
      ctx.mesaj(hedef === "." ? "Yanıp sönen kare boş kalmalı." : "Yanıp sönen kare " + (AD[hedef] || "") + " olmalı.");
    }
    ctx.mesaj({ dikey: "Sarı çizgi ayna: sağ ile sol aynı olsun.", yatay: "Sarı çizgi ayna: üst ile alt aynı olsun.", capraz: "Eğik ayna: her kare çizginin öbür yanında, aynı uzaklıkta.", "ters-capraz": "Eğik ayna: her kare çizginin öbür yanında, aynı uzaklıkta." }[sev.eksen]);

    return {
      ipucu: ipucu,
      kapat: function () { clearTimeout(parlaZ); },
      coz: function () {
        for (var y = 0; y < b.h; y++) for (var x = 0; x < b.w; x++) { var k = x + "," + y; if (hucre[k]) koy(k, sev.resim[y].charAt(x) === "." ? null : sev.resim[y].charAt(x)); }
        kontrol();
      },
      boya: function (k, d) { koy(k, d); }
    };
  }

  OY.simetri = { ac: ac, kucuk: kucuk };
})();
