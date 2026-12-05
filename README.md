# MeterForge website

The "coming soon" brochure site for MeterForge, served by GitHub Pages at
<https://fivestarcam.github.io/>.

Plain static HTML, CSS and a little JavaScript. No build step, no framework and no
dependencies: edit a file, refresh the browser, push.

## Files

```
index.html          the home page: hero, features, how it works, styles, sign-up, FAQ
privacy.html        privacy policy (keep this URL: it has been linked from elsewhere)
404.html            "page not found" (GitHub Pages serves it for any missing page)
styles.css          all styling, colours at the top (dark first, light underneath)
main.js             sign-up form settings and behaviour, header border, scroll reveals
favicon.ico         browser tab icon (also assets/icons/favicon.svg)
site.webmanifest    name and icons for "add to home screen"
robots.txt          lets search engines in and points at the sitemap
sitemap.xml         list of pages and images for search engines
.nojekyll           tells GitHub Pages to serve the files exactly as they are
logo.png            the old icon file, kept so existing links to it keep working
assets/
  img/              screenshots (WebP) and og-image.jpg, the social-share picture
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

GitHub Pages publishes whatever is on the `main` branch, usually within a minute:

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
- **Seed styles**: the `<ul class="chips">` lists in the Styles section.
- **Screenshots**: replace a file in `assets/img/` with one of the same name, or run
  the script below. If a new picture has a different size, update the `width` and
  `height` on its `<img>` tag so the page does not jump while loading.
- **Launch day**: change the "Coming soon" line in the hero, swap the "Get notified"
  buttons for download links, and update the FAQ answers about release and price.

## The "Get notified" form

GitHub Pages cannot store anything, so the form needs a mailing-list service to
collect addresses. Until one is set up, the form opens the visitor's email app with a
message to `fivestarcam@gmail.com` ready to send.

To switch on a service:

1. Sign up for one that accepts a plain form post, such as
   [Formspree](https://formspree.io) or [Buttondown](https://buttondown.com).
2. Put its form address in `notifyEndpoint` at the top of `main.js`, for example
   `notifyEndpoint: "https://formspree.io/f/abcd1234",`.
3. Update the "This website" section of `privacy.html` to name the service.
4. Push, then send yourself a test sign-up.

The contact address used by the fallback is `contactEmail` in the same place. The
address also appears in `index.html` (footer and `<noscript>` notes) and
`privacy.html`; search for it to change it everywhere.

## Refreshing the screenshots

`tools/make-images.py` renders the app's screens with a developer build of MeterForge
(the `--snapshot` command), crops and compresses them into `assets/img/`, and rebuilds
the favicons and `og-image.jpg`. It expects the MeterForge app repo next to this
folder (or set `MF_APP_REPO`) and needs Pillow (`pip3 install pillow`).

```bash
python3 tools/make-images.py
```

The crop boxes are listed at the top of the script; adjust them if the app's layout
changes.

## Search and sharing

Each page has a title, description and canonical URL; the home page also has Open
Graph and Twitter tags (using `assets/img/og-image.jpg`, 1200 x 630) and basic
structured data. If the site moves to its own domain, search the files for
`fivestarcam.github.io` and replace it (in `index.html`, `privacy.html`,
`robots.txt` and `sitemap.xml`), and add a `CNAME` file containing the domain.

## Get notified list (Cloudflare D1)

**How it works.** The form posts to `/api/notify`, a Cloudflare Pages Function in
`functions/api/notify.js`. It checks the address, requires consent, ignores bots (hidden
honeypot field), limits each visitor to 5 attempts an hour and saves the address in a D1
database called `meterforge-subscribers`. Repeat sign-ups are ignored. The table
`subscribers` holds email, created_at, source (which form), consent, a hashed IP, a
truncated user agent and `unsubscribed_at` (blank while subscribed). The schema is
`db/schema.sql`. It only works on Cloudflare Pages (meterforge.pages.dev and previews),
not on GitHub Pages.

**Deploys.** `.github/workflows/deploy.yml` creates the database if it is missing, writes
`wrangler.toml` with the `DB` binding, applies `db/schema.sql` and deploys. The API token
secret needs both "Cloudflare Pages: Edit" and "D1: Edit". `functions/`, `db/` and `docs/`
are never published as site files. Optional: set a secret `IP_PEPPER` on the Pages project
to make the IP hashes harder to reverse.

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
