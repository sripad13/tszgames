"""Sews a one-piece race suit, gloves and boots on to the MakeHuman body (CC0) and writes rider-raw.bin.

    MPFB_DATA=<mpfb2 checkout>/src/mpfb/data/ python3 motocross/tools/make-rider.py
    node motocross/tools/slim-rider.mjs      # thins it out to assets/rider.bin

Shares its body code with penalty-shootout/tools/model.py. Needs numpy and scipy.
"""
import sys, os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../../penalty-shootout/tools'))
from model import *
y = t.P[:, 1]; leg = legw(t.W); BOOTTOP = ankY + .235
# leather sits close, with folds where it bends and a small aero hump between the shoulders
bend = lambda j, r: np.exp(-(((t.P - jp[j]) ** 2).sum(1)) / r ** 2)
folds = sum(bend(j + s, .11) for j in ('fore_', 'calf_', 'arm_') for s in 'lr') + np.exp(-((y - waist) / .07) ** 2) * (aw < .3)
wr = noise(t.P * [1, 2.6, 1], 62, 11) * .006 * np.clip(folds, 0, 1) + noise(t.P, 48, 12) * .0016
suit = garment(.012 + .004 * leg, np.full(len(y), .3), N * wr[:, None])
hump = np.exp(-((suit.P[:, 0] / .085) ** 2) - ((suit.P[:, 1] - (jp['neck'][1] - .1)) / .13) ** 2) * (suit.N[:, 2] < 0) * (aw < .4)
pads = sum(np.exp(-(((suit.P - (jp['calf_' + s] + [0, .01, .06])) ** 2).sum(1)) / .06 ** 2) + np.exp(-(((suit.P - (jp['arm_' + s] + [.02 if s == 'l' else -.02, .03, 0])) ** 2).sum(1)) / .06 ** 2) + .8 * np.exp(-(((suit.P - (jp['fore_' + s] + [0, 0, -.04])) ** 2).sum(1)) / .05 ** 2) for s in 'lr')
suit.P = suit.P + [0, 0, -1] * (hump * .055)[:, None] + suit.N * (np.clip(pads, 0, 1) * .014)[:, None]; suit.P = smooth(suit.P, t.T, 1); suit.N = normals(suit.P, t.T)
suit = clip(suit, np.minimum.reduce([np.where(aw > .3, 1.9 - at, 1), np.where(aw > .3, 1, (ny + .03 - suit.P[:, 1]) * 30), np.where(leg > .5, (suit.P[:, 1] - BOOTTOP + .05) * 30, 1)]))
y2 = t.P[:, 1]; ft = np.clip((BOOT + .03 - y2) / .05, 0, 1); lip = np.exp(-((y2 - BOOTTOP + .012) / .012) ** 2)
bo2 = garment(.019 + .003 * ft + .006 * lip + .006 * np.exp(-((y2 - ankY - .1) / .05) ** 2) * (t.P[:, 2] > 0), np.full(len(y2), .5)); sole = bo2.P[:, 1] < .02; bo2.P[:, 1] = np.where(sole, np.maximum(bo2.P[:, 1] - .01, -.012), bo2.P[:, 1]); bo2.N = normals(bo2.P, t.T)
boots2 = clip(bo2, np.where(aw > .3, -1, (BOOTTOP - bo2.P[:, 1]) * 30))
gl2 = gloves; gl2.P = gl2.P + gl2.N * .004
out = b''; head = {'bones': [[n, NB.index(p) if p else -1, [round(float(v), 5) for v in jp[n]]] for n, p, _ in BONES], 'parts': {}}
for k, m in dict(suit=suit, boots=boots2, gloves=gl2).items():
    fz = np.array([m.N[q][:, 2].sum() for q in m.T]); T = m.T.copy(); n = len(m.P); T[fz < 0] += n; P, NN, WW = [np.concatenate([a, a]) for a in (m.P, m.N, m.W)]; back = np.arange(2 * n) >= n
    u = np.clip((P[:, 0] + .8) / 1.6, 0, 1); uv = np.stack([np.where(back, .5 + .5 * (1 - u), .5 * u), P[:, 1] / 1.7 + .02], 1)
    q, i = np.unique(T, return_inverse=True); T = i.reshape(-1, 3); P, NN, WW, uv = P[q], NN[q], WW[q], uv[q]
    idx = np.argsort(-WW, 1)[:, :4]; w = np.take_along_axis(WW, idx, 1); w /= w.sum(1, keepdims=True)
    h = {'n': len(P), 't': len(T) * 3}
    for key, a in dict(p=P.astype('<f4'), nr=NN.astype('<f4'), uv=uv.astype('<f4'), si=idx.astype('<f4'), sw=w.astype('<f4'), i=T.astype('<u4')).items(): h[key] = len(out); out += a.tobytes()
    head['parts'][k] = h; print(k, len(P), len(T))
j = json.dumps(head).encode(); j += b' ' * ((-len(j)) % 4); open(os.path.join(os.environ.get('TMP', '/tmp'), 'rider-raw.bin'), 'wb').write(len(j).to_bytes(4, 'little') + j + out)
