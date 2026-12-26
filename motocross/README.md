# Roost

A free first-person motocross game at **https://games.thesportzine.com/motocross/**. Six riders, three tracks, real jumps. Follow too closely and a rival's back wheel throws dirt on your goggles: you get four clean lenses.

## Modes

- **Race**: against five rivals at Rookie, Pro or Factory pace.
- **Time attack**: four laps against the ghost of your best lap on that track. A best lap set in any mode becomes the ghost.
- **Stunts**: 90 seconds, scored on flips, whips, no-handers and supermans.

## Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Gas, brake | Up, Down (W, S) | automatic, Brake | right and left trigger |
| Steer, whip | Left, Right (A, D) | drag | left stick |
| Extra height | hold Space, let go at the lip | Jump | A |
| Trick | Space in the air, with a direction for a superman | Trick | A |
| Backflip | Down in the air | Flip | B |
| Boost | Shift | Boost | X or right bumper |
| Clean goggles | E | Clean goggles | Y |

R puts you back on the track, P pauses, M turns the sound off.

## Files

- `index.html`: the page, menus, goggles, sound and saving. Settings (lenses, laps, seconds) are at the top of the script. Analytics and AdSense are in the `SITE TAGS` block.
- `js/track.js`: the tracks. Each is a list of points and a list of jumps, dropped in order onto the straights. To add a track, add an entry to `TRACKS` and a look with the same `theme` name in `js/scene.js`.
- `js/race.js`: bike physics, rivals, laps, tricks and crashes. No page or 3D code. The same seed and inputs always give the same race.
- `js/scene.js`: the 3D world (three.js r186 from jsDelivr). Everything is modelled and textured in code, so there are no asset files. Sharpness drops by itself on slow devices; force detail with `?quality=0`, `1` or `2`.
- `tools/make-art.py`: redraws the share image and hub pictures from the game.

Best laps, ghosts, scores and settings are kept on the device. `?test` exposes `window.__roost` for the art script.

Tests: `node --test motocross/tests/race.test.mjs`
