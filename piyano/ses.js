/* Piyano Stüdyosu ses motoru (Web Audio). window.PiyanoSes
   - Piyano tınısı: Salamander Grand Piano (Alexander Holm, CC BY 3.0) örneklerinden küçük bir alt küme, piyano/ses/*.ogg
     (her küçük üçlüde bir örnek, Do2–Do7; 3,5 sn'ye kısaltıldı). Örnek ilk çalınışta iner, servis çalışanı önbelleğe alır.
     Ara notalar en yakın örneğin hızı değiştirilerek çalınır (örnekler küçük üçlü arayla olduğu için en çok 1 yarım ses kaydırılır).
   - Örnek henüz inmediyse ya da çözülemezse: kendi sentezimiz (hafif uyumsuz üst sesli, katman katman sönen, çekiç sesi eklenmiş).
   - Metronom tıkı ve ritim sesleri sentezdir.
   - Tuş bırakılınca nota sönümlenir (piyanodaki susturucu gibi); "uzat" açıksa (pedal) bırakınca da çalmaya devam eder. */
(function (global) {
  "use strict";
  var L = global.PiyanoLogic;
  var ctx = null, ana = null, kompres = null;
  var ORNEKLER = ["C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5", "C6", "Ds6", "Fs6", "A6", "C7"];
  var ornekMidi = ORNEKLER.map(function (a) { return L.midi(a.replace("s", "#")); });
  var tampon = {}, yukleniyor = {}, calan = {};
  var KOK = "ses/";

  function baglam() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC({ latencyHint: "interactive" });
      kompres = ctx.createDynamicsCompressor();
      kompres.threshold.value = -14; kompres.ratio.value = 4; kompres.attack.value = 0.003; kompres.release.value = 0.2;
      ana = ctx.createGain(); ana.gain.value = 0.9;
      ana.connect(kompres); kompres.connect(ctx.destination);
    }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  /* En yakın örnek (aşağıdan ya da yukarıdan) */
  function enYakinOrnek(m) {
    var en = 0, fark = Infinity;
    ornekMidi.forEach(function (om, i) { var f = Math.abs(om - m); if (f < fark) { fark = f; en = i; } });
    return en;
  }
  function ornekYukle(i) {
    if (tampon[i] || yukleniyor[i] || !baglam()) return yukleniyor[i] || Promise.resolve(tampon[i]);
    yukleniyor[i] = fetch(KOK + ORNEKLER[i] + ".ogg").then(function (r) {
      if (!r.ok) throw new Error("ornek");
      return r.arrayBuffer();
    }).then(function (b) {
      return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); });
    }).then(function (buf) { tampon[i] = buf; return buf; }).catch(function () { yukleniyor[i] = null; return null; });
    return yukleniyor[i];
  }
  /* Bir aralığın örneklerini önceden indir (klavye açılınca) */
  function hazirla(bas, son) {
    if (!baglam()) return Promise.resolve();
    var ist = {};
    for (var m = bas; m <= son; m++) ist[enYakinOrnek(m)] = true;
    return Promise.all(Object.keys(ist).map(function (i) { return ornekYukle(+i); }));
  }

  /* Örneksiz yedek: kendi piyano sentezimiz */
  function sentez(m, t, guc, hedef) {
    var f = L.frekans(m), cikis = ctx.createGain();
    var sure = Math.max(1.2, Math.min(4, 6 - (m - 48) / 12));
    cikis.gain.value = 0;
    var B = 0.00035, k, kac = m > 84 ? 4 : 8;
    var gen = [1, 0.55, 0.32, 0.22, 0.14, 0.09, 0.06, 0.04];
    var oscs = [];
    for (k = 1; k <= kac; k++) {
      var fk = f * k * Math.sqrt(1 + B * k * k);
      if (fk > 12000) break;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = fk; o.type = "sine";
      var a = gen[k - 1] * guc * 0.22, s = sure / (1 + k * 0.45);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(a * 0.35, t + 0.08 + 0.02 * k);
      g.gain.exponentialRampToValueAtTime(0.0001, t + s);
      o.connect(g); g.connect(cikis); o.start(t); o.stop(t + s + 0.05);
      oscs.push(o);
    }
    /* çekiç: kısa süzülmüş gürültü */
    var n = Math.floor(ctx.sampleRate * 0.03), nb = ctx.createBuffer(1, n, ctx.sampleRate), d = nb.getChannelData(0);
    for (k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 3);
    var ns = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
    ns.buffer = nb; bp.type = "bandpass"; bp.frequency.value = Math.min(6000, f * 4); bp.Q.value = 1.2; ng.gain.value = 0.12 * guc;
    ns.connect(bp); bp.connect(ng); ng.connect(cikis); ns.start(t);
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = Math.min(16000, 2500 + f * 6);
    cikis.gain.setValueAtTime(1, t);
    cikis.connect(lp); lp.connect(hedef);
    return { g: cikis, kaynaklar: oscs.concat([ns]), bitis: t + sure };
  }

  /* Nota çal. guc 0-1 (vuruş gücü), sure: saniye (verilirse o kadar sonra bırakılır), zaman: ctx.currentTime'a göre
     ileri tarih (metronom/şarkı zamanlaması). Dönüş: ses kimliği (bırakmak için). */
  var sayac = 0;
  function cal(m, opts) {
    opts = opts || {};
    if (!baglam()) return null;
    var t = opts.zaman != null ? opts.zaman : ctx.currentTime, guc = opts.guc == null ? 0.8 : opts.guc;
    var i = enYakinOrnek(m), buf = tampon[i], ses;
    var g = ctx.createGain();
    g.gain.value = 0.25 + guc * 0.75;
    g.connect(ana);
    if (buf) {
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.pow(2, (m - ornekMidi[i]) / 12);
      src.connect(g); src.start(t);
      ses = { g: g, kaynaklar: [src], bitis: t + buf.duration };
    } else {
      ornekYukle(i);
      ses = sentez(m, t, guc, g);
      ses.g = g;
    }
    var id = ++sayac;
    calan[id] = ses;
    if (opts.sure) birak(id, t + opts.sure);
    setTimeout(function () { delete calan[id]; }, Math.max(0, (ses.bitis - ctx.currentTime) * 1000) + 200);
    return id;
  }
  /* Bırak: kısa sönümle sus (susturucu) */
  function birak(id, zaman) {
    var s = calan[id];
    if (!s || !ctx) return;
    var t = Math.max(zaman || ctx.currentTime, ctx.currentTime);
    try {
      s.g.gain.cancelScheduledValues(t);
      s.g.gain.setValueAtTime(s.g.gain.value || 0.8, t);
      s.g.gain.setTargetAtTime(0, t, 0.09);
      s.kaynaklar.forEach(function (k) { try { k.stop(t + 0.6); } catch (e) {} });
    } catch (e) {}
  }
  function hepsiniSustur() { Object.keys(calan).forEach(function (id) { birak(+id); }); }

  /* Metronom tıkı: vurgulu (ölçü başı) daha tiz ve güçlü; ara (sekizlik) kısık */
  function tik(zaman, tur, ses) {
    if (!baglam()) return;
    var t = zaman != null ? zaman : ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain(), f = tur === "vurgu" ? 1760 : tur === "ara" ? 990 : 1320;
    var a = (tur === "ara" ? 0.25 : tur === "vurgu" ? 0.9 : 0.6) * (ses == null ? 1 : ses);
    o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, a), t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g); g.connect(ana); o.start(t); o.stop(t + 0.08);
  }
  /* Ritim oyunu için dokunuş sesi (tahta blok) */
  function tok(zaman) {
    if (!baglam()) return;
    var t = zaman != null ? zaman : ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.05);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(ana); o.start(t); o.stop(t + 0.14);
  }
  /* Doğru/yanlış kısa işaret */
  function bip(iyi) {
    if (!baglam()) return;
    var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    if (iyi) { o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1175, t + 0.08); }
    else { o.frequency.setValueAtTime(220, t); o.frequency.setValueAtTime(185, t + 0.1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g); g.connect(ana); o.start(t); o.stop(t + 0.27);
  }

  /* Metronom zamanlayıcısı: 25 ms'de bir bakar, 120 ms ilerisini Web Audio saatine yazar (setTimeout kaymasından etkilenmez).
     opts: { bpm, olcu (vuruş sayısı), ara (sekizlik tıkı), vurgu, ses, onVurus(vuruşNo, zaman) } */
  function Metronom() {
    var acik = false, sonraki = 0, vurus = 0, zam = null, o = {};
    function planla() {
      while (sonraki < ctx.currentTime + 0.12) {
        var tur = o.vurgu !== false && vurus % o.olcu === 0 ? "vurgu" : "normal";
        tik(sonraki, tur, o.ses);
        if (o.ara) tik(sonraki + 30 / o.bpm, "ara", o.ses);
        if (o.onVurus) (function (v, t) {
          setTimeout(function () { if (acik) o.onVurus(v, t); }, Math.max(0, (t - ctx.currentTime) * 1000));
        })(vurus % o.olcu, sonraki);
        sonraki += 60 / o.bpm; vurus++;
      }
    }
    return {
      baslat: function (opts) {
        if (!baglam()) return;
        o = opts; acik = true; vurus = 0; sonraki = ctx.currentTime + 0.08;
        clearInterval(zam); zam = setInterval(planla, 25); planla();
      },
      ayarla: function (opts) { Object.keys(opts).forEach(function (k) { o[k] = opts[k]; }); },
      durdur: function () { acik = false; clearInterval(zam); zam = null; },
      get acik() { return acik; }
    };
  }

  global.PiyanoSes = {
    baglam: baglam, hazirla: hazirla, cal: cal, birak: birak, hepsiniSustur: hepsiniSustur,
    tik: tik, tok: tok, bip: bip, Metronom: Metronom,
    simdi: function () { return ctx ? ctx.currentTime : 0; },
    ORNEKLER: ORNEKLER
  };
})(window);
