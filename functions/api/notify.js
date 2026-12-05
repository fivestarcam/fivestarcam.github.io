// POST /api/notify : saves a "Get notified" sign-up to the D1 database (binding DB).
// GET  /api/notify : { ok, turnstileSiteKey } so the page can show the optional Turnstile check.
// Body (JSON or form-encoded): { email, source, consent, kx_trap, turnstileToken }
//   kx_trap  hidden honeypot field (old name: website); anything in it is treated as a bot.
//
// Optional settings (Pages project > Settings > Variables and Secrets, or `wrangler pages secret put`):
//   IP_PEPPER          secret. Long random string. Without it there is NO per-visitor rate limit
//                      (a global safety cap is used instead and a warning is logged). IPs are never stored raw.
//   TURNSTILE_SITE_KEY public key of a Cloudflare Turnstile widget (variable).
//   TURNSTILE_SECRET   its secret key (secret). The check is enforced only when BOTH are set.
// The response is identical for a new address and one already on the list, so the form cannot be
// used to find out who is subscribed.

const MAX_BODY = 2048;          // bytes
const MAX_PER_HOUR = 5;         // attempts per visitor key per rolling hour
const GLOBAL_MAX_PER_HOUR = 300; // safety cap across everyone, used only when IP_PEPPER is not set
const KEEP_MS = 24 * 3600 * 1000; // rate-limit rows are deleted after 24 hours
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

// One key per visitor: the exact IPv4 address, or the /64 network of an IPv6 address (a single
// home connection owns a whole /64, so per-address keys would be trivially dodged).
function ipKey(ip) {
  if (!ip.includes(":")) return ip;
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1); // IPv4-mapped IPv6
  const [a, b] = ip.split("::");
  const front = a ? a.split(":") : [];
  const back = b ? b.split(":") : [];
  const groups = b === undefined ? front : [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  return groups.slice(0, 4).map((g) => g.padStart(4, "0")).join(":") + "::/64";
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

function ok() {
  return json({ ok: true });
}

// Cloudflare Turnstile server check. Returns true / false, or null if Cloudflare could not be reached.
async function turnstileValid(env, token) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const out = await res.json();
    return out && out.success === true;
  } catch (err) {
    console.error("turnstile verify failed", err && err.message);
    return null;
  }
}

function truthy(v) {
  return v === true || v === 1 || (typeof v === "string" && ["true", "1", "on", "yes"].includes(v.toLowerCase()));
}

// Emails the owner about a NEW sign-up through the meterforge-mailer Worker (service binding MAILER).
// Runs after the response is sent (waitUntil) and never throws, so email problems cannot affect visitors.
// Only production emails; previews never do (they have no MAILER binding either).
async function notifyOwner({ request, env }, email, source) {
  try {
    if (!env.MAILER) return;
    const host = new URL(request.url).hostname.toLowerCase();
    const isProd = host === PRODUCTION_HOST;
    if (!isProd) return; // previews never email the owner (they have no MAILER binding either)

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
  const turnstileOn = !!(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET);

  if (request.method === "GET") {
    return json({ ok: true, turnstileSiteKey: turnstileOn ? String(env.TURNSTILE_SITE_KEY) : null });
  }
  if (request.method !== "POST") {
    return json({ ok: false, error: "Method not allowed." }, 405, { allow: "GET, POST" });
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

  // Honeypot: look successful, store nothing. Logged (no address, no IP) so bot waves show up in the logs.
  const trap = data.kx_trap ?? data.website;
  if (typeof trap === "string" && trap.trim() !== "") {
    console.log("honeypot hit: sign-up ignored");
    return ok();
  }

  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const local = email.split("@")[0];
  if (!email || email.length > 254 || !EMAIL_RE.test(email) || local.length > 64 || /^[=+\-@]/.test(local)) {
    return json({ ok: false, error: "Please enter a valid email address." }, 400);
  }
  if (!truthy(data.consent)) {
    return json({ ok: false, error: "Please agree to be emailed about MeterForge." }, 400);
  }
  const source = typeof data.source === "string" ? data.source.replace(/[^a-z0-9_-]/gi, "").slice(0, 32) || null : null;

  if (!env.DB) return json({ ok: false, error: "Sign-ups are unavailable right now." }, 503);

  if (turnstileOn) {
    const valid = await turnstileValid(env, data.turnstileToken);
    if (valid === null) return json({ ok: false, error: "Something went wrong. Please try again." }, 503);
    if (!valid) return json({ ok: false, error: "Please complete the security check and try again." }, 400);
  }

  try {
    // Rate limit. Insert this attempt first, then count the last hour in the same atomic batch, so parallel
    // requests cannot all slip under the limit. Rows are deleted after 24 hours (index on created_at).
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const since = new Date(now - 3600 * 1000).toISOString();
    const expired = new Date(now - KEEP_MS).toISOString();
    let key, max;
    if (env.IP_PEPPER) {
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      key = await sha256Hex(`${env.IP_PEPPER}|${ipKey(ip)}`);
      max = MAX_PER_HOUR;
    } else {
      // Never hash with a public default pepper: without a secret there is no per-visitor limit.
      console.warn("IP_PEPPER is not set: no per-visitor rate limit; using the global cap" + (turnstileOn ? " plus Turnstile" : " (Turnstile is not configured either)"));
      key = "global";
      max = GLOBAL_MAX_PER_HOUR;
    }
    const results = await env.DB.batch([
      env.DB.prepare("INSERT INTO rate_limits (ip_hash, created_at) VALUES (?, ?)").bind(key, nowIso),
      env.DB.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE ip_hash = ? AND created_at > ?").bind(key, since),
      env.DB.prepare("DELETE FROM rate_limits WHERE created_at < ?").bind(expired),
    ]);
    if ((results[1].results?.[0]?.n ?? 0) > max) {
      return json({ ok: false, error: "Too many attempts. Please try again later." }, 429, { "retry-after": "3600" });
    }

    // Stored: email, time, which form, consent. No IP and no user agent.
    const res = await env.DB.prepare(
      "INSERT INTO subscribers (email, source, consent) VALUES (?, ?, 1) ON CONFLICT(email) DO NOTHING"
    ).bind(email, source).run();
    if ((res.meta?.changes ?? 0) > 0) context.waitUntil(notifyOwner(context, email, source));
    return ok();
  } catch (err) {
    console.error("notify failed", err && err.message);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
