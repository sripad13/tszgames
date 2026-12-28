// Run with: node --test tests/hub.test.js
// Checks the hub's game list against the files on disk, and the shared assets.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function loadGames() {
  const html = read('index.html');
  const m = html.match(/const GAMES = (\[[\s\S]*?\]);/);
  assert.ok(m, 'GAMES list not found in index.html');
  return vm.runInNewContext(m[1]);
}

const GAMES = loadGames();

test('every game card links to a folder with an index page', () => {
  for (const g of GAMES) {
    const page = path.join(ROOT, g.url, 'index.html');
    assert.ok(fs.existsSync(page), `${g.id}: missing ${g.url}index.html`);
  }
});

test('every game card image exists in both sizes', () => {
  for (const g of GAMES) {
    for (const size of [480, 960]) {
      const f = `images/${g.img}-${size}.webp`;
      assert.ok(fs.existsSync(path.join(ROOT, f)), `${g.id}: missing ${f}`);
    }
  }
});

test('shared assets used by the pages exist', () => {
  for (const f of ['shared/logo.webp', 'shared/vendor/mqtt.min.js', 'shared/fonts/azetica/azetica.css', 'shared/fonts/azetica/Azetica-Regular.woff2']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  }
});

// Every page, including games added later, uses the one site font. If this fails, see CLAUDE.md.
test('every page loads the site font and declares no other', () => {
  const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') || ['node_modules', 'vendor', 'tools', 'design', 'tests'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = walk('.');
  for (const f of files.filter((n) => n.endsWith('.html') && !n.startsWith('shared'))) {
    assert.match(fs.readFileSync(path.join(ROOT, f), 'utf8'), /\/shared\/fonts\/azetica\/azetica\.css/, `${f} does not load the site font`);
  }
  for (const f of files.filter((n) => /\.(html|css|js)$/.test(n) && !n.startsWith(path.join('shared', 'fonts')))) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, f), 'utf8'), /@font-face|fonts\.googleapis|newzine/i, `${f} brings in another font`);
  }
});

test('every page has the analytics line once', () => {
  const pages = GAMES.map((g) => path.join(g.url, 'index.html')).concat(['index.html', 'ipl-auction/404.html']);
  for (const p of pages) assert.strictEqual(read(p).split('https://kliqbaits.falsewinger.com/k.js').length, 2, `${p}: see Analytics in CLAUDE.md`);
});

test('every game reports starts, finishes and shares', () => {
  const { mapped } = require('../shared/stats.js');
  for (const [name, kind] of [['football_poker_start', 'game_start'], ['room_auction_start', 'game_start'], ['daily_start', 'game_start'], ['season_end', 'game_end'], ['auction_complete', 'game_end'], ['football_chess_puzzle', 'game_end'], ['daily_share', 'game_share'], ['share', 'game_share'], ['leaderboard_open', undefined], ['football_chess_puzzle_start', 'game_start'], ['football_battleships_daily_start', 'game_start']]) assert.strictEqual(mapped(name), kind, name);
  for (const g of GAMES) {
    const head = read(path.join(g.url, 'index.html')).split('</head>')[0];
    assert.ok(head.trim().endsWith('<script src="/shared/stats.js"></script>'), `${g.id}: see Analytics in CLAUDE.md`);
  }
});

// Room links have no file of their own, so the site's 404 page has to hand them to the game.
test('IPL Auction copies are up to date and room links reach them', () => {
  const body = (p) => read(p).split('<main')[1];
  for (const p of ['404.html', 'auction/index.html', 'squads/index.html', 'players/index.html', 'results/index.html', 'how-to-play/index.html', 'final-round/index.html']) {
    assert.strictEqual(body('ipl-auction/' + p), body('ipl-auction/index.html'), `${p}: run ipl-auction/scripts/build_pages.py`);
  }
  assert.match(read('404.html'), /fetch\('\/ipl-auction\/404\.html'\)/);
});

test('missing addresses go to the home page, except IPL Auction room links', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(read('404.html'))[1];
  const visit = (pathname) => {
    let to = 'game';
    const location = { pathname, replace: (url) => { to = url; } };
    new Function('location', 'document', 'fetch', script)(location, { documentElement: {} }, () => new Promise(() => {}));
    return to;
  };
  for (const p of ['/nope', '/quickfire/nope', '/ipl-auction/nope', '/ipl-auction/room-toolong']) assert.strictEqual(visit(p), '/', p);
  for (const p of ['/ipl-auction/room-x4zbf', '/ipl-auction/room-X4ZBF/']) assert.strictEqual(visit(p), 'game', p);
});

test('football game headers point to the hub with their own ref', () => {
  const refs = {
    'save-manchester-united/index.html': 'savemufc',
    'pl-with-chelsea/index.html': 'xabi',
    'ucl-win-arsenal/index.html': 'arsenal',
  };
  for (const [page, ref] of Object.entries(refs)) {
    const html = read(page);
    assert.ok(html.includes('<!-- tsz-header:start -->'), `${page}: header markers missing`);
    assert.ok(html.includes(`https://games.thesportzine.com/?ref=${ref}"`), `${page}: wrong ref`);
  }
});

test('no page still points at a per-game font or logo copy', () => {
  const pages = GAMES.map((g) => path.join(g.url, 'index.html')).concat(['index.html']);
  for (const p of pages) {
    const html = read(p);
    assert.ok(!/\/(save-manchester-united|pl-with-chelsea|ucl-win-arsenal)\/fonts\//.test(html), `${p}: old font path`);
    assert.ok(!/logo\.png/.test(html), `${p}: old logo path`);
  }
});
