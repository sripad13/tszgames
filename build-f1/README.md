# Build Your F1 Team 2027

A free browser game at **https://buildf1.thesportzine.com**. Spend a $225M budget on a power unit, chassis, aero package, pit crew and two real drivers, then race the 24-round 2027 season against the real grid.

## Features

- **Garage**: side-view car in your livery and number, parts glow as you pick them, telemetry dials, and a projection (30 simulated seasons) of your likely finish and title chance.
- **Race plan**: before each race pick the starting tyre, a 1- or 2-stop plan with the pit lap(s) and compounds, and a driving mode (Push, Balanced, Save). Tyre life depends on the track; the engineer can suggest the best plan.
- **Team radio calls** during the race (10 s to answer, default otherwise): Plan A stick to plan / Plan B undercut / Plan C overcut at the pit window, box or stay out under a safety car, and attack with Overtake Mode in the final laps.
- **Live races** on the real circuit layouts: timing tower (gaps, tyres, Overtake Mode, pit stops, retirements), Straight Mode active-aero zones on the map, safety cars, rain, chequered flag and podium.
- **Summer break** (after round 13): spend unspent budget on aero, power unit, reliability or pit crew; rival teams bid for your drivers; sign replacements.
- **Daily challenge**: one budget and rule for everyone each day, same season luck; share an emoji grid of your rounds.
- **Challenge a friend**: a link with your car, the exact season and your score.
- **Race a friend live**: two teams in one season over the same MQTT room transport as the IPL game (6, 12 or 24 races).
- **Career mode**: carry on into 2028 and beyond with prize-money budgets, ageing drivers, retirements and rookies.
- **Achievements** (20) stored on the device.
- **Predictions**: pick pole and the podium for each real 2027 Grand Prix, with odds from the simulator; scored from `data/results-2027.json`.
- **Ratings from real form**: once real results are in that file, drivers who beat their expected finish gain pace and price (and the reverse).
- **Sound**: engine, start lights, pit guns, overtakes, crashes, crowd and fanfare, synthesised with Web Audio.

## Adding real results

After each Grand Prix, add the round to `data/results-2027.json` and push:

```json
"rounds": {
  "1": { "pole": "ANT", "order": ["VER", "LEC", "NOR", "RUS", "..."], "dnf": ["STR"] }
}
```

`order` is the classified finishing order using the driver codes in `js/data.js`. Predictions are scored and ratings adjust automatically.

## Files

- `index.html`: the page (Google Analytics and AdSense in the `SITE TAGS` block)
- `js/data.js`: 2027 drivers, teams, parts and calendar (ratings and prices are the game's own estimates)
- `js/tracks.js`: circuit outlines
- `js/engine.js`: the simulation (no DOM; runs in Node too)
- `js/sfx.js`: sound effects
- `js/app.js`: the interface
- `js/mqtt-room.js`, `js/vendor/mqtt.min.js`: live rooms (MIT)
- `data/results-2027.json`: real results for predictions and form
- `css/style.css`

No build step: GitHub Pages serves the folder as is.

## Credits

Circuit outlines from [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits), MIT License (see `TRACKS-LICENSE.md`).

Unofficial fan game by TheSportzine. Not affiliated with Formula 1, the FIA or any team.
