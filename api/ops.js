/* سجل العمليات — Operations Log (Vercel serverless)
   متغيرات البيئة:
     OPS_BLOB   (إلزامي عمليًا: رابط مخزن JSON ثابت يُنشأ مرة واحدة)
     OPS_PIN    (اختياري: رمز تصفير السجل؛ بدونه التصفير معطّل)
     ALLOWED_ORIGINS (اختياري)
   التخزين: JSON واحد يُقرأ ويُكتب عبر fetch (بلا قاعدة بيانات خارجية معقدة). */

/* رمز التصفير: متغير البيئة OPS_PIN أولًا، وإلا الرمز الافتراضي (على الخادم فقط) */
const DEFAULT_PIN = "10101010";
/* العدّادات والأسماء تبقى للأبد؛ السجل التفصيلي يُحتفظ بآخر 2000 عملية */
const MAX_LOG = 2000;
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
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Ops-Pin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  return ok;
}

const EMPTY = () => ({
  visits: { total: 0, unique: 0 },
  chat: 0,
  downloads: 0,
  logins: 0,
  byItem: {},
  names: {},
  vids: [],
  log: [],
  updated: 0,
});
const MAX_NAMES = 300;

/* طبقة التخزين الدائم:
   1) Vercel Blob  (BLOB_READ_WRITE_TOKEN)
   2) Vercel KV / Upstash (KV_REST_API_URL + KV_REST_API_TOKEN)
   3) مخزن JSON خارجي (DEFAULT_BLOB أو OPS_BLOB) */
const STORE_KEY = "ops-log.json";

function mode() {
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) return "kv";
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob";
  const env = (process.env.OPS_BLOB || "").trim();
  if (env || DEFAULT_BLOB) return "json";
  return "";
}

function storeTarget() {
  const m = mode();
  if (m === "blob") return "https://blob.vercel-storage.com/" + STORE_KEY;
  if (m === "kv") return (process.env.KV_REST_API_URL || "").replace(/\/$/, "") + "/get/" + STORE_KEY;
  if (m === "json") return (process.env.OPS_BLOB || "").trim() || DEFAULT_BLOB;
  return "";
}

function storeHeaders(method) {
  const m = mode();
  if (m === "blob") {
    return { "Content-Type": "application/json", Authorization: "Bearer " + process.env.BLOB_READ_WRITE_TOKEN };
  }
  if (m === "kv") {
    return { Authorization: "Bearer " + process.env.KV_REST_API_TOKEN, "Content-Type": "application/json" };
  }
  return { "Content-Type": "application/json" };
}

async function readStore() {
  const m = mode();
  if (!m) return { store: EMPTY(), ready: false };
  try {
    const r = await fetch(storeTarget(), { headers: storeHeaders("GET"), cache: "no-store" });
    if (r.status === 404) return { store: EMPTY(), ready: true };
    if (!r.ok) return { store: EMPTY(), ready: false };
    let env = await r.json();
    /* KV يعيد غلافًا {result: ...} وقد تكون القيمة نصًّا مُرمَّزًا */
    let j = env && typeof env === "object" && "result" in env ? env.result : env;
    if (typeof j === "string") { try { j = JSON.parse(j); } catch (e) { j = null; } }
    if (!j || typeof j !== "object") j = {};
    const s = Object.assign(EMPTY(), j);
    s.visits = Object.assign({ total: 0, unique: 0 }, j.visits);
    s.byItem = j.byItem || {};
    s.names = j.names || {};
    s.logins = j.logins || 0;
    s.log = Array.isArray(j.log) ? j.log : [];
    s.vids = Array.isArray(j.vids) ? j.vids : [];
    return { store: s, ready: true };
  } catch (e) {
    return { store: EMPTY(), ready: false };
  }
}

async function writeStore(store) {
  const m = mode();
  if (!m) return false;
  store.updated = Date.now();
  try {
    let url = storeTarget();
    let method = "PUT";
    if (m === "kv") {
      url = (process.env.KV_REST_API_URL || "").replace(/\/$/, "") + "/set/" + STORE_KEY;
      method = "POST";
    }
    const r = await fetch(url, {
      method: method,
      headers: storeHeaders(method),
      body: JSON.stringify(store),
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

function pushLog(store, type, item, name) {
  store.log.unshift({ t: Date.now(), type: type, item: item || "", name: name || "" });
  if (store.log.length > MAX_LOG) store.log.length = MAX_LOG;
}

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return res.status(403).json({ error: "origin" });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET" && req.method !== "POST") return res.status(405).end();

  const ip = (req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "0")
    .toString().split(",")[0].trim();

  const pin = process.env.OPS_PIN || DEFAULT_PIN;

  if (req.method === "GET") {
    if (rateLimited(ip, 60)) return res.status(429).json({ error: "rate" });
    /* قراءة السجل محمية برمز */
    const given =
      (req.headers["x-ops-pin"] || "") + "" ||
      String((req.query && req.query.pin) || "");
    if (String(given) !== pin) return res.status(401).json({ error: "pin" });
    const { store, ready } = await readStore();
    return res.status(200).json({ ready: ready, data: store });
  }

  if (rateLimited(ip, 90)) return res.status(429).json({ error: "rate" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};

  const { store, ready } = await readStore();
  if (!ready) {
    return res.status(503).json({ error: "store", mode: mode() || "none" });
  }

  /* تصفير محمي برمز */
  if (body.reset) {
    if (!pin || String(body.pin || "") !== pin)
      return res.status(403).json({ error: "pin" });
    const fresh = EMPTY();
    const ok = await writeStore(fresh);
    return res.status(ok ? 200 : 502).json({ ok: ok, data: fresh });
  }

  const type = String(body.type || "");
  const item = String(body.item || "").slice(0, 120);
  const vid = String(body.vid || "").slice(0, 64);
  const nm = String(body.name || "").trim().slice(0, 40);

  /* تسجيل/تحديث اسم المستخدم (اختياري، من اختيار الزائر) */
  const touchName = () => {
    if (!nm) return;
    const cur = store.names[nm] || { first: Date.now(), n: 0 };
    cur.last = Date.now();
    cur.n = (cur.n || 0) + 1;
    store.names[nm] = cur;
    if (Object.keys(store.names).length > MAX_NAMES) {
      const oldest = Object.keys(store.names)
        .sort((a, b) => (store.names[a].last || 0) - (store.names[b].last || 0))[0];
      if (oldest) delete store.names[oldest];
    }
  };

  if (type === "login") {
    store.logins = (store.logins || 0) + 1;
    touchName();
    pushLog(store, "login", nm || "دخول", nm);
    const ok = await writeStore(store);
    if (!ok) return res.status(502).json({ error: "write" });
    return res.status(200).json({ ok: true });
  }

  if (type === "visit") {
    store.visits.total = (store.visits.total || 0) + 1;
    touchName();
    if (vid && store.vids.indexOf(vid) === -1) {
      store.vids.unshift(vid);
      if (store.vids.length > MAX_VIDS) store.vids.length = MAX_VIDS;
      store.visits.unique = (store.visits.unique || 0) + 1;
    }
    pushLog(store, "visit", item, nm);
  } else if (type === "chat") {
    store.chat = (store.chat || 0) + 1;
    touchName();
    pushLog(store, "chat", item || "الدردشة الفورية", nm);
  } else if (type === "download") {
    store.downloads = (store.downloads || 0) + 1;
    store.byItem[item] = (store.byItem[item] || 0) + 1;
    touchName();
    pushLog(store, "download", item, nm);
  } else {
    return res.status(400).json({ error: "type" });
  }

  const ok = await writeStore(store);
  if (!ok) return res.status(502).json({ error: "write" });
  return res.status(200).json({ ok: true });
};
