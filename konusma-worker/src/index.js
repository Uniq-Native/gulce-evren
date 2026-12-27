/* Gülce Hub Konuşma Kapsülü Worker'ı (Cloudflare).
   - API anahtarı yalnız Worker'ın gizli değişkeninde (GEMINI_API_KEY); sayfaya hiç gitmez.
   - Her istek Firebase ID token'ı taşır (Authorization: Bearer <idToken>); imza Google'ın securetoken
     anahtarlarıyla doğrulanır, yalnız Gülce ve veli hesabı geçer (mantik.js IZINLI).
   - Günlük süre sınırı KV'de (GULCE_KONUSMA): sayaçlar role göre ayrı, gün Europe/Istanbul.
   Uçlar:
     POST /token   Gemini Live kısa ömürlü token. Kalan süre yoksa 429 {hata:"sinir", kalanSn:0}. Token ömrü kalan + 1 dk
                   (en çok 30 dk), böylece istemci kapatmasa da Gemini keser. Yalnız model kilitli (fieldMask "model").
     POST /sayac   {sn}: bağlıyken dakikada bir; o günün kullanılan saniyesine eklenir (tek istekte en çok 70 sn).
     GET  /durum   her iki hesap: bugünkü kullanım, sınır, ek süre (Gülce ve veli ayrı).
     POST /ayar    yalnız veli: {gunlukDk} (15/30/45/60/90/120) ya da {bugunEkDk}.
     POST /analiz  sohbet dökümü (en çok 40 KB) → Gemini metin modeli (ANALIZ_MODEL) → denetlenmiş JSON. Döküm saklanmaz.
                   tur:"okuma" (Okuma köşesinde sesli okuma) ise sayfa metinleri ve hizalama da alınır, çıktıya okuma eklenir.
                   tur:"ders" (Nova ile Dersler) ise ders başlığı, terimleri, hedefleri alınır, çıktıya ders eklenir.
     POST /resim   Hikâye atölyesi sayfa resmi: {kitap:{baslik, dil, sayfalar:[metin]}, no, referans:[dataURL]} (en çok 700 KB).
                   Prompt Worker'da kurulur (mantik.js resimIstegi; istemci serbest metin gönderemez). Önce kitabın karakter/üslup
                   kartı (metin modeli, KV'de 2 gün), sonra resim modeli (RESIM_MODEL). Günlük sınır yok, 500 emniyet (role göre ayrı sayaç;
                   KV resim:<rol>:<gün>). Yanıt {resim: dataURL, kalan, model}; sınır dolu 429 {hata:"resim-sinir"}; güvenlik
                   reddi 422 {hata:"engel"}. Resim saklanmaz.
                   Düzelt: gövdeye duzelt:{istek, resim: dataURL} eklenirse (en çok 960 KB) Gülce'nin isteği önce metin modeline gider
                   (çocuğa uygun mu, İngilizce adsız talimat); uygun değilse 422 {hata:"istek-uygun-degil"}, resim modeli çağrılmaz,
                   sayaç artmaz. Uygunsa resim modeli düzeltilecek resmi (ilk görsel) ve komşu sayfaları alır; yanıt aynı biçim.
     GET  /saglik
   Yerel test kancası: YALNIZ `wrangler dev --var YEREL_TEST:1` ile ve istek adresi localhost/127.0.0.1 iken
   "X-Test-Rol: gulce|veli" başlığı Firebase doğrulamasının yerine geçer (CORS bu başlığa izin verir: yerel tarayıcı denemesi için;
   kanca canlıda kapalı olduğu için başlık orada bir şey açmaz). Canlıda adres workers.dev olduğu için
   değişken tanımlansa bile açılmaz. Yayın: konusma-worker/ içinde `wrangler deploy` (README'de). */
import { rolBul, gunAnahtari, ayarOku, kalanHesapla, tokenSuresi, sayacArtisi, ayarIstegi, dokumDogrula, ANALIZ_MODEL } from "./mantik.js";
import { analizYap } from "./analiz.js";
import { resimDogrula, resimKalan, kartAnahtari, kunyeOku, kunyeYaz, kunyeGuncelle, esitlenecek, esitleTalimati, RESIM_MODEL, KART_TTL } from "./mantik.js";
import { kartYap, resimYap, duzeltDegerlendir } from "./resim.js";

const PROJE = "project-9d70f88b-8cf8-4430-aa4";
const MODEL = "models/gemini-4-live";
const ORIGINS = ["https://uniq-native.github.io"];
const JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const GUN_TTL = 3 * 86400;

function izinliOrigin(o) {
  return !!o && (ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o));
}
function cors(origin) {
  const h = { "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Test-Rol", "Access-Control-Max-Age": "600", Vary: "Origin" };
  if (izinliOrigin(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) } });
}

function b64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

let jwkCache = { at: 0, keys: null };
async function googleKeys() {
  if (jwkCache.keys && Date.now() - jwkCache.at < 3600e3) return jwkCache.keys;
  const r = await fetch(JWK_URL, { cf: { cacheTtl: 3600 } });
  if (!r.ok) throw new Error("jwk");
  jwkCache = { at: Date.now(), keys: (await r.json()).keys || [] };
  return jwkCache.keys;
}

/* Firebase ID token doğrulama (https://firebase.google.com/docs/auth/admin/verify-id-tokens kuralları) */
async function firebaseKullanici(idToken) {
  const parca = String(idToken || "").split(".");
  if (parca.length !== 3) return null;
  const head = JSON.parse(new TextDecoder().decode(b64url(parca[0])));
  const p = JSON.parse(new TextDecoder().decode(b64url(parca[1])));
  if (head.alg !== "RS256" || !head.kid) return null;
  const jwk = (await googleKeys()).find((k) => k.kid === head.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parca[2]), new TextEncoder().encode(parca[0] + "." + parca[1]));
  if (!ok) return null;
  const now = Math.floor(Date.now() / 1000);
  if (p.aud !== PROJE || p.iss !== "https://securetoken.google.com/" + PROJE) return null;
  if (!(p.exp > now) || !(p.iat <= now + 60) || !(p.auth_time <= now + 60) || !p.sub) return null;
  const rol = rolBul(p.email);
  if (!rol) return null;
  return { uid: p.sub, email: p.email, rol };
}

async function kimlik(req, env, url) {
  if (env.YEREL_TEST === "1" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) {
    const r = req.headers.get("X-Test-Rol");
    if (r === "gulce" || r === "veli") return { uid: "test-" + r, email: "", rol: r };
  }
  const m = /^Bearer\s+(.+)$/.exec(req.headers.get("Authorization") || "");
  try { return m ? await firebaseKullanici(m[1]) : null; } catch (e) { return null; }
}

/* ---------------- KV ---------------- */
async function sayiOku(kv, k) { const v = Number(await kv.get(k)); return Number.isFinite(v) ? v : 0; }
async function durumOku(kv, rol, gun) {
  const [ayarRaw, ekDk, kul] = await Promise.all([kv.get("ayar"), sayiOku(kv, "ek:" + gun), sayiOku(kv, "kul:" + rol + ":" + gun)]);
  const ayar = ayarOku(ayarRaw);
  return { ayar, ekDk, ...kalanHesapla(rol, ayar, ekDk, kul) };
}
async function tumDurum(kv, gun, ben) {
  const [g, v] = await Promise.all([durumOku(kv, "gulce", gun), durumOku(kv, "veli", gun)]);
  const yaz = (d) => ({ kullanilanSn: d.kullanilanSn, sinirSn: d.sinirSn, kalanSn: d.kalanSn });
  const [rg, rv] = await Promise.all([sayiOku(kv, "resim:gulce:" + gun), sayiOku(kv, "resim:veli:" + gun)]);
  return { gun, ben, gunlukDk: g.ayar.gunlukDk, ekDk: g.ekDk, gulce: { ...yaz(g), resim: resimKalan("gulce", rg) }, veli: { ...yaz(v), resim: resimKalan("veli", rv) } };
}

/* ---------------- Gemini ---------------- */
async function geminiToken(env, omurSn) {
  const now = Date.now();
  const r = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      uses: 1,
      expireTime: new Date(now + omurSn * 1000).toISOString(),
      newSessionExpireTime: new Date(now + 60e3).toISOString(),
      bidiGenerateContentSetup: { model: MODEL },
      /* Yalnız model kilitli. fieldMask boşken Google sayfanın setup'ını (sistem talimatı,
         sessionResumption, ses algılama) tümüyle yok sayıp yalnız buradakini kullanıyor. */
      fieldMask: "model",
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.name) throw new Error("gemini " + r.status + " " + ((j.error && j.error.status) || ""));
  return { token: j.name, model: MODEL, expireTime: j.expireTime || null };
}

async function govdeOku(req) {
  const ham = await req.text();
  let g = null;
  try { g = ham ? JSON.parse(ham) : {}; } catch (e) { g = null; }
  return { g, bayt: new TextEncoder().encode(ham).length };
}

const UCLAR = { "POST /token": 1, "POST /sayac": 1, "GET /durum": 1, "POST /ayar": 1, "POST /analiz": 1, "POST /resim": 1 };

/* POST /resim: doğrula → sınır → kart (KV'de yoksa üret) → [düzelt: metin modeli değerlendirir] → resim. Sayaç resim modeline giden her çağrıda artar (engellense de). */
async function resimUcu(req, env, kv, kim, gun, origin) {
  const { g, bayt } = await govdeOku(req);
  const d = resimDogrula(g, bayt);
  if (d.hata) return json({ hata: d.hata }, d.durum, origin);
  const sayK = "resim:" + kim.rol + ":" + gun;
  const once = resimKalan(kim.rol, await sayiOku(kv, sayK));
  if (!once.kalan) return json({ hata: "resim-sinir", kalan: 0, sinir: once.sinir }, 429, origin);
  d.kunye = await kunyeOku(env.GEMINI_API_KEY, g.kunye);
  let kart = null;
  const kartK = await kartAnahtari(d);
  try { kart = JSON.parse((await kv.get(kartK)) || "null"); } catch (e) { kart = null; }
  if (!kart || !Array.isArray(kart.sahneler)) {
    try {
      kart = await kartYap(env.GEMINI_API_KEY, d);
      await kv.put(kartK, JSON.stringify(kart), { expirationTtl: KART_TTL });
      /* sıradaki sayfa aynı metinle ama yeni künyeyle gelir: kart yeniden yazılmasın */
      const k2 = await kartAnahtari({ ...d, kunye: kart });
      if (k2 !== kartK) await kv.put(k2, JSON.stringify(kart), { expirationTtl: KART_TTL });
    } catch (e) {
      console.log("kart hatası", String(e && e.message));
      return json({ hata: "resim" }, 502, origin);
    }
  }
  /* Düzelt: önce metin modeli isteği değerlendirir; uygun değilse resim modeli çağrılmaz, sayaç artmaz */
  let degisiklik = "", yeniSahne = "", esit = null;
  if (d.duzelt && d.duzelt.esitle) {
    degisiklik = esitleTalimati(d.kunye, d.duzelt.esitle);
    if (!degisiklik) return json({ hata: "esitle", kalan: once.kalan }, 400, origin);
  } else if (d.duzelt) {
    let dg = null;
    try { dg = await duzeltDegerlendir(env.GEMINI_API_KEY, kart, d); } catch (e) {
      console.log("düzelt hatası", String(e && e.message));
      return json({ hata: "resim", kalan: once.kalan }, 502, origin);
    }
    if (!dg.uygun) { console.log("düzelt uygun değil", dg.neden); return json({ hata: "istek-uygun-degil", kalan: once.kalan }, 422, origin); }
    degisiklik = dg.degisiklik; yeniSahne = dg.sahne;
    esit = esitlenecek(kart, dg.gorunumler, d.no);
    kart = kunyeGuncelle(kart, dg.gorunumler);
  }
  const kul = once.kullanilan + 1;
  await kv.put(sayK, String(kul), { expirationTtl: GUN_TTL });
  const kalan = Math.max(0, once.sinir - kul);
  let y = null;
  try { y = await resimYap(env.GEMINI_API_KEY, kart, d, undefined, degisiklik, yeniSahne); } catch (e) {
    console.log("resim hatası", String(e && e.message));
    return json({ hata: "resim", kalan }, 502, origin);
  }
  if (y.engel) { console.log("resim engeli", y.engel); return json({ hata: "engel", kalan }, 422, origin); }
  /* Büyük base64'ü JSON.stringify'a sokmadan (CPU) yanıt: base64'te kaçış gerektiren karakter yok */
  return new Response('{"resim":"data:' + y.mimeType + ";base64," + y.data + '","kalan":' + kalan + ',"model":"' + RESIM_MODEL + '","kunye":' + JSON.stringify(await kunyeYaz(env.GEMINI_API_KEY, kart)) +
    (esit ? ',"esitle":' + JSON.stringify(esit) : "") + '}',
    { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) } });
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (url.pathname === "/saglik") return json({ ok: true, anahtar: !!env.GEMINI_API_KEY, kv: !!env.GULCE_KONUSMA }, 200, origin);
    const uc = req.method + " " + url.pathname;
    if (!UCLAR[uc]) return json({ hata: "yok" }, 404, origin);
    if (origin && !izinliOrigin(origin)) return json({ hata: "origin" }, 403, origin);
    const kv = env.GULCE_KONUSMA;
    if (!kv) return json({ hata: "kv-yok" }, 503, origin);

    const kim = await kimlik(req, env, url);
    if (!kim) return json({ hata: "giris" }, 401, origin);
    const simdi = Date.now(), gun = gunAnahtari(simdi);

    if (uc === "GET /durum") return json(await tumDurum(kv, gun, kim.rol), 200, origin);

    if (uc === "POST /ayar") {
      const { g } = await govdeOku(req);
      const sonuc = ayarIstegi(kim.rol, g, kim.rol === "veli" ? await sayiOku(kv, "ek:" + gun) : 0);
      if (sonuc.durum) return json({ hata: sonuc.hata }, sonuc.durum, origin);
      if (sonuc.gunlukDk) await kv.put("ayar", JSON.stringify({ gunlukDk: sonuc.gunlukDk }));
      if (sonuc.ekDk != null) await kv.put("ek:" + gun, String(sonuc.ekDk), { expirationTtl: GUN_TTL });
      return json(await tumDurum(kv, gun, kim.rol), 200, origin);
    }

    if (uc === "POST /sayac") {
      const { g } = await govdeOku(req);
      const kulK = "kul:" + kim.rol + ":" + gun, sonK = "son:" + kim.rol;
      const [kul, son] = await Promise.all([sayiOku(kv, kulK), sayiOku(kv, sonK)]);
      const art = sayacArtisi(g && g.sn, son, simdi);
      if (art > 0) await Promise.all([kv.put(kulK, String(kul + art), { expirationTtl: GUN_TTL }), kv.put(sonK, String(simdi), { expirationTtl: 86400 })]);
      const d = await durumOku(kv, kim.rol, gun);
      return json({ sayilan: art, kullanilanSn: Math.max(d.kullanilanSn, kul + art), kalanSn: Math.max(0, d.sinirSn - (kul + art)) }, 200, origin);
    }

    if (!env.GEMINI_API_KEY) return json({ hata: "anahtar-yok" }, 503, origin);

    if (uc === "POST /token") {
      const d = await durumOku(kv, kim.rol, gun);
      const omur = tokenSuresi(d.kalanSn);
      if (!omur) return json({ hata: "sinir", kalanSn: 0 }, 429, origin);
      try {
        return json({ ...(await geminiToken(env, omur)), kalanSn: d.kalanSn }, 200, origin);
      } catch (e) {
        console.log("token hatası", String(e && e.message));
        return json({ hata: "gemini" }, 502, origin);
      }
    }

    if (uc === "POST /resim") return resimUcu(req, env, kv, kim, gun, origin);

    /* POST /analiz */
    const { g, bayt } = await govdeOku(req);
    const d = dokumDogrula(g, bayt);
    if (d.hata) return json({ hata: d.hata }, d.durum, origin);
    try {
      return json({ analiz: await analizYap(env.GEMINI_API_KEY, d), model: ANALIZ_MODEL, tur: d.tur }, 200, origin);
    } catch (e) {
      console.log("analiz hatası", String(e && e.message));
      return json({ hata: "analiz" }, 502, origin);
    }
  },
};
