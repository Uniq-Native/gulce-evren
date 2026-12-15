/* BİLSEM Deneme Uçuşu
   Tam deneme (40), kısa deneme (20) ve tür çalışması (6, süresiz, geri bildirimli).
   Deneme akışı tablet sınavına benzer: her sorunun süresi var, son 10 saniye sağ üstte sayılır,
   süre bitince soru boş sayılır ve sonraki gelir, geri dönülmez. Sonuç en sonda görülür.
   Gerçek sınavdaki gibi soru yazısı (kök) ekranda yok: soru yalnız şekil ve şıklarla gelir; kök metin aria-label olarak durur.
   Tür çalışmasında "Alıştırma" anahtarı (varsayılan kapalı) açılırsa kök metin görünür; denemede hiç görünmez.
   Görsel hafızada "bak" aşaması göz işareti ve geri sayımla anlatılır.
   İlerleme: localStorage "gulce.bilsem" (shared/bulut.js açıksa buluta da yazılır, veli ekranında görünür). */
(function () {
  "use strict";
  var G = window.Gulce, L = window.BilsemLogic;
  var $ = function (id) { return document.getElementById(id); };
  var LETTERS = ["A", "B", "C", "D"];
  var TYPE_TEXT = {
    oruntu: "Sıradaki şekli bul.", matris: "Tablodaki boş kutu.", analoji: "Şekil nasıl dönüştü?", farkli: "Diğerlerine benzemeyeni bul.",
    sayi: "Sayıların kuralını yakala.", kodlama: "Şekilleri sayıya çevir.", ayna: "Aynada ve suda nasıl görünür?",
    kup: "Görünmeyenleri de say.", "kup-cevir": "Dönen küpün sıradaki hâli.", "kup-acinim": "Küp açılınca nasıl görünür?", hafiza: "Bak, aklında tut, hatırla.",
    parca: "Resimden kesilen parçayı bul."
  };

  /* ---------------- kayıt ---------------- */
  var data = G.store.get("gulce.bilsem", null) || {};
  if (!Array.isArray(data.sessions)) data.sessions = [];
  data.alistirma = data.alistirma === true;   // tür çalışmasında soru yazısını göster (varsayılan kapalı)   // {date, time, mode, total, correct, blank, secs, byType:{tür:[doğru, toplam]}}
  delete data.voice;   // sesli okuma kaldırıldı: soruları Gülce kendisi okuyor
  function save() { if (data.sessions.length > 200) data.sessions = data.sessions.slice(-200); G.store.set("gulce.bilsem", data); }

  if (G.KID !== G.DEFAULT_KID) $("homeLink").href = G.withKid("../");


  /* ---------------- yardımcılar ---------------- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* Üst geri düğmesi (shared/geri.js): soru ve bitiş ekranından deneme menüsüne; Android geri tuşu da aynı */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function show(id) {
    ["home", "quiz", "done"].forEach(function (s) { $(s).classList.toggle("on", s === id); }); scrollTo(0, 0);
    Geri.ayarla(id === "home" ? null : "Deneme menüsü", id === "quiz" ? cik : anaEkranaDon, 1);
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function nowTime() { var d = new Date(); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  function pct(c, t) { return t ? Math.round(100 * c / t) : 0; }
  function mins(secs) { var m = Math.round(secs / 60); return m < 1 ? "1 dakikadan kısa" : m + " dakika"; }
  var actx = null;
  function beep(good) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = "sine"; o.connect(g); g.connect(actx.destination);
      if (good) { o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + .09); }
      else { o.frequency.setValueAtTime(240, t); o.frequency.setValueAtTime(180, t + .12); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28);
      o.start(t); o.stop(t + .3);
    } catch (e) {}
  }

  /* ---------------- ana ekran ---------------- */
  function renderHome() {
    var exams = data.sessions.filter(function (s) { return s.mode !== "calis"; });
    $("stCount").textContent = exams.length;
    var last = exams[exams.length - 1];
    $("stLast").textContent = last ? last.correct + "/" + last.total : "-";
    var best = exams.reduce(function (b, s) { return !b || pct(s.correct, s.total) > pct(b.correct, b.total) ? s : b; }, null);
    $("stBest").textContent = best ? "%" + pct(best.correct, best.total) : "-";

    var al = $("alistirma"); al.checked = data.alistirma;
    var box = $("types"); box.textContent = "";
    L.TYPES.forEach(function (t) {
      var b = el("button", "key type");
      b.appendChild(el("span", "ti", L.TYPE_ICON[t]));
      b.appendChild(el("b", null, L.TYPE_NAME[t]));
      var acc = typeAcc(t);
      b.appendChild(el("span", null, acc ? TYPE_TEXT[t] + " Başarı %" + acc.p : TYPE_TEXT[t]));
      b.onclick = function () { start("calis", t); };
      box.appendChild(b);
    });

    var rec = $("recent"); rec.textContent = "";
    var list = data.sessions.slice(-6).reverse();
    if (!list.length) rec.appendChild(el("p", "empty", "Henüz deneme yok. İlk uçuş seni bekliyor!"));
    list.forEach(function (s) {
      var r = el("div", "row panel"), g = el("div", "grow");
      g.appendChild(el("div", null, s.mode === "tam" ? "Tam deneme" : s.mode === "kisa" ? "Kısa deneme" : "Çalışma: " + (L.TYPE_NAME[s.type] || "")));
      g.appendChild(el("small", null, s.date.slice(8) + "." + s.date.slice(5, 7) + " " + (s.time || "") + " · " + mins(s.secs) + (s.blank ? " · " + s.blank + " boş" : "")));
      r.appendChild(g);
      r.appendChild(el("b", null, s.correct + "/" + s.total));
      rec.appendChild(r);
    });
  }
  /* son 5 oturumdaki tür başarısı */
  function typeAcc(t) {
    var c = 0, n = 0;
    data.sessions.slice(-5).forEach(function (s) { var x = s.byType && s.byType[t]; if (x) { c += x[0]; n += x[1]; } });
    return n ? { c: c, n: n, p: pct(c, n) } : null;
  }

  /* ---------------- oturum ---------------- */
  var run = null, timer = null;
  function start(mode, type) {
    var qs = mode === "calis" ? L.practice(type) : L.exam(mode === "tam" ? "full" : "short");
    run = { mode: mode, type: type, qs: qs, i: 0, picks: [], t0: Date.now(), busy: false };
    $("qTopic").textContent = mode === "calis" ? L.TYPE_ICON[type] + " " + L.TYPE_NAME[type] : "";
    $("skipBtn").hidden = mode === "calis";
    $("timeBar").parentNode.classList.toggle("off", mode === "calis");
    show("quiz");

    setTimeout(function () { if (run) ask(); }, mode === "calis" ? 0 : 3500);
    if (mode !== "calis") { $("qAsk").textContent = "Deneme başlıyor…"; $("qAsk").hidden = false; $("qStem").textContent = ""; $("qOpts").textContent = ""; $("qCount").textContent = ""; }
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } $("clock").hidden = true; }
  /* bar: süre çubuğu ve son 10 saniye; saat: sayaç baştan görünür (görsel hafıza bakma süresi) */
  function countdown(secs, onEnd, bar, saat) {
    stopTimer();
    var end = Date.now() + secs * 1000, tb = $("timeBar");
    tb.style.transition = "none"; tb.style.transform = "scaleX(1)";
    timer = setInterval(function () {
      var left = Math.max(0, end - Date.now()), s = Math.ceil(left / 1000);
      if (bar) tb.style.transform = "scaleX(" + (left / (secs * 1000)) + ")";
      var c = $("clock");
      if ((bar && s <= 10) || saat) { c.hidden = false; c.textContent = s; }
      if (left <= 0) { stopTimer(); onEnd(); }
    }, 200);
  }

  function ask() {
    var q = run.qs[run.i], exam = run.mode !== "calis";
    run.busy = false;
    $("progBar").style.width = (100 * run.i / run.qs.length) + "%";
    $("qCount").textContent = (run.i + 1) + " / " + run.qs.length;
    $("feedback").hidden = true;
    $("skipBtn").disabled = false;
    if (q.memo) {
      /* görsel hafıza: önce bak (göz işareti + geri sayım), sonra soru */
      kok(q.memoAsk, exam);
      var st = $("qStem"); st.innerHTML = q.memo; st.classList.add("memo"); st.hidden = false;
      $("qOpts").textContent = ""; $("skipBtn").disabled = true;
      run.busy = true;
      countdown(q.memoSecs, function () { st.classList.remove("memo"); render(q, exam); }, false, true);
      return;
    }
    render(q, exam);
  }
  /* Soru kökü: ekranda yalnız alıştırma açıkken (tür çalışması), her zaman aria-label olarak */
  function kok(text, exam) {
    var goster = !exam && data.alistirma, a = $("qAsk");
    a.textContent = goster ? text : ""; a.hidden = !goster;
    $("qCard").setAttribute("aria-label", text);
  }
  function render(q, exam) {
    run.busy = false;
    kok(q.ask, exam);
    $("qCard").classList.toggle("parca", q.type === "parca");   // kayıp parça: resim ve 2×2 parça yan yana
    var st = $("qStem"); st.classList.remove("memo");
    if (q.stem) { st.innerHTML = q.stem; st.hidden = false; } else { st.textContent = ""; st.hidden = true; }
    var box = $("qOpts"); box.textContent = "";
    q.options.forEach(function (svg, k) {
      var b = el("button", "key opt");
      b.innerHTML = svg;
      b.insertBefore(el("span", "L", LETTERS[k]), b.firstChild);
      b.setAttribute("aria-label", "Seçenek " + LETTERS[k]);
      b.onclick = function () { choose(k, b); };
      box.appendChild(b);
    });
    run.qStart = Date.now();
    if (exam) countdown(q.secs, function () { choose(-1, null); }, true);
    else stopTimer();
  }
  function choose(k, btn) {
    if (!run || run.busy) return;
    run.busy = true;
    var q = run.qs[run.i];
    run.picks[run.i] = k;
    if (run.mode !== "calis") {
      stopTimer();
      if (btn) btn.classList.add("picked");
      setTimeout(next, btn ? 350 : 150);
      return;
    }
    /* çalışma: anında geri bildirim ve kural */
    var opts = $("qOpts").children, ok = k === q.answer;
    if (btn && !ok) btn.classList.add("wrong");
    opts[q.answer].classList.add("right");
    if (q.solved) $("qStem").innerHTML = q.solved;   // kayıp parça: doğru parça resme yerleşir
    beep(ok);
    var fb = $("fbText"); fb.textContent = "";
    fb.appendChild(el("span", ok ? "ok" : "no", ok ? "Doğru! " : "Doğrusu " + LETTERS[q.answer] + ". "));
    fb.appendChild(document.createTextNode(q.why));
    $("feedback").hidden = false;
  }
  function next() {
    run.i++;
    if (run.i >= run.qs.length) return finish();
    ask();
  }
  $("nextBtn").onclick = next;
  $("skipBtn").onclick = function () { choose(-1, null); };
  function cik() {
    if (run && run.mode !== "calis" && run.i > 0 && !confirm("Denemeden çıkılsın mı? Bu deneme kaydedilmez.")) return;
    stopTimer(); run = null; renderHome(); show("home");
  }

  function finish() {
    stopTimer();
    var byType = {}, correct = 0, blank = 0;
    run.qs.forEach(function (q, i) {
      var p = run.picks[i], ok = p === q.answer;
      if (ok) correct++; if (p === -1 || p == null) blank++;
      byType[q.type] = byType[q.type] || [0, 0];
      byType[q.type][1]++; if (ok) byType[q.type][0]++;
    });
    var secs = Math.round((Date.now() - run.t0) / 1000), total = run.qs.length;
    var s = { date: G.today(), time: nowTime(), mode: run.mode, total: total, correct: correct, blank: blank, secs: secs, byType: byType };
    if (run.type) s.type = run.type;
    data.sessions.push(s); save();
    $("progBar").style.width = "100%";

    var p = pct(correct, total);
    $("doneTitle").textContent = p >= 80 ? "Harika uçuş " + G.KID + "!" : p >= 50 ? "Güzel uçuş " + G.KID + "!" : "Uçuş tamam " + G.KID + ", çalıştıkça yükseleceksin!";
    $("doneScore").textContent = correct + " / " + total;
    $("doneSub").textContent = "%" + p + " doğru" + (blank ? " · " + blank + " boş" : "") + " · " + mins(secs);
    var tb = $("byType"); tb.textContent = "";
    if (run.mode !== "calis") {
      L.TYPES.forEach(function (t) {
        var x = byType[t]; if (!x) return;
        var tr = el("tr"), pp = pct(x[0], x[1]);
        tr.appendChild(el("td", null, L.TYPE_ICON[t] + " " + L.TYPE_NAME[t]));
        var bar = el("div", "bar"), i = el("i", pp >= 75 ? "" : pp >= 50 ? "mid" : "low"); i.style.width = pp + "%"; bar.appendChild(i);
        var td = el("td"); td.appendChild(bar); tr.appendChild(td);
        tr.appendChild(el("td", "n", x[0] + "/" + x[1]));
        tb.appendChild(tr);
      });
    }
    var wrong = run.qs.filter(function (q, i) { return run.picks[i] !== q.answer; }).length;
    $("reviewBtn").hidden = !wrong || run.mode === "calis";
    $("review").hidden = true; $("review").textContent = "";
    show("done");
  }
  $("reviewBtn").onclick = function () {
    var box = $("review"); box.textContent = "";
    run.qs.forEach(function (q, i) {
      var p = run.picks[i]; if (p === q.answer) return;
      var c = el("div", "panel");
      c.appendChild(el("div", "ask", (i + 1) + ". " + q.ask));
      if (q.memo) { var m = el("div", "stem"); m.innerHTML = q.memo; c.appendChild(m); }
      if (q.stem) { var st = el("div", "stem"); st.innerHTML = q.solved || q.stem; c.appendChild(st); }
      var o = el("div", "opts" + (q.type === "parca" ? " parca" : ""));
      q.options.forEach(function (svg, k) {
        var b = el("div", "key opt" + (k === q.answer ? " right" : k === p ? " wrong" : ""));
        b.innerHTML = svg; b.insertBefore(el("span", "L", LETTERS[k]), b.firstChild);
        o.appendChild(b);
      });
      c.appendChild(o);
      c.appendChild(el("div", "why", (p === -1 || p == null ? "Boş bırakıldı. " : "") + "Doğrusu " + LETTERS[q.answer] + ". " + q.why));
      box.appendChild(c);
    });
    box.hidden = false;
    box.scrollIntoView({ behavior: "smooth" });
  };
  function anaEkranaDon() { run = null; renderHome(); show("home"); }
  $("fullBtn").onclick = function () { start("tam"); };
  $("shortBtn").onclick = function () { start("kisa"); };
  $("alistirma").onchange = function () { data.alistirma = this.checked; save(); };

  renderHome();
  G.registerSW("../sw.js");
})();
