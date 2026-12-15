// Şekil Atölyesi testleri: node scripts/test-sekil.mjs
// Tangram: her siluetin 7 parçalı örnek çözümü çizime tam oturur (her çeyrek üçgen bir kez, dışarı taşma yok), alan 8,
// örtme denetimi ve mıknatıs. Pentomino: her bulmacanın örnek çözümü geçerli. Simetri: her resim eksene göre simetrik,
// fark denetimi. Küp açınımı: 35 altılıdan 11'i. Küp çevir: hamleler, en kısa yol (kaba kuvvetle), ipucu yolu, görev planı. Kayıt, Uzay Yolculuğu yakıtı, veli kartı, modules.json, sw.js, sayfa.
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const S = require(join(root, "sekil", "logic.js"));
const oku = (f) => JSON.parse(readFileSync(join(root, "sekil", "content", f), "utf8"));
const TG = oku("tangram.json"), PN = oku("pentomino.json"), SM = oku("simetri.json");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ---------- tangram ----------
ok(TG.schema === 1 && TG.siluetler.length >= 30, "en az 30 siluet");
eq(TG.kademeler.map((k) => k.id), [1, 2, 3], "üç kademe");
const tIds = new Set();
let onceki = 1;
for (const s of TG.siluetler) {
  const w = "tangram " + s.id;
  ok(/^[a-z0-9-]+$/.test(s.id) && !tIds.has(s.id), w + ": id"); tIds.add(s.id);
  ok(typeof s.ad === "string" && s.ad.length >= 2 && typeof s.en === "string", w + ": ad");
  ok([1, 2, 3].includes(s.kademe) && s.kademe >= onceki, w + ": kademe sırası (kolaydan zora)"); onceki = s.kademe;
  ok(s.ipucu === (s.kademe === 1), w + ": iç çizgi yalnız ilk kademede");
  eq(S.cizimAlani(s.cizim), 8, w + ": çizim alanı 8");
  eq(s.cozum.map((c) => c[0]).sort(), S.TAKIM.slice().sort(), w + ": 7 parça (L L M S S Q P)");
  for (const c of s.cozum) {
    ok(Number.isInteger(c[3]) && Number.isInteger(c[4]) && c[1] % 2 === 0 && c[1] >= 0 && c[1] < 8, w + ": parça yeri tamsayı, çift dönüş");
    ok(c[2] === 0 || c[0] === "P", w + ": yalnız paralelkenar çevrilir");
  }
  const cz = S.cizimCeyrekleri(s.cizim), cc = S.cozumCeyrekleri(s);
  ok(Object.values(cc).every((v) => v === 1), w + ": parçalar üst üste binmez");
  eq(Object.keys(cc).sort(), Object.keys(cz).sort(), w + ": çözüm siluete tam oturur");
  const yer = S.cozumYerleri(s);
  ok(S.tangramTamam(s, yer), w + ": örnek çözüm örtme denetiminden geçer");
  const b = S.kutu(yer);
  ok(b[2] - b[0] <= 7.01 && b[3] - b[1] <= 6.01, w + ": ekrana sığar (en çok 7×6)");
}
ok(TG.siluetler.some((s) => s.d45), "45° döndürülmüş siluet var");
ok(TG.siluetler.filter((s) => s.kademe === 1).length >= 8, "ilk kademede en az 8 ipuçlu siluet");
// örtme: eksik ya da kaymış parça kabul edilmez
{
  const s = TG.siluetler.find((x) => x.id === "ev"), yer = S.cozumYerleri(s);
  ok(!S.tangramTamam(s, yer.slice(0, 6)), "eksik parça tamam sayılmaz");
  const kay = yer.map((y, i) => (i === 0 ? S.tasi(y, 0.4, 0) : y));
  ok(!S.tangramTamam(s, kay), "kaymış parça tamam sayılmaz");
  // aynı biçimli iki büyük üçgenin yeri değişse de tamam
  const L = yer.map((y, i) => i).filter((i) => yer[i].t === "L");
  const deg = yer.slice(); [deg[L[0]], deg[L[1]]] = [deg[L[1]], deg[L[0]]];
  ok(S.tangramTamam(s, deg), "parçaların sırası önemli değil");
  // mıknatıs: çözüme yakın bırakılan parça yerine oturur
  const m = yer.slice(); m[0] = S.tasi(yer[0], 0.3, -0.2);
  const r = S.miknatis(s, m, 0);
  ok(r.tur === "cozum" && Math.abs(r.yer.x - yer[0].x) < 1e-9 && Math.abs(r.yer.y - yer[0].y) < 1e-9, "mıknatıs çözüm yerine oturtur");
  m[0] = S.tasi(yer[0], 5, 5);
  ok(S.miknatis(s, m, 0).tur === null, "uzaktaki parça olduğu yerde kalır");
  // döndürme merkezde: 8 kez 45° dönen parça başa döner
  let p = { t: "P", r: 0, f: 0, x: 1, y: 1 };
  const c0 = S.ortala(S.koseler(p));
  for (let i = 0; i < 8; i++) p = S.merkezde(p, p.r + 1, p.f);
  ok(Math.abs(p.x - 1) < 1e-9 && Math.abs(p.y - 1) < 1e-9 && p.r === 0, "8 × 45° = tam tur");
  const pc = S.merkezde(p, 3, 1), c1 = S.ortala(S.koseler(pc));
  ok(Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) < 1e-9, "döndürme/çevirme merkezi oynatmaz");
  // ipucu: boş bir çözüm parçası, hepsi yerindeyse yok
  ok(S.tangramIpucu(s, []) && S.tangramIpucu(s, yer) === null, "tangram ipucu");
}
// d45: döndürülmüş kare de örtme denetiminden geçer, kenarları 45°
{
  const s = TG.siluetler.find((x) => x.d45), yer = S.cozumYerleri(s);
  ok(yer.every((y) => y.r % 2 === 1), "d45: parçalar tek dönüşte");
}

// ---------- pentomino ----------
ok(PN.schema === 1 && PN.bulmacalar.length >= 15, "en az 15 pentomino bulmacası");
eq(S.PENTO_HARF.map((h) => S.pentoYonleri(h).length), [8, 2, 8, 8, 8, 4, 4, 4, 4, 1, 8, 4], "pentomino yön sayıları");
const pIds = new Set();
let alan = 0;
for (const b of PN.bulmacalar) {
  const w = "pentomino " + b.id;
  ok(/^p\d\d$/.test(b.id) && !pIds.has(b.id), w + ": id"); pIds.add(b.id);
  ok(b.w * b.h === b.parcalar.length * 5, w + ": alan = parça × 5");
  ok(new Set(b.parcalar).size === b.parcalar.length && b.parcalar.every((h) => S.PENTO[h]), w + ": parçalar tekrarsız ve bilinen");
  eq(S.pentoCozumHatasi(b), "", w + ": örnek çözüm geçerli");
  ok(b.w * b.h >= alan, w + ": küçükten büyüğe"); alan = b.w * b.h;
  ok(Math.max(b.w, b.h) <= 10 && Math.min(b.w, b.h) <= 6, w + ": en çok 6×10");
  // çözümdeki parçalar sigar fonksiyonuyla da yerleşir
  const dolu = {};
  for (const h of b.parcalar) {
    const yer = S.pentoCozumYeri(b, h), mx = Math.min(...yer.map((c) => c[0])), my = Math.min(...yer.map((c) => c[1]));
    const hc = yer.map(([x, y]) => [x - mx, y - my]).sort((a, c) => a[1] - c[1] || a[0] - c[0]);
    ok(S.pentoSigar(b, hc, mx, my, dolu), w + ": " + h + " sığar");
    yer.forEach(([x, y]) => (dolu[x + "," + y] = h));
  }
  ok(Object.keys(dolu).length === b.w * b.h, w + ": tahta doldu");
}
ok(PN.bulmacalar.some((b) => b.parcalar.length === 12 && b.w * b.h === 60), "12 parçalı 6×10 bulmacası");
{
  const b = { w: 5, h: 3, parcalar: ["L", "N", "V"], cozum: ["LLLLV", "LNNNV", "NNVVV"] };
  eq(S.pentoCozumHatasi(b), "", "geçerli çözüm");
  eq(S.pentoCozumHatasi({ ...b, cozum: ["LLLVV", "LNNNV", "NNVVL"] }), "şekil L", "bozuk şekil yakalanır");
  eq(S.pentoCozumHatasi({ ...b, cozum: ["LLLL", "LNNN", "NNVV"] }), "boyut", "boyut yakalanır");
  ok(!S.pentoSigar(b, S.pentoHucre("I", 0, 0), 0, 0, {}), "tahtadan taşan sığmaz");
  ok(!S.pentoSigar(b, S.pentoHucre("V", 0, 0), 0, 0, { "1,2": "L" }), "dolu hücreye sığmaz");
  eq(S.pentoHucre("L", 4, 0), S.pentoHucre("L", 0, 0), "4 dönüş = başa");
}

// ---------- simetri ----------
ok(SM.schema === 1 && SM.seviyeler.length >= 20, "en az 20 simetri seviyesi");
const eksenler = new Set(), sIds = new Set();
for (const s of SM.seviyeler) {
  const w = "simetri " + s.id, b = S.boyut(s);
  ok(/^s\d\d$/.test(s.id) && !sIds.has(s.id), w + ": id"); sIds.add(s.id);
  ok(["dikey", "yatay", "capraz", "ters-capraz"].includes(s.eksen), w + ": eksen"); eksenler.add(s.eksen);
  ok(s.resim.every((r) => r.length === b.w && /^[.a-e]+$/.test(r)), w + ": resim satırları");
  ok(!/capraz/.test(s.eksen) || b.w === b.h, w + ": çapraz eksen kare ızgarada");
  ok(S.simetrikMi(s), w + ": resim eksene göre simetrik");
  ok(S.simetriRenkleri(s).every((c) => SM.renkler[c]), w + ": renkler tanımlı");
  // boyanacak yarı boş değil, verilen yarıda da şekil var
  let ver = 0, boya = 0;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (s.resim[y][x] !== ".") S.verilen(x, y, b.w, b.h, s.eksen, s.taraf) ? ver++ : boya++;
  ok(ver > 0 && boya > 0, w + ": iki yarıda da şekil var");
  // hedefi tam boyamak farksız; boş boya farklı
  const tam = {};
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (!S.verilen(x, y, b.w, b.h, s.eksen, s.taraf) && s.resim[y][x] !== ".") tam[x + "," + y] = s.resim[y][x];
  eq(S.simetriFark(s, tam), [], w + ": doğru boyama farksız");
  eq(S.simetriFark(s, {}).length, boya, w + ": boş boyamada fark = boyanacak hücre");
  // her boyanacak hücrenin aynası verilen yarıda
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (!S.verilen(x, y, b.w, b.h, s.eksen, s.taraf)) {
    const [ax, ay] = S.ayna(x, y, b.w, b.h, s.eksen);
    assert.ok(S.verilen(ax, ay, b.w, b.h, s.eksen, s.taraf), w + ": ayna verilen yarıda");
  }
  n++;
}
eq([...eksenler].sort(), ["capraz", "dikey", "ters-capraz", "yatay"], "dört eksen türü");
eq(S.ayna(0, 1, 6, 6, "capraz"), [1, 0], "çapraz ayna");
eq(S.ayna(0, 0, 6, 6, "ters-capraz"), [5, 5], "ters çapraz ayna");

// ---------- küp açınımı ----------
const hex = S.altililar();
eq(hex.length, 35, "35 serbest altılı");
eq(hex.filter(S.kupOlur).length, 11, "11 küp açınımı");
ok(S.kupOlur([[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]]), "haç biçimli açınım küp olur");
ok(!S.kupOlur([[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]]), "2×2 bloklu şekil küp olmaz");
ok(!S.kupOlur([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]), "düz şerit küp olmaz");
for (let i = 0; i < 20; i++) {
  const q = S.kupSoru(Math.random, i % 2 === 1);
  ok(q.secenekler.length === 4 && q.secenekler.filter((c) => S.kupOlur(c) !== q.ters).length === 1 && S.kupOlur(q.secenekler[q.cevap]) !== q.ters, "küp sorusu: tek doğru şık");
}

// ---------- küp çevir ----------
{
  const K = require(join(root, "shared", "kup3b.js"));
  eq(Object.keys(S.CEVIR_HAMLE).sort(), ["asagi", "sag", "sol", "yukari"], "dört kaydırma yönü");
  // dört hamle bütün 24 duruşa ulaşır
  const uzak = {}; let kuyruk = [K.I]; uzak[K.anahtar(K.I)] = 0;
  for (let i = 0; i < kuyruk.length; i++) for (const M of Object.values(S.CEVIR_HAMLE)) {
    const Y = K.carp(M, kuyruk[i]), k = K.anahtar(Y);
    if (!(k in uzak)) { uzak[k] = uzak[K.anahtar(kuyruk[i])] + 1; kuyruk.push(Y); }
  }
  eq(Object.keys(uzak).length, 24, "dört hamleyle 24 duruşun hepsine gidilir");
  ok(Math.max(...Object.values(uzak)) <= 4, "en uzak duruş en çok 4 hamle");
  ok(K.anahtar(K.carp(S.CEVIR_HAMLE.sag, S.CEVIR_HAMLE.sol)) === K.anahtar(K.I) && K.anahtar(K.carp(S.CEVIR_HAMLE.yukari, S.CEVIR_HAMLE.asagi)) === K.anahtar(K.I), "sağ-sol ve yukarı-aşağı birbirini geri alır");
  // sağa kaydırınca sol görünen (ön) yüz sağa geçer, yukarı kaydırınca sol görünen yüz üste çıkar
  const et = { U: "yildiz", D: "daire", F: "ucgen", B: "kare", R: "ay", L: "kalp" };
  eq(S.cevirGorunum(et, K.I), { U: "yildiz", F: "ucgen", R: "ay" }, "başlangıç görünümü");
  eq(S.cevirGorunum(et, S.CEVIR_HAMLE.sag), { U: "yildiz", F: "kalp", R: "ucgen" }, "sağa: topaç, ön sağa geçer");
  eq(S.cevirGorunum(et, S.CEVIR_HAMLE.yukari), { U: "ucgen", F: "daire", R: "ay" }, "yukarı: takla, ön üste çıkar, alttaki öne gelir");
  eq(S.cevirGorunum(et, S.CEVIR_HAMLE.asagi), { U: "kare", F: "yildiz", R: "ay" }, "aşağı: üstteki öne iner, arkadaki üste çıkar");
  // kaba kuvvet: en kısa yol bütün hamle dizilerinden (4 hamleye kadar) bulunan en kısa ile aynı
  const hamleler = Object.keys(S.CEVIR_HAMLE);
  function kaba(gorev, R0) {
    let kat = [R0];
    for (let n = 0; n <= 4; n++) {
      if (kat.some((M) => S.cevirTamam(gorev, M))) return n;
      const yeni = []; for (const M of kat) for (const h of hamleler) yeni.push(K.carp(S.CEVIR_HAMLE[h], M));
      kat = yeni;
    }
    return null;
  }
  for (let t = 0; t < 40; t++) {
    const tur = S.cevirTur(Math.random);
    eq(tur.length, 5, "turda 5 görev");
    eq(new Set(Object.values(tur[0].etiket)).size, 6, "altı yüz altı farklı sembol");
    ok(tur[0].tip === "ust" && tur[0].hedef.U === "yildiz", "ilk görev: yıldızı üste getir");
    tur.forEach((g, i) => {
      const [tip, lo, hi] = S.CEVIR_PLAN[i];
      ok(g.tip === tip && g.enAz >= lo && g.enAz <= hi, "görev zorluğu plana uygun " + i);
      ok(!S.cevirTamam(g, g.R0), "görev başta çözülmüş değil");
      eq(kaba(g, g.R0), g.enAz, "en az hamle kaba kuvvetle aynı");
      const e = S.cevirEnKisa(g, g.R0); let R = g.R0;
      e.yol.forEach((h) => { R = K.carp(S.CEVIR_HAMLE[h], R); });
      ok(e.n === g.enAz && S.cevirTamam(g, R), "ipucu yolu görevi en az hamlede çözer");
      const cozumler = K.DONMELER.filter((M) => S.cevirTamam(g, M)).length;
      eq(cozumler, g.tip === "ust" ? 4 : 1, "hedef duruş sayısı (" + g.tip + ")");
      ok(typeof S.cevirMetin(g) === "string" && S.cevirMetin(g).length > 5, "görev metni");
    });
  }
  ok(S.cevirMetin({ tip: "ust", hedef: { U: "yildiz" } }) === "Yıldızı üste getir.", "görev metni: yıldızı üste getir");
  for (const ad of S.CEVIR_AD) ok(/^<svg/.test(S.cevirSembolSvg(ad, true)) && /^#[0-9A-F]{6}$/.test(S.CEVIR_SEMBOL[ad].renk), "sembol çizimi " + ad);
  eq(new Set(S.CEVIR_AD.map((a) => S.CEVIR_SEMBOL[a].renk)).size, 6, "her sembolün rengi ayrı (renk + sembol)");
}

// ---------- kayıt ----------
const Y = require(join(root, "yolculuk", "logic.js"));
eq(S.oku(null), { v: 1, tangram: {}, pentomino: {}, simetri: {}, kup: { tur: 0, dogru: 0, toplam: 0, date: "" }, cevir: { tur: 0, gorev: 0, enKisa: 0, date: "" }, sessions: [] }, "boş kayıt");
eq(S.oku({ tangram: { a: { done: true, date: "bozuk", hint: -2 }, b: { done: false } }, sessions: [{ date: "x" }, { date: "2026-12-12" }] }),
  { v: 1, tangram: { a: { done: true, date: "", hint: 0 } }, pentomino: {}, simetri: {}, kup: { tur: 0, dogru: 0, toplam: 0, date: "" }, cevir: { tur: 0, gorev: 0, enKisa: 0, date: "" }, sessions: [{ date: "2026-12-12" }] }, "bozuk kayıt temizlenir");
let c = S.cozuldu(null, "tangram", "ev", 2, "2026-12-12", { time: "10:00", secs: 95.4 });
ok(c.ilk && c.kayit.tangram.ev.hint === 2 && c.kayit.sessions[0].secs === 95 && c.kayit.sessions[0].tur === "tangram", "ilk çözüm");
c = S.cozuldu(c.kayit, "tangram", "ev", 0, "2026-12-13");
ok(!c.ilk && c.kayit.tangram.ev.hint === 0 && c.kayit.tangram.ev.date === "2026-12-12", "daha az ipucu kalır, ilk tarih korunur");
c = S.cozuldu(c.kayit, "tangram", "ev", 3, "2026-12-14");
ok(c.kayit.tangram.ev.hint === 0 && c.kayit.sessions.length === 3, "fazla ipuçlu tekrar kaydı bozmaz ama oturum sayılır");
c = S.cozuldu(c.kayit, "pentomino", "p01", 0, "2026-12-14");
c = S.cozuldu(c.kayit, "simetri", "s01", 1, "2026-12-14");
const kb = S.kupBitti(c.kayit, 5, 6, "2026-12-15");
eq(kb.kayit.kup, { tur: 1, dogru: 5, toplam: 6, date: "2026-12-15" }, "küp turu");
const cb = S.cevirBitti(kb.kayit, 5, 3, 2, "2026-12-16", { time: "09:30", secs: 200.6 });
eq(cb.kayit.cevir, { tur: 1, gorev: 5, enKisa: 3, date: "2026-12-16" }, "küp çevir turu");
eq(cb.kayit.sessions[cb.kayit.sessions.length - 1], { date: "2026-12-16", tur: "cevir", id: "tur", hint: 2, dogru: 3, toplam: 5, time: "09:30", secs: 201 }, "küp çevir oturumu");
eq(S.cevirBitti(cb.kayit, 5, 9, 0, "2026-12-16").kayit.cevir.enKisa, 8, "en kısa sayısı görev sayısını aşmaz");
ok(S.oku(cb.kayit).cevir.tur === 1 && S.oku({ cevir: { tur: -3, date: "x" } }).cevir.tur === 0, "küp çevir kaydı okunur, bozuğu temizlenir");
eq(Y.gunlukYakit(["gulce.sekil"], { "gulce.sekil": cb.kayit })["2026-12-16"], ["gulce.sekil"], "küp çevir turu yakıt verir");
eq(S.ozet({ tangram: TG, pentomino: PN, simetri: SM }, cb.kayit, "2026-12-16").cevir.tur, 1, "özet: küp çevir");
let kk = null; for (let i = 0; i < 320; i++) kk = S.cozuldu(kk, "simetri", "s01", 0, "2026-12-12").kayit;
ok(kk.sessions.length === 300, "oturum listesi 300 ile sınırlı");
ok(S.acik(TG.siluetler, {}, 2) && !S.acik(TG.siluetler, {}, 3) && S.acik(TG.siluetler, { [TG.siluetler[2].id]: {} }, 3), "açılma kuralı");
const oz = S.ozet({ tangram: TG, pentomino: PN, simetri: SM }, kb.kayit, "2026-12-14");
eq([oz.tangram.cozulen, oz.tangram.toplam, oz.pentomino.cozulen, oz.simetri.cozulen, oz.simetri.ipucsuz, oz.ipucu, oz.bugun, oz.kup.tur],
  [1, TG.siluetler.length, 1, 1, 0, 1, 3, 1], "özet");
eq(Y.gunlukYakit(["gulce.sekil"], { "gulce.sekil": kb.kayit }), { "2026-12-12": ["gulce.sekil"], "2026-12-13": ["gulce.sekil"], "2026-12-14": ["gulce.sekil"], "2026-12-15": ["gulce.sekil"] }, "çözümler yakıt verir");

// ---------- modules.json, sw.js, sayfa, veli ----------
const reg = JSON.parse(readFileSync(join(root, "modules.json"), "utf8"));
const mod = reg.subjects.flatMap((s) => s.modules).find((m) => m.id === "sekil");
ok(mod && mod.href === "sekil/" && mod.progressKey === S.KEY && mod.daily === true, "modules.json: sekil, gulce.sekil, günlük");
ok(mod.image === "img/moduller/sekil.svg" && existsSync(join(root, mod.image)), "modül görseli");
eq(reg.homeOrder.slice(0, 5), ["konusma", "dersler", "kelime", "okuma", "bilsem"], "ilk beş sıra değişmedi");
ok(reg.homeOrder.includes("sekil"), "homeOrder'da");
const sw = readFileSync(join(root, "sw.js"), "utf8");
const shell = JSON.parse(sw.match(/var SHELL = (\[[\s\S]*?\]);/)[1]);
for (const f of ["sekil/", "sekil/index.html", "sekil/app.js", "sekil/logic.js", "sekil/tangram.js", "sekil/pentomino.js", "sekil/simetri.js", "sekil/kup.js", "sekil/cevir.js", "sekil/style.css", "shared/kup3b.js",
  "sekil/content/tangram.json", "sekil/content/pentomino.json", "sekil/content/simetri.json", "img/moduller/sekil.svg"]) {
  ok(shell.includes(f), "sw.js SHELL: " + f);
  ok(f.endsWith("/") || existsSync(join(root, f)), "dosya var: " + f);
}
const html = readFileSync(join(root, "sekil", "index.html"), "utf8");
ok(!/https?:\/\/(?!www\.w3\.org)/.test(html), "sayfa dış kaynağa bağlanmıyor");
for (const s of ["../shared/gulce.js", "../shared/kup3b.js", "logic.js", "tangram.js", "pentomino.js", "simetri.js", "kup.js", "cevir.js", "app.js"]) ok(html.includes('src="' + s + '"'), "sayfa yükler: " + s);
ok(html.indexOf("../shared/kup3b.js") < html.indexOf('src="logic.js"'), "küp modeli mantıktan önce yüklenir");
for (const f of ["app.js", "tangram.js", "pentomino.js", "simetri.js", "kup.js", "cevir.js"]) {
  const t = readFileSync(join(root, "sekil", f), "utf8");
  ok(!/localStorage\./.test(t), f + " localStorage'a doğrudan yazmaz (Gulce.store)");
}
const veliApp = readFileSync(join(root, "veli", "app.js"), "utf8"), veliHtml = readFileSync(join(root, "veli", "index.html"), "utf8");
ok(veliApp.includes('"gulce.sekil"') && veliHtml.includes("../sekil/logic.js") && veliHtml.includes('id="sekil"'), "veli kartı");
ok(veliHtml.indexOf("../shared/kup3b.js") >= 0 && veliHtml.indexOf("../shared/kup3b.js") < veliHtml.indexOf("../sekil/logic.js"), "veli ekranı küp modelini sekil/logic.js'ten önce yükler");
ok(veliApp.includes("Küp çevir"), "veli kartında küp çevir");
const bilsemHtml = readFileSync(join(root, "bilsem", "index.html"), "utf8");
ok(bilsemHtml.indexOf("../shared/kup3b.js") >= 0 && bilsemHtml.indexOf("../shared/kup3b.js") < bilsemHtml.indexOf('src="logic.js"'), "BİLSEM sayfası küp modelini yükler");

console.log("test-sekil: " + n + " kontrol geçti (" + TG.siluetler.length + " tangram, " + PN.bulmacalar.length + " pentomino, " + SM.seviyeler.length + " simetri)");
