// BİLSEM Deneme Uçuşu mantık testleri: node scripts/test-bilsem.mjs
// Her türde ve seviyede: 4 farklı seçenek, tek doğru cevap, SVG'de NaN/undefined yok,
// deneme dağılımı ve sırası, bazı türlerde cevabın yeniden hesaplanması; küp açınımı katlama doğruluğu,
// küp çevirme yüz sorusu, deneme kipinde soru yazısının ekranda olmaması (app.js küçük bir sahte DOM'da).
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const L = require(join(dirname(fileURLToPath(import.meta.url)), "..", "bilsem", "logic.js"));
const K = require(join(dirname(fileURLToPath(import.meta.url)), "..", "shared", "kup3b.js"));
const P = require(join(dirname(fileURLToPath(import.meta.url)), "..", "bilsem", "parca.js"));
const S = require(join(dirname(fileURLToPath(import.meta.url)), "..", "sekil", "logic.js"));
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const bad = /NaN|undefined|Infinity/;

for (let seed = 1; seed <= 1500; seed++) {
  const r = rng(seed);
  for (const t of L.TYPES) for (const lv of [1, 2, 3]) {
    const q = L.make(t, lv, r), w = `${t}/${lv}/seed ${seed}`;
    ok(q.type === t && q.level === lv, w + ": tür/seviye");
    ok(q.options.length === 4 && q.keys.length === 4, w + ": 4 seçenek");
    ok(new Set(q.keys).size === 4, w + ": seçenekler birbirinden farklı " + q.keys.join(" / "));
    ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, w + ": cevap 0-3");
    ok(q.ask && q.why && q.secs > 0, w + ": yönerge, açıklama, süre");
    for (const s of [q.stem, q.memo, ...q.options]) if (s) ok(!bad.test(s) && s.startsWith("<svg"), w + ": SVG düzgün");
    ok(!bad.test(q.why), w + ": açıklama düzgün: " + q.why);
    if (t === "sayi" || t === "kup" || (t === "kodlama" && lv > 1)) {
      const v = Number(q.keys[q.answer]);
      ok(v >= 0 && v <= 100, w + ": sayı 0-100");
      const m = /= (\d+)\.$/.exec(q.why) || /Toplam: (\d+)\./.exec(q.why);
      if (m) ok(Number(m[1]) === v, w + ": açıklamadaki sonuç cevapla aynı");
    }
    if (t === "kodlama" && lv === 1) ok(/: (\d{3})\.$/.exec(q.why)[1] === q.keys[q.answer], w + ": şifre cevabı");
    if (t === "hafiza") ok(q.memo && q.memoSecs >= 4, w + ": hafıza ekranı");
    if (t === "farkli") {
      // doğru seçenek, her özellikte tek kalan; diğer üçü o özellikte aynı
      const parts = q.keys.map(k => k.split("|"));
      const odd = parts[q.answer], rest = parts.filter((_, i) => i !== q.answer);
      const diffProps = odd.map((v, i) => rest.every(p => p[i] === rest[0][i]) && v !== rest[0][i]);
      ok(diffProps.some(Boolean), w + ": farklı olanın ayırt edici özelliği var");
      for (let i = 0; i < 4; i++) {
        const others = parts.filter((_, j) => j !== i);
        const uniqueOdd = parts[i].some((v, p) => others.every(o => o[p] === others[0][p]) && v !== others[0][p]);
        if (i !== q.answer) ok(!uniqueOdd, w + ": başka seçenek de farklı sayılamaz");
      }
    }
  }
}
for (let seed = 1; seed <= 300; seed++) {
  const full = L.exam("full", rng(seed)), short = L.exam("short", rng(seed + 7));
  ok(full.length === 40, "tam deneme 40 soru");
  ok(short.length === 24, "kısa deneme 24 soru (12 türün her birinden 2)");
  for (const ex of [full, short]) {
    for (let i = 1; i < ex.length; i++) ok(ex[i].type !== ex[i - 1].type, "aynı tür art arda gelmez");
    ok(ex[0].level === 1 && ex[ex.length - 1].level === 3, "zorluk sona doğru artar");
  }
  const cnt = {}; full.forEach(q => { cnt[q.type] = (cnt[q.type] || 0) + 1; });
  for (const t of L.TYPES) ok(cnt[t] === L.FULL[t], "tam deneme dağılımı " + t);
  const pr = L.practice("kup", rng(seed));
  ok(pr.length === 6 && pr.every(q => q.type === "kup"), "çalışma seti");
}
// ---------- küp modeli (shared/kup3b.js) ----------
{
  const det = (M) => M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]);
  ok(K.DONMELER.length === 24 && new Set(K.DONMELER.map(K.anahtar)).size === 24, "24 farklı duruş");
  for (const M of K.DONMELER) {
    ok(det(M) === 1 && K.anahtar(K.carp(M, K.devrik(M))) === K.anahtar(K.I), "duruş dönme matrisi (ayna değil)");
    for (const P of K.YUZLER) {
      const b = K.govdeYuzu(M, P);
      ok(K.govdeYuzu(M, K.KARSI[P]) === K.KARSI[b], "karşılıklı yüzler her duruşta karşılıklı kalır");
    }
    const v = K.gorunum(M), g = new Set([v.U.yuz, v.F.yuz, v.R.yuz]);
    ok(g.size === 3 && ![...g].some((y) => g.has(K.KARSI[y])), "görünen üç yüz birbirine komşu");
  }
  for (const [ad, M] of Object.entries(K.HAMLE)) ok(K.anahtar(K.us(M, 4)) === K.anahtar(K.I) && K.anahtar(K.us(M, 2)) !== K.anahtar(K.I), ad + ": dört çeyrek tur başa döner");
  // yuvarlama yönleri: hangi yüz nereye gider
  const yer = (M, P) => K.yonAdi(K.uygula(M, K.YON[P]));
  ok(yer(K.HAMLE.topacSag, "F") === "R" && yer(K.HAMLE.topacSag, "U") === "U", "topaç sağa: ön (sol görünen) sağa geçer, üst yerinde");
  ok(yer(K.HAMLE.topacSol, "R") === "F", "topaç sola: sağ öne geçer");
  ok(yer(K.HAMLE.taklaSagaUst, "R") === "U" && yer(K.HAMLE.taklaSagaUst, "F") === "F", "takla: sağdaki üste, ön yerinde");
  ok(yer(K.HAMLE.taklaUstSol, "U") === "F" && yer(K.HAMLE.taklaUstSol, "R") === "R", "takla: üstteki öne (sola), sağ yerinde");
  // sembol yönleri (elle çözülmüş durumlar)
  const g0 = K.gorunum(K.I);
  ok(g0.U.yuz === "U" && g0.F.yuz === "F" && g0.R.yuz === "R" && g0.U.k === 0 && g0.F.k === 0 && g0.R.k === 0, "başlangıç: semboller dik");
  const gs = K.gorunum(K.HAMLE.topacSag);   // yukarıdan bakınca saatin tersine çeyrek tur
  ok(gs.U.yuz === "U" && gs.U.k === 3 && gs.R.yuz === "F" && gs.R.k === 0, "topaç: üstteki sembol saatin tersine döner, yandaki dik kalır");
  const gt = K.gorunum(K.HAMLE.taklaUstSag);  // sağa devrilme: üstteki sağa iner
  ok(gt.R.yuz === "U" && gt.R.k === 1, "sağa devrilince üstteki sembolün ucu (arkayı gösteren) sağ yüzde sağa bakar");
  const gf = K.gorunum(K.HAMLE.taklaUstSol);  // öne devrilme: üstteki öne iner
  ok(gf.F.yuz === "U" && gf.F.k === 0, "öne devrilince üstteki sembolün ucu (arkayı gösteren) ön yüzde yukarı bakar (arka kenar üst kenar olur)");
  // bir dizi: sağa, öne, sola, arkaya devril (her biri kendi tersiyle başa döner)
  let R = K.I;
  for (const ad of ["taklaUstSag", "taklaUstSol", "taklaSagaUst", "taklaSolUst"]) R = K.carp(K.HAMLE[ad], R);
  ok(K.anahtar(R) !== K.anahtar(K.I), "sağa-öne-sola-arkaya devrilme başa dönmez (dönmeler değişmeli değil)");
  ok(K.izoKup(50, 50, 38, { U: { renk: "#fff" }, F: { renk: "#000" }, R: { renk: "#888" } }).split("<polygon").length === 4, "izometrik küp üç yüz çizer");
}
// ---------- küp çevirme soruları ----------
{
  let topac = 0, takla = 0;
  const yuzSay = { 1: 0, 2: 0, 3: 0 };
  for (let seed = 1; seed <= 600; seed++) for (const lv of [1, 2, 3]) {
    const q = L.make("kup-cevir", lv, rng(seed * 7 + lv)), w = `kup-cevir/${lv}/seed ${seed}`;
    const Q = K.HAMLE[q.kural];
    if (q.yuz) {
      // yüz sorusu: 4 küp, tek yüz soru işaretli, şıklar renk
      yuzSay[lv]++;
      ok(q.dizi.length === 4 && q.q >= 1 && q.q <= 3 && K.GORUNEN.includes(q.yuz), w + ": dört küp, soru 2.-4. küpte, tek yüz");
      for (let k = 1; k < 4; k++) for (const P of K.GORUNEN) {
        const nereye = K.yonAdi(K.uygula(Q, K.YON[P]));
        if (K.GORUNEN.includes(nereye)) ok(q.dizi[k][nereye] === q.dizi[k - 1][P], w + ": renk dönmeyle yer değiştirir");
      }
      const kutular = q.dizi.map((g, i) => { const c = { ...g }; if (i === q.q) c[q.yuz] = null; return c; });
      const coz = L.kupYuzCoz(kutular, q.q, q.yuz);
      ok(coz.tek && coz.renk === q.keys[q.answer] && coz.renk === q.dizi[q.q][q.yuz], w + ": görünen yüzlerden tek renk çıkar, o doğru şık");
      ok(new Set(q.keys).size === 4 && q.keys.every((k) => L.KRENK[k]), w + ": dört ayrı renk şıkkı");
      ok(q.dizi[q.q][q.yuz] !== q.dizi[q.q - 1][q.yuz], w + ": sorulan yüz önceki küpte başka renk (bedava değil)");
      ok(!["U", "F", "R"].filter((P) => P !== q.yuz).some((P) => q.dizi[q.q][P] === q.keys[q.answer]), w + ": cevap aynı küpün başka yüzünde görünmüyor");
      ok((q.stem.match(/>\?</g) || []).length === 1 && q.stem.includes("#F4F6FF"), w + ": tek beyaz soru yüzü");
      if (lv === 1) ok(/^topac/.test(q.kural), w + ": 1. seviye topaç");
      ok(q.secs === 60, w + ": süre");
      continue;
    }
    for (let k = 1; k < 5; k++) {
      // dizi gerçekten aynı dönmeyle ilerliyor: k. kutudaki renkler (k-1).'in dönmüş hâli
      const onceki = q.dizi[k - 1], simdi = q.dizi[k];
      const renkYeri = {};
      for (const P of K.GORUNEN) renkYeri[onceki[P]] = P;
      for (const P of K.GORUNEN) {
        const nereye = K.yonAdi(K.uygula(Q, K.YON[P]));
        if (K.GORUNEN.includes(nereye)) ok(simdi[nereye] === onceki[P], w + ": renk dönmeyle yer değiştirir");
      }
    }
    const goster = q.dizi.map((g, i) => (i === q.q ? null : g));
    const coz = L.kupCevirCoz(goster, q.q);
    ok(coz.tek && L.kcKey(coz.gorunum) === q.keys[q.answer], w + ": görünen kutulardan tek cevap çıkar ve o doğru şık");
    ok(coz.kurallar >= 1, w + ": en az bir kural uyar");
    q.keys.forEach((k, i) => { if (i !== q.answer) ok(k !== q.keys[q.answer], w + ": çeldirici yanlış"); });
    for (const k of q.keys) { const c = k.split("-"); ok(new Set(c).size === 3, w + ": şıktaki küpün üç yüzü farklı renk"); }
    if (lv === 1) ok(/^topac/.test(q.kural) && q.q === 2, w + ": 1. seviye: topaç, soru ortada");
    if (/^topac/.test(q.kural)) topac++; else takla++;
    ok(q.secs === 60, w + ": süre");
  }
  ok(topac > 150 && takla > 150, "hem topaç hem takla soruları çıkıyor");
  ok(yuzSay[1] > 420 && yuzSay[2] > 200 && yuzSay[2] < 400 && yuzSay[3] < 200 && yuzSay[3] > 40, "yüz sorusu kolayda çoğunlukta, zorda azınlıkta " + JSON.stringify(yuzSay));
  // belirlenemeyen yüz: önceki ve sonraki hiçbir küpte görünmeyen bir renk sorulursa tek cevap yok
  ok(!L.kupYuzCoz([{ U: "sari", F: "mavi", R: "kirmizi" }, { U: "sari", F: "kirmizi", R: null }], 1, "R").tek, "sağ yüzü hiç görülmemiş renk sorulamaz");
  // eksik bilgi: tek kutu görünürse cevap belirsizdir
  ok(!L.kupCevirCoz([{ U: "mavi", F: "sari", R: "mor" }, null, null, null, null], 1).tek, "tek kutudan cevap çıkmaz");
  // ayna görüntüsü hiçbir kurala uymaz (karşılıklı ters sıralı küp)
  let q, sd = 99; do q = L.make("kup-cevir", 2, rng(sd++)); while (q.yuz);
  const ans = q.dizi[q.q], ayna = { U: ans.U, F: ans.R, R: ans.F };
  const dizi = q.dizi.slice(); dizi[q.q] = ayna;
  ok(L.kupCevirCoz(dizi, -1).kurallar === 0, "ayna görüntüsü konursa dizi hiçbir dönmeye uymaz");
}
// ---------- küp açınımı: katlama (shared/kup3b.js katla) ----------
const sekizYon = (cells) => {
  const out = [];
  for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) {
    let c = cells.map(([x, y]) => [f ? -x : x, y]);
    for (let i = 0; i < r; i++) c = c.map(([x, y]) => [-y, x]);
    out.push({ c, ayna: f === 1 });
  }
  return out;
};
const renkler = ["kirmizi", "sari", "mavi", "yesil", "mor", "turuncu"];
const gorunebilir = (r, g) => K.DONMELER.some((R) => L.kcKey(L.kcGorunum(r, R)) === L.kcKey(g));
{
  // 35 altılının tam 11'i katlanır ve bunlar Şekil Atölyesi'nin zar yuvarlama denetimiyle aynı
  const hex = S.altililar();
  ok(hex.length === 35, "35 altılı");
  let iyi = 0;
  for (const c of hex) {
    const k = K.katla(c);
    ok(!!k === S.kupOlur(c), "katla ile kupOlur aynı karar: " + JSON.stringify(c));
    if (k) iyi++;
  }
  ok(iyi === 11, "11 küp açınımı");
  const kan = (c) => sekizYon(c).map(({ c }) => { const mx = Math.min(...c.map((p) => p[0])), my = Math.min(...c.map((p) => p[1])); return JSON.stringify(c.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1])); }).sort()[0];
  ok(new Set(L.ACINIMLAR.map(kan)).size === 11 && L.ACINIMLAR.every((c) => hex.filter(S.kupOlur).some((h) => kan(h) === kan(c))), "ACINIMLAR = 11 küp açınımı");
  // 11 açınım × 8 duruş × her kareden başlama: altı ayrı yüz, karşılıklı yüzler açınımda hiç komşu değil
  for (const net of L.ACINIMLAR) for (const { c, ayna } of sekizYon(net)) for (let bas = 0; bas < 6; bas++) {
    const cells = c.slice(bas).concat(c.slice(0, bas)), f = K.katla(cells);
    ok(f && new Set(f).size === 6, "katlanan açınım altı ayrı yüz verir");
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const kom = Math.abs(cells[i][0] - cells[j][0]) + Math.abs(cells[i][1] - cells[j][1]) === 1;
      if (kom) ok(K.KARSI[f[i]] !== f[j], "açınımda komşu kareler karşılıklı yüz olmaz");
    }
    // renkli küp: aynı açınım hangi kareden katlanırsa katlansın aynı küp (dönme farkıyla), aynası ise ayrı küp
    const net0 = { cells: c, renk: renkler }, r0 = L.acinimRenk(net0), g0 = L.kcGorunum(r0, K.I);
    ok(L.acinimGosterir({ cells, renk: renkler.slice(bas).concat(renkler.slice(0, bas)) }, g0), "başlangıç karesi küpü değiştirmez");
    const ayn = { cells: c.map(([x, y]) => [-x, y]), renk: renkler };
    ok(!L.acinimGosterir(ayn, g0), "açınımın aynası (renkler aynı yerde) ayna küptür: aynı köşeyi göstermez");
    ok(L.acinimGosterir(ayn, { U: g0.U, F: g0.R, R: g0.F }), "ayna küp aynı köşeyi ters sırayla gösterir");
  }
  // elle çözülmüş: haç açınımı, ortadaki kare ön (sol görünen), üstteki kare üst, sağdaki sağ
  const hac = { cells: [[1, 1], [1, 0], [2, 1], [0, 1], [1, 2], [1, 3]], renk: ["mavi", "sari", "kirmizi", "yesil", "mor", "turuncu"] };
  ok(L.acinimGosterir(hac, { U: "sari", F: "mavi", R: "kirmizi" }), "haç: üst sarı, sol mavi, sağ kırmızı");
  ok(!L.acinimGosterir(hac, { U: "sari", F: "kirmizi", R: "mavi" }), "haç: aynası görünmez");
  ok(!L.acinimGosterir(hac, { U: "sari", F: "mor", R: "kirmizi" }), "haç: karşılıklı sarı ile mor birlikte görünmez");
  ok(L.acinimGosterir(hac, { U: "mavi", F: "mor", R: "kirmizi" }), "haç: öne devrilmiş hâli de görünür");
  ok(L.acinimRenk(hac).B === "turuncu" && L.acinimRenk(hac).D === "mor", "haç: alttaki iki kare alt ve arka yüz");
  // geçersiz şekiller reddedilir: 5 ve 7 kare, bağlı olmayan, 2x2 blok, 5'li sıra, iki kanat aynı tarafta
  for (const c of [
    [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0], [1, 2], [2, 2]],
    [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [5, 5]],
    [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 0]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [0, 0], [3, 0]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0], [3, 0]],
    [[0, 0], [0, 0], [1, 0], [2, 0], [3, 0], [1, 1]]
  ]) ok(K.katla(c) === null && !L.acinimGosterir({ cells: c, renk: c.map(() => "mavi") }, { U: "mavi", F: "mavi", R: "mavi" }), "geçersiz şekil reddedilir: " + JSON.stringify(c));
}
// ---------- küp açınımı soruları ----------
{
  const tur = { 1: {}, 2: {}, 3: {} }; let ters = 0, duz23 = 0;
  for (let seed = 1; seed <= 1500; seed++) for (const lv of [1, 2, 3]) {
    const q = L.make("kup-acinim", lv, rng(seed * 13 + lv)), w = `kup-acinim/${lv}/seed ${seed}`;
    ok(q.secs === 60 && q.options.length === 4, w + ": süre, 4 şık");
    if (!q.ters) {
      const g = q.gorunum, kac = new Set([g.U, g.F, g.R]).size;
      ok(lv === 1 ? kac === 2 : kac === 3, w + ": görünen renk sayısı seviyeye uygun");
      // tek doğru: yalnız cevap şıkkı katlanınca resimdeki küp olur
      q.nets.forEach((net, i) => ok(L.acinimGosterir(net, g) === (i === q.answer), w + ": " + (i === q.answer ? "doğru şık katlanınca bu küp" : "çeldirici (" + q.turler[i] + ") bu küp olamaz")));
      q.nets.forEach((net, i) => ok(L.acKey(net) === q.keys[i], w + ": anahtar açınımla aynı"));
      const d = q.nets[q.answer];
      ok(d.cells.length === 6 && K.katla(d.cells), w + ": doğru şık 11 açınımdan biri");
      const cizim = q.stem.match(/<polygon/g) || [];
      ok(cizim.length === 3, w + ": üstte tek izometrik küp");
      q.turler.forEach((t, i) => {
        const net = q.nets[i];
        tur[lv][t] = (tur[lv][t] || 0) + 1;
        if (t === "kare") ok(net.cells.length === 5 || net.cells.length === 7, w + ": kare sayısı yanlış");
        if (t === "gecersiz") ok(net.cells.length === 6 && !K.katla(net.cells), w + ": 6 kare ama küp olmaz");
        if (t === "ters" || t === "sayi" || t === "karsi" || t === "ayna") ok(net.cells.length === 6 && K.katla(net.cells), w + ": " + t + " şekli geçerli açınım (renk yanlış)");
        if (t === "yabanci") ok(net.renk.some((c) => ![g.U, g.F, g.R].includes(c)), w + ": küpte olmayan renk var");
        if (t === "ayna") {
          // ayna: altı renk aynı, karşılıklı çiftler aynı, ama görünen köşe ters sırayla
          const r = L.acinimRenk(net);
          ok(gorunebilir(r, { U: g.U, F: g.R, R: g.F }), w + ": ayna şıkkı aynı köşeyi ters sırayla gösterir");
        }
        if (t === "karsi") {
          const r = L.acinimRenk(net), yer = {}; for (const y of K.YUZLER) yer[r[y]] = y;
          ok([[g.U, g.F], [g.U, g.R], [g.F, g.R]].some(([a, b]) => K.KARSI[yer[a]] === yer[b]), w + ": görünen iki renk karşılıklı");
        }
      });
      if (lv === 1) ok(q.turler.includes("kare") && q.turler.includes("ters") && q.turler.includes("yabanci"), w + ": 1. seviye çeldiricileri");
      if (lv === 3) ok(new Set(q.nets[q.answer].renk).size === 6 && ["karsi", "ayna", "gecersiz"].every((t) => q.turler.includes(t)), w + ": 3. seviye altı renk ve çeldiricileri");
      if (lv > 1) duz23++;
    } else {
      ters++;
      ok(lv >= 2, w + ": ters yön yalnız 2-3. seviyede");
      ok(K.katla(q.net.cells), w + ": üstteki açınım geçerli");
      q.gorunumler.forEach((g, i) => ok(L.acinimGosterir(q.net, g) === (i === q.answer), w + ": şıklardan yalnız doğrusu bu açınımın küpü"));
      q.gorunumler.forEach((g, i) => ok(L.kcKey(g) === q.keys[i] && new Set([g.U, g.F, g.R]).size === 3, w + ": şık küpü üç ayrı renk"));
      ok((q.options.join("").match(/<polygon/g) || []).length === 12, w + ": dört küp şıkkı");
    }
  }
  ok(ters > 400 && duz23 > 1500, "ters yön bazen çıkıyor: " + ters);
  for (const lv of [1, 2, 3]) ok(Object.keys(tur[lv]).length >= 3, lv + ". seviye çeldirici türleri: " + JSON.stringify(tur[lv]));
  ok(tur[2].gecersiz > 500 && tur[2].sayi > 500, "2. seviye: geçersiz şekil ve renk sayısı çeldiricileri");
}
// ---------- deneme kipinde soru yazısı ekranda yok (app.js sahte DOM'da) ----------
{
  const els = {};
  const mk = (tag, id) => {
    const e = {
      tag, id, children: [], attrs: {}, hidden: false, disabled: false, style: {}, _text: "", _html: "", onclick: null,
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, v) { (v ?? !this._s.has(c)) ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      set className(v) { this.classList._s = new Set(String(v).split(" ").filter(Boolean)); },
      get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); },
      set textContent(v) { this._text = String(v); this.children = []; this._html = ""; },
      get innerHTML() { return this._html; }, set innerHTML(v) { this._html = String(v); this.children = []; this._text = ""; },
      appendChild(c) { this.children.push(c); return c; }, insertBefore(c) { this.children.unshift(c); return c; },
      setAttribute(k, v) { this.attrs[k] = String(v); }, scrollIntoView() {}, parentNode: null,
      get firstChild() { return this.children[0]; }
    };
    e.parentNode = { classList: e.classList };
    return e;
  };
  const doc = {
    getElementById: (id) => (els[id] = els[id] || mk("div", id)),
    createElement: (t) => mk(t), createTextNode: (t) => ({ textContent: String(t) })
  };
  const store = {};
  const timers = [];
  const ctx = {
    document: doc, window: {}, console, Math, Date, JSON, Array, Object, String,
    setTimeout: (f) => { timers.push(f); return 1; }, setInterval: () => 1, clearInterval: () => {}, scrollTo: () => {}, confirm: () => true,
    Gulce: { KID: "Gülce", DEFAULT_KID: "Gülce", withKid: (x) => x, today: () => "2026-12-15", registerSW() {}, store: { get: (k, d) => store[k] ?? d, set: (k, v) => { store[k] = v; } } },
    BilsemLogic: L,
    GulceGeri: { ad: null, f: null, ayarla(a, f) { this.ad = a || null; this.f = a ? f : null; } }   // üst geri düğmesi (shared/geri.js)
  };
  const geriBas = () => { ok(ctx.GulceGeri.ad === "Deneme menüsü", "soru ekranında üst geri: Deneme menüsü"); ctx.GulceGeri.f(); ok(ctx.GulceGeri.ad === null, "geri sonrası ana ekran: düğme gizli"); };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, "bilsem", "app.js"), "utf8"), ctx);
  const gorunurMetin = (e) => (e.hidden ? "" : e._text + e.children.map(gorunurMetin).join(""));
  const sahne = () => ["qAsk", "qStem", "qOpts", "qTopic", "qCount", "fbText"].map((id) => gorunurMetin(doc.getElementById(id))).join(" ");
  for (const mod of ["fullBtn", "shortBtn"]) {
    els[mod].onclick();
    while (timers.length) timers.shift()();
    for (let i = 0; i < 25; i++) {
      const ask = els.qCard.attrs["aria-label"];
      ok(ask && ask.length > 8, mod + ": kök metin aria-label'da");
      ok(els.qAsk.hidden && els.qAsk._text === "", mod + ": soru yazısı gizli");
      ok(!sahne().includes(ask), mod + ": kök metin ekranda görünür yazı olarak yok");
      ok(els.qOpts.children.length === 4 || els.qStem.classList.contains("memo"), mod + ": şıklar ya da hafıza resmi");
      if (els.qStem.classList.contains("memo")) break;   // sayaç sahte, bakma aşamasında kal
      els.qOpts.children[0].onclick();
      while (timers.length) timers.shift()();
    }
    geriBas();
  }
  // tür çalışması: alıştırma kapalıyken gizli, açıkken görünür
  const tipKutu = els.types.children.find((b) => b.children[1].textContent === L.TYPE_NAME["kup-acinim"]);
  ok(tipKutu, "ana ekranda Küp açınımı türü");
  tipKutu.onclick(); while (timers.length) timers.shift()();
  ok(els.qAsk.hidden && ["Bu küpün açınımı hangisidir?", "Bu açınım katlanınca hangi küp olur?"].includes(els.qCard.attrs["aria-label"]), "çalışma: alıştırma kapalı, yazı gizli");
  geriBas();
  els.alistirma.checked = true; els.alistirma.onchange.call(els.alistirma);
  tipKutu.onclick(); while (timers.length) timers.shift()();
  ok(!els.qAsk.hidden && els.qAsk._text === els.qCard.attrs["aria-label"], "çalışma: alıştırma açık, yazı görünür");
  ok(store["gulce.bilsem"].alistirma === true, "alıştırma tercihi kaydedilir");
  geriBas();
  els.fullBtn.onclick(); while (timers.length) timers.shift()();
  ok(els.qAsk.hidden, "alıştırma açıkken de denemede yazı gizli");
}
// ---------- kayıp parça (bilsem/parca.js) ----------
{
  ok(typeof P.parca === "function" && L.TYPES.includes("parca") && L.TYPE_NAME.parca === "Kayıp parça" && L.TYPE_ICON.parca === "🧩", "parca.js yüklenir, tür kayıtlı");
  ok(Object.values(L.FULL).reduce((a, b) => a + b, 0) === 40 && L.TYPES.length === 12 && L.TYPES.every((t) => L.FULL[t] >= 3), "tam 40 soru, 12 türün her birinden en az 3");
  ok(L.SECS.parca >= 45 && L.SECS.parca <= 60, "kayıp parça süresi 45-60 sn");
  const ince = (list) => P.ornek(list, 96, 68);   // 1 birimlik ızgara: üreticinin kullandığından bağımsız, daha ince
  const turSay = {};
  for (let seed = 1; seed <= 2000; seed++) for (const lv of [1, 2, 3]) {
    const q = L.make("parca", lv, rng(seed * 13 + lv)), w = `parca/${lv}/seed ${seed}`, M = q.parca, d = M.delik;
    // kesik parça resmin ve çerçevenin içinde
    ok(d.x >= 0 && d.y >= 0 && d.x + d.w <= M.W && d.y + d.h <= M.H, w + ": delik resmin içinde");
    const kab = Object.values(P.KABUK).find((k) => k.ad === M.kabuk);
    ok(P.bolgeIcinde(kab, d.x, d.y, 0), w + ": delik çerçevenin (" + M.kabuk + ") içinde");
    // doğru şık, resmin o bölgesiyle birebir aynı (resim modelinden yeniden kesilerek)
    const bolge = ince(P.kes(M.resim, d.x, d.y)), dogru = ince(M.secenekler[q.answer]);
    ok(P.fark(bolge, dogru) === 0, w + ": doğru parça resmin kesik bölgesi");
    ok(M.turler[q.answer] === "dogru" && M.turler.filter((t) => t === "dogru").length === 1, w + ": tek doğru şık");
    // çeldiriciler gerçekten farklı: hem doğrudan hem birbirinden (ince ızgarada en az 20 nokta)
    const g = M.secenekler.map(ince);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) ok(P.fark(g[i], g[j]) >= 20, w + ": şık " + i + " ile " + j + " ayrışır (" + M.turler[i] + "/" + M.turler[j] + ")");
    // kesik yerde bir nokta sırası geçer, en az bir yarım şekil kenardan taşar
    ok(/nokta sırası [a-zçğıöşü]+(-[a-zçğıöşü]+)+/.test(q.why) && /kenarda/.test(q.why), w + ": açıklama: " + q.why);
    ok(!/NaN|undefined/.test(q.stem + q.solved + q.options.join("")), w + ": SVG düzgün");
    ok(q.solved && q.solved.includes("parca-yer") && !q.solved.includes('fill="#F6F4EE"'), w + ": çözülmüş resimde parça yerinde");
    // seviye: kolayda yalnız başka bölge; zorda ayna/ters ya da kayık sıra
    if (lv === 1) ok(M.turler.every((t) => t === "dogru" || t === "uzak"), w + ": kolay çeldiriciler başka bölge");
    if (lv === 3) ok(M.turler.some((t) => t === "ayna" || t === "ters") && M.turler.includes("kayik"), w + ": zorda ayna/ters ve kayık sıra");
    M.turler.forEach((t) => { turSay[lv + t] = (turSay[lv + t] || 0) + 1; });
  }
  ok(turSay["1uzak"] === 6000, "kolayda hep başka bölge");
  for (const t of ["yakin", "eksik", "fazla", "ayna", "ters", "kayik"]) ok((turSay["2" + t] || 0) + (turSay["3" + t] || 0) > 100, "çeldirici türü çıkıyor: " + t);
  // ayna/ters simetrik parçada kullanılmaz: tamamen simetrik bir parça (tek ortada daire) aynasıyla aynıdır
  const sim = [{ tur: "daire", parts: [{ k: "c", x: 48, y: 34, r: 20, renk: "mavi" }], kutu: [28, 14, 68, 54] }];
  ok(P.fark(P.ornek(sim), P.ornek(P.aynala(sim))) === 0 && P.fark(P.ornek(sim), P.ornek(P.cevir180(sim))) === 0, "simetrik parçanın aynası aynı (bu yüzden üretici reddeder)");
}
console.log("BİLSEM testleri geçti: " + n + " kontrol");
