// Captain Nova Konuşma Atölyesi denetimi: talimat oluşturucu, süre sınırları, protokol mesajları, oturum akışı (sahte WebSocket),
// kayıt biçimi ve sayfa düzeni. Kullanım: node scripts/test-konusma.mjs
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(import.meta.url);
const C = req(join(root, "konusma/canli.js"));
const T = req(join(root, "konusma/talimat.js"));
const N = req(join(root, "shared/nova.js"));
const read = (f) => readFileSync(join(root, f), "utf8");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.error("HATA: " + msg); } };

/* ---------------- talimat ---------------- */
const bank = JSON.parse(read("kelime/content/kelimeler.json"));
const nova = bank.groups.filter((g) => g.lesson && !g.source).sort((a, b) => b.lesson.localeCompare(a.lesson));
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let deneme = 0; deneme < 50; deneme++) {
  const g = T.gruplariSec(bank, rnd);
  const n = g.filter((x) => !x.cambridge), c = g.filter((x) => x.cambridge);
  ok(n.length === Math.min(3, nova.length), "en yeni 3 Novakid grubu seçilmeli");
  ok(n.map((x) => x.id).join() === nova.slice(0, 3).map((x) => x.id).join(), "Novakid grupları en yeni lesson tarihli olmalı: " + n.map((x) => x.id));
  ok(c.length >= 1 && c.length <= 2, "1-2 Cambridge grubu seçilmeli");
  ok(new Set(c.map((x) => x.id)).size === c.length, "Cambridge grupları tekrar etmemeli");
  for (const x of c) ok(/^yle-/.test(bank.groups.find((b) => b.id === x.id).source), "Cambridge grubu yle-* olmalı: " + x.id);
  for (const x of g) {
    ok(x.words.length > 0 && x.words.length <= 10, "grup kelimesi 1-10 olmalı: " + x.id);
    for (const w of x.words) ok(!T.HASSAS.test(w), "kişisel bilgi çağrıştıran kelime girmemeli: " + w);
  }
}
// Sabit bir bankayla: sıralama ve hassas kelime süzgeci
const mini = { groups: [
  { id: "eski", title: "Old", lesson: "2026-01-01", words: [{ en: "a" }] },
  { id: "yeni", title: "New", lesson: "2026-12-01", words: [{ en: "rocket" }, { en: "address" }] },
  { id: "orta", title: "Mid", lesson: "2026-06-01", words: [{ en: "b" }] },
  { id: "dort", title: "Fourth", lesson: "2025-06-01", words: [{ en: "c" }] },
  { id: "cam1", title: "Cam", source: "yle-movers", words: [{ en: "phone" }, { en: "kitchen" }] },
] };
const ms = T.gruplariSec(mini, () => 0);
ok(ms.map((x) => x.id).join() === "yeni,orta,eski,cam1", "sıralama: " + ms.map((x) => x.id));
ok(ms[0].words.join() === "rocket" && ms[3].words.join() === "kitchen", "hassas kelimeler (address, phone) süzülmeli");
const metin = T.talimat({ ad: "Gülce", gruplar: ms });
for (const parca of ["Gülce", "8-9", "Novakid", "Turkey", "A1-A2", "ONE question", "Turkish", "rocket", "kitchen", "personal information", "address", "Gemini", "daily time limit", "goodbye", "Are you still there?", "How was your day", "school and friends", "not only about space"])
  ok(metin.includes(parca), "talimatta geçmeli: " + parca);
ok(!/\brocket, address\b/.test(metin), "hassas kelime konu listesinde olmamalı");
ok(T.talimat({ ad: "Mira", gruplar: [] }).includes("Mira"), "talimat çocuğun adını kullanmalı");
ok(!/15 minutes/.test(metin), "talimatta eski 15 dk oturum sınırı kalmamalı");
ok(!metin.includes("LAST TIME"), "hafıza yoksa LAST TIME bölümü yok");
ok(T.basNotu("Gülce").includes("Gülce") && /two minutes/.test(T.NOT.veda) && /still there/.test(T.NOT.sessiz), "açılış, veda ve sessizlik notları");
ok(/last chat/.test(T.basNotu("Gülce", true)) && !/last chat/.test(T.basNotu("Gülce", false)), "hafıza varsa açılış notu geçen sohbete değinir");

/* ---------------- sesli okuma talimatı (Okuma köşesi) ---------------- */
{
  const ot = T.okumaTalimati({ ad: "Gülce", hikaye: "What are you doing?", sayfaNo: 2, sayfaSayisi: 9, metin: "I am singing." });
  for (const p of ["Gülce", "8-9", "Turkey", "A1-A2", "reads a picture-book page aloud", "Listen", "skips a word", "misreads", "say JUST that word", "let her repeat", "Great! Next page!", "Well done, next page!", "turns the page herself", "sonraki_sayfa", "only once per page", "On the last page do not call", "very short", "Do not chat", "What are you doing?", "page 2 of 9", "\"I am singing.\"", "SAFETY", "personal information", "Gemini", "goodbye", "Are you still there?"])
    ok(ot.includes(p), "okuma talimatında geçmeli: " + p);
  ok(!/How was your day/.test(ot) && !/WORDS TO PRACTISE/.test(ot) && !/LAST TIME/.test(ot), "okuma talimatı sohbete dalmaz (gün sorusu, kelime listesi, hafıza yok)");
  ok(!/pronounc|Gül-jeh|telaffuz/i.test(ot), "isim telaffuzu tarifi yok");
  ok(!/turn the page|press next|tap next|turn to the next page/i.test(ot), "okuma talimatında sayfa çevirme yönergesi (turn the page, press next) yok");
  ok(!/turn the page|press next/i.test(T.sayfaNotu({ sayfaNo: 3, sayfaSayisi: 9, metin: "x" })) && !/turn the page|press next/i.test(T.okumaBasNotu("Gülce", 2)), "notlarda da sayfa çevirme yönergesi yok");
  // Araç: sonraki_sayfa (Gemini Live function calling)
  const ar = T.okumaAraclari();
  ok(Array.isArray(ar) && ar.length === 1 && ar[0].name === T.SONRAKI_SAYFA && T.SONRAKI_SAYFA === "sonraki_sayfa", "okuma aracı: sonraki_sayfa");
  ok(ar[0].description.length > 40 && ar[0].parameters && ar[0].parameters.type === "OBJECT" && ar[0].behavior === "NON_BLOCKING", "araç tanımı: açıklama, boş parametre, NON_BLOCKING");
  const sa = C.setupMesaji({ talimat: "x", araclar: ar }).setup;
  ok(sa.tools && sa.tools[0].functionDeclarations[0].name === "sonraki_sayfa", "setup: tools.functionDeclarations");
  ok(!C.setupMesaji({ talimat: "x" }).setup.tools && !C.setupMesaji({ talimat: "x", araclar: [] }).setup.tools, "araç yoksa tools alanı yok (sohbet aynı)");
  const tc = C.coz({ toolCall: { functionCalls: [{ id: "f1", name: "sonraki_sayfa", args: {} }] } });
  ok(tc.arac && tc.arac.length === 1 && tc.arac[0].id === "f1" && tc.arac[0].ad === "sonraki_sayfa", "toolCall çözülür");
  ok(C.coz({ toolCallCancellation: { ids: ["f1"] } }).aracIptal[0] === "f1" && !C.coz({ serverContent: {} }).arac, "toolCallCancellation");
  const tr_ = C.aracYanitMesaji("f1", "sonraki_sayfa", { result: "ok", scheduling: "SILENT" });
  ok(tr_.toolResponse.functionResponses[0].id === "f1" && tr_.toolResponse.functionResponses[0].name === "sonraki_sayfa" && tr_.toolResponse.functionResponses[0].response.scheduling === "SILENT", "toolResponse biçimi");
  ok(T.okumaTalimati({ ad: "Mira", metin: "x" }).includes("Mira"), "okuma talimatı çocuğun adını kullanır");
  for (const [ad, t] of [["Gülce", T.talimat({ ad: "Gülce" })], ["Gülce", T.okumaTalimati({ ad: "Gülce", metin: "x" })], ["Gülce", T.dersTalimati({ konu: "math" }, "Gülce")]])
    ok(t.includes("Gulje") && t.includes("Never say \"Gulse\""), ad + ": üç talimatta da adın Türkçe okunuşu var");
  ok(!T.talimat({ ad: "Mira" }).includes("Gulje") && !T.dersTalimati({}, "Mira").includes("Gulje"), "başka adda Gülce okunuşu girmez");
  ok(T.okumaTalimati({ metin: "a".repeat(5000) }).length < 6000, "uzun sayfa metni kısaltılır");
  const guv = (t) => t.slice(t.indexOf("SAFETY"), t.indexOf("SESSION"));
  ok(guv(ot).replace(/\s+/g, " ") === guv(T.talimat({ ad: "Gülce", gruplar: [] })).replace(" The words in the list are only for practice, never to ask about her real details.", "").replace(/\s+/g, " "), "güvenlik bölümü sohbetle aynı (ortak)");
  const sn = T.sayfaNotu({ ad: "Gülce", sayfaNo: 3, sayfaSayisi: 9, metin: "She is waving." });
  ok(/page 3 of 9/.test(sn) && sn.includes("\"She is waving.\"") && /Listen quietly/.test(sn) && !/last page/.test(sn), "sayfa notu: numara ve metin");
  const son = T.sayfaNotu({ sayfaNo: 9, sayfaSayisi: 9, metin: "x" });
  ok(/last page/.test(son) && /no next page/.test(son) && /Do NOT call sonraki_sayfa/.test(son) && /do not say "next page"/.test(son) && /praise the whole story/.test(son), "son sayfa notu: son sayfa, araç çağrılmaz, \"next page\" denmez");
  ok(!/Do NOT call/.test(T.sayfaNotu({ sayfaNo: 8, sayfaSayisi: 9, metin: "x" })), "son olmayan sayfada yasak yok");
  ok(T.okumaTalimati({ sayfaNo: 9, sayfaSayisi: 9, metin: "x" }).includes(T.SON_SAYFA_NOTU) && !T.okumaTalimati({ sayfaNo: 2, sayfaSayisi: 9, metin: "x" }).includes(T.SON_SAYFA_NOTU), "son sayfadan başlayan okumada talimat da bunu söyler");
  ok(T.okumaAraclari().length === 1, "son sayfada araç tanımdan çıkarılmaz (nota güvenilir)");
  ok(/sayfaNotu\(\{ ad: G\.KID, sayfaNo: n \+ 1, sayfaSayisi: story\.pages\.length/.test(read("okuma/app.js")), "okuma köşesi sayfa notuna sayfa sayısını verir (son sayfa anlaşılır)");
  ok(/listening, Gülce/.test(T.okumaBasNotu("Gülce", 2)) && /page 2/.test(T.okumaBasNotu("Gülce", 2)), "okuma açılış notu");
  ok(/two minutes/.test(T.NOT.okumaVeda) && /goodbye/.test(T.NOT.okumaVeda) && /finish the sentence/.test(T.NOT.okumaVeda), "okuma veda notu");
  const bm = C.bilgiMesaji("not");
  ok(bm.clientContent && bm.clientContent.turnComplete === false && bm.clientContent.turns[0].role === "user" && bm.clientContent.turns[0].parts[0].text === "not", "bağlam notu clientContent, turnComplete: false");
}

/* ---------------- hafıza (shared/nova.js + talimat) ---------------- */
{
  const analiz = (i, extra = {}) => ({ ozet: "Özet " + i, zorlandigi: ["swing", "went " + i], hatalar: [], iyiKullandigi: [], tekrarKelimeleri: [{ en: "swing", tr: "salıncak", ex: "I like the swing." }], sonrakiSohbet: ["Note " + i + " about the park."], seviye: "A1", ...extra });
  const kayit = N.oku(null);
  for (let i = 1; i <= 5; i++) N.oturumEkle(kayit, analiz(i), { date: "2026-12-0" + i, time: "17:00", secs: 300 });
  const h = N.hafiza(kayit);
  ok(h.notlar.join("|") === "Note 3 about the park.|Note 4 about the park.|Note 5 about the park.", "hafıza son 3 analizin notları: " + h.notlar);
  ok(h.zorlandigi.filter((x) => x === "swing").length === 1 && h.zorlandigi.includes("went 5") && !h.zorlandigi.includes("went 2"), "hafıza zorlandıkları tekrarsız, son 3 oturum");
  const mh = T.talimat({ ad: "Gülce", gruplar: ms, hafiza: h });
  for (const p of ["LAST TIME", "Last time you talked about", "Note 5 about the park.", "swing", "do not test", "do not list", "gently practise"]) ok(mh.toLowerCase().includes(p.toLowerCase()), "hafızalı talimatta: " + p);
  ok(mh.indexOf("LAST TIME") > mh.indexOf("WORDS TO PRACTISE") && mh.indexOf("LAST TIME") < mh.indexOf("SAFETY"), "hafıza bölümü kelimelerden sonra, güvenlikten önce");
  ok(T.hafizaMetni({ notlar: ["x".repeat(500)] }).length < 500, "hafıza notları kısaltılır");
  ok(T.hafizaMetni(null) === "" && T.hafizaMetni({ notlar: [], zorlandigi: [] }) === "", "boş hafıza");
}

/* ---------------- gulce.nova kaydı ---------------- */
{
  const kayit = N.oku({ oturumlar: [{ date: "2026-12-01" }, null, {}], kelimeler: [{ id: "nova-a", en: "a" }, { en: "kimliksiz" }] });
  ok(kayit.oturumlar.length === 1 && kayit.kelimeler.length === 1, "bozuk girdiler ayıklanır");
  const k2 = N.oku(null);
  for (let i = 0; i < 35; i++) N.oturumEkle(k2, { ozet: "o" + i, tekrarKelimeleri: [] }, { date: "2026-11-" + String(1 + (i % 28)).padStart(2, "0"), secs: 60 });
  ok(k2.oturumlar.length === N.OTURUM_UST && k2.oturumlar[29].ozet === "o34" && k2.oturumlar[0].ozet === "o5", "son 30 oturum kalır");
  const k3 = N.oku(null);
  N.oturumEkle(k3, { ozet: "x", tekrarKelimeleri: [{ en: "swing", tr: "salıncak", ex: "" }, { en: "has", tr: "var", ex: "She has a cat." }, { en: "Türkçe", tr: "x" }] }, { date: "2026-12-10", secs: 90 });
  N.oturumEkle(k3, { ozet: "y", tekrarKelimeleri: [{ en: "Swing", tr: "salıncak", ex: "The swing is fun." }] }, { date: "2026-12-11", secs: 90 });
  const sw_ = k3.kelimeler.find((w) => w.id === "nova-swing");
  ok(k3.kelimeler.length === 2 && sw_.sayi === 2 && sw_.son === "2026-12-11" && sw_.ex === "The swing is fun.", "aynı kelime birleşir, örnek cümle tamamlanır");
  ok(N.kelimeId("ice cream") === "nova-ice-cream" && N.kelimeId("Don't") === "nova-don-t", "kelime kimliği");
  ok(k3.oturumlar[0].tekrar.join() === "swing,has,Türkçe" || k3.oturumlar[0].tekrar.length === 3, "oturumda tekrar kelimeleri listesi");
  // ezberlenen düşer, 40 üst sınırı
  const k4 = N.oku(null);
  N.kelimeleriBirlestir(k4, Array.from({ length: 45 }, (_, i) => ({ en: "word" + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26)), tr: "k" + i })), "2026-12-01");
  const durum = { "nova-wordaa": { box: 5 }, "nova-wordba": { box: 4 } };
  ok(N.kelimeleriBuda(k4, durum) && k4.kelimeler.length === N.KELIME_UST, "40 kelime kalır");
  ok(!k4.kelimeler.some((w) => w.id === "nova-wordaa"), "yıldıza çıkan (5. yörünge) kelime düşer");
  ok(!k4.kelimeler.some((w) => w.id === "nova-wordba"), "fazlalıkta önce yüksek yörüngedeki düşer");
  ok(!N.kelimeleriBuda(k4, durum), "değişiklik yoksa false");
  // veli: son 7 gün en sık zorlanılanlar
  const k5 = N.oku({ oturumlar: [
    { date: "2026-12-10", zorlandigi: ["swing", "past tense"], tekrar: ["swing"] },
    { date: "2026-12-11", zorlandigi: ["Swing", "has"], tekrar: [] },
    { date: "2026-11-01", zorlandigi: ["eski"], tekrar: [] }] });
  const sik = N.sikZorlanan(k5, ["2026-12-10", "2026-12-11"]);
  ok(sik[0].metin === "swing" && sik[0].sayi === 2 && sik.length === 3 && !sik.some((x) => x.metin === "eski"), "son 7 günün en sık zorlanılanları: " + JSON.stringify(sik));
}

/* ---------------- Nova ile Dersler talimatı ---------------- */
{
  const lessons = JSON.parse(read("dersler/content/dersler.json")).lessons;
  const d = lessons.find((x) => x.id === "multiplication");
  const t = T.dersTalimati(d, "Gülce", { notlar: ["She knows equal groups."], zorlandigi: ["product"] });
  for (const p of ["Captain Nova", "Gülce", "8-9", "Turkey", "3rd grade", "A1-A2", "Multiplication", "grade 3", "times", "factor", "product", "Goals (numbered)", "1. Say times",
    "very simple English", "Never just lecture", "every other turn", "apples, toys, pizza slices", "ask her to say the word", "ONLY ONCE in the whole lesson", "Ask each question ONLY ONCE", "she should never need to say", "Never write or say a tool name", "Never ask her to say the same word again", "What is 3 times 4?", "Is ice a solid or a liquid?",
    "small hint", "stuck twice", "ONE short Turkish hint", "back to English", "3 to 5 questions", "6 to 8 minutes", "recap", "goodbye",
    "terimi_goster", "hedef_tamam", "ders_bitti", "SAFETY", "personal information", "Gemini", "Are you still there?", "She knows equal groups.", "Q: 3 bags with 4 apples"])
    ok(t.includes(p), "ders talimatında geçmeli: " + p);
  ok(t.indexOf(T.dersTalimati(d, "Gülce").match(/SAFETY \(always\)[\s\S]*?trusts\./)[0]) > 0 && T.okumaTalimati({ metin: "x" }).includes("SAFETY (always)"), "güvenlik bölümü ortak");
  ok(!/How was your day/.test(t) && !/WORDS TO PRACTISE/.test(t), "ders talimatı sohbet talimatına dönmez");
  ok(!/ask about her day/.test(t), "hafıza cümlesi derse uyarlanır");
  ok(T.dersTalimati(lessons.find((x) => x.konu === "science"), "Mira").includes("science lesson") && T.dersTalimati(d, "Mira").includes("Mira"), "konu ve çocuğun adı");
  for (const x of lessons) ok(T.dersTalimati(x, "Gülce").length < 9000, "ders talimatı makul uzunlukta: " + x.id);
  const ar = T.dersAraclari();
  ok(ar.map((a) => a.name).join() === "terimi_goster,hedef_tamam,ders_bitti" && ar.every((a) => a.behavior === "NON_BLOCKING"), "ders araçları NON_BLOCKING");
  ok(ar[0].parameters.required.join() === "en" && ar[1].parameters.properties.index.type === "INTEGER" && Object.keys(ar[2].parameters.properties).length === 0, "araç parametreleri");
  ok(C.setupMesaji({ talimat: t, araclar: ar }).setup.tools[0].functionDeclarations.length === 3, "araçlar setup'a girer");
  ok(/Multiplication/.test(T.dersBasNotu("Gülce", d)) && /Gülce/.test(T.dersBasNotu("Gülce", d)), "ders açılış notu");
  ok(/two minutes/.test(T.NOT.dersVeda) && /goodbye/.test(T.NOT.dersVeda) && /8 minutes/.test(T.NOT.dersSure) && /ders_bitti/.test(T.NOT.dersSure), "ders veda ve süre notları");
  // gulce.nova: ders oturumu, tekrar kelimeleri Nova'dan tekrar'a ikinci kez girmez
  const k = N.oku(null);
  N.oturumEkle(k, { ozet: "Ders", zorlandigi: ["product"], tekrarKelimeleri: [{ en: "product", tr: "çarpım", ex: "The product is 12." }],
    ders: { anladigi: ["times"], zorlandigi: ["product"], dogruCevap: 9, soruSayisi: 4, veliOzeti: "Çarpmayı öğrendi." } },
    { date: "2026-12-12", time: "17:00", secs: 400, tur: "ders", ders: { id: "multiplication", baslik: "Multiplication", konu: "math" } });
  const o = k.oturumlar[0];
  ok(N.dersMi(o) && o.dersId === "multiplication" && o.dersBaslik === "Multiplication" && o.ders.dogruCevap === 4 && o.ders.soruSayisi === 4 && o.ders.veliOzeti === "Çarpmayı öğrendi." && o.tekrar.join() === "product", "ders oturumu kaydı: " + JSON.stringify(o));
  ok(k.kelimeler.length === 0, "ders terimleri Nova'dan tekrar'a girmez (ders grubunda zaten var)");
  N.oturumEkle(k, { ozet: "Eski Worker" }, { date: "2026-12-12", secs: 90, tur: "ders", ders: { id: "plants" } });
  ok(k.oturumlar[1].ders.soruSayisi === 0 && k.oturumlar[1].ders.veliOzeti === "", "eski Worker'la (ders alanı yok) da ders kaydı");
  N.oturumEkle(k, { ozet: "Sohbet", sonrakiSohbet: ["chat note"], tekrarKelimeleri: [] }, { date: "2026-12-12", secs: 90 });
  ok(N.dersHafizasi(k).notlar.indexOf("chat note") < 0 && N.hafiza(k).notlar.indexOf("chat note") >= 0, "ders hafızası yalnız ders oturumlarından");
}

/* ---------------- sesli okuma kaydı (gulce.nova) ---------------- */
{
  const k = N.oku(null);
  N.oturumEkle(k, { ozet: "Okudu.", zorlandigi: ["waving"], tekrarKelimeleri: [{ en: "wave", tr: "el sallamak", ex: "She is waving." }], seviye: "A1",
    okuma: { akicilik: "gelisiyor", takildigi: ["waving"], veliOzeti: "Güzel okudu." } },
    { date: "2026-12-12", time: "18:00", secs: 120, tur: "okuma", hikaye: "What are you doing?", okuma: { oran: 0.86, takildigi: ["x"] } });
  const o = k.oturumlar[0];
  ok(o.tur === "okuma" && N.okumaMi(o) && o.hikaye === "What are you doing?" && o.okuma.akicilik === "gelisiyor" && o.okuma.veliOzeti === "Güzel okudu." && o.okuma.oran === 0.86 && o.okuma.takildigi.join() === "waving", "sesli okuma oturumu kaydı: " + JSON.stringify(o));
  ok(k.kelimeler.some((w) => w.id === "nova-wave"), "sesli okumanın tekrar kelimeleri Nova'dan tekrar'a girer");
  // eski Worker: okuma alanı yok → istemcinin hizalaması kalır
  N.oturumEkle(k, { ozet: "Eski", tekrarKelimeleri: [] }, { date: "2026-12-12", secs: 80, tur: "okuma", hikaye: "H", okuma: { oran: 0.5, takildigi: ["dog"] } });
  const e = k.oturumlar[1];
  ok(e.tur === "okuma" && e.okuma.akicilik === "" && e.okuma.takildigi.join() === "dog" && e.okuma.oran === 0.5 && e.okuma.veliOzeti === "", "eski Worker'la da sesli okuma etiketi ve hizalama kalır");
  N.oturumEkle(k, { ozet: "Sohbet", tekrarKelimeleri: [] }, { date: "2026-12-12", secs: 80 });
  ok(!k.oturumlar[2].tur && !N.okumaMi(k.oturumlar[2]) && !("okuma" in k.oturumlar[2]), "sohbet oturumu eski biçimde kalır");
  const veliJs = read("veli/app.js");
  ok(/N\.okumaMi\(o\)/.test(veliJs) && /"Sesli okuma"/.test(veliJs) && /Takıldığı kelimeler/.test(veliJs) && /veliOzeti/.test(veliJs) && /Akıcılık/.test(veliJs), "veli raporunda sesli okuma etiketi, akıcılık, takıldıkları, veli özeti");
}

/* ---------------- süre (günlük sınır) ---------------- */
ok(C.SURE.veda === 120 && C.SURE.sessizSor === 120 && C.SURE.sessizKapat === 60 && C.SURE.sayac === 60 && C.SURE.toplam === undefined, "süre sabitleri: 2 dk veda, 2+1 dk sessizlik, dakikada bir sayaç, oturum sınırı yok");
{
  const a = C.sureDurumu(1800, 0), b = C.sureDurumu(1800, 1679), c = C.sureDurumu(1800, 1680), e = C.sureDurumu(1800, 1800), f = C.sureDurumu(1800, 1900);
  ok(a.kalan === 1800 && !a.veda && !a.bitti, "30 dk kalanla başlar");
  ok(!b.veda && c.veda && !c.bitti, "veda kalan 2 dk'da");
  ok(e.bitti && e.kalan === 0 && f.kalan === 0, "kalan bitince biter, eksiye düşmez");
  const g = C.sureDurumu(90, 5), h = C.sureDurumu(90, 15);
  ok(!g.veda && h.veda, "2 dk'dan az kalanla başlarsa veda selamlaşmadan sonra (15. sn)");
  ok(C.sureDurumu(0, 0).bitti && C.sureDurumu(undefined, 0).bitti, "kalan yoksa hemen biter");
}
ok(C.sureYazi(1800) === "30:00" && C.sureYazi(61) === "1:01" && C.sureYazi(0.2) === "0:01", "süre yazısı");
// sessizlik zamanlayıcısı (saniye)
ok(C.sessizlik(0, 119, 0) === null && C.sessizlik(0, 120, 0) === "sor", "2 dk sessizlikte sorar");
ok(C.sessizlik(0, 150, 120) === null && C.sessizlik(0, 179, 120) === null && C.sessizlik(0, 180, 120) === "kapat", "sorduktan 1 dk sonra hâlâ sessizse kapatır");
ok(C.sessizlik(170, 180, 120) === null, "sorduktan sonra konuştuysa kapanmaz");
ok(C.sessizlik(100, 200, 0) === null && C.sessizlik(100, 220, 0) === "sor", "konuşunca sayaç baştan");
ok(C.kapanisNedeni(10) === "sure" && C.kapanisNedeni(600) === "koptu", "Gemini süre dolunca kestiyse 'süre doldu'");
ok(C.vedaMi("Great job! Goodbye, Gülce!") && C.vedaMi("bye bye") && C.vedaMi("See you tomorrow") && !C.vedaMi("What is your favourite toy?") && !C.vedaMi("maybe"), "veda turu tanıma");

/* ---------------- protokol mesajları ---------------- */
const url = C.wsUrl("auth_tokens/abc", "v1beta");
ok(url === "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=auth_tokens%2Fabc", "WebSocket adresi: " + url);
const st = C.setupMesaji({ talimat: "x", handle: "h1" }).setup;
ok(st.model === "models/gemini-4-live", "model");
ok(JSON.stringify(st.generationConfig.responseModalities) === '["AUDIO"]', "yalnız ses yanıtı");
ok(st.systemInstruction.parts[0].text === "x", "sistem talimatı");
ok(st.sessionResumption.handle === "h1" && JSON.stringify(C.setupMesaji({}).setup.sessionResumption) === "{}", "sessionResumption");
ok(st.inputAudioTranscription && st.outputAudioTranscription && !C.setupMesaji({ altyazi: false }).setup.outputAudioTranscription, "transkripsiyon seçeneği");
ok(st.contextWindowCompression && st.contextWindowCompression.slidingWindow, "bağlam sıkıştırma");
const sm = C.sesMesaji("QUJD");
ok(sm.realtimeInput.audio.data === "QUJD" && sm.realtimeInput.audio.mimeType === "audio/pcm;rate=16000", "ses mesajı");
ok(C.metinMesaji("hi").realtimeInput.text === "hi" && C.sesBittiMesaji().realtimeInput.audioStreamEnd === true, "metin / akış sonu");
const x = C.coz({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AAA=" } }, { text: "düşünce" }] }, outputTranscription: { text: "Hi" }, inputTranscription: { text: "Hello" }, interrupted: true, turnComplete: true } });
ok(x.ses.length === 1 && x.ses[0] === "AAA=" && x.cikisYazi === "Hi" && x.girisYazi === "Hello" && x.kesildi && x.turBitti, "sunucu mesajı çözümü");
ok(C.coz({ goAway: { timeLeft: "8s" } }).ayril === 8 && C.coz({ sessionResumptionUpdate: { newHandle: "n", resumable: true } }).devam.handle === "n", "goAway ve devam");
ok(C.coz({ setupComplete: {} }).hazir === true, "setupComplete");
// PCM yardımcıları
const pcm = new Uint8Array([0x00, 0x80, 0xff, 0x7f, 0x00, 0x00]);
const f = C.pcmFloat(C.baytB64(C.b64Bayt(pcm)));
ok(f.length === 3 && f[0] === -1 && Math.abs(f[1] - 32767 / 32768) < 1e-9 && f[2] === 0, "PCM gidiş-dönüş");

/* ---------------- oturum akışı (sahte WebSocket) ---------------- */
const soketler = [];
class SahteWS {
  constructor(u) { this.url = u; this.sent = []; this.readyState = 0; soketler.push(this); setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 0); }
  send(m) { this.sent.push(JSON.parse(m)); }
  close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose && this.onclose({ code: 1000, reason: "" }), 0); }
  sun(m) { this.onmessage && this.onmessage({ data: new TextEncoder().encode(JSON.stringify(m)).buffer }); }
  kopar(code) { this.readyState = 3; this.onclose && this.onclose({ code, reason: "x" }); }
}
const tick = () => new Promise((r) => setTimeout(r, 5));
{
  let tokenNo = 0; const olaylar = [];
  const o = new C.Oturum({ WebSocket: SahteWS, getToken: async () => "auth_tokens/t" + (++tokenNo), setup: { talimat: "T" }, olay: (a, v) => olaylar.push([a, v]) });
  const p = o.baslat();
  await tick();
  const w1 = soketler[0];
  ok(w1.sent[0].setup && !w1.sent[0].setup.sessionResumption.handle, "ilk setup handle'sız");
  w1.sun({ setupComplete: {} }); await p;
  ok(o.hazir && o.ses("QUJD") && w1.sent[1].realtimeInput.audio.data === "QUJD", "hazır olunca ses gider");
  w1.sun({ sessionResumptionUpdate: { newHandle: "H1", resumable: true } }); await tick();
  w1.sun({ sessionResumptionUpdate: { newHandle: "Hx", resumable: false } }); await tick();
  ok(o.handle === "H1", "yalnız resumable handle saklanır");
  w1.sun({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm", data: "AA==" } }] } } }); await tick();
  w1.sun({ serverContent: { interrupted: true } }); await tick();
  ok(olaylar.some((e) => e[0] === "ses") && olaylar.some((e) => e[0] === "kesildi"), "ses ve kesildi olayları");
  // goAway: aynı token'la handle ile yeni bağlantı, sonra eski kapanır
  w1.sun({ goAway: { timeLeft: "5s" } }); await tick();
  const w2 = soketler[1];
  ok(w2 && w2.url.includes("t1") && w2.sent[0].setup.sessionResumption.handle === "H1", "goAway: aynı token + handle ile yeniden bağlanır");
  ok(!o.ses("QUJD") || o.ws === w1, "yeni bağlantı hazır olmadan ses yeni sokete gitmez");
  w2.sun({ setupComplete: {} }); await tick(); await tick();
  ok(o.ws === w2 && w1.readyState === 3 && tokenNo === 1, "yeni bağlantıya geçildi, eski kapandı, yeni token gerekmedi");
  // beklenmedik kopma, aynı token reddedilirse yeni token alınır
  w2.sun({ sessionResumptionUpdate: { newHandle: "H2", resumable: true } }); await tick();
  w2.kopar(1006); await tick();
  const w3 = soketler[2];
  w3.kopar(1007); await tick(); await tick();
  const w4 = soketler[3];
  ok(w4 && w4.url.includes("t2") && w4.sent[0].setup.sessionResumption.handle === "H2", "aynı token reddedilince yeni token + handle");
  w4.sun({ setupComplete: {} }); await tick();
  ok(o.ws === w4 && o.hazir, "yeniden bağlandı");
  o.kapat("test"); await tick();
  ok(o.bitti && !o.ses("QUJD") && olaylar.some((e) => e[0] === "kapandi"), "kapatınca ses gitmez");
}

/* ---------------- ses işçileri (AudioWorklet, sahte ortamda) ---------------- */
{
  const kayit = {};
  const ortam = { sampleRate: 48000, registerProcessor: (ad, K) => (kayit[ad] = K),
    AudioWorkletProcessor: class { constructor() { this.port = { mesajlar: [], postMessage(m) { this.mesajlar.push(m); } }; } } };
  vm.runInNewContext(read("konusma/ses-worklet.js"), ortam);
  // Mikrofon: 48 kHz → 16 kHz, 100 ms'lik (1600 örnek) parçalar
  const mic = new kayit.mikrofon();
  for (let i = 0; i < 75; i++) { // 75 × 128 = 9600 giriş örneği = 200 ms
    const ch = new Float32Array(128).map((_, j) => 0.5 * Math.sin(2 * Math.PI * 440 * (i * 128 + j) / 48000));
    mic.process([[ch]]);
  }
  const parcalar = mic.port.mesajlar;
  ok(parcalar.length === 2 && new Int16Array(parcalar[0].pcm).length === 1600, "mikrofon: 200 ms → 2 × 1600 örnek, gelen " + parcalar.length);
  ok(parcalar[0].duzey > 0.2 && parcalar[0].duzey < 0.5, "mikrofon ses düzeyi");
  // Oynatıcı: 24 kHz → 48 kHz, tampon dolunca çalar, temizle susturur
  const oyn = new kayit.oynatici();
  const cik = () => { const out = [[new Float32Array(128)]]; oyn.process([], out); return out[0][0]; };
  oyn.port.onmessage({ data: { ses: new Float32Array(1200).fill(0.25) } });
  ok(cik().every((v) => v === 0), "oynatıcı: tampon (100 ms) dolmadan çalmaz");
  oyn.port.onmessage({ data: { ses: new Float32Array(1200).fill(0.25) } });
  const o1 = cik();
  ok(o1.every((v) => Math.abs(v - 0.25) < 1e-6) && oyn.port.mesajlar.some((m) => m.caliyor === true), "oynatıcı çalar ve haber verir");
  let toplam = 128; while (oyn.sira.length) { cik(); toplam += 128; }
  ok(Math.abs(toplam - 4800) <= 128, "2400 örnek (24 kHz) ≈ 4800 örnek (48 kHz) çalınır: " + toplam);
  ok(oyn.port.mesajlar[oyn.port.mesajlar.length - 1].caliyor === false, "ses bitince haber verir");
  oyn.port.onmessage({ data: { ses: new Float32Array(4800).fill(0.5) } }); cik();
  oyn.port.onmessage({ data: { temizle: true } });
  ok(cik().every((v) => v === 0) && oyn.sira.length === 0, "araya girmede sıra temizlenir");
  oyn.port.onmessage({ data: { ses: new Float32Array(500).fill(0.1) } }); oyn.port.onmessage({ data: { son: true } });
  ok(cik().some((v) => v !== 0), "tur bitince kısa ses de tampon beklemeden çalar");
}

/* ---------------- kayıt ve sayfa düzeni ---------------- */
const app = read("konusma/app.js");
ok(!/localStorage/.test(app), "konusma/app.js localStorage'a doğrudan dokunmamalı (Gulce.store)");
ok(app.includes('"gulce.konusma"') && /G\.store\.set\(KEY/.test(app), "kayıt Gulce.store ile gulce.konusma'ya");
// Oturum motoru (konusma/oturum.js): Captain Nova Konuşma Atölyesi ve Okuma köşesindeki sesli okuma ortak kullanır
const motor = read("konusma/oturum.js");
ok(/date: G\.today\(\), time: /.test(motor) && /sessions\.push\(\{ date: meta\.date, time: meta\.time,\s*secs: secs/.test(app), "oturum kaydı {date, time, secs, ...}");
ok(/echoCancellation: true/.test(motor) && /noiseSuppression: true/.test(motor) && /autoGainControl: true/.test(motor), "mikrofon: yankı/gürültü/kazanç açık");
ok(motor.includes('"https://gulce-konusma.erkayaemre.workers.dev"') && /istek\("\/token"/.test(motor) && /istek\("\/sayac"/.test(motor) && /istek\("\/analiz"/.test(motor) && /istek\("\/durum"\)/.test(motor) && !/AIza[0-9A-Za-z_-]{20,}/.test(app + motor + read("konusma/canli.js")), "Worker uçları var, API anahtarı yok");
ok(/C\.sessizlik\(/.test(motor) && /o\.notlar\.sessiz/.test(motor) && /bitir\("sessiz"\)/.test(motor) && /sessiz: T\.NOT\.sessiz/.test(app), "sessizlikte sorar ve kapatır");
ok(/status === 429/.test(motor) && /kalanAyarla\(0\)/.test(motor) && /sinirGoster/.test(app), "sınır dolunca (429) sıcak mesaj");
ok(/secs >= 60\) analizGonder/.test(app) && /K\.analizGonder\(/.test(app) && /N\.oturumEkle\(/.test(motor) && /G\.store\.set\(N\.KEY/.test(motor), "1 dk'dan uzun sohbet analize gider, sonuç gulce.nova'ya");
ok(/hafiza: s\.hafiza/.test(app) && /N\.hafiza\(/.test(app), "talimata hafıza eklenir");
ok(/kapanisNedeni/.test(motor), "Gemini'nin kesmesi süre doldu olarak ele alınır");
ok(/keepalive/.test(motor), "son sayaç sayfa kapanırken de gider (keepalive)");
ok(/visibilitychange/.test(motor) && /bitir\("arka"\)/.test(motor), "sekme arkaya gidince oturum kapanır");
ok(/GulceKapsul\.olustur\(/.test(app) && !/new C\.Oturum/.test(app) && !/getUserMedia/.test(app), "Captain Nova Konuşma Atölyesi oturum motorunu kullanır (kopya yok)");
ok(!/localStorage/.test(motor), "oturum.js localStorage'a doğrudan dokunmamalı");
const reg = JSON.parse(read("modules.json"));
const mod = reg.subjects.flatMap((s) => s.modules.map((m) => ({ ...m, subject: s.id }))).find((m) => m.id === "konusma");
ok(mod && mod.subject === "ingilizce" && mod.progressKey === "gulce.konusma" && mod.daily === false && mod.href === "konusma/", "modules.json kaydı (İngilizce, daily: false)");
const html = read("konusma/index.html");
const a = html.indexOf("bulut-ayar.js"), b = html.indexOf("shared/bulut.js"), g = html.indexOf("shared/gulce.js");
ok(a >= 0 && b > a && g > b, "betik sırası bulut-ayar, bulut, gulce");
ok(/Bugünlük Nova ile konuşma süren doldu, yarın görüşürüz!/.test(html) && html.includes('id="sinirKutu"'), "sınır mesajı");
ok(!/15 dakika/.test(html), "sayfada eski 15 dakika yazısı kalmamalı");
ok(html.indexOf("shared/nova.js") > g && html.indexOf("shared/nova.js") < html.indexOf("app.js"), "sayfa shared/nova.js yükler");
for (const id of ["homeLink", "baslaBtn", "bitirBtn", "kalan", "satirlar", "girisKutu", "durumYazi", "partyNot"]) ok(html.includes('id="' + id + '"'), "sayfada #" + id);
ok(/Konuşmak için önce giriş yapılmalı/.test(html), "girişsiz durum metni");
for (const f of ["canli.js", "talimat.js", "oturum.js", "app.js", "style.css"]) ok(html.includes(f), "sayfa " + f + " yüklemeli");
ok(html.indexOf("oturum.js") > html.indexOf("talimat.js") && html.indexOf("oturum.js") < html.indexOf('src="app.js"'), "oturum.js app.js'ten önce");
ok(/worklet: "ses-worklet\.js"/.test(app) && /addModule\(o\.worklet/.test(motor) && /registerProcessor\("mikrofon"/.test(read("konusma/ses-worklet.js")) && /registerProcessor\("oynatici"/.test(read("konusma/ses-worklet.js")), "AudioWorklet işçileri");
const veli = read("veli/app.js");
ok(veli.includes('"gulce.konusma"') && veli.includes("renderKonusma") && read("veli/index.html").includes('id="konusma"'), "veli ekranında konuşma bölümü");
const veliHtml = read("veli/index.html");
ok(veliHtml.includes('id="konusmaAyar"') && veliHtml.includes('id="novaRapor"') && veliHtml.includes("shared/nova.js"), "veli ekranında süre ayarı ve sohbet raporları");
ok(/\[15, 30, 45, 60, 90, 120\]/.test(veli) && /bugunEkDk: 15/.test(veli) && /istek\("\/ayar"/.test(veli) && /istek\("\/durum"\)/.test(veli), "veli: sınır seçimi, Bugün +15 dk, Worker uçları");
ok(/data\["gulce\.nova"\]/.test(veli) && /N\.sikZorlanan\(/.test(veli) && /soyledigi/.test(veli) && /dogrusu/.test(veli), "veli raporu: özet, hatalar, 7 günün zorlandıkları");
const sw = read("sw.js");
ok(Number((/var VERSION = "gulce-v(\d+)";/.exec(sw) || [])[1]) >= 25, "sw.js VERSION Nova büyümesiyle (gulce-v25) ya da sonrası");
for (const f of ["shared/nova.js", "konusma/index.html", "konusma/app.js", "konusma/canli.js", "konusma/talimat.js", "konusma/oturum.js", "konusma/ses-worklet.js", "konusma/style.css"]) {
  ok(sw.includes('"' + f + '"'), "sw.js SHELL'de olmalı: " + f);
  ok(existsSync(join(root, f)), "dosya yok: " + f);
}
ok(!/workers\.dev|googleapis/.test(/var SHELL = \[([\s\S]*?)\];/.exec(sw)[1]), "SHELL'de Worker/Gemini adresi olmamalı");
ok(/^\/\*[\s\S]*?\*\/\s*var VERSION =/.test(sw), "sw.js baş yorumu tek parça olmalı (içinde \"*\/\" geçmemeli)");
try { vm.runInNewContext(sw, { self: { addEventListener() {} }, caches: {}, location: { origin: "x" }, fetch() {}, URL, Response, Request }); }
catch (e) { ok(false, "sw.js betik çalışmıyor: " + e.message); }
ok(read(".github/workflows/kontrol.yml").includes("node scripts/test-konusma.mjs"), "CI'da test-konusma");

// Yazıya dökülmüş araç etiketleri (kurucu ekran görüntüsü, 15 Ara): ekrandan ayıklanır, bilinen araç çağrıya döner
{
  const ad = ["terimi_goster", "hedef_tamam", "ders_bitti"];
  const t = "Since you can say habitat and shelter, that's our first goal complete! <tools><hedef_tamamindex:1 /></tools> Now, let's look.";
  let h = "", y = 0, out = "";
  for (const p of t.match(/.{1,7}/gs)) { h += p; const r = C.aracYazisi(h, ad, false); out += r.metin.slice(y); y = r.metin.length; }
  const r = C.aracYazisi(h, ad, true); out += r.metin.slice(y);
  ok(!/[<>]|tools|hedef_tamam/.test(out) && out.includes("goal complete!") && out.includes("Now, let's look."), "araç etiketi parça parça gelse de ekrana çıkmaz");
  ok(r.cagrilar.length === 1 && r.cagrilar[0].ad === "hedef_tamam" && r.cagrilar[0].args.index === 1, "bitişik yazılmış hedef_tamam index:1 çağrıya döner");
  const r2 = C.aracYazisi('ok <terimi_goster en="habitat"/> 3 < 5 yes', ad, true);
  ok(r2.metin === "ok 3 < 5 yes" && r2.cagrilar[0].args.en === "habitat", "terim etiketi ayıklanır, normal < işareti kalır");
  ok(C.aracYazisi("Let's <ter", ad, false).metin === "Let's ", "yarım etiket tur bitmeden gösterilmez");
  ok(C.aracYazisi("<foo>hi</foo>", ad, true).cagrilar.length === 0, "bilinmeyen etiket çağrı üretmez");
  const motor = read("konusma/oturum.js");
  ok(/else if \(ad === "cikisYazi"\) novaYazi\(s, v, false\);/.test(motor) && /C\.aracYazisi\(s\.hamTur, adlar, son\)/.test(motor), "oturum Nova yazısını süzgeçten geçirir");
}
{
  const da = read("dersler/app.js");
  ok(/turKapat: function \(\) \{ devamPlanla\(novaTur\);/.test(da) && /K\.metin\(T\.NOT\.dersDevam\)/.test(da) && /clearTimeout\(devamSaat\);\s*if \(kim !== "nova"\) return;/.test(da), "soru işaretsiz biten turda Nova'ya devam notu (Gülce konuşunca iptal)");
}
if (fails) { console.error(fails + " / " + checks + " kontrol başarısız"); process.exit(1); }
console.log("konuşma: " + checks + " kontrol geçti");
