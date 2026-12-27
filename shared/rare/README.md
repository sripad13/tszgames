# Rare-answer games

[Long Shot](https://games.thesportzine.com/long-shot/) (football), [Full Lap](https://games.thesportzine.com/full-lap/) (F1) and [Sky High](https://games.thesportzine.com/sky-high/) (cricket). Seven prompts, one answer each. The less known the answer, the more it is worth.

## Rules

- The clock is 15 seconds for the first prompt and one second shorter each time, down to 9.
- A wrong answer costs 3 seconds and a strike, running out of time costs a strike, and three strikes end the game.
- Points: 5, 15, 30, 55 or 80 by how well known the answer is among the right ones, and 100 for one hidden answer per prompt.
- A surname is enough and counts as the best known player with it. One wrong letter is forgiven in names of six letters or more.
- Daily: the same prompts for everyone, new at midnight UTC, one go. Reloading during a prompt loses it. Practice: random prompts, and its share link (`#set-SEED-SCORE`) gives a friend the same seven.

"Well known" is worked out from the records (matches, goals, wins, runs, how recent), not from what players type. The weights are the `B.fame` lines in `tools/build.py`.

## Files

- `core.js`: names, scoring, daily prompts. `rare.js`, `rare.css`: the page. Each game adds `index.html`, `scene.js` (the moving picture) and `data.js` (built).
- Tests: `node --test shared/rare/tests/core.test.js`. Pictures: `python3 tools/make-art.py long-shot full-lap sky-high`.

## Rebuilding the data

`python3 shared/rare/tools/build.py DATA_DIR`, with these in DATA_DIR:

| Path | From | Licence |
|---|---|---|
| `wc_NAME.csv` | `data-csv/NAME.csv` of github.com/jfjelstul/worldcup (squads, player_appearances, goals, bookings, penalty_kicks, manager_appointments) | CC BY-SA 4.0, Joshua C. Fjelstul |
| `goalscorers.csv`, `results.csv` | github.com/martj42/international_results | CC0 |
| `fpl/` | clone of github.com/vaastav/Fantasy-Premier-League | see the repository |
| `f1db/` | clone of github.com/f1db/f1db | CC BY 4.0, F1DB |
| `cr/ritesh-ojha_IPL-DATASET/` | clone of github.com/ritesh-ojha/IPL-DATASET (from Cricsheet) | see the repository |
| `cr/robjhyndman_cricketdata/` | clone of github.com/robjhyndman/cricketdata | see the repository |
| `cr/wc/` | unzipped `icc_mens_cricket_world_cup_male_json.zip` from Cricsheet | see cricsheet.org |
| `cr/Bhag*/Datasets/` | clone of github.com/Bhagyasrisatya7/Cricket-Performance-Analytics-with-Tableau (Test records to 2023) | see the repository |

`long-shot/data.js` uses the World Cup database, so its data is shared under CC BY-SA 4.0 too. Tournaments with goals missing from the records are left out.
