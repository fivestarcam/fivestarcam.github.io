// POST /api/notify : saves a "Get notified" sign-up to the D1 database (binding DB).
// Body (JSON or form-encoded): { email, source, consent, website }
//   website  hidden honeypot field; anything in it is treated as a bot.

const MAX_BODY = 2048;          // bytes
const MAX_PER_HOUR = 5;         // attempts per IP hash per hour
const HOST_OK = /^(meterforge\.app|www\.meterforge\.app|meterforge\.pages\.dev|[a-z0-9-]+\.meterforge\.pages\.dev|fivestarcam\.github\.io|localhost)$/i;
const NOTIFY_MAX_PER_HOUR = 20; // owner emails per hour; beyond this sign-ups are still stored, just not emailed
const PRODUCTION_HOST = "meterforge.app";
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function originAllowed(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const u = new URL(origin);
    return (u.protocol === "https:" || u.hostname === "localhost") && HOST_OK.test(u.hostname);
  } catch {
    return false;
  }
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function readBody(request) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY) return null;
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) return null;
  const type = (request.headers.get("content-type") || "").toLowerCase();
  if (type.includes("application/json")) {
    const data = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  }
  return Object.fromEntries(new URLSearchParams(text));
}

function truthy(v) {
  return v === true || v === 1 || (typeof v === "string" && ["true", "1", "on", "yes"].includes(v.toLowerCase()));
}

// Emails the owner about a NEW sign-up through the meterforge-mailer Worker (service binding MAILER).
// Runs after the response is sent (waitUntil) and never throws, so email problems cannot affect visitors.
// Only production emails by default; previews stay quiet unless NOTIFY_ON_PREVIEW=1 (set by the workflow's test option).
async function notifyOwner({ request, env }, email, source) {
  try {
    if (!env.MAILER) return;
    const host = new URL(request.url).hostname.toLowerCase();
    const isProd = host === PRODUCTION_HOST;
    if (!isProd && env.NOTIFY_ON_PREVIEW !== "1") return;

    // Flood guard: this sign-up is already stored, so the count includes it.
    const since = new Date(Date.now() - 3600 * 1000).toISOString();
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE created_at > ?").bind(since).first();
    if ((recent?.n ?? 0) > NOTIFY_MAX_PER_HOUR) {
      console.log("owner email skipped: more than " + NOTIFY_MAX_PER_HOUR + " sign-ups in the last hour");
      return;
    }
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM subscribers WHERE unsubscribed_at IS NULL").first();

    const now = new Date();
    const at = (tz) => new Intl.DateTimeFormat("en-AU", { timeZone: tz, dateStyle: "medium", timeStyle: "short", hour12: false }).format(now);
    const text = [
      "Someone just signed up to the MeterForge Get notified list.",
      "",
      "Email:  " + email,
      "Form:   " + (source || "unknown"),
      "Time:   " + at("Australia/Sydney") + " (Sydney) / " + at("UTC") + " UTC",
      "Total:  " + (total?.n ?? "?") + " active subscribers",
    ];
    if (!isProd) text.push("Host:   " + host + " (preview test)");

    const res = await env.MAILER.fetch("https://mailer/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subject: (isProd ? "" : "[preview] ") + "New MeterForge sign-up: " + email, text: text.join("\n") }),
    });
    if (!res.ok) console.error("owner email failed", res.status, (await res.text()).slice(0, 200));
  } catch (err) {
    console.error("owner email error", err && err.message);
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") {
    return json({ ok: false, error: "Method not allowed." }, 405, { allow: "POST" });
  }
  if (!originAllowed(request)) {
    return json({ ok: false, error: "Forbidden." }, 403);
  }

  let data;
  try {
    data = await readBody(request);
  } catch {
    return json({ ok: false, error: "Could not read the request." }, 400);
  }
  if (data === null) return json({ ok: false, error: "Request too large." }, 413);

  // Honeypot: look successful, store nothing.
  if (typeof data.website === "string" && data.website.trim() !== "") {
    return json({ ok: true, status: "added" });
  }

  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email) || email.split("@")[0].length > 64) {
    return json({ ok: false, error: "Please enter a valid email address." }, 400);
  }
  if (!truthy(data.consent)) {
    return json({ ok: false, error: "Please agree to be emailed about MeterForge." }, 400);
  }
  const source = typeof data.source === "string" ? data.source.replace(/[^a-z0-9_-]/gi, "").slice(0, 32) || null : null;

  if (!env.DB) return json({ ok: false, error: "Sign-ups are unavailable right now." }, 503);

  try {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const day = new Date().toISOString().slice(0, 10);
    const ipHash = await sha256Hex(`${env.IP_PEPPER || "meterforge"}|${day}|${ip}`);

    // Rate limit: count recent attempts, record this one, prune old rows.
    const since = new Date(Date.now() - 3600 * 1000).toISOString();
    const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE ip_hash = ? AND created_at > ?")
      .bind(ipHash, since).first();
    if ((row?.n ?? 0) >= MAX_PER_HOUR) {
      return json({ ok: false, error: "Too many attempts. Please try again later." }, 429, { "retry-after": "3600" });
    }
    await env.DB.batch([
      env.DB.prepare("INSERT INTO rate_limits (ip_hash) VALUES (?)").bind(ipHash),
      env.DB.prepare("DELETE FROM rate_limits WHERE created_at < ?").bind(new Date(Date.now() - 24 * 3600 * 1000).toISOString()),
    ]);

    const ua = (request.headers.get("user-agent") || "").slice(0, 200) || null;
    const res = await env.DB.prepare(
      "INSERT INTO subscribers (email, source, consent, ip_hash, user_agent) VALUES (?, ?, 1, ?, ?) ON CONFLICT(email) DO NOTHING"
    ).bind(email, source, ipHash, ua).run();
    const added = (res.meta?.changes ?? 0) > 0;
    if (added) context.waitUntil(notifyOwner(context, email, source));
    return json({ ok: true, status: added ? "added" : "already" });
  } catch (err) {
    console.error("notify failed", err && err.message);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
