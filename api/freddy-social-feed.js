const SOURCE = "https://realtyflow.chatgenius.pro/api/public/freddy-social-feed";
module.exports = async function handler(req, res) {
  if (req.method !== "GET") { res.statusCode = 405; res.setHeader("Allow","GET"); return res.end(); }
  res.setHeader("Content-Type","application/json; charset=utf-8");
  try {
    const response = await fetch(SOURCE, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(6000), redirect:"error" });
    if (!response.ok) throw new Error("Feed unavailable");
    const payload = await response.json();
    if (!Array.isArray(payload.items)) throw new Error("Invalid feed");
    res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=300");
    return res.end(JSON.stringify({ items: payload.items.slice(0,12) }));
  } catch {
    res.statusCode = 503;
    res.setHeader("Cache-Control", "no-store");
    return res.end(JSON.stringify({ error: "Feed unavailable" }));
  }
};