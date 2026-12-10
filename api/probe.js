/* مؤقت: تشخيص كتابة المخزن — يُحذف بعده */
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  const out = { blob: !!process.env.BLOB_READ_WRITE_TOKEN, kv: !!process.env.KV_REST_API_URL };
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const url = "https://blob.vercel-storage.com/ops-probe.json";
    const h = { "Content-Type": "application/json", Authorization: "Bearer " + process.env.BLOB_READ_WRITE_TOKEN };
    const w = await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({ a: 1 }) });
    out.put = { status: w.status, body: (await w.text()).slice(0, 300) };
    const g = await fetch(url, { headers: h });
    out.get = { status: g.status, body: (await g.text()).slice(0, 200) };
    if (!w.ok) {
      const w2 = await fetch(url, {
        method: "PUT",
        headers: Object.assign({}, h, { "x-api-version": "16" }),
        body: JSON.stringify({ a: 2 }),
      });
      out.putV16 = { status: w2.status, body: (await w2.text()).slice(0, 300) };
    }
  }
  return res.status(200).json(out);
};
