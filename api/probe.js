/* مؤقت: فحص متاجر JSON مجانية من خادم Vercel — يُحذف بعد الاختيار */
const UUID = "6f1c9a2e-4b7d-4c3a-9e21-77c2b5d8e4a1";
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const CANDIDATES = [
  { n: "jsonblob+UA", create: "https://api.jsonblob.com/api/jsonBlob", headers: { "User-Agent": UA, "Accept": "application/json" } },
  { n: "kvdb-uuid", create: "https://kvdb.io/" + UUID, method: "PUT", headers: { "Content-Type": "application/json" } },
  { n: "kvstore", create: "https://api.kvstore.io/v1/kv/opsprobe", headers: { "Content-Type": "application/json" } },
  { n: "jsonstorage.net-plain", create: "https://api.jsonstorage.net/v1/json" },
  { n: "jsonbin-org", create: "https://api.jsonbin.org/v1/bins" },
  { n: "jsonblob-www", create: "https://jsonblob.com/api/jsonBlob", headers: { "User-Agent": UA, "Accept": "application/json" } },
  { n: "npoint-post", create: "https://api.npoint.io/" },
  { n: "jsonh", create: "https://api.jsonh.io/v1/json" },
];

async function tryOne(c) {
  const out = { name: c.n };
  try {
    const r = await fetch(c.create, {
      method: c.method || "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, c.headers || {}),
      body: JSON.stringify({ probe: 1 }),
    });
    out.status = r.status;
    out.loc = r.headers.get("location") || "";
    out.body = (await r.text()).slice(0, 160);
  } catch (e) {
    out.err = String(e && e.message || e);
  }
  return out;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  const results = [];
  for (const c of CANDIDATES) results.push(await tryOne(c));
  return res.status(200).json(results);
};
