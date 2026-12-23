# Football Battleships

A free browser game at **https://games.thesportzine.com/football-battleships/**. Both sides hide eleven players in four lines on a 7 by 7 half, then pass the ball around to find the other side's.

## Rules

- Formations: 4-4-2, 4-3-3 or 3-5-2, plus a keeper. Each side can see which one the other has picked.
- Find a player and you keep the ball. Miss and it is their turn. Beat a whole line to score. First to four wins.
- **Through ball** (two a match): runs up three squares and stops at the first player.
- **Reshape** (one a match): move a line nobody has touched, before your pass. The other side is told, and squares they have searched turn uncertain.

## Modes

- **Daily search**: the same hidden team for everyone. Fewest passes wins. New at midnight UTC.
- **Play the AI**: Pro and Legend work out where each line could still fit. The AI only uses what it has found.
- **Play a friend**: five-character code or `#join-CODE` link, over the same MQTT rooms as Spot Kick, F1 and IPL. Each side keeps a list of its passes and answers and the other reads it in order. Players answer for their own team, so it relies on both using the real page. Reloading the page ends an online match.

## Files

- `js/engine.js`: line-ups, searching and AI. No page code.
- `js/game.js`: placing, matches, the daily search and online play.
- `js/mqtt-room.js`: private rooms. Test with your own broker: `?broker=ws://127.0.0.1:9200`.
- Shared with Chess and Blackjack: `/shared/match.css`, `/shared/match.js` and `/tools/make-art.py`.

Tests: `node --test football-battleships/tests/engine.test.js`
