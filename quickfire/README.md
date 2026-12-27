# Quickfire

A free first-person paintball game at **https://games.thesportzine.com/quickfire/**. Two teams of four, you and three bots against four bots, with rounds, cash and a buy menu. The maps, markers, teams and names are original.

## Modes

- **Canister match**: attackers plant a paint canister at A or B and guard it for 32 seconds until it bursts. Defenders stop them or wash it off. First to 3, 5 or 8 rounds, with the teams changing sides, and cash starting again, about half way.
- **Team splat**: three minutes, everyone comes back after three seconds, any marker is free.

## Rules worth knowing

- **Cash**: $800 to start, $3,000 for a round won, $1,500 to $2,700 for a round lost (more each time in a row), $300 for a splat, a plant or a wash-off. Lose your marker when you go out.
- **Buying** works before the round and for the first 12 seconds, near your start.
- **Markers**: Dart, Buzz, Pump, Lancer, Longshot. Balls really fly and drop, so lead a moving target. Running, jumping and long bursts spread your shots; ducking tightens them.
- **Hits**: legs count a little less, the head three times (twice with pads).
- **Grenades**: Splash (paint), Fog (hides you, from bots too), Glare (whites out whoever is looking).
- Crates a metre high can be jumped on. Shift walks quietly.

## Controls

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Move, look | W A S D, mouse | left thumb, right thumb | sticks |
| Fire, zoom | left click, right click | automatic on target or Fire, Zoom | right and left trigger |
| Jump, duck, walk | Space, C, Shift | Jump, Duck | A, B |
| Reload, swap, use | R, Q, E | Reload, Swap, Plant | X, Y, X |
| Grenades | 3, 4, 5 (or G) | button | right bumper |
| Buy, scores | B, Tab | Buy | D-pad up |

P pauses, M turns the sound off. When you are out you watch a team mate; Space skips ahead.

## Files

- `index.html`: the page, menus, buy menu, radar, goggles, sound and saving. Analytics and AdSense are in the `SITE TAGS` block. The ad beside the results comes from `/shared/end-ad.js`.
- `js/maps.js`: the three maps, drawn as letters (one letter is 4 metres) with a list of crates, plus lines of sight and route finding.
- `js/match.js`: moving, markers, paint, cash, the canister, rounds and the bots. Prices, times and levels are listed at the top. No page or 3D code. The same seed and inputs always give the same match.
- `js/scene.js`: the 3D maps, players, paint, light and cameras (three.js r186 from jsDelivr). `?quality=0`, `1` or `2` forces the level of detail.
- `tools/make-art.py`: redraws the share image and hub pictures from the game.

After changing a map, run the tests: they check that everything can be reached, that nobody can see from start to start, and play full matches between bots to see that both sides win a fair share of rounds.

It also uses `/shared/world/`, `/shared/people/`, and from `/motocross/` the effects, small shape kit, ground photos and skies.

Tests: `node --test quickfire/tests/match.test.mjs`

## Credits

Road, grass, soil and sky photographs: Poly Haven, CC0. People: MakeHuman base mesh (MPFB2 assets), CC0.
