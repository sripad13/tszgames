"""Bakes the photo textures and skies from Poly Haven captures (CC0) in the aframe-enviropacks npm package.

    npm pack aframe-enviropacks && tar xzf aframe-enviropacks-*.tgz
    PACK=package/asset python3 motocross/tools/make-textures.py      # needs numpy and opencv-python
"""
import os, cv2, numpy as np
A = os.environ['PACK']; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/'); rng = np.random.default_rng(3)
rd = lambda p: cv2.imread(f'{A}/{p}').astype('f4') / 255
def save(n, im, q=82): cv2.imwrite(O + n, np.clip(im * 255, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, q]); print(n, im.shape, os.path.getsize(O + n) // 1024, 'KB')
small = lambda im, s: cv2.resize(im, (s, s), interpolation=cv2.INTER_AREA)
wrap = lambda im, s: cv2.GaussianBlur(np.tile(im, (3, 3, 1) if im.ndim == 3 else (3, 3)), (0, 0), s)[im.shape[0]:2 * im.shape[0], im.shape[1]:2 * im.shape[1]]
def flat(im, s=70, k=.75): m = wrap(im, s); return im - (m - im.mean((0, 1))) * k   # even out big light and dark patches so tiling hides
def sharp(im, a=.5): return im + (im - wrap(im, 1.4)) * a
for name, d in dict(sand='sandstone_cracks', rock='rock_05', soil='forrest_ground_03', grass='aerial_grass_rock', bark='bark_brown_02').items():
    s = 512 if name == 'bark' else 1024; im = sharp(flat(small(rd(f'{d}_2k_jpg/{d}_diff_2k.jpg'), s))); no = small(rd(f'{d}_2k_jpg/{d}_nor_2k.jpg'), s)
    save(name + '.webp', im, 80); save(name + '-n.webp', no, 84)
# asphalt, 13 m of a 26 m wide strip: photographed stone as the aggregate, then wear, seams, cracks, patches and paint
S = 1024; g = cv2.cvtColor(rd('rock_05_2k_jpg/rock_05_diff_2k.jpg'), cv2.COLOR_BGR2GRAY); fine = np.tile(small(g, 512), (2, 2)); fine = np.clip(fine - wrap(fine, 9), -.07, .16); mid = np.clip(small(g, S) - wrap(small(g, S), 60), -.12, .12)
def tn(c, seed): r = np.random.default_rng(seed).random((c, c)).astype('f4'); return cv2.resize(np.tile(r, (3, 3)), (3 * S, 3 * S), interpolation=cv2.INTER_CUBIC)[S:2 * S, S:2 * S]
x = (np.arange(S) + .5) / S * 26 - 13; D = np.tile(x, (S, 1)); ad = abs(D); big = tn(6, 1) * .6 + tn(17, 2) * .4
h = .25 + fine * .62 + mid * .16 + (big - .5) * .07; h -= .035 * sum(np.exp(-((ad - c) / .33) ** 2) for c in (.85, 2.25, 3.85, 5.25)); h -= .06 * np.exp(-((ad - 1.55) / .3) ** 2) * tn(9, 3) + .06 * np.exp(-((ad - 4.5) / .3) ** 2) * tn(9, 4)
height = fine * .8 + mid * .3
crack = np.zeros((S, S), 'f4')
for i in range(15):
    px, py = rng.uniform(-6, 6), rng.uniform(0, S); a = rng.uniform(0, 6.28)
    for _ in range(rng.integers(12, 46)):
        a += rng.normal(0, .45); q = (px + np.cos(a) * .22, py + np.sin(a) * 9); [cv2.line(crack, (int((px + 13) / 26 * S), int(py + k)), (int((q[0] + 13) / 26 * S), int(q[1] + k)), 1., 1, cv2.LINE_AA) for k in (-S, 0, S)]; px, py = q
for c in (-.02, 3.06, -3.06): crack[:, int((c + 13) / 26 * S)] = np.maximum(crack[:, int((c + 13) / 26 * S)], .5)
tar = cv2.dilate(crack, np.ones((3, 3))); h = h * (1 - .55 * crack) - .035 * cv2.GaussianBlur(tar, (0, 0), 1.6); height -= crack * .6
for (x0, x1, y0, y1, v) in ((-5.6, -3.4, 130, 420, .8), (1.2, 2.9, 640, 800, .84), (3.4, 5.9, 60, 180, 1.12)): X0, X1 = int((x0 + 13) / 26 * S), int((x1 + 13) / 26 * S); h[y0:y1, X0:X1] *= v; cv2.rectangle(h, (X0, y0), (X1, y1), .15, 2, cv2.LINE_AA)
road = np.stack([h * 1.02, h, h * .985], -1); wear = np.clip((fine + .12) * 5 + tn(40, 7) * 1.1 - .15, 0, 1) * (1 - crack * .8)
def line(c, w, col, a=0, b=S):
    m = np.clip((w / 2 - abs(D - c)) / .02 + .5, 0, 1); yy = np.arange(S)[:, None]; m = m * np.clip((yy - a) / 3, 0, 1) * np.clip((b - yy) / 3, 0, 1) if (a, b) != (0, S) else m; m = (m * (.55 + .45 * wear) * np.clip(wear * 2.2, 0, 1))[..., None]; road[:] = road * (1 - m) + np.array(col[::-1]) * m
for c in (-.16, .16): line(c, .12, (.86, .60, .10))
for c in (-6.1, 6.1): line(c, .15, (.86, .86, .83))
for c in (-3.05, 3.05): line(c, .13, (.86, .86, .83), 40, 300); line(c, .13, (.86, .86, .83), 552, 812)
save('road.webp', road, 88); gx = np.roll(height, -1, 1) - np.roll(height, 1, 1); gy = np.roll(height, -1, 0) - np.roll(height, 1, 0); nn = np.stack([-gx * 2.2, gy * 2.2, np.ones_like(gx)], -1); nn /= np.linalg.norm(nn, axis=2, keepdims=True); save('road-n.webp', (nn * .5 + .5)[..., ::-1], 80)
# skies: only what is above the horizon clutter, stretched back down to the horizon
# (name, capture, degrees cut above the horizon, exposure, boxes to paint out as fractions x0 x1 y0 y1)
for name, f, low, ex, holes in (('dusk', 'the_sky_is_on_fire_2k', 14, .82, [(.2, .26, .68, 1), (0, .33, .955, 1), (.85, 1, .97, 1)]), ('soft', 'winter_lake_01_2k', 7, .95, []), ('night', 'moonless_golf_1k', 15, 1.1, [])):
    im = cv2.imread(f'{A}/hdris/{f}.hdr', -1); H, W = im.shape[:2]; im = im[:int(H * (90 - low) / 180)]; im = cv2.resize(im, (2048, 640), interpolation=cv2.INTER_AREA if W >= 2048 else cv2.INTER_CUBIC) * ex
    im = np.maximum(im - (.012 if name == 'night' else 0), 0); im = im / (1 + im * .3); im = np.clip(im, 0, 1) ** (1 / 2.2); b = (im * 255).astype('u1'); m = np.zeros(b.shape[:2], 'u1')
    for x0, x1, y0, y1 in holes: m[int(y0 * 640):int(y1 * 640), int(x0 * 2048):int(x1 * 2048)] = 255
    if holes: q = cv2.resize(b, (512, 160)); fill = cv2.resize(cv2.inpaint(q, cv2.dilate(cv2.resize(m, (512, 160), interpolation=cv2.INTER_NEAREST), np.ones((3, 3))), 6, cv2.INPAINT_TELEA), (2048, 640), interpolation=cv2.INTER_CUBIC); k = cv2.GaussianBlur(cv2.dilate(m, np.ones((5, 5))).astype('f4') / 255, (0, 0), 6)[..., None]; b = b * (1 - k) + fill * k
    f_ = b.astype('f4') / 255; e = 40; f_[:, :e] = f_[:, :e] * np.linspace(.5, 1, e)[None, :, None] + f_[:, ::-1][:, :e] * np.linspace(.5, 0, e)[None, :, None]; save(f'sky-{name}.webp', f_, 90)
