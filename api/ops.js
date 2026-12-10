/* سجل العمليات — Operations Log (Vercel serverless)
   متغيرات البيئة:
     OPS_BLOB   (إلزامي عمليًا: رابط مخزن JSON ثابت يُنشأ مرة واحدة)
     OPS_PIN    (اختياري: رمز تصفير السجل؛ بدونه التصفير معطّل)
     ALLOWED_ORIGINS (اختياري)
   التخزين: JSON واحد يُقرأ ويُكتب عبر fetch (بلا قاعدة بيانات خارجية معقدة). */

/* رمز التصفير: متغير البيئة OPS_PIN أولًا، وإلا الرمز الافتراضي (على الخادم فقط) */
const DEFAULT_PIN = "7391";
const MAX_LOG = 500;
const MAX_VIDS = 1000;
/* مخزن احتياطي يُنشأ مرة واحدة عبر jsonblob ثم يُثبَّت هنا */
const DEFAULT_BLOB = "";

const buckets = new Map();
function rateLimited(ip, max) {
  const now = Date.now();
  const b = buckets.get(ip) || { start: now, n: 0 };
  if (now - b.start > 60000) { b.start = now; b.n = 0; }
  b.n += 1;
  buckets.set(ip, b);
  if (buckets.size > 5000) buckets.clear();
  return b.n > max;
}

function origins() {
  const extra = (process.env.ALLOWED_ORIGINS || "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  return ["https://mdpubgstore.github.io", ...extra];
}

function cors(req, res) {
  const origin = req.headers.origin || "";
  const allowed = origins();
  const ok = !origin || allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  res.setHeader("Access-Control-Allow-Origin", ok && origin ? origin : allowed[0]);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  return ok;
}

const EMPTY = () => ({
  visits: { total: 0, unique: 0 },
  chat: 0,
  downloads: 0,
  byItem: {},
  vids: [],
  log: [],
  updated: 0,
});

function blobUrl() {
  const env = (process.env.OPS_BLOB || "").trim();
  return env || DEFAULT_BLOB;
}

/* إنشاء مخزن جديد مرة واحدة (يُستخدم عند الإعداد الأولي فقط) */
async function createStore() {
  try {
    const r = await fetch("https://api.jsonblob.com/api/jsonBlob", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(EMPTY()),
    });
    if (!r.ok) return null;
    const loc = r.headers.get("location") || r.headers.get("Location");
    return loc && /^https:\/\//.test(loc) ? loc : null;
  } catch (e) {
    return null;
  }
}

async function readStore() {
  const url = blobUrl();
  if (!url) return { store: EMPTY(), ready: false };
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return { store: EMPTY(), ready: false };
    const j = await r.json();
    const s = Object.assign(EMPTY(), j || {});
    s.visits = Object.assign({ total: 0, unique: 0 }, j && j.visits);
    s.byItem = (j && j.byItem) || {};
    s.log = Array.isArray(j && j.log) ? j.log : [];
    s.vids = Array.isArray(j && j.vids) ? j.vids : [];
    return { store: s, ready: true };
  } catch (e) {
    return { store: EMPTY(), ready: false };
  }
}

async function writeStore(store) {
  const url = blobUrl();
  if (!url) return false;
  store.updated = Date.now();
  try {
    const r = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(store),
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

function pushLog(store, type, item) {
  store.log.unshift({ t: Date.now(), type: type, item: item || "" });
  if (store.log.length > MAX_LOG) store.log.length = MAX_LOG;
}

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return res.status(403).json({ error: "origin" });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET" && req.method !== "POST") return res.status(405).end();

  const ip = (req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "0")
    .toString().split(",")[0].trim();

  if (req.method === "GET") {
    if (rateLimited(ip, 60)) return res.status(429).json({ error: "rate" });
    const { store, ready } = await readStore();
    return res.status(200).json({ ready: ready, data: store });
  }

  if (rateLimited(ip, 90)) return res.status(429).json({ error: "rate" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};

  const { store, ready } = await readStore();
  if (!ready) {
    if (body.create) {
      const url = await createStore();
      if (url) return res.status(200).json({ ok: true, blob: url });
      return res.status(502).json({ error: "create" });
    }
    return res.status(503).json({ error: "store" });
  }

  /* تصفير محمي برمز */
  if (body.reset) {
    const pin = process.env.OPS_PIN || DEFAULT_PIN;
    if (!pin || String(body.pin || "") !== pin)
      return res.status(403).json({ error: "pin" });
    const fresh = EMPTY();
    const ok = await writeStore(fresh);
    return res.status(ok ? 200 : 502).json({ ok: ok, data: fresh });
  }

  const type = String(body.type || "");
  const item = String(body.item || "").slice(0, 120);
  const vid = String(body.vid || "").slice(0, 64);

  if (type === "visit") {
    store.visits.total = (store.visits.total || 0) + 1;
    if (vid && store.vids.indexOf(vid) === -1) {
      store.vids.unshift(vid);
      if (store.vids.length > MAX_VIDS) store.vids.length = MAX_VIDS;
      store.visits.unique = (store.visits.unique || 0) + 1;
    }
    pushLog(store, "visit", item);
  } else if (type === "chat") {
    store.chat = (store.chat || 0) + 1;
    pushLog(store, "chat", item || "الدردشة الفورية");
  } else if (type === "download") {
    store.downloads = (store.downloads || 0) + 1;
    store.byItem[item] = (store.byItem[item] || 0) + 1;
    pushLog(store, "download", item);
  } else {
    return res.status(400).json({ error: "type" });
  }

  const ok = await writeStore(store);
  if (!ok) return res.status(502).json({ error: "write" });
  return res.status(200).json({ ok: true });
};
