/* مؤقت: تشخيص KV — يُحذف بعده */
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  const url = (process.env.KV_REST_API_URL || "").replace(/\/$/, "");
  const tok = process.env.KV_REST_API_TOKEN || "";
  const out = { hasUrl: !!url, hasTok: !!tok, urlHost: url ? url.split("/")[2] : "" };
  if (!url || !tok) return res.status(200).json(out);
  const h = { Authorization: "Bearer " + tok, "Content-Type": "application/json" };
  try {
    const s = await fetch(url + "/set/ops-test", { method: "POST", headers: h, body: JSON.stringify({ hello: 1 }) });
    out.set = { s: s.status, b: (await s.text()).slice(0, 200) };
    const g = await fetch(url + "/get/ops-test", { headers: h });
    out.get = { s: g.status, b: (await g.text()).slice(0, 200) };
    const g2 = await fetch(url + "/get/ops-log.json", { headers: h });
    out.getKey = { s: g2.status, b: (await g2.text()).slice(0, 200) };
    const s2 = await fetch(url + "/set/ops-log.json", { method: "POST", headers: h, body: JSON.stringify({ visits: { total: 1, unique: 1 }, chat: 0, downloads: 0, byItem: {}, vids: [], log: [], updated: Date.now() }) });
    out.setKey = { s: s2.status, b: (await s2.text()).slice(0, 200) };
  } catch (e) { out.err = String(e.message || e); }
  return res.status(200).json(out);
};
