// Rover Görevleri testleri: node scripts/test-rover.mjs
// Seviye şeması, her seviyenin örnek çözümü (yorumlayıcıda üsse varır, blok sayısı enAz, sınırın içinde, yalnız izinli bloklar),
// yorumlayıcı (çarpma, kenar, boş numune, sonsuz döngü, koşullar, fonksiyon), yıldız hesabı, kayıt, Nova talimatı,
// modules.json / sw.js / sayfa bağlantıları.
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const R = require(join(root, "rover", "logic.js"));
const T = require(join(root, "konusma", "talimat.js"));
const icerik = JSON.parse(readFileSync(join(root, "rover", "content", "seviyeler.json"), "utf8"));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// --- kısa yazım: "ileri tekrar3{ ileri sol } eger:acik{ ileri }degilse{ sol } kadar{ ... } A"
function parse(src) {
  const toks = String(src || "").match(/tekrar\d+\{|kadar\{|eger:[a-z]+\{|\}degilse\{|\}|[A-Za-z]+/g) || [];
  let i = 0;
  function liste(bitis) {
    const out = [];
    while (i < toks.length) {
      const t = toks[i++];
      if (t === "}" || t === "}degilse{") { i--; if (!bitis) throw new Error("fazla }"); return out; }
      if (/^tekrar\d+\{$/.test(t)) { const g = liste(true); kapat(); out.push({ t: "tekrar", n: +t.slice(6, -1), govde: g }); }
      else if (t === "kadar{") { const g = liste(true); kapat(); out.push({ t: "kadar", govde: g }); }
      else if (/^eger:/.test(t)) {
        const d = { t: "eger", k: t.slice(5, -1), govde: liste(true) };
        if (toks[i] === "}degilse{") { i++; d.degilse = liste(true); }
        kapat(); out.push(d);
      } else if (t === "A") out.push({ t: "cagir" });
      else out.push({ t });
    }
    if (bitis) throw new Error("kapanmayan {");
    return out;
  }
  function kapat() { if (toks[i++] !== "}") throw new Error("} bekleniyordu"); }
  return liste(false);
}
const prog = (ana, A) => ({ ana: parse(ana), A: A == null ? null : parse(A) });

// --- örnek çözümler (seviye başına; en az blok)
const COZUM = {
  r01: ["ileri ileri ileri"],
  r02: ["ileri ileri sol ileri ileri"],
  r03: ["ileri sag ileri ileri sol ileri ileri"],
  r04: ["ileri ileri al ileri ileri"],
  r05: ["ileri ileri al sol ileri sag ileri ileri"],
  r06: ["tekrar8{ ileri }"],
  r07: ["tekrar4{ ileri sol ileri sag }"],
  r08: ["tekrar4{ ileri al ileri sag }"],
  r09: ["tekrar4{ ileri } sol tekrar4{ ileri }"],
  r10: ["tekrar5{ ileri al } ileri"],
  r11: ["kadar{ ileri }"],
  r12: ["kadar{ eger:acik{ ileri }degilse{ sol } }"],
  r13: ["kadar{ eger:kaya{ sag }degilse{ ileri } }"],
  r14: ["kadar{ ileri eger:numune{ al } }"],
  r15: ["kadar{ eger:sagi{ sag } ileri }"],
  r16: ["kadar{ eger:numune{ al }degilse{ ileri } }"],
  r17: ["tekrar4{ tekrar3{ ileri } al sag }"],
  r18: ["kadar{ eger:acik{ ileri }degilse{ eger:solu{ sol }degilse{ sag } } }"],
  r19: ["kadar{ eger:numune{ al } eger:acik{ ileri }degilse{ sol } }"],
  r20: ["tekrar4{ tekrar4{ ileri eger:numune{ al } } sag }"],
  r21: ["A sol A sag A", "ileri al ileri"],
  r22: ["A A", "ileri sol ileri sag ileri ileri sag ileri sol ileri"],
  r23: ["A sol A sag A sol ileri", "tekrar3{ ileri } al"],
  r24: ["A sag ileri sag A sol ileri sol A", "tekrar4{ ileri eger:numune{ al } }"],
  r25: ["A ileri ileri A ileri ileri", "tekrar4{ ileri ileri eger:numune{ al } sag }"]
};

// --- şema
const SEV = icerik.seviyeler, KAD = icerik.kademeler.map((k) => k.id);
const BLOKLAR = ["ileri", "sol", "sag", "al", "tekrar", "kadar", "eger", "egerd", "fonk"];
ok(SEV.length >= 24, "en az 24 seviye (" + SEV.length + ")");
eq(KAD, ["sira", "dongu", "kosul", "ic-ice", "fonksiyon"], "kademeler sırası");
ok(new Set(SEV.map((s) => s.id)).size === SEV.length, "seviye id'leri tekrarsız");
let onceki = 0;
for (const s of SEV) {
  const w = s.id;
  ok(/^r\d\d$/.test(s.id) && s.ad && s.hedef && s.ipucu, w + ": id, ad, hedef, ipucu");
  const ki = KAD.indexOf(s.kademe);
  ok(ki >= 0 && ki >= onceki, w + ": kademe geçerli ve sıralı");
  onceki = ki;
  ok(Array.isArray(s.harita) && s.harita.length >= 1 && s.harita.length <= 8, w + ": harita 1-8 satır");
  const W = s.harita[0].length;
  ok(W >= 2 && W <= 9 && s.harita.every((r) => r.length === W && /^[.KNU]+$/.test(r)), w + ": harita satırları eşit, yalnız . K N U");
  ok(s.harita.join("").split("U").length === 2, w + ": tek üs");
  const D = R.dunya(s), b = s.bas;
  ok(R.YONLER.includes(b.yon) && D.hucre(b.x, b.y) !== "K" && D.hucre(b.x, b.y) !== "kenar" && D.hucre(b.x, b.y) !== "N", w + ": başlangıç zeminde");
  ok(s.bloklar.every((x) => BLOKLAR.includes(x)) && s.bloklar.includes("ileri"), w + ": bloklar geçerli");
  ok(Number.isInteger(s.enAz) && Number.isInteger(s.sinir) && s.enAz >= 1 && s.sinir >= s.enAz, w + ": enAz <= sinir");
  if (D.numuneler.length) ok(s.bloklar.includes("al"), w + ": numune varsa 'al' bloğu var");
}
// kademe başına en az 4 seviye, kademe ilk seviyesi yeni bloğu tanıtır
for (const k of KAD) ok(SEV.filter((s) => s.kademe === k).length >= 4, k + ": en az 4 seviye");

// --- her seviye çözülebilir
const KULLANIM = { tekrar: "tekrar", kadar: "kadar", cagir: "fonk" };
function kullanilan(l, set) {
  for (const d of l || []) {
    set.add(d.t === "eger" ? (d.degilse ? "egerd" : "eger") : KULLANIM[d.t] || d.t);
    kullanilan(d.govde, set); kullanilan(d.degilse, set);
  }
  return set;
}
for (const s of SEV) {
  const c = COZUM[s.id];
  ok(c, s.id + ": örnek çözüm yazılmış");
  const p = prog(c[0], c[1]);
  const r = R.calistir(s, p);
  ok(r.sonuc === "basari", s.id + ": çözüm üsse varır (sonuç: " + r.sonuc + ")");
  ok(r.alinanSayisi === r.numuneSayisi, s.id + ": bütün numuneler alındı");
  const bs = R.blokSayisi(p);
  ok(bs === s.enAz, s.id + ": çözüm " + bs + " blok, enAz " + s.enAz);
  ok(bs <= s.sinir, s.id + ": çözüm sınırın içinde");
  const set = kullanilan(p.ana, new Set()); if (p.A) { set.add("fonk"); kullanilan(p.A, set); }
  for (const x of set) ok(s.bloklar.includes(x), s.id + ": çözümdeki blok araç kutusunda: " + x);
  ok(R.yildiz(s, bs) === 3, s.id + ": örnek çözüm 3 yıldız");
}
// kademe öğretimi: döngü seviyelerinde düz sıra sınıra sığmaz (döngü gerekir)
for (const id of ["r06", "r07", "r08", "r09", "r10", "r17"]) {
  const s = SEV.find((x) => x.id === id);
  const duz = R.calistir(s, prog(COZUM[id][0])).adimlar.filter((a) => ["ileri", "sol", "sag", "al"].includes(a.tur)).length;
  ok(duz > s.sinir, id + ": düz sırayla (" + duz + " blok) sınır aşılır");
}

// --- yorumlayıcı
const s1 = SEV[0];
eq(R.calistir(s1, prog("ileri ileri")).sonuc, "varmadi", "eksik adım: varmadı");
eq(R.calistir(s1, prog("")).sonuc, "bosProgram", "boş program");
eq(R.calistir(s1, prog("sag sag ileri")).sonuc, "kenar", "harita dışı: kenar");
let r = R.calistir(SEV[2], prog("ileri ileri"));
eq([r.sonuc, r.son.x, r.son.y], ["carpti", 1, 0], "kayaya çarpınca önünde durur");
eq(r.adimlar[r.adimlar.length - 1].tur, "carp", "son adım çarpma");
eq(R.calistir(SEV[3], prog("ileri al")).sonuc, "bos", "numune olmayan yerde al: bos");
eq(R.calistir(SEV[3], prog("ileri ileri ileri ileri")).sonuc, "eksik", "numunesiz üse varış: eksik");
eq(R.calistir(SEV[10], prog("kadar{ sol }")).sonuc, "sonsuz", "ilerlemeyen döngü: sonsuz");
eq(R.calistir(SEV[10], prog("kadar{ }")).sonuc, "sonsuz", "boş döngü: sonsuz");
eq(R.calistir(SEV[20], prog("A", "A")).sonuc, "sonsuz", "kendini çağıran fonksiyon: sonsuz");
eq(R.calistir(SEV[20], prog("A")).sonuc, "tanimsiz", "tanımsız fonksiyon");
ok(R.calistir(SEV[0], { ana: [{ t: "tekrar", n: 99, govde: [{ t: "sol" }] }] }).adimlar.filter((a) => a.tur === "sol").length === 20, "tekrar en çok 20");
// adımlar blok id'sini taşır (vurgu için)
r = R.calistir(s1, { ana: [{ id: "a", t: "tekrar", n: 3, govde: [{ id: "b", t: "ileri" }] }] });
eq(r.adimlar.map((a) => a.id + ":" + a.tur), ["a:dongu", "b:ileri", "a:dongu", "b:ileri", "a:dongu", "b:ileri"], "adımlar ve id'ler");
eq(r.sonuc, "basari", "üsse varınca durur");
// koşullar
const kos = { harita: ["K.N", ".U."], bas: { x: 1, y: 1, yon: "kuzey" } };
const kv = (k) => R.calistir(kos, { ana: [{ t: "eger", k, govde: [{ id: "e", t: "sol" }], degilse: [{ id: "h", t: "sag" }] }] }).adimlar[0].deger;
eq([kv("acik"), kv("solu"), kv("sagi"), kv("kaya"), kv("numune")], [true, true, true, false, false], "koşullar (kuzeye bakarken)");
const kos2 = { harita: ["K", "."], bas: { x: 0, y: 1, yon: "kuzey" } };
eq(R.calistir(kos2, { ana: [{ t: "eger", k: "kaya", govde: [{ t: "sol" }] }] }).adimlar[0].deger, true, "önde kaya");
eq(R.calistir(kos2, { ana: [{ t: "eger", k: "solu", govde: [{ t: "sol" }] }] }).adimlar[0].deger, false, "kenar açık değil");
eq(R.calistir({ harita: ["U."], bas: { x: 1, y: 0, yon: "bati" } }, { ana: [{ t: "eger", k: "kaya", govde: [] }] }).adimlar[0].deger, false, "üs kaya değil");
// blok sayısı
eq(R.blokSayisi(prog("A sol A", "ileri al")), 6, "blok sayısı: tanım 1 + gövde + çağrılar");
eq(R.blokSayisi(prog("kadar{ eger:acik{ ileri }degilse{ sol } }")), 4, "iç içe blok sayısı");
eq(R.sadeProgram({ ana: [{ id: "x", t: "tekrar", n: "4", govde: [{ id: "y", t: "ileri" }] }, { t: "eger", k: "bozuk", govde: [] }], A: null }),
  { ana: [{ t: "tekrar", n: 4, govde: [{ t: "ileri" }] }, { t: "eger", k: "acik", govde: [] }], A: null }, "sade program id'siz");

// --- yıldız
const sy = { enAz: 5 };
eq([R.yildiz(sy, 4), R.yildiz(sy, 5), R.yildiz(sy, 6), R.yildiz(sy, 7), R.yildiz(sy, 8)], [3, 3, 2, 2, 1], "yıldız eşikleri");

// --- kayıt
eq(R.oku(null), { v: 1, levels: {}, sessions: [], taslak: {}, hiz: 2 }, "boş kayıt");
eq([R.oku({ hiz: 3 }).hiz, R.oku({ hiz: 9 }).hiz], [3, 2], "hız");
eq(R.oku({ levels: { r01: { stars: 0 }, r02: "x", r03: { stars: 9, blocks: 7, date: "2026-12-12" } }, sessions: [{ date: "bozuk" }, null] }).levels,
  { r03: { stars: 3, blocks: 7, date: "2026-12-12", ilk: "2026-12-12", sayi: 1 } }, "bozuk kayıt süzülür");
let c = R.cozuldu(null, SEV[1], 7, "2026-12-12", { time: "10:00", secs: 95.4 });
eq([c.yildiz, c.ilk, c.rekor], [2, true, true], "ilk çözüm 2 yıldız");
eq(c.kayit.sessions, [{ date: "2026-12-12", level: "r02", stars: 2, blocks: 7, time: "10:00", secs: 95 }], "oturum kaydı");
c = R.cozuldu(c.kayit, SEV[1], 5, "2026-12-13", { nova: true });
eq(c.kayit.levels.r02, { stars: 3, blocks: 5, date: "2026-12-13", ilk: "2026-12-12", sayi: 2 }, "daha iyi çözüm kaydedilir");
ok(c.rekor && !c.ilk && c.kayit.sessions[1].nova === true, "rekor, nova işareti");
c = R.cozuldu(c.kayit, SEV[1], 7, "2026-12-14");
eq([c.kayit.levels.r02.stars, c.kayit.levels.r02.blocks, c.rekor], [3, 5, false], "kötü çözüm en iyiyi bozmaz");
let kk = null; for (let i = 0; i < 230; i++) kk = R.cozuldu(kk, SEV[0], 3, "2026-12-12").kayit;
ok(kk.sessions.length === 200, "oturum listesi 200 ile sınırlı");
// açıklık ve özet
ok(R.acik(SEV, null, 0) && !R.acik(SEV, null, 1), "ilk seviye açık, ikincisi kilitli");
ok(R.acik(SEV, c.kayit, 2) && R.acik(SEV, c.kayit, 1) && !R.acik(SEV, c.kayit, 3), "çözülenin sonrası açılır");
let o = R.ozet(icerik, c.kayit);
eq([o.toplam, o.cozulen, o.yildiz, o.enCok, o.siradaki.id], [SEV.length, 1, 3, SEV.length * 3, "r01"], "özet");
eq(o.kademeler.map((k) => k.cozulen), [1, 0, 0, 0, 0], "kademe özeti");
// Uzay Yolculuğu: çözülen seviye oturumu yakıt sayılır
const Y = require(join(root, "yolculuk", "logic.js"));
eq(Y.gunlukYakit(["gulce.rover"], { "gulce.rover": c.kayit }), { "2026-12-12": ["gulce.rover"], "2026-12-13": ["gulce.rover"], "2026-12-14": ["gulce.rover"] }, "rover oturumları yakıt verir");
// ipucu
ok(/kaya/i.test(R.ipucu("carpti", SEV[2], 1)) && !/İpucu:/.test(R.ipucu("carpti", SEV[2], 1)), "ilk hatada genel ipucu");
ok(R.ipucu("carpti", SEV[2], 2).includes(SEV[2].ipucu), "ikinci hatada seviye ipucu");
for (const k of ["carpti", "kenar", "bos", "eksik", "varmadi", "sonsuz", "tanimsiz", "bosProgram"]) ok(R.ipucu(k, SEV[0], 0), "ipucu var: " + k);

// --- Nova talimatı
const sev12 = SEV[11];
const tal = T.roverTalimati({ ad: "Gülce", seviye: sev12, no: 12, bloklar: ["move forward", "turn left", "if / else"], sonDeneme: "carpti" });
ok(/Captain Nova/.test(tal) && /What's your plan\?/.test(tal), "talimat: Nova ve soru");
ok(/never (give|tell)/i.test(tal) && /hint/i.test(tal), "talimat: cevabı verme, ipucu ver");
ok(tal.includes("SAFETY"), "talimat: güvenlik bölümü");
ok(/Gulje/.test(tal), "talimat: ad okunuşu");
ok(tal.includes("row 1: . . . . .") && tal.includes("row 3: . . B # .") && tal.includes("row 5: > . . . ."), "talimat: harita satırları ve rover oku");
ok(/facing east/.test(tal) && /row 5, column 1/.test(tal), "talimat: rover yeri ve yönü");
ok(/move forward/.test(tal) && /if \/ else/.test(tal), "talimat: bloklar");
ok(!/kadar\{|eger:/.test(tal), "talimat: çözüm yok");
ok(T.NOT.roverBasla && T.NOT.roverSure && T.NOT.roverVeda, "rover notları");
ok(/stuck|plan/i.test(T.roverBasNotu("Gülce")), "açılış notu");
ok(/ran her program/.test(T.roverSonucNotu("carpti")) && T.roverSonucNotu("basari").includes("solved"), "sonuç notu");

// --- modules.json, sw.js, sayfa
const reg = JSON.parse(readFileSync(join(root, "modules.json"), "utf8"));
const mod = reg.subjects.flatMap((s) => s.modules).find((m) => m.id === "rover");
ok(mod && mod.href === "rover/" && mod.progressKey === "gulce.rover" && mod.daily === true, "modules.json: rover, gulce.rover, günlük");
ok(mod.image === "img/moduller/rover.svg" && existsSync(join(root, mod.image)), "modül görseli");
eq(reg.homeOrder.slice(0, 5), ["konusma", "dersler", "kelime", "okuma", "bilsem"], "ilk beş sıra değişmedi");
const sw = readFileSync(join(root, "sw.js"), "utf8");
const shell = JSON.parse(sw.match(/var SHELL = (\[[\s\S]*?\]);/)[1]);
for (const f of ["rover/", "rover/index.html", "rover/app.js", "rover/logic.js", "rover/bloklar.js", "rover/style.css", "rover/content/seviyeler.json",
  "rover/lib/blockly/blockly_compressed.js", "rover/lib/blockly/msg/tr.js", "rover/lib/blockly/media/sprites.svg", "img/moduller/rover.svg"]) {
  ok(shell.includes(f), "sw.js SHELL: " + f);
  ok(f.endsWith("/") || existsSync(join(root, f)), "dosya var: " + f);
}
for (const f of shell.filter((x) => x.startsWith("rover/lib/"))) ok(existsSync(join(root, f)), "kütüphane dosyası var: " + f);
ok(existsSync(join(root, "rover/lib/blockly/LICENSE")) && /Apache License/.test(readFileSync(join(root, "rover/lib/blockly/LICENSE"), "utf8")), "Blockly lisansı");
const html = readFileSync(join(root, "rover", "index.html"), "utf8");
ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), "sayfa dış kaynağa bağlanmıyor");
for (const s of ["lib/blockly/blockly_compressed.js", "lib/blockly/msg/tr.js", "bloklar.js", "logic.js", "app.js", "../konusma/talimat.js", "../konusma/oturum.js", "../shared/gulce.js"])
  ok(html.includes('src="' + s + '"'), "sayfa yükler: " + s);
const app = readFileSync(join(root, "rover", "app.js"), "utf8");
ok(/media:\s*"lib\/blockly\/media\/"/.test(app), "Blockly medyası yerelden");
ok(!/localStorage\./.test(app), "app.js localStorage'a doğrudan yazmaz (Gulce.store)");

// Kurucu istekleri (15 Ara): başarısızlıkta başa dönüş, Başla bloğuna dokununca çalıştır, "topla" adı
ok(/basaDonSaat = setTimeout\(function \(\) \{ if \(!calisiyor\) sifirla\(\); \}, BASA_DON_MS\)/.test(app), "başarısız denemede rover başa döner");
ok(/function calistir\(\) \{\s*clearTimeout\(basaDonSaat\);/.test(app), "yeni çalıştırma bekleyen başa dönüşü iptal eder");
ok(/Blockly\.Events\.CLICK[\s\S]{0,200}rover_basla[\s\S]{0,40}calistir\(\)/.test(app), "Başla bloğuna dokunmak çalıştırır");
{
  const bl = readFileSync(join(root, "rover/bloklar.js"), "utf8"), sevMetin = readFileSync(join(root, "rover/content/seviyeler.json"), "utf8");
  ok(/basit\("rover_al", "topla"/.test(bl), "al bloğunun adı: topla");
  ok(!/numune al/i.test(bl + sevMetin + readFileSync(join(root, "rover/logic.js"), "utf8")), "'numune al' ifadesi kalmadı");
}
{
  const h = readFileSync(join(root, "rover/index.html"), "utf8"), css = readFileSync(join(root, "rover/style.css"), "utf8");
  const kon = h.slice(h.indexOf('<div class="kontrol">'), h.indexOf('<div class="kod panel">'));
  ok(kon.includes('id="novaBtn"') && kon.includes('id="novaBar"'), "Nova şeridi düğmeyle aynı satırda (kontrol içinde)");
  ok(/\.kontrol \.nova-dugme, \.kontrol \.nova-bar \{[^}]*height: \d+px/.test(css), "Nova düğmesi ve şeridi sabit, eşit yükseklikte");
  ok(/b\.disabled = true;[\s\S]{0,120}setTimeout\(function \(\) \{ b\.disabled = false; \}, \d{4}\)/.test(app), "Nova bitince düğme kısa süre basılmaz");
  ok(/\$\("novaBtn"\)\.hidden = true;[^\n]*\n\s*\$\("novaBar"\)\.hidden = false;/.test(app), "çağırınca düğme hemen gizlenir");
}
console.log("test-rover: " + n + " kontrol geçti (" + SEV.length + " seviye)");
