from model import *
import cv2
Z=1024
b=tri('body');pos=np.zeros((Z,Z,3),np.float32);nor=np.zeros((Z,Z,3),np.float32);cov=np.zeros((Z,Z),np.uint8)
N0=normals(b.P,b.T,b.src);uvp=np.stack([b.uv[:,0]*Z,(1-b.uv[:,1])*Z],1)
for t in b.T:
    q=uvp[t];x0,y0=np.floor(q.min(0)).astype(int)-1;x1,y1=np.ceil(q.max(0)).astype(int)+1
    x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,Z-1),min(y1,Z-1)
    if x1<=x0 or y1<=y0:continue
    X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(q[1]-q[0])[0]*(q[2]-q[0])[1]-(q[2]-q[0])[0]*(q[1]-q[0])[1]
    if abs(d)<1e-9:continue
    w1=((X-q[0,0])*(q[2]-q[0])[1]-(q[2]-q[0])[0]*(Y-q[0,1]))/d;w2=((q[1]-q[0])[0]*(Y-q[0,1])-(X-q[0,0])*(q[1]-q[0])[1])/d;w0=1-w1-w2
    e=-.6/max(np.ptp(q[:,0]),np.ptp(q[:,1]),1);k=(w0>=e)&(w1>=e)&(w2>=e)
    if not k.any():continue
    I=np.stack([w0,w1,w2],-1)[k];ys,xs=Y[k].astype(int),X[k].astype(int);pos[ys,xs]=I@b.P[t];nor[ys,xs]=I@N0[t];cov[ys,xs]=1
P=pos;x,y,z=P[...,0],P[...,1],P[...,2];ax=np.abs(x)
teeth=A[np.unique([v[0]-1 for q in F['helper-upper-teeth']+F['helper-lower-teeth'] for v in q])].mean(0)
ex=abs(ec[0][0]);ey=ec[0][1];print('eye',ec[0],'teeth',teeth)
r=np.random.default_rng(1)
def nz(s):n=cv2.resize(r.normal(size=(max(2,Z//s),)*2).astype(np.float32),(Z,Z),interpolation=cv2.INTER_CUBIC);return n
C=np.ones((Z,Z,3),np.float32)*[.86,.86,.86]
C*=(1+.018*nz(2)+.022*nz(9)+.03*nz(60))[...,None]
g=lambda d,s:np.exp(-(d/s)**2)
face=(z>.06)&(y>1.55)
def tint(m,c,k):
    global C;C=C*(1-(m*k)[...,None])+C*np.array(c)*(m*k)[...,None]
warm=g(np.hypot(ax-.045,y-(ey-.042)),.022)*face+g(np.hypot(ax,y-(ey-.04)),.014)*(z>.15)*.8
tint(np.clip(warm,0,1),[1.08,.82,.76],.55)
my=teeth[1]-.0035;mw=.0255
lipc=my+.0016*np.cos(ax/mw*3)
up=.0085*np.sqrt(np.clip(1-(ax/mw)**2,0,1))+1e-6;dn=.0105*np.sqrt(np.clip(1-(ax/mw)**2,0,1))+1e-6
lip=np.where(y>lipc,np.clip((1-(y-lipc)/up)*3,0,1),np.clip((1-(lipc-y)/dn)*3,0,1))*(ax<mw)*(z>teeth[2]-.005)
tint(lip,[.92,.60,.58],.8);tint(g(y-lipc,.0012)*(ax<mw)*face,[.35,.2,.2],.8)
bx=np.clip((ax-.012)/.046,0,1);by=ey+.0185+.0065*np.sin(bx*2.6)-.004*bx
brow=np.clip(1.2-np.abs(y-by)/(.0048*(1-.55*bx)),0,1)*(ax>.010)*(ax<.061)*face*(.75+.35*np.abs(nz(2)))
tint(np.clip(brow,0,1),[.16,.13,.12],.88)
lid=g(np.hypot((ax-ex)/1.5,y-ey-.004),.0125)*face;tint(lid,[.62,.5,.48],.5)
lash=g(np.hypot((ax-ex)/2.1,(y-ey-.006)),.0052)*face;tint(lash,[.35,.28,.27],.55)
jaw=np.clip((ey-.030-y)/.02,0,1)*np.clip((y-(my-.075))/.02,0,1)*np.clip((z-.035)/.03,0,1)*face
cheek=np.clip((ax-.030)/.018,0,1);below=np.clip((my+.024-y)/.01,0,1);bm=jaw*np.maximum(np.clip((my-.012-y)/.01,0,1),np.maximum(cheek*np.clip((my+.016+(ax-.03)*.75-y)/.022,0,1),below*(y>my+.010)))*(1-np.clip(lip*2,0,1))
side=np.clip((ax-.060)/.012,0,1)*np.clip((ey+.0-y)/.01,0,1)*(z>.0)*(z<.075)*(y>my-.03)
beard=np.clip(np.maximum(bm,side*.8)*(.72+.35*nz(2)),0,1)
sc=np.interp(z.ravel(),[-.12,-.06,-.02,.02,.05,.09,.14],[-.055,-.045,-.015,.012,.05,.074,.082]).reshape(z.shape)
isear=(ax>.077)&(y-ey<.03)&(z<.06)
scalp=np.clip((y-ey-sc)/.007+.4+.25*nz(2),0,1)*(y>1.62)*(~isear)
kn=g(np.hypot(y-jp['calf_l'][1],0),.05)*(z>.05)*(y<.8);tint(kn,[1,.84,.78],.35)
cav=np.clip((cv2.GaussianBlur(z,(0,0),5)-z)*60,0,1)*face;tint(cav,[.6,.46,.42],.7)
ear=(ax>.077)&(y>1.66)&(y<1.76);tint(ear*1.,[1,.86,.82],.4)
def fill(I):
    I=I.astype(np.float32);m=cov.astype(np.float32);k=np.ones((3,3),np.float32)
    for _ in range(10):
        s=cv2.filter2D(I*(m[...,None] if I.ndim==3 else m),-1,k);c=cv2.filter2D(m,-1,k);n=(m==0)&(c>0);I[n]=s[n]/(c[n][:,None] if I.ndim==3 else c[n]);m[n]=1
    I[m==0]=.8 if I.ndim==3 else 0;return I
# colour map plus a mask whose channels are beard (g) and scalp hair (b): the game tints them per player
cv2.imwrite('skin.jpg',(fill(np.clip(C,0,1))[...,::-1]*255).astype(np.uint8),[1,88])
M_=np.zeros((Z,Z,3),np.float32);M_[...,1]=beard;M_[...,2]=scalp
cv2.imwrite('skinmask.jpg',(fill(M_)[...,::-1].clip(0,1)*255).astype(np.uint8),[1,85])
# cloth: soft directional folds, tileable
n=512;X,Y=np.meshgrid(np.arange(n)/n*2*np.pi,np.arange(n)/n*2*np.pi);H=np.zeros((n,n))
for i in range(46):
    fx,fy=r.integers(1,7),r.integers(-4,5);amp=1/(1+.35*np.hypot(fx,fy));H+=amp*(1-np.abs(np.sin((fx*X+fy*Y)/2*1+r.uniform(0,6)+.9*np.sin(r.integers(1,3)*Y+r.uniform(0,6))+.6*np.sin(r.integers(1,3)*X+r.uniform(0,6))))**.6) if (fx+fy)%2==0 else 0
H=(H-H.min())/np.ptp(H);H=cv2.GaussianBlur(np.tile(H,(3,3)),(0,0),3)[n:2*n,n:2*n];H=(H-H.min())/np.ptp(H)
cv2.imwrite('cloth.jpg',(H*255).astype(np.uint8),[1,82])
