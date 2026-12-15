/* Ekran açık kalsın (tüm sayfalar). Kurucu isteği: uygulama kullanılırken tablet ekranı kararmasın.
   Screen Wake Lock API: sayfa öndeyken ekran kilidi alınır; sekme arka plana geçince tarayıcı kilidi bırakır,
   öne dönünce yeniden alınır. Pil için: 10 dakika hiç dokunulmazsa kilit bırakılır (ekran normal kararır),
   ilk dokunuşta yeniden alınır. Destek yoksa (eski tarayıcı) hiçbir şey yapmaz.
   Piyano metronomu ve Nova sohbeti kendi kilitlerini ayrıca tutar; birbirini etkilemez. */
(function (global) {
  "use strict";
  var nav = global.navigator, doc = global.document;
  if (!nav || !nav.wakeLock || !doc || global.__gulceUyanik) return;
  global.__gulceUyanik = true;
  var BOSTA_MS = 10 * 60 * 1000;
  var kilit = null, istekte = false, son = Date.now();

  function al() {
    if (kilit || istekte || doc.visibilityState !== "visible") return;
    if (Date.now() - son > BOSTA_MS) return;
    istekte = true;
    try {
      nav.wakeLock.request("screen").then(function (l) {
        istekte = false; kilit = l;
        l.addEventListener("release", function () { if (kilit === l) kilit = null; });
      }, function () { istekte = false; });
    } catch (e) { istekte = false; }
  }
  function birak() {
    if (!kilit) return;
    var l = kilit; kilit = null;
    try { l.release().catch(function () {}); } catch (e) {}
  }
  function dokundu() { son = Date.now(); al(); }

  ["pointerdown", "keydown", "touchstart"].forEach(function (t) {
    doc.addEventListener(t, dokundu, { passive: true, capture: true });
  });
  doc.addEventListener("visibilitychange", function () {
    if (doc.visibilityState === "visible") { son = Date.now(); al(); }
  });
  global.setInterval(function () { if (Date.now() - son > BOSTA_MS) birak(); }, 30000);
  al();
})(typeof window !== "undefined" ? window : this);
