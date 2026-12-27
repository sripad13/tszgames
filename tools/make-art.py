"""Draws the share image and hub pictures of the shared-look games from each game's own menu.

    python3 tools/make-art.py                 every game
    python3 tools/make-art.py football-chess  just one

Needs: pip install playwright pillow, and Chrome or Chromium (set CHROME to its path if it is not found).
"""
import functools, http.server, os, pathlib, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
# game: title size and art scale in the square, then in the wide picture
GAMES = {'football-chess': (165, 1.9, 118, 1.9), 'football-blackjack': (138, 1.75, 104, 1.75), 'football-battleships': (124, 1.7, 94, 1.7),
         'long-shot': (190, 1.7, 140, 1.7), 'full-lap': (190, 1.7, 140, 1.6), 'sky-high': (190, 1.7, 140, 1.7)}
BASE = '.site,.start{display:none!important}#menu{display:flex!important;padding:0!important;overflow:hidden}.poster{padding:0!important}#art{zoom:%s;margin-bottom:0!important}h1{font-size:%spx!important;margin-top:-14px}'

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox'])
    def shot(game, w, h, css, out):
        # laid out as on a phone, then drawn larger, so the art keeps its phone proportions
        page = b.new_page(viewport={'width': w, 'height': h})
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.goto(f'http://127.0.0.1:{server.server_port}/{game}/'); page.add_style_tag(content=css); page.wait_for_timeout(500)
        page.screenshot(path=out); page.close()
        return Image.open(out).convert('RGB')
    for game in sys.argv[1:] or GAMES:
        h1, art, h1w, artw = GAMES[game]
        sq = shot(game, 960, 960, BASE % (art, h1) + '.poster p{display:none}', f'/tmp/{game}-sq.png')
        sq.save(ROOT / f'images/source/{game}.png')
        for n in (480, 960):
            sq.resize((n, n), Image.LANCZOS).save(ROOT / f'images/{game}-{n}.webp', quality=86)
        wide = shot(game, 1200, 630, BASE % (artw, h1w) + '.poster{display:grid!important;grid-template-columns:auto auto;align-content:center;justify-content:center;gap:0 50px}#art{grid-row:1/3;align-self:center}h1{align-self:end;margin:0}.poster p{font-size:30px;margin:26px auto 0;max-width:15em}', f'/tmp/{game}-wide.png')
        wide.save(ROOT / game / 'og-image.jpg', quality=88)
    b.close()
