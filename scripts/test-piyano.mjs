// Piyano Stüdyosu testleri: node scripts/test-piyano.mjs
// Nota/frekans tablosu, porte konumları, perde algılama (YIN: sentetik sinüs ve piyano benzeri sinyaller, gürültü, sessizlik),
// nota izleyici (ezgi, yinelenen notalar, farklı tempo ve örnekleme hızı), kademeler ve Leitner, kulak eğitimi, ritim,
// metronom, şarkı verisi, kayıt ve özet, Uzay Yolculuğu kuralı, modules.json, sw.js, sayfa ve veli bağlantıları.
import { createRequire } from "node:module";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const L = require(join(root, "piyano", "logic.js"));
const Y = require(join(root, "yolculuk", "logic.js"));
const veri = JSON.parse(readFileSync(join(root, "piyano", "content", "sarkilar.json"), "utf8"));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// Tekrarlanabilir rastgele sayı (testler her çalışmada aynı sonucu versin)
function rng(tohum) { let s = tohum >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- nota tablosu ----------
eq([L.midi("C4"), L.midi("A4"), L.midi("C#4"), L.midi("Bb3"), L.midi("C-1"), L.midi("C8")], [60, 69, 61, 58, 0, 108], "nota → MIDI");
eq([L.midi("H4"), L.midi("C"), L.midi(""), L.midi("c4")], [null, null, null, null], "geçersiz nota adı");
ok(Math.abs(L.frekans(69) - 440) < 1e-9 && Math.abs(L.frekans(60) - 261.6256) < 1e-3 && Math.abs(L.frekans(81) - 880) < 1e-9, "frekans: La4 440, Do4 261.63, La5 880");
for (let m = 21; m <= 108; m++) ok(L.enYakin(L.frekans(m)).midi === m && L.enYakin(L.frekans(m)).cent === 0, "frekans ↔ MIDI " + m);
eq(L.enYakin(440 * Math.pow(2, 30 / 1200)), { midi: 69, cent: 30 }, "30 cent tiz La hâlâ La");
eq(["C4", "D4", "E4", "F4", "G4", "A4", "B4"].map((x) => L.adi(L.midi(x))), ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"], "Türkçe adlar");
eq([L.bilgi(61).ad, L.bilgi(61).harf, L.bilgi(70).ad, L.bilgi(60).oktav, L.bilgi(59).oktav], ["Do♯", "C♯", "La♯", 4, 3], "diyez ve oktav");
eq([L.siyahMi(61), L.siyahMi(64), L.siyahMi(66)], [true, false, true], "siyah tuş");
eq(L.kod(66), "F#4", "kod");

// ---------- porte ----------
eq([L.porteKonum(64, "s"), L.porteKonum(77, "s"), L.porteKonum(60, "s"), L.porteKonum(67, "s"), L.porteKonum(84, "s")], [0, 8, -2, 2, 12], "sol anahtarı: Mi4 alt çizgi, Fa5 üst çizgi, Do4 ek çizgi, Sol4 2. çizgi, Do6 iki ek çizgi");
eq([L.porteKonum(43, "f"), L.porteKonum(57, "f"), L.porteKonum(53, "f"), L.porteKonum(60, "f"), L.porteKonum(40, "f")], [0, 8, 6, 10, -2], "fa anahtarı: Sol2 alt çizgi, La3 üst çizgi, Fa3 üstten 2. çizgi, Do4 ilk ek çizgi, Mi2 ek çizgi");
eq([L.ekCizgiler(-2), L.ekCizgiler(-3), L.ekCizgiler(0), L.ekCizgiler(12), L.ekCizgiler(9)], [[-2], [-2], [], [10, 12], []], "ek çizgiler");

// ---------- perde algılama ----------
const SR = 44100;
function sinus(f, sure, sr = SR, genlik = 0.3) { const o = new Float32Array(Math.round(sure * sr)); for (let i = 0; i < o.length; i++) o[i] = genlik * Math.sin(2 * Math.PI * f * i / sr); return o; }
/* Piyano benzeri: hafif uyumsuz üst sesler (inharmonisite), üst sesler daha hızlı söner, kısa vuruş. zayifTemel: bas notalarda olduğu gibi temel ses 2. üst sesten zayıf */
function piyano(m, sure, { sr = SR, zayifTemel = false, genlik = 0.3, B = 0.0004 } = {}) {
  const f = L.frekans(m), N = Math.round(sure * sr), o = new Float32Array(N);
  const g = zayifTemel ? [0.35, 1, 0.75, 0.5, 0.35, 0.2, 0.12] : [1, 0.6, 0.4, 0.25, 0.15, 0.1, 0.06];
  for (let k = 1; k <= g.length; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > sr / 2.2) break;
    const son = 1.5 + 0.8 * k, w = 2 * Math.PI * fk / sr, faz = k * 0.7;
    for (let i = 0; i < N; i++) o[i] += g[k - 1] * Math.exp(-son * i / sr) * Math.sin(w * i + faz);
  }
  for (let i = 0; i < N; i++) o[i] *= genlik * Math.min(1, i / (0.004 * sr));
  return o;
}
function gurultuEkle(s, snrDb, r) {
  const guc = L.rms(s), sigma = guc / Math.pow(10, snrDb / 20), o = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) { const u1 = Math.max(1e-12, r()), u2 = r(); o[i] = s[i] + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); }
  return o;
}
const parca = (s, bas = 2048) => s.subarray(bas, bas + 2048);
const sonuc = {};
function say(ad, dogru) { sonuc[ad] = sonuc[ad] || [0, 0]; sonuc[ad][1]++; if (dogru) sonuc[ad][0]++; }

// Sinüs: Mi2–Do7 her yarım ses, iki örnekleme hızı
for (const sr of [44100, 48000]) for (let m = 40; m <= 96; m++) {
  const r = L.analiz(parca(sinus(L.frekans(m), 0.2, sr)), sr);
  say("sinüs", r.midi === m);
  ok(r.midi === m && Math.abs(r.cent) <= 5, "sinüs " + L.kod(m) + " @" + sr + ": " + r.midi + " (" + r.cent + " cent)");
}
// Piyano benzeri: normal ve zayıf temel sesli
for (let m = 40; m <= 96; m++) for (const zt of [false, true]) {
  const r = L.analiz(parca(piyano(m, 0.25, { zayifTemel: zt })), SR);
  say("piyano benzeri", r.midi === m);
  ok(r.midi === m, "piyano benzeri " + L.kod(m) + (zt ? " (zayıf temel)" : "") + ": " + r.midi);
}
// Gürültü: 20 dB ve 10 dB SNR, Do3–Do6 her yarım ses
for (const snr of [20, 10]) {
  const r0 = rng(snr);
  for (let m = 48; m <= 84; m++) {
    const r = L.analiz(parca(gurultuEkle(piyano(m, 0.25), snr, r0)), SR);
    say("gürültü " + snr + " dB", r.midi === m);
    if (snr === 20) ok(r.midi === m, "20 dB gürültüde " + L.kod(m) + ": " + r.midi);
    else ok(r.midi === m || r.midi === null, "10 dB gürültüde " + L.kod(m) + " yanlış nota vermez: " + r.midi);
  }
}
ok(sonuc["gürültü 10 dB"][0] / sonuc["gürültü 10 dB"][1] >= 0.9, "10 dB gürültüde en az %90 doğru");
// Sessizlik ve yalnız gürültü nota vermez
ok(L.analiz(new Float32Array(2048), SR).midi === null, "sessizlik: nota yok");
{
  const r0 = rng(7); let yanlis = 0;
  for (let i = 0; i < 40; i++) { const g = new Float32Array(2048); for (let j = 0; j < g.length; j++) g[j] = (r0() * 2 - 1) * 0.1; if (L.analiz(g, SR).midi !== null) yanlis++; }
  ok(yanlis <= 2, "beyaz gürültü (40 parça) nota sanılmaz: " + yanlis);
}
ok(L.analiz(parca(piyano(60, 0.25, { genlik: 0.004 })), SR).midi === null, "çok kısık ses (eşik altı): nota yok");
// Parabolik ara değer: perde 1 cent içinde
{ const y = L.yin(parca(sinus(523.25, 0.2)), SR); ok(Math.abs(1200 * Math.log2(y.freq / 523.25)) < 2 && y.clarity > 0.95, "YIN 523.25 Hz ± 2 cent, netlik > 0.95"); }

// ---------- nota izleyici (ezgi) ----------
/* Ezgi: notalar art arda. susturucu: tuş bırakılınca (notanın son 40 ms'si) piyanonun susturucusu sesi keser; gerçek piyanoda
   aynı tuşa yeniden basmak için önce bırakmak gerekir. susturucu: false ise ses kesilmeden yeni vuruş gelir (daha zor durum). */
function ezgi(notalar, { sr = SR, snr = null, tohum = 1, kisik = false, susturucu = true } = {}) {
  const parcalar = notalar.map(([m, sure], i) => {
    const p = piyano(m, sure, { sr, genlik: kisik ? 0.05 + 0.25 * ((i * 37) % 10) / 10 : 0.3 });
    if (susturucu) { const k = Math.round(0.04 * sr); for (let j = 0; j < k; j++) p[p.length - k + j] *= Math.exp(-6 * j / k); }
    return p;
  });
  const s = new Float32Array(parcalar.reduce((a, p) => a + p.length, 0) + Math.round(0.3 * sr));
  let o = 0; for (const p of parcalar) { s.set(p, o); o += p.length; }
  return snr === null ? s : gurultuEkle(s, snr, rng(tohum));
}
const TWINKLE = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60];
for (const [ad, sure, sr, snr, sus] of [["yavaş (0,6 sn)", 0.6, 44100, null], ["orta (0,4 sn)", 0.4, 44100, null], ["hızlı (0,25 sn)", 0.25, 44100, null],
  ["48 kHz", 0.4, 48000, null], ["20 dB gürültü", 0.4, 44100, 20], ["15 dB gürültü", 0.45, 44100, 15],
  ["susturucusuz (ses kesilmeden yeniden vuruş)", 0.4, 44100, null, false]]) {
  const bulunan = L.sinyaldenNotalar(ezgi(TWINKLE.map((m) => [m, sure]), { sr, snr, susturucu: sus !== false }), sr).map((e) => e.midi);
  say("ezgi", bulunan.join() === TWINKLE.join());
  eq(bulunan, TWINKLE, "Twinkle ezgisi, " + ad + ": yinelenen notalar dahil sıra doğru");
}
{
  const ode = veri.sarkilar.find((s) => s.id === "neseye-ovgu"), olay = L.sarkiOlaylari(ode, "sag");
  const bulunan = L.sinyaldenNotalar(ezgi(olay.map((o) => [o.midi, o.sure * 0.55]), { snr: 25 }), SR).map((e) => e.midi);
  say("ezgi", bulunan.join() === olay.map((o) => o.midi).join());
  eq(bulunan, olay.map((o) => o.midi), "Neşeye Övgü (sağ el, 108 BPM, 25 dB gürültü)");
  const sol = L.sarkiOlaylari(veri.sarkilar.find((s) => s.id === "yildiz"), "sol");
  const b2 = L.sinyaldenNotalar(ezgi(sol.map((o) => [o.midi, Math.min(1, o.sure * 0.5)])), SR).map((e) => e.midi);
  eq(b2, sol.map((o) => o.midi), "Twinkle sol el (bas notalar Sol2–Fa3)");
  const kisik = L.sinyaldenNotalar(ezgi(TWINKLE.map((m) => [m, 0.45]), { kisik: true }), SR).map((e) => e.midi);
  eq(kisik, TWINKLE, "farklı güçte basılan notalar (piano/forte)");
}
{
  // Aynı nota uzun tutulunca bir kez sayılır; sustan sonra yeniden basılınca yine sayılır
  const tek = L.sinyaldenNotalar(piyano(67, 2.0), SR).map((e) => e.midi);
  eq(tek, [67], "2 sn tutulan nota bir kez");
  const vuru = piyano(64, 2.0); for (let i = 0; i < vuru.length; i++) vuru[i] *= 1 - 0.3 * (0.5 - 0.5 * Math.cos(2 * Math.PI * 3 * i / SR));
  eq(L.sinyaldenNotalar(vuru, SR).map((e) => e.midi), [64], "tel vuruşu (3 Hz, %30 genlik dalgası) yeni basış sanılmaz");
  const ara = new Float32Array(Math.round(0.25 * SR)), a = piyano(67, 0.5), s = new Float32Array(a.length * 2 + ara.length);
  s.set(a, 0); s.set(ara, a.length); s.set(a, a.length + ara.length);
  eq(L.sinyaldenNotalar(s, SR).map((e) => e.midi), [67, 67], "sus sonrası aynı nota iki kez");
  const iz = L.NotaIzleyici();
  eq([iz.besle({ rms: 0.1, midi: 60 }), iz.besle({ rms: 0.1, midi: 62 }), iz.besle({ rms: 0.1, midi: 60 }), iz.besle({ rms: 0.1, midi: 60 }), iz.besle({ rms: 0.1, midi: 60 })],
    [null, null, null, null, 60], "tek parçalık sapma elenir, 3 kararlı parçada nota");
}
eq([L.ayniNota(72, 60, true), L.ayniNota(72, 60, false), L.ayniNota(61, 60, true), L.ayniNota(null, 60, true)], [true, false, false, false], "oktavdan bağımsız eşleşme");

// ---------- nota okuma ----------
eq(L.KADEMELER.map((k) => k.no), [1, 2, 3, 4, 5, 6, 7, 8], "8 kademe");
eq(L.havuz(1).map((x) => x.id), ["s:C4", "s:D4", "s:E4", "s:F4", "s:G4"], "1. kademe Do–Sol");
eq(L.havuz(2).length, 8, "2. kademe bir oktav");
eq(L.havuz(5).map((x) => x.id), ["f:C3", "f:D3", "f:E3", "f:F3", "f:G3"], "fa anahtarı Do–Sol");
ok(L.havuz(4).some((x) => L.porteKonum(x.midi, "s") < -1) && L.havuz(4).some((x) => L.porteKonum(x.midi, "s") > 9), "4. kademede alt ve üst ek çizgiler");
ok(L.havuz(7).some((x) => L.porteKonum(x.midi, "f") < -1) && L.havuz(7).some((x) => L.porteKonum(x.midi, "f") > 9), "7. kademede fa anahtarı ek çizgileri");
eq(L.havuz(8).length, L.havuz(3).length + L.havuz(7).length, "8. kademe karışık");
for (const k of L.KADEMELER) {
  const h = L.havuz(k.no), ar = L.klavyeAraligi(h.map((x) => x.midi));
  ok(h.every((x) => !L.siyahMi(x.midi)), k.no + ". kademe yalnız beyaz tuş");
  ok(h.every((x) => x.midi >= ar.bas && x.midi <= ar.son) && ar.son - ar.bas >= 23 && ar.bas % 12 === 0, k.no + ". kademe klavyeye sığar, en az iki oktav, Do'dan başlar");
  ok(ar.son - ar.bas <= 48, k.no + ". kademe klavyesi en çok 4 oktav");
}
{
  const k = L.kayitOku(null), h = L.havuz(1);
  L.notaCevap(k, "s:C4", true, 1500, "2026-12-14"); L.notaCevap(k, "s:C4", true, 1000, "2026-12-14");
  eq([k.notaOkuma["s:C4"].box, k.notaOkuma["s:C4"].right], [2, 2], "doğru: kutu +1");
  L.notaCevap(k, "s:C4", false, 0, "2026-12-14");
  eq([k.notaOkuma["s:C4"].box, k.notaOkuma["s:C4"].wrong], [1, 1], "yanlış: kutu 1'e iner (Leitner)");
  for (let i = 0; i < 9; i++) L.notaCevap(k, "s:C4", true, 900, "2026-12-14");
  eq(k.notaOkuma["s:C4"].box, 5, "kutu en çok 5");
  ok(k.notaOkuma["s:C4"].ms > 0 && k.notaOkuma["s:C4"].ms < 1500, "ortalama cevap süresi tutulur");
  // seçim: öğrenilmiş nota daha seyrek
  const say2 = {}; const r = rng(3); let onceki = null;
  for (let i = 0; i < 3000; i++) { const s = L.notaSec(k, h, onceki, r); say2[s.id] = (say2[s.id] || 0) + 1; ok(s.id !== onceki || h.length === 1, "aynı nota üst üste gelmez"); onceki = s.id; }
  ok(say2["s:C4"] < say2["s:D4"] * 0.6, "öğrenilen Do4 öbürlerinden seyrek gelir: " + say2["s:C4"] + " / " + say2["s:D4"]);
  eq(L.kademeIlerleme(k, 1), { ogrenilen: 1, toplam: 5 }, "kademe ilerlemesi");
  eq(L.onerilenKademe(k), 1, "önerilen kademe 1");
  h.forEach((x) => { for (let i = 0; i < 3; i++) L.notaCevap(k, x.id, true, 900, "2026-12-14"); });
  eq(L.onerilenKademe(k), 2, "1. kademe bitince 2. önerilir");
  eq(L.notaIdAdi("f:G2"), "Sol2", "nota kimliği adı");
}

// ---------- kulak eğitimi ----------
{
  const r = rng(11);
  for (let s = 1; s <= 7; s++) for (let i = 0; i < 30; i++) {
    const q = L.yukseklikSorusu(s, r);
    ok(Math.abs(q.ilk - q.ikinci) === L.YUKSEKLIK_ARALIKLARI[s - 1] && (q.cevap === 1) === (q.ilk > q.ikinci) && Math.min(q.ilk, q.ikinci) >= 55 && Math.max(q.ilk, q.ikinci) <= 79, "yükseklik sorusu seviye " + s);
  }
  for (let s = 1; s <= 4; s++) for (let i = 0; i < 30; i++) {
    const q = L.aralikSorusu(s, r), a = L.ARALIKLAR.find((x) => x.id === q.cevap);
    ok(q.secenekler.includes(q.cevap) && q.ust - q.kok === a.yarim && q.secenekler.length === L.ARALIK_KADEMELERI[s - 1].length, "aralık sorusu seviye " + s);
  }
  eq(L.seviyeAyarla(2, 3, true, 7), { seviye: 3, seri: 0 }, "4 doğru: seviye atlar");
  eq(L.seviyeAyarla(2, 1, true, 7), { seviye: 2, seri: 2 }, "seri sürer");
  eq(L.seviyeAyarla(2, 3, false, 7), { seviye: 1, seri: 0 }, "yanlış: bir seviye iner");
  eq(L.seviyeAyarla(7, 3, true, 7), { seviye: 7, seri: 4 }, "en üstte kalır");
  for (let u = 3; u <= 8; u++) {
    const mel = L.melodiUret(u, r);
    ok(mel.length === u && mel.every((m) => !L.siyahMi(m) && m >= 60 && m <= (u <= 5 ? 67 : 72)), "melodi " + u + " nota, aralıkta");
    ok(mel.every((m, i) => i === 0 || Math.abs(L.diyatonik(m) - L.diyatonik(mel[i - 1])) <= 4), "melodi adımları en çok beşli");
  }
}

// ---------- ritim ----------
for (const k of L.RITIM_KADEMELERI) for (const p of k.kaliplar) ok(L.kalipGecerli(p), "ritim kalıbı 4 vuruş: " + p.join(","));
eq([L.kalipGecerli([1, 1, 1]), L.kalipGecerli([3, 1]), L.kalipGecerli([-4]), L.kalipGecerli([])], [false, false, false, false], "geçersiz kalıplar");
eq(L.kalipZamanlari([1, 0.5, 0.5, -1, 1]), [0, 1, 1.5, 3], "vuruş zamanları (sus atlanır)");
{
  const k = [1, 0.5, 0.5, 2], bpm = 80, v = 60 / bpm;
  let r = L.ritimDegerlendir(k, [0, v, 1.5 * v, 2 * v].map((t) => t + 0.05), bpm);
  ok(r.dogru && r.isabet === 4 && r.fazla === 0 && r.sapmalar.every((x) => x === 50), "50 ms geç ama yerinde: doğru");
  r = L.ritimDegerlendir(k, [0, v, 2 * v], bpm);
  ok(!r.dogru && r.isabet === 3 && r.sapmalar[2] === null, "eksik sekizlik: yanlış");
  r = L.ritimDegerlendir(k, [0, v, 1.5 * v, 2 * v, 3 * v], bpm);
  ok(!r.dogru && r.fazla === 1, "fazla dokunuş: yanlış");
  r = L.ritimDegerlendir([1, 1, 1, 1], [0, v, 2 * v + 0.3, 3 * v], bpm);
  ok(!r.dogru && r.isabet === 3, "300 ms kayma tolerans dışı");
  r = L.ritimDegerlendir([2, 2], [0, v, 2 * v, 3 * v], bpm);
  ok(!r.dogru, "ikilik yerine dörtlük çalmak yanlış");
}
// metronom
eq([L.bpmSinirla(10), L.bpmSinirla(300), L.bpmSinirla("96.4"), L.bpmSinirla(null)], [40, 208, 96, 80], "BPM sınırları");
eq(L.tempoDokun([0, 500, 1000, 1500]), 120, "dokunarak tempo: 500 ms → 120");
eq(L.tempoDokun([0, 750, 1490, 2260, 3000]), 81, "dokunarak tempo ortanca (≈ 740 ms)");
eq(L.tempoDokun([0, 500]), null, "tek aralık yetmez");
eq(L.tempoDokun([0, 500, 1000, 5000, 5600, 6200]), 100, "uzun ara yeni seri başlatır");
eq([L.tempoAdi(50), L.tempoAdi(90), L.tempoAdi(112), L.tempoAdi(140)], ["Largo", "Andante", "Moderato", "Allegro"], "tempo terimleri");

// ---------- şarkılar ----------
ok(veri.schema === 1 && veri.sarkilar.length >= 10, "en az 10 şarkı: " + veri.sarkilar.length);
const sids = new Set();
for (const s of veri.sarkilar) {
  eq(L.sarkiHatalari(s), [], "şarkı verisi geçerli: " + s.id);
  ok(!sids.has(s.id), "şarkı id tekrar etmez: " + s.id); sids.add(s.id);
  ok(/kamu malı/i.test(s.kaynak), s.id + ": kaynakta kamu malı gerekçesi");
  const olc = s.olcu[0], top = L.sarkiSuresi(s);
  ok(top >= 12 && top <= 96, s.id + ": uzunluk makul (" + top + " vuruş)");
  const sag = L.sarkiOlaylari(s, "sag");
  ok(sag.every((o) => o.midi >= 55 && o.midi <= 84), s.id + ": sağ el Sol3–Do6 arası");
  ok(sag.every((o, i) => i === 0 || Math.abs(o.midi - sag[i - 1].midi) <= 12), s.id + ": sağ elde oktavdan büyük sıçrama yok");
  if (s.sol) {
    const sol = L.sarkiOlaylari(s, "sol");
    ok(sol.every((o) => o.midi >= 40 && o.midi <= 64), s.id + ": sol el Mi2–Mi4 arası");
    const iki = L.gruplar(L.sarkiOlaylari(s, "iki"));
    ok(iki.every((g) => g.notalar.length <= 2), s.id + ": iki elde en çok iki nota aynı anda");
    ok(olc === 4 ? top % 4 === 0 : true, s.id + ": 4/4 şarkı tam ölçüyle biter");
  }
  const ar = L.klavyeAraligi(L.sarkiOlaylari(s, s.sol ? "iki" : "sag").map((o) => o.midi));
  ok(ar.son - ar.bas <= 47, s.id + ": klavye en çok 4 oktav");
}
for (const id of ["yildiz", "neseye-ovgu", "mary-kuzu", "tembel-cocuk", "jingle", "au-clair"]) ok(sids.has(id), "istenen şarkı var: " + id);
eq(L.sarkiOlaylari(veri.sarkilar.find((s) => s.id === "yildiz"), "sag").slice(0, 7).map((o) => L.adi(o.midi)), ["Do", "Do", "Sol", "Sol", "La", "La", "Sol"], "Twinkle: Do Do Sol Sol La La Sol");
eq(L.sarkiOlaylari(veri.sarkilar.find((s) => s.id === "neseye-ovgu"), "sag").slice(0, 8).map((o) => L.adi(o.midi)), ["Mi", "Mi", "Fa", "Sol", "Sol", "Fa", "Mi", "Re"], "Neşeye Övgü başı");
ok(L.doKonumunda(veri.sarkilar.find((s) => s.id === "mary-kuzu"), "sag") && !L.doKonumunda(veri.sarkilar.find((s) => s.id === "yildiz"), "sag"), "Do konumu (parmak numarası) yalnız beş notalık şarkılarda");
eq([L.parmak(60, "sag"), L.parmak(67, "sag"), L.parmak(69, "sag"), L.parmak(48, "sol"), L.parmak(55, "sol")], [1, 5, null, 5, 1], "parmak numaraları");
eq([L.puan(9, 12), L.puan(0, 0)], [75, 0], "puan");
{
  const g = L.gruplar([{ midi: 60, bas: 0 }, { midi: 48, bas: 0 }, { midi: 62, bas: 1 }]);
  eq(g.map((x) => [x.bas, x.notalar.length]), [[0, 2], [1, 1]], "aynı anda başlayanlar tek grup");
}

// ---------- kayıt ----------
{
  const k = L.kayitOku({ notaOkuma: { "s:C4": { box: 9, right: 3, wrong: "x" }, "kotu": {}, "s:C#4": { box: 1 } }, sarkilar: { yildiz: { best: 140, date: "2026-12-10" }, "Kötü İd": {} },
    sessions: [{ date: "2026-12-10", dk: 3 }, { date: "bozuk" }, null], kulak: { yukseklik: 99, simon: 12 }, ayar: { isim: false, bpm: 999, olcu: 5 } });
  eq(k.notaOkuma, { "s:C4": { box: 5, right: 3, wrong: 0 }, "s:C#4": { box: 1, right: 0, wrong: 0 } }, "kayıt: nota kutuları temizlenir");
  eq(Object.keys(k.sarkilar), ["yildiz"], "kayıt: geçersiz şarkı kimliği atılır");
  eq(k.sarkilar.yildiz.best, 100, "kayıt: puan en çok 100");
  eq(k.sessions.length, 1, "kayıt: bozuk oturumlar atılır");
  eq([k.kulak.yukseklik, k.kulak.simon, k.ayar.isim, k.ayar.bpm, k.ayar.olcu], [7, 8, false, 208, 4], "kayıt: sınırlar ve ayarlar");
  eq(L.kayitOku("bozuk").ayar, { isim: true, harf: false, mic: false, bpm: 80, olcu: 4 }, "kayıt: varsayılan ayarlar");
}
{
  const k = L.kayitOku(null);
  ok(!L.oturumEkle(k, { date: "2026-12-14", secs: 8, tur: "serbest" }), "12 sn'den kısa oturum yazılmaz");
  ok(L.oturumEkle(k, { date: "2026-12-14", secs: 8, tur: "nota", tamam: true, soru: 12, dogru: 10 }), "kısa ama biten tur yazılır");
  ok(L.oturumEkle(k, { date: "2026-12-14", time: "17:05", secs: 300, tur: "sarki", sarki: "yildiz", mic: true }), "5 dk şarkı oturumu");
  ok(L.oturumEkle(k, { date: "2026-12-15", secs: 9999, tur: "metronom" }), "uzun metronom oturumu");
  eq(k.sessions[1], { date: "2026-12-14", time: "17:05", dk: 5, secs: 300, tur: "sarki", sarki: "yildiz", mic: true }, "oturum alanları");
  eq(k.sessions[2].secs, 3600, "oturum en çok 60 dk");
  eq(k.sessions.map(L.yakitSayilir), [true, true, true], "yakıt: biten tur ya da en az 2 dk");
  ok(!L.yakitSayilir({ date: "2026-12-14", dk: 1.5 }), "1,5 dk ve bitmemiş: yakıt yok");
  for (let i = 0; i < 400; i++) L.oturumEkle(k, { date: "2026-12-16", secs: 60, tur: "serbest" });
  eq(k.sessions.length, 300, "oturum sınırı 300");
  // Uzay Yolculuğu aynı kuralı uygular
  ok(Y.sayilir("gulce.piyano", { date: "2026-12-14", dk: 2 }) && Y.sayilir("gulce.piyano", { date: "2026-12-14", dk: 0.5, tamam: true }) && !Y.sayilir("gulce.piyano", { date: "2026-12-14", dk: 1 }), "yolculuk/logic.js piyano kuralı");
  eq(Y.gunlukYakit(["gulce.piyano"], { "gulce.piyano": { sessions: [{ date: "2026-12-14", dk: 1 }, { date: "2026-12-15", dk: 3 }, { date: "2026-12-16", dk: 0.5, tamam: true }] } }),
    { "2026-12-15": ["gulce.piyano"], "2026-12-16": ["gulce.piyano"] }, "piyano oturumları günlük yakıt verir");
}
{
  const k = L.kayitOku(null);
  ok(L.sarkiSonuc(k, "yildiz", 70, "2026-12-14"), "ilk sonuç rekor");
  ok(!L.sarkiSonuc(k, "yildiz", 60, "2026-12-15"), "düşük sonuç rekor değil");
  eq(k.sarkilar.yildiz, { sayi: 2, best: 70, date: "2026-12-15" }, "şarkı kaydı");
  // haftalık özet: 14 Aralık 2026 pazartesi
  L.oturumEkle(k, { date: "2026-12-13", secs: 600, tur: "sarki" });     // geçen hafta (pazar)
  L.oturumEkle(k, { date: "2026-12-14", secs: 600, tur: "sarki" });
  L.oturumEkle(k, { date: "2026-12-16", secs: 300, tur: "nota" });
  L.oturumEkle(k, { date: "2026-12-20", secs: 120, tur: "metronom" });   // pazar, bu hafta
  ["s:C4", "s:D4", "f:G3"].forEach((id) => { for (let i = 0; i < 3; i++) L.notaCevap(k, id, true, 900, "2026-12-16"); });
  L.notaCevap(k, "s:E4", true, 900, "2026-12-16");
  const o = L.ozet(k, "2026-12-17", veri.sarkilar);
  eq([o.haftaDk, o.haftaGun], [17, 3], "bu hafta 17 dk, 3 gün (pazartesi başlar)");
  eq(o.ogrenilen, { sol: ["s:C4", "s:D4"], fa: ["f:G3"] }, "öğrenilen notalar (kutu >= 3)");
  eq(o.sarkilar.map((x) => [x.ad, x.best]), [["Parla Parla Küçük Yıldız", 70]], "çalışılan şarkılar adla");
  eq(o.turlar[0], { tur: "sarki", ad: "Şarkı", dk: 10 }, "en çok çalışılan bölüm");
  eq(L.haftaBasi("2026-12-13"), "2026-12-07", "pazarın haftası önceki pazartesi");
}

// ---------- dosyalar, modules.json, sw.js, veli ----------
const reg = JSON.parse(readFileSync(join(root, "modules.json"), "utf8"));
const sub = reg.subjects.find((s) => s.modules.some((m) => m.id === "piyano")), mod = sub && sub.modules.find((m) => m.id === "piyano");
ok(mod && mod.href === "piyano/" && mod.progressKey === L.ANAHTAR && mod.daily === true && mod.image === "img/moduller/piyano.svg", "modules.json: piyano, gulce.piyano, günlük, görsel");
ok(sub.title === "Müzik", "modules.json: Müzik konusu");
eq(reg.homeOrder.slice(0, 5), ["konusma", "dersler", "kelime", "okuma", "bilsem"], "ana sayfanın ilk beşi değişmedi");
ok(reg.homeOrder.includes("piyano"), "homeOrder'da piyano");
const sw = readFileSync(join(root, "sw.js"), "utf8");
const shell = JSON.parse(sw.match(/var SHELL = (\[[\s\S]*?\]);/)[1]);
const sayfa = readFileSync(join(root, "piyano", "index.html"), "utf8");
const yerel = [...sayfa.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith("../") && u !== "");
for (const f of ["piyano/", "piyano/index.html", "piyano/app.js", "piyano/logic.js", "piyano/ses.js", "piyano/klavye.js", "piyano/porte.js", "piyano/mikrofon.js", "piyano/style.css", "piyano/content/sarkilar.json", "img/moduller/piyano.svg"])
  ok(shell.includes(f), "sw.js SHELL: " + f);
for (const u of yerel) { ok(existsSync(join(root, "piyano", u)), "sayfadaki dosya var: " + u); ok(shell.includes("piyano/" + u), "sayfadaki dosya SHELL'de: " + u); }
for (const u of shell) ok(existsSync(join(root, u === "./" ? "index.html" : u.endsWith("/") ? u + "index.html" : u)), "SHELL dosyası var: " + u);
const bas = sw.slice(0, sw.indexOf("*/"));
ok(!bas.slice(2).includes("*/") && sw.indexOf("*/") < sw.indexOf("var VERSION"), "sw.js başlık yorumu tek parça");
ok(!/mp3/i.test(sw), "sw.js'te mp3 geçmez");
ok(!shell.some((u) => /\.ogg$/.test(u)), "ses örnekleri SHELL'de değil (çalışma anında önbelleğe)");
ok(/piyano\\\/ses\\\/\[A-Gs0-9\]\+\\\.ogg/.test(sw), "sw.js piyano örneklerini önbelleğe alır");
ok(Number(sw.match(/gulce-v(\d+)/)[1]) >= 45, "sw.js sürümü artırıldı");
// ses örnekleri ve lisans
const ORNEKLER = ["C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4", "C5", "Ds5", "Fs5", "A5", "C6", "Ds6", "Fs6", "A6", "C7"];
const sesJs = readFileSync(join(root, "piyano", "ses.js"), "utf8");
eq(JSON.parse(sesJs.match(/var ORNEKLER = (\[[^\]]*\]);/)[1]), ORNEKLER, "ses.js örnek listesi");
let toplam = 0;
for (const o of ORNEKLER) {
  const p = join(root, "piyano", "ses", o + ".ogg");
  ok(existsSync(p), "örnek dosyası: " + o);
  const b = readFileSync(p); toplam += b.length;
  ok(b.slice(0, 4).toString() === "OggS" && b.length < 60000, o + ".ogg: Ogg ve küçük (" + b.length + " B)");
}
ok(toplam < 900000, "örneklerin toplamı 900 KB altında: " + toplam);
eq(readdirSync(join(root, "piyano", "ses")).filter((f) => !ORNEKLER.includes(f.replace(".ogg", ""))), ["LISANS.txt"], "ses klasöründe yalnız örnekler ve lisans");
const lisans = readFileSync(join(root, "piyano", "ses", "LISANS.txt"), "utf8");
ok(/Alexander Holm/.test(lisans) && /CC BY 3\.0/.test(lisans) && /creativecommons\.org\/licenses\/by\/3\.0/.test(lisans), "lisans dosyası: yazar ve CC BY 3.0");
ok(/Salamander/.test(sayfa) && /Alexander Holm/.test(sayfa) && /CC BY 3\.0/.test(sayfa), "sayfada atıf");
// mikrofon: ağ yok, kayıt yok
const mic = readFileSync(join(root, "piyano", "mikrofon.js"), "utf8");
ok(!/fetch\(|XMLHttpRequest|WebSocket|MediaRecorder|localStorage|sendBeacon/.test(mic), "mikrofon.js: ağ isteği ve kayıt yok");
ok(!/connect\(ctx\.destination\)/.test(mic), "mikrofon sesi hoparlöre verilmez");
for (const f of ["app.js", "logic.js", "ses.js", "klavye.js", "porte.js"]) ok(!/MediaRecorder|sendBeacon|WebSocket/.test(readFileSync(join(root, "piyano", f), "utf8")), f + ": ses kaydı/gönderimi yok");
// veli
const veliApp = readFileSync(join(root, "veli", "app.js"), "utf8"), veliHtml = readFileSync(join(root, "veli", "index.html"), "utf8");
ok(veliApp.includes('"gulce.piyano"') && veliApp.includes("renderPiyano") && veliHtml.includes("../piyano/logic.js") && veliHtml.includes('id="piyano"'), "veli kartı");
const H = require(join(root, "veli", "hafta.js")), GR = require(join(root, "veli", "grafik.js"));
ok(H.MODULLER.some((m) => m.key === "gulce.piyano") && GR.RENK["gulce.piyano"], "haftalık özet ve renk");
ok(statSync(join(root, "img", "moduller", "piyano.svg")).size < 20000 && readFileSync(join(root, "img", "moduller", "piyano.svg"), "utf8").startsWith("<svg"), "modül görseli SVG");

const oran = Object.entries(sonuc).map(([k, [d, t]]) => k + " " + d + "/" + t + " (%" + Math.round(100 * d / t) + ")").join(", ");
console.log("Piyano Stüdyosu testleri geçti: " + n + " kontrol. Perde algılama: " + oran + ".");
