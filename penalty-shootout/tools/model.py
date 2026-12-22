from load import *
import base64
rng=np.random.default_rng(4)
M='macrodetails/'
base=V.copy()
body=(target(M+'universal-male-young-maxmuscle-averageweight.target.gz',.55)+target(M+'universal-male-young-averagemuscle-averageweight.target.gz',.45)
 +target(M+'proportions/male-young-maxmuscle-averageweight-idealproportions.target.gz',.35)+target(M+'proportions/male-young-averagemuscle-averageweight-idealproportions.target.gz',.35))
A=base+body+target(M+'caucasian-male-young.target.gz',.6)+target(M+'african-male-young.target.gz',.4)
B=base+body+target(M+'african-male-young.target.gz',.9)+target(M+'asian-male-young.target.gz',.1)
bodyV=np.unique([v[0]-1 for q in F['body'] for v in q])
lo,hi=A[bodyV,1].min(),A[bodyV,1].max();S=1.83/(hi-lo)
A=(A-[0,lo,0])*S;B=(B-[0,lo,0])*S
def J(n):return A[np.unique([v[0]-1 for q in F['joint-'+n] for v in q])].mean(0)
BONES=[('pelvis',None,'pelvis'),('spine1','pelvis','spine-4'),('spine2','spine1','spine-3'),('spine3','spine2','spine-2'),('neck','spine3','neck'),('head','neck','head')]
for s in'lr':BONES+=[('clav_'+s,'spine3',s+'-clavicle'),('arm_'+s,'clav_'+s,s+'-shoulder'),('fore_'+s,'arm_'+s,s+'-elbow'),('hand_'+s,'fore_'+s,s+'-hand'),('thigh_'+s,'pelvis',s+'-upper-leg'),('calf_'+s,'thigh_'+s,s+'-knee'),('foot_'+s,'calf_'+s,s+'-ankle'),('toe_'+s,'foot_'+s,s+'-foot-1')]
NB=[b[0] for b in BONES];JP=np.array([J(b[2]) for b in BONES]);jp=dict(zip(NB,JP))
MAP={'Root':'pelvis','pelvis':'pelvis','spine_01':'spine1','spine_02':'spine2','spine_03':'spine3','neck_01':'neck','head':'head'}
W=np.zeros((len(A),len(NB)))
for b,l in json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights'].items():
    if b in MAP:t=MAP[b]
    else:
        s=b[-1];k=b[:-2];t={'clavicle':'clav_','upperarm':'arm_','lowerarm':'fore_','hand':'hand_','thigh':'thigh_','calf':'calf_','foot':'foot_','ball':'toe_'}.get(k,'hand_')+s
    for i,x in l:W[i,NB.index(t)]+=x
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
UV=VT.copy()
# relative head shape for the second player, blended in above the collar
ny=jp['neck'][1];hb=np.clip((A[:,1]-ny)/.06,0,1)[:,None];Bh=A+((B-B[bodyV][B[bodyV,1]>1.6].mean(0))-(A-A[bodyV][A[bodyV,1]>1.6].mean(0)))*hb
class Mesh:pass
def tri(group,weld=False):
    T=[];key={};pi=[];ui=[]
    for q in F[group]:
        ids=[]
        for v in q:
            k=(v[0]-1,-1 if weld else v[1]-1)
            if k not in key:key[k]=len(pi);pi.append(k[0]);ui.append(max(k[1],0))
            ids.append(key[k])
        T.append(ids)
    m=Mesh();m.q=T;m.src=np.array(pi);m.P=A[pi].copy();m.uv=UV[ui];m.W=W[pi].copy();m.T=np.array([t for f in T for t in((f[0],f[1],f[2]),(f[0],f[2],f[3])if len(f)>3 else(f[0],f[1],f[2]))]);m.T=m.T[(m.T[:,0]!=m.T[:,1])&(m.T[:,1]!=m.T[:,2])];return m
def normals(P,T,src=None):
    n=np.zeros_like(P);f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    idx=np.arange(len(P)) if src is None else np.unique(src,return_inverse=True)[1]
    a=np.zeros((idx.max()+1,3))
    for k in range(3):np.add.at(a,idx[T[:,k]],f)
    n=a[idx];return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def subdiv(m):
    e={};P=[*m.P];Wt=[*m.W];uv=[*m.uv];out=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in e:e[k]=len(P);P.append((m.P[a]+m.P[b])/2);Wt.append((m.W[a]+m.W[b])/2);uv.append((m.uv[a]+m.uv[b])/2)
        return e[k]
    for a,b,c in m.T:
        x,y,z=mid(a,b),mid(b,c),mid(c,a);out+=[(a,x,z),(x,b,y),(z,y,c),(x,y,z)]
    m.P=np.array(P);m.W=np.array(Wt);m.uv=np.array(uv);m.T=np.array(out);return m
def adj(T,n):
    from scipy.sparse import coo_matrix
    i=np.concatenate([T[:,0],T[:,1],T[:,2],T[:,1],T[:,2],T[:,0]]);j=np.concatenate([T[:,1],T[:,2],T[:,0],T[:,0],T[:,1],T[:,2]])
    M=coo_matrix((np.ones(len(i)),(i,j)),shape=(n,n)).tocsr();M.data[:]=1;return M
def smooth(X,T,k,w=None):
    M=adj(T,len(X));d=np.asarray(M.sum(1)).ravel();d[d==0]=1
    for _ in range(k):
        Y=M@X/d[:,None];X=X+(Y-X)*(.5 if w is None else .5*w[:,None])
    return X
def clip(m,f):
    """keep where f>0; attributes interpolated at the cut"""
    at=np.hstack([m.P,m.N,m.uv,m.W,m.C[:,None],m.X]);A_=[*at];cut={};out=[]
    def c(a,b):
        k=(min(a,b),max(a,b))
        if k not in cut:t=f[a]/(f[a]-f[b]);cut[k]=len(A_);A_.append(at[a]*(1-t)+at[b]*t)
        return cut[k]
    for t in m.T:
        s=[f[i]>0 for i in t]
        if all(s):out.append(tuple(t));continue
        if not any(s):continue
        poly=[]
        for i in range(3):
            a,b=t[i],t[(i+1)%3]
            if f[a]>0:poly.append(a)
            if (f[a]>0)!=(f[b]>0):poly.append(c(a,b))
        for i in range(1,len(poly)-1):out.append((poly[0],poly[i],poly[i+1]))
    A_=np.array(A_);T=np.array(out);u,inv=np.unique(T,return_inverse=True);A_=A_[u];o=Mesh();o.T=inv.reshape(-1,3)
    n=len(NB);o.P=A_[:,:3];o.N=A_[:,3:6];o.N/=np.maximum(np.linalg.norm(o.N,axis=1,keepdims=True),1e-9);o.uv=A_[:,6:8];o.W=A_[:,8:8+n];o.C=A_[:,8+n];o.X=A_[:,9+n:];return o
def armt(P):# 0 at shoulder, 1 elbow, 2 wrist (by nearest side)
    r=np.zeros(len(P));
    for s,sg in(('l',1),('r',-1)):
        a,b,c=jp['arm_'+s],jp['fore_'+s],jp['hand_'+s];k=P[:,0]*sg>0
        t1=((P-a)@(b-a))/((b-a)@(b-a));t2=((P-b)@(c-b))/((c-b)@(c-b));r=np.where(k,np.where(t1<1,t1,1+np.maximum(t2,0)),r)
    return r
armw=lambda W:W[:,[NB.index(b) for b in('arm_l','arm_r','fore_l','fore_r','hand_l','hand_r')]].sum(1)
legw=lambda W:W[:,[NB.index(b+s) for b in('thigh_','calf_','foot_','toe_') for s in'lr']].sum(1)
hipY=jp['thigh_l'][1];kneeY=jp['calf_l'][1];ankY=jp['foot_l'][1];waist=hipY+.10
SLEEVE=.66;HEM=hipY-.005;SHORT=kneeY+.115;SOCK=kneeY-.075;BOOT=ankY-.012
t=tri('helper-tights',True)
t.P=smooth(t.P,t.T,2);t=subdiv(t);t.P=smooth(t.P,t.T,1)
N=normals(t.P,t.T);at=armt(t.P);aw=armw(t.W)
def noise(P,f,s):return sum(np.sin((P@rng2.normal(size=3))*f*(1+.4*i)+rng2.uniform(0,6)) for i in range(5))/5 if (rng2:=np.random.default_rng(s)) else 0
def garment(off,relax,extra=None):
    m=Mesh();m.T=t.T;m.W=t.W;P=t.P+N*off[:,None]
    if relax is not None:P=smooth(P,t.T,14,relax)
    if extra is not None:P=P+extra
    m.P=P;m.N=normals(P,t.T);m.uv=np.zeros((len(P),2));m.C=np.ones(len(P));m.X=np.zeros((len(P),1));return m
y=t.P[:,1];chest=jp['spine3'][1]+.05
# shirt: hangs from the chest, sleeves open towards the hem
drop=np.clip((chest-y)/(chest-HEM),0,1);sl=np.clip(at/SLEEVE,0,1)*(aw>.3)
off=.011+.026*drop*(aw<.5)+.014*sl
rad=t.P*[1,0,1];rad[:,2]-=.0;rn=rad/np.maximum(np.linalg.norm(rad,axis=1,keepdims=True),1e-6)
wr=noise(t.P*[1,.35,1],55,1)*.004*(drop>0)*drop+noise(t.P,70,2)*.0025*sl
sh=garment(off,np.where((aw<.5),.35+.65*drop,.35),N*wr[:,None])
collar=ny+.022;neckc=jp['neck'];dn=np.linalg.norm((sh.P-neckc)*[1,0,1],axis=1)
fy=np.where(aw>.5,1,(sh.P[:,1]-HEM)*30);top=(collar+.0-.30*np.maximum(sh.P[:,2]-neckc[2],0)-sh.P[:,1])*30
notleg=(sh.P[:,1]-HEM)
f_sh=np.minimum.reduce([np.where(at<2.5,(SLEEVE-at)*(aw>.02)+1*(aw<=.02),1),np.where(aw>.3,1,fy),top])
shirt=clip(sh,f_sh)
# keeper's long sleeves
g=garment(.010+.004*np.clip(at-1,0,1),np.full(len(y),.3),N*(noise(t.P,60,3)*.003)[:,None])
long_=clip(g,np.minimum((at-SLEEVE+.07)*(aw>.3)-(aw<=.3),1.93-at))
# shorts
dl=np.clip((hipY-y)/(hipY-SHORT),0,1);
out=np.sign(t.P[:,0])[:,None]*[1,0,0]
so=garment(.012+.022*dl,np.clip(.3+.6*dl,0,1)*(legw(t.W)>.2)+.2,N*(noise(t.P*[1,.3,1],50,5)*.005*dl)[:,None]+out*(.006*dl)[:,None])
shorts=clip(so,np.where(aw>.3,-1,np.minimum((so.P[:,1]-SHORT)*30,(waist-so.P[:,1])*30)))
# socks with a turned-over top, and boots
sk=garment(.005+.006*np.exp(-((y-SOCK+.02)/.022)**2),None);socks=clip(sk,np.where(aw>.3,-1,np.minimum((SOCK-y)*30,(y-BOOT+.02)*30)))
ft=np.clip((BOOT+.03-y)/.05,0,1);bo=garment(.006+.004*ft,np.full(len(y),.5))
sole=bo.P[:,1]<.02;bo.P[:,1]=np.where(sole,np.maximum(bo.P[:,1],.004),bo.P[:,1]);bo.N=normals(bo.P,t.T);bo.C=np.where(bo.P[:,1]<.022,.12,1.)
boots=clip(bo,np.where(aw>.3,-1,(BOOT+.012-bo.P[:,1])*30))
# studs under the boots
# skin
b=tri('body');b.N=normals(b.P,b.T,b.src);b.C=np.ones(len(b.P));b.X=(Bh-A)[b.src]
ab=armt(b.P);awb=armw(b.W);yb=b.P[:,1]
torso=np.where(awb>.25,ab-(SLEEVE-.16),-1);headf=(yb-(ny-.035))*20;thigh=np.minimum((SHORT+.09-yb)*20,(yb-(SOCK-.03))*20)
skin=clip(b,np.where(yb>ny-.12,np.where(awb>.25,torso,headf),np.where(awb>.25,torso,thigh)))
# gloves: the hand, thickened
hw=b.W[:,[NB.index('hand_l'),NB.index('hand_r')]].sum(1)
gl=Mesh();gl.T=b.T;gl.W=b.W;w_=b.src
P=b.P+b.N*np.where(ab>1.9,.009,.004)[:,None]
def ws(P,k):
    u,i=np.unique(b.src,return_inverse=True);X=np.zeros((len(u),3));X[i]=P;TT=i[b.T];X=smooth(X,TT,k);return X[i]
gl.P=ws(P,1)+b.N*.003;gl.N=normals(gl.P,b.T,b.src);gl.uv=b.uv;gl.C=np.ones(len(P));gl.X=np.zeros((len(P),1));gloves=clip(gl,np.where(awb>.25,ab-1.84,-1))
hands=ab
# hair: scalp shell with a natural hairline
hc=A[np.unique([v[0]-1 for q in F['helper-l-eye']+F['helper-r-eye'] for v in q])].mean(0);top_=b.P[:,1].max()
p=b.P-[0,hc[1],0];ear=.0
line=np.interp(b.P[:,2],[-.12,-.06,-.02,.02,.05,.09,.14],[-.055,-.045,-.015,.012,.05,.074,.082])+.004*np.sin(b.P[:,0]*130)
isear=(np.abs(b.P[:,0])>.077)&(p[:,1]<.03)&(b.P[:,2]<.06)
f_h=np.where(isear|(b.W[:,NB.index('head')]<.4),-1,(p[:,1]-line)*20)
hr=Mesh();hr.T=b.T;hr.W=b.W;up=np.clip((p[:,1]-line)/.045,0,1)
nz=noise(b.P,260,7)*.0022+noise(b.P,120,8)*.002
hr.P=b.P+b.N*(.0012+.011*up**.7+nz*up)[:,None]+[0,1,0]*(.004*up)[:,None];hr.N=normals(hr.P,b.T,b.src);hr.uv=np.stack([np.arctan2(b.P[:,0],b.P[:,2]-.02)/6.283*6,b.P[:,1]*14],1);hr.C=.55+.45*up;hr.X=b.X;hair=clip(hr,f_h)
eyes=[np.array(A[np.unique([v[0]-1 for q in F[f'helper-{s}-eye'] for v in q])]) for s in'lr']
ec=[(e.max(0)+e.min(0))/2 for e in eyes];er=float((eyes[0].max(0)-eyes[0].min(0))[0]/2)
eb=[(e.max(0)+e.min(0))/2 for e in [Bh[np.unique([v[0]-1 for q in F[f'helper-{s}-eye'] for v in q])] for s in'lr']]
# planar shirt/shorts texture space, front on the left half and back on the right
def planar(m,x0,x1,y0,y1):
    fz=np.array([m.N[q][:,2].sum() for q in m.T]);T=m.T.copy();n=len(m.P);T[fz<0]+=n
    for a in('P','N','uv','W','C','X'):setattr(m,a,np.concatenate([getattr(m,a)]*2))
    u=np.clip((m.P[:,0]-x0)/(x1-x0),0,1);v=(m.P[:,1]-y0)/(y1-y0);bk=np.arange(2*n)>=n
    m.uv=np.stack([np.where(bk,.5+.5*(1-u),.5*u),v],1);q,i=np.unique(T,return_inverse=True);m.T=i.reshape(-1,3)
    for a in('P','N','uv','W','C','X'):setattr(m,a,getattr(m,a)[q])
planar(shirt,-.42,.42,HEM-.02,HEM+.82);planar(long_,-.9,.9,.6,1.7);planar(shorts,-.32,.32,SHORT-.02,waist+.02)
for m in(socks,boots):m.uv=np.stack([np.arctan2(m.P[:,2],np.abs(m.P[:,0])-.1)/6.283,m.P[:,1]*3],1)
parts=dict(skin=skin,shirt=shirt,sleeves=long_,shorts=shorts,socks=socks,boots=boots,gloves=gloves,hair=hair)
if __name__=='__main__':
    blob=b'';head={'bones':[[n,NB.index(p) if p else -1,[round(float(x),5) for x in jp[n]]] for n,p,_ in BONES],'eyes':[[list(map(float,x)) for x in ec],er,[list(map(float,x)) for x in eb]],'parts':{}}
    def add(a):
        global blob
        while len(blob)%4:blob+=b'\0'
        o=len(blob);blob+=a.tobytes();return o
    for k,m in parts.items():
        idx=np.argsort(-m.W,1)[:,:4];w=np.take_along_axis(m.W,idx,1);w/=w.sum(1,keepdims=True);wq=np.round(w*255).astype(int);wq[:,0]+=255-wq.sum(1)
        P=np.round(m.P/2*32767).astype('<i2')
        h={'n':len(P),'t':len(m.T)*3,'p':add(P),'nr':add(np.round(m.N*127).astype('i1')),'uv':add(m.uv.astype('<f4')),'si':add(idx.astype('u1')),'sw':add(wq.astype('u1')),'c':add(np.round(np.clip(m.C,0,1)*255).astype('u1')),'i':add(m.T.astype('<u2'))}
        if k in('skin','hair'):h['x']=add(np.round(m.X/.25*32767).astype('<i2'))
        head['parts'][k]=h;print(k,len(P),len(m.T))
    j=json.dumps(head,separators=(',',':')).encode()
    raw=len(j).to_bytes(4,'little')+j;raw+=b' '*((-len(raw))%4);raw+=blob
    open('players.bin','wb').write(raw);print(len(raw)//1024,'KB',len(gzip.compress(raw))//1024,'gz');print({k:v.round(3).tolist() for k,v in jp.items() if k[-2:]!='_r'});print(hc,er)
