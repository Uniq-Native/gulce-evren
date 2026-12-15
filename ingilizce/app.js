/* Gülce'nin İngilizcesi
   Novakid ders geri bildirimlerinden üretilen içerikle günlük kısa set.
   İçerik: content/index.json + ders dosyaları (şema README'de).
   İlerleme: localStorage "gulce.en" (+ isim soneki), cihazdan dışarı çıkmaz. */
(function () {
  "use strict";
  var G = window.Gulce;
  var $ = function (id) { return document.getElementById(id); };
  var SET_SIZE = 10;        // günlük set
  var MAX_HARD = 4;         // sete alınan "zorlandıkların" sayısı
  var MAX_NEW = 4;          // sete alınan yeni soru sayısı
  var PASS = 0.6;           // sesli söylemede eşleşmesi gereken sözcük oranı

  /* ---------------- kayıt ---------------- */
  var data = G.store.get("gulce.en", null) || {};
  if (!data.items) data.items = {};          // id: {seen, right, wrong, streak, last}
  if (!Array.isArray(data.sessions)) data.sessions = [];  // {date, total, correct, secs}
  function save() { G.store.set("gulce.en", data); }

  /* ---------------- isim ---------------- */
  if (G.KID !== G.DEFAULT_KID) {
    document.title = G.KIDS + " İngilizcesi";
    $("title").textContent = G.KIDS + " İngilizcesi";
    $("homeLink").href = G.withKid("../");
  }
  $("doneTitle").textContent = "Tebrikler " + G.KID + "!";

  /* ---------------- ses (okuma) ---------------- */
  var voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var vs = speechSynthesis.getVoices() || [];
    var gb = vs.filter(function (v) { return /^en[-_]GB/i.test(v.lang); });
    var en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var pref = function (list) {
      return list.filter(function (v) { return /google|natural|enhanced|premium/i.test(v.name); })[0] || list[0];
    };
    voice = pref(gb) || pref(en) || null;
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, rate, queue) {
    if (!window.speechSynthesis || !text) return;
    try {
      if (!queue) speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "en-GB"; if (voice) u.voice = voice;
      u.rate = rate || 0.85;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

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

  /* ---------------- yardımcılar ---------------- */
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function norm(s) {
    return String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  /* "I'm" ↔ "I am" gibi kısaltmaları tanıyıcı farklı yazabilir */
  var EXPAND = { "i'm": "i am", "you're": "you are", "we're": "we are", "they're": "they are", "it's": "it is",
    "he's": "he is", "she's": "she is", "that's": "that is", "there's": "there is", "don't": "do not", "can't": "cannot",
    "i'll": "i will", "you'll": "you will", "we'll": "we will", "let's": "let us", "isn't": "is not", "won't": "will not",
    "'ll": "will", "dog's": "dog" };
  var NUM = { "2009": "two thousand and nine", "1960": "nineteen sixty", "1940": "nineteen forty", "2013": "twenty thirteen", "2024": "twenty twenty four" };
  function words(s) {
    var out = [];
    norm(s).split(" ").forEach(function (w) {
      if (!w) return;
      var x = NUM[w] || EXPAND[w] || w;
      x.split(" ").forEach(function (p) { if (p && p !== "and" && p !== "a" && p !== "the") out.push(p.replace(/'s$/, "")); });
    });
    return out;
  }
  /* Hedef cümledeki sözcüklerin kaçı duyuldu (sıra gözetmeden, tekrarlar sayılarak) */
  function speechScore(target, heard) {
    var t = words(target), h = words(heard), pool = {}, hit = 0, marks = [];
    h.forEach(function (w) { pool[w] = (pool[w] || 0) + 1; });
    t.forEach(function (w) {
      if (pool[w]) { pool[w]--; hit++; marks.push([w, true]); } else marks.push([w, false]);
    });
    return { score: t.length ? hit / t.length : 0, marks: marks };
  }

  /* ---------------- içerik ---------------- */
  var lessons = [], items = {}, order = [];   // order: yeni dersler önce

  function loadContent() {
    return fetch("content/index.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("index"); return r.json(); })
      .then(function (idx) {
        return Promise.all(idx.lessons.map(function (l) {
          return fetch("content/" + l.file, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
        }));
      })
      .then(function (list) {
        lessons = list.filter(Boolean);
        lessons.sort(function (a, b) { return dateOf(b).localeCompare(dateOf(a)); });
        lessons.forEach(function (L) {
          L.topics.forEach(function (T) {
            T.items.forEach(function (it) {
              var id = L.id + ":" + it.id;
              items[id] = { id: id, item: it, topic: T, lesson: L };
              order.push(id);
            });
          });
        });
      });
  }
  function dateOf(L) { return L.lessonDate || (L.period ? L.period + "-00" : "0000"); }
  function stat(id) { return data.items[id] || (data.items[id] = { seen: 0, right: 0, wrong: 0, streak: 0, last: "" }); }
  function isHard(id) { var s = data.items[id]; return !!s && s.wrong > 0 && s.streak < 2; }

  /* ---------------- günlük set ---------------- */
  function buildSet() {
    var ids = order.filter(function (id) { return items[id]; });
    var hard = ids.filter(isHard).sort(function (a, b) { return (data.items[a].last || "").localeCompare(data.items[b].last || ""); }).slice(0, MAX_HARD);
    // yeni sorular: konular arasında sırayla dağıt, yeni dersler önce
    var byTopic = {}, topicOrder = [];
    ids.forEach(function (id) {
      if ((data.items[id] || {}).seen) return;
      var k = items[id].lesson.id + "/" + items[id].topic.id;
      if (!byTopic[k]) { byTopic[k] = []; topicOrder.push(k); }
      byTopic[k].push(id);
    });
    var fresh = [];
    while (fresh.length < MAX_NEW && topicOrder.some(function (k) { return byTopic[k].length; })) {
      topicOrder.forEach(function (k) { if (fresh.length < MAX_NEW && byTopic[k].length) fresh.push(byTopic[k].shift()); });
    }
    var chosen = hard.concat(fresh);
    // kalan yer: en uzun süredir görülmeyen / en zayıf tekrarlar
    var rest = ids.filter(function (id) { return chosen.indexOf(id) < 0; }).sort(function (a, b) {
      var sa = data.items[a] || { streak: 0, last: "" }, sb = data.items[b] || { streak: 0, last: "" };
      return (sa.streak - sb.streak) || (sa.last || "").localeCompare(sb.last || "") || (Math.random() - .5);
    });
    while (chosen.length < SET_SIZE && rest.length) chosen.push(rest.shift());
    // sesli söyleme desteklenmiyorsa söyleme soruları yine gelir (kendi değerlendirmesiyle geçer)
    // aynı türü art arda koymamaya çalış
    chosen = shuffle(chosen);
    for (var i = 1; i < chosen.length; i++) {
      if (items[chosen[i]].item.type === items[chosen[i - 1]].item.type) {
        for (var j = i + 1; j < chosen.length; j++) {
          if (items[chosen[j]].item.type !== items[chosen[i - 1]].item.type) { var t = chosen[i]; chosen[i] = chosen[j]; chosen[j] = t; break; }
        }
      }
    }
    return chosen;
  }

  /* ---------------- ana ekran ---------------- */
  function renderHome() {
    var doneToday = G.doneOn(data.sessions, G.today());
    $("todayBadge").textContent = doneToday ? "Bugün tamam" : "Bugün yapılmadı";
    $("todayBadge").classList.toggle("on", doneToday);
    var run = data.run && data.run.date === G.today() && data.run.queue.length ? data.run : null;
    $("heroLine").textContent = doneToday ? "Bugünkü set bitti!" : run ? "Kaldığın yerden devam" : "Bugünün seti hazır";
    $("heroSub").textContent = doneToday ? "İstersen bir set daha yapabilirsin." : run ? run.queue.length + " soru kaldı" : SET_SIZE + " kısa soru, yaklaşık 5 dakika";
    $("startBtn").textContent = doneToday ? "Bir set daha" : run ? "Devam et" : "Başla";

    var right = 0, wrong = 0;
    Object.keys(data.items).forEach(function (k) { right += data.items[k].right; wrong += data.items[k].wrong; });
    $("stStreak").textContent = G.dayStreak(data.sessions);
    $("stDone").textContent = data.sessions.length;
    $("stAcc").textContent = "%" + (right + wrong ? Math.round(100 * right / (right + wrong)) : 0);

    var hl = $("hardList"); hl.innerHTML = "";
    var hard = order.filter(isHard);
    if (!hard.length) hl.appendChild(el("div", "empty", "Şimdilik yok. Yanlış yaptığın sorular burada birikir ve sette tekrar gelir."));
    hard.slice(0, 12).forEach(function (id) { hl.appendChild(itemRow(id)); });

    var ll = $("lessonList"); ll.innerHTML = "";
    lessons.forEach(function (L) {
      var all = order.filter(function (id) { return items[id].lesson === L; });
      var learned = all.filter(function (id) { var s = data.items[id]; return s && s.streak >= 2; }).length;
      var r = el("div", "row panel");
      var g = el("div", "grow");
      g.appendChild(el("div", null, L.title));
      g.appendChild(el("small", null, lessonDateText(L) + " · " + L.topics.map(function (t) { return t.titleTr; }).join(", ")));
      r.appendChild(g);
      r.appendChild(el("span", "chip", learned + "/" + all.length));
      ll.appendChild(r);
    });
  }
  var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  function lessonDateText(L) {
    if (L.lessonDate) { var p = L.lessonDate.split("-"); return +p[2] + " " + AY[+p[1] - 1]; }
    if (L.period) { var q = L.period.split("-"); return AY[+q[1] - 1] + " dersleri"; }
    return "";
  }
  /* boşluğu cevapla doldur: "I ___ answer" + "'ll" → "I'll answer" */
  function fill(prompt, answer) {
    return answer.charAt(0) === "'" ? prompt.replace(/\s*___/, answer) : prompt.replace("___", answer);
  }
  function itemText(it) {
    switch (it.type) {
      case "choose": return it.prompt.indexOf("___") >= 0 ? fill(it.prompt, it.answer) : it.prompt + " → " + it.answer;
      case "listen": return it.say;
      case "match": return it.pairs.map(function (p) { return p[0]; }).join(", ");
      default: return it.sentence;
    }
  }
  function itemSpeech(it) {
    if (it.type === "choose") return it.say || (it.prompt.indexOf("___") >= 0 ? fill(it.prompt, it.answer) : it.answer);
    return itemText(it);
  }
  function itemRow(id) {
    var x = items[id], r = el("div", "row panel"), g = el("div", "grow");
    g.appendChild(el("div", null, itemText(x.item)));
    if (x.item.tr) g.appendChild(el("small", null, x.item.tr));
    else g.appendChild(el("small", null, x.topic.titleTr));
    var b = el("button", "say", "🔊"); b.setAttribute("aria-label", "Dinle");
    b.onclick = function () { say(itemSpeech(x.item)); };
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
    Geri.ayarla(id === "home" ? null : "İngilizce", id === "quiz" ? araVer : anaEkranaDon, 1);
  }
  function startRun() {
    if (data.run && data.run.date === G.today() && data.run.queue.length) run = data.run;
    else run = data.run = { date: G.today(), queue: buildSet(), total: 0, correct: 0, again: {}, missed: [], started: Date.now() };
    run.total = run.total || run.queue.length;
    save();
    show("quiz");
    next();
  }
  /* Kurucu (15 Ara): doğru cevapta 2 sn geri sayım, sonra kendiliğinden sonraki soru; Devam'a basınca hemen geçer.
     Yanlışta otomatik geçiş yok (açıklamayı okusun). */
  var OTO_SN = 2, otoSaat = 0;
  function otoDur() { clearInterval(otoSaat); otoSaat = 0; $("nextBtn").textContent = "Devam"; }
  function otoBasla() {
    otoDur();
    var kalan = OTO_SN;
    $("nextBtn").textContent = "Devam (" + kalan + ")";
    otoSaat = setInterval(function () {
      kalan--;
      if (kalan > 0) { $("nextBtn").textContent = "Devam (" + kalan + ")"; return; }
      otoDur();
      if (!$("feedback").hidden && $("quiz").classList.contains("on")) next();
    }, 1000);
  }
  function next() {
    otoDur();
    if (mic) { mic.cancel(); mic = null; }
    $("feedback").hidden = true;
    if (!run.queue.length) return finish();
    var id = run.queue[0];
    if (!items[id]) { run.queue.shift(); return next(); }
    cur = items[id];
    var answered = run.total - run.queue.length;
    $("progBar").style.width = Math.round(100 * answered / Math.max(1, run.total)) + "%";
    $("qTopic").textContent = cur.topic.titleTr;
    $("qCount").textContent = (answered + 1) + " / " + run.total;
    var card = $("qCard"); card.innerHTML = "";
    RENDER[cur.item.type](card, cur.item);
  }
  /* sonuç: true doğru, false yanlış, null sayılmaz (ör. ses tanıma yok) */
  function result(ok, msg, tip) {
    var id = run.queue.shift();
    var s = stat(id);
    if (ok !== null) {
      s.seen++; s.last = G.today();
      if (ok) { s.right++; s.streak++; run.correct++; }
      else {
        s.wrong++; s.streak = 0;
        if (run.missed.indexOf(id) < 0) run.missed.push(id);
        if (!run.again[id]) { run.again[id] = 1; run.queue.push(id); run.total++; }   // aynı sette bir kez daha
      }
    } else { s.seen++; s.last = G.today(); }
    save();
    beep(ok !== false);
    var fb = $("feedback");
    fb.className = "feedback " + (ok === false ? "bad" : "good");
    var t = $("fbText"); t.innerHTML = "";
    t.appendChild(el("b", null, msg || (ok === false ? "Olmadı." : "Harika!")));
    if (tip) t.appendChild(el("span", "tip", tip));
    fb.hidden = false;
    $("nextBtn").focus();
    if (ok === true) otoBasla();
  }
  function finish() {
    var secs = Math.round((Date.now() - run.started) / 1000);
    data.sessions.push({ date: G.today(), total: run.total, correct: run.correct, secs: secs });
    var missed = run.missed.slice();
    data.run = null; save();
    $("progBar").style.width = "100%";
    $("doneSub").textContent = run.correct + " doğru · " + Math.max(1, Math.round(secs / 60)) + " dakika";
    var dh = $("doneHard"); dh.innerHTML = "";
    if (missed.length) {
      dh.appendChild(el("h2", null, G.KID + ", bunları tekrar edelim"));
      missed.forEach(function (id) { dh.appendChild(itemRow(id)); });
    }
    show("done");
    /* "Gülce, well done!": önce isim Türkçe sesle (İngilizce sesle bozuk okunuyordu), ardından sıraya İngilizce övgü */
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    G.sayTr(G.KID); say("Well done!", 0.95, true);
  }

  /* ---------------- soru türleri ---------------- */
  function promptEl(text) {
    var p = el("div", "prompt"), parts = text.split("___");
    p.appendChild(document.createTextNode(parts[0]));
    for (var i = 1; i < parts.length; i++) { p.appendChild(el("span", "blank", "?")); p.appendChild(document.createTextNode(parts[i])); }
    return p;
  }
  function optionButtons(card, options, answer, onDone) {
    var box = el("div", "opts"), locked = false;
    shuffle(options).forEach(function (o) {
      var b = el("button", "key opt", o);
      b.onclick = function () {
        if (locked) return; locked = true;
        var ok = o === answer;
        b.classList.add(ok ? "right" : "wrong");
        if (!ok) box.querySelectorAll(".opt").forEach(function (x) { if (x.textContent === answer) x.classList.add("right"); });
        onDone(ok, b);
      };
      box.appendChild(b);
    });
    card.appendChild(box);
    return box;
  }
  function listenBtn(text, label) {
    var w = el("div", "listen");
    var b = el("button", "key listenbig", "🔊"); b.setAttribute("aria-label", "Dinle");
    b.onclick = function () { say(text); };
    var s = el("button", "key", "🐢 Yavaş"); s.onclick = function () { say(text, 0.6); };
    w.appendChild(b); w.appendChild(s);
    if (label) w.appendChild(el("span", "muted", label));
    return w;
  }

  var RENDER = {
    choose: function (card, it) {
      card.appendChild(el("div", "ask", "Doğru olanı seç"));
      var p = promptEl(it.prompt); card.appendChild(p);
      if (it.say) card.appendChild(listenBtn(it.say));
      if (it.tr) card.appendChild(el("div", "tr", it.tr));
      optionButtons(card, it.options, it.answer, function (ok) {
        var bl = p.querySelector(".blank"); if (bl) bl.textContent = it.answer;
        say(itemSpeech(it));
        result(ok, ok ? "Doğru!" : "Doğrusu: " + it.answer, it.explain || (ok ? "" : cur.topic.tip));
      });
    },
    listen: function (card, it) {
      card.appendChild(el("div", "ask", "Dinle ve duyduğunu seç"));
      card.appendChild(listenBtn(it.say, "Tekrar dinleyebilirsin"));
      optionButtons(card, it.options, it.answer, function (ok) {
        /* duyulan İngilizce kelime seçildiyse Türkçe anlamı da yazılır (it.tr) */
        result(ok, ok ? "Doğru!" : "Doğrusu: " + it.answer, "“" + it.say + "”" + (it.tr ? " = " + it.tr : ""));
      });
      setTimeout(function () { say(it.say); }, 350);
    },
    match: function (card, it) {
      card.appendChild(el("div", "ask", "Eşleştir: önce İngilizce kelimeye, sonra anlamına dokun"));
      var wrap = el("div", "match"), L = el("div", "col"), R = el("div", "col");
      var sel = null, left = it.pairs.length, mistakes = 0;
      it.pairs.forEach(function (p, i) {
        var b = el("button", "key", p[0]); b.dataset.i = i;
        b.onclick = function () {
          say(p[0]);
          if (sel) sel.classList.remove("sel");
          sel = b; b.classList.add("sel");
        };
        L.appendChild(b);
      });
      shuffle(it.pairs.map(function (p, i) { return [p[1], i]; })).forEach(function (q) {
        var b = el("button", "key", q[0]);
        b.onclick = function () {
          if (!sel) return;
          if (+sel.dataset.i === q[1]) {
            sel.classList.remove("sel"); sel.classList.add("ok"); b.classList.add("ok"); sel = null;
            if (--left === 0) result(mistakes === 0, mistakes === 0 ? "Hepsi doğru!" : "Bitti! " + mistakes + " kez karıştırdın.", mistakes ? "Bu kelimeler tekrar gelecek." : "");
          } else {
            mistakes++; b.classList.add("bad"); beep(false);
            setTimeout(function () { b.classList.remove("bad"); }, 450);
          }
        };
        R.appendChild(b);
      });
      wrap.appendChild(L); wrap.appendChild(R); card.appendChild(wrap);
    },
    order: function (card, it) {
      card.appendChild(el("div", "ask", "Kelimeleri sıraya diz"));
      if (it.tr) card.appendChild(el("div", "tr", it.tr));
      var target = it.sentence.split(/\s+/);
      var line = el("div", "answerline"), bank = el("div", "bank"), picked = [];
      var check = el("button", "key primary", "Kontrol et"); check.disabled = true;
      shuffle(target.map(function (w, i) { return [w, i]; })).forEach(function (q) {
        var b = el("button", "key word", q[0]);
        b.onclick = function () {
          if (b.classList.contains("used")) return;
          b.classList.add("used");
          var c = el("button", "key word", q[0]);
          c.onclick = function () { picked.splice(picked.indexOf(entry), 1); c.remove(); b.classList.remove("used"); check.disabled = picked.length !== target.length; };
          var entry = { w: q[0], el: c };
          picked.push(entry); line.appendChild(c);
          check.disabled = picked.length !== target.length;
        };
        bank.appendChild(b);
      });
      check.onclick = function () {
        check.disabled = true;
        var ok = picked.map(function (p) { return p.w; }).join(" ") === target.join(" ");
        say(it.sentence);
        result(ok, ok ? "Doğru!" : "Doğrusu:", ok ? "" : it.sentence);
      };
      card.appendChild(line); card.appendChild(bank); card.appendChild(check);
    },
    speak: function (card, it) {
      card.appendChild(el("div", "ask", "Önce dinle, sonra mikrofona dokunup sesli söyle"));
      card.appendChild(el("div", "prompt", it.sentence));
      if (it.tr) card.appendChild(el("div", "tr", it.tr));
      card.appendChild(listenBtn(it.sentence));
      var heard = el("div", "heard");
      if (!window.GulceMic || !GulceMic.supported) {
        heard.textContent = "Bu cihazda ses tanıma yok. Cümleyi sesli söyle, sonra 'Söyledim'e bas.";
        var self = el("button", "key primary", "✓ Söyledim");
        self.onclick = function () { self.disabled = true; result(null, "Süper!", ""); };
        card.appendChild(heard); card.appendChild(self);
        return;
      }
      var box = el("div", "speakbox");
      var mbtn = el("button", "mic");
      mbtn.setAttribute("aria-label", "Mikrofon");
      mbtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>';
      var info = el("div", "muted", "Dokun ve söyle. Bitince 2,5 saniye bekle ya da tekrar dokun.");
      box.appendChild(mbtn); box.appendChild(info);
      card.appendChild(box); card.appendChild(heard);
      var tries = 0;
      var skip = el("button", "key", "Geç"); skip.hidden = true;
      skip.onclick = function () { if (mic) mic.cancel(); result(null, "Tamam, sonra yine deneriz.", it.sentence); };
      card.appendChild(skip);
      mic = GulceMic.create(mbtn, {
        lang: "en-GB",
        onText: function (t) { heard.className = "heard"; heard.textContent = t; },
        onHint: function (code, msg) { heard.className = "heard hint"; heard.textContent = msg; if (code !== "duyamadim") skip.hidden = false; },
        onSend: function (t, alts) {
          var best = speechScore(it.sentence, t);
          (alts || []).forEach(function (a) { var s = speechScore(it.sentence, a); if (s.score > best.score) best = s; });
          heard.innerHTML = "";
          heard.className = "heard";
          best.marks.forEach(function (m) { heard.appendChild(el("span", m[1] ? "hit" : "miss", m[0])); heard.appendChild(document.createTextNode(" ")); });
          if (best.score >= PASS) { result(true, best.score > 0.9 ? "Mükemmel söyledin!" : "Çok iyi!", ""); return; }
          tries++;
          info.textContent = tries >= 2 ? "Bir kez daha dinle ve tekrar dene, ya da geç." : "Neredeyse! Dinle ve tekrar dene.";
          if (tries >= 2) skip.hidden = false;
          beep(false);
        }
      });
    }
  };

  /* ---------------- olaylar ---------------- */
  $("startBtn").onclick = startRun;
  $("nextBtn").onclick = next;
  /* Sorunun ortasında geri: mikrofon ve ses durur; set kaydı (data.run) kalır, Başla'da kaldığı yerden sürer */
  function araVer() { if (mic) { mic.cancel(); mic = null; } try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} renderHome(); show("home"); }
  function anaEkranaDon() { renderHome(); show("home"); }

  loadContent().then(function () {
    $("loading").hidden = true;
    renderHome();
  }).catch(function () {
    $("loading").textContent = "İçerik yüklenemedi. İnternete bağlanıp tekrar aç.";
  });
  G.registerSW("../sw.js");

  // test ve hata ayıklama için
  window.__en = { speechScore: speechScore, buildSet: buildSet, items: items, data: data };
})();
