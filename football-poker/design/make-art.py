"""Draws the share image and the hub pictures from the game's own menu, so they always match it.

    python3 football-poker/design/make-art.py

Needs: pip install playwright pillow, and Chrome or Chromium (set CHROME to its path if it is not found).
"""
import http.server, os, pathlib, threading, functools
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
BASE = '.site,.start{display:none!important}#menu{display:flex!important;padding:0!important;overflow:hidden}.poster{padding:0!important}'
SQUARE = BASE + 'h1{font-size:150px!important}.fan{--cw:176px!important;margin-bottom:-20px!important}.poster p{display:none}'
WIDE = BASE + ('.poster{display:grid!important;grid-template-columns:480px auto;align-content:center;justify-content:center;gap:0 56px}'
               '.fan{--cw:190px!important;margin:0!important;grid-row:1/3}h1{font-size:112px!important;align-self:end}.poster p{font-size:30px;margin:26px auto 0;max-width:15em}')

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
handler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/football-poker/'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox'])
    for name, w, h, css in [('square', 960, 960, SQUARE), ('wide', 1200, 630, WIDE)]:
        page = b.new_page(viewport={'width': w, 'height': h})
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.goto(url); page.add_style_tag(content=css); page.wait_for_timeout(500)
        page.screenshot(path=f'/tmp/fp-{name}.png')
    b.close()
sq = Image.open('/tmp/fp-square.png').convert('RGB')
sq.save(ROOT / 'images/source/football-poker.png')
for n in (480, 960):
    sq.resize((n, n), Image.LANCZOS).save(ROOT / f'images/football-poker-{n}.webp', quality=86)
Image.open('/tmp/fp-wide.png').convert('RGB').save(ROOT / 'football-poker/og-image.jpg', quality=88)
