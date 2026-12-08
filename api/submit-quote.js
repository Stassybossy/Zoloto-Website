import { put } from "@vercel/blob";

const ALLOWED_ORIGINS = new Set([
  "https://www.zolotoservices.com",
  "https://zolotoservices.com",
]);

// Strip control characters except tab/newline, trim, and cap length.
const S = (v, n) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, n);

function originAllowed(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return !!process.env.VERCEL_URL && origin === "https://" + process.env.VERCEL_URL;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!originAllowed(req.headers.origin)) return res.status(403).json({ error: "forbidden" });

  const b = req.body && typeof req.body === "object" ? req.body : {};

  // Honeypot filled = bot. Pretend success so it doesn't retry.
  if (b.hp) return res.status(200).json({ ok: true });

  let firstName = S(b.firstName, 100);
  let lastName = S(b.lastName, 100);
  const name = S(b.name, 120);
  if (!firstName && !lastName && name) {
    const parts = name.split(/\s+/);
    firstName = parts.shift() || "";
    lastName = parts.join(" ");
  }

  const phone = S(b.phone, 40);
  const email = S(b.email, 120);
  const timeline = S(b.timeline, 60);
  const page = S(b.page, 80);
  const details = [
    S(b.details, 3000),
    timeline ? "Timeline: " + timeline : "",
    page ? "Submitted from: " + page : "",
  ].filter(Boolean).join("\n");

  if (phone.replace(/\D/g, "").length < 7 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "phone or email required" });
  }

  const sub = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
    ts: Date.now(),
    firstName,
    lastName,
    name,
    phone,
    email,
    service: S(b.service, 120),
    details,
  };

  try {
    await put("quotes/" + sub.id + ".json", JSON.stringify(sub), {
      access: "public",
      addRandomSuffix: true,
      contentType: "application/json",
    });
  } catch {
    return res.status(500).json({ error: "storage failed" });
  }
  return res.status(200).json({ ok: true });
}
