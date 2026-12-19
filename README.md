# RecoverPath

A static preview of the first two sections of the RecoverPath homepage. The new entry point is `index.html`. Vercel needs no build step. This is a design review branch and the new page has a noindex directive.

## Review locally

Install dependencies with `npm ci`, then start the server.

```sh
npx http-server . -p 3000 -c-1
```

Open http://127.0.0.1:3000/ for the product gallery or http://127.0.0.1:3000/#case for the simulated case. Try the gallery buttons, arrow keys and a horizontal swipe. Compare days 4 and 7, then return to day 1. The contact dialog can copy the address or open a draft in your email client.

## Check the opening

With the server running, use a second terminal.

```sh
npx playwright install chromium firefox webkit
npm test
BROWSERS=firefox,webkit npm test
```

The tests accept a different server through `BASE_URL` and a system Chromium binary through `CHROMIUM_PATH`. They check viewport widths from 320 to 1920 px, interaction flows at phone and desktop widths, a no-script fallback and axe accessibility checks in Chromium. Review captures under `qa/screens/`.

## Scope

- `home/` holds the new brand mark, local fonts and their licenses, WebP product views, CSS and interaction code. The renders are design interpretations of prototype photos and CAD views.
- The sample readings and illustrative signal traces are fictional. There is no patient data or backend connection. Model results in the research dialog come from a separate experiment.
- `overview.html` retains the previous homepage. Legacy section bookmarks and links from `hospitals.html` continue to point to that content. Those older pages are outside this design pass.
- Before a production launch, review remaining page content, clinical claims, redirects, social metadata and indexing with the project owner.
