# Crosstown

A free city driving game at **https://games.thesportzine.com/crosstown/**. Port Meridian is an invented city of 49 blocks with hills, a river, a park and working traffic lights. Drive it any way you like. The city, cars, names and events are original.

## Modes

- **Any route**: pass every gate in whatever order you choose, then reach the finish before the rivals do.
- **Against the clock**: gates in order. A near miss with moving traffic adds half a second.
- **Circuit**: laps on closed streets, no traffic.
- **Free drive**: no clock. Pick the time of day and weather, and look for 20 gold hubcaps that unlock paint.

There are twelve events. A top-three finish, or beating the clock, opens the next one. Wins unlock cars.

## Rules worth knowing

- **Shortcuts**: alleys, the park, the square and the car park are all open. The lift bridge is stuck open and can be jumped with enough speed.
- **Damage** slows the car. At nothing left it is wrecked, and goes back on the road after three seconds.
- **Patrols** chase cars that speed past or ram people's cars. Stop near one for too long and you are pulled over.
- **People on foot always get clear.** They dive out of the way, and the rules move them aside if a car is still too close. A test drives straight at them to make sure.

## Controls

| | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Go, brake and reverse | Up, Down (W, S) | automatic, Brake | right and left trigger |
| Steer | Left, Right (A, D) | drag | left stick |
| Handbrake | Space | Drift | A or B |
| Change view | V | View | Back |
| Back on the road | R | Reset | Y |

P pauses, M turns the sound off.

## Files

- `index.html`: the page, menus, map, sound and saving. Analytics and AdSense are in the `SITE TAGS` block. The ad beside the results comes from `/shared/end-ad.js`.
- `js/city.js`: the street plan, hills, bridges, buildings, street furniture and traffic light timing. `PLAN` says what stands on each block.
- `js/game.js`: how cars drive and crash, rivals, traffic, patrols, people and events. Cars, paint and events are listed at the top. No page or 3D code. The same seed and inputs always give the same drive.
- `js/scene.js`: the 3D city, light, weather and cameras (three.js r186 from jsDelivr). `?quality=0`, `1` or `2` forces the level of detail. It drops by itself on slow devices.
- `tools/make-art.py`: redraws the share image and hub pictures from the game.

It also uses `/shared/world/` (cars, building faces, streets), `/shared/people/` (people), and from `/motocross/` the effects, small shape kit, ground photos and skies.

Tests: `node --test crosstown/tests/game.test.mjs`

## Credits

Road, grass, soil and sky photographs: Poly Haven, CC0. People: MakeHuman base mesh (MPFB2 assets), CC0.
