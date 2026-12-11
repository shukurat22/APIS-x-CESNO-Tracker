// Shared tracker storage. Needs env vars: TEAM_PASSWORD, and Upstash Redis REST
// credentials (KV_REST_API_URL / KV_REST_API_TOKEN, added by the Vercel integration).
const crypto = require("crypto");
// Finds the Redis REST credentials even when Vercel added a custom prefix
// (for example APISX_CESNO_KV_REST_API_URL).
function findEnv(patterns) {
  for (const re of patterns) {
    const k = Object.keys(process.env).find((n) => re.test(n) && process.env[n]);
    if (k) return process.env[k];
  }
}
const URL_ = findEnv([/^KV_REST_API_URL$/, /REST_API_URL$/, /UPSTASH_REDIS_REST_URL$/]);
const TOKEN = findEnv([/^KV_REST_API_TOKEN$/, /REST_API_TOKEN$/, /UPSTASH_REDIS_REST_TOKEN$/]);

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const pw = process.env.TEAM_PASSWORD;
  if (!URL_ || !TOKEN) return res.status(503).json({ error: "storage_not_configured" });
  if (!pw) return res.status(503).json({ error: "password_not_configured" });
  if (!same(req.headers["x-team-password"] || "", pw)) return res.status(401).json({ error: "unauthorized" });
  try {
    if (req.method === "GET") {
      const t = String((req.query && req.query.t) || "");
      if (!/^(ncec|lppm)$/.test(t)) return res.status(400).json({ error: "bad_tracker" });
      const arr = (await redis(["HGETALL", "tracker:" + t])) || [];
      const fields = {};
      for (let i = 0; i < arr.length; i += 2) fields[arr[i]] = arr[i + 1];
      return res.status(200).json({ fields });
    }
    if (req.method === "POST") {
      const b = req.body || {};
      if (!/^(ncec|lppm)$/.test(String(b.t))) return res.status(400).json({ error: "bad_tracker" });
      const keys = Object.keys(b.set || {});
      if (!keys.length || keys.length > 200) return res.status(400).json({ error: "bad_payload" });
      const cmd = ["HSET", "tracker:" + b.t];
      for (const k of keys) {
        const v = String(b.set[k]);
        if (!/^[a-z]+\.\d+$/.test(k) || v.length > 5000) return res.status(400).json({ error: "bad_field" });
        cmd.push(k, v);
      }
      await redis(cmd);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "method_not_allowed" });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
};
