// Ortak üst geri düğmesi (shared/geri.js): her bölüm sayfası yükler, iç ekranların geri adları tanımlı,
// eski iç geri düğmeleri kaldırıldı, bölümler kendi history.pushState/popstate'ini kullanmıyor,
// geçmiş mantığı (düğme = Android geri tuşu) sahte history ile denetlenir.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, n = 0;
function ok(c, m) { n++; if (!c) { fail++; console.error("HATA: " + m); } }
const oku = (p) => readFileSync(join(root, p), "utf8");

/* Bölüm → iç ekranlar ve geri düğmesinin adı. Boş liste: bölümde iç ekran yok (yalnız Ana sayfa). */
const EKRANLAR = {
  bilsem: [["quiz", "Deneme menüsü"], ["done", "Deneme menüsü"]],
  bolme: [["quiz", "Bölme Atölyesi"], ["done", "Bölme Atölyesi"]],
  carpim: [["gamePlay", "Oyun menüsü"], ["gameDone", "Oyun menüsü"]],
  dersler: [["ders", "Dersler"], ["deney", "Ders"]],
  dunya: [["oyun", "Dünya Kâşifi"], ["bitti", "Dünya Kâşifi"], ["pasaport", "Dünya Kâşifi"], ["kesfet", "Dünya Kâşifi"]],
  duygu: [["etkinlik", "Duygu Pusulası"], ["nefes", "Duygu Pusulası"], ["kelimeler", "Duygu Pusulası"]],
  hikaye: [["atolye", "Kitap rafı"], ["okuyucu", "Kitap rafı"]],
  ingilizce: [["quiz", "İngilizce"], ["done", "İngilizce"]],
  kelime: [["quiz", "Kelime Kâşifi"], ["done", "Kelime Kâşifi"]],
  konusma: [],
  okuma: [["reader", "Kitap rafı"]],
  piyano: [["serbest", "Piyano Stüdyosu"], ["notaSec", "Piyano Stüdyosu"], ["nota", "Kademeler"], ["kSoru", "Kulak eğitimi"],
    ["metronom", "Ritim"], ["sarki", "Şarkılar"]],
  rover: [["oyun", "Seviyeler"]],
  sekil: [["liste", "Şekil Atölyesi"], ["oyun", " listesi"]],
  ses: [["quiz", "Ses oyunları"], ["done", "Ses oyunları"]],
  veli: [["okur", "Veli ekranı"]],
  yarisma: [["kurulum", "Oyun seçimi"], ["davet", "Oyun ayarları"], ["soru", "Oyun ayarları"], ["son", "Oyun ayarları"]],
  yolculuk: []
};
const KAYNAK = { carpim: "carpim/app.html" };

for (const [m, ekr] of Object.entries(EKRANLAR)) {
  const sayfa = m + "/index.html";
  ok(existsSync(join(root, sayfa)), sayfa + " var");
  const html = oku(sayfa);
  ok(html.includes('<script src="../shared/geri.js"></script>'), sayfa + ": shared/geri.js yüklenmeli");
  const js = KAYNAK[m] ? oku(KAYNAK[m]) : oku(m + "/app.js");
  if (!ekr.length) continue;
  ok(/GulceGeri/.test(js), m + ": GulceGeri kullanılmalı");
  for (const [id, ad] of ekr) {
    ok(html.includes('id="' + id + '"'), m + ": iç ekran #" + id + " sayfada");
    ok(js.includes(ad + '"'), m + ": #" + id + " için geri adı \"" + ad.trim() + "\" tanımlı");
    ok(ad.trim().length <= 20, m + ": geri adı kısa (" + ad + ")");
  }
}
ok(oku("scripts/build-carpim.mjs").includes('<script src="../shared/geri.js"></script>'), "build-carpim: başlıkta shared/geri.js");

/* Eski iç geri düğmeleri kaldırıldı (aynı işi yapan ikinci düğme yok) */
const KALKAN = {
  bilsem: ["quitBtn", "backBtn"], bolme: ["quitBtn", "backBtn"], ingilizce: ["backBtn"], kelime: ["pauseBtn", "backBtn"], ses: ["pauseBtn", "backBtn"],
  dersler: ["geriBtn", "deneyGeri", "listeBtn"], dunya: ["araBtn", "donBtn", "pasGeri"], duygu: ["etkinlikGeri", "nefesGeri", "kelimeGeri", "bitisMenu"],
  hikaye: ["rafaBtn", "okuRafBtn", "partyRaf"], okuma: ["backBtn", "shelfBtn"], piyano: ["geriBtn"], rover: ["geriBtn"],
  sekil: ["listeGeri", "oyunGeri", "partyListe"], carpim: ["quitBtn"], veli: ["okurKapat"], yarisma: ["modDegis"]
};
for (const [m, ids] of Object.entries(KALKAN)) {
  const html = oku(m + "/index.html"), js = KAYNAK[m] ? oku(KAYNAK[m]) : oku(m + "/app.js");
  for (const id of ids) {
    ok(!html.includes('id="' + id + '"'), m + ": eski iç geri düğmesi #" + id + " kaldırılmalı");
    ok(!js.includes('$("' + id + '")'), m + ": app.js eski #" + id + " düğmesine bağlanmamalı");
  }
}
const html = (m) => oku(m + "/index.html");
for (const m of Object.keys(EKRANLAR)) ok(!/>\s*‹ (Raf|Liste|Atölye|Pusula|Dersler|Derse|Geri|Stüdyo|Kademeler|Seviyeler)\b/.test(html(m).replace(/<!--[\s\S]*?-->/g, "")), m + ": sayfada \"‹ Ad\" yazılı ikinci geri düğmesi kalmamalı");

/* Bölümler geçmişi kendileri yönetmiyor: tek yer shared/geri.js (çift kayıt ve döngü olmasın) */
for (const m of Object.keys(EKRANLAR)) {
  const js = KAYNAK[m] ? oku(KAYNAK[m]) : oku(m + "/app.js");
  ok(!/history\.(pushState|replaceState|back|go)\(/.test(js) && !/"popstate"/.test(js), m + ": history ve popstate yalnız shared/geri.js'te");
}

/* sw.js */
const sw = oku("sw.js");
ok(sw.includes('"shared/geri.js"'), "sw.js SHELL shared/geri.js içermeli");
ok(sw.indexOf("*/") > sw.indexOf("shared/geri.js") && !/mp3/.test(sw), "sw.js başlık yorumu geri.js'i anlatır, yorum erken kapanmaz");

/* ---------- geçmiş mantığı: sahte tarayıcı ---------- */
function ortam() {
  const yigin = [{ state: null }];
  let konum = 0;
  const dinle = {};
  const olay = [];
  const history = {
    get state() { return yigin[konum].state; },
    pushState(s) { yigin.splice(konum + 1); yigin.push({ state: s }); konum++; },
    replaceState(s) { yigin[konum].state = s; },
    go(d) { const k = Math.max(0, Math.min(yigin.length - 1, konum + d)); if (k !== konum) { konum = k; olay.push("popstate"); } },
    back() { this.go(-1); }
  };
  const el = (tag) => ({
    tag, hidden: false, children: [], attrs: {}, textContent: "", id: "", className: "", type: "",
    _dinle: {}, addEventListener(t, f) { this._dinle[t] = f; }, appendChild(c) { this.children.push(c); return c; },
    setAttribute(k, v) { this.attrs[k] = v; }, parentNode: null
  });
  const bar = el("header"), ev = el("a"); ev.id = "homeLink";
  bar.insertBefore = (c, ref) => { bar.children.splice(bar.children.indexOf(ref), 0, c); c.parentNode = bar; };
  bar.children.push(ev); ev.parentNode = bar;
  const body = el("body"); body.classList = { _s: new Set(), toggle(c, v) { v ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } };
  const document = {
    readyState: "complete", head: el("head"), body,
    getElementById: (id) => (id === "homeLink" ? ev : null), querySelector: () => null, createElement: el, addEventListener() {}
  };
  const ctx = { document, history, addEventListener: (t, f) => { dinle[t] = f; }, setTimeout: (f) => f(), Math, String };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(oku("shared/geri.js"), ctx);
  /* tarayıcı olayları zaman uyumsuz: bekleyen popstate'leri sırayla dağıt */
  const dagit = () => { while (olay.length) { olay.shift(); dinle.popstate && dinle.popstate({ state: history.state }); } };
  return { G: ctx.GulceGeri, history, bar, ev, body, dagit, uzunluk: () => yigin.length, konum: () => konum, androidGeri: () => { history.back(); dagit(); } };
}
{
  const o = ortam(), G = o.G;
  const btn = o.bar.children[0];
  ok(btn && btn.id === "ustGeri" && o.bar.children[1] === o.ev, "düğme Ana sayfa'nın hemen solunda");
  ok(btn.hidden === true, "ilk ekranda düğme gizli");
  let ekran = "menu";
  const listeyeDon = () => { ekran = "liste"; G.ayarla("Şekil Atölyesi", menuyeDon, 1); };
  const menuyeDon = () => { ekran = "menu"; G.ayarla(null); };
  // menü → liste → oyun
  ekran = "liste"; G.ayarla("Şekil Atölyesi", menuyeDon, 1); o.dagit();
  ok(!btn.hidden && btn.children[1].textContent === "Şekil Atölyesi" && o.konum() === 1, "liste: düğme görünür, 1 kayıt");
  ok(o.body.classList.contains("geri-acik"), "body.geri-acik");
  ekran = "oyun"; G.ayarla("Tangram listesi", listeyeDon, 2); o.dagit();
  ok(btn.children[1].textContent === "Tangram listesi" && o.konum() === 2, "oyun: 2 kayıt");
  // sonraki bulmaca aynı katta: yeni kayıt yok
  G.ayarla("Tangram listesi", listeyeDon, 2); o.dagit();
  ok(o.konum() === 2 && o.uzunluk() === 3, "aynı katta ekran değişimi kayıt eklemez");
  // düğmeye bas → listeye
  btn._dinle.click(); o.dagit();
  ok(ekran === "liste" && o.konum() === 1 && btn.children[1].textContent === "Şekil Atölyesi", "düğme: oyundan listeye, kayıt düştü");
  // Android geri → menü
  o.androidGeri();
  ok(ekran === "menu" && o.konum() === 0 && btn.hidden, "Android geri: listeden menüye, düğme gizli, kayıt kalmadı");
  ok(!o.body.classList.contains("geri-acik"), "ilk ekranda body.geri-acik yok");
  // bir daha Android geri: bölümde kayıt yok, tarayıcı sayfadan çıkar (sahte yığında konum 0'da kalır)
  ok(o.history.state === null, "ilk ekranda geçmiş durumu boş: Android geri sayfadan çıkar");
}
{
  // menüden doğrudan derin ekrana, sonra uygulama içi düğmeyle (ör. "Sonraki" son bulmacada) ilk ekrana atlama
  const o = ortam(), G = o.G;
  G.ayarla("Tangram listesi", () => {}, 2); o.dagit();
  ok(o.konum() === 2, "0 → 2: iki kayıt");
  G.ayarla(null); o.dagit();
  ok(o.konum() === 0 && o.history.state === null, "2 → 0: kayıtlar düşer (döngü yok)");
  G.ayarla("Dersler", () => {}, 1); G.ayarla(null); G.ayarla("Dersler", () => {}, 1); o.dagit();
  ok(o.konum() === 1 && o.uzunluk() === 2, "art arda aç/kapa/aç: tek kayıt, çift kayıt yok");
}
{
  // onay sorusuna "hayır": ekran değişmez, kayıt geri konur (bir sonraki geri yine sorar)
  const o = ortam(), G = o.G;
  let sor = 0;
  G.ayarla("Deneme menüsü", () => { sor++; }, 1); o.dagit();
  o.androidGeri();
  ok(sor === 1 && o.konum() === 1 && o.G.acik(), "onay reddi: kayıt geri kondu, düğme duruyor");
  o.androidGeri();
  ok(sor === 2, "ikinci geri yine sorar");
}
{
  // uzun ad kısaltılır
  const o = ortam(), G = o.G;
  G.ayarla("Captain Nova Konuşma Atölyesi", () => {}, 1);
  const t = o.bar.children[0].children[1].textContent;
  ok(t.length <= 20 && t.endsWith("…"), "uzun ad kısaltılır: " + t);
}

/* Görünüş: dokunma hedefi ≥44 px, Ana sayfa ile aynı yükseklik (başlık satırı yükselmez) */
const gs = oku("shared/geri.js");
ok(/height: 48px; min-height: 44px/.test(gs) && /\.home \{[^}]*height: 48px/.test(oku("shared/ui.css")), "düğme 48 px (Ana sayfa ile aynı), en az 44 px");
ok(/flex: 0 1 auto; min-width: 0; max-width: 34vw/.test(gs), "düğme küçülebilir, satırı taşırmaz");

console.log(fail ? "test-geri: " + fail + "/" + n + " HATA" : "test-geri: " + n + " kontrol geçti");
process.exit(fail ? 1 : 0);
