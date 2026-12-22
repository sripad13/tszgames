import numpy as np
def load(p):
    L=open(p).read().split('\n');names=[];par=[];off=[];ch=[];st=[];i=0;cur=-1
    while 'MOTION' not in L[i]:
        t=L[i].split()
        if t and t[0] in('ROOT','JOINT'):names.append(t[1]);par.append(cur);off.append(None);ch.append([]);st.append(cur);cur=len(names)-1
        elif t and t[0]=='End':
            names.append(names[cur]+'_end');par.append(cur);off.append(None);ch.append([]);st.append(cur);cur=len(names)-1
        elif t and t[0]=='OFFSET':off[cur]=[float(x) for x in t[1:4]]
        elif t and t[0]=='CHANNELS':ch[cur]=t[2:]
        elif t and t[0]=='}':cur=st.pop()
        i+=1
    n=int(L[i+1].split()[1]);dt=float(L[i+2].split()[2]);M=np.array([[float(x) for x in l.split()] for l in L[i+3:i+3+n]]);return names,par,np.array(off),ch,dt,M
def rot(ax,a):
    a=np.radians(a);c,s=np.cos(a),np.sin(a);o,z=np.ones_like(a),np.zeros_like(a)
    m={'X':[[o,z,z],[z,c,-s],[z,s,c]],'Y':[[c,z,s],[z,o,z],[-s,z,c]],'Z':[[c,-s,z],[s,c,z],[z,z,o]]}[ax];return np.moveaxis(np.array(m),2,0)
def fk(p):
    names,par,off,ch,dt,M=load(p);F=len(M);R=[];P=[];k=0
    for i in range(len(names)):
        r=np.tile(np.eye(3),(F,1,1));t=np.tile(off[i],(F,1))
        for c in ch[i]:
            v=M[:,k];k+=1
            if 'position' in c:t=t.copy();t[:,'XYZ'.index(c[0])]+=v if i==0 else 0
            else:r=r@rot(c[0],v)
        if par[i]<0:R.append(r);P.append(t)
        else:R.append(R[par[i]]@r);P.append(P[par[i]]+np.einsum('fij,j->fi',R[par[i]],off[i]))
    return names,par,off,dt,np.array(R),np.array(P)
