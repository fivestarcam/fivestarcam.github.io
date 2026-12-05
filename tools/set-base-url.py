#!/usr/bin/env python3
"""Change the site's public address everywhere in one go.

    python3 tools/set-base-url.py https://meterforge.com

It finds the current address from the Sitemap line in robots.txt and swaps it for the
new one in index.html, privacy.html, robots.txt, sitemap.xml and early.js (canonical
links, Open Graph and Twitter tags, structured data, sitemap, redirect target).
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
for name in ["index.html", "privacy.html", "robots.txt", "sitemap.xml", "early.js"]:
    p = root / name
    t = p.read_text()
    p.write_text(t.replace(old, new))
    print(f"{name}: {t.count(old)} change(s)")
print(f"{old} -> {new}")
print("Next: add the old address to OLD_HOSTS in early.js if it should redirect, and see docs/seo.md.")
