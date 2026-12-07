/* نسخة Vercel من الوسيط (نفس /api/chat)
   متغير البيئة: GEMINI_KEY، واختياري GEMINI_MODEL */

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "استخدم POST فقط" });
  }

  const key = process.env.GEMINI_KEY;
  if (!key) {
    return res.status(503).json({
      error: "GEMINI_KEY غير مضبوط",
      hint: "أضفه في إعدادات المشروع → Environment Variables",
    });
  }

  const payload = typeof req.body === "string" ? safeParse(req.body) : req.body || {};
  const messages = Array.isArray(payload.messages) ? payload.messages.slice(-16) : [];
  if (!messages.length) return res.status(400).json({ error: "لا توجد رسائل" });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);

  try {
    const r = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
        messages,
        temperature: 0.6,
        max_tokens: 700,
      }),
      signal: ctrl.signal,
    });
    res.status(r.status).send(await r.text());
  } catch (e) {
    res.status(502).json({ error: "تعذّر الوصول لمزوّد الذكاء الاصطناعي" });
  } finally {
    clearTimeout(timer);
  }
};

function safeParse(s) {
  try {
    return JSON.parse(s || "{}");
  } catch (e) {
    return {};
  }
}
