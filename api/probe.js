/* مؤقت: يعرض أسماء متغيرات البيئة المتاحة (بدون قيم) — يُحذف بعد الاستخدام */
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).end();
  const keys = [
    "BLOB_READ_WRITE_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "KV_URL",
    "KV_REST_API_READ_ONLY_TOKEN", "POSTGRES_URL", "DATABASE_URL", "EDGE_CONFIG",
    "GEMINI_KEY", "OPS_BLOB", "OPS_PIN", "ALLOWED_ORIGINS",
  ];
  return res.status(200).json(keys.map((k) => ({ k: k, set: !!process.env[k] })));
};
