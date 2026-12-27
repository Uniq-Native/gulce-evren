// Hikâye atölyesi denetimi: saf mantık (kitap, sayfa, başlık, bitirme), kayıt okuma ve bulut boyut sınırı, metin süzgeci,
// araç işleme ve çift tetikleme, talimat içeriği (Türkçe, güvenlik, araçlar, dil parametresi), resim bankası (dosyalar, lisans,
// künye, boyut), arama, veli özeti, sayfa düzeni ve servis çalışanı; "Nova çizsin" (sıra, referans, gövde, mesajlar, künye),
// düzenleme (soyadı süzgeci, yeniden adlandırma, sayfa ekle/sil/taşı, kitap silme), silinme işaretiyle bulut birleştirmesi,
// veli ekranı kitapları ve resim belgesi boyut sınırı. Kullanım: node scripts/test-hikaye.mjs
import { createRequire } from "node:module";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(import.meta.url);
const H = req(join(root, "hikaye/logic.js"));
const BL = req(join(root, "shared/bulut.js"));
const T = req(join(root, "konusma/talimat.js"));
const C = req(join(root, "konusma/canli.js"));
const read = (f) => readFileSync(join(root, f), "utf8");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.error("HATA: " + msg); } };

/* ---------------- kayıt okuma ---------------- */
const bos = H.oku(null);
ok(Array.isArray(bos.kitaplar) && !bos.kitaplar.length && Array.isArray(bos.sessions) && bos.acik === null, "boş kayıt");
const bozuk = H.oku({ kitaplar: [null, 5, { id: "" }, { id: "k1", dil: "xx", sayfalar: [{ metin: "Bir", resim: { tur: "banka", id: "../x" } }, { metin: "İki", resim: { tur: "cizim", anahtar: "k1/2-a" } }, 7] }],
  sessions: [{}, { date: "2026-12-12" }], acik: "yok" });
ok(bozuk.kitaplar.length === 1 && bozuk.kitaplar[0].dil === "tr", "bozuk kitaplar ayıklanır, bilinmeyen dil tr olur");
ok(bozuk.kitaplar[0].sayfalar[0].resim === null, "geçersiz banka kimliği (yol) reddedilir");
ok(bozuk.kitaplar[0].sayfalar[1].resim && bozuk.kitaplar[0].sayfalar[1].resim.tur === "cizim", "çizim resmi okunur");
ok(bozuk.sessions.length === 1 && bozuk.acik === null, "tarihsiz oturum ve olmayan açık kitap ayıklanır");
const cokSayfa = H.oku({ kitaplar: [{ id: "k", sayfalar: Array.from({ length: 60 }, (_, i) => ({ metin: "s" + i })) }] });
ok(cokSayfa.kitaplar[0].sayfalar.length === H.SAYFA_EN_COK, "en çok SAYFA_EN_COK sayfa okunur");
ok(H.oku({ kitaplar: [{ id: "k", kapak: "javascript:alert(1)" }] }).kitaplar[0].kapak === null, "kapak yalnız resim dataURL'si");
ok(H.oku({ kitaplar: [{ id: "k", kapak: "data:image/jpeg;base64," + "A".repeat(H.KAPAK_UST) }] }).kitaplar[0].kapak === null, "sınırı aşan kapak okunmaz");

/* ---------------- metin süzgeci ---------------- */
ok(H.metinTemizle("  Kedi   uçtu.\n\tSonra güldü. ") === "Kedi uçtu. Sonra güldü.", "boşluklar sadeleşir");
ok(!/\d{6}/.test(H.metinTemizle("Telefonu 0532 123 45 67 idi.")), "telefon numarası yazılmaz");
ok(!/@/.test(H.metinTemizle("Maili ali@ornek.com")), "e-posta yazılmaz");
ok(!/http|www/.test(H.metinTemizle("Bak https://ornek.com/x ve www.ornek.com")), "bağlantı yazılmaz");
ok(H.metinTemizle("3 kedi ve 12 balık 2026'da") === "3 kedi ve 12 balık 2026'da", "kısa sayılar kalır");
const uzun = H.metinTemizle("kelime ".repeat(80));
ok(uzun.length <= H.METIN_UST + 1 && /…$/.test(uzun), "uzun metin kelime sınırında kesilir");

/* ---------------- kitap akışı ---------------- */
const kayit = H.oku(null);
const k = H.yeniKitap(kayit, { dil: "tr", simdi: 1765500000000 });
ok(kayit.kitaplar[0] === k && kayit.acik === k.id && k.dil === "tr" && /^k/.test(k.id), "yeni kitap başa eklenir ve açık olur");
const k2 = H.yeniKitap(kayit, { dil: "en", simdi: 1765500000000 });
ok(k2.id !== k.id && k2.dil === "en", "aynı anda iki kitap: tekil kimlik; dil parametresi (en)");
H.kitapSil(kayit, k2.id);
ok(kayit.kitaplar.length === 1 && kayit.acik === null, "kitap silinir, açık kitap temizlenir");
kayit.acik = k.id;
let r = H.sayfaYaz(k, 3, "Bir varmış bir yokmuş, Mavi adında bir kedi varmış.", "nova");
ok(r.ok && r.no === 1 && r.yeni, "boşluk bırakılmaz: 3. sayfa istenince 1. sayfa yazılır");
ok(!H.sayfaYaz(k, 1, "   ").ok, "boş metin yazılmaz");
ok(H.sayfaYaz(k, 1, "Bir varmış bir yokmuş, Mavi adında bir kedi varmış.").hata === "ayni", "aynı metin aynı sayfaya: değişiklik yok");
r = H.sayfaYaz(k, 1, "Bir varmış bir yokmuş, Mavi adında uçan bir kedi varmış.", "ben");
ok(r.ok && !r.yeni && k.sayfalar[0].kim === "ben", "sayfa değiştirilir");
["Mavi Ay'a gitmek istedi.", "Roketi bozuldu.", "Bir yıldız ona yardım etti.", "Mavi eve döndü ve çok mutlu oldu."].forEach((t, i) => H.sayfaYaz(k, i + 2, t, "nova"));
H.sayfaYaz(k, 6, "Sonra uyudu.");
ok(k.sayfalar.length === 6, "6 sayfa");
{ const kk = H.yeniKitap(H.oku(null), { dil: "tr" }); for (let i = 1; i <= H.SAYFA_EN_COK; i++) H.sayfaYaz(kk, i, "S" + i); ok(H.sayfaYaz(kk, H.SAYFA_EN_COK + 1, "Fazla.").hata === "dolu" && kk.sayfalar.length === H.SAYFA_EN_COK, "yalnız teknik emniyet sınırında durur"); }
ok(H.sayfaSil(k, 6) && k.sayfalar.length === 5 && !H.sayfaSil(k, 9), "sayfa silinir; olmayan sayfa silinmez");
let h = H.hazirMi(k);
ok(!h.tamam && h.eksik.includes("baslik") && h.yazili === 5, "başlık yokken kitap bitmez");
ok(!H.kitapBitir(kayit, k, {}), "hazır değilken kitapBitir false");
ok(!H.baslikYaz(k, "  ") && H.baslikYaz(k, "“Mavi'nin Ay Yolculuğu”") && k.baslik === "Mavi'nin Ay Yolculuğu", "başlık temizlenir, tırnaklar atılır");
ok(H.baslikYaz(k, "x".repeat(100)) && k.baslik.length <= H.BASLIK_UST + 1, "başlık üst sınırı");
H.baslikYaz(k, "Mavi'nin Ay Yolculuğu");
ok(H.resimKoy(k, 1, { tur: "banka", id: "0009-09" }) && H.resimKoy(k, 2, { tur: "cizim", anahtar: H.cizimAnahtari(k.id, 2, 1765500000001) }), "resim konur");
ok(!H.resimKoy(k, 9, { tur: "banka", id: "0009-09" }), "olmayan sayfaya resim konmaz");
ok(H.cizimAnahtari("k1", 2, 1000) !== H.cizimAnahtari("k1", 2, 2000), "her çizimin anahtarı yeni");
ok(JSON.stringify(H.cizimler(k)) === JSON.stringify([k.sayfalar[1].resim.anahtar]), "kitabın çizim anahtarları");
h = H.hazirMi(k);
ok(h.tamam && JSON.stringify(h.eksikResim) === "[3,4,5]", "hazır; resimsiz sayfalar listelenir");
ok(H.kitapBitir(kayit, k, { simdi: new Date(2026, 11, 12, 18, 5) }), "kitap biter");
ok(k.bitti && k.bitisTarih === "2026-12-12" && kayit.acik === null, "bitiş tarihi, açık kitap kapanır");
ok(kayit.sessions.length === 1 && kayit.sessions[0].tur === "bitti" && kayit.sessions[0].date === "2026-12-12" && kayit.sessions[0].time === "18:05", "bitiş oturumu (pano gün kaydı)");
H.kitapBitir(kayit, k, {});
ok(kayit.sessions.length === 1, "ikinci bitirme yeni oturum eklemez");
ok(H.novaOturumu(kayit, k, { date: "2026-12-12", time: "18:00", secs: 300 }) && !H.novaOturumu(kayit, k, { date: "2026-12-12", secs: 2 }), "Nova oturumu (5 sn altı yazılmaz)");
ok(H.raf(kayit)[0] === k && H.taslaklar(kayit).length === 0, "biten kitap rafta");
ok(JSON.stringify(H.kapakResmi(k)) === JSON.stringify({ tur: "banka", deger: "0009-09" }), "kapak: ilk sayfanın banka resmi");
const k3 = { sayfalar: [{ metin: "a", resim: { tur: "cizim", anahtar: "x" } }], kapak: "data:image/jpeg;base64,AAAA" };
ok(H.kapakResmi(k3).tur === "veri", "kapak çizimi: küçük kopya");
ok(H.kapakAyarla(k3, "data:image/jpeg;base64,BBBB") && !H.kapakAyarla(k3, "data:image/jpeg;base64," + "C".repeat(H.KAPAK_UST)) && k3.kapak === null, "kapak kopyası sınırı");

/* ---------------- kitap üst sınırı ---------------- */
const dolu = H.oku(null);
for (let i = 0; i < H.KITAP_UST + 5; i++) { const x = H.yeniKitap(dolu, { simdi: 1765500000000 + i }); if (i < 3) { x.bitti = true; } }
ok(dolu.kitaplar.length === H.KITAP_UST, "kitap sayısı üst sınırı");
ok(dolu.kitaplar.filter((x) => x.bitti).length === 3, "üst sınırda biten kitap atılmaz (yalnız eski taslaklar)");

/* ---------------- bulut boyut sınırı ---------------- */
const buyuk = H.oku(null);
for (let i = 0; i < 30; i++) {
  const x = H.yeniKitap(buyuk, { simdi: 1765500000000 + i * 1000 });
  for (let s = 1; s <= 6; s++) H.sayfaYaz(x, s, "Uzun bir sayfa metni ".repeat(10) + i + "-" + s);
  x.kapak = "data:image/jpeg;base64," + "Q".repeat(H.KAPAK_UST - 30);
  x.bitti = true;
}
for (let i = 0; i < 200; i++) buyuk.sessions.push({ date: "2026-12-01", time: "10:00", kitap: "k", baslik: "b", sayfa: 6, secs: 100, nova: true });
const once = JSON.stringify(buyuk).length;
const atilan = H.bulutSigdir(buyuk, 300000);
const sonra = JSON.stringify(buyuk).length;
ok(once > 300000 && sonra <= 300000 && atilan > 0, "bulutSigdir kaydı sınıra indirir (" + once + " → " + sonra + ")");
ok(buyuk.kitaplar.length === 30 && buyuk.kitaplar.every((x) => x.sayfalar.length === 6), "bulutSigdir kitap ve metin atmaz");
ok(buyuk.kitaplar[0].kapak && !buyuk.kitaplar[29].kapak, "önce en eski kitabın kapak kopyası atılır");
ok(JSON.stringify(H.oku(null)).length < H.BULUT_UST && H.BULUT_UST <= 900000, "bulut sınırı Firestore belge sınırının (1 MiB) altında");

/* ---------------- araç işleme ---------------- */
const ak = H.yeniKitap(H.oku(null), { simdi: 1 });
const d = H.yeniDurum();
let a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: 1, metin: "Pırıl adında bir robot varmış." } });
ok(a.etki && a.etki.tur === "sayfa" && a.etki.no === 1 && a.etki.yeni && a.yanit.scheduling === "SILENT" && a.yanit.page === 1, "sayfa_yaz: sayfa yazılır, yanıt SILENT");
a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: 1, metin: "Pırıl adında bir robot varmış." } });
ok(!a.etki && a.yanit.scheduling === "SILENT", "aynı sayfaya aynı metin: etki yok (çift tetikleme)");
a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: "2", text: "Pırıl uzayda yaşarmış." } });
ok(a.etki && a.etki.no === 2 && ak.sayfalar[1].metin === "Pırıl uzayda yaşarmış.", "sayfa_yaz: sayı metin olarak ve 'text' adıyla da");
a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: 9, metin: "Üç" } });
ok(a.etki && a.etki.no === 3, "ileri atlayan sayfa numarası sıradakine iner");
a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: 2 } });
ok(!a.etki && /error/.test(a.yanit.result), "metinsiz sayfa_yaz hata yanıtı");
for (let i = 4; i <= 6; i++) H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: i, metin: "Sayfa " + i } });
a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: 7, metin: "Yedi" } });
ok(a.etki && ak.sayfalar.length === 7, "7. sayfa da yazılır (sayfa sınırı yok)");
ok(H.SAYFA_EN_COK >= 50, "teknik emniyet sınırı en az 50 sayfa");
a = H.aracIsle(d, ak, { ad: "sayfa_yaz", args: { no: 2, metin: "Pırıl Mars'ta yaşarmış. Tel: 0532 111 22 33" } });
ok(a.etki && !/\d{6}/.test(ak.sayfalar[1].metin.replace(/\s/g, "")), "araçla gelen telefon numarası süzülür");
a = H.aracIsle(d, ak, { ad: "baslik_yaz", args: { baslik: "Pırıl'ın Yolculuğu" } });
ok(a.etki && a.etki.tur === "baslik" && ak.baslik === "Pırıl'ın Yolculuğu" && a.yanit.scheduling === "SILENT", "baslik_yaz");
ok(!H.aracIsle(d, ak, { ad: "baslik_yaz", args: {} }).etki, "boş başlık");
a = H.aracIsle(d, ak, { ad: "hikaye_bitti", args: {} });
ok(a.etki && a.etki.tur === "bitti" && d.bitti, "hikaye_bitti");
ok(!H.aracIsle(d, ak, { ad: "hikaye_bitti", args: {} }).etki, "ikinci hikaye_bitti etkisiz");
ok(/unknown/.test(H.aracIsle(d, ak, { ad: "baska", args: {} }).yanit.result), "bilinmeyen araç");
ak.bitti = true;
ok(!H.aracIsle(H.yeniDurum(), ak, { ad: "sayfa_yaz", args: { no: 1, metin: "x" } }).etki, "biten kitaba araç yazmaz");
/* uzun sayfa (bütün hikâye tek sayfada, 12 Ara gerçek denemesi) sayfalara bölünür */
ok(JSON.stringify(H.sayfalaraBol("Bir. İki! Üç?")) === JSON.stringify(["Bir. İki! Üç?"]), "3 cümle bölünmez");
ok(JSON.stringify(H.sayfalaraBol("Bir. İki! Üç? Dört. Beş.")) === JSON.stringify(["Bir. İki!", "Üç? Dört.", "Beş."]), "5 cümle 3 sayfa");
{
  const bk = H.yeniKitap(H.oku(null), { dil: "tr" }), bd = H.yeniDurum();
  const r = H.aracIsle(bd, bk, { ad: "sayfa_yaz", args: { no: 1, metin: "Pamuk Mars'ta yaşıyordu. Roketi bozuldu. Pırıl yardım etti. Roketi tamir etti. Ay'a uçtular." } });
  ok(bk.sayfalar.length === 3 && r.etki.no === 1 && r.etki.son === 3 && /split/.test(r.yanit.result) && r.yanit.scheduling === "SILENT", "uzun metin sıradaki sayfalara bölünür");
  const uzun = Array.from({ length: 16 }, (_, i) => "Cümle " + i + ".").join(" ");
  H.aracIsle(bd, bk, { ad: "sayfa_yaz", args: { no: 1, metin: uzun } });
  ok(bk.sayfalar.length === 8, "16 cümle 8 sayfaya bölünür (6 sınırı yok)");
}
ok(JSON.stringify(H.ARACLAR) === JSON.stringify(T.HIKAYE_ARACLARI), "araç adları talimat ve mantıkta aynı");

/* ---------------- talimat ---------------- */
const t = T.hikayeTalimati({ ad: "Gülce", dil: "tr" });
ok(/Captain Nova/.test(t) && /LANGUAGE: TURKISH/.test(t) && /Speak ONLY Turkish/.test(t), "talimat: Türkçe konuş");
ok(/ONE question at a time/.test(t), "talimat: her seferinde tek soru");
ok(/HER story/.test(t) && /Do not push your own ideas/.test(t), "talimat: fikir dayatma yok, onun fikirleri");
ok(/sayfa_yaz/.test(t) && /baslik_yaz/.test(t) && /hikaye_bitti/.test(t), "talimat: üç araç anılır");
ok(/at least 4 pages and NO upper limit/.test(t) && /does she want to go on/.test(t) && !/Never write more than/.test(t), "talimat: en az 4 sayfa, üst sınır yok");
ok(/Kahramanı kim|kahramanı kim/i.test(t) && /Böyle mi yazalım/.test(t), "talimat: Türkçe örnek sorular");
ok(/real people's full names/.test(t) && /school names, addresses, phone numbers/.test(t), "talimat: gerçek ad-soyad, okul, adres, telefon yazılmaz");
ok(/scary or violent/.test(t) && /gentle/.test(t), "talimat: korkutucu/şiddet yumuşakça çevrilir");
ok(/SAFETY \(always\)/.test(t) && /make stories with her/.test(t) && !/practise English with her/.test(t), "talimat: ortak güvenlik bölümü, amaç hikâye");
ok(/Gulje/.test(t), "talimat: adın okunuşu (zararsız)");
ok(!/THE STORY SO FAR/.test(t), "yeni kitapta önceki sayfa yok");
ok(/hears the page only once/.test(t) && /Ne güzel!/.test(t) && !/read the page text aloud once and ask/.test(t), "Nova sayfayı bir kez söyler, onaydan önce tekrarlamaz");
const t2 = T.hikayeTalimati({ ad: "Gülce", dil: "tr", baslik: "Mavi", sayfalar: ["Bir kedi varmış.", "Ay'a gitmiş."] });
ok(/THE STORY SO FAR/.test(t2) && /Page 2: Ay'a gitmiş\./.test(t2) && /Title: Mavi/.test(t2) && /what happens next/.test(t2), "yarım kitap: önceki sayfalar talimatta");
const ten = T.hikayeTalimati({ ad: "Mira", dil: "en" });
ok(/LANGUAGE: ENGLISH/.test(ten) && /A1-A2/.test(ten) && !/Gulje/.test(ten), "dil parametresi: İngilizce kip, başka ad");
ok(/LANGUAGE: TURKISH/.test(T.hikayeTalimati({ dil: "fr" })), "bilinmeyen dil Türkçeye düşer");
ok(T.hikayeTalimati({ sayfalar: Array(9).fill("x") }).split("\nPage ").length - 1 === 9, "yarım kitabın 9 sayfası da talimatta");
const ar = T.hikayeAraclari();
ok(ar.length === 3 && ar.every((x) => x.behavior === "NON_BLOCKING"), "araçlar NON_BLOCKING");
const sy = ar.find((x) => x.name === "sayfa_yaz");
ok(sy && sy.parameters.properties.no.type === "INTEGER" && sy.parameters.properties.metin.type === "STRING" && sy.parameters.required.join() === "no,metin", "sayfa_yaz şeması {no, metin}");
ok(T.hikayeNotu("basla", "tr", { ad: "Gülce" }).includes("Gülce") && /Turkish/.test(T.hikayeNotu("basla", "tr", {})), "açılış notu Türkçe ister");
ok(/2 pages/.test(T.hikayeNotu("devam", "tr", { n: 2 })), "devam notu sayfa sayısını söyler");
ok(/Hoşça kal/.test(T.hikayeNotu("veda", "tr")) && /Orada mısın/.test(T.hikayeNotu("sessiz", "tr")), "veda ve sessizlik notları Türkçe");
const dn = T.hikayeNotu("duzenledi", "tr", { no: 3, metin: 'Kedi "uçtu" $& $1' });
ok(/page 3/.test(dn) && /Kedi 'uçtu' \$& \$1/.test(dn), "elle değişiklik notu (tırnak, $ dizileri bozulmaz)");
ok(C.vedaMi("Harika bir hikâye oldu! Hoşça kal, Gülce!") && C.vedaMi("Görüşürüz!") && C.vedaMi("Hoşçakal") && !C.vedaMi("Kahramanın kim?"), "Türkçe veda tanınır");
ok(C.vedaMi("Goodbye, Gülce!") && !C.vedaMi("maybe"), "İngilizce veda bozulmadı");
ok(T.talimat({ ad: "Gülce" }).includes("practise English with her"), "sohbet talimatının güvenlik cümlesi değişmedi");

/* ---------------- resim bankası ---------------- */
const banka = JSON.parse(read("hikaye/content/resimler.json"));
const R = banka.resimler;
ok(banka.schema === 1 && Array.isArray(R), "resimler.json schema 1");
ok(R.length >= 150 && R.length <= 300, "resim sayısı 150-300 (" + R.length + ")");
const etiketIds = new Set(banka.etiketler.map((e) => e.id));
ok(etiketIds.size >= 8 && banka.etiketler.every((e) => e.ad), "Türkçe etiketler");
const gorulen = new Set();
let toplam = 0;
for (const x of R) {
  const w = "resim " + x.id;
  ok(/^\d{4}-\d{2}$/.test(x.id) && !gorulen.has(x.id), w + ": kimlik biçimi ve tekil"); gorulen.add(x.id);
  const b = join(root, "hikaye/resim", x.id + ".webp"), kk = join(root, "hikaye/resim/k", x.id + ".webp");
  ok(existsSync(b) && existsSync(kk), w + ": büyük ve küçük dosya var");
  if (existsSync(b)) { const s1 = statSync(b).size, s2 = existsSync(kk) ? statSync(kk).size : 0; toplam += s1 + s2; ok(s1 < 150000 && s2 < 30000, w + ": dosya boyutu makul"); }
  ok(x.w > 0 && x.w <= 640 && x.h > 0 && x.h <= 480, w + ": en çok 640x480");
  ok(typeof x.en === "string" && x.en.length >= 3, w + ": açıklama");
  ok(Array.isArray(x.etiket) && x.etiket.length && x.etiket.every((e) => etiketIds.has(e)), w + ": geçerli etiket");
  ok(Array.isArray(x.ara) && x.ara.length > 0, w + ": Türkçe arama sözcükleri");
  const k = x.kunye || {};
  ok(k.lisans === "CC BY 4.0" || k.lisans === "Public Domain", w + ": lisans CC BY 4.0 ya da kamu malı");
  ok(k.lisans !== "CC BY 4.0" || k.lisansUrl === "https://creativecommons.org/licenses/by/4.0/", w + ": lisans bağlantısı");
  ok(k.hikaye && /^https:\/\/storyweaver\.org\.in\/stories\//.test(k.url || "") && k.cizer, w + ": künye (hikâye, bağlantı, çizer)");
  ok(!/(angry|cry|crying|scold|blood|kill|dead|monster|gun|knife|naked|ghost|weapon)/i.test(x.en), w + ": açıklamada korkutucu/şiddet sözcüğü yok");
}
const dosyalar = readdirSync(join(root, "hikaye/resim")).filter((f) => f.endsWith(".webp"));
ok(dosyalar.length === R.length, "resim klasöründe kayıtsız dosya yok");
ok(toplam < 25 * 1024 * 1024, "resim bankası 25 MB altında (" + (toplam / 1048576).toFixed(1) + " MB)");
ok(read("scripts/hikaye-resim.py").includes("CC BY 4.0") && read("scripts/hikaye-resim.py").includes("Public Domain"), "kurulum betiği lisansı denetler");

/* ---------------- arama ---------------- */
ok(H.resimAra(R, "", "").length === R.length, "boş arama hepsi");
const kedi = H.resimAra(R, "kedi", "");
ok(kedi.length > 0 && kedi.every((x) => x.ara.includes("kedi") || x.ara.some((w) => w.startsWith("kedi")) || /cat/i.test(x.en)), "Türkçe arama: kedi");
ok(H.resimAra(R, "KEDİ", "").length === kedi.length && H.resimAra(R, "kedi", "").length === H.resimAra(R, "Kedı", "").length, "arama büyük/küçük ve Türkçe harf duyarsız");
ok(H.resimAra(R, "", "uzay").length > 0 && H.resimAra(R, "", "uzay").every((x) => x.etiket.includes("uzay")), "etiket süzgeci");
ok(H.resimAra(R, "roket", "").length > 0 && H.resimAra(R, "fil", "").length > 0 && H.resimAra(R, "deniz", "").length > 0, "roket, fil, deniz bulunur");
ok(H.resimAra(R, "zzzqqq", "").length === 0, "olmayan kelime");
ok(H.resimAra([{ id: "0001-01", en: "A cat", ara: ["kedi"], etiket: ["hayvan"] }], "cat", "").length === 1, "İngilizce açıklamada da arar");
const kun = H.kunyeler({ sayfalar: [{ resim: { tur: "banka", id: R[0].id } }, { resim: { tur: "banka", id: R[0].id } }, { resim: { tur: "cizim", anahtar: "a" } }, { resim: null }] }, R);
ok(kun.length === 1 && kun[0].cizer === R[0].kunye.cizer, "künye listesi tekrarsız, çizim künyesiz");

/* ---------------- veli özeti ---------------- */
const oz = H.ozet(kayit, "2026-12-12");
ok(oz.biten === 1 && oz.sayfa === 5 && oz.bugun === 1 && oz.son.baslik === "Mavi'nin Ay Yolculuğu" && oz.son.kapak.tur === "banka" && oz.novaDk === 5, "veli özeti");
ok(H.ozet(null, "2026-12-12").biten === 0 && H.ozet(null).son === null, "boş veli özeti");

/* ---------------- Nova çizsin (yapay zekâ resimleri) ---------------- */
{
  const kt = H.oku({ kitaplar: [{ id: "kai", baslik: "Mavi", dil: "tr", bitti: true, sayfalar: [
    { metin: "Bir", resim: null }, { metin: "İki", resim: { tur: "cizim", anahtar: "kai/2-a", ai: true } }, { metin: "Üç", resim: { tur: "banka", id: "0006-03" } },
    { metin: "Dört", resim: { tur: "cizim", anahtar: "kai/4-b", ai: true, eski: true } }, { metin: "Beş", resim: { tur: "cizim", anahtar: "kai/5-c" } }] }] }).kitaplar[0];
  ok(kt.sayfalar[1].resim.ai === true && !kt.sayfalar[1].resim.eski && kt.sayfalar[3].resim.eski === true && !("ai" in kt.sayfalar[4].resim), "AI resmi ve eski işareti kayıtta korunur");
  ok(H.oku({ kitaplar: [{ id: "k", sayfalar: [{ metin: "a", resim: { tur: "cizim", anahtar: "k/1-a", ai: "evet", eski: true } }] }] }).kitaplar[0].sayfalar[0].resim.ai === undefined, "ai yalnız true olabilir");
  ok(JSON.stringify(H.aiSirasi(kt)) === "[1,4]", "çizilecekler: resimsiz ve yazısı değişmiş AI sayfaları (elle çizim ve banka resmine dokunulmaz)");
  ok(JSON.stringify(H.aiReferans(kt, 1)) === '["kai/2-a"]' && JSON.stringify(H.aiReferans(kt, 4)) === '["kai/2-a"]', "referans: güncel AI resimleri (eski olan referans olmaz)");
  const kt2 = { sayfalar: [1, 2, 3, 4].map((i) => ({ metin: "s" + i, resim: { tur: "cizim", anahtar: "x/" + i, ai: true } })) };
  ok(JSON.stringify(H.aiReferans(kt2, 4)) === '["x/1","x/3"]' && H.aiReferans(kt2, 2).length === 1, "referans: kapak + bir önceki AI sayfası, en çok 2");
  const g = H.aiGovde(kt, 1, ["data:image/webp;base64,AAA", "javascript:x", "data:image/jpeg;base64,BBB", "data:image/png;base64,C"]);
  ok(Object.keys(g).sort().join() === "kitap,no,referans" && Object.keys(g.kitap).sort().join() === "baslik,dil,sayfalar", "Worker gövdesi: yalnız kitap metni, sayfa no, referans (serbest prompt yok)");
  ok(g.kitap.sayfalar.length === 5 && g.kitap.sayfalar[0] === "Bir" && g.no === 1 && g.referans.length === 2 && g.referans.every((r) => r.startsWith("data:image/")), "gövde: sayfa metinleri, en çok 2 resim referansı");
  ok(H.aiHata(200, { resim: "data:image/jpeg;base64,AA" }) === "", "başarılı yanıt");
  ok(/resim hakkın doldu/.test(H.aiHata(429, { hata: "resim-sinir" })) && /çizemedi/.test(H.aiHata(422, { hata: "engel" })) && /kendin çiz/.test(H.aiHata(422, {})), "sınır ve güvenlik engelinde nazik mesaj, elle çizim önerisi");
  ok(/İnternet/.test(H.aiHata(0, {})) && /giriş/.test(H.aiHata(401, {})) && /hazır değil/.test(H.aiHata(404, {})) && /yeniden dene/.test(H.aiHata(502, {})) && H.aiHata(200, {}) !== "", "ağ, giriş, eski Worker, sunucu hatası mesajları");
  ok(H.aiNotu(kt).includes("bazı resimler yapay zekâ") && H.aiNotu(kt2).includes("resimleri yapay zekâ") && H.aiNotu({ sayfalar: [{ metin: "a", resim: null }] }) === "", "künye notu: yapay zekâ ile üretildi");
  ok(/aiNotu/.test(read("hikaye/app.js")) && /yapay zekâ/.test(read("hikaye/app.js").match(/rafNot[\s\S]{0,200}/)[0]), "okuyucu künyesi ve raf notunda yapay zekâ notu");
  // yazı değişince AI resmi eski olur, kendiliğinden yeniden çizilmez
  const kk = { sayfalar: [{ metin: "Kedi uçtu.", kim: "nova", resim: { tur: "cizim", anahtar: "k/1-a", ai: true } }, { metin: "İki", kim: "ben", resim: { tur: "cizim", anahtar: "k/2-a" } }] };
  ok(H.sayfaYaz(kk, 1, "Kedi uçtu.", "ben").hata === "ayni" && !kk.sayfalar[0].resim.eski, "aynı yazı: işaret yok");
  H.sayfaYaz(kk, 1, "Kedi denize daldı.", "ben"); H.sayfaYaz(kk, 2, "İki kedi", "ben");
  ok(kk.sayfalar[0].resim.eski === true && kk.sayfalar[0].resim.anahtar === "k/1-a" && !kk.sayfalar[1].resim.eski, "yazısı değişen AI sayfası 'yeniden çiz' işareti alır, resim yerinde kalır; elle çizim işaretlenmez");
}

/* ---------------- düzenleme ---------------- */
{
  ok(H.soyadSil("Ayşe Yılmaz parka gitti.") === "Ayşe parka gitti." && H.soyadSil("Mavi Kedi ve Ayşe Teyze, Captain Nova") === "Mavi Kedi ve Ayşe Teyze, Captain Nova", "soyadı süzgeci (unvan ve masal sözcükleri kalır)");
  const W = await import("../konusma-worker/src/mantik.js");
  for (const t of ["Ayşe Yılmaz parka gitti.", "Ali Veli Can geldi", "Mavi Kedi ve Ayşe Teyze, Captain Nova ile", "Bir gün Elif Kaya ve Kral Aslan"]) ok(H.soyadSil(t) === W.adSoyadSil(t), "istemci ve Worker soyadı süzgeci aynı: " + t);
  const kd = { baslik: "Eski ad", sayfalar: [], guncel: 0 };
  ["Bir", "İki", "Üç", "Dört"].forEach((t, i) => H.sayfaYaz(kd, i + 1, t, "nova"));
  ok(H.baslikYaz(kd, "  “Yeni Ad”  ") && kd.baslik === "Yeni Ad" && !H.baslikYaz(kd, "   ") && kd.baslik === "Yeni Ad", "kitabın adı değişir (boş ad kabul edilmez)");
  ok(H.baslikYaz(kd, "x".repeat(200)) && kd.baslik.length <= H.BASLIK_UST + 1, "başlık uzunluk sınırı");
  H.sayfaYaz(kd, 2, "Komşusu Zeynep Demir geldi ve " + "çok ".repeat(100), "ben");
  ok(!/Demir/.test(kd.sayfalar[1].metin) && /Zeynep/.test(kd.sayfalar[1].metin) && kd.sayfalar[1].metin.length <= H.METIN_UST + 1, "düzenlenen yazıya soyadı süzgeci ve uzunluk sınırı");
  H.sayfaYaz(kd, 2, "Pamuk adında kedi", "ben");
  ok(kd.sayfalar[1].metin === "Pamuk adında kedi", "sayfadaki karakter adı değiştirilebilir");
  const r5 = H.sayfaYaz(kd, 5, "Beş", "ben");
  ok(r5.ok && r5.yeni && kd.sayfalar.length === 5, "sayfa eklenir (sona)");
  ok(H.sayfaTasi(kd, 5, -1) === 4 && kd.sayfalar[3].metin === "Beş" && kd.sayfalar[4].metin === "Dört", "sayfa öne alınır");
  ok(H.sayfaTasi(kd, 1, 1) === 2 && kd.sayfalar[0].metin === "Pamuk adında kedi" && kd.sayfalar[1].metin === "Bir", "sayfa arkaya alınır");
  ok(H.sayfaTasi(kd, 1, -1) === 0 && H.sayfaTasi(kd, 5, 1) === 0 && H.sayfaTasi(kd, 9, 1) === 0, "uçtaki ve olmayan sayfa taşınmaz");
  ok(H.sayfaSil(kd, 3) && kd.sayfalar.length === 4 && kd.sayfalar.map((x) => x.metin).join() === "Pamuk adında kedi,Bir,Beş,Dört", "sayfa silinir, sıra korunur");
  // kitap silme ve silinme işareti
  const ks = H.oku(null);
  const a = H.yeniKitap(ks, { simdi: 1765500000000 }), b = H.yeniKitap(ks, { simdi: 1765500001000 });
  ok(H.kitapSil(ks, a.id, 1765600000000) && ks.silinen.length === 1 && ks.silinen[0].id === a.id && ks.silinen[0].zaman === 1765600000000, "kitap silinince silinme işareti kalır");
  ok(!H.kitapSil(ks, "yok") && ks.silinen.length === 1, "olmayan kitap işaret bırakmaz");
  const geri = H.oku({ ...ks, kitaplar: ks.kitaplar.concat([{ ...a }]) });
  ok(!geri.kitaplar.some((x) => x.id === a.id) && geri.kitaplar.some((x) => x.id === b.id), "işaretli kitap eski kopyadan okunsa da görünmez");
  const cok = H.oku({ silinen: Array.from({ length: 300 }, (_, i) => ({ id: "s" + i, zaman: i })) });
  ok(cok.silinen.length === H.SILINEN_UST && cok.silinen[0].id === "s100", "en çok 200 silinme işareti (en yeniler)");
  ok(/cizimler/.test(read("hikaye/app.js")) && JSON.stringify(H.cizimler({ sayfalar: [{ resim: { tur: "cizim", anahtar: "a/1", ai: true } }, { resim: { tur: "banka", id: "0001-01" } }] })) === '["a/1"]', "AI resimleri de silinecek çizimler listesinde");
}

/* ---------------- bulut birleştirme (silinme işareti) ---------------- */
{
  const kitap = (id, guncel, extra) => ({ id, baslik: id, dil: "tr", olustu: guncel, guncel, bitti: true, sayfalar: [{ metin: "a", kim: "ben", resim: null }], kapak: null, ...extra });
  // A cihazı X'i sildi; B cihazında X duruyor ve B başka bir kitabı düzenledi (daha yeni)
  const A = { kitaplar: [kitap("Y", 10)], sessions: [{ date: "2026-12-10", time: "10:00", kitap: "X", tur: "bitti" }], silinen: [{ id: "X", zaman: 50 }], acik: null };
  const Bk = { kitaplar: [kitap("X", 20), kitap("Y", 60, { baslik: "Y yeni" }), kitap("Z", 70)], sessions: [{ date: "2026-12-10", time: "10:00", kitap: "X", tur: "bitti" }, { date: "2026-12-11", time: "09:00", kitap: "Z", tur: "bitti" }], acik: null };
  const m1 = JSON.parse(BL.hikayeBirlestir(JSON.stringify(Bk), JSON.stringify(A)));
  ok(!m1.kitaplar.some((k) => k.id === "X"), "silinen kitap başka cihazın eski kopyasından geri dirilmez");
  ok(m1.kitaplar.find((k) => k.id === "Y").baslik === "Y yeni" && m1.kitaplar.some((k) => k.id === "Z"), "iki cihazdaki değişiklikler kaybolmaz (daha yeni kitap kazanır)");
  ok(m1.silinen.length === 1 && m1.sessions.length === 2, "silinme işaretleri ve oturumlar birleşir (tekrarsız)");
  const m2 = JSON.parse(BL.hikayeBirlestir(JSON.stringify(A), JSON.stringify(Bk)));
  ok(JSON.stringify(m2.kitaplar.map((k) => k.id).sort()) === JSON.stringify(m1.kitaplar.map((k) => k.id).sort()), "birleştirme iki yönde aynı kitapları verir");
  ok(BL.hikayeBirlestir("bozuk{", JSON.stringify(A)) === JSON.stringify(A) && BL.hikayeBirlestir(JSON.stringify(A), "bozuk") === JSON.stringify(A), "bozuk taraf yok sayılır");
  const p = BL.birlestirPlan({ "gulce.hikaye": JSON.stringify(Bk), "gulce.stats": "x" }, { "gulce.hikaye": { json: JSON.stringify(A), guncel: 5 }, "gulce.stats": { json: "y", guncel: 5 } });
  ok(p["gulce.hikaye"] && p["gulce.hikaye"].yerelDegisti && p["gulce.hikaye"].gonder && !p["gulce.stats"], "eşitleme planı: hikâye kaydı birleştirilir, diğerleri eski kuralla");
  ok(Object.keys(BL.birlestirPlan({ "gulce.hikaye": "s" }, { "gulce.hikaye": { json: "s", guncel: 1 } })).length === 0, "aynı kayıt birleştirilmez");
  const silindi = H.oku(JSON.parse(BL.hikayeBirlestir(JSON.stringify(Bk), JSON.stringify(A))));
  ok(!H.veliKitaplari(silindi).some((k) => k.id === "X"), "silinen kitap veli ekranında da kaybolur");
  ok(/hikayeBirlestir/.test(read("shared/bulut.js")) && /birlestirPlan\(local, remote\)/.test(read("shared/bulut.js")), "bulut.js eşitlemede birleştirmeyi kullanır");
}

/* ---------------- veli ekranı kitapları ve resim belgeleri ---------------- */
{
  const v = { kitaplar: [
    { id: "t1", baslik: "Taslak", bitti: false, sayfalar: [{ metin: "a" }] },
    { id: "b1", baslik: "Biten", bitti: true, guncel: 5, bitisTarih: "2026-12-10", sayfalar: [{ metin: "a", resim: { tur: "cizim", anahtar: "b1/1-a", ai: true } }] },
    { id: "s1", baslik: "Silinen", bitti: true, guncel: 9, sayfalar: [{ metin: "a" }] }], silinen: [{ id: "s1", zaman: 10 }] };
  const vk = H.veliKitaplari(v);
  ok(vk.length === 1 && vk[0].id === "b1", "veli ekranında yalnız biten kitap: taslak ve silinen görünmez");
  ok(H.veliKitaplari(null).length === 0, "boş kayıt");
  const vapp = read("veli/app.js"), vhtml = read("veli/index.html");
  ok(/veliKitaplari/.test(vapp) && /id="kitapKart"/.test(vhtml) && /Gülce'nin kitapları/.test(vhtml) && /id="okur"/.test(vhtml), "veli ekranında 'Gülce'nin kitapları' kartı ve okuyucu");
  ok(/B\.hikayeResim\.al\(/.test(vapp) && /speechSynthesis/.test(vapp) && /okurSesli/.test(vhtml), "veli okuyucusu resimleri buluttan okur, sesli okur");
  const okurKod = vapp.slice(vapp.indexOf("function renderKitaplar"), vapp.indexOf("function renderDunya"));
  ok(okurKod.length > 100 && !/hikayeResim\.(yukle|sil)|kitapSil|sayfaSil|sayfaYaz|store\.set|confirm\(/.test(okurKod), "velide düzenleme ve silme yok");
  // resim belgesi
  ok(BL.RESIM_BELGE_UST === 150 * 1024, "resim belgesi en çok 150 KB (base64 dataURL)");
  ok(BL.hikayeResimId("k1abc/3-xyz") === "k1abc_3-xyz" && BL.hikayeResimId("../x/1-a") === null && BL.hikayeResimId("k1/a") === null && BL.hikayeResimId("k1/1-a/b") === null, "belge kimliği denetlenir (yol yok)");
  const veri = "data:image/webp;base64," + "A".repeat(1000);
  const f = BL.hikayeResimAlanlari("k1/1-a", veri, 123);
  ok(f && f.veri.stringValue === veri && f.kitap.stringValue === "k1" && f.guncel.integerValue === "123", "resim belgesi alanları");
  ok(BL.hikayeResimAlanlari("k1/1-a", "data:image/webp;base64," + "A".repeat(BL.RESIM_BELGE_UST), 1) === null, "sınırı aşan resim belgesi yazılmaz");
  ok(BL.hikayeResimAlanlari("k1/1-a", "data:text/html;base64,AAAA", 1) === null && BL.hikayeResimAlanlari("../k/1-a", veri, 1) === null, "resim olmayan veri ve geçersiz anahtar yazılmaz");
  ok(BL.hikayeResimOku({ fields: { veri: { stringValue: veri } } }) === veri && BL.hikayeResimOku({ fields: { veri: { stringValue: "javascript:x" } } }) === null && BL.hikayeResimOku(null) === null, "resim belgesi okuma denetlenir");
  ok(BL.RESIM_BELGE_UST * 1.1 < 1048576, "Firestore 1 MiB belge sınırının çok altında");
  const kural = read("firestore.rules");
  ok(/match \/hub\/gulce\/\{document=\*\*\}/.test(kural) && /allow write: if request\.auth != null\s*&& request\.auth\.token\.email == "gulce\.evren@example\.com"/.test(kural), "kural değişmedi: hub/gulce/** veli okur, yalnız Gülce yazar (hikayeResim de bu kuralda)");
  const bjs = read("shared/bulut.js");
  ok(/yukle: function[\s\S]{0,200}if \(!active\(\)/.test(bjs) && /sil: function \(anahtar\) \{[\s\S]{0,150}if \(!active\(\)/.test(bjs), "resim belgesini yalnız Gülce profili yazar ve siler");
}

/* ---------------- sayfa düzeni ---------------- */
const app = read("hikaye/app.js"), html = read("hikaye/index.html"), css = read("hikaye/style.css");
for (const f of ["../shared/bulut.js", "../shared/gulce.js", "../konusma/canli.js", "../konusma/talimat.js", "../konusma/oturum.js", "logic.js", "depo.js", "cizim.js", "app.js"]) ok(html.includes('src="' + f + '"'), "index.html betik: " + f);
ok(html.indexOf("../shared/bulut.js") < html.indexOf("../shared/gulce.js"), "bulut.js gulce.js'ten önce");
ok(/id="raf" class="screen fit on"/.test(html) && /id="atolye" class="screen fit"/.test(html) && /id="okuyucu" class="screen fit"/.test(html), "üç ekran kaydırmadan sığar (screen fit)");
ok(/<canvas id="tuval"/.test(html) && /touch-action: none/.test(css), "çizim tuvali dokunmayla kaymaz");
ok(/orientation: portrait/.test(css), "dikey düzen");
ok(/T\.hikayeTalimati/.test(app) && /T\.hikayeAraclari\(\)/.test(app) && /H\.aracIsle/.test(app), "atölye talimatı ve araçları kullanır");
ok(/"tr-TR"/.test(app) && /speechSynthesis/.test(app), "sesli oku: cihazın Türkçe sesi");
ok(/novaEngeli/.test(app) && /girisVar/.test(app) && /onLine === false/.test(app) && /izinKapali/.test(app) && /SURE_DOLDU/.test(app), "Nova gelemezse nedeni söylenir");
ok(!/analizGonder/.test(app), "hikâye dökümü analize gönderilmez");
ok(/H\.bulutSigdir/.test(app), "kayıt bulut sınırına sığdırılır");
ok(/GulceHikayeDepo/.test(app) && /indexedDB/.test(read("hikaye/depo.js")), "çizimler IndexedDB'de");
ok(!/generativelanguage|imagen|dall-?e|stability|x-goog-api-key/i.test(app + read("hikaye/cizim.js") + read("hikaye/depo.js")), "istemci yapay zekâ servisine doğrudan gitmez (anahtar yok)");
ok(/WORKER \+ "\/resim"/.test(app) && /H\.aiGovde\(/.test(app) && /Authorization: "Bearer "/.test(app), "resimler Worker /resim ucundan, Firebase kimliğiyle");
ok(/kucult\(x\.j\.resim, 768, 576, RESIM_UST\)/.test(app), "gelen resim 768x576'ya ve belge sınırına küçültülür");
ok(/H\.kapakAyarla\(k, x\)/.test(app) && /H\.KAPAK_UST/.test(app), "AI kapak kopyası kapak sınırına uyar");
ok(!/confirm\("Sayfa " \+ no/.test(app) && /function onay\(/.test(app) && /kitabiSil/.test(app), "sayfa ve kitap silme uygulama içi onay penceresiyle");
ok(/H\.kitapSil\(data, k\.id\)/.test(app) && /H\.cizimler\(k\)\.forEach\(function \(a\) \{ geriTemizle\(a\); Depo\.sil\(a\); buluttanSil\(a\)/.test(app), "kitap silinince resimleri cihazdan ve buluttan silinir");
ok(/kitap-duzenle/.test(app) && /min-height: 48px/.test(css), "rafta her kitapta büyük ✎ Düzenle düğmesi");
ok(/bulutDenklestir/.test(app) && /B\.hikayeResim\.liste\(\)/.test(app), "açılışta bulut resim denkleştirmesi");
ok(/G\.KID === G\.DEFAULT_KID && G\.NS === ""/.test(app), "bulut resimleri yalnız Gülce'nin kendi kaydında (veli ve ?ad= yazmaz)");
for (const id of ["aiBtn", "aiHepsiBtn", "aiKatman", "aiDurum", "aiDur", "aiTamam", "eskiNot", "oneBtn", "arkayaBtn", "kitapSilBtn", "onayKatman", "onayEvet", "onayHayir", "okuDuzenle", "partyCiz", "yeniBtn", "rafListe", "baslikGir", "novaBtn", "resimSecBtn", "cizBtn", "degistirBtn", "metinGir", "sekmeler", "bitirBtn", "okuGeri", "okuIleri", "sesliBtn", "araGir", "cipler", "izgara", "renkler", "kalinliklar", "silgiBtn", "geriAlBtn", "cizimBitti"]) {
  ok(html.includes('id="' + id + '"'), "index.html öğe: " + id);
}
const cz = read("hikaye/cizim.js");
ok(/geriAl/.test(cz) && /silgi/.test(cz) && /kalinlik/.test(cz), "tuval: geri al, silgi, kalınlık");
ok((app.match(/"#[0-9A-F]{6}"/g) || []).length >= 8, "en az 8 renk");

/* ---------------- modül, servis çalışanı, veli ---------------- */
const mods = JSON.parse(read("modules.json"));
const m = mods.subjects.flatMap((s) => s.modules).find((x) => x.id === "hikaye");
ok(m && !m.soon && m.href === "hikaye/" && m.progressKey === "gulce.hikaye" && m.image === "img/moduller/hikaye.webp" && m.daily === false, "modules.json: hikaye kartı açık");
const sw = read("sw.js");
for (const f of ["hikaye/", "hikaye/index.html", "hikaye/app.js", "hikaye/logic.js", "hikaye/depo.js", "hikaye/cizim.js", "hikaye/style.css", "hikaye/content/resimler.json"]) ok(sw.includes('"' + f + '"'), "sw.js SHELL: " + f);
ok(!/"hikaye\/resim\//.test(sw), "resim bankası SHELL'de değil");
ok(/\\\/hikaye\\\/resim\\\//.test(sw), "resim bankası çalışma anında önbelleğe girer");
ok(/^\/\*[\s\S]*?\*\/\s*var VERSION =/.test(sw), "sw.js baş yorumu tek parça");
ok(/var VERSION = "gulce-v(\d+)"/.test(sw) && Number(sw.match(/var VERSION = "gulce-v(\d+)"/)[1]) >= 50, "sw.js sürümü artırıldı");
ok(!/mp3/.test(sw), "sw.js'te mp3 yok");
const veli = read("veli/app.js"), veliHtml = read("veli/index.html");
ok(/renderHikaye/.test(veli) && /id="hikaye"/.test(veliHtml) && veliHtml.includes('src="../hikaye/logic.js"'), "veli ekranı Hikâyeler kartı");
ok(/"gulce\.hikaye"/.test(veli), "veli ekranı gulce.hikaye'yi okur");
ok(read("README.md").includes("Hikâye atölyesi (`hikaye/`)"), "README bölümü");
{ /* Uzay Yolculuğu yakıtı: biten kitap ya da ≥1 dk Nova oturumu sayılır, kısa oturum sayılmaz */
  const Y = req("../yolculuk/logic.js");
  const g = Y.gunlukYakit(["gulce.hikaye"], { "gulce.hikaye": { sessions: [
    { date: "2026-12-10", tur: "nova", nova: true, secs: 20 }, { date: "2026-12-11", tur: "nova", nova: true, secs: 90 }, { date: "2026-12-12", tur: "bitti" }] } });
  ok(!g["2026-12-10"] && g["2026-12-11"] && g["2026-12-12"], "yolculuk yakıtı hikâye oturumlarını doğru sayar");
}
ok(read(".github/workflows/kontrol.yml").includes("node scripts/test-hikaye.mjs"), "CI test-hikaye çalıştırır");
// Arka planda çizim (Nova sayfa yazdıkça)
{
  const ar = app.slice(app.indexOf("function aracCagrisi"), app.indexOf("function bitisDenetle"));
  ok(/e\.tur === "sayfa"[\s\S]*arkaPlanla\(kitap, e\.no\)/.test(ar), "sayfa_yaz arka plan çizimini planlar");
  ok(/e\.tur === "bitti"[\s\S]*arkaKalan\(kitap\)/.test(ar), "hikaye_bitti kalan sayfaları kuyruğa alır");
  ok(/var ARKA_BEKLE = \d{4,5};/.test(app), "arka plan bekleme süresi tanımlı");
  ok(/function taze\(k\)/.test(app) && /k = taze\(k\); if \(!k\) return \{\};/.test(app), "çizim sonrası güncel kitap nesnesi alınır (renderRaf yeniden okur)");
  ok(/arka\.kuyruk\.push\(\{ id: k\.id, no: sno \}\)/.test(app), "kuyruk kitap kimliği tutar");
  ok(/if \(eski && !eski\.ai\) return \{\};/.test(app), "elle çizilen/seçilen resme dokunulmaz");
  ok(/if \(arka\.calisan \|\| aiIs\)/.test(app), "pencereli çizim sürerken arka plan bekler");
  ok(/setTimeout\(arkaYurut, 0\)/.test(app), "pencere kapanınca arka plan sürer");
  ok(html.includes('id="arkaDurum"') && css.includes(".arka-durum"), "arka plan durum notu var");
  ok(!/function arkaYurut[\s\S]{0,800}K\.bitir/.test(app), "arka plan çizimi Nova oturumunu kapatmaz");
}

/* ---------------- resmi değiştir (biten AI resmine "şurasını değiştir") ---------------- */
{
  const ai = (a) => ({ tur: "cizim", anahtar: a, ai: true });
  const kd = { baslik: "Mavi", dil: "tr", sayfalar: [
    { metin: "s1", resim: ai("d/1") }, { metin: "s2", resim: { tur: "banka", id: "0006-03" } }, { metin: "s3", resim: ai("d/3") },
    { metin: "s4", resim: { tur: "cizim", anahtar: "d/4" } }, { metin: "s5", resim: { ...ai("d/5"), eski: true } }, { metin: "s6", resim: ai("d/6") }] };
  ok(H.duzeltilebilir(kd.sayfalar[0]) && H.duzeltilebilir(kd.sayfalar[4]), "AI resmi değiştirilebilir");
  ok(!H.duzeltilebilir(kd.sayfalar[1]) && !H.duzeltilebilir(kd.sayfalar[3]) && !H.duzeltilebilir({ metin: "x", resim: null }) && !H.duzeltilebilir(null), "elle çizilen ve bankadan seçilen resimde düğme yok");
  ok(JSON.stringify(H.aiKomsular(kd, 3)) === '["d/1","d/6"]', "komşular: önceki ve sonraki güncel AI resmi (eski ve elle çizim atlanır)");
  ok(JSON.stringify(H.aiKomsular(kd, 1)) === '["d/3","d/6"]', "ilk sayfada komşular sonraki iki AI sayfası");
  ok(JSON.stringify(H.aiKomsular(kd, 6)) === '["d/3","d/1"]', "son sayfada komşular önceki iki AI sayfası (yakından uzağa)");
  ok(H.aiKomsular({ sayfalar: [{ metin: "a", resim: ai("t/1") }] }, 1).length === 0 && H.aiKomsular(null, 1).length === 0, "tek sayfada komşu yok");
  const g = H.aiGovde(kd, 3, ["data:image/webp;base64,K1", "data:image/webp;base64,K2"], { istek: "  Kedi turuncu olsun, Ayşe Yılmaz gülsün https://x.example  ", resim: "data:image/webp;base64,ESKI" });
  ok(g.no === 3 && g.referans.length === 2 && g.duzelt.resim === "data:image/webp;base64,ESKI", "düzelt gövdesi: düzeltilecek resim ve komşular");
  ok(g.duzelt.istek === "Kedi turuncu olsun, Ayşe gülsün …" && !("prompt" in g), "düzelt isteği: metin ve soyadı süzgeci, serbest prompt alanı yok");
  ok(H.aiGovde(kd, 3, [], { istek: "a".repeat(400), resim: "javascript:x" }).duzelt.istek.length <= H.DUZELT_UST && H.aiGovde(kd, 3, [], { istek: "x", resim: "javascript:x" }).duzelt.resim === "", "istek en çok 200 karakter, resim yalnız dataURL");
  ok(!("duzelt" in H.aiGovde(kd, 3, [])), "duzelt yoksa gövde eskisi gibi");
  {
    const r1 = { tur: "cizim", anahtar: "a", ai: true }, i1 = H.istekEkle(r1, "gece olsun"), i2 = H.istekEkle({ istekler: i1 }, "şapka tak");
    ok(JSON.stringify(i2) === '["gece olsun","şapka tak"]' && JSON.stringify(H.istekGeri({ istekler: i2 })) === '["gece olsun"]', "resme yapılan istekler birikir, eskisine dönünce sonuncusu düşer");
    ok(H.istekEkle({ istekler: Array(20).fill("x") }, "son").length === 8, "en çok 8 istek saklanır");
    const kk = JSON.parse(JSON.stringify(kd)); H.resimKoy(kk, 1, { ...r1, istekler: i2 });
    ok(JSON.stringify(kk.sayfalar[0].resim.istekler) === JSON.stringify(i2), "istekler kayıtta kalır");
    H.resimKoy(kk, 1, r1); ok(!("istekler" in kk.sayfalar[0].resim), "resim baştan çizilince istekler sıfırlanır");
    const kun = { v: '{"karakterler":[]}', i: "a".repeat(64) }, kb = JSON.parse(JSON.stringify(kd));
    ok(!("kunye" in H.aiGovde(kb, 3, [])) && H.kunyeKoy(kb, kun) && H.aiGovde(kb, 3, []).kunye.i === kun.i && !H.kunyeKoy(kb, { v: "x", i: "kisa" }) && kb.kunye.v === kun.v, "künye kitapta saklanır ve her resim isteğiyle gider");
    ok(H.oku({ kitaplar: [{ ...kb, id: "k1" }] }).kitaplar[0].kunye.v === kun.v, "künye kayıttan okununca korunur");
    ok(H.aiGovde(kd, 3, [], { istek: "x", resim: "", onceki: i2 }).duzelt.onceki.length === 2, "önceki istekler gövdeye girer");
  }
  {
    const ai = (a) => ({ metin: "x", kim: "ben", resim: { tur: "cizim", anahtar: a, ai: true } }), kt = { sayfalar: [ai("a"), ai("b"), { metin: "x", resim: { tur: "cizim", anahtar: "c" } }, ai("d"), ai("e")] };
    kt.sayfalar[3].resim.eski = true;
    ok(JSON.stringify(H.esitIsaretle(kt, 1, { kimler: ["the boy"], sayfalar: [1, 2, 3, 4, 5, 9] }, "a2")) === "[2,5]" && JSON.stringify(H.esitSirasi(kt)) === "[2,5]", "görünüm değişince yalnız öbür güncel AI sayfaları sıraya girer (elle çizilen ve yazısı değişen hariç)");
    H.esitIsaretle(kt, 1, { kimler: ["the boy", "the dog"], sayfalar: [2] }, "a3");
    ok(JSON.stringify(kt.sayfalar[1].resim.esit) === '{"kimler":["the boy","the dog"],"ref":"a3"}' && H.esitIsaretle(kt, 1, undefined, "a").length === 0, "bekleyen karakterler birleşir, esitle yoksa sayfa işaretlenmez");
    const kay = H.oku({ kitaplar: [{ id: "k", sayfalar: kt.sayfalar }] }); ok(H.esitSirasi(kay.kitaplar[0]).length === 2, "bekleyen sayfalar kayıtta kalır (uygulama kapanırsa sürer)");
    ok(JSON.stringify(H.aiGovde(kd, 3, [], { esitle: ["the boy"], resim: "data:image/webp;base64,E" }).duzelt) === '{"esitle":["the boy"],"resim":"data:image/webp;base64,E"}', "eşitleme gövdesinde serbest istek yok");
  }
  ok(H.aiHata(422, { hata: "istek-uygun-degil" }, true) === "Bu isteği çizemem, başka bir şey deneyelim mi?" && H.aiHata(422, { hata: "engel" }, true) === H.UYGUN_DEGIL, "uygun olmayan istekte nazik mesaj");
  ok(/resim hakkın doldu/.test(H.aiHata(429, { hata: "resim-sinir" }, true)) && /İnternet/.test(H.aiHata(0, {}, true)) && /giriş/.test(H.aiHata(401, {}, true)), "düzeltmede ağ, giriş ve sınır mesajları aynı");
  ok(/çizemedi/.test(H.aiHata(422, { hata: "engel" })), "düzelt dışında güvenlik mesajı değişmedi");
  ok(JSON.stringify(H.DUZELT_CIP) === JSON.stringify(["Renkleri değiştir", "Arkaya bir şey ekle", "Gülümsesin", "Gece olsun", "Daha büyük çiz"]) && H.DUZELT_BASKA.length >= 3, "öneri çipleri");
  const app = read("hikaye/app.js"), html = read("hikaye/index.html"), css = read("hikaye/style.css");
  for (const id of ["resimDegistirBtn", "duzeltKatman", "duzeltOnizleme", "duzeltGir", "duzeltMic", "duzeltCipler", "duzeltDurum", "duzeltGeri", "duzeltBtn", "duzeltKapat"]) ok(html.includes('id="' + id + '"'), "index.html öğe: " + id);
  ok(html.includes('placeholder="Neyi değiştirelim? Örn: Kedi turuncu olsun"') && html.includes("✨ Değiştir") && html.includes("↩️ Eskisine dön") && html.includes("✏️ Resmi değiştir"), "panel yazıları");
  ok(html.includes('src="../shared/mic.js"') && /GulceMic\.create\(\$\("duzeltMic"\)/.test(app) && /lang: "tr-TR"/.test(app) && /GulceMic\.supported\) \$\("duzeltMic"\)\.hidden = true/.test(app), "🎤 Türkçe konuşma tanıma (yoksa gizli)");
  ok(/H\.aiGovde\(k, sno, refs\.filter\(Boolean\), \{ istek: istek, resim: eskiVeri, onceki: onceki \}\)/.test(app) && /H\.aiKomsular\(k, sno\)/.test(app), "düzelt: mevcut resim ve komşu AI sayfaları gönderilir");
  ok(/🖌️ Nova değiştiriyor…/.test(app) && /function duzeltKilit\(on\)/.test(app), "çizim sürerken durum yazısı, düğmeler kilitli");
  ok(/H\.duzeltilebilir\(s\)/.test(app) && /duzelt-oku/.test(app), "okuyucuda ve atölyede yalnız AI resminde düğme");
  ok(/Depo\.koy\(geriAnahtari\(anahtar\), eskiAnahtar\)/.test(app) && /function duzeltGeriAl/.test(app) && /function geriTemizle/.test(app), "eskisine dön: tek adım, eski resim cihazda");
  ok((app.match(/geriTemizle\(/g) || []).length >= 7, "resim atılan her yerde geri kaydı da temizlenir");
  ok(/bulutaKoy\(anahtar, v\);/.test(app.slice(app.indexOf("function resimDegistir"), app.indexOf("function esitPlanla"))) && /resimDegistir\(k, sno, v, istek\)[\s\S]{0,900}kapakYenile\(k\)/.test(app.slice(app.indexOf("function duzeltGonder"))), "yeni resim buluta ve kapağa (1. sayfa)");
  ok(/buluttanSil\(eskiAnahtar\)/.test(app) && /bulutaKoy\(onceki, v\)/.test(app), "veli buluttaki güncel resmi görür (eski belge silinir, geri dönünce yeniden yüklenir)");
  ok(/s\.resim\.anahtar !== eskiAnahtar/.test(app), "çizim sürerken sayfa değiştiyse yeni resim konmaz");
  ok(css.includes(".duzelt-kutu") && /\.duzelt-cipler \{ flex-wrap: wrap/.test(css), "panel düzeni (çipler sarılır, kırpılmaz)");
  ok(/hikaye-duzelt/.test(read("scripts/sigma-denetim.mjs")), "sığma denetiminde panel senaryosu");
}

if (fails) { console.error(fails + " / " + checks + " denetim başarısız"); process.exit(1); }
console.log("Hikâye atölyesi: " + checks + " denetim geçti (" + R.length + " resim, " + (toplam / 1048576).toFixed(1) + " MB)");
