/* Ses ve kelime oyunları: phonics (harf-ses) basamakları ve Dolch sık kelimeleri.
   İçerik: content/phonics.json, content/dolch.json. Mantık: logic.js (SesLogic).
   Oyunlar: "Sesi duy, harfi seç", "Kelimeyi kur", "Hızlı bakış" (sight word flash). Ses: speechSynthesis, en-US.
   İlerleme: Gulce.store "gulce.ses" (+ isim/veli soneki), localStorage'a doğrudan yazılmaz. */
(function () {
  "use strict";
  var G = window.Gulce, S = window.SesLogic;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- kayıt ---------------- */
  var data = G.store.get("gulce.ses", null) || {};
  if (!data.items || typeof data.items !== "object") data.items = {};   // "p:cat" / "d:the": {box, due, seen, right, wrong, last}
  if (!Array.isArray(data.sessions)) data.sessions = [];               // {date, total, correct, secs, up}
  function save() { G.store.set("gulce.ses", data); }

  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " Ses ve Kelime Oyunları";
    $("title").textContent = G.KIDS + " Ses ve Kelime Oyunları";
    $("homeLink").href = G.withKid("../");
  }

  /* ---------------- ses ---------------- */
  var voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices() || [];
    var us = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); });
    var en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var pref = function (l) { return l.filter(function (v) { return /google|natural|enhanced|premium|samantha/i.test(v.name); })[0] || l[0]; };
    voice = pref(us) || pref(en) || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, rate, queue) {
    if (!window.speechSynthesis || !text) return;
    try {
      if (!queue) speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US"; if (voice) u.voice = voice; u.rate = rate || 0.85;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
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

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------------- içerik ---------------- */
  var lib = null;
  function getJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function loadAll() {
    return Promise.all([getJSON("content/dolch.json"), getJSON("content/phonics.json")]).then(function (r) { lib = S.build(r[0], r[1]); });
  }

  /* ---------------- ana ekran ---------------- */
  function itemTile(x) {
    var t = el("button", "wtile");
    var g = el("div", "grow");
    g.appendChild(el("b", null, x.word)); g.appendChild(el("small", null, x.tr));
    t.appendChild(g);
    var b = S.boxOf(data, x.key);
    t.appendChild(el("span", "dot", b >= 5 ? "⭐" : b > 0 ? S.ORBIT[b - 1].icon : "·"));
    t.onclick = function () { say(x.word); };
    t.setAttribute("aria-label", x.word + ", " + x.tr);
    return t;
  }
  function renderHome() {
    var today = G.today(), doneToday = G.doneOn(data.sessions, today);
    $("todayBadge").textContent = doneToday ? "Bugün tamam" : "Bugün yapılmadı";
    $("todayBadge").classList.toggle("on", doneToday);
    var run = data.run && data.run.date === today && data.run.queue && data.run.queue.length ? data.run : null;
    $("heroLine").textContent = doneToday ? "Bugünkü görev bitti!" : run ? "Kaldığın yerden devam" : "Bugünün ses görevi hazır";
    $("heroSub").textContent = doneToday ? "İstersen bir tur daha yapabilirsin." : run ? run.queue.length + " soru kaldı" : S.SET_SIZE + " soru, yaklaşık 4 dakika";
    $("startBtn").textContent = doneToday ? "Bir tur daha" : run ? "Devam et" : "Başla";

    var sm = S.summary(lib, data);
    $("stepLine").textContent = "Basamak " + (sm.step + 1) + "/" + sm.steps + ": " + sm.stepTitle;
    $("stepBar").style.width = Math.round(100 * sm.stepDone / Math.max(1, sm.stepTotal)) + "%";
    $("stepSub").textContent = sm.allSteps ? "Bütün basamakları bitirdin, tekrarlar sürüyor." : sm.stepDone + "/" + sm.stepTotal + " ses Ay yörüngesine çıktı. %80 olunca sonraki basamak açılır.";
    $("dolchLine").textContent = sm.levelTitle + " (" + sm.levelTitleTr + ")";
    $("dolchBar").style.width = Math.round(100 * sm.dolchLearned / Math.max(1, sm.dolchTotal)) + "%";
    $("dolchSub").textContent = sm.dolchLearned + "/" + sm.dolchTotal + " kelime öğrenildi · " + sm.dolchSeen + " kelimeyle tanıştın";

    var path = $("path"); path.innerHTML = "";
    lib.steps.forEach(function (s, i) {
      var done = S.stepMastered(lib, data, i), cur = i === sm.step && !done;
      var li = el("li", done ? "done" : cur ? "cur" : "");
      li.appendChild(el("span", "n", done ? "✓" : String(i + 1)));
      li.appendChild(el("span", "t", s.titleTr));
      path.appendChild(li);
    });

    var hl = $("hardList"); hl.innerHTML = "";
    if (!sm.hard.length) hl.appendChild(el("div", "empty", "Şimdilik yok. Yanlış yaptıkların burada birikir ve ertesi gün yine gelir."));
    sm.hard.slice(0, 12).forEach(function (h) { hl.appendChild(itemTile(lib.byKey[h.key])); });
  }

  /* ---------------- set akışı ---------------- */
  var run = null, cur = null, timer = null;
  /* Üst geri düğmesi (shared/geri.js): soru ve bitiş ekranından bölümün ana ekranına; Android geri tuşu da aynı */
  var Geri = window.GulceGeri || { ayarla: function () {} };
  function show(id) {
    ["home", "quiz", "done"].forEach(function (s) { $(s).classList.toggle("on", s === id); });
    scrollTo(0, 0);
    Geri.ayarla(id === "home" ? null : "Ses oyunları", id === "quiz" ? araVer : anaEkranaDon, 1);
  }
  function startRun() {
    var today = G.today();
    if (data.run && data.run.date === today && data.run.queue && data.run.queue.length) run = data.run;
    else run = data.run = { date: today, queue: S.buildSet(lib, data, today), total: 0, correct: 0, again: {}, missed: [], up: 0, started: Date.now() };
    run.total = run.total || run.queue.length;
    save(); show("quiz"); next();
  }
  function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
  var TOPIC = { hear: "👂 Sesi duy", build: "🧩 Kelimeyi kur", flash: "⚡ Hızlı bakış" };
  function next() {
    clearTimer();
    $("feedback").hidden = true;
    if (!run.queue.length) return finish();
    var q = run.queue[0], x = lib.byKey[q.id];
    if (!x) { run.queue.shift(); return next(); }
    var type = q.type;
    if (x.kind === "dolch") type = "flash";
    else if (type === "flash" || (type === "build" && x.letter)) type = "hear";
    cur = { q: q, x: x, answered: false };
    var answered = run.total - run.queue.length;
    $("progBar").style.width = Math.round(100 * answered / Math.max(1, run.total)) + "%";
    $("qTopic").textContent = TOPIC[type];
    $("qCount").textContent = (answered + 1) + " / " + run.total;
    var card = $("qCard"); card.innerHTML = "";
    RENDER[type](card, x);
  }
  function result(ok, type) {
    if (cur.answered) return; cur.answered = true;
    clearTimer();
    var x = cur.x;
    run.queue.shift();
    var before = S.boxOf(data, x.key);
    var s = S.record(data, x.key, ok, G.today(), !!run.again[x.key]);
    if (ok) { run.correct++; if (s.box > before && !run.again[x.key]) run.up++; }
    else {
      if (run.missed.indexOf(x.key) < 0) run.missed.push(x.key);
      if (!run.again[x.key]) {   // yanlışta setin sonunda bir kez daha (kolay türle)
        run.again[x.key] = 1;
        run.queue.push({ id: x.key, type: x.kind === "dolch" ? "flash" : "hear" });
        run.total++;
      }
    }
    save();
    beep(ok);
    var fb = $("feedback"); fb.className = "feedback " + (ok ? "good" : "bad");
    var box = $("fbWord"); box.innerHTML = "";
    var t = el("div");
    t.appendChild(el("b", null, (ok ? "Correct! " : "The answer is: ") + x.word));
    t.appendChild(el("span", "tip", x.tr + (ok && s.box > before ? " · " + S.ORBIT[s.box - 1].name + " yörüngesine çıktı" : "")));
    if (x.ex) t.appendChild(el("span", "ex", "“" + x.ex + "”"));
    box.appendChild(t);
    var sb = el("button", "say", "🔊"); sb.setAttribute("aria-label", "Dinle");
    sb.onclick = function () { say(x.word); if (x.ex) say(x.ex, 0.8, true); };
    box.appendChild(sb);
    fb.hidden = false;
    /* Doğruda kelime; Dolch'ta yanlışta kelime ve örnek cümle okunur */
    setTimeout(function () { say(x.word); if (!ok && x.ex) say(x.ex, 0.8, true); }, 250);
    $("nextBtn").focus();
  }
  function finish() {
    var secs = Math.round((Date.now() - run.started) / 1000);
    data.sessions.push({ date: G.today(), total: run.total, correct: run.correct, secs: secs, up: run.up });
    var missed = run.missed.slice();
    data.run = null; save();
    $("progBar").style.width = "100%";
    $("doneTitle").textContent = "Görev tamam, " + G.KID + "!";
    $("doneSub").textContent = run.correct + " doğru · " + Math.max(1, Math.round(secs / 60)) + " dakika";
    $("doneUp").textContent = run.up ? run.up + " ses ya da kelime bir üst yörüngeye çıktı 🚀" : "";
    var dh = $("doneHard"); dh.innerHTML = "";
    if (missed.length) {
      var h = el("h2", null, "Yarın bunlar yine gelecek"); h.style.gridColumn = "1 / -1"; dh.appendChild(h);
      missed.forEach(function (k) { if (lib.byKey[k]) dh.appendChild(itemTile(lib.byKey[k])); });
    }
    show("done");
    /* Önce isim Türkçe sesle, ardından sıraya İngilizce övgü (Kelime Kâşifi'ndeki gibi) */
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    G.sayTr(G.KID); say("Well done!", 0.95, true);
  }

  /* ---------------- oyunlar ---------------- */
  function ask(card, en, tr) {
    var a = el("div", "ask");
    a.appendChild(el("span", "ask-en", en));
    if (tr) a.appendChild(el("span", "ask-tr", tr));
    card.appendChild(a);
  }
  function listenBtn(text) {
    var w = el("div", "listen");
    var b = el("button", "key listenbig", "🔊"); b.setAttribute("aria-label", "Dinle");
    b.onclick = function () { say(text); };
    var s = el("button", "key", "🐢 Yavaş"); s.onclick = function () { say(text, 0.5); };
    w.appendChild(b); w.appendChild(s);
    return w;
  }
  function choices(card, labels, answer, cls, onPick) {
    var box = el("div", "opts " + (cls || "")), locked = false;
    labels.forEach(function (lab) {
      var b = el("button", "key opt", lab);
      b.onclick = function () {
        if (locked || cur.answered) return; locked = true;
        var ok = lab === answer;
        b.classList.add(ok ? "right" : "wrong");
        if (!ok) box.childNodes.forEach(function (n) { if (n.textContent === answer) n.classList.add("right"); });
        onPick(ok);
      };
      box.appendChild(b);
    });
    card.appendChild(box);
    return box;
  }
  var POS_EN = { first: "first", middle: "middle", last: "last" }, POS_TR = { first: "ilk", middle: "ortadaki", last: "son" };

  var RENDER = {
    /* Sesi duy, harfi seç: kelime söylenir, boşluğa gelen harf(ler) 3-4 şıktan seçilir */
    hear: function (card, x) {
      var pos = S.position(x), answer = x.g[x.f], many = answer.length > 1;
      /* Kelime soruda YAZILMAZ (cevabı ele verir): yalnız söylenir ve boşluklu gösterilir */
      ask(card, "Listen. Which " + (many ? "letters make" : "letter makes") + " the " + POS_EN[pos] + " sound?",
        "Dinle: kelimenin " + POS_TR[pos] + " sesi hangisi?");
      card.appendChild(listenBtn(x.word));
      var m = el("div", "masked");
      S.masked(x).forEach(function (g) { m.appendChild(g == null ? el("span", "gap", "?") : el("span", "gl", g)); });
      card.appendChild(m);
      card.appendChild(el("div", "tr", x.tr));
      choices(card, S.hearOptions(lib, x, 4), answer, "letters4", function (ok) {
        if (ok) { var gap = m.querySelector(".gap"); gap.textContent = answer; gap.classList.add("filled"); }
        result(ok, "hear");
      });
      setTimeout(function () { if (!cur.answered && cur.x === x) say(x.word, 0.75); }, 300);
    },
    /* Kelimeyi kur: söylenen kelimeyi ses kartlarıyla sırayla diz; bir şaşırtma kartı var */
    build: function (card, x) {
      ask(card, "Listen and build the word.", "Dinle, kelimeyi kartlarla kur");
      card.appendChild(listenBtn(x.word));
      card.appendChild(el("div", "tr", x.tr));
      var target = x.g, pos = 0, mistakes = 0;
      var slots = el("div", "slots");
      target.forEach(function (g, i) { var s = el("div", "slot" + (i === 0 ? " next" : "")); if (g.length > 1) s.classList.add("wide"); slots.appendChild(s); });
      var tiles = el("div", "tiles");
      S.buildTiles(lib, x).forEach(function (g) {
        var b = el("button", "key tile", g);
        b.onclick = function () {
          if (cur.answered || b.classList.contains("used")) return;
          if (g === target[pos]) {
            b.classList.add("used");
            var s = slots.childNodes[pos]; s.textContent = g; s.classList.remove("next"); s.classList.add("on");
            pos++;
            tiles.querySelectorAll(".hint").forEach(function (h) { h.classList.remove("hint"); });
            if (slots.childNodes[pos]) slots.childNodes[pos].classList.add("next");
            if (pos === target.length) result(mistakes <= 1, "build");
          } else {
            mistakes++; beep(false);
            b.classList.add("bad"); setTimeout(function () { b.classList.remove("bad"); }, 350);
            if (mistakes >= 3) {   // takıldıysa doğru kartı parlat
              for (var i = 0; i < tiles.childNodes.length; i++) {
                var c = tiles.childNodes[i];
                if (!c.classList.contains("used") && c.textContent === target[pos]) { c.classList.add("hint"); break; }
              }
            }
          }
        };
        tiles.appendChild(b);
      });
      card.appendChild(slots); card.appendChild(tiles);
      card.appendChild(el("div", "muted small center", "Bir kez karıştırmak sorun değil. Bir kart fazla!"));
      setTimeout(function () { if (!cur.answered && cur.x === x) say(x.word, 0.75); }, 300);
    },
    /* Hızlı bakış: kelime kısa süre görünür, sonra söylenir ve 4 şıktan seçilir */
    flash: function (card, x) {
      ask(card, "Look at the word!", "Kelimeye iyi bak, birazdan kaybolacak");
      var stage = el("div", "flashword", x.word);
      card.appendChild(stage);
      var b = S.boxOf(data, x.key), ms = Math.max(900, 1800 - 200 * b);
      var go = el("button", "key small skipflash", "Hazırım");
      card.appendChild(go);
      var reveal = function () {
        clearTimer();
        if (cur.answered || cur.x !== x) return;
        card.innerHTML = "";
        ask(card, "Listen. Which word did you hear?", "Dinle, duyduğun kelimeyi seç");
        card.appendChild(listenBtn(x.word));
        choices(card, S.flashOptions(lib, x, 4).map(function (o) { return o.word; }), x.word, "words", function (ok) { result(ok, "flash"); });
        setTimeout(function () { if (!cur.answered && cur.x === x) say(x.word); }, 200);
      };
      go.onclick = reveal;
      timer = setTimeout(reveal, ms);
    }
  };

  /* ---------------- olaylar ---------------- */
  $("startBtn").onclick = startRun;
  $("nextBtn").onclick = next;
  function araVer() { clearTimer(); try { speechSynthesis.cancel(); } catch (e) {} renderHome(); show("home"); }
  function anaEkranaDon() { renderHome(); show("home"); }

  loadAll().then(function () { $("loading").hidden = true; renderHome(); })
    .catch(function () { $("loading").textContent = "Oyunlar yüklenemedi. İnternete bağlanıp tekrar aç."; });
  G.registerSW("../sw.js");

  window.__ses = { data: data, lib: function () { return lib; }, S: S };
})();
