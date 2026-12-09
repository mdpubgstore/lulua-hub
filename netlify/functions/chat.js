/* وسيط Netlify الآمن: يحتفظ بمفتاح Gemini على السيرفر ولا يُرسله للمتصفح.
   متغيرات البيئة:
     GEMINI_KEY     (إلزامي)
     GEMINI_MODELS  (اختياري: قائمة مفصولة بفواصل، الأسرع أولًا)
     ALLOWED_ORIGINS(اختياري: نطاقات مسموحة مفصولة بفواصل)
   يدعم: نص، صور (image_url)، وقراءة الروابط (يجلب الصفحة على السيرفر) */

const OPENAI_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

const DEFAULT_MODELS = ["gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-3.6-flash"];
const SKIP_STATUS = [400, 401, 403, 404, 501, 502, 503, 504];
const MAX_BODY = 8 * 1024 * 1024;
const MAX_PAGE = 400 * 1024;

const buckets = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const b = buckets.get(ip) || { start: now, n: 0 };
  if (now - b.start > 60000) { b.start = now; b.n = 0; }
  b.n += 1;
  buckets.set(ip, b);
  if (buckets.size > 5000) buckets.clear();
  return b.n > 30;
}

function origins() {
  const extra = (process.env.ALLOWED_ORIGINS || "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  return ["https://mdpubgstore.github.io", "http://localhost:8080", "http://localhost:8123", ...extra];
}

function cors(event) {
  const origin = (event.headers && (event.headers.origin || event.headers.Origin)) || "";
  const allowed = origins();
  const ok = !origin || allowed.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin);
  return {
    ok,
    headers: {
      "Access-Control-Allow-Origin": ok && origin ? origin : allowed[0],
      Vary: "Origin",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    },
  };
}

function models() {
  const raw = (process.env.GEMINI_MODELS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return raw.length ? raw : DEFAULT_MODELS;
}

function safeParse(s) {
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}

/* منع SSRF: public http(s) فقط، وبلا عناوين داخلية */
function isPrivateHost(host) {
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const p = h.split(".").map(Number);
    if (p[0] === 10 || p[0] === 127 || p[0] === 0) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
  }
  if (h === "[::1]" || h === "::1") return true;
  return false;
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
  ).trim();
}

async function safeFetchText(rawUrl, signal) {
  let url;
  try { url = new URL(rawUrl); } catch { throw new Error("bad url"); }
  for (let hop = 0; hop < 4; hop++) {
    if (!/^https?:$/.test(url.protocol) || isPrivateHost(url.hostname)) throw new Error("blocked url");
    const r = await fetch(url.href, {
      signal,
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LuluaBot/1.0)", Accept: "text/html,*/*" },
    });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      url = new URL(r.headers.get("location"), url);
      continue;
    }
    if (!r.ok) throw new Error("http " + r.status);
    const ctype = r.headers.get("content-type") || "";
    if (!/text\/html|text\/plain|application\/(xhtml|json|ld\+json)/i.test(ctype)) throw new Error("not text");
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "", total = 0, done = false;
    while (!done) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.length;
      buf += dec.decode(chunk.value, { stream: true });
      if (total >= MAX_PAGE) { done = true; try { await reader.cancel(); } catch {} }
    }
    return htmlToText(buf).slice(0, 6000);
  }
  throw new Error("too many redirects");
}

async function callOpenAI(key, model, messages, signal) {
  return fetch(OPENAI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, messages }),
    signal,
  });
}

exports.handler = async (event) => {
  const c = cors(event);
  const reply = (statusCode, body) => ({ statusCode, headers: c.headers, body });
  if (!c.ok) return reply(403, JSON.stringify({ error: "origin not allowed" }));
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: c.headers, body: "" };
  if (event.httpMethod !== "POST") return reply(405, JSON.stringify({ error: "POST only" }));

  const ip = ((event.headers && (event.headers["x-nf-client-connection-ip"] || event.headers["x-forwarded-for"])) || "")
    .split(",")[0].trim() || "local";
  if (rateLimited(ip)) return reply(429, JSON.stringify({ error: "too many requests" }));

  const key = process.env.GEMINI_KEY;
  if (!key) return reply(503, JSON.stringify({ error: "GEMINI_KEY missing" }));

  const payload = safeParse(event.body);
  let messages = Array.isArray(payload.messages) ? payload.messages.slice(-16) : [];
  if (!messages.length) return reply(400, JSON.stringify({ error: "no messages" }));
  if ((event.body || "").length > MAX_BODY) return reply(413, JSON.stringify({ error: "payload too large" }));

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);

  try {
    if (payload.url) {
      try {
        const page = await safeFetchText(String(payload.url), ctrl.signal);
        if (page) {
          const last = messages.length - 1;
          const orig = messages[last];
          const txt = typeof orig.content === "string" ? orig.content : "لخّص الصفحة.";
          messages = messages.slice();
          messages[last] = { role: "user", content: `${txt}\n\n[محتوى الصفحة]\n${page}` };
        }
      } catch (e) {
        return reply(502, JSON.stringify({ error: "page fetch failed" }));
      }
    }

    let last = null;
    for (const model of models()) {
      const r = await callOpenAI(key, model, messages, ctrl.signal);
      if (r.ok) return reply(200, await r.text());
      last = { status: r.status };
      if (!SKIP_STATUS.includes(r.status)) break;
    }
    const status = last && last.status !== 429 ? last.status : 503;
    return reply(status, JSON.stringify({ error: "upstream unavailable" }));
  } catch (e) {
    const aborted = e && e.name === "AbortError";
    return reply(aborted ? 504 : 502, JSON.stringify({ error: aborted ? "timeout" : "upstream error" }));
  } finally {
    clearTimeout(timer);
  }
};
