# IPL 2027 Mock Auction

Run the IPL 2027 mini-auction yourself. Pick a franchise, then bid or pass on all 282 players in the official 39-set order while nine computer teams bid against you with their real purses and retained squads.

An auction-hall take on [ipl.sportzclaus.com](https://ipl.sportzclaus.com/), with extra features: each player's details play on a wide cinema screen, and the ten franchises sit at desks below it with numbered paddles. A paddle goes up when a team bids, the highest bidder's stays raised, teams that drop out lower theirs, and every lot ends with "Going once… Going twice… SOLD!" and a hammer stamp. Plain HTML, CSS and JavaScript: no build step, no dependencies, works offline after the first visit.

## Run it

Open `index.html` through any static server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

To host it, turn on **GitHub Pages** for this repo (Settings → Pages → Deploy from branch → `main` / root).

## Features

**Everything the original has**

- All 10 teams with real remaining purses, open slots, overseas slots and retained players
- 282 players in the official auction order (39 sets) with their ages, from the BCCI register of 3 Dec 2026
- Bid / Pass, speed 1×, 2× and Instant, Pause, Skip set
- Live purses table, bid history and hammer log
- Starred players and "jump to next starred"
- Final round: computer teams name the unsold players they want called again, and you tick any others you need (friends in a private room can tick too)
- Squad view, badges and a shareable card; your own buys are marked "In your squad"
- Progress saved in the browser

**What's better**

- **Max-bid auto-bidding.** Star a player, set a max, and the game bids for you up to it, even while you fast-forward.
- **Instant is turn-based.** Computer bids resolve instantly and the clock waits for your call, so you never miss a player on a phone.
- **Private rooms (2 to 10 players).** Create a room, share the 5-letter code, and friends join from their own devices and each pick a franchise. The host's page runs the auction; everyone else sends bids and passes. Players who drop off (a locked phone) get their franchise back when they reconnect.
- **Same device mode.** Pick several teams and pass one device around; each team gets its own Bid / Pass buttons.
- **Check with scout** (floating button on every page): a scout report for any franchise: what it needed going into the auction (by role, against a balanced 25), what is still open, the scouts' plan for the purse, and marquee targets, value picks and cheap depth with estimated price ranges.
- **Player profiles:** tap any name for age, country, set, base price, the scouts' price estimate, status, and which teams are short in his role; star him or set an auto-bid there.
- **Countdown bar** drains under "Going once… Going twice…" so you can see how long is left to bid.
- **End early, keep grades:** stop the auction from More; players not called are marked "Not reached" and grades use what each team bought.
- **Bid button shows the aftermath:** the purse, slots and overseas slots you would have left if that bid wins.
- **Max bid always visible** for every team, with the ₹30 L-per-slot reserve rule applied.
- **Grades with reasons.** Every team starts at 100 and loses points for specific problems (overpaying against value, unspent purse, role gaps, empty slots, no marquee signing), so each grade says why it isn't full marks. League table, top buys and best unsold players too.
- **Players browser:** search plus filters by role, origin, status and sort by price, base or rating.
- **Export** the whole auction as CSV or JSON.
- **Share card** as a PNG, with the native share sheet on mobile.
- Keyboard shortcuts (`B` bid, `P` pass, `Space` pause, `1` `2` `3` speed, `S` star), optional sound, installable as an app (PWA), and the clock pauses when you leave the auction tab.
- Players are drawn in random order within each set, like the real auction.

## Addresses

On the website every screen has its own address: `/` (teams), `/auction`, `/squads`, `/players`, `/results`, `/final-round`, `/how-it-works`, and `/room-x4zbf` for a private room. A room address doubles as an invite link: opening it fills in the code. Inside claude.ai the same screens use `#auction`, `#room-x4zbf` and so on.

GitHub Pages serves a file for each address, so `index.html` is copied into `auction/index.html`, `squads/index.html` and so on, and into `404.html` (which GitHub Pages serves for room links). **After editing `index.html`, run `python3 scripts/build_pages.py`** to refresh the copies.

## Sharing

- **Share on X / Share on WhatsApp:** on phones these open the share sheet with the squad card image attached (pick X or WhatsApp there; their web links cannot carry images). On computers they save the card image and open X or WhatsApp with the text, so the image can be attached.
- **Link preview:** `og-image.jpg` (1200×630) is the picture X, WhatsApp and others show for any link to the site (`og:image`, `twitter:card summary_large_image`). After changing it, re-check the preview with X's and Facebook's card validators, which also clear their caches.

## Analytics and ads

The site uses the same Google Analytics 4 property (`G-7S4YVGSWV6`) and AdSense account (`ca-pub-5258499980991150`, unit "TheSportzine New") as the other Sportzine sites, and `ads.txt` lists the AdSense publisher. Ads sit between sections: under the intro, under the auction lists (desktop only, so nothing sits under the sticky bid bar on phones), and at the end of the Squads and Results pages. Units are created only once their spot is on screen. GA4 records page views (from the address changes) plus `auction_start`, `room_create`, `room_join`, `room_auction_start` and `auction_complete` (with the grade). The tags load only on thesportzine.com and github.io addresses.

## How private rooms connect

- **On GitHub Pages / iplauction.thesportzine.com:** through a free public MQTT relay over secure WebSockets (`js/mqtt-room.js`, with the MQTT.js library bundled in `js/vendor/`). No account or server needed. It uses only plain publish/subscribe on one topic per room (no wildcards or retained messages, which public relays often restrict); everyone repeats their state every 3 seconds. The host takes the first relay that echoes a test message back (HiveMQ, then EMQX, then Mosquitto) and the room code's first character records it, so all players land on the same relay. Room messages (names, team picks, bids) travel through a public service and are not private; the code only keeps rooms apart.
- **Your own relay (recommended if many people play):** create a free MQTT broker (for example HiveMQ Cloud or EMQX Serverless) with WebSocket access, then add this line to `index.html` before `js/mqtt-room.js`:
  ```html
  <script>window.IPL_ROOM_BROKERS = ['wss://YOUR-BROKER-HOST:8884/mqtt'];</script>
  ```
  For a quick test you can also add `?broker=wss://...` to the page address.
- **On claude.ai:** the hosted copy uses claude.ai's own live room feature instead.

For troubleshooting, the browser console logs which relay a room connected through (`[room] …`).

## Rules modelled

- Squads 18 to 25, at most 8 overseas
- ₹30 L kept back for each slot still needed to reach 18
- Increments: +₹5 L up to ₹1 Cr, +₹10 L to ₹2 Cr, +₹20 L to ₹5 Cr, +₹25 L above
- Overseas salary capped at ₹18 Cr in a mini-auction (the winning bid still comes off the purse)

## How the computer teams bid

`js/engine.js` has no DOM code, so it can be run in Node. Each computer team values a player from a rating (higher for well-known names, otherwise from base price and capped status), what its squad lacks by role, its purse and open slots, plus a seeded bit of personality. Teams keep money back for the slots they still need. A Node simulation of full auctions sells about 55 to 65 players and spends about ₹280 Cr of the ₹297.95 Cr on offer.

```bash
node -e "global.window=global;require('./js/data.js');const E=require('./js/engine.js').create(window.IPL_DATA);const s=E.newGame({seed:1});E.fastForward(s);console.log(Object.values(s.results).filter(r=>r.status==='sold').length,'sold')"
```

## Files

```
index.html          page and sections (the one to edit)
404.html, */index.html  generated copies for clean addresses (scripts/build_pages.py)
ads.txt             AdSense publisher declaration
css/style.css       auction-hall styles (cinema screen, franchise desks, paddles)
js/data.js          teams, retained squads, 282-player register
js/engine.js        auction rules and computer bidders (no DOM)
js/grade.js         grades and the reasons behind them (no DOM)
js/mqtt-room.js     private rooms over a public MQTT relay (for static hosting)
js/vendor/          MQTT.js 5.10.4 (MIT), loaded only when a room is used
js/app.js           UI, routing, saving, results, share card
sw.js               offline cache
```

## Disclaimer

Unofficial fan game. Not affiliated with the IPL or BCCI. Player ratings are this game's own judgement. Team colours are plain swatches, not official marks.
