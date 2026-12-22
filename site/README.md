# The docs site

A small static site for judges and anyone who wants to see how Carbon Desk works: an overview,
the judge guide, the architecture with diagrams, the method and sources, and a live preview of
the real screens on sample data.

Live at https://carbon-desk-8z0.pages.dev (Cloudflare Pages project `carbon-desk`; every push to `main` redeploys it).

## What is here

| Path | What |
| --- | --- |
| `index.html`, `guide.html`, `architecture.html`, `method.html` | The pages, plain HTML |
| `assets/site.css`, `assets/site.js` | One stylesheet and one small script |
| `assets/config.js` | The links that exist only after the submission (video, installation link, Devpost, source) |
| `assets/diagrams/*.svg` | The diagrams, drawn by `tools/site/diagrams.py` |
| `demo/` | The live preview. Not in git: it is built from the app's own code by `npm run site` |
| `_headers` | Security headers for Cloudflare Pages |

## Host it on Cloudflare Pages

Workers & Pages > Create > Pages > Connect to Git, choose this repository, then:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | `cd app && npm ci && npm run site` |
| Build output directory | `site` |
| Root directory | leave empty |

The repository's `.node-version` file asks for Node.js 22. If the build picks an older one, add
the environment variable `NODE_VERSION` = `22`.

Without the build command the pages still work; only the live preview is missing.

## Add the late links

Edit `assets/config.js` and fill in the video, the installation link and the Devpost page. A
button whose link is empty stays hidden.

## See it locally

```
cd app && npm ci && npm run site
cd ../site && python3 -m http.server 4180
```

Then open http://localhost:4180/.

## The live preview

`app/scripts/site/build-demo.mjs` bundles the screens (`app/src/web`) together with the real
backend calls (`app/src/resolvers.mjs`) for a browser. A stand-in for Jira's bridge
(`demo-bridge.mjs`) runs them on an in-memory store with the sample exporter loaded, so the
numbers are the app's own. Nothing is saved and nothing is sent anywhere. Buttons that would
open Jira, Rovo chat or the supplier form say so instead.

## Redraw the diagrams

```
python3 tools/site/diagrams.py
```
