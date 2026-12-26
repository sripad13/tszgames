"""Draws the share image and hub pictures from the game itself.

    python3 motocross/tools/make-art.py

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

# number 27 in the air towards the camera, with the pack behind
POSE = '''async (o) => { const G = __roost; Object.assign(G.me, { mode: 'race', track: 'gulch', livery: 0, num: '27' }); await G.start(); const R = G.race, B = R.bikes, t = R.track, f = t.feats.find((q) => q.kind === 'big');
  R.step = () => {}; R.t = 9; R.over = false; const put = (b, s, d, up, x = {}) => { const p = t.place(s, d); Object.assign(b, { x: p.x, z: p.z, y: p.y + up, a: p.a, s, d, vx: 0, vy: 0, vz: 0, contact: up === 0, gas: 1, speed: 20, whip: 0, pitch: 0, lean: 0 }, x); };
  put(B[0], f.s + 25, 0, 2.7, { whip: -0.5, pitch: 0.2, steer: -0.6 }); put(B[1], f.s + 14.5, -2.9, 1.7, { pitch: 0.42, whip: 0.2 }); put(B[2], f.s + 11, 3.2, 0.5, { pitch: 0.5 }); put(B[3], f.s + 6, -4.6, 0); put(B[4], f.s + 5, 1.5, 0); put(B[5], f.s + 2, 4, 0);
  const a = B[0].a, c = t.place(f.s + o.ds, o.d); G.stage.hook = (cam) => { cam.position.set(c.x, B[0].y + o.up, c.z); cam.up.set(0, 1, 0); cam.lookAt(B[0].x + o.lx * -Math.cos(a), B[0].y + o.ly, B[0].z + o.lx * Math.sin(a)); cam.fov = o.fov + 0.001; cam.updateProjectionMatrix(); };
  // Drawn from the menu's side of the view, so the player's own bike is shown
  const draw = G.stage.draw; G.stage.draw = (r, dt, v, g) => draw(r, dt, 'menu', g); document.querySelectorAll('#hud,#pad,#mud,#over,#call').forEach((e) => (e.style.display = 'none'));
  const h = document.createElement('div'); h.innerHTML = '<b>Roost</b><i>Motocross</i>'; h.className = 'plate'; h.style.cssText = o.css; document.body.append(h); }'''
CSS = '''.plate{position:fixed;z-index:20;font:600 100px/1 Newzine;transform:rotate(-4deg);display:grid;justify-items:start}.plate b{background:#1f45ff;color:#f6efe2;font-size:1.9em;line-height:.86;padding:.08em .16em .16em}.plate i{font-style:normal;background:#15171b;color:#ffb000;font-size:.86em;padding:.1em .2em .16em;margin-left:.9em}'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def shot(w, h, o):
        page = b.new_page(viewport={'width': w, 'height': h}); page.route('**/*', route); page.goto(f'http://127.0.0.1:{server.server_port}/motocross/?test&quality=2')
        page.wait_for_function('window.__roost', timeout=180000); page.add_style_tag(content=CSS); page.evaluate(POSE, o); page.wait_for_timeout(4000); page.screenshot(path='/tmp/roost.png', timeout=180000); page.close(); return Image.open('/tmp/roost.png').convert('RGB')
    sq = shot(960, 960, dict(ds=32.5, d=2.6, up=-0.9, lx=0.1, ly=-0.35, fov=42, css='left:70px;bottom:44px;font-size:112px')); sq.save(ROOT / 'images/source/motocross.png')
    for n in (480, 960): sq.resize((n, n), Image.LANCZOS).save(ROOT / f'images/motocross-{n}.webp', quality=86)
    shot(1200, 630, dict(ds=32.5, d=2.6, up=-0.9, lx=1.6, ly=0.75, fov=32, css='left:56px;bottom:70px;font-size:96px')).save(ROOT / 'motocross/og-image.jpg', quality=88)
    b.close()
