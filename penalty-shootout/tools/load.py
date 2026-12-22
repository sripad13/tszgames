# Needs a checkout of github.com/makehumancommunity/mpfb2; set MPFB_DATA to its src/mpfb/data/ folder.
# Run model.py for players.bin, then skin.py for the textures. crowd.html draws the crowd pictures.
import numpy as np,json,gzip,collections
import os
D=os.environ['MPFB_DATA']
V=[];VT=[];F=collections.OrderedDict();g=None
for l in open(D+'3dobjs/base.obj'):
    t=l.split()
    if not t:continue
    if t[0]=='v':V.append([float(x) for x in t[1:4]])
    elif t[0]=='vt':VT.append([float(x) for x in t[1:3]])
    elif t[0]=='g':g=t[1]
    elif t[0]=='f':F.setdefault(g,[]).append([[int(y) if y else 0 for y in x.split('/')[:2]] for x in t[1:]])
V=np.array(V);VT=np.array(VT)
def target(p,w):
    d=np.zeros_like(V)
    for l in gzip.open(D+'targets/'+p,'rt'):
        t=l.split()
        if len(t)==4 and t[0][0]!='#':d[int(t[0])]=[float(x) for x in t[1:]]
    return d*w
