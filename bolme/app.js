/* Gülce'nin Bölme Atölyesi
   Terim kartı (bölünen, bölen, bölüm, kalan), çilek paylaştırma, kalem demetleme,
   sağlama, "doğru mu?" ve terim bulmacası. Soru üretimi logic.js'te.
   İlerleme: localStorage "gulce.bolme" (+ isim soneki), cihazdan dışarı çıkmaz. */
(function () {
  "use strict";
  var G = window.Gulce, L = window.BolmeLogic;
  var $ = function (id) { return document.getElementById(id); };
  var PRACTICE_SIZE = 5;
  var NAME = L.ROLE_NAME;
  var DEF = {
    bolunen: "Bölünen, paylaştırdığımız sayı.",
    bolen: "Bölen, kaça böldüğümüz sayı.",
    bolum: "Bölüm, her birine düşen sayı.",
    kalan: "Kalan, paylaştırınca artan. Kalan her zaman bölenden küçüktür."
  };
  var GAMES = [
    { t: "paylas", icon: "🍓", title: "Eşit paylaştır", text: "Çilekleri tabaklara, yıldız taşlarını roketlere dağıt." },
    { t: "grupla", icon: "🧑‍🚀", title: "Grupla", text: "Kalemleri demetle, astronotları kapsüllere yerleştir." },
    { t: "terim", icon: "🏷️", title: "Terim avı", text: "Parlayan sayının adını bul." },
    { t: "sagla", icon: "✅", title: "Sağlama", text: "Bölüm × bölen + kalan = bölünen" },
    { t: "kontrol", icon: "🔍", title: "Doğru mu?", text: "Bölmedeki hatayı yakala." },
    { t: "bulmaca", icon: "🧩", title: "Terim bulmacası", text: "Üçü belli, dördüncüsü kaç?" }
  ];
  var TOPIC = { terim: "Terim avı", paylas: "Eşit paylaştır", grupla: "Grupla", sagla: "Sağlama", kontrol: "Doğru mu?", bulmaca: "Terim bulmacası" };

  /* ---------------- kayıt ---------------- */
  var data = G.store.get("gulce.bolme", null) || {};
  if (!data.items) data.items = {};
  if (!Array.isArray(data.sessions)) data.sessions = [];   // {date, total, correct, secs}: yalnız günlük set
  if (!data.practice) data.practice = 0;
  function save() { G.store.set("gulce.bolme", data); }

  /* ---------------- isim ---------------- */
  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " Bölme Atölyesi";
    $("title").textContent = G.KIDS + " Bölme Atölyesi";
    $("homeLink").href = G.withKid("../");
  }
  $("doneTitle").textContent = "Tebrikler " + G.KID + "!";

  /* ---------------- Türkçe sesli okuma (Çarpım Makinesi ile aynı ayar) ---------------- */
  var voiceOn = !!G.store.get("gulce.voice", false), voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var tr = (speechSynthesis.getVoices() || []).filter(function (v) { return /^tr/i.test(v.lang); });
    voice = tr.filter(function (v) { return /google|natural|enhanced|premium/i.test(v.name); })[0] || tr[0] || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  /* force: dokunarak istenen okuma (ayar kapalı olsa da okur) */
  function say(text, force) {
    if (!window.speechSynthesis || !text || (!voiceOn && !force)) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "tr-TR"; if (voice) u.voice = voice; u.rate = 0.95;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function renderVoice() {
    var b = $("voiceBtn");
    b.textContent = voiceOn ? "🔊 Sesli oku" : "🔈 Sesli oku";
    b.classList.toggle("on", voiceOn);
    b.setAttribute("aria-pressed", voiceOn ? "true" : "false");
    if (!window.speechSynthesis) b.hidden = true;
  }
  $("voiceBtn").onclick = function () {
    voiceOn = !voiceOn; G.store.set("gulce.voice", voiceOn); renderVoice();
    if (voiceOn) say("Sesli okuma açık");
  };
  renderVoice();

  /* ---------------- kısa sesler ---------------- */
  var actx = null;
  function beep(good) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = "sine"; o.connect(g); g.connect(actx.destination);
      if (good) { o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + .09); }
      else { o.frequency.setValueAtTime(240, t); o.frequency.setValueAtTime(180, t + .12); }
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, t + .28);
      o.start(t); o.stop(t + .3);
    } catch (e) {}
  }
  function pop() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = "triangle"; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(520, t + .08);
      o.connect(g); g.connect(actx.destination);
      g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.0001, t + .1);
      o.start(t); o.stop(t + .11);
    } catch (e) {}
  }

  /* ---------------- yardımcılar ---------------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* Renkli sayı kutusu. Dokununca adını ve değerini okur. */
  function num(value, role, opt) {
    opt = opt || {};
    var e = el("span", "num " + (opt.plain ? "plain" : "t-" + role) + (opt.glow ? " glow" : ""), String(value));
    if (!opt.plain && !opt.silent) e.onclick = function () { say(cap(NAME[role]) + ", " + value, true); };
    return e;
  }
  function cap(s) { return s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1); }

  /* Yatay yazım: 23 ÷ 5 = 4, kalan 3 (labels: altına terim adları) */
  function horizontal(p, opt) {
    opt = opt || {};
    var eq = el("div", "eq");
    function part(v, role) {
      var o = { plain: opt.plain && opt.glow !== role, glow: opt.glow === role, silent: opt.silent };
      if (!opt.labels) return num(v, role, o);
      var w = el("span", "lab t-" + role); w.appendChild(num(v, role, o)); w.appendChild(el("small", null, NAME[role])); return w;
    }
    eq.appendChild(part(p.a, "bolunen"));
    eq.appendChild(el("span", "op", "÷"));
    eq.appendChild(part(p.b, "bolen"));
    eq.appendChild(el("span", "op", "="));
    eq.appendChild(part(p.q, "bolum"));
    if (p.r || opt.showZero) { eq.appendChild(el("span", "op", "kalan")); eq.appendChild(part(p.r, "kalan")); }
    return eq;
  }
  /* Türk usulü alt alta bölme düzeni */
  function longForm(p, opt) {
    opt = opt || {};
    var g = el("div", "uzun");
    function n(v, role) { return num(v, role, { plain: opt.plain && opt.glow !== role, glow: opt.glow === role, silent: opt.silent }); }
    var tl = el("div", "tl"); tl.appendChild(n(p.a, "bolunen"));
    var tr = el("div", "tr"); tr.appendChild(n(p.b, "bolen"));
    var ml = el("div", "ml"); ml.appendChild(el("span", null, "−" + (p.q * p.b)));
    var mr = el("div", "mr"); mr.appendChild(n(p.q, "bolum"));
    var bl = el("div", "bl"); bl.appendChild(n(p.r, "kalan"));
    [tl, tr, ml, mr, bl, el("div")].forEach(function (c) { g.appendChild(c); });
    return g;
  }

  /* ---------------- terim kartı (ana ekran) ---------------- */
  var example = L.problem(Math.random, { rem: true, distinct: true, qMin: 2 });
  function renderTermCard() {
    var c = $("termCard"); c.innerHTML = "";
    var p = example, row = el("div", "termrow");
    row.appendChild(horizontal(p, { labels: true }));
    row.appendChild(longForm(p));
    c.appendChild(row);
    var check = el("div", "check");
    check.appendChild(document.createTextNode("Sağlama: "));
    check.appendChild(el("b", null, p.q + " × " + p.b + " + " + p.r + " = " + p.a));
    c.appendChild(check);
    var leg = el("div", "legend"), info = el("div", "muted", "Bir sayıya ya da terime dokun, sesli okuyayım.");
    L.ROLES.forEach(function (role) {
      var b = el("button", "t-" + role, cap(NAME[role]));
      b.onclick = function () {
        var v = { bolunen: p.a, bolen: p.b, bolum: p.q, kalan: p.r }[role];
        info.textContent = DEF[role] + " Burada " + v + ".";
        say(DEF[role] + " Burada " + v + ".", true);
      };
      leg.appendChild(b);
    });
    var more = el("button", "key small", "Başka örnek");
    more.onclick = function () { example = L.problem(Math.random, { rem: Math.random() < 0.8, distinct: true, qMin: 2 }); renderTermCard(); say(L.spoken(example.a, example.b, example.q, example.r)); };
    leg.appendChild(more);
    c.appendChild(leg); c.appendChild(info);
  }

  /* ---------------- ana ekran ---------------- */
  function renderHome() {
    var doneToday = G.doneOn(data.sessions, G.today());
    $("todayBadge").textContent = doneToday ? "Bugün tamam" : "Bugün yapılmadı";
    $("todayBadge").classList.toggle("on", doneToday);
    var run = data.run && data.run.date === G.today() && data.run.queue.length ? data.run : null;
    $("heroLine").textContent = doneToday ? "Bugünkü set bitti!" : run ? "Kaldığın yerden devam" : "Bugünün seti hazır";
    $("heroSub").textContent = doneToday ? "İstersen bir set daha ya da aşağıdan bir oyun." : run ? run.queue.length + " soru kaldı" : L.SET_SIZE + " soru, yaklaşık 6 dakika";
    $("startBtn").textContent = doneToday ? "Bir set daha" : run ? "Devam et" : "Başla";

    var right = 0, wrong = 0;
    Object.keys(data.items).forEach(function (k) { right += data.items[k].right; wrong += data.items[k].wrong; });
    $("stStreak").textContent = G.dayStreak(data.sessions);
    $("stDone").textContent = data.sessions.length;
    $("stAcc").textContent = "%" + (right + wrong ? Math.round(100 * right / (right + wrong)) : 0);

    renderTermCard();

    var gm = $("games"); gm.innerHTML = "";
    GAMES.forEach(function (g) {
      var b = el("button", "key game");
      b.appendChild(el("span", "gi", g.icon)); b.appendChild(el("b", null, g.title)); b.appendChild(el("span", null, g.text));
      b.onclick = function () { startPractice(g.t); };
      gm.appendChild(b);
    });

    var hl = $("hardList"); hl.innerHTML = "";
    var hard = L.hardList(data);
    if (!hard.length) hl.appendChild(el("div", "empty", "Şimdilik yok. Yanlış yaptığın sorular burada birikir ve sette tekrar gelir."));
    hard.slice(0, 12).forEach(function (k) { hl.appendChild(itemRow(data.items[k].q)); });
  }
  function itemRow(s) {
    var p = L.parts(s), r = el("div", "row panel"), g = el("div", "grow");
    g.appendChild(el("div", null, L.describe(s)));
    g.appendChild(el("small", null, TOPIC[s.t]));
    var b = el("button", "say", "🔊"); b.setAttribute("aria-label", "Dinle");
    b.onclick = function () {
      if (s.t === "terim") say(cap(NAME[s.role]) + ". " + DEF[s.role], true);
      else say(L.spoken(p.a, p.b, p.q, p.r), true);
    };
    r.appendChild(g); r.appendChild(b);
    return r;
  }

  /* ---------------- set akışı ---------------- */
  var run = null, cur = null, mic = null;

  /* Üst geri düğmesi (shared/geri.js): soru ve bitiş ekranından bölümün ana ekranına; Android geri tuşu da aynı */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function show(id) {
    ["home", "quiz", "done"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    scrollTo(0, 0);
    Geri.ayarla(id === "home" ? null : "Bölme Atölyesi", id === "quiz" ? araVer : anaEkranaDon, 1);
  }
  function startDaily() {
    if (data.run && data.run.date === G.today() && data.run.queue.length) run = data.run;
    else run = data.run = { mode: "daily", date: G.today(), queue: L.buildSet(data), total: 0, correct: 0, again: {}, missed: [], started: Date.now() };
    run.total = run.total || run.queue.length;
    save(); show("quiz"); next();
  }
  function startPractice(type) {
    run = { mode: type, date: G.today(), queue: L.practiceSet(type, PRACTICE_SIZE), total: PRACTICE_SIZE, correct: 0, again: {}, missed: [], started: Date.now() };
    show("quiz"); next();
  }
  function stopMic() { if (mic) { mic.cancel(); mic = null; } }
  function next() {
    stopMic();
    $("feedback").hidden = true;
    if (!run.queue.length) return finish();
    cur = run.queue[0];
    var answered = run.total - run.queue.length;
    $("progBar").style.width = Math.round(100 * answered / Math.max(1, run.total)) + "%";
    $("qTopic").textContent = TOPIC[cur.t];
    $("qCount").textContent = (answered + 1) + " / " + run.total;
    var card = $("qCard"); card.innerHTML = "";
    RENDER[cur.t](card, cur);
  }
  /* Sonuç: kayda işle, yanlışsa aynı sette bir kez daha sor */
  function result(ok, msg, tip) {
    stopMic();
    var s = run.queue.shift();
    L.record(data, s, ok, G.today());
    if (ok) run.correct++;
    else {
      if (!run.missed.some(function (m) { return L.keyOf(m) === L.keyOf(s); })) run.missed.push(s);
      var k = L.keyOf(s);
      if (!run.again[k]) { run.again[k] = 1; run.queue.push(L.again(s)); run.total++; }
    }
    save();
    beep(ok);
    var fb = $("feedback");
    fb.className = "feedback " + (ok ? "good" : "bad");
    var t = $("fbText"); t.innerHTML = "";
    t.appendChild(el("b", null, msg || (ok ? "Harika!" : "Olmadı.")));
    if (tip) t.appendChild(el("span", "tip", tip));
    fb.hidden = false;
    $("nextBtn").focus();
  }
  function finish() {
    var secs = Math.round((Date.now() - run.started) / 1000), missed = run.missed.slice();
    if (run.mode === "daily") {
      data.sessions.push({ date: G.today(), total: run.total, correct: run.correct, secs: secs });
      data.run = null;
    } else data.practice++;
    save();
    $("progBar").style.width = "100%";
    $("doneSub").textContent = run.correct + " doğru · " + Math.max(1, Math.round(secs / 60)) + " dakika";
    var dh = $("doneHard"); dh.innerHTML = "";
    if (missed.length) {
      dh.appendChild(el("h2", null, G.KID + ", bunları tekrar edelim"));
      missed.forEach(function (s) { dh.appendChild(itemRow(s)); });
    }
    show("done");
    say("Aferin " + G.KID + "!");
  }

  /* ---------------- sayı cevabı: tuş takımı + mikrofon ---------------- */
  var MIC_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>';
  function numberInput(host, onSubmit) {
    var wrap = el("div", "answer"), disp = el("div", "display empty", "?"), val = "", locked = false;
    var heard = el("div", "heard");
    function setVal(v) { val = v; disp.textContent = v === "" ? "?" : v; disp.classList.toggle("empty", v === ""); ok.disabled = v === ""; }
    function submit() { if (locked || val === "") return; locked = true; stopMic(); onSubmit(parseInt(val, 10)); }
    var pad = el("div", "pad"), ok;
    "1234567890".split("").forEach(function (d) {
      var b = el("button", "key", d);
      b.onclick = function () { if (!locked && val.length < 3) setVal((val === "0" ? "" : val) + d); };
      pad.appendChild(b);
    });
    var del = el("button", "key", "⌫"); del.setAttribute("aria-label", "Sil");
    del.onclick = function () { if (!locked) setVal(val.slice(0, -1)); };
    ok = el("button", "key primary", "Tamam"); ok.disabled = true; ok.onclick = submit;
    pad.appendChild(del); pad.appendChild(ok);
    wrap.appendChild(disp);
    if (window.GulceMic && GulceMic.supported) {
      var mb = el("button", "mic"); mb.setAttribute("aria-label", "Sesle söyle"); mb.innerHTML = MIC_SVG;
      wrap.appendChild(mb);
      stopMic();
      mic = GulceMic.create(mb, {
        lang: "tr-TR",
        onText: function (t) { heard.className = "heard"; heard.textContent = t; },
        onHint: function (code, msg) { heard.className = "heard hint"; heard.textContent = msg; },
        onSend: function (t, alts) {
          var n = L.parseNumber(t);
          for (var i = 0; n == null && alts && i < alts.length; i++) n = L.parseNumber(alts[i]);
          if (n == null || n > 999) { heard.className = "heard hint"; heard.textContent = "“" + t + "” içinde sayı duyamadım. Bir daha söyler misin?"; return; }
          setVal(String(n)); submit();
        }
      });
    }
    host.appendChild(wrap); host.appendChild(pad); host.appendChild(heard);
    return { lock: function () { locked = true; ok.disabled = true; } };
  }
  /* Sırayla birkaç sayı sorusu: [{text, role, answer}] → done(hepsiDoğru, verilen cevaplar) */
  function askNumbers(card, list, done) {
    var area = el("div", "board"), i = 0, allOk = true, given = [];
    card.appendChild(area);
    function step() {
      area.innerHTML = "";
      if (i >= list.length) return done(allOk, given);
      var q = list[i], p = el("div", "prompt");
      p.appendChild(document.createTextNode(q.text + " "));
      area.appendChild(p);
      var note = el("div", "hint");
      say(q.text);
      numberInput(area, function (n) {
        given.push(n);
        if (n === q.answer) { beep(true); note.style.color = "var(--lime)"; note.textContent = "Doğru: " + n; }
        else { allOk = false; beep(false); note.style.color = ""; note.textContent = "Doğrusu " + q.answer + " (" + n + " dedin)"; }
        i++;
        setTimeout(step, n === q.answer ? 700 : 1600);
      });
      area.appendChild(note);
    }
    step();
  }
  function choices(card, options, answer, onDone) {
    var box = el("div", "opts"), locked = false;
    options.forEach(function (o) {
      var b = el("button", "key opt", o.label);
      b.onclick = function () {
        if (locked) return; locked = true;
        var ok = o.value === answer;
        b.classList.add(ok ? "right" : "wrong");
        if (!ok) box.querySelectorAll(".opt").forEach(function (x, i) { if (options[i].value === answer) x.classList.add("right"); });
        onDone(ok, o.value);
      };
      box.appendChild(b);
    });
    card.appendChild(box);
  }
  function solvedLine(card, p) {
    var w = el("div", "solved"); w.appendChild(horizontal(p, { labels: true, showZero: true })); card.appendChild(w);
    return w;
  }

  /* ---------------- soru türleri ---------------- */
  var RENDER = {
    terim: function (card, s) {
      var p = L.parts(s);
      card.appendChild(el("div", "ask", "Parlayan sayının adı ne?"));
      card.appendChild(s.layout === "uzun" ? longForm(p, { plain: true, glow: s.role, silent: true }) : horizontal(p, { plain: true, glow: s.role, silent: true, showZero: true }));
      say("Parlayan sayının adı ne?");
      choices(card, shuffle(L.ROLES).map(function (r) { return { label: cap(NAME[r]), value: r }; }), s.role, function (ok, v) {
        var val = { bolunen: p.a, bolen: p.b, bolum: p.q, kalan: p.r }[s.role];
        say(val + ", " + NAME[s.role] + ".", true);
        result(ok, ok ? "Doğru! " + val + " " + NAME[s.role] + "." : val + " " + NAME[s.role] + ", " + NAME[v] + " değil.", DEF[s.role]);
      });
    },

    paylas: function (card, s) {
      var p = L.parts(s), plates = [], rest = 0, basket = s.a, manualRounds = 0, finished = false;
      var T = L.SHARE[s.theme] || L.SHARE.cilek, ICON = T.icon;
      var task = s.a + " " + T.whatAcc + " " + s.b + " " + T.boxDat + " eşit paylaştır.";
      card.appendChild(el("div", "prompt", task));
      card.appendChild(el("div", "ask", "Birini bir " + T.boxDat + " sürükle ya da " + T.boxDat + " dokun. Hepsine eşit düşsün, artanlar " + T.restDat + "."));
      say(task);
      var board = el("div", "board");
      var bask = el("div", "basket"), plateRow = el("div", "plates"), restBox = el("div", "rest t-kalan"), hint = el("div", "hint"), tools = el("div", "tools");
      var dealBtn = el("button", "key", "Her birine birer tane daha"); dealBtn.hidden = true;
      tools.appendChild(dealBtn);
      board.appendChild(bask); board.appendChild(plateRow); board.appendChild(restBox); board.appendChild(tools); board.appendChild(hint);
      card.appendChild(board);
      for (var i = 0; i < s.b; i++) {
        (function (i) {
          var pl = el("button", "plate" + (T.style === "pod" ? " pod" : "")); pl.dataset.i = i; pl.setAttribute("aria-label", (i + 1) + ". " + T.box);
          pl.onclick = function () { toPlate(i); };
          plates.push({ n: 0, el: pl }); plateRow.appendChild(pl);
        })(i);
      }
      restBox.onclick = toRest;
      function min() { return Math.min.apply(null, plates.map(function (x) { return x.n; })); }
      function allEqual() { var m = min(); return plates.every(function (x) { return x.n === m; }); }
      function draw() {
        bask.innerHTML = ""; bask.appendChild(el("div", "label", T.store + ": " + basket + " " + T.what));
        for (var k = 0; k < basket; k++) { var f = el("span", "fruit", ICON); f.addEventListener("pointerdown", drag); bask.appendChild(f); }
        plates.forEach(function (x) {
          x.el.innerHTML = "";
          if (T.boxIcon) x.el.appendChild(el("span", "podicon", T.boxIcon));
          for (var k = 0; k < x.n; k++) x.el.appendChild(el("span", "fruit", ICON));
          if (x.n) x.el.appendChild(el("span", "count", String(x.n)));
        });
        restBox.innerHTML = ""; restBox.appendChild(el("div", "label", T.rest));
        for (var r = 0; r < rest; r++) restBox.appendChild(el("span", "fruit", ICON));
        dealBtn.hidden = !(manualRounds >= 1 && allEqual() && basket >= s.b);
      }
      function toPlate(i) {
        if (finished || !basket) return;
        if (allEqual() && basket < s.b) { hint.textContent = "Her " + T.boxDat + " birer tane daha yetmiyor. Artanları " + T.restDat + " koy."; beep(false); return; }
        if (plates[i].n > min()) { hint.textContent = "Bu " + T.boxLoc + " fazla oldu. Önce diğerlerine ver, hepsine eşit düşsün."; beep(false); return; }
        plates[i].n++; basket--; pop(); hint.textContent = "";
        if (allEqual()) manualRounds++;
        after();
      }
      function toRest() {
        if (finished || !basket) return;
        if (!allEqual() || basket >= s.b) { hint.textContent = "Hâlâ her " + T.boxDat + " birer tane verebilirsin. Kalanlara sadece yetmeyenler gider."; beep(false); return; }
        rest++; basket--; pop(); hint.textContent = "";
        after();
      }
      dealBtn.onclick = function () {
        if (!(allEqual() && basket >= s.b)) return;
        plates.forEach(function (x) { x.n++; }); basket -= s.b; pop(); after();
      };
      function after() {
        draw();
        if (basket === 0 && !finished) { finished = true; dealBtn.hidden = true; setTimeout(ask, 500); }
      }
      /* sürükle bırak */
      function drag(e) {
        if (finished) return;
        e.preventDefault();
        var ghost = el("div", "ghost", ICON), sx = e.clientX, sy = e.clientY, over = null, moved = false;
        document.body.appendChild(ghost);
        function at(x, y) { ghost.style.left = x + "px"; ghost.style.top = y + "px"; }
        function target(x, y) { var t = document.elementFromPoint(x, y); return t && t.closest ? t.closest(".plate, .rest") : null; }
        at(sx, sy);
        function move(ev) {
          if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 8) moved = true;
          at(ev.clientX, ev.clientY);
          var t = target(ev.clientX, ev.clientY);
          if (t !== over) { if (over) over.classList.remove("over"); over = t; if (over) over.classList.add("over"); }
        }
        function up(ev) {
          removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
          ghost.remove(); if (over) over.classList.remove("over");
          var t = target(ev.clientX, ev.clientY);
          if (!moved && !t) { hint.textContent = "Birini bir " + T.boxDat + " sürükle ya da " + T.boxDat + " dokun."; return; }
          if (t && t.classList.contains("plate")) toPlate(+t.dataset.i);
          else if (t) toRest();
        }
        addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
      }
      function ask() {
        tools.remove(); hint.remove();
        askNumbers(card, [
          { text: "Her " + T.boxLoc + " kaç " + T.what + " var?", answer: p.q },
          { text: T.restLoc + " kaç " + T.what + " var?", answer: p.r }
        ], function (ok) {
          solvedLine(card, p);
          say(L.spoken(p.a, p.b, p.q, p.r));
          result(ok, ok ? "Eşit paylaştırdın!" : "Bir daha bakalım.",
            "Her " + T.boxDat + " " + p.q + " " + T.what + " düştü (bölüm). " + (p.r ? p.r + " " + T.what + " arttı (kalan)." : "Hiç artmadı, kalan 0."));
        });
      }
      draw();
    },

    grupla: function (card, s) {
      var p = L.parts(s), left = s.a, sel = [], bundles = 0, manual = 0, finished = false, pending = false;
      var T = L.GROUP[s.theme] || L.GROUP.kalem;
      var task = s.a + " " + T.whatAcc + " " + L.DIST[s.b] + " " + T.groupDat + " ayır.";
      card.appendChild(el("div", "prompt", task));
      card.appendChild(el("div", "ask", cap(T.whatPlDat) + " tek tek dokun. " + s.b + " tane seçince bir " + T.group + " olur."));
      say(task);
      var field = el("div", "field"), bun = el("div", "bundles"), tools = el("div", "tools"), hint = el("div", "hint");
      var auto = el("button", "key", "Bir " + T.group + " daha yap"); auto.hidden = true; tools.appendChild(auto);
      [field, bun, tools, hint].forEach(function (x) { card.appendChild(x); });
      var pens = [];
      field.appendChild(el("div", "label", cap(T.whatPl)));
      for (var i = 0; i < s.a; i++) {
        (function () {
          var b = el("button", "pen", T.icon); b.setAttribute("aria-label", T.what);
          b.onclick = function () { tap(b); };
          pens.push(b); field.appendChild(b);
        })();
      }
      function tap(b) {
        if (finished || pending || b.classList.contains("left") || b.hidden) return;
        var at = sel.indexOf(b);
        if (at >= 0) { sel.splice(at, 1); b.classList.remove("sel"); return; }
        sel.push(b); b.classList.add("sel"); pop();
        hint.textContent = sel.length + " / " + s.b;
        if (sel.length === s.b) { manual++; pending = true; setTimeout(makeBundle, 250); }
      }
      function makeBundle() {
        sel.forEach(function (b) { b.hidden = true; b.classList.remove("sel"); }); sel = []; pending = false;
        left -= s.b; bundles++;
        bun.appendChild(el("span", "bundle t-bolum", T.icon + "×" + s.b));
        say(bundles + ". " + T.group);
        hint.textContent = "";
        check();
      }
      auto.onclick = function () {
        if (left < s.b || pending) return;
        sel.forEach(function (b) { b.classList.remove("sel"); }); sel = [];
        pens.filter(function (b) { return !b.hidden; }).slice(0, s.b).forEach(function (b) { sel.push(b); });
        makeBundle();
      };
      function check() {
        auto.hidden = !(manual >= 2 && left >= s.b);
        if (left >= s.b) return;
        finished = true; auto.hidden = true;
        pens.forEach(function (b) { if (!b.hidden) b.classList.add("left"); });
        if (left) field.querySelector(".label").textContent = "Artan " + T.whatPl;
        setTimeout(function () {
          tools.remove(); hint.remove();
          askNumbers(card, [
            { text: "Kaç " + T.group + " oldu?", answer: p.q },
            { text: "Kaç " + T.what + " arttı?", answer: p.r }
          ], function (ok) {
            solvedLine(card, p);
            say(L.spoken(p.a, p.b, p.q, p.r));
            result(ok, ok ? "Gruplar hazır!" : "Bir daha bakalım.",
              p.q + " " + T.group + " oldu (bölüm). " + (p.r ? p.r + " " + T.what + " arttı (kalan)." : "Hiç artmadı, kalan 0."));
          });
        }, 500);
      }
    },

    sagla: function (card, s) {
      var p = L.parts(s);
      card.appendChild(el("div", "ask", "Bu bölmenin sağlamasını yap"));
      card.appendChild(horizontal(p, { showZero: true }));
      var line = el("div", "eq");
      line.appendChild(num(p.q, "bolum")); line.appendChild(el("span", "op", "×")); line.appendChild(num(p.b, "bolen"));
      line.appendChild(el("span", "op", "+")); line.appendChild(num(p.r, "kalan")); line.appendChild(el("span", "op", "= ?"));
      card.appendChild(line);
      say("Sağlama. " + p.q + " kere " + p.b + ", artı " + p.r + " kaç eder?");
      numberInput(card, function (n) {
        var ok = n === p.a;
        result(ok, ok ? "Doğru! " + p.a + " çıktı, bölme doğru." : "Doğrusu " + p.a + ".",
          p.q + " × " + p.b + " = " + (p.q * p.b) + ", " + (p.q * p.b) + " + " + p.r + " = " + p.a + ". Sağlamada bölüneni buluruz.");
      });
    },

    kontrol: function (card, s) {
      var shown = { a: s.a, b: s.b, q: s.q, r: s.r }, ok = L.answerOf(s), why = L.kontrolReason(s), p = L.parts(s);
      card.appendChild(el("div", "ask", "Bu bölme doğru mu?"));
      card.appendChild(horizontal(shown, { showZero: true }));
      say("Bu bölme doğru mu? " + L.spoken(s.a, s.b, s.q, s.r));
      choices(card, [{ label: "Doğru ✓", value: true }, { label: "Yanlış ✗", value: false }], ok, function (right) {
        var tip;
        if (ok) tip = "Sağlama: " + s.q + " × " + s.b + " + " + s.r + " = " + s.a + ". Kalan " + s.r + ", bölen " + s.b + ": kalan bölenden küçük.";
        else if (why === "kalan") tip = "Kalan " + s.r + ", bölen " + s.b + ". Kalan bölenden küçük olmalı, her birine bir tane daha verilebilirdi. Doğrusu: " + L.equation(p.a, p.b, p.q, p.r) + ".";
        else tip = "Sağlama tutmuyor: " + s.q + " × " + s.b + " + " + s.r + " = " + (s.q * s.b + s.r) + ", ama bölünen " + s.a + ". Doğrusu: " + L.equation(p.a, p.b, p.q, p.r) + ".";
        say(tip);
        result(right, right ? (ok ? "Evet, doğru!" : "Yakaladın, yanlış!") : (ok ? "Aslında doğru." : "Aslında yanlış."), tip);
      });
    },

    bulmaca: function (card, s) {
      var p = L.parts(s), v = { bolunen: p.a, bolen: p.b, bolum: p.q, kalan: p.r };
      var given = s.find === "bolunen" ? ["bolen", "bolum", "kalan"] : s.find === "bolen" ? ["bolunen", "bolum", "kalan"] : ["bolunen", "bolen"];
      card.appendChild(el("div", "ask", "Terim bulmacası"));
      var line = el("div", "eq"), spoken = [];
      given.forEach(function (r) {
        var w = el("span", "lab t-" + r); w.appendChild(num(v[r], r)); w.appendChild(el("small", null, NAME[r]));
        line.appendChild(w); spoken.push(cap(NAME[r]) + " " + v[r]);
      });
      card.appendChild(line);
      var q = cap(NAME[s.find]) + " kaç?";
      var pr = el("div", "prompt"); pr.appendChild(document.createTextNode(q)); card.appendChild(pr);
      say(spoken.join(", ") + ". " + q);
      var how = {
        bolunen: "Bölünen = bölüm × bölen + kalan: " + p.q + " × " + p.b + " + " + p.r + " = " + p.a + ".",
        bolen: "Bölünenden kalanı çıkar, bölüme böl: (" + p.a + " − " + p.r + ") ÷ " + p.q + " = " + p.b + ".",
        bolum: p.q + " × " + p.b + " = " + (p.q * p.b) + " sığıyor, " + (p.q + 1) + " × " + p.b + " = " + ((p.q + 1) * p.b) + " sığmıyor. Bölüm " + p.q + ".",
        kalan: p.q + " × " + p.b + " = " + (p.q * p.b) + ", " + p.a + " − " + (p.q * p.b) + " = " + p.r + ". Kalan bölenden küçük."
      }[s.find];
      numberInput(card, function (n) {
        var ok = n === v[s.find];
        result(ok, ok ? "Bildin! " + cap(NAME[s.find]) + " " + v[s.find] + "." : "Doğrusu " + v[s.find] + ".", how);
      });
    }
  };

  /* ---------------- olaylar ---------------- */
  $("startBtn").onclick = startDaily;
  $("nextBtn").onclick = next;
  function araVer() {
    stopMic();
    if (run && run.mode === "daily") { data.run = run; save(); }
    run = null; renderHome(); show("home");
  }
  function anaEkranaDon() { renderHome(); show("home"); }

  renderHome();
  G.registerSW("../sw.js");

  // test ve hata ayıklama için
  window.__bolme = { data: data, logic: L, start: startDaily, practice: startPractice, get run() { return run; } };
})();
