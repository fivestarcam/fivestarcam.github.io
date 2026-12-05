#!/usr/bin/env python3
"""Change the site's public address everywhere in one go.

    python3 tools/set-base-url.py https://meterforge.com

It finds the current address from the Sitemap line in robots.txt and swaps it for the
new one in index.html, privacy.html, robots.txt, sitemap.xml, early.js, functions/_middleware.js,
functions/api/notify.js (the production host), tools/github-pages-redirect/* and docs/seo.md
(canonical links, Open Graph and Twitter tags, structured data, sitemap, redirect targets, IndexNow URL).
The host check in notify.js (HOST_OK) and the old-address lists still need a manual look.
Run it from the site folder, then review with `git diff` before pushing.
"""
import re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
if len(sys.argv) != 2 or not re.fullmatch(r"https://[a-z0-9.-]+", sys.argv[1]):
    sys.exit("usage: set-base-url.py https://example.com  (no trailing slash)")
new = sys.argv[1]
m = re.search(r"^Sitemap:\s*(https://[^/\s]+)/sitemap\.xml", (root / "robots.txt").read_text(), re.M)
if not m:
    sys.exit("could not find the current address in robots.txt")
old = m.group(1)
if old == new:
    sys.exit("already " + new)
# Files that name the address with its https:// prefix
for name in ["index.html", "privacy.html", "robots.txt", "sitemap.xml", "early.js",
             "functions/_middleware.js", "docs/seo.md",
             "tools/github-pages-redirect/index.html", "tools/github-pages-redirect/404.html"]:
    p = root / name
    t = p.read_text()
    p.write_text(t.replace(old, new))
    print(f"{name}: {t.count(old)} change(s)")
# notify.js keeps the bare hostname
p = root / "functions/api/notify.js"
t = p.read_text()
oh, nh = old.removeprefix("https://"), new.removeprefix("https://")
p.write_text(t.replace(f'PRODUCTION_HOST = "{oh}"', f'PRODUCTION_HOST = "{nh}"'))
print(f"functions/api/notify.js: {t.count(oh)} mention(s) of the host, PRODUCTION_HOST updated")
print(f"{old} -> {new}")
print("Next: add the old address to OLD_HOSTS in early.js if it should redirect, and see docs/seo.md.")
