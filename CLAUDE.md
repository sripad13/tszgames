# TheSportzine Games

Static games, one folder each, served from the repository root. No build step.

## Analytics

Every public page, including new games, has this line in the head: `<script defer src="https://kliqbaits.falsewinger.com/k.js" data-site="site_games"></script>`

Game pages also end their head with `<script src="/shared/stats.js"></script>`. It turns the game's `gtag('event', ...)` names into starts, finishes and shares for Kliqbaits: use names ending in `_start`, `_end` or `share`.

## IPL Auction pages

Edit `ipl-auction/index.html`, then run `python3 ipl-auction/scripts/build_pages.py` to rebuild its other pages. Private room links open through `/404.html`.

## Share images

`<game>/design/og-image.html` is the source of `<game>/og-image.jpg` where it exists: open it at 1200x630 and take a screenshot. After changing an image, raise the `?v=` number on its links so apps fetch it again.

## Font

**Azetica is the only font on the site, in every game, including new ones.** Weights: Light 300, Regular 400, Medium 500, SemiBold 600.

- Every page loads it in the head: `<link rel="stylesheet" href="/shared/fonts/azetica/azetica.css">`
- In CSS: `font-family: "Azetica", "Arial Narrow", system-ui, sans-serif`
- Text drawn on a canvas or a 3D texture needs the font loaded first: `await document.fonts.load('600 40px Azetica')`
- Do not add `@font-face` rules or Google Fonts to a game. To change the font everywhere, change `shared/fonts/azetica/`.

`node --test tests/hub.test.js` fails if a page misses the font or brings in another one.
