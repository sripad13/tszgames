# Roost

A free outlaw bike racing game at **https://games.thesportzine.com/motocross/**. Fight through six riders, traffic and patrols, then spend the winnings in the garage.

## Modes

- **Career**: twelve events on three roads and three dirt tracks. A top-three finish opens the next one. Repeating an event you have already placed in pays half.
- **Time attack**: alone against the ghost of your best lap, with whatever bike you have built.
- **Stunts**: 90 seconds on dirt, scored on flips, whips, no-handers and supermans.

## Rules worth knowing

- **Fighting**: hits land on whoever is beside you. Kicks do less damage but shove riders into traffic and barriers. Punch a rider who is mid-swing to take their pipe.
- **Money**: prize money by place, plus $100 a knockdown ($250 for a patrol), $20 a near miss and a tenth of your trick points.
- **Patrols**: if one is close while you are down or crawling, you are busted: no winnings and a fine.
- **Garage**: three bikes, six parts with four steps each (kept per bike), paint and underglow.

## Views

The camera follows behind and above the bike, with names over the other riders and red arrows for anyone close behind. V (or the View button) switches to the rider's own view, where dirt tracks throw mud on your goggles.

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
- `js/scene.js`: the 3D world, cameras, light and effects (three.js r186 from jsDelivr). Sharpness drops by itself on slow devices; force detail with `?quality=0`, `1` or `2`.
- `js/effects.js`: rain, wet-road reflections, contact shading, haze, light beams, motion blur, glow and the final film look. `?test&level=0` to `9` switches them on step by step for comparing; players always get 9. Phones get rain, spray, glow and the film look only. On a slow computer the heavy ones switch off first, then sharpness drops.
- `js/models.js`: bikes, riders, helmets and cars, all shaped in code from `js/kit.js`. The rider is a real body model posed on the bike by solving where the hands and feet go.
- `assets/`: photo textures, skies and the rider. `tools/make-textures.py`, `tools/make-rider.py` and `tools/slim-rider.mjs` rebuild them.
- `tools/make-art.py`: redraws the share image and hub pictures from the game.

Money, bikes, best laps, ghosts and settings are kept on the device. `?test` exposes `window.__roost` for the art script.

## Credits

Ground, rock, bark and sky photographs: Poly Haven, CC0. Rider body: MakeHuman base mesh (MPFB2 assets), CC0. Spectators and cloth picture: from `penalty-shootout/`.

Tests: `node --test motocross/tests/race.test.mjs`
