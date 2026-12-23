# Solo Run

A 3D dribbling game at **https://games.thesportzine.com/solo-run/**. Steer past defenders at full sprint, hop the slide tackles, round the keeper and score. Each goal starts the next, faster match. The run ends when you lose the ball.

## Playing against people

- **Ghost links** (`#run-…`): a finished run is packed into the link itself: seed, score, distance and path. Whoever opens it meets the same defenders with the sender's ghost beside them, then can send an answer back. No server or sign-up.
- **Today's run**: the same defenders for everyone, new at midnight UTC.
- **Hand over the phone**: a friend races your ghost on the same device.
- **Creator boards** (`#board-NAME`): followers of one creator share a table for today's run. Off until `LB_URL` in `index.html` holds the address of a deployed `leaderboard/Code.gs`.

Scores come from the player's browser, so links and boards can be forged by someone determined. Check a winner by hand before giving a prize.

## Rewards

Coins, minutes played or challenges shared each open kits, and any one is enough. Kits only change looks. Nothing is locked behind sharing and no prompt interrupts play. Coins for minutes stop after 45 a day. Amounts are in `EARN` and `KITS` in `index.html`. A share counts when a share button is pressed; whether it was posted can't be checked.

## Files

- `index.html`: page, controls, sound, sharing, rewards.
- `js/game.js`: rules and link codes, no page code. Tests: `node --test solo-run/tests/*.test.mjs`
- `js/pitch.js`: 3D stadium, animation and cameras. Imports the player model, kits, motion and crowd from `../penalty-shootout/`, so keep that folder. `?quality=0`, `1` or `2` forces picture quality.
- `leaderboard/Code.gs`: creator boards, setup steps at the top.
