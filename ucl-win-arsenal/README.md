# Win the Champions League with Arsenal

A browser game by The Sportzine. You are Mikel Arteta. Six months after losing the 2026 final to PSG on penalties, Arsenal are 7th in the 2026/27 Champions League league phase with 11 points and three games left (Real Madrid at home, Real Betis away, Sabah at home). Pick the XI, formation and tactics for every game, get through the knockout bracket and win the final in Madrid on 5 June 2027.

A sister game to [Save Manchester United](https://github.com/sripad13/savemufc) and [Win the League with Chelsea](https://github.com/sripad13/xabi), built on the same engine. Intended for GitHub Pages at https://games.thesportzine.com/ucl-win-arsenal. The deploy workflow copies `index.html` to `afc-ucl/index.html`, and the address changes to `/afc-ucl` after the contract is signed.

## How the competition works in the game

It follows the post-2024 format:

- **League phase.** One 36-team table. All 18 matches on each of matchdays 6, 7 and 8 are the real fixtures; every game without Arsenal is simulated. Ties on points are split by goal difference, goals scored and wins, then team strength (standing in for the UEFA coefficient).
- **After matchday 8.** 1st–8th go straight to the round of 16, 9th–24th play the two-legged knockout play-offs, 25th–36th are out (no drop into the Europa League).
- **Fixed bracket.** Play-offs: 9/10 v 23/24, 11/12 v 21/22, 13/14 v 19/20, 15/16 v 17/18. Round of 16: 1/2 v the 15–18 winner, 3/4 v 13–20, 5/6 v 11–22, 7/8 v 9–24. Each seeded pair is split into opposite halves, so 1st and 2nd can only meet in the final. Seeded teams host second legs; from the quarter-finals the better league position hosts the second leg.
- **Ties.** Aggregate score, no away goals, then extra time and penalties. The final is one match at the Metropolitano.
- **Calendar.** Real UEFA dates: play-offs 16/17 and 23/24 Feb, round of 16 9/10 and 16/17 Mar, quarter-finals 6/7 and 13/14 Apr, semi-finals 27/28 Apr and 4/5 May, final 5 Jun. Injuries are counted in days, so a player out for three weeks misses whatever falls in those three weeks. Premier League knocks between European nights are simulated too.
- **January window.** A signing made in January joins the squad list for the knockout phase from 1 February, as UEFA's List A rules allow.

## Files

- `index.html` – the page and its UI (same layout, sign-up gate, daily attempts, sharing and news as the sister games).
- `engine.js` – the match and competition engine, with no DOM access, so it runs in Node for the tests.
- `leaderboard/Code.gs` – Google Apps Script backend. Runs are ranked by furthest round, then league phase finish, then league phase points.
- `tests/` – `node --test tests/*.test.js` (also run by the deploy workflow).
- `design/og-image.html` – source for `og-image.jpg`.

## Setup

1. **Domain.** `CNAME` is set to `arsenal.thesportzine.com`. Add a DNS CNAME record for `arsenal` pointing to `<github-user>.github.io`, then enable Pages (Source: GitHub Actions). To use another subdomain, change `CNAME` and search the repo for `arsenal.thesportzine.com` and `afc-ucl`.
2. **Leaderboard.** `LB_URL` in `index.html` points at the live Apps Script web app. To move it, create a new Google Sheet, paste `leaderboard/Code.gs` into its Apps Script, deploy it as a web app (Execute as: Me, access: Anyone) and paste the `/exec` URL into `LB_URL`. Use a new Sheet: the columns differ from the Chelsea and United games.
3. **News.** `.github/workflows/refresh-news.yml` at the top of this repo runs `tools/fetch-news.mjs` every three hours and updates `news.json` in all three football manager games. Run it by hand from https://games.thesportzine.com/refresh/.

## Data

The league phase table, all remaining fixtures, Arsenal's results so far, the squad (UEFA List A plus List B youngsters) and injuries are real as of 4 December 2026, after matchday 5. Saka (quad) and Zubimendi (hamstring) are out until 20 December, so they miss Real Madrid; Rice is carrying a dead leg and Saliba is just back from his back injury. Player and team ratings are estimates. Auto-pick chooses on ability and ignores fitness, and fatigue builds up over a run, so managers who rotate get the edge. Autopilot wins the trophy about 2% of the time, a manager who rotates about 6.5%. No game is won by more than three goals. Everything after kick-off is simulated.

Unofficial fan game. Not affiliated with Arsenal FC, Mikel Arteta or UEFA.
