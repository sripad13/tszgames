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
  for (const f of ['shared/logo.webp', 'shared/vendor/mqtt.min.js', 'shared/fonts/newzine/newzine.css', 'shared/fonts/newzine/Newzine-Regular.woff2']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  }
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
