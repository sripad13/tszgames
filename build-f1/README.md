# Build Your F1 Team 2027

A free browser game at **https://buildf1.thesportzine.com**. Spend a $225M budget on a power unit, chassis, aero package, pit crew and two real drivers, then race the 24-round 2027 season against the real grid.

## Features

- **Garage**: side-view car in your livery and number, parts glow as you pick them, telemetry dials, and a projection (30 simulated seasons) of your likely finish and title chance.
- **Race weekends**: pick a strategy (Push, Balanced, Save the car), then Sprint, qualifying, five red lights and a live race on the real circuit layout with a timing tower (gaps, tyres, Overtake Mode, pit stops, retirements), Straight Mode active-aero zones on the map, safety cars, rain, a chequered flag and a podium.
- **Sound**: engine, start lights, pit guns, overtakes, crashes, crowd and fanfare, all synthesised with Web Audio (toggle in the header).
- **Results**: final standings, points chart through the season and a share card (Share / X / WhatsApp).

## Files

- `index.html`: the page (Google Analytics and AdSense in the `SITE TAGS` block)
- `js/data.js`: 2027 drivers, teams, parts and calendar (ratings and prices are the game's own estimates)
- `js/tracks.js`: circuit outlines
- `js/engine.js`: the simulation (no DOM; runs in Node too)
- `js/sfx.js`: sound effects
- `js/app.js`: the interface
- `css/style.css`

No build step: GitHub Pages serves the folder as is.

## Credits

Circuit outlines from [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits), MIT License (see `TRACKS-LICENSE.md`).

Unofficial fan game by TheSportzine. Not affiliated with Formula 1, the FIA or any team.
