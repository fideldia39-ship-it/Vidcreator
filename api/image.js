import { checkAuth, onlyMethod } from "../lib/auth.js";

// Crea la imagen de una escena con Pollinations. Con POLLINATIONS_API_KEY usa la API con clave
// (más grande, sin logo y sin esperas); sin clave usa la versión gratis anónima, que pide ~45 s entre imágenes.
export default async function handler(req, res) {
  if (!onlyMethod(req, res, "POST") || !checkAuth(req, res)) return;
  const { prompt, width, height, seed } = req.body || {};
  if (typeof prompt !== "string" || !prompt.trim()) return res.status(400).json({ error: "Falta la descripción de la imagen." });
  const text = prompt.replace(/\s+/g, " ").trim().slice(0, 900);
  const vertical = Number(height) > Number(width);
  const sd = Number.isFinite(Number(seed)) ? Math.abs(Math.floor(Number(seed))) % 1000000000 : 42;
  const key = process.env.POLLINATIONS_API_KEY;
  let url; const headers = {};
  if (key) {
    const q = new URLSearchParams({ width: vertical ? 864 : 1536, height: vertical ? 1536 : 864, seed: String(sd) });
    if (process.env.POLLINATIONS_MODEL) q.set("model", process.env.POLLINATIONS_MODEL);
    url = "https://gen.pollinations.ai/image/" + encodeURIComponent(text) + "?" + q;
    headers.authorization = "Bearer " + key;
  } else {
    const q = new URLSearchParams({ width: vertical ? 576 : 1024, height: vertical ? 1024 : 576, seed: String(sd), nologo: "true" });
    url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(text) + "?" + q;
  }
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(55000) });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) {
      const retry = Number(r.headers.get("retry-after")) || 0;
      if (r.status === 402 || r.status === 429) {
        return res.status(429).json({ error: key ? "Se acabó el saldo de Pollinations por ahora. Prueba más tarde o súmale saldo en enter.pollinations.ai." : "El servicio gratis pide esperar " + (retry ? retry + " segundos" : "un momento") + " entre imágenes. Vuelve a tocar en un rato." });
      }
      if (r.status === 401 || r.status === 403) return res.status(502).json({ error: "La clave de Pollinations no funciona. Revisa POLLINATIONS_API_KEY en Vercel." });
      return res.status(502).json({ error: "El servicio de imágenes respondió " + r.status + ". Prueba de nuevo." });
    }
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 4300000) return res.status(502).json({ error: "La imagen salió demasiado pesada. Prueba de nuevo." });
    res.setHeader("Content-Type", type.split(";")[0]);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(buf);
  } catch (e) {
    res.status(504).json({ error: "La imagen tardó demasiado. Prueba de nuevo." });
  }
}
