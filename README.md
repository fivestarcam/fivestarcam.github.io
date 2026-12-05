# MeterForge website

The "coming soon" brochure site for MeterForge, served by Cloudflare Pages at
<https://meterforge.app/> (the production address; `meterforge.pages.dev` and
`www.meterforge.app` redirect to it through `functions/_middleware.js`).

Plain static HTML, CSS and a little JavaScript. No build step, no framework and no
dependencies: edit a file, refresh the browser, push.

## Files

```
index.html          the home page: hero, features, how it works, styles, sign-up, FAQ
privacy.html        privacy policy (keep this URL: it has been linked from elsewhere)
404.html            "page not found" (GitHub Pages serves it for any missing page)
styles.css          all styling, colours at the top (dark first, light underneath)
main.js             sign-up form settings and behaviour, mobile menu, tap-to-enlarge screenshots,
                    header border, scroll reveals
favicon.ico         browser tab icon (also assets/icons/favicon.svg)
site.webmanifest    name and icons for "add to home screen"
robots.txt          lets search engines in and points at the sitemap
sitemap.xml         list of pages and images for search engines
.nojekyll           tells GitHub Pages to serve the files exactly as they are
logo.png            the old icon file, kept so existing links to it keep working
assets/
  img/              screenshots (WebP) and og-image.jpg, the social-share picture. Each is up to four
                    files: name.webp (desktop, dark), name-light.webp, and name-m.webp / name-m-light.webp
                    (wider phone crops where a crop helps)
  icons/            favicon, Apple touch icon, app icons and logo sizes
tools/
  make-images.py    optional: rebuilds the screenshots and icons from the app
```

## Preview it locally

From this folder:

```bash
python3 -m http.server 8000
```

then open <http://localhost:8000>. Press Ctrl+C in the terminal to stop it.
(Opening `index.html` straight from Finder mostly works too, but the server shows it
exactly as GitHub Pages will.)

## Publish

Pushing `main` publishes the live site through Cloudflare Pages (see
`.github/workflows/deploy.yml`); any other branch gets a preview at
`https://<branch>.meterforge.pages.dev` (previews use their own database,
`meterforge-subscribers-preview`, and never touch the production list or the mailer):

```bash
git add index.html styles.css   # name the files you changed; avoid "git add -A" (it can pick up stray files)
git commit -m "Describe the change"
git push origin main
```

Only `main` and `redesign` deploy (see the `branches:` filter in the workflow; tags never do). The upload
is an allowlist: a new page or file type must be added to the "Collect site files" step.

Work on another branch (for example `redesign`) and merge it into `main` when you
are happy; nothing goes live until it is on `main`.

## Common edits

- **Words**: all copy is in `index.html`, in order down the page. Each section starts
  with a comment such as `<!-- Features -->`.
- **Colours**: the `:root` block at the top of `styles.css`. The values match the app's
  own palette. The `prefers-color-scheme: light` block below it is the light version,
  used when the visitor's computer is in light mode.
- **FAQ**: each question is a `<details>` block near the bottom of `index.html`. Copy
  one to add a question.
- **Seed styles**: the `<ul class="chips">` lists in the Styles section (new styles carry `class="is-new"`).
- **Screenshots**: run the script below. Each screenshot is a `<picture>` with a phone crop
  (`-m`, used at 640 px wide and under), a light version (used when the visitor's system is in
  light mode) and the desktop dark default. If a picture's size changes, update the `width` and
  `height` on its `<img>` and `<source>` tags so the page does not jump while loading. JavaScript
  wraps each one in a button that opens it full size (the desktop picture, scrollable on phones).
- **Mobile menu**: the `<button class="menu-toggle">` in the header; the same links as the desktop
  nav, shown as a full-width panel at 900 px wide and under.
- **Launch day**: change the "Coming soon" line in the hero, swap the "Get notified"
  buttons for download links, and update the FAQ answers about release and price.

## The "Get notified" form

Both forms (`data-source="hero"` and `"cta"`) post JSON to `/api/notify`, a Cloudflare
Pages Function that stores the address in D1 (see "Get notified list" below). It only
works on Cloudflare Pages (the live site and previews), not on GitHub Pages or
`python3 -m http.server`. The contact address shown if a sign-up fails is `contactEmail`
in `main.js`; it also appears in `index.html` (footer and `<noscript>` notes) and
`privacy.html`, so search for it to change it everywhere.

## Refreshing the screenshots

`tools/make-images.py` renders the app's screens twice (dark and light) with a developer build
of MeterForge (the `--snapshot` command), crops the desktop and phone versions and compresses them into `assets/img/`, and rebuilds
the favicons and `og-image.jpg`. It expects the MeterForge app repo next to this
folder (or set `MF_APP_REPO`) and needs Pillow (`pip3 install pillow`).

```bash
python3 tools/make-images.py
```

The snapshot flags (`SHOTS`) and crop boxes (`IMAGES`, desktop and `phone`) are listed at the top
of the script; adjust them if the app's layout changes. `--no-render` reuses snapshots already
in the work folder.

## Search and sharing

Each page has a unique title, description and canonical URL; the home page also has
Open Graph and Twitter tags (using `assets/img/og-image.jpg`, 1200 x 630) and
structured data (`WebSite`, `Person`, `SoftwareApplication` and `FAQPage`, in one
`@graph`). The full audit, keyword research, off-site plan and the owner's
Search Console and Bing steps are in `docs/seo.md`.

Other files that matter for search and security:

```
early.js            runs first on every page: marks the page as scripted, and sends the
                    old github.io address to the real site (only that hostname)
_headers            Cloudflare Pages: cache lifetimes, security headers, CSP
_redirects          Cloudflare Pages: sends /docs/* home (internal notes stay private)
robots.txt, sitemap.xml
<key>.txt           the IndexNow key file for Bing (the file name is the key)
tools/set-base-url.py   changes the site address everywhere (below)
```

### The site address (one place to change)

The canonical (production) address is `https://meterforge.app`. It appears in `index.html`,
`privacy.html`, `robots.txt`, `sitemap.xml` and `early.js`. When a custom domain is
ready, change it everywhere with one command from this folder:

```bash
python3 tools/set-base-url.py https://meterforge.com
```

The script also updates `functions/_middleware.js`, the production host in
`functions/api/notify.js`, `tools/github-pages-redirect/` and `docs/seo.md`. Then add the old address to
`REDIRECT_HOSTS` in `functions/_middleware.js` so it forwards to the new one (previews use other hostnames,
so they are not affected) and to `HOST_OK` in `functions/api/notify.js`, update `_routes.json` if paths change,
review with `git diff`, and push. Steps for attaching the domain are in `docs/seo.md`.

### The old github.io address

`main` is served both by Cloudflare Pages and by GitHub Pages
(`https://fivestarcam.github.io`). `early.js` redirects any visit on the github.io
hostname to the Cloudflare address, and every page's canonical link names the
Cloudflare address, so search engines treat github.io as a duplicate. The cleaner
long-term fix (a redirect-only GitHub Pages branch, or turning Pages off) is
described in `docs/seo.md`.

## Get notified list (Cloudflare D1)

**How it works.** The form posts to `/api/notify`, a Cloudflare Pages Function in
`functions/api/notify.js`. It checks the address (and rejects local parts starting with `= + - @`),
requires consent, ignores bots (a hidden honeypot field named `kx_trap`; hits are logged), optionally
checks Cloudflare Turnstile, limits each visitor to 5 attempts per rolling hour and saves the address in
a D1 database called `meterforge-subscribers`. A new address and one already on the list get the identical
response. The table `subscribers` holds email, created_at, source (which form), consent and
`unsubscribed_at` (blank while subscribed). Older rows may also hold a legacy `ip_hash` and
`user_agent`; the code no longer writes them. The schema is `db/schema.sql` (purely additive, safe to re-run).
It only works on Cloudflare Pages (meterforge.app and previews), not on GitHub Pages.
Double opt-in (a confirmation email to the address) is not possible: Email Routing can only send to
verified addresses you own, so the site cannot email visitors.

**Rate limiting and the IP pepper.** Attempts are recorded in `rate_limits` as a peppered SHA-256 of the
visitor's IPv4 address or IPv6 /64 (never the address), inserted before counting so parallel requests cannot
slip through, and deleted after 24 hours. The pepper is a secret, `IP_PEPPER`. **If it is not set, the code
does not hash at all**: there is no per-visitor limit, only a global cap of 300 attempts an hour, and a
warning is logged. Owner step for production:

```bash
openssl rand -hex 32 | npx wrangler pages secret put IP_PEPPER --project-name meterforge
```

(Dashboard: Workers & Pages > meterforge > Settings > Variables and Secrets > Add > type Secret, name
`IP_PEPPER`, for Production.) Previews get a throwaway pepper from the workflow automatically.

**Turnstile (optional, recommended).** Cloudflare dashboard > Turnstile > Add widget, hostnames
`meterforge.app` and `meterforge.pages.dev` (previews live under it), mode Managed. Then set the secret
key and the public site key on the Pages project (Production, and Preview if you want to test there):

```bash
npx wrangler pages secret put TURNSTILE_SECRET --project-name meterforge
# the site key is public: add it as a plain variable named TURNSTILE_SITE_KEY in Settings > Variables and Secrets
```

The check switches on only when BOTH are set; the page asks `GET /api/notify` for the site key, loads the
widget the first time someone touches the form, and the CSP in `_headers` already allows
`challenges.cloudflare.com`. To switch it off, delete the secret. Note: because the workflow writes a
`wrangler.toml`, variables are managed through it for the variables it defines; if the dashboard greys out
variables, use `wrangler pages secret put` for the site key too (a secret is read the same way).

**Deploys.** `.github/workflows/deploy.yml` runs on `main` and `redesign` only. On `main` it uses
`meterforge-subscribers` and deploys the `meterforge-mailer` Worker; on other branches it creates and uses
`meterforge-subscribers-preview` and skips the mailer. It writes `wrangler.toml` with the `DB` binding,
applies `db/schema.sql` and deploys. Wrangler is pinned to one exact version and the checkout action to a
commit SHA; raise them deliberately. The API token secret needs "Cloudflare Pages: Edit" and "D1: Edit"
(plus "Workers Scripts: Edit" for the owner email, below). `functions/`, `db/`, `docs/` and `mailer/` are
never published as site files, and `_routes.json` means only `/`, `/privacy`, `/404.html` and `/api/*`
run Functions (static files do not use the free-plan request quota).

**Email me when someone signs up.** Every NEW sign-up on meterforge.app emails the owner
(subject `New MeterForge sign-up: <email>`; body has the address, form, time in Sydney and UTC,
and the running subscriber total). Cloudflare Pages Functions cannot
send email themselves, so a tiny Worker, `meterforge-mailer` (`mailer/index.js`, sends from
`notify@meterforge.app` via a `send_email` binding), does it and `functions/api/notify.js` calls it
through a service binding called `MAILER`, after the visitor's response has gone out. An email
problem is only logged; it never slows or fails a sign-up. Repeat addresses and bots do not email,
and at most 20 emails go out per hour (extra sign-ups are still stored). Previews have no mailer and
never email; only meterforge.app does. The address is in the owner's mailbox, so deleting a person
means deleting that notification email too (below).

- **One-off setup (Cloudflare):** enable Email Routing on meterforge.app, add and verify the
  address under Email Routing > Destination addresses, and give the API token the
  "Workers Scripts: Edit" permission. Then push to `main`.
- **Not set up yet?** The deploy workflow's "Set up the owner email notification" step prints a
  notice in the log and skips the mailer; the site and sign-ups deploy and work as before.
- **Change the address:** edit `NOTIFY_TO` at the top of `.github/workflows/deploy.yml`, verify the
  new address in Email Routing, and redeploy `main`.
- **Turn it off:** delete the "Set up the owner email notification" step from the workflow (or
  remove the `MAILER` binding in the Pages project's Settings > Bindings) and redeploy. To remove
  the Worker as well, delete `meterforge-mailer` under Workers & Pages.

**View it.** Cloudflare dashboard > Storage & Databases > D1 > `meterforge-subscribers` >
Console, then run `SELECT * FROM subscribers;`. (Previews: `meterforge-subscribers-preview`.)

**Export it** (needs python3 only). Create an API token with "D1: Read" (or Edit), store it
once in the Keychain, then run the script. The repo is public, so write the CSV outside it:

```bash
security add-generic-password -s meterforge-cloudflare -a "$USER" -w   # paste the token
python3 tools/export-subscribers.py --out ~/Documents
```

This writes `subscribers-YYYY-MM-DD.csv` (email, created_at, source) for everyone who has
not unsubscribed. Cells that start with `= + - @` get a leading apostrophe so a spreadsheet cannot run them
as formulas; `*.csv` is git-ignored. Add `--all` to include unsubscribed people. `CLOUDFLARE_API_TOKEN` in the
environment is used instead of the Keychain if set.

**Delete someone on request** (two steps):

1. Console:

```sql
DELETE FROM subscribers WHERE email = 'person@example.com';
```

2. In the notification mailbox, search for the address (subject `New MeterForge sign-up: person@example.com`),
   delete those emails, then empty Trash/Bin so Gmail does not keep them for 30 days.
   Rate-limit rows hold no address and expire after 24 hours.

**Record an unsubscribe** (keeps proof they opted out, and the export skips them):

```sql
UPDATE subscribers SET unsubscribed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE email = 'person@example.com';
```

**Test rows.** Run the workflow by hand (Actions > Run workflow, choose the branch) with "cleanup_test_rows"
ticked to delete any `test+...@example.com` addresses. On any branch except `main` this cleans the preview
database only.

**One-off after the redesign goes live (owner, run once in the production Console, not before approval).**
Older rows hold a hashed IP and user agent that are no longer needed or disclosed. To clear them:

```sql
-- ONE-OFF, DESTRUCTIVE to those two columns only (emails are untouched)
UPDATE subscribers SET ip_hash = NULL, user_agent = NULL;
```

**Mailout checklist (Australian Spam Act 2003).**

- Consent: only email people on the list who agreed (the form records this); do not add
  addresses from anywhere else.
- Identify the sender: say the email is from MeterForge / Cameron Macdonald and include a
  contact address.
- Working unsubscribe: every email needs a clear, free way to opt out (a link or "reply
  UNSUBSCRIBE" you actually act on).
- Honour opt-outs within 5 business days: record them with the SQL above and re-export
  before every send.
- Keep the list private: never commit CSV exports; send with bcc or a mailing tool.
