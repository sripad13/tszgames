# Football Poker

A free browser game at **https://games.thesportzine.com/football-poker/**. Heads-up Texas Hold'em where the pot is yards of pitch, not chips. Win the hand and the ball moves by the yards at stake. Cross the goal line and it's a goal.

## Rules

- Ten hands make 90 minutes. Each starts with 5 yards at stake.
- **Hold** (check), **Match** (call), **Push** 10 or 20 (bet or raise), **Drop back** (fold), up to three pushes per round.
- **Shoot** (all in) stakes the distance to the nearest goal line. That is also the most a hand can be worth, so a miss from close in costs little and a hand played on the goal line is dealt straight out.
- **Subs**: three a match, one a hand, before the last card. Swaps one of your two cards.
- Level after ten hands: extra time from halfway, 10 yards a hand, next goal wins.

## Modes

- **Daily match**: against Pro. The cards depend only on the date and the hand number, so everyone gets the same ones. New at midnight UTC, nothing to update.
- **Play the AI**: Rookie plays loosely and shows the player a win chance. Pro and Legend read pushes, and trust them less from someone who pushes every hand. The AI never looks at the player's cards.

Matches, results and the daily streak are stored on the device. There is no money, no chips and nothing to buy.

## Files

- `js/engine.js`: rules, hand ranking, AI. No page code. Numbers to tune are in `RULES` and `LEVELS` at the top.
- `js/pitch.js`: the pitch, players, ball and yards at stake, on one canvas. It turns sideways on wide screens.
- `js/game.js`: the match loop, cards, sound and menus.
- `design/make-art.py`: makes `og-image.jpg` and the hub pictures from the game's menu.
- Site tags: Google Analytics and AdSense are in the `SITE TAGS` block of `index.html`.

## Tests

    node --test football-poker/tests/engine.test.js
