/* مؤقت: اختبار صيغ الكتابة على Blob — يُحذف بعده */
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  const token = process.env.BLOB_READ_WRITE_TOKEN || "";
  const url = "https://blob.vercel-storage.com/ops-probe.json";
  const tries = [
    { n: "put-v7", o: { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, "x-api-version": "7" } } },
    { n: "post", o: { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, "x-api-version": "16" } } },
    { n: "put-noct", o: { method: "PUT", headers: { Authorization: "Bearer " + token, "x-api-version": "16" } } },
    { n: "put-blob-type", o: { method: "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, "x-api-version": "16", "x-blob-content-type": "application/json" } } },
    { n: "put-noauth", o: { method: "PUT", headers: { "Content-Type": "application/json" } } },
  ];
  const out = { tokenLen: token.length };
  for (const t of tries) {
    try {
      const r = await fetch(url, Object.assign({ body: JSON.stringify({ a: 1 }) }, t.o));
      out[t.n] = { s: r.status, b: (await r.text()).slice(0, 160) };
    } catch (e) { out[t.n] = { e: String(e.message || e) }; }
  }
  return res.status(200).json(out);
};
