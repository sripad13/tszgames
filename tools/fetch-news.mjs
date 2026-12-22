// Builds news.json for the football games from the Sportzine RSS feed: the three newest posts,
// each with its author, date, short summary and og:image. Files are only written when the news
// has changed, so a quiet day makes no commits. Run by .github/workflows/refresh-news.yml:
//
//     node tools/fetch-news.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const ROOT = new URL('../', import.meta.url);
const GAMES = ['save-manchester-united', 'pl-with-chelsea', 'ucl-win-arsenal'];

const FEED = process.env.NEWS_FEED || 'https://thesportzine.com/feed';
const UA = {'user-agent': 'SportzineNewsBot/1.0 (+https://games.thesportzine.com)'};

const decode = s => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#8217;|&#8216;/g, "'").replace(/&#8220;|&#8221;/g, '"')
  .replace(/&#8211;|&#8212;/g, '–').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .trim();
const tag = (x, t) => {
  const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`));
  return m ? decode(m[1]) : '';
};
const ogImage = html => {
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i)
        || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
  return m ? decode(m[1]) : '';
};

const get = async url => {
  const res = await fetch(url, {headers: UA, signal: AbortSignal.timeout(30000)});
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
};
const read = game => { try { return JSON.parse(readFileSync(new URL(`${game}/news.json`, ROOT), 'utf8')).items; } catch { return []; } };

const xml = await get(FEED);
const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1]).map(x => ({
  title: tag(x, 'title'),
  link: tag(x, 'link'),
  date: tag(x, 'pubDate'),
  author: tag(x, 'dc:creator'),
  summary: tag(x, 'description').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').slice(0, 200),
})).filter(i => i.title && /^https:\/\//.test(i.link) && !isNaN(Date.parse(i.date)))
  .map(i => ({...i, date: new Date(i.date).toISOString()}))
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 3);

if (items.length < 3) {
  console.error(`Only ${items.length} items parsed; keeping the existing news.json`);
  process.exit(1);
}

for (const i of items) {
  try {
    i.image = ogImage(await get(i.link));
  } catch {
    // a page that fails to load keeps the picture it already had
    i.image = read(GAMES[0]).find(o => o.link === i.link)?.image || '';
  }
}

const body = JSON.stringify({updated: new Date().toISOString(), items}, null, 2) + '\n';
for (const game of GAMES) {
  if (JSON.stringify(read(game)) === JSON.stringify(items)) { console.log(`${game}: already up to date`); continue; }
  writeFileSync(fileURLToPath(new URL(`${game}/news.json`, ROOT)), body);
  console.log(`${game}: updated`);
}
console.log(items.map(i => `${i.date.slice(0, 10)}  ${i.title}`).join('\n'));
