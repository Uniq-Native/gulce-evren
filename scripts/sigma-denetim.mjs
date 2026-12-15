// Ekrana sığma denetimi (elle çalıştırılır, CI'da yok): başsız Chrome ile bölümleri verilen görünür alanlarda açar,
// her ekranda sayfanın kaymadığını (scrollHeight <= innerHeight, scrollWidth <= innerWidth) ve görünen her düğmenin
// tam görünür olduğunu (görünür alanın ve kırpan ataların içinde) denetler, ekran görüntüsü alır.
//
//   node scripts/sigma-denetim.mjs --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
//     [--bolum yarisma,carpim] [--boyut 1280x650,800x1180] [--png /tmp/sigma] [--onek yarisma2-] [--port 8930] [--standalone]
//
// --bolum yoksa modules.json'daki bütün bölümler (yol da verilebilir: "veli/?sahte=1"); --boyut yoksa 1280x650 ve 800x1180.
// "hikaye-duzelt": Hikâye atölyesi "Resmi değiştir" paneli (sahte giriş ve sahte Worker yanıtıyla).
// Yarışma için ekran ekran senaryo var (giriş, kurulum, sıra, soru, tur sonu, sonuç, tek kişilik son, davet, veli
// katılma/bekleme/soru); öteki bölümlerde yalnız açılış ekranı denetlenir.
// Sayfalar depodan kendi küçük sunucumuzla verilir: shared/bulut-ayar.js yerine "null" (bulut ve şifre ekranı kapalı),
// sw.js verilmez (önbellek karışmasın). Depodaki dosyalara dokunulmaz. Node 22+ (yerleşik WebSocket) gerekir.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname, extname, normalize } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (ad, vars) => { const i = process.argv.indexOf("--" + ad); return i > 0 ? process.argv[i + 1] : vars; };
const CHROME = arg("chrome");
if (!CHROME || !existsSync(CHROME)) { console.error("--chrome <Chrome yolu> gerekli"); process.exit(2); }
const PORT = Number(arg("port", 8930));
const PNG = arg("png", null), ONEK = arg("onek", "");
// --standalone: yüklü uygulama gibi ölç (display-mode: standalone). Android tablette gezinme düğmeleri sayfanın üstüne
// biner; shared/ui.css bu kipte body'ye en az 48px alt dolgu verir. Hedef yükseklikler bu dolguyla birlikte denetlenir.
const STANDALONE = process.argv.includes("--standalone");
const BOYUTLAR = arg("boyut", "1280x650,800x1180").split(",").map((b) => { const [w, h] = b.split("x").map(Number); return { w, h }; });
const reg = JSON.parse(readFileSync(join(root, "modules.json"), "utf8"));
const TUM = reg.subjects.flatMap((s) => s.modules).map((m) => m.id);
const BOLUMLER = arg("bolum", TUM.join(",")).split(",");
if (PNG) mkdirSync(PNG, { recursive: true });

// ---------- statik sunucu ----------
const TUR = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".ogg": "audio/ogg", ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2", ".wasm": "application/wasm" };
const sunucu = createServer((req, res) => {
  let yol = decodeURIComponent(new URL(req.url.replace(/^\/+/, "/"), "http://x").pathname);
  if (yol === "/shared/bulut-ayar.js") { res.writeHead(200, { "content-type": TUR[".js"] }); return res.end("window.GULCE_BULUT = null;\n"); }
  if (yol === "/sw.js") { res.writeHead(404); return res.end(); }
  if (yol.endsWith("/")) yol += "index.html";
  const dosya = normalize(join(root, yol));
  if (!dosya.startsWith(root) || !existsSync(dosya) || !statSync(dosya).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TUR[extname(dosya)] || "application/octet-stream", "cache-control": "no-store" });
  res.end(readFileSync(dosya));
});
await new Promise((r) => sunucu.listen(PORT, "127.0.0.1", r));
const KOK = "http://127.0.0.1:" + PORT + "/";

// ---------- Chrome + CDP ----------
const profil = mkdtempSync(join(tmpdir(), "sigma-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profil, "--no-first-run", "--no-default-browser-check",
  "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((res, rej) => {
  let buf = ""; const t = setTimeout(() => rej(new Error("Chrome açılmadı")), 20000);
  chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\S+)/); if (m) { clearTimeout(t); res(m[1]); } });
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let sira = 0; const bekleyen = new Map(), olayDinle = [];
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && bekleyen.has(m.id)) { const { res, rej } = bekleyen.get(m.id); bekleyen.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
  else if (m.method) olayDinle.forEach((f) => f(m));
});
const cdp = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++sira; bekleyen.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetId } = await cdp("Target.createTarget", { url: "about:blank" });
const { sessionId: S } = await cdp("Target.attachToTarget", { targetId, flatten: true });
const P = (m, p) => cdp(m, p, S);
await P("Page.enable"); await P("Runtime.enable");
// Başsız Chrome display-mode öykünmesi yapmıyor: yüklü uygulamanın alt dolgusu (ui.css: 48px + 6px) sayfaya enjekte edilir
if (STANDALONE) await P("Page.addScriptToEvaluateOnNewDocument", { source: `document.addEventListener("DOMContentLoaded", () => {
  const st = document.createElement("style"); st.textContent = "body, body:has(.screen.fit.on) { padding-bottom: 54px !important; }"; document.head.appendChild(st); });` });
const uyu = (ms) => new Promise((r) => setTimeout(r, ms));
async function git(url) {
  const yuklendi = new Promise((r) => { const f = (m) => { if (m.method === "Page.loadEventFired" && m.sessionId === S) { olayDinle.splice(olayDinle.indexOf(f), 1); r(); } }; olayDinle.push(f); });
  await P("Page.navigate", { url });
  await Promise.race([yuklendi, uyu(15000)]);
  await uyu(700);
}
async function js(ifade) {
  const r = await P("Runtime.evaluate", { expression: "(async () => { " + ifade + " })()", awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error("sayfa hatası: " + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
  return r.result.value;
}

// Sayfa içinde ölçüm: kayma, düğmeler (görünür alan + kırpan atalar + üstünde başka öğe yok)
const OLC = `
  const se = document.scrollingElement, iw = innerWidth, ih = innerHeight, tasan = [];
  const gorunur = (e) => { const st = getComputedStyle(e); return e.getClientRects().length && st.visibility !== "hidden" && st.display !== "none" && Number(st.opacity) > 0.05; };
  /* açık bir pencere (aria-modal) varsa yalnız onun düğmeleri ölçülür: arkada kalanlar zaten dokunulamaz */
  const pencere = [...document.querySelectorAll("[aria-modal=true]")].find((e) => gorunur(e) && !e.closest("[hidden]"));
  for (const b of document.querySelectorAll("button, a.home, .key, [role=button]")) {
    if (!gorunur(b) || b.closest("[hidden]") || (pencere && !pencere.contains(b))) continue;
    const r = b.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const ad = (b.textContent || b.getAttribute("aria-label") || b.id || b.className).trim().replace(/\\s+/g, " ").slice(0, 28);
    let neden = null;
    if (r.top < -0.5 || r.left < -0.5 || r.bottom > ih + 0.5 || r.right > iw + 0.5) neden = "görünür alan dışında";
    for (let a = b.parentElement; !neden && a && a !== document.body; a = a.parentElement) {
      const st = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(st.overflowX + st.overflowY)) {
        const ar = a.getBoundingClientRect();
        if (r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5 || r.left < ar.left - 0.5 || r.right > ar.right + 0.5) neden = "kırpılmış (" + (a.id || a.className) + ")";
      }
    }
    if (!neden) {
      const x = Math.min(iw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(ih - 1, Math.max(0, r.top + r.height / 2));
      const ust = document.elementFromPoint(x, y);
      if (ust && ust !== b && !b.contains(ust) && !ust.contains(b)) neden = "üstü kapalı (" + (ust.id || ust.className || ust.tagName) + ")";
    }
    if (neden) tasan.push(ad + ": " + neden);
  }
  return { sh: se.scrollHeight, sw: se.scrollWidth, iw, ih, tasan };
`;

const sonuclar = [];
async function olc(bolum, ekran, boyut) {
  await uyu(450);
  const o = await js(OLC);
  const kayar = o.sh > o.ih + 0.5 || o.sw > o.iw + 0.5;
  const tamam = !kayar && !o.tasan.length;
  sonuclar.push({ bolum, ekran, boyut: boyut.w + "x" + boyut.h, tamam, kayar, sh: o.sh, tasan: o.tasan });
  if (PNG) {
    const { data } = await P("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(PNG, ONEK + bolum + "-" + ekran + "-" + boyut.w + "x" + boyut.h + ".png"), Buffer.from(data, "base64"));
  }
  console.log((tamam ? "  tamam " : "  TAŞIYOR ") + bolum + " / " + ekran + " / " + boyut.w + "x" + boyut.h + (kayar ? " (sayfa " + o.sh + " > " + o.ih + ")" : "") + (o.tasan.length ? " " + o.tasan.join("; ") : ""));
}

// ---------- yarışma senaryosu ----------
const tikla = (sec) => `{ const e = document.querySelector(${JSON.stringify(sec)}); if (!e) throw new Error("yok: ${sec.replace(/"/g, "'")}"); e.click(); }`;
const konuSec = (ids) => `document.querySelector('[data-konu="karisik"]').click(); for (const id of ${JSON.stringify(ids)}) document.querySelector('[data-konu="' + id + '"]').click();`;
const soruBekle = `for (let i = 0; i < 40 && !document.querySelector("#soru.on #secenekler .secenek"); i++) await new Promise((r) => setTimeout(r, 100));`;
const AILE4 = JSON.stringify({ sessions: [], oyuncular: [{ ad: "Gülce", seviye: "cocuk" }, { ad: "Babaanne", seviye: "yetiskin" }, { ad: "Anneanne", seviye: "yetiskin" }, { ad: "Dede", seviye: "yetiskin" }], rekorlar: {} });

async function yarisma(boyut) {
  const B = "yarisma";
  await git(KOK + "yarisma/?sahte=1");
  await js(`localStorage.clear(); localStorage.setItem("gulce.yarisma", ${JSON.stringify(AILE4)});`);
  await git(KOK + "yarisma/?sahte=1");
  await olc(B, "giris", boyut);
  await js(tikla("#aileSec")); await olc(B, "kurulum-aile4", boyut);
  // 3 konu seçili + 4. konuya dokunma uyarısı
  await js(konuSec(["fen", "hayat", "matematik"]) + `document.querySelector('[data-konu="uzay"]').click();`); await olc(B, "kurulum-3konu-uyari", boyut);
  await js(tikla("#modDegis") + tikla("#tekSec")); await olc(B, "kurulum-tek", boyut);
  // tek kişilik: resimli şıklar (dünya), çizim (şekil), metin (fen)
  for (const [kat, ad] of [["dunya", "soru-resim"], ["sekil", "soru-cizim"], ["hayat", "soru-metin"]]) {
    await js(konuSec([kat]) + `Date.now = (() => { let t = 4242; return () => t++; })();` + tikla("#basla")); await js(soruBekle);
    await olc(B, ad, boyut);
    await js(`document.querySelector("#secenekler .secenek").click();`); await olc(B, ad + "-cevap", boyut);
    await git(KOK + "yarisma/?sahte=1"); await js(tikla("#tekSec"));
  }
  // tek kişilik son: 8 soru, hepsi yanlış ya da ilk şık
  await js(konuSec(["fen", "hayat", "turkce"]) + `[...document.querySelectorAll("#turlar .cip")].pop().click();` + tikla("#basla"));
  await js(`for (let k = 0; k < 8; k++) { ${soruBekle} document.querySelector("#secenekler .secenek").click(); await new Promise((r) => setTimeout(r, 80)); document.querySelector("#devam").click(); await new Promise((r) => setTimeout(r, 80)); }`);
  await olc(B, "tek-son", boyut);
  // aile, aynı tablet: 4 oyuncu, sıra, soru, cevap alındı, tur sonu, sonuç
  await git(KOK + "yarisma/?sahte=1"); await js(tikla("#aileSec") + konuSec(["matematik", "fen"]) + tikla("#basla"));
  await olc(B, "sira", boyut);
  await js(tikla("#hazir")); await js(soruBekle); await olc(B, "soru-aile", boyut);
  await js(`document.querySelector("#secenekler .secenek").click();`); await olc(B, "cevap-alindi", boyut);
  for (let i = 0; i < 3; i++) { await js(tikla("#devam")); await js(tikla("#hazir")); await js(soruBekle); await js(`document.querySelector("#secenekler .secenek").click();`); }
  await olc(B, "tur-sonu", boyut);
  await js(`for (let k = 0; k < 40 && document.querySelector("#soru.on, #sira.on"); k++) { const h = document.querySelector("#sira.on #hazir"); if (h) h.click(); else { const s = document.querySelector("#secenekler .secenek:not(:disabled)"); if (s) s.click(); else document.querySelector("#devam").click(); } await new Promise((r) => setTimeout(r, 60)); }`);
  await olc(B, "sonuc", boyut);
  // iki cihaz: tablet davet ekranı, veli katılma (oda bulundu), bekleme, veli sorusu
  await git(KOK + "yarisma/?sahte=1"); await js(tikla("#aileSec") + tikla("#davetBtn"));
  await uyu(400); await olc(B, "davet", boyut);
  await git(KOK + "yarisma/?katil=1&sahte=1"); await uyu(600); await olc(B, "veli-katil", boyut);
  await js(tikla("#katilBtn")); await uyu(600); await olc(B, "veli-bekle", boyut);
  // veli sorusu: oda belgesine (sahte kanal) bir tur yazılır, veli ekranı yoklamada görür
  await js(`const K = GulceYarismaKanal.sahte(localStorage), L = GulceYarisma; const l = await K.liste(); const oda = l[0];
    const q = { id: "e:fen:x", kategori: "fen", seviye: "yetiskin", tur: "elle", baslik: "Fen Bilimleri", metin: "Hangisi ışık kaynağıdır? Gündüz gökyüzünde gördüğümüz en parlak gök cismi hangisidir?", secenekler: ["Güneş", "Ay", "Bulut", "Gökkuşağı"], dogru: 0, aciklama: "Güneş kendi ışığını üretir.", sureMs: 25000 };
    oda.durum = "oyun"; oda.tur = 0; oda.faz = "soru"; oda.baslangic = Date.now(); oda.sorular = { tablet: q, veli: q }; oda.cevaplar = {};
    await K.yaz("oda/" + oda.kod, oda); await new Promise((r) => setTimeout(r, 1500));`);
  await olc(B, "veli-soru", boyut);
  await js(`localStorage.clear();`);
}

// ---------- hikâye atölyesi senaryosu: "✏️ Resmi değiştir" paneli ----------
// Biten kitap (AI resimli sayfalar) yerel kayda ve IndexedDB'ye yazılır; bulut girişi ve Worker /resim yanıtı SAHTE
// (window.fetch sayfa içinde değiştirilir, gerçek Worker'a istek gitmez).
const HIKAYE_KITAP = { kitaplar: [{ id: "kduz", baslik: "Mavi Uzayda", dil: "tr", olustu: 1, guncel: 2, bitti: true, bitisTarih: "2026-12-14", sayfalar: [
  { metin: "Bir varmış bir yokmuş, Mavi adında küçük bir kedi varmış.", kim: "nova", resim: { tur: "cizim", anahtar: "kduz/1-a", ai: true } },
  { metin: "Mavi bir gün roketine binip Ay'a uçtu.", kim: "nova", resim: { tur: "cizim", anahtar: "kduz/2-a", ai: true } },
  { metin: "Ay'da yeni bir arkadaş buldu ve çok güldü.", kim: "ben", resim: { tur: "cizim", anahtar: "kduz/3-a", ai: true } },
  { metin: "Sonra eve döndü ve annesine her şeyi anlattı.", kim: "ben", resim: { tur: "cizim", anahtar: "kduz/4-a" } }] }], sessions: [], acik: null, silinen: [] };
const resimUret = (renk, yazi) => `(() => { const c = document.createElement("canvas"); c.width = 768; c.height = 576; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 576); g.addColorStop(0, ${JSON.stringify(renk)}); g.addColorStop(1, "#1B1B3A"); x.fillStyle = g; x.fillRect(0, 0, 768, 576);
  x.fillStyle = "#FFD166"; x.beginPath(); x.arc(560, 140, 70, 0, 7); x.fill(); x.fillStyle = "#4FC3F7"; x.beginPath(); x.ellipse(300, 400, 120, 80, 0, 0, 7); x.fill();
  x.fillStyle = "#fff"; x.font = "bold 40px sans-serif"; x.fillText(${JSON.stringify(yazi)}, 40, 70); return c.toDataURL("image/webp", 0.8); })()`;
async function hikaye(boyut) {
  const B = "hikaye";
  await git(KOK + "hikaye/");
  await js(`localStorage.clear(); Gulce.store.set("gulce.hikaye", ${JSON.stringify(HIKAYE_KITAP)});
    const D = window.GulceHikayeDepo;
    await D.koy("kduz/1-a", ${resimUret("#7E57C2", "1")}); await D.koy("kduz/2-a", ${resimUret("#26A69A", "2")});
    await D.koy("kduz/3-a", ${resimUret("#EF6C00", "3")}); await D.koy("kduz/4-a", ${resimUret("#8D6E63", "elle")});`);
  await git(KOK + "hikaye/");
  // sahte giriş ve sahte Worker: gecikmeli yanıt (çizim sürerken ekranı da ölçmek için)
  await js(`const Bl = window.GulceBulut; Bl.enabled = true; Bl.session = () => ({}); Bl.idToken = () => Promise.resolve("sahte");
    window.__istekler = []; window.__yanit = null; const gercek = window.fetch;
    window.fetch = (u, o) => { if (!String(u).endsWith("/resim")) return gercek(u, o);
      window.__istekler.push(JSON.parse(o.body));
      return new Promise((coz) => { const bak = () => { const y = window.__yanit; if (!y) return setTimeout(bak, 50); window.__yanit = null;
        coz(new Response(JSON.stringify(y.j), { status: y.s, headers: { "Content-Type": "application/json" } })); }; bak(); }); };`);
  await js(`GulceHikayeDeneme.ac("kduz"); document.querySelector("#okuIleri").click();`);
  await olc(B, "oku-ai-sayfa", boyut);
  await js(tikla(".duzelt-oku")); await uyu(300);
  await olc(B, "duzelt-panel", boyut);
  await js(`document.querySelector("#duzeltGir").value = "Kedi turuncu olsun, arkaya gökkuşağı ekle"; document.querySelector("#duzeltBtn").click();`); await uyu(300);
  await olc(B, "duzelt-ciziyor", boyut);
  await js(`window.__yanit = { s: 200, j: { resim: ${resimUret("#F4511E", "yeni")}, kalan: 30, model: "sahte" } };`); await uyu(900);
  await olc(B, "duzelt-oldu", boyut);
  await js(`document.querySelector("#duzeltGir").value = "elinde kılıç olsun"; window.__yanit = { s: 422, j: { hata: "istek-uygun-degil", kalan: 30 } }; document.querySelector("#duzeltBtn").click();`); await uyu(900);
  await olc(B, "duzelt-uygun-degil", boyut);
  await js(tikla("#duzeltGeri")); await uyu(700);
  await olc(B, "duzelt-geri", boyut);
  const ozet = await js(`const g = window.__istekler; return { n: g.length, ilk: g[0] && { istek: g[0].duzelt.istek, resim: g[0].duzelt.resim.slice(0, 22), referans: g[0].referans.length, no: g[0].no, prompt: "prompt" in g[0] },
    anahtar: Gulce.store.get("gulce.hikaye").kitaplar[0].sayfalar[0].resim.anahtar, geri: !document.querySelector("#duzeltGeri").hidden };`);
  console.log("  hikâye düzelt istekleri: " + JSON.stringify(ozet));
  await js(tikla("#duzeltKapat") + `GulceHikayeDeneme.duzenle("kduz");`); await uyu(400);
  await olc(B, "atolye-ai-sayfa", boyut);
  await js(`document.querySelectorAll("#sekmeler .sekme")[3].click();`); await uyu(300);
  const elle = await js(`return document.querySelector("#resimDegistirBtn").hidden;`);
  console.log("  elle çizilmiş sayfada düğme gizli: " + elle);
  await js(`localStorage.clear(); indexedDB.deleteDatabase("gulce-hikaye");`);
}

// ---------- çalıştır ----------
for (const bolum of BOLUMLER) {
  for (const boyut of BOYUTLAR) {
    await P("Emulation.setDeviceMetricsOverride", { width: boyut.w, height: boyut.h, deviceScaleFactor: 1, mobile: boyut.w < 600 });
    try {
      if (bolum === "yarisma") await yarisma(boyut);
      else if (bolum === "hikaye-duzelt") await hikaye(boyut);
      else {
        // bölüm adı modül kimliği ya da yol olabilir (ör. "veli/?sahte=1")
        const mod = reg.subjects.flatMap((s) => s.modules).find((m) => m.id === bolum);
        await git(KOK + (mod ? mod.href : bolum.includes("/") ? bolum : bolum + "/"));
        await olc(bolum.replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, ""), "acilis", boyut);
      }
    } catch (e) {
      console.log("  HATA " + bolum + " " + boyut.w + "x" + boyut.h + ": " + e.message);
      sonuclar.push({ bolum, ekran: "(hata)", boyut: boyut.w + "x" + boyut.h, tamam: false, kayar: false, tasan: [e.message] });
    }
  }
}

console.log("\n| Bölüm | Ekran | " + BOYUTLAR.map((b) => b.w + "x" + b.h).join(" | ") + " |");
console.log("|---|---|" + BOYUTLAR.map(() => "---").join("|") + "|");
const satirlar = new Map();
for (const s of sonuclar) {
  const k = s.bolum + " | " + s.ekran;
  if (!satirlar.has(k)) satirlar.set(k, {});
  satirlar.get(k)[s.boyut] = s.tamam ? "sığıyor" : s.kayar ? "kayıyor" : "düğme dışarıda";
}
for (const [k, v] of satirlar) console.log("| " + k + " | " + BOYUTLAR.map((b) => v[b.w + "x" + b.h] || "-").join(" | ") + " |");
const kotu = sonuclar.filter((s) => !s.tamam);
console.log("\n" + (kotu.length ? kotu.length + " ekran taşıyor." : "Bütün ekranlar sığıyor."));

ws.close(); chrome.kill(); sunucu.close();
try { rmSync(profil, { recursive: true, force: true }); } catch (e) {}
process.exit(kotu.length ? 1 : 0);
