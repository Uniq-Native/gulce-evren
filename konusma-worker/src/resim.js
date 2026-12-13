/* Hikâye atölyesi resimleri: karakter/üslup kartı (metin modeli, JSON şema) ve sayfa resmi (Gemini resim modeli, generateContent).
   Prompt kurallarının hepsi mantik.js'te (saf, Node'da test edilir); burada yalnız ağ çağrıları. fetchFn testte değiştirilebilir. */
import { kartIstegi, kartTemizle, yanitMetni, resimIstegi, resimYaniti, KART_MODEL, RESIM_MODEL } from "./mantik.js";

const API = "https://generativelanguage.googleapis.com/v1beta/models/";

async function cagir(apiKey, model, govde, fetchFn) {
  const r = await fetchFn(API + model + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(govde),
  });
  const ham = await r.text();
  let j = null;
  try { j = JSON.parse(ham); } catch (e) { j = null; }
  return { r, j: j || {} };
}

/* Kart: {stil, karakterler, sahneler}. Hata fırlatır. */
export async function kartYap(apiKey, d, fetchFn = fetch) {
  const { r, j } = await cagir(apiKey, KART_MODEL, kartIstegi(d), fetchFn);
  if (!r.ok) throw new Error("kart " + r.status + " " + ((j.error && j.error.status) || ""));
  let o = null;
  try { o = JSON.parse(yanitMetni(j)); } catch (e) { o = null; }
  const kart = kartTemizle(o, d);
  if (!kart) throw new Error("kart-bicim");
  return kart;
}

/* Sayfa resmi: {mimeType, data} ya da {engel}. Ağ/model hatası fırlatır. Google'ın güvenlik reddi (400 + safety) engel sayılır. */
export async function resimYap(apiKey, kart, d, fetchFn = fetch) {
  const { r, j } = await cagir(apiKey, RESIM_MODEL, resimIstegi(kart, d), fetchFn);
  if (!r.ok) {
    const m = String((j.error && (j.error.message || j.error.status)) || "");
    if (r.status === 400 && /safety|prohibited|blocklist|blocked/i.test(m)) return { engel: "SAFETY" };
    throw new Error("resim " + r.status + " " + ((j.error && j.error.status) || ""));
  }
  const y = resimYaniti(j);
  if (!y) throw new Error("resim-bos");
  return y;
}
