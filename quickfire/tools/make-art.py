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

# an opponent covered in paint, more in the air, the player's marker in the corner
POSE = '''async (o) => { const Q = __quickfire; Object.assign(Q.me, { map: 0, plays: 9 }); await Q.start(); const g = Q.g, S = Q.stage, m = g.me, M = g.M; document.getElementById('shop').hidden = true; g.step = () => []; g.phase = 'live'; const [x, z] = M.sites.B.c; m.guns.lancer = { ammo: 20, spare: 20 }; m.gun = 'lancer'; g.P.forEach((p, i) => { p.alive = i === 0 || i === 4 || i === 5; p.vx = p.vz = p.speed = 0; });
  const put = (p, a, b) => { p.x = a; p.z = b; }; put(m, x - 0.6 + o.m[0], z + 2.5 + o.m[1]); const f = g.P[4], e = g.P[5]; put(f, m.x + o.f[0], m.z + o.f[1]); put(e, m.x + o.e[0], m.z + o.e[1]); for (const p of [f, e]) p.yaw = Math.atan2(-(m.x - p.x), -(m.z - p.z)); e.speed = 4; e.ph = 1.2; e.vx = 3; const yaw = o.yaw, look = { yaw, pitch: o.pitch }; const draw = S.draw; S.draw = (a, dt) => draw(a, dt, 0, look);
  for (let i = 0; i < 6; i++) S.on({ type: 'hit', id: 4, by: 0, part: ['body', 'head', 'body', 'leg', 'body', 'body'][i], x: f.x, y: 1.2, z: f.z, team: 0, d: 20 }, g); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const a = yaw + (r() - 0.5) * 1.7, b = (r() - 0.42) * 0.6, h = M.hit(m.x, 1.6, m.z, -Math.sin(a) * 40, Math.sin(b) * 40, -Math.cos(a) * 40); if (h) S.on({ type: 'mark', x: m.x - Math.sin(a) * 40 * h.t, y: 1.6 + Math.sin(b) * 40 * h.t, z: m.z - Math.cos(a) * 40 * h.t, n: h.n, team: i % 3 ? 0 : 1, big: 1.5 }, g); }
  const a = Math.atan2(-(f.x - m.x), -(f.z - m.z)); g.balls.push(...[1.5, 2.2, 2.9].map((d) => ({ x: m.x - Math.sin(a) * d, y: 1.5, z: m.z - Math.cos(a) * d, vx: -Math.sin(a) * 100, vy: 0, vz: -Math.cos(a) * 100, by: 0, team: 0, t: 0.2 }))); document.querySelectorAll('#hud,#over,#menu,#fx,#cur').forEach((n) => (n.style.display = 'none'));
  const h = document.createElement('div'); h.innerHTML = '<b>Quickfire</b><i>' + o.line + '</i>'; h.className = 'plate'; h.style.cssText = o.css; document.body.append(h); }'''
CSS = '''.plate{position:fixed;z-index:20;font:600 100px/1 Azetica;display:grid;justify-items:start}.plate b{background:#3a1746;color:#f8efdf;font-size:1.25em;line-height:.9;padding:.12em .2em .2em;border-radius:.12em;box-shadow:0 0 0 .035em #f8efdf inset}.plate i{font-style:normal;background:#ffd23f;color:#1b0f20;font-size:.5em;padding:.16em .4em .24em;margin:.25em 0 0 .3em;border-radius:.16em}'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME'), args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    def shot(w, h, o):
        page = b.new_page(viewport={'width': w, 'height': h}); page.route('**/*', route); page.goto(f'http://127.0.0.1:{server.server_port}/quickfire/?test&quality=2')
        page.wait_for_function('window.__quickfire', timeout=280000); page.add_style_tag(content=CSS); page.evaluate(POSE, o); page.wait_for_timeout(4000); page.screenshot(path='/tmp/quickfire.png', timeout=180000); page.close(); return Image.open('/tmp/quickfire.png').convert('RGB')
    sq = shot(960, 960, dict(m=[-1.5, 1.5], f=[-0.5, -3.4], e=[2.0, -5.2], yaw=-0.12, pitch=-0.06, line='Paintball, four a side', css='left:40px;bottom:40px;font-size:92px')); sq.save(ROOT / 'images/source/quickfire.png')
    for n in (480, 960): sq.resize((n, n), Image.LANCZOS).save(ROOT / f'images/quickfire-{n}.webp', quality=86)
    shot(1200, 630, dict(m=[-1.5, 1.5], f=[-0.2, -3.3], e=[2.4, -5.4], yaw=0.0, pitch=-0.05, line='Paintball, four a side', css='left:40px;bottom:36px;font-size:74px')).save(ROOT / 'quickfire/og-image.jpg', quality=88)
    b.close()
