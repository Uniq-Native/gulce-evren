// BİLSEM Deneme Uçuşu mantık testleri: node scripts/test-bilsem.mjs
// Her türde ve seviyede: 4 farklı seçenek, tek doğru cevap, SVG'de NaN/undefined yok,
// deneme dağılımı ve sırası, bazı türlerde cevabın yeniden hesaplanması.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const L = require(join(dirname(fileURLToPath(import.meta.url)), "..", "bilsem", "logic.js"));
const K = require(join(dirname(fileURLToPath(import.meta.url)), "..", "shared", "kup3b.js"));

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
  ok(short.length === 20, "kısa deneme 20 soru (10 türün her birinden 2)");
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
  for (let seed = 1; seed <= 600; seed++) for (const lv of [1, 2, 3]) {
    const q = L.make("kup-cevir", lv, rng(seed * 7 + lv)), w = `kup-cevir/${lv}/seed ${seed}`;
    const Q = K.HAMLE[q.kural];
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
  ok(topac > 300 && takla > 300, "hem topaç hem takla soruları çıkıyor");
  // eksik bilgi: tek kutu görünürse cevap belirsizdir
  ok(!L.kupCevirCoz([{ U: "mavi", F: "sari", R: "mor" }, null, null, null, null], 1).tek, "tek kutudan cevap çıkmaz");
  // ayna görüntüsü hiçbir kurala uymaz (karşılıklı ters sıralı küp)
  const q = L.make("kup-cevir", 2, rng(99)), ans = q.dizi[q.q], ayna = { U: ans.U, F: ans.R, R: ans.F };
  const dizi = q.dizi.slice(); dizi[q.q] = ayna;
  ok(L.kupCevirCoz(dizi, -1).kurallar === 0, "ayna görüntüsü konursa dizi hiçbir dönmeye uymaz");
}
console.log("BİLSEM testleri geçti: " + n + " kontrol");
