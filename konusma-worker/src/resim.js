/* Hikâye atölyesi resimleri: karakter/üslup kartı (metin modeli, JSON şema) ve sayfa resmi (Gemini resim modeli, generateContent).
   Prompt kurallarının hepsi mantik.js'te (saf, Node'da test edilir); burada yalnız ağ çağrıları. fetchFn testte değiştirilebilir. */
import { kartIstegi, kartTemizle, yanitMetni, resimIstegi, resimYaniti, duzeltIstegi, duzeltTemizle, duzeltResimIstegi, KART_MODEL, RESIM_MODEL, ANALIZ_MODEL } from "./mantik.js";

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

/* Düzeltme isteğinin değerlendirmesi (metin modeli): {uygun: true, degisiklik, sahne} | {uygun: false, neden}. Ağ/biçim hatası fırlatır.
   Metin modelinin kendi güvenlik engeli (istem engellendi, SAFETY bitişi) uygun değil sayılır. */
export async function duzeltDegerlendir(apiKey, kart, d, fetchFn = fetch) {
  const { r, j } = await cagir(apiKey, ANALIZ_MODEL, duzeltIstegi(kart, d), fetchFn);
  if (!r.ok) {
    const m = String((j.error && (j.error.message || j.error.status)) || "");
    if (r.status === 400 && /safety|prohibited|blocklist|blocked/i.test(m)) return { uygun: false, neden: "SAFETY" };
    throw new Error("duzelt " + r.status + " " + ((j.error && j.error.status) || ""));
  }
  const c = j.candidates && j.candidates[0];
  if ((j.promptFeedback && j.promptFeedback.blockReason) || (c && /SAFETY|PROHIBITED|BLOCKLIST|SPII/.test(String(c.finishReason || ""))))
    return { uygun: false, neden: "SAFETY" };
  let o = null;
  try { o = JSON.parse(yanitMetni(j)); } catch (e) { o = null; }
  const t = duzeltTemizle(o, d);
  if (!t) throw new Error("duzelt-bicim");
  return t;
}

/* Sayfa resmi: {mimeType, data} ya da {engel}. Ağ/model hatası fırlatır. Google'ın güvenlik reddi (400 + safety) engel sayılır.
   degisiklik verilirse (düzelt) istek duzeltResimIstegi ile kurulur: ilk görsel düzeltilecek resim. */
export async function resimYap(apiKey, kart, d, fetchFn = fetch, degisiklik = "", sahne = "") {
  const govde = degisiklik && d.duzelt ? duzeltResimIstegi(kart, d, degisiklik, sahne) : resimIstegi(kart, d);
  const { r, j } = await cagir(apiKey, RESIM_MODEL, govde, fetchFn);
  if (!r.ok) {
    const m = String((j.error && (j.error.message || j.error.status)) || "");
    if (r.status === 400 && /safety|prohibited|blocklist|blocked/i.test(m)) return { engel: "SAFETY" };
    throw new Error("resim " + r.status + " " + ((j.error && j.error.status) || ""));
  }
  const y = resimYaniti(j);
  if (!y) throw new Error("resim-bos");
  return y;
}
