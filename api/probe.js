/* مؤقت: فحص متاجر JSON مجانية من خادم Vercel — يُحذف بعد الاختيار */
const CANDIDATES = [
  { n: "jsonblob", create: "https://api.jsonblob.com/api/jsonBlob" },
  { n: "jsonstorage.io", create: "https://api.jsonstorage.io/v1/json" },
  { n: "kvdb", create: "https://kvdb.io/opsprobe1" },
  { n: "jsonstorage.net", create: "https://api.jsonstorage.net/v1/json" },
  { n: "jsonbox", create: "https://api.jsonbox.io/opsprobe1" },
  { n: "npoint", create: "https://api.npoint.io/" },
  { n: "jsonbin", create: "https://api.jsonbin.io/v3/b" },
  { n: "jsons", create: "https://api.jsons.io/v1/json" },
];

async function tryOne(c) {
  const out = { name: c.n };
  try {
    const r = await fetch(c.create, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
