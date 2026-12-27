# Quickfire

A free arcade target shooter at **https://games.thesportzine.com/quickfire/**. The camera moves by itself and you do the aiming. The stages, crew, bosses and names are original.

## How it plays

- A ring closes round each member of the crew. When it is gone, they fire and you lose a life. Red rings are the most urgent.
- **Blue rings are bystanders.** Hitting one costs a life and your streak.
- A shot to the gun hand disarms, for the most points. Head shots score double. Heavies take three body shots or one to the head.
- Six hits in a row raises the multiplier, up to x5. A miss resets it.
- Eight rounds, then reload. Shoot the coloured cases for a rapid gun, a scatter gun or an extra life. Barrels take out anyone near them, and thrown bombs can be shot down.
- Three stages, each with a boss: Market Row, Pier Nine and High Line. Clearing one opens the next. Easy, Normal and Hard change the ring time and lives.

Nobody bleeds: people who are hit fall and fade.

## Controls

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Aim and shoot | mouse and click, or arrows and Space | tap | left stick, A or right trigger |
| Reload | right-click or R | Reload, or tap when empty | X |

P pauses, M turns the sound off. On a narrow screen the view turns towards whoever is about to fire, and an arrow at the edge points to anyone out of sight.

## Files

- `index.html`: the page, menus, rings, sound and saving. Analytics and AdSense are in the `SITE TAGS` block. The ad beside the results comes from `/shared/end-ad.js`.
- `js/rules.js`: the stages (`STAGES`: where the camera stops, who appears where and when), the ride between stops (`WAYS`), hits, score and bosses. No page or 3D code.
- `js/sets.js`: what people hide behind, worked out from where they stand.
- `js/scene.js`: the 3D sets, people, guns, cameras and light (three.js r186 from jsDelivr). `?quality=0`, `1` or `2` forces the level of detail.
- `tools/make-art.py`: redraws the share image and hub pictures from the game.

If you move people or the camera in `STAGES`, run the tests. They check that the ride never goes through anything, that everyone can be seen and hit, and that a steady player can finish every stage.

It also uses `/shared/world/`, `/shared/people/`, and from `/motocross/` the effects, small shape kit, ground photos and skies.

Tests: `node --test quickfire/tests/rules.test.mjs`

## Credits

Road, grass, soil and sky photographs: Poly Haven, CC0. People: MakeHuman base mesh (MPFB2 assets), CC0.
