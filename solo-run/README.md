# Solo Run

A free 3D dribbling game at **https://games.thesportzine.com/solo-run/**. Drag to steer past defenders, tap to hop slide tackles, round the keeper to score. Then send a link and a friend races your ghost over the same defenders.

## How it works

- Everything random comes from a seed, so one seed always gives the same defenders. **Today's run** uses the date (UTC) and gives three counted tries.
- Challenge links look like `#run-SEED-SCORE-METRES-PATH-CHECK-name` and hold the whole ghost, so no server is needed.
- Name, scores, coins, kits and rivals are kept on the device.

## Not switched on yet

The leaderboard, board links and monthly lucky draw stay hidden while `LB_URL` in `index.html` is empty. They need an Apps Script and a Sheet, and the draw also needs a rules page at `solo-run/lucky-draw/`. Until then the sign-up form's details, the newsletter email included, stay on the player's device. They are sent the next time that player opens the game after `LB_URL` is set.

## Files

- `index.html`: the page, menus, sound and saving. Settings are at the top of the script. Analytics and AdSense are in the `SITE TAGS` block; the page also has its own bottom ad, hidden during a run.
- `js/game.js`: the rules and challenge links. No page or 3D code.
- `js/pitch.js`: the 3D scene. It uses the players, kits, motion and crowd in `/penalty-shootout/`, so changes there show up here too.

Tests: `node --test solo-run/tests/game.test.mjs`
