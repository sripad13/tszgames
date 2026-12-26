# Roost

A free first-person outlaw bike racing game at **https://games.thesportzine.com/motocross/**. Fight through six riders, traffic and patrols, then spend the winnings in the garage.

## Modes

- **Career**: twelve events on three roads and three dirt tracks. A top-three finish opens the next one. Repeating an event you have already placed in pays half.
- **Time attack**: alone against the ghost of your best lap, with whatever bike you have built.
- **Stunts**: 90 seconds on dirt, scored on flips, whips, no-handers and supermans.

## Rules worth knowing

- **Fighting**: hits land on whoever is beside you. Kicks do less damage but shove riders into traffic and barriers. Punch a rider who is mid-swing to take their pipe.
- **Money**: prize money by place, plus $100 a knockdown ($250 for a patrol), $20 a near miss and a tenth of your trick points.
- **Patrols**: if one is close while you are down or crawling, you are busted: no winnings and a fine.
- **Garage**: three bikes, six parts with four steps each (kept per bike), paint and underglow.

## Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Gas, brake | Up, Down (W, S) | automatic, Brake | right and left trigger |
| Steer, whip | Left, Right (A, D) | drag | left stick |
| Punch, kick | F, C (J, K) | Punch, Kick | X, left bumper |
| Boost | Shift | Boost | right bumper |
| Jump higher, trick | Space | Jump, Trick (dirt) | A |
| Backflip | Down in the air | Flip | B |
| Clean goggles | E | Clean goggles | Y |

R puts you back on the track, P pauses, M turns the sound off.

## Files

- `index.html`: the page, menus, garage, goggles, sound and saving. Analytics and AdSense are in the `SITE TAGS` block.
- `js/track.js`: the roads and dirt tracks. Each is a list of points and a list of jumps. `road: true` gives lanes, barriers and wider bends.
- `js/race.js`: bike physics, rivals, fighting, traffic, patrols, laps and tricks. The career (`EVENTS`), bikes, parts and prices are at the top. No page or 3D code. The same seed and inputs always give the same race.
- `js/scene.js`: the 3D world (three.js r186 from jsDelivr). Everything is modelled and textured in code, so there are no asset files. Sharpness drops by itself on slow devices; force detail with `?quality=0`, `1` or `2`.
- `tools/make-art.py`: redraws the share image and hub pictures from the game.

Money, bikes, best laps, ghosts and settings are kept on the device. `?test` exposes `window.__roost` for the art script.

Tests: `node --test motocross/tests/race.test.mjs`
