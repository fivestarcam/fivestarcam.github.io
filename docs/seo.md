# MeterForge site: SEO and discoverability

Written 5 Dec 2026. Branch `seo`. Live site: <https://meterforge.app>.

This file is internal. It is redirected away on the live site (`_redirects`), marked
noindex (`_headers`) and disallowed in `robots.txt`. Ask for `docs` to be added to the
`--exclude` list in `deploy.yml` so it is not uploaded at all (see "Deploy changes").

## 1. Audit (what was there)

| Area | Before | Now |
|---|---|---|
| Canonical, og:url, og:image, sitemap, robots, JSON-LD | All pointed at `fivestarcam.github.io`, so the live Cloudflare site told Google "the real page is on github.io" | All use `https://meterforge.app`, one value, changed with `tools/set-base-url.py` |
| Duplicate content | `main` served on both hosts, identical | github.io visitors are redirected by `early.js`; canonical names Cloudflare; clean-up options below |
| Privacy URL | `/privacy.html` in canonical and sitemap, but Cloudflare 308-redirects it to `/privacy` | Canonical and sitemap use `/privacy` |
| Title | 71 characters, ends "(coming soon)", gets truncated | `MeterForge \| Odd-Meter Drum Programmer for Metal and Djent` (58) |
| Description | 233 characters, truncated in results | 144 characters |
| Structured data | A bare `SoftwareApplication` | `@graph`: `WebSite`, `Person`, `SoftwareApplication` (with feature list and 8 screenshots), `FAQPage` generated from the 8 visible FAQs. No `offers`: the app cannot be bought yet, so an `Offer` (A$29, AUD) would describe something that is not for sale. Add `offers` at launch |
| Social cards | Good (1200x630 JPG, alt text) but relative to github.io | Absolute Cloudflare URLs, added `og:image:type` and `twitter:image:alt` |
| Robots | Allowed everything | Adds `max-snippet:-1`; `/docs/` disallowed; 404 is `noindex, follow` |
| Security and caching headers | Only Cloudflare defaults | `_headers`: CSP, HSTS, nosniff, frame-ancestors, referrer and permissions policies, cache lifetimes |
| Previews indexed? | Checked with curl: branch previews (`redesign.meterforge.pages.dev`) already send `X-Robots-Tag: noindex`; the production alias does not | Nothing to do. No middleware needed |
| Images | All WebP with `width`/`height`, below-the-fold ones `loading="lazy"`, hero preloaded with `srcset` and `fetchpriority="high"` | Already good; no change |
| Headings | One H1, sane H2/H3/H4 outline | Unchanged (copy suggestions below) |
| Manifest | Fine | Added `id`, `lang`, `categories`, icon `purpose` |
| Orphan pages | None (privacy is linked from the footer and the form note) | Unchanged |
| Verification placeholders | None | Commented placeholders for Google and Bing tags in `<head>` of `index.html`; IndexNow key file added |

Page weight (gzipped HTML 8 KB, CSS 5 KB, JS 2 KB; hero image 64 KB at phone width, 100 KB
on desktop; the other screenshots are lazy-loaded) is about 85 to 115 KB before the
first interaction. That is excellent and needs no work. Lighthouse could not be run
locally (no Node). To measure, open <https://pagespeed.web.dev>, paste
`https://meterforge.app/`, press Analyze, and read the Mobile tab. Expect green
on all four scores. Re-run after the front-end redesign merges, because a new hero
image is the thing most likely to hurt Largest Contentful Paint.

Note on the CSP: all scripts are external (`early.js`, `main.js`), so no inline script
is allowed. If the sign-up backend posts to another host, add it to `connect-src`
in `_headers`; a same-origin `/api/...` call works as is. Analytics or an embedded
video also need an entry.

## 2. The github.io duplicate

Options:

1. **Keep as is plus the redirect (done).** `early.js` redirects `fivestarcam.github.io`
   to the same path on Cloudflare, and the canonical link already names Cloudflare.
   Google follows JavaScript redirects and will consolidate, but slowly, and the
   redirect cannot be a real HTTP 301.
2. **Best: a redirect-only GitHub Pages site.** Both hosts serve `main`, so a redirect
   on `main` would fire on Cloudflare too (hence the hostname check). Instead, put a
   tiny redirect page on a separate `gh-pages` branch and point GitHub Pages at it.
   Ready-made files and the steps are in `tools/github-pages-redirect/`. This removes
   the duplicate completely while keeping old links alive. It also stops the
   `fivestarcam.github.io` copy ever appearing as its own result.
3. **Disable GitHub Pages** (Settings > Pages > Unpublish). Simplest, but any link to
   github.io then 404s. Fine if nothing links there yet; it has only been live a short time.

Recommendation: option 2 (or 3 if you are happy to lose the old address). Neither can
be done from `main` alone. Both are one-minute changes in the GitHub settings, so
they are left for you.

## 3. Keyword research

Web searches on 5 Dec 2026 show what ranks today. There is **no dedicated product**
for "odd-meter drum programmer". Results are tutorials (Music Theory hacks, Revolution
Harmony polymeter lessons, DJ TechTools "odd time with drum machines", Drumeo odd time,
MusicRadar), roundups of drum VSTs (MusicRadar, Produce Like A Pro, Nail the Mix,
MusicTech comparisons, Sweetwater, AlternativeTo's EZdrummer alternatives), and
fringe tools (the open-source Polyrhythmix CLI, Polybeat for iOS, Studio One Patterns
how-tos). Musicians currently solve this by hand: kick in 7/8 over a 4/4 snare, or
a drum machine with "last step" set odd. A product page that says plainly "write
drums in 7/8, 13/16, 23 over 4" has little direct competition.

Competitors: EZdrummer 3 ($179), Superior Drummer 3 ($399), GetGood Drums (Nolly, metal
sounds, around $89 to $119 per pack), Addictive Drums 2, BFD, Steven Slate Drums, Groove
Agent, Hydrogen, MT Power Drum Kit. They are **sound libraries and sample players**.
MeterForge is a **writing tool** that also exports MIDI to them. Position it as a
companion, never a replacement: "use it to write the part, then send the MIDI to your
drum plug-in".

Target phrases, in rough priority (volume estimates are not available without a paid
tool; check each in Google Search Console after launch and in Google Trends):

| Intent | Phrases | Where used |
|---|---|---|
| Core product | odd time drum programmer, odd meter drum programmer, metal drum programmer, djent drum programmer, drum programming software for metal | title, H1 or lead, description |
| Task | how to program drums in 7/8, 7/8 drum beat, 13/16 groove, polymeter drum programming, polyrhythm drum pattern, 23 over 4 | H2s, feature copy, future blog or guide pages |
| Generator | drum pattern generator, drum MIDI generator, metal drum MIDI, random drum pattern generator odd time | "Seed ideas" section, export section |
| Comparison | EZdrummer alternative for odd meters, Superior Drummer odd time, drum MIDI for EZdrummer / Superior Drummer / GetGood Drums | a "Works with your drum plug-in" paragraph, FAQ |
| Artist adjacent | Meshuggah drum pattern, TesseracT drums, Periphery drum programming | style chips (already there, with the non-affiliation line), future guides |
| Riffs | record guitar riff over drums, riff idea bank | Riff bank and recording sections |

Language musicians use: "program drums", "write drums", "odd time", "odd meter",
"polymeter" (Meshuggah-style kick over 4/4), "djent", "thall", "grooves", "MIDI drums",
"get my drums into my DAW", "sketch", "demo". Avoid "AI" language entirely.

## 4. Recommended copy for the front-end agent

Not edited on this branch (body copy). Titles and descriptions are already in the head.

- **Title** (done): `MeterForge | Odd-Meter Drum Programmer for Metal and Djent`
- **Description** (done, 144 chars): "Write metal, djent and odd-meter drum parts fast. Seed ideas in any meter, record riffs, export MIDI and audio. Coming soon for Mac and Windows."
  If the new hero stresses speed, keep "fast" and the three nouns "metal, djent, odd-meter".
- **H1** (one only): keep the odd-meter phrase and the keyword in the first line. For
  example "Write odd-meter drum parts fast." with the lead sentence "MeterForge is a drum
  programmer for metal, djent and odd-meter music. Pick a meter, seed or paint a groove,
  record your riff over it and export MIDI or audio to your DAW." The current H1 has
  "7/8" and "13/16", which are good long-tail matches; if the new H1 drops them, keep
  them in the first H2 or the lead.
- **H2s** (each should contain a searchable phrase):
  1. "Drum programming for odd meters and polymeter" (features)
  2. "From blank page to riff in four moves" (fine as is)
  3. "Seed ideas in 21 metal, djent and tribute styles" (styles; the count must match the app,
     see below)
  4. "Record your riff over the drums" (riff recording)
  5. "The Riff bank: keep every idea" (new section)
  6. "Export MIDI, audio and stems to your DAW" (export; mention EZdrummer, Superior Drummer
     and GetGood Drums as places the MIDI can go, without implying endorsement)
  7. "Frequently asked questions" (instead of "Questions")
  8. "Be first to hear it" (fine)
- **Style count**: the page says 21 styles (9 metal + 3 super tech + 9 tributes). The brief
  mentioned 29. Check the app's seed menu and update the hero strip, the H2, the
  `featureList` is generic so it needs no edit.
- **FAQ additions** (each becomes a long-tail page hit and is mirrored in the JSON-LD
  `FAQPage`, which currently has 8 questions generated from the page; when the FAQ
  changes, regenerate or edit the `FAQPage` block to match, or remove it):
  - "Can I use MeterForge with EZdrummer, Superior Drummer or GetGood Drums?" Yes: export MIDI
    with every meter change and the tempo map, then load it on your drum plug-in's track.
  - "Does MeterForge support odd time signatures like 7/8 and 13/16?" with groupings such as 2+2+3.
  - "What is polymeter and can MeterForge do it?" (cycles that run across the bar line)
  - "Is there a Linux version?" if it is a common question.
- **Alt text**: current alts are descriptive and good. Keep the pattern "what the screen shows"
  and work a keyword in where it is honest (for example "odd-meter drum grid").
- **Internal links**: link the first mention of "Riff bank", "export" and "plug-ins" to their
  section anchors; add a small footer link list (Features, FAQ, Privacy, Contact).
- **Add pages when there is time** (each is a separate indexable URL and the best organic
  lever): `/odd-meter-drums` (a guide: how 7/8 groups as 2+2+3, with MeterForge
  screenshots), `/djent-drum-programming`, `/press` (press kit: one paragraph, logos,
  screenshots, facts). Add them to `sitemap.xml` and link them from the footer.
- **Do not**: stuff keywords, hide text, or put a price in structured data until there is one.

## 5. What the head now contains

Per page: unique `<title>` and description, canonical, robots, Open Graph, Twitter card,
theme colour, icons, manifest. `lang="en-AU"` and `og:locale en_AU` are set. hreflang is
not used (one language, one region). Verification placeholders are in comments in
`index.html`.

## 6. Search engine setup (owner steps)

### Google Search Console
1. Go to <https://search.google.com/search-console> and sign in.
2. Add property > **URL prefix** > enter `https://meterforge.app/` > Continue.
   (Use the **Domain** option instead once you have a custom domain: it verifies by DNS.)
3. Choose **HTML tag**. Copy the `content` value of the tag shown.
4. In `index.html`, in the commented block near the top of `<head>`, uncomment the
   `google-site-verification` line and paste the token. Commit and push to `main`.
5. Wait for the deploy (about a minute, check the Actions tab), then press **Verify**.
6. Left menu > **Sitemaps** > enter `sitemap.xml` > Submit. It should say Success.
7. Left menu > **URL inspection** > paste `https://meterforge.app/` > press
   **Request indexing**. Repeat for `https://meterforge.app/privacy`.
8. Come back in a few days: **Pages** shows what is indexed, **Performance** shows queries.
   If you later move to a custom domain, add it as a new property and submit its sitemap;
   canonical links and the redirect carry the old address across.

### Bing Webmaster Tools
1. Go to <https://www.bing.com/webmasters> and sign in.
2. Easiest: **Import from Google Search Console** and approve. Otherwise Add a site >
   enter the URL > choose **HTML Meta Tag**, and paste the token into the commented
   `msvalidate.01` line in `index.html`.
3. Sitemaps > Submit sitemap > `https://meterforge.app/sitemap.xml`.
4. **IndexNow**: the key file is already on the site, at
   `https://meterforge.app/3974e339734ab18789b9c5104dbe157e.txt` (the file name and its
   contents are the key). To announce changes, open
   `https://api.indexnow.org/indexnow?url=https://meterforge.app/&key=3974e339734ab18789b9c5104dbe157e`
   in a browser after a deploy. This also notifies Yandex, Seznam and others, not Google.
   Bing powers DuckDuckGo, Ecosia and Yahoo results, so it is worth five minutes.

### Analytics
**Decided 2026-12-06:** Cloudflare Web Analytics is on (enabled on the Pages project; `_headers` allows `static.cloudflareinsights.com` and `cloudflareinsights.com`; privacy.html describes it). Earlier notes:
`privacy.html` says "no analytics". Search Console already gives search queries and
clicks without touching the site. If you want visit counts, Cloudflare Web Analytics is
cookie-less and privacy-friendly (Cloudflare dashboard > Web Analytics > add site; it
needs one script tag, plus `script-src` and `connect-src` entries for
`static.cloudflareinsights.com` and `cloudflareinsights.com` in `_headers`), and the
privacy policy must be updated first. Recommendation: leave it off until launch.

## 7. Custom domain

Why: a domain you own is memorable and typeable, looks trustworthy in search results
and press, lets you move hosts without losing links or rankings, and gives you
`hello@` email. Search engines rank the pages.dev address fine, but a brand domain
is what people search for and share.

Availability on 5 Dec 2026 (RDAP and WHOIS; "not found" means probably available,
confirm at a registrar):

| Domain | Result |
|---|---|
| meterforge.com | **Taken** (registered 1 Mar 2026, forwards to an Atom.com for-sale page; buying means negotiating) |
| meterforge.app | Not found in RDAP, likely available |
| meterforge.io | Likely available |
| meterforge.dev | Not found in RDAP, likely available |
| meterforge.net, .co, .audio, .music | Likely available |
| meterforge.com.au | Likely available (an Australian ABN or trading name is needed for .au) |
| getmeterforge.com, meterforgeapp.com, usemeterforge.com | Likely available |

Recommendation: **meterforge.app** (short, signals software, forces HTTPS) or
meterforge.com.au (suits an Australian author, cheap, needs ABN eligibility). If you
want a `.com` for trust, `getmeterforge.com` is the usual fallback. Register at
Cloudflare Registrar (at-cost pricing, DNS already in the same dashboard).

Steps to attach it (nothing has been bought):
1. Register the domain (Cloudflare dashboard > Domains > Register).
2. Workers & Pages > `meterforge` > **Custom domains** > Set up a custom domain > enter it
   (and `www.` too if you want it) > Continue. Cloudflare adds the DNS record when the
   domain is on Cloudflare.
3. On your computer: `python3 tools/set-base-url.py https://yourdomain.tld`, then add
   `"meterforge.pages.dev"` to `OLD_HOSTS` in `early.js`, commit, push to `main`.
4. In Search Console add the new domain as a Domain property, submit its sitemap.
5. Optional: In Cloudflare, Rules > Redirect Rules, redirect `meterforge.pages.dev` to the
   custom domain with a 301 (the JS redirect already covers it for browsers).

## 8. Off-site plan (where musicians will find it)

Search engines rank sites that others link to. Links and mentions matter more than any
tag for a brand-new site. All of this waits until there is something people can try,
except the first four.

Now (pre-launch, build presence):
- **YouTube demo** (the single best asset): a 60 to 90 second screen recording, "writing a
  7/8 drum part and a riff in two minutes". Title it with the target phrase ("Programming
  drums in 7/8 for metal: MeterForge"), link the site in the first line of the description,
  add chapters and captions. Embed it on the site later (CSP needs `frame-src` for
  youtube-nocookie.com).
- **A press kit page** (`/press`): a short description, the three-sentence pitch, version and
  platforms, logo (SVG and PNG), 4 screenshots, author bio, contact.
- **Social profiles** with the same name: YouTube, Instagram, X or Bluesky, and link back.
  These create "brand" results that fill the top of a search for the name.
- **KVR Audio product listing**: kvraudio.com > Developers > submit a product. Free, high
  authority, searched by plug-in buyers. Add it as Coming soon; update at launch. (It is a
  standalone app with VST3/AU hosting, so list it under Standalone.)

At launch:
- **Reddit**, with honest posts, not adverts. r/Drumming, r/progmetal, r/djent, r/Metalproduction,
  r/WeAreTheMusicMakers (check each sub's self-promotion rules; most want a ratio of about 9
  non-promotional posts to 1, or a monthly self-promo thread; Reddit sitewide wants you to
  disclose you made it). Lead with the music and the problem, not the link ("I made a tool for
  counting 7/8 and 13/16 grooves, happy to answer questions"), post a short clip, answer every
  comment, and do not post to many subs at once. Do not use alt accounts or ask for upvotes.
- **Gearspace** (Music Computers and Remote Recording forum) and **KVR forums** (Instruments
  and Hosts), same etiquette: introduce yourself, show it, ask for feedback.
- **Product Hunt**: schedule for launch day, prepare a tagline, gallery and first comment.
- **AlternativeTo**: list MeterForge and tag it as an alternative to EZdrummer and Superior
  Drummer (for the odd-meter niche); this is the page that "alternative" searches show.
- **Software directories**: Slant, G2 and Capterra are less relevant; better are Plugin Boutique
  (needs a developer account), Bedroom Producers Blog and Audio Plugin Deals (they cover
  new tools), Music Radar and Gearnews press submissions, and the Harmony Central and
  Producer Hive forums.
- **Direct outreach**: five to ten djent and prog YouTubers and drummers (Drumeo-style
  educators, GetGood-community producers). Offer a free copy for an honest look.
- **Wikipedia and awesome-lists**: do not self-edit Wikipedia. GitHub "awesome music
  production" lists accept software with a short PR once it is released.
- **Backlink to your own sites**: the GitHub profile, the app repo README (if public), and
  any personal site should link to the live URL, once, with the product name as link text.

Measure: Search Console clicks and queries, Bing Webmaster, YouTube analytics, and a
`?ref=` parameter on links you post (the canonical URL ignores it).

## 9. Deploy changes needed (deploy.yml is not edited here)

1. In the "Collect site files" step, add `--exclude 'docs'` to the rsync so internal notes are
   never uploaded (they are currently also redirected and noindexed as a backstop).
   Optionally add `--exclude '.nojekyll'`.
2. The `subscribers` branch must keep `_headers`, `_redirects` and `early.js`; the CSP's
   `connect-src` must include any non-same-origin API host.
3. Cloudflare Pages treats `_headers` and `_redirects` as special files, so they must sit at
   the root of the uploaded `dist` folder (they do: rsync copies them).

## 10. Owner to-do list

1. Merge `seo` into `main` after `redesign`, resolve any `<head>` conflicts in favour of the
   canonical and structured data in this branch, then merge `subscribers`.
2. Decide on the github.io option (section 2) and do it in GitHub settings.
3. Search Console and Bing steps (section 6).
4. Pick and buy a domain (section 7), then run `tools/set-base-url.py`.
5. Check the style count and fix the copy (section 4).
6. Decide on analytics (section 6).
7. Record the YouTube demo and make the KVR listing.
8. Run PageSpeed Insights on the live URL after each big visual change.
