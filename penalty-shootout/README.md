# Spot Kick (penalty shootout)

A free browser game at **https://games.thesportzine.com/penalty-shootout/**. The striker and the goalkeeper each pick one of six parts of the goal within seven seconds. The same part is a save, anything else is a goal. Five kicks each, then sudden death. Players choose a left or right foot.

## Shot power

On against Legend, in both two-player modes and on “Full power” challenge days. Hold a spot to load the shot, let go to shoot. Soft shots can be reached by a keeper who dives to the same side. Hot shots can beat a keeper who guessed right, but can fly off target, most of all in the top corners. The odds are in `resolve()` in `index.html`.

## Daily challenge

Five shots and five dives, the same for everyone, new at midnight UTC and worked out from the date, so there is nothing to update. Five themes take turns. The clues are always true facts about that day's picks. Progress, score and streak are stored on the device. Shared links look like `#daily-12-900` and show the score to beat on the same day.

## Modes

- **Play the AI**: Rookie guesses; Pro and Legend weigh the player's past shots and dives (stored on the device). The AI never sees the current pick.
- **Two players, one screen**: pass the device between picks.
- **Play a friend with a code**: five-character code or `#join-CODE` link, over the same MQTT room transport as the F1 and IPL games. Each side sends a hash of its pick first and opens it only after both are in, so neither player can peek.

## Files

- `index.html`: the page and the match logic.
- `js/stage.js`: the 3D stadium, players, cameras and replays (three.js r186 from jsDelivr). Drops picture quality by itself on slow devices; force it with `?quality=0`, `1` or `2`.
- `js/motion.js`: body movement. The run-up, kick and reactions are motion capture (`assets/motion.bin`, baked by `tools/motion.py`). The keeper is solved every frame from planted feet, a ballistic flight and hands that go to the ball.
- `assets/`: player model, skin, cloth and crowd pictures. The body, skeleton and weights come from the MakeHuman base mesh (MPFB2 assets, CC0); the kit, hair, textures and crowd were made from it with the scripts in `tools/`.
- Site tags: Google Analytics and AdSense are in the `SITE TAGS` block.
- `js/mqtt-room.js`: private rooms, uses `/shared/vendor/mqtt.min.js`. Test with your own broker: `?broker=ws://127.0.0.1:9200`.
- `og-image.jpg`, `favicon.svg`

Kicks per side and the pick time are `REGULAR` and `SECONDS` at the top of the script.

Motion capture: the data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
