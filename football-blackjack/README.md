# Football Blackjack

A free browser game at **https://games.thesportzine.com/football-blackjack/**. Five attacks each. The attacker draws towards 21 and shoots, then the keeper draws to match it.

## Rules

- Each side has one card face down until the end of the attack.
- The attacker scores with the higher total. A tie is a save. Over 21 is **offside** for the attacker, or beaten for the keeper.
- **21 in two cards** and **five cards without going over** can't be saved.
- One **VAR check** a match takes back the card that put you over. You then shoot, or stay, with what is left.
- Level after ten attacks: one more attack each until someone leads.

## Modes

- **Daily match**: against Pro, with cards that depend only on the date and the attack number. New at midnight UTC.
- **Play the AI**: all levels work out the odds from the cards face up; Rookie and Pro often go by feel instead. The AI never looks at the player's hidden card. Rookie shows the player the chance of each choice.

There is no money, no chips and no betting.

## Files

- `js/engine.js`: rules, odds and AI. No page code. `RULES` and `LEVELS` are at the top.
- `js/game.js`: the match and the pitch.
- Shared with Chess and Battleships: `/shared/match.css`, `/shared/match.js` and `/tools/make-art.py`.

Tests: `node --test football-blackjack/tests/engine.test.js`
