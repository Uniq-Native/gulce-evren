/* Rover Görevleri: Blockly blokları (Türkçe etiket, altında küçük İngilizce adı), araç kutusu, bloklar ↔ program çevirisi.
   Blockly 13 (rover/lib/blockly, Apache 2.0), "zelos" görünümü (büyük, dokunmaya uygun bloklar).
   Program biçimi rover/logic.js başında. window.RoverBloklar. */
(function (root) {
  "use strict";
  var Blockly = root.Blockly;

  function ikon(yol) {
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + yol + "</svg>");
  }
  var IKON = {
    ileri: ikon('<path d="M12 20V5"/><path d="M6 11l6-6 6 6"/>'),
    sol: ikon('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
    sag: ikon('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
    al: ikon('<path d="M12 3l5 7-5 11-5-11z" fill="#fff" fill-opacity=".35"/><path d="M7 10h10"/>'),
    tekrar: ikon('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'),
    basla: ikon('<path d="M7 4l13 8-13 8z" fill="#fff"/>'),
    fonk: ikon('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 16l3-8 3 8M10 13h4"/>')
  };
  var RENK = { hareket: "#3F8CFF", al: "#E9A100", dongu: "#26A65B", kosul: "#8E5BE8", fonk: "#E8604C", basla: "#C9861A" };

  /* İngilizce ad: blok altında küçük yazı */
  function en(t) { return { type: "field_label", text: t, class: "en-ad" }; }
  var SAYILAR = [];
  for (var i = 2; i <= 10; i++) SAYILAR.push([String(i), String(i)]);
  var KOSUL = [["önü açıksa", "acik"], ["solu açıksa", "solu"], ["sağı açıksa", "sagi"], ["önde kaya varsa", "kaya"], ["burada numune varsa", "numune"]];

  function basit(tip, yazi, ad, ikonu, renk) {
    return { type: tip, message0: "%1 " + yazi + " %2", args0: [{ type: "field_image", src: ikonu, width: 22, height: 22, alt: "" }, { type: "input_end_row" }],
      message1: "%1", args1: [en(ad)], previousStatement: null, nextStatement: null, colour: renk, tooltip: yazi + " (" + ad + ")" };
  }

  var TANIMLAR = [
    { type: "rover_basla", message0: "%1 Başla %2", args0: [{ type: "field_image", src: IKON.basla, width: 24, height: 24, alt: "" }, { type: "input_end_row" }],
      message1: "%1", args1: [en("start")], nextStatement: null, colour: RENK.basla, tooltip: "Program buradan başlar" },
    basit("rover_ileri", "ileri git", "move forward", IKON.ileri, RENK.hareket),
    basit("rover_sol", "sola dön", "turn left", IKON.sol, RENK.hareket),
    basit("rover_sag", "sağa dön", "turn right", IKON.sag, RENK.hareket),
    basit("rover_al", "topla", "collect", IKON.al, RENK.al),
    { type: "rover_tekrar", message0: "%1 tekrarla %2 kez %3", args0: [{ type: "field_image", src: IKON.tekrar, width: 22, height: 22, alt: "" },
        { type: "field_dropdown", name: "N", options: SAYILAR }, { type: "input_end_row" }],
      message1: "%1", args1: [en("repeat")], message2: "%1", args2: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, nextStatement: null, colour: RENK.dongu, tooltip: "İçindeki blokları seçtiğin sayı kadar yapar (repeat)" },
    { type: "rover_kadar", message0: "%1 üsse varana kadar tekrarla %2", args0: [{ type: "field_image", src: IKON.tekrar, width: 22, height: 22, alt: "" }, { type: "input_end_row" }],
      message1: "%1", args1: [en("repeat until base")], message2: "%1", args2: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, nextStatement: null, colour: RENK.dongu, tooltip: "Rover üsse varınca durur (repeat until)" },
    { type: "rover_eger", message0: "eğer %1 %2", args0: [{ type: "field_dropdown", name: "K", options: KOSUL }, { type: "input_end_row" }],
      message1: "%1", args1: [en("if")], message2: "%1", args2: [{ type: "input_statement", name: "DO" }],
      previousStatement: null, nextStatement: null, colour: RENK.kosul, tooltip: "Koşul doğruysa içindekiler çalışır (if)" },
    { type: "rover_egerd", message0: "eğer %1 %2", args0: [{ type: "field_dropdown", name: "K", options: KOSUL }, { type: "input_end_row" }],
      message1: "%1", args1: [en("if")], message2: "%1", args2: [{ type: "input_statement", name: "DO" }],
      message3: "değilse %1 %2", args3: [en("else"), { type: "input_end_row" }], message4: "%1", args4: [{ type: "input_statement", name: "ELSE" }],
      previousStatement: null, nextStatement: null, colour: RENK.kosul, tooltip: "Koşul doğruysa üstteki, değilse alttaki bloklar çalışır (if / else)" },
    { type: "rover_tanim", message0: "%1 A görevi %2", args0: [{ type: "field_image", src: IKON.fonk, width: 24, height: 24, alt: "" }, { type: "input_end_row" }],
      message1: "%1", args1: [en("function A")], message2: "%1", args2: [{ type: "input_statement", name: "DO" }],
      colour: RENK.fonk, tooltip: "A görevini bir kez tanımla (define function)" },
    basit("rover_cagir", "A görevini yap", "call A", IKON.fonk, RENK.fonk)
  ];

  var TIP = { ileri: ["rover_ileri"], sol: ["rover_sol"], sag: ["rover_sag"], al: ["rover_al"], tekrar: ["rover_tekrar"],
    kadar: ["rover_kadar"], eger: ["rover_eger"], egerd: ["rover_egerd"], fonk: ["rover_tanim", "rover_cagir"] };
  /* Nova'ya giden İngilizce blok adları */
  var EN = { ileri: "move forward", sol: "turn left", sag: "turn right", al: "collect", tekrar: "repeat (2-10 times)",
    kadar: "repeat until base", eger: "if", egerd: "if / else", fonk: "function A (define once, call it many times)" };
  var KOSUL_EN = "conditions: path ahead, path to the left, path to the right, rock ahead, sample here";

  var tanimlandi = false;
  function tanimla() {
    if (tanimlandi || !Blockly) return;
    Blockly.defineBlocksWithJsonArray(TANIMLAR);
    tanimlandi = true;
  }

  function aracKutusu(sev) {
    var ic = [];
    (sev.bloklar || []).forEach(function (b) { (TIP[b] || []).forEach(function (t) { ic.push({ kind: "block", type: t }); }); });
    return { kind: "flyoutToolbox", contents: ic };
  }
  function enAdlar(sev) {
    var l = (sev.bloklar || []).map(function (b) { return EN[b]; }).filter(Boolean);
    if ((sev.bloklar || []).some(function (b) { return b === "eger" || b === "egerd"; })) l.push(KOSUL_EN);
    return l;
  }

  /* ---------------- bloklar → program ---------------- */
  var BASIT = { rover_ileri: "ileri", rover_sol: "sol", rover_sag: "sag", rover_al: "al", rover_cagir: "cagir" };
  function zincir(b) {
    var out = [];
    while (b) {
      var d = cevir(b);
      if (d) out.push(d);
      b = b.getNextBlock();
    }
    return out;
  }
  function cevir(b) {
    if (b.isEnabled && !b.isEnabled()) return null;
    var t = b.type;
    if (BASIT[t]) return { id: b.id, t: BASIT[t] };
    if (t === "rover_tekrar") return { id: b.id, t: "tekrar", n: Number(b.getFieldValue("N")) || 2, govde: zincir(b.getInputTargetBlock("DO")) };
    if (t === "rover_kadar") return { id: b.id, t: "kadar", govde: zincir(b.getInputTargetBlock("DO")) };
    if (t === "rover_eger") return { id: b.id, t: "eger", k: b.getFieldValue("K"), govde: zincir(b.getInputTargetBlock("DO")) };
    if (t === "rover_egerd") return { id: b.id, t: "eger", k: b.getFieldValue("K"), govde: zincir(b.getInputTargetBlock("DO")), degilse: zincir(b.getInputTargetBlock("ELSE")) };
    return null;
  }
  function program(ws) {
    var bas = ws.getBlocksByType("rover_basla", false)[0], tan = ws.getBlocksByType("rover_tanim", false)[0];
    return { ana: bas ? zincir(bas.getNextBlock()) : [], A: tan ? zincir(tan.getInputTargetBlock("DO")) : null, basId: bas ? bas.id : null, tanimId: tan ? tan.id : null };
  }

  /* ---------------- program → bloklar (taslağı geri yükleme) ---------------- */
  var TERS = { ileri: "rover_ileri", sol: "rover_sol", sag: "rover_sag", al: "rover_al", cagir: "rover_cagir" };
  function durum(l) {
    var ilk = null, son = null;
    (l || []).forEach(function (d) {
      var s = null;
      if (TERS[d.t]) s = { type: TERS[d.t] };
      else if (d.t === "tekrar") s = { type: "rover_tekrar", fields: { N: String(Math.max(2, Math.min(10, d.n || 2))) }, inputs: {} };
      else if (d.t === "kadar") s = { type: "rover_kadar", inputs: {} };
      else if (d.t === "eger") s = { type: d.degilse ? "rover_egerd" : "rover_eger", fields: { K: d.k || "acik" }, inputs: {} };
      if (!s) return;
      var g = durum(d.govde); if (g && s.inputs) s.inputs.DO = { block: g };
      var e = durum(d.degilse); if (e && s.inputs) s.inputs.ELSE = { block: e };
      if (son) son.next = { block: s }; else ilk = s;
      son = s;
    });
    return ilk;
  }
  /* Çalışma alanını kurar: Başla bloğu (silinmez) ve varsa taslak; A tanımı varsa sağında */
  function yukle(ws, prog, izinli) {
    ws.clear();
    var bas = { type: "rover_basla", x: 24, y: 24, deletable: false };
    var ana = prog && durum(prog.ana);
    if (ana) bas.next = { block: ana };
    var bloklar = [bas];
    if (prog && Array.isArray(prog.A) && izinli.indexOf("fonk") >= 0) {
      var t = { type: "rover_tanim", x: 300, y: 24, inputs: {} }, g = durum(prog.A);
      if (g) t.inputs.DO = { block: g };
      bloklar.push(t);
    }
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: bloklar } }, ws);
  }

  root.RoverBloklar = { IKON: IKON, RENK: RENK, EN: EN, tanimla: tanimla, aracKutusu: aracKutusu, enAdlar: enAdlar, program: program, yukle: yukle };
})(window);
