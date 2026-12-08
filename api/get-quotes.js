import { list } from "@vercel/blob";
import { timingSafeEqual } from "node:crypto";

function keyMatches(given, expected) {
  if (!expected || !given) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "x-api-key");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "GET only" });

  const key = req.headers["x-api-key"] || new URL(req.url, "https://x").searchParams.get("key") || "";
  if (!keyMatches(key, process.env.CRM_SYNC_KEY)) {
    return res.status(401).json({ error: "unauthorized" });
  }

  try {
    const { blobs } = await list({ prefix: "quotes/", limit: 1000 });
    const subs = await Promise.all(
      blobs.map(async (b) => {
        try { return await (await fetch(b.url)).json(); } catch { return null; }
      })
    );
    const clean = subs.filter(Boolean).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    return res.status(200).json(clean);
  } catch {
    return res.status(500).json({ error: "storage unavailable" });
  }
}
