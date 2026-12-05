-- MeterForge "Get notified" list. Safe to run repeatedly (the deploy workflow does).
CREATE TABLE IF NOT EXISTS subscribers (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  source          TEXT,                 -- which form on the page (for example "hero" or "cta")
  consent         INTEGER NOT NULL,     -- 1 = ticked / agreed when they submitted
  ip_hash         TEXT,                 -- salted SHA-256, never the raw address
  user_agent      TEXT,                 -- truncated
  unsubscribed_at TEXT                  -- set (UTC ISO) when someone opts out; NULL = still subscribed
);
CREATE INDEX IF NOT EXISTS idx_subscribers_created_at ON subscribers (created_at);

-- Short-lived record of attempts, used only to rate limit. Old rows are pruned by the function.
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_ip ON rate_limits (ip_hash, created_at);
