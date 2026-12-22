# Spot Kick (penalty shootout)

A free browser game at **https://games.thesportzine.com/penalty-shootout/**. The striker and the goalkeeper each pick one of six parts of the goal within seven seconds. The same part is a save, anything else is a goal. Five kicks each, then sudden death.

## Modes

- **Play the AI**: Rookie guesses; Pro and Legend weigh the player's past shots and dives (stored on the device). The AI never sees the current pick.
- **Two players, one screen**: pass the device between picks.
- **Play a friend with a code**: five-character code or `#join-CODE` link, over the same MQTT room transport as the F1 and IPL games. Each side sends a hash of its pick first and opens it only after both are in, so neither player can peek.

## Files

- `index.html`: the page, the 3D stadium (three.js r186 from jsDelivr) and the match logic. Google Analytics and AdSense are in the `SITE TAGS` block.
- `js/mqtt-room.js`: private rooms, uses `/shared/vendor/mqtt.min.js`. Test with your own broker: `?broker=ws://127.0.0.1:9200`.
- `og-image.jpg`, `favicon.svg`

Kicks per side and the pick time are `REGULAR` and `SECONDS` at the top of the script.
