/* Gerçek piyano dinleme: mikrofondan perde algılama. window.PiyanoMikrofon
   - getUserMedia ile mikrofon açılır; AnalyserNode'dan her 20 ms'de son 2048 örnek okunur, PiyanoLogic.analiz (YIN) ve
     NotaIzleyici ile "nota basıldı" olayı çıkar. Ses yalnız bu anlık bellekte işlenir: kayıt tutulmaz, saklanmaz,
     hiçbir yere gönderilmez (ağ isteği yok).
   - Uygulama kendisi ses çalarken (örnek ezgi, kulak sorusu) dinleme kısa süre susturulur ki kendi sesini nota sanmasın.
   - Tek sesli ezgiler içindir (akor algılanmaz).
   Kullanım: PiyanoMikrofon.baslat({ onNota(midi), onDurum(durum, mesaj), onSeviye(rms, sonuc) }) → Promise<bool>; durdur(); sustur(ms) */
(function (global) {
  "use strict";
  var L = global.PiyanoLogic, S = global.PiyanoSes;
  var akis = null, kaynak = null, analiz = null, zam = null, iz = null, buf = null, susBitis = 0, o = {};
  var destek = !!(global.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  function dongu() {
    if (!analiz) return;
    analiz.getFloatTimeDomainData(buf);
    var ctx = S.baglam();
    if (performance.now() < susBitis) { iz.sifirla(); return; }
    var r = L.analiz(buf, ctx.sampleRate, { minF: 60, maxF: 2100 });
    if (o.onSeviye) o.onSeviye(r.rms, r);
    var m = iz.besle(r);
    if (m !== null && o.onNota) o.onNota(m);
  }
  function baslat(opts) {
    o = opts || {};
    if (akis) return Promise.resolve(true);
    if (!destek) { if (o.onDurum) o.onDurum("yok", "Bu tarayıcı mikrofonu açamıyor. Ekrandaki klavyeyle devam."); return Promise.resolve(false); }
    var ctx = S.baglam();
    if (!ctx) return Promise.resolve(false);
    if (o.onDurum) o.onDurum("izin", "Mikrofon izni isteniyor…");
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
      akis = st;
      kaynak = ctx.createMediaStreamSource(st);
      analiz = ctx.createAnalyser();
      analiz.fftSize = 2048;
      buf = new Float32Array(analiz.fftSize);
      kaynak.connect(analiz);               // hoparlöre bağlanmaz
      iz = L.NotaIzleyici({ kararli: 3 });
      clearInterval(zam); zam = setInterval(dongu, 20);
      if (o.onDurum) o.onDurum("dinliyor", "Dinliyorum: gerçek piyanonda çal.");
      return true;
    }).catch(function (e) {
      var izinYok = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      if (o.onDurum) o.onDurum("hata", izinYok ? "Mikrofon izni kapalı. Bir büyüğünden izni açmasını iste; şimdilik ekrandaki klavyeyle devam." : "Mikrofon açılamadı. Ekrandaki klavyeyle devam.");
      return false;
    });
  }
  function durdur() {
    clearInterval(zam); zam = null;
    if (kaynak) { try { kaynak.disconnect(); } catch (e) {} }
    if (akis) akis.getTracks().forEach(function (t) { t.stop(); });
    akis = kaynak = analiz = null;
    if (o.onDurum) o.onDurum("kapali", "");
  }
  function sustur(ms) { susBitis = Math.max(susBitis, performance.now() + (ms || 0)); if (iz) iz.sifirla(); }

  global.PiyanoMikrofon = { destek: destek, baslat: baslat, durdur: durdur, sustur: sustur, get acik() { return !!akis; } };
})(window);
