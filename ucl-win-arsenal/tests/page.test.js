// Page test: every inline script in index.html must compile, so a typo can never ship a dead game.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('every inline script in index.html compiles', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim());
  assert.ok(scripts.length >= 2);
  scripts.forEach((src, i) => assert.doesNotThrow(() => new vm.Script(src), 'inline script #' + (i + 1)));
});
