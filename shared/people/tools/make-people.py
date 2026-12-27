"""Dresses the MakeHuman body (CC0) in a jacket, trousers and shoes and writes people-raw.bin.

    MPFB_DATA=<mpfb2 checkout>/src/mpfb/data/ python3 shared/people/tools/make-people.py
    node shared/people/tools/slim.mjs        # thins it out to shared/people/people.bin  (needs: npm i meshoptimizer)

Shares its body code with penalty-shootout/tools/model.py. Needs numpy and scipy.
"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../../penalty-shootout/tools'))
from model import *
y = t.P[:, 1]; leg = legw(t.W); arm = aw > .3; ank = ankY + .02; belt = waist - .03; hem = hipY + .02
bend = lambda j, r: np.exp(-(((t.P - jp[j]) ** 2).sum(1)) / r ** 2)
folds = sum(bend(j + s, .13) for j in ('fore_', 'calf_') for s in 'lr')
# jacket: hangs from the chest, cuffs at the wrist, a stand-up collar
drop = np.clip((chest - y) / (chest - hem), 0, 1) * ~arm; sl = np.clip(at / 1.9, 0, 1) * arm
wr = noise(t.P * [1, .4, 1], 48, 21) * .006 * drop + noise(t.P * [1, 2.2, 1], 52, 22) * (.0025 + .006 * np.clip(folds, 0, 1)) * sl
jk = garment(.017 + .022 * drop + .012 * np.sin(np.clip(sl, 0, 1) * 3.1), np.where(arm, .35, .3 + .6 * drop), N * wr[:, None])
dn = jk.P - jp['neck']; top = (ny + .035 - .16 * np.maximum(dn[:, 2], 0) - jk.P[:, 1]) * 30
jacket = clip(jk, np.minimum.reduce([np.where(arm, 1.93 - at, 1), np.where(arm, 1, (jk.P[:, 1] - hem) * 30), np.where(arm, 1, top)]))
# trousers: straight legs, a break over the shoe
dl = np.clip((hipY - y) / (hipY - ank), 0, 1); out = np.sign(t.P[:, 0])[:, None] * [1, 0, 0]
brk = np.exp(-((y - ank - .05) / .05) ** 2) * noise(t.P * [1, 3, 1], 40, 23) * .008
tr = garment(.012 + .026 * dl, np.clip(.25 + .6 * dl, 0, 1) * (leg > .2) + .2, N * (noise(t.P * [1, .35, 1], 44, 24) * .005 * dl + noise(t.P * [1, 2, 1], 50, 25) * .006 * np.clip(folds, 0, 1) + brk)[:, None] + out * (.007 * dl)[:, None])
trousers = clip(tr, np.where(arm, -1, np.minimum((tr.P[:, 1] - ank + .015) * 30, (belt + .02 - tr.P[:, 1]) * 30)))
ft = np.clip((BOOT + .06 - y) / .06, 0, 1); sh2 = garment(.010 + .006 * ft, np.full(len(y), .55)); so2 = sh2.P[:, 1] < .022; sh2.P[:, 1] = np.where(so2, np.maximum(sh2.P[:, 1] - .012, -.008), sh2.P[:, 1]); sh2.N = normals(sh2.P, t.T); sh2.C = np.where(sh2.P[:, 1] < .016, .25, 1.)
shoes = clip(sh2, np.where(arm, -1, (ank + .05 - sh2.P[:, 1]) * 30))
face = clip(b, (yb - (ny - .05)) * 20 * np.where(awb > .25, -1, 1)); hand = clip(b, np.where(awb > .25, ab - 1.84, -1))
for m in (jacket, trousers): planar(m, -.8, .8, -.034, 1.666)
shoes.uv = np.stack([shoes.P[:, 2] * 3, shoes.P[:, 1] * 3], 1)
blob = b''; head = {'bones': [[n, NB.index(p) if p else -1, [round(float(v), 5) for v in jp[n]]] for n, p, _ in BONES], 'eyes': [[list(map(float, e)) for e in ec], er], 'parts': {}}
for k, m in dict(face=face, hand=hand, hair=hair, jacket=jacket, trousers=trousers, shoes=shoes).items():
    idx = np.argsort(-m.W, 1)[:, :4]; w = np.take_along_axis(m.W, idx, 1); w /= w.sum(1, keepdims=True); h = {'n': len(m.P), 't': len(m.T) * 3}
    for key, a in dict(p=m.P.astype('<f4'), nr=m.N.astype('<f4'), uv=m.uv.astype('<f4'), si=idx.astype('<f4'), sw=w.astype('<f4'), c=np.clip(m.C, 0, 1).astype('<f4'), i=m.T.astype('<u4')).items(): h[key] = len(blob); blob += a.tobytes()
    head['parts'][k] = h; print(k, len(m.P), len(m.T))
j = json.dumps(head).encode(); j += b' ' * ((-len(j)) % 4); open(os.path.join(os.environ.get('TMP', '/tmp'), 'people-raw.bin'), 'wb').write(len(j).to_bytes(4, 'little') + j + blob)
