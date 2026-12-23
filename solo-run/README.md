# Solo Run

A 3D dribbling game at **https://games.thesportzine.com/solo-run/**. Steer past defenders at full sprint, hop the slide tackles, round the keeper and score. Each goal starts the next, faster match. The run ends when you lose the ball.

## Playing against people

- **Ghost links** (`#run-…`): a finished run is packed into the link itself: seed, score, distance and path. Whoever opens it meets the same defenders with the sender's ghost beside them, then can send an answer back. No server or sign-up.
- **Today's run**: the same defenders for everyone, new at midnight UTC. Three ranked tries a day (`TRIES`). Any run on today's pitch uses a try, including a friend's ghost race. Free runs and other ghost races are unlimited and unranked.
- **Leaderboards**: today (best run), this week (Monday to Sunday) and this month (best run of each day, added up).
- **Creator boards** (`#board-NAME`): the same three tables for one creator's followers.
- **Hand over the phone**: a friend races your ghost on the same device.

Name and country are required before the first run. X username and newsletter email are optional.

## Going live with leaderboards and the lucky draw

Both stay hidden until `LB_URL` in `index.html` holds the address of a deployed `leaderboard/Code.gs` (steps at the top of that file). The monthly draw runs from the Sheet's "Lucky draw" menu. X and Instagram don't let a website check who follows you, so follows are checked by hand there. The public rules are in `lucky-draw/index.html`: read them and change anything that isn't right before launch.

Scores and the try limit are checked by the Sheet, but the game runs in the player's browser, so a determined person can fake a run or clear their browser for more tries. Each score keeps a link that replays its ghost. Look at it before giving a prize.

## Ads

AdSense is in the `SITE TAGS` block. The bottom anchor is `#ad`, using the unit in `AD`. It shows on the home and result screens and hides during a run, because the whole pitch is a control and AdSense advises 150 px between ads and a game. If Auto ads are on for this page, turn off their anchor format there, or two can stack. `?adtest` shows the slot off the live site.

## Rewards

Coins, minutes played or challenges shared each open kits, and any one is enough. Kits only change looks. Nothing is locked behind sharing and no prompt interrupts play. Coins for minutes stop after 45 a day. Amounts are in `EARN` and `KITS` in `index.html`. A share counts when a share button is pressed; whether it was posted can't be checked.

## Files

- `index.html`: page, controls, sound, sharing, rewards.
- `js/game.js`: rules and link codes, no page code. Tests: `node --test solo-run/tests/*.test.mjs`
- `js/pitch.js`: 3D stadium, animation and cameras. Imports the player model, kits, motion and crowd from `../penalty-shootout/`, so keep that folder. `?quality=0`, `1` or `2` forces picture quality.
- `leaderboard/Code.gs`: creator boards, setup steps at the top.
