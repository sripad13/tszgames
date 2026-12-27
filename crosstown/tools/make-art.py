"""Draws the share image and hub pictures from the game itself.

    python3 crosstown/tools/make-art.py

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

# the red hatchback in mid-air over the stuck lift bridge, with a rival and a patrol coming after it
POSE = '''async (o) => { const C = __crosstown; Object.assign(C.me, { mode: 'events', pick: 4, next: 11, car: 0, paint: 0 }); await C.start(); const g = C.g, S = C.stage; g.step = () => []; const put = (c, x, y, z, a, v, p = 0, r = 0) => Object.assign(c, { x, y, z, a, vx: Math.sin(a) * v, vz: Math.cos(a) * v, speed: v, fwd: v, pitch: p, roll: r, ground: false, air: 1, gas: 1, slip: 0 });
  put(g.me, 57.6, 6.7, 63.5, 0.05, 30, 0.13, -0.05); put(g.all[1], 63.2, 5.2, 53.6, -0.02, 30, 0.2); g.all[1].look = 0; const cop = g.all.find((c) => c.cop); put(cop, 58, 2.8, 41, 0, 28, 0.2); cop.chase = true; g.all.forEach((c, i) => { if (i > 1 && !c.cop) c.x = 999; }); g.cars.forEach((c) => (c.on = false));
  S.still = 1; S.hook = (cam, cs) => { cam.position.set(...o.p); cam.up.set(0, 1, 0); cam.lookAt(...o.t); cs.fov = o.fov; }; document.querySelectorAll('#hud,#pad,#over,#menu').forEach((e) => (e.style.display = 'none'));
  const h = document.createElement('div'); h.innerHTML = '<b>Crosstown</b><i>' + o.line + '</i>'; h.className = 'plate'; h.style.cssText = o.css; document.body.append(h); }'''
CSS = '''.plate{position:fixed;z-index:20;font:600 100px/1 Azetica;display:grid;justify-items:start}.plate b{background:#0d3b36;color:#f6efdc;font-size:1.25em;line-height:.9;padding:.12em .2em .2em;border-radius:.12em;box-shadow:0 0 0 .035em #f6efdc inset}.plate i{font-style:normal;background:#ffb01e;color:#16211f;font-size:.5em;padding:.16em .4em .24em;margin:.25em 0 0 .3em;border-radius:.16em}'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def shot(w, h, o):
        page = b.new_page(viewport={'width': w, 'height': h}); page.route('**/*', route); page.goto(f'http://127.0.0.1:{server.server_port}/crosstown/?test&quality=2')
        page.wait_for_function('window.__crosstown', timeout=280000); page.add_style_tag(content=CSS); page.evaluate(POSE, o); page.wait_for_timeout(4000); page.screenshot(path='/tmp/crosstown.png', timeout=180000); page.close(); return Image.open('/tmp/crosstown.png').convert('RGB')
    sq = shot(960, 960, dict(p=[64.8, 5.5, 71.4], t=[57.9, 6.0, 60.5], fov=50, line='Any route you like', css='left:40px;bottom:40px;font-size:104px')); sq.save(ROOT / 'images/source/crosstown.png')
    for n in (480, 960): sq.resize((n, n), Image.LANCZOS).save(ROOT / f'images/crosstown-{n}.webp', quality=86)
    shot(1200, 630, dict(p=[65.4, 5.3, 71.4], t=[55.4, 6.2, 59.5], fov=36, line='Any route you like', css='left:40px;bottom:36px;font-size:74px')).save(ROOT / 'crosstown/og-image.jpg', quality=88)
    b.close()
