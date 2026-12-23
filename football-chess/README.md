# Football Chess

A free browser game at **https://games.thesportzine.com/football-chess/**. Five players a side on a 7 by 7 pitch. Each one moves and kicks like his chess piece.

## Rules

- A turn is one move or one kick. Before it, the player on the ball may make **one free pass** to a team-mate.
- Players move like their piece and only the knight jumps. The player on the ball moves one step at a time, in any direction.
- Kicks follow the kicker's own lines: to a team-mate, to an empty square (a loose ball), or into the three-square goal.
- **Tackle** by moving onto the rival with the ball. The two swap places. He can't tackle on his side's next turn.
- First to two goals, or whoever leads after 60 turns. A match can be drawn.

## Modes

- **Daily puzzle**: force a goal in two or three turns. Threes run Thursday to Sunday, twos Monday to Wednesday. 364 are stored in `js/puzzles.js`, then they repeat. Each has one winning first move and no quicker goal. The rival always plays the defence that holds out longest.
- **Play the AI**: Rookie, Pro and Legend look one, two and up to five turns ahead.
- **Two players, one screen.**

## Files

- `js/engine.js`: rules, AI and puzzle solver. No page code.
- `js/game.js`: board, matches and the daily puzzle.
- `tools/make-puzzles.js`: writes `js/puzzles.js`. Changing the rules means running it again.
- Shared with Blackjack and Battleships: `/shared/match.css`, `/shared/match.js` and `/tools/make-art.py`.

Tests: `node --test football-chess/tests/engine.test.js`
