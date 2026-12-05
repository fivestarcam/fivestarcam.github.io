-- MeterForge "Get notified" list. Safe to run repeatedly (the deploy workflow does) and purely additive:
-- it only creates things that are missing and never drops, alters or rewrites existing rows.
CREATE TABLE IF NOT EXISTS subscribers (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  source          TEXT,                 -- which form on the page (for example "hero" or "cta")
  consent         INTEGER NOT NULL,     -- 1 = ticked / agreed when they submitted
  ip_hash         TEXT,                 -- LEGACY: no longer written (older rows may hold a value, see README)
  user_agent      TEXT,                 -- LEGACY: no longer written (older rows may hold a value, see README)
  unsubscribed_at TEXT                  -- set (UTC ISO) when someone opts out; NULL = still subscribed
);
CREATE INDEX IF NOT EXISTS idx_subscribers_created_at ON subscribers (created_at);

-- Short-lived record of attempts, used only to rate limit. ip_hash is a peppered SHA-256 of the visitor's
-- IPv4 address or IPv6 /64 (or the word "global"); never the address itself. The function deletes rows
-- older than 24 hours on every sign-up.
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_ip ON rate_limits (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_rate_limits_created ON rate_limits (created_at);
