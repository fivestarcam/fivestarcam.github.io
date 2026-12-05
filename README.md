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
                    (tighter phone crops)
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

Each page has a title, description and canonical URL; the home page also has Open
Graph and Twitter tags (using `assets/img/og-image.jpg`, 1200 x 630) and basic
structured data. If the site moves to its own domain, search the files for
`fivestarcam.github.io` and replace it (in `index.html`, `privacy.html`,
`robots.txt` and `sitemap.xml`), and add a `CNAME` file containing the domain.
