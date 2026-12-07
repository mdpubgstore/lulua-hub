/* دالة Netlify: وسيط آمن لمفتاح Gemini (بلا كشف المفتاح في الصفحة)
   متغير البيئة المطلوب: GEMINI_KEY
   اختياري: GEMINI_MODEL (افتراضي gemini-3.1-flash-lite) */

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const json = (statusCode, data) => ({
  statusCode,
  headers: CORS,
  body: JSON.stringify(data),
});

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return json(405, { error: "استخدم POST فقط" });
  }

  const key = process.env.GEMINI_KEY;
  if (!key) {
    return json(503, {
      error: "GEMINI_KEY غير مضبوط",
      hint: "أضفه في Netlify → Site configuration → Environment variables",
    });
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return json(400, { error: "JSON غير صالح" });
  }

  const messages = Array.isArray(payload.messages) ? payload.messages.slice(-16) : [];
  if (!messages.length) return json(400, { error: "لا توجد رسائل" });

  const body = {
    model: process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
    messages,
    temperature: 0.6,
    max_tokens: 700,
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);

  try {
    const res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });

    const text = await res.text();
    return {
      statusCode: res.status,
      headers: CORS,
      body: text,
    };
  } catch (e) {
    return json(502, { error: "تعذّر الوصول لمزوّد الذكاء الاصطناعي" });
  } finally {
    clearTimeout(timer);
  }
};
