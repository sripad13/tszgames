# Win the League with Chelsea

A browser game by The Sportzine. You are Xabi Alonso: Chelsea are 9th on 19 points, 11 behind Arsenal, with 25 games left. Pick the XI, formation and tactics for every real remaining 2026/27 Premier League fixture and try to win the title. Fall outside the top six after the trip to Aston Villa on 27 February, or lose BlueCo's confidence, and you are sacked.

Single static page (`index.html`), no build step. A sister game to [Save Manchester United](https://github.com/sripad13/savemufc), built on the same engine. Intended for GitHub Pages at https://xabi.thesportzine.com

## Setup

1. **Domain.** `CNAME` is set to `xabi.thesportzine.com`. Add a DNS CNAME record for `xabi` pointing to `<github-user>.github.io`, then enable Pages (Source: GitHub Actions).
2. **Leaderboard.** `LB_URL` in `index.html` is empty, so the leaderboard tab is hidden. Deploy `leaderboard/Code.gs` as its own Apps Script web app on a new Google Sheet (steps are at the top of that file) and paste the `/exec` URL into `LB_URL`. Don't reuse the United sheet: the score validation is different.
3. **News.** `.github/workflows/refresh-news.yml` refreshes `news.json` from the Sportzine feed every six hours.

## Data

Squad, injuries, fixtures and the starting table are real as of 4 December 2026 (after gameweek 13). Player and team ratings are estimates, tuned so a well-managed season wins the title roughly one time in three (match fatigue is half the United game's, and opponents play 1.5 rating points below their listed strength). Everything after kick-off is simulated.

Tests: `node --test tests/code.test.js`

Unofficial fan game. Not affiliated with Chelsea FC, Xabi Alonso or the Premier League.
