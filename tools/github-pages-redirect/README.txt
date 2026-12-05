Redirect-only copy of the site for GitHub Pages (https://fivestarcam.github.io).
Optional. See docs/seo.md, "The github.io duplicate". Steps: create an orphan branch
called gh-pages containing only index.html, 404.html and an empty .nojekyll (copy them
from here), push it, then in the repo go to Settings > Pages and set the source to
"Deploy from a branch" > gh-pages / (root). Pushing the branch also makes a harmless
Cloudflare preview deployment. If the site gets a custom domain, change the URLs here.
