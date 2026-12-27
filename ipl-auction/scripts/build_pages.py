#!/usr/bin/env python3
"""
Make the page copies GitHub Pages needs for clean addresses.

index.html is the one page you edit. This writes a copy of it for each fixed
address (/ipl-auction/auction/, ...) and 404.html, which the site's own /404.html
shows for any other /ipl-auction/ address, such as a private room link
(/ipl-auction/room-x4zbf). Each copy gets
<base href="/ipl-auction/"> so its files load from the game's folder, plus its own title and
canonical address. Run it after changing index.html:

    python3 ipl-auction/scripts/build_pages.py
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://games.thesportzine.com/ipl-auction/'
PAGES = {
    'auction': 'Auction room',
    'squads': 'Squads',
    'players': 'All 282 players',
    'results': 'Results',
    'how-to-play': 'How to play',
    'final-round': 'Final round',
}

src = (ROOT / 'index.html').read_text()

def page(title, path, robots=None):
    html = src.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="/ipl-auction/">', 1)
    if title:
        html = re.sub(r'<title>[^<]*</title>', f'<title>{title} · Play IPL Auction 2027 FREE [Mock Draft]</title>', html, count=1)
    html = html.replace(f'<link rel="canonical" href="{SITE}">', f'<link rel="canonical" href="{SITE}{path}">', 1)
    html = html.replace(f'<meta property="og:url" content="{SITE}">', f'<meta property="og:url" content="{SITE}{path}">', 1)
    if robots:
        html = html.replace('<base href="/ipl-auction/">', f'<base href="/ipl-auction/">\n  <meta name="robots" content="{robots}">', 1)
    return html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Generated from index.html by scripts/build_pages.py. Do not edit. -->', 1)

for slug, title in PAGES.items():
    out = ROOT / slug / 'index.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(page(title, slug))
# Room links and anything unknown: same app, not indexed.
(ROOT / '404.html').write_text(page(None, '', robots='noindex'))
print('wrote', ', '.join(f'{s}/index.html' for s in PAGES), 'and 404.html')
