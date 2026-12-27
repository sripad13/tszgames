# TheSportzine Games

Static games, one folder each, served from the repository root. No build step.

## Font

**Azetica is the only font on the site, in every game, including new ones.** Weights: Light 300, Regular 400, Medium 500, SemiBold 600.

- Every page loads it in the head: `<link rel="stylesheet" href="/shared/fonts/azetica/azetica.css">`
- In CSS: `font-family: "Azetica", "Arial Narrow", system-ui, sans-serif`
- Text drawn on a canvas or a 3D texture needs the font loaded first: `await document.fonts.load('600 40px Azetica')`
- Do not add `@font-face` rules or Google Fonts to a game. To change the font everywhere, change `shared/fonts/azetica/`.

`node --test tests/hub.test.js` fails if a page misses the font or brings in another one.

## Ads

One ad appears beside the results when a game ends, from `shared/end-ad.js` (used by Roost, Crosstown and Quickfire; use it in new games). Call `showEndAd(overlay)` once the results are on screen and `clearEndAd()` when the player moves on. Never show it during play or while paused.

## Shared 3D parts

`shared/world/` has cars, streets, skies and smoke. `shared/people/` has people. Several games import them, so check each one after a change.
