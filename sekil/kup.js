/* Şekil Atölyesi · Küp açınımı. 6 soruluk tur: dört kâğıt açınımından hangisi katlanınca küp olur (ya da olmaz)?
   Sorular GulceSekil.kupSoru ile her seferinde yeniden kurulur (35 altılıdan 11'i küp olur). Tur bitince bir oturum kaydedilir. */
(function () {
  "use strict";
  var OY = window.SekilOyunlar = window.SekilOyunlar || {};
  var SORU = 6, TERS = [false, false, true, false, true, true];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function netSvg(cells) {
    var w = 0, h = 0; cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); });
    var n = Math.max(w, h), ox = (n - w) / 2, oy = (n - h) / 2;
    var s = '<svg viewBox="-0.3 -0.3 ' + (n + 0.6) + " " + (n + 0.6) + '" aria-hidden="true">';
    cells.forEach(function (c, i) {
      s += '<rect x="' + (c[0] + ox) + '" y="' + (c[1] + oy) + '" width="1" height="1" fill="' + (i === 0 ? "#FFB36B" : "#FFD166") + '" stroke="#0A0F24" stroke-width=".07"/>';
    });
    return s + "</svg>";
  }

  function ac(alan, sev, ctx) {
    var S = ctx.S, no = 0, dogru = 0, soru = null, cevaplandi = false;
    var kok = el("div", "kp"), ust = el("div", "kp-ust"), metin = el("div", "kp-soru"), durum = el("div", "kp-durum muted");
    var izgara = el("div", "kp-sec"), alt = el("div", "kp-alt"), not = el("div", "kp-not"), sonraki = el("button", "key primary kp-sonraki", "Sonraki ›");
    sonraki.type = "button"; sonraki.hidden = true;
    ust.appendChild(metin); ust.appendChild(durum);
    alt.appendChild(not); alt.appendChild(sonraki);
    kok.appendChild(ust); kok.appendChild(izgara); kok.appendChild(alt); alan.appendChild(kok);

    function goster() {
      cevaplandi = false; sonraki.hidden = true; not.textContent = ""; not.className = "kp-not";
      soru = S.kupSoru(Math.random, TERS[no]);
      metin.innerHTML = "";
      metin.appendChild(document.createTextNode("Hangisi katlanınca küp "));
      metin.appendChild(el("b", soru.ters ? "ters" : null, soru.ters ? "OLMAZ" : "olur"));
      metin.appendChild(document.createTextNode("?"));
      durum.textContent = "Soru " + (no + 1) + "/" + SORU + " · " + dogru + " doğru";
      izgara.textContent = "";
      soru.secenekler.forEach(function (c, i) {
        var b = el("button", "kp-kart panel"); b.type = "button";
        b.innerHTML = netSvg(c);
        b.setAttribute("aria-label", (i + 1) + ". açınım");
        b.addEventListener("click", function () { sec(i, b); });
        izgara.appendChild(b);
      });
      ctx.mesaj("Kâğıdı kafanda katla: hiçbir kare üst üste gelmemeli.");
    }
    function sec(i, b) {
      if (cevaplandi) return;
      cevaplandi = true;
      var kartlar = izgara.children, iyi = i === soru.cevap;
      if (iyi) { dogru++; ctx.tik(); }
      b.classList.add(iyi ? "dogru" : "yanlis");
      kartlar[soru.cevap].classList.add("dogru");
      for (var k = 0; k < kartlar.length; k++) kartlar[k].disabled = true;
      not.textContent = iyi ? "Doğru!" : soru.ters ? "Yeşil olan katlanınca iki kare üst üste gelir, küp olmaz." : "Yeşil olan küp olur: altı kare altı yüze denk gelir.";
      not.className = "kp-not " + (iyi ? "iyi" : "kotu");
      durum.textContent = "Soru " + (no + 1) + "/" + SORU + " · " + dogru + " doğru";
      sonraki.textContent = no + 1 < SORU ? "Sonraki ›" : "Bitir ›";
      sonraki.hidden = false;
    }
    sonraki.addEventListener("click", function () {
      no++;
      if (no < SORU) goster();
      else ctx.bitti({ dogru: dogru, toplam: SORU });
    });
    goster();
    return { ipucu: function () {}, kapat: function () {} };
  }

  OY.kup = { ac: ac, kucuk: function () { return ""; }, netSvg: netSvg };
})();
