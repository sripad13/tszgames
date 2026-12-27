"""Draws the share image and hub pictures from the game itself.

    python3 quickfire/tools/make-art.py

Needs: pip install playwright pillow, Chrome or Chromium (set CHROME to its path if it is not found),
and three.js from jsDelivr, or a local copy of the package (set THREE to its folder).
"""
import functools, http.server, os, pathlib, threading
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
THREE = os.environ.get('THREE')
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()

def route(r):
    u = r.request.url
    if '127.0.0.1' in u: return r.continue_()
    if 'three@' in u: return r.fulfill(path=THREE + u.split('three@0.186.0')[1], content_type='text/javascript') if THREE else r.continue_()
    r.abort()

# two of the crew up from cover with their rings closing, the player's pistol in the corner
POSE = '''async (o) => { const Q = __quickfire; await Q.start(0); const g = Q.g, S = Q.stage; g.stop = 0; g.u = 1; const step = g.step; for (let i = 0; i < 60 * 1.2; i++) step(); g.people = g.people.slice(0, 3); const put = (p, x, z, k) => { Object.assign(p, { kind: 'thug', x, z, state: 'aim', up: 1, T: 2, aim: 2 * k, t: 1, o: {}, y: 0 }); p.a = Math.atan2(g.view().cam[0] - x, g.view().cam[2] - z); }; put(g.people[0], -2.35, -4.9, 0.32); put(g.people[2], 3.1, -7.6, 0.8); g.people.splice(1, 1); g.people[0].look = 9; g.people[1].look = 21; g.step = () => []; S.kick = () => {};
  S.hook = (cam) => { cam.position.set(...o.p); cam.up.set(0, 1, 0); cam.lookAt(...o.t); cam.fov = o.fov; cam.updateProjectionMatrix(); }; document.querySelectorAll('#hud,#over,#menu').forEach((e) => (e.style.display = 'none')); document.getElementById('cv').dispatchEvent(new PointerEvent('pointermove', { clientX: innerWidth * o.m[0], clientY: innerHeight * o.m[1], pointerType: 'mouse' }));
  const h = document.createElement('div'); h.innerHTML = '<b>Quickfire</b><i>' + o.line + '</i>'; h.className = 'plate'; h.style.cssText = o.css; document.body.append(h); }'''
CSS = '''.plate{position:fixed;z-index:20;font:600 100px/1 Azetica;display:grid;justify-items:start}.plate b{background:#6e1410;color:#f8efdf;font-size:1.25em;line-height:.9;padding:.12em .2em .2em;border-radius:.12em;box-shadow:0 0 0 .035em #f8efdf inset}.plate i{font-style:normal;background:#ffd23f;color:#1d0f0c;font-size:.5em;padding:.16em .4em .24em;margin:.25em 0 0 .3em;border-radius:.16em}'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def shot(w, h, o):
        page = b.new_page(viewport={'width': w, 'height': h}); page.route('**/*', route); page.goto(f'http://127.0.0.1:{server.server_port}/quickfire/?test&quality=2')
        page.wait_for_function('window.__quickfire', timeout=280000); page.add_style_tag(content=CSS); page.evaluate(POSE, o); page.wait_for_timeout(4000); page.screenshot(path='/tmp/quickfire.png', timeout=180000); page.close(); return Image.open('/tmp/quickfire.png').convert('RGB')
    sq = shot(960, 960, dict(p=[-0.6, 1.62, 0.6], t=[-0.25, 1.42, -5], fov=54, m=[0.4, 0.5], line='Beat the ring', css='left:40px;bottom:40px;font-size:96px')); sq.save(ROOT / 'images/source/quickfire.png')
    for n in (480, 960): sq.resize((n, n), Image.LANCZOS).save(ROOT / f'images/quickfire-{n}.webp', quality=86)
    shot(1200, 630, dict(p=[0, 1.62, 0.8], t=[-0.1, 1.55, -5], fov=30, m=[0.25, 0.5], line='Beat the ring', css='left:40px;top:34px;font-size:78px')).save(ROOT / 'quickfire/og-image.jpg', quality=88)
    b.close()
