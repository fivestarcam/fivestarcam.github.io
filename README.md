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
`https://<branch>.meterforge.pages.dev`:

```bash
git add -A
git commit -m "Describe the change"
git push origin main
```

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

Then add the old address to `REDIRECT_HOSTS` in `functions/_middleware.js` so it
forwards to the new one (previews use other hostnames, so they are not affected) and to
`HOST_OK` in `functions/api/notify.js`,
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
`functions/api/notify.js`. It checks the address, requires consent, ignores bots (hidden
honeypot field), limits each visitor to 5 attempts an hour and saves the address in a D1
database called `meterforge-subscribers`. Repeat sign-ups are ignored. The table
`subscribers` holds email, created_at, source (which form), consent, a hashed IP, a
truncated user agent and `unsubscribed_at` (blank while subscribed). The schema is
`db/schema.sql`. It only works on Cloudflare Pages (meterforge.app and previews),
not on GitHub Pages.

**Deploys.** `.github/workflows/deploy.yml` creates the database if it is missing, writes
`wrangler.toml` with the `DB` binding, applies `db/schema.sql` and deploys. The API token
secret needs both "Cloudflare Pages: Edit" and "D1: Edit" (plus "Workers Scripts: Edit" for the owner email, below). `functions/`, `db/` and `docs/`
are never published as site files. Optional: set a secret `IP_PEPPER` on the Pages project
to make the IP hashes harder to reverse.

**Email me when someone signs up.** Every NEW sign-up on meterforge.app emails the owner
(subject `New MeterForge sign-up: <email>`; body has the address, form, time in Sydney and UTC,
and the running subscriber total, never IP hashes or user agents). Cloudflare Pages Functions cannot
send email themselves, so a tiny Worker, `meterforge-mailer` (`mailer/index.js`, sends from
`notify@meterforge.app` via a `send_email` binding), does it and `functions/api/notify.js` calls it
through a service binding called `MAILER`, after the visitor's response has gone out. An email
problem is only logged; it never slows or fails a sign-up. Repeat addresses and bots do not email,
and at most 20 emails go out per hour (extra sign-ups are still stored). Previews stay quiet; only
meterforge.app emails.

- **One-off setup (Cloudflare):** enable Email Routing on meterforge.app, add and verify the
  address under Email Routing > Destination addresses, and give the API token the
  "Workers Scripts: Edit" permission. Then run the deploy workflow (or push).
- **Not set up yet?** The deploy workflow's "Set up the owner email notification" step prints a
  notice in the log and skips the mailer; the site and sign-ups deploy and work as before.
- **Change the address:** edit `NOTIFY_TO` at the top of `.github/workflows/deploy.yml`, verify the
  new address in Email Routing, and redeploy.
- **Turn it off:** delete the "Set up the owner email notification" step from the workflow (or
  remove the `MAILER` binding in the Pages project's Settings > Bindings) and redeploy. To remove
  the Worker as well, delete `meterforge-mailer` under Workers & Pages.
- **Test it:** Actions > Deploy to Cloudflare Pages > Run workflow on a branch with "send_test_email"
  ticked, then sign up once on that branch's preview with a `test+something@example.com` address
  (subject starts with `[preview]`). Tick "cleanup_test_rows" to remove test rows.

**View it.** Cloudflare dashboard > Storage & Databases > D1 > `meterforge-subscribers` >
Console, then run `SELECT * FROM subscribers;`.

**Export it** (needs python3 only). Create an API token with "D1: Read" (or Edit), store it
once in the Keychain, then run the script. The repo is public, so write the CSV outside it:

```bash
security add-generic-password -s meterforge-cloudflare -a "$USER" -w   # paste the token
python3 tools/export-subscribers.py --out ~/Documents
```

This writes `subscribers-YYYY-MM-DD.csv` (email, created_at, source) for everyone who has
not unsubscribed. Add `--all` to include unsubscribed people. `CLOUDFLARE_API_TOKEN` in the
environment is used instead of the Keychain if set.

**Delete someone on request** (Console):

```sql
DELETE FROM subscribers WHERE email = 'person@example.com';
```

**Record an unsubscribe** (keeps proof they opted out, and the export skips them):

```sql
UPDATE subscribers SET unsubscribed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE email = 'person@example.com';
```

**Test rows.** Run the workflow by hand (Actions > Run workflow) with "cleanup_test_rows"
ticked to delete any `test+...@example.com` addresses.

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
