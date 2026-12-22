# Bakes CMU motion capture (mocap.cs.cmu.edu, free for commercial use) on to the player's skeleton -> motion.bin
from bvh import *
import json,os,sys
_o=sys.stdout;sys.stdout=open(os.devnull,'w');from model import BONES,NB,jp;sys.stdout=_o
C=os.environ['CMU_DATA']  # the data/ folder of github.com/una-dinosauria/cmu-mocap
SRC={'pelvis':'Hips','spine1':'LowerBack','spine2':'Spine','spine3':'Spine1','neck':'Neck1','head':'Head'}
for s,S in(('l','Left'),('r','Right')):SRC.update({'clav_'+s:S+'Shoulder','arm_'+s:S+'Arm','fore_'+s:S+'ForeArm','hand_'+s:S+'Hand','thigh_'+s:S+'UpLeg','calf_'+s:S+'Leg','foot_'+s:S+'Foot','toe_'+s:S+'ToeBase'})
KID={'arm_':('fore_','ForeArm'),'fore_':('hand_','Hand'),'thigh_':('calf_','Leg'),'calf_':('foot_','Foot')}
def arc(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def quat(M):
    from scipy.spatial.transform import Rotation as Ro
    q=Ro.from_matrix(M).as_quat()
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0:q[i]*=-1
    return q
def bake(f,a,b):
    n,p,o,dt,R,P=fk(C+f);ix=n.index;leg=np.linalg.norm(jp['thigh_l']-jp['calf_l'])+np.linalg.norm(jp['calf_l']-jp['foot_l']);sc=leg/(np.linalg.norm(o[ix('LeftLeg')])+np.linalg.norm(o[ix('LeftFoot')]))
    W={}
    for k,s in SRC.items():
        D=np.einsum('fij,kj->fik',R[ix(s)],R[ix(s)][0]);A_=np.eye(3)
        if k[:-1] in KID:
            kk,ks=KID[k[:-1]];S='Left' if k[-1]=='l' else 'Right';A_=arc(jp[kk+k[-1]]-jp[k],P[ix(S+ks)][0]-P[ix(s)][0])
        elif k[:-1]=='hand_':
            S='Left' if k[-1]=='l' else 'Right';A_=arc(jp['hand_'+k[-1]]-jp['fore_'+k[-1]],P[ix(S+'Hand')][0]-P[ix(S+'ForeArm')][0])
        W[k]=np.einsum('fij,jk->fik',D,A_)
    # pelvis height: match leg length, then check the feet by forward kinematics
    hip=P[ix('Hips')]*sc;J={}
    lh=(P[ix('LeftUpLeg')]+P[ix('RightUpLeg')])/2*sc;mid=(jp['thigh_l']+jp['thigh_r'])/2-jp['pelvis'];pel=lh-np.einsum('fij,j->fi',W['pelvis'],mid)
    for k,par,_ in BONES:J[k]=pel if par is None else J[par]+np.einsum('fij,j->fi',W[par],jp[k]-jp[par])
    low=np.minimum(J['toe_l'][:,1]-jp['toe_l'][1],J['toe_r'][:,1]-jp['toe_r'][1]);g=np.percentile(low[a:b],8);pel=pel-[0,g,0]
    for k in J:J[k]=J[k]-[0,g,0]
    I=np.arange(a,b,2);return {k:W[k][I] for k in NB},pel[I],{k:J[k][I] for k in J},dt*2
clips={}
W,pel,J,dt=bake('011/11_01.bvh',186,598)
v=np.gradient(J['toe_r'],dt,axis=0);k=int(np.linalg.norm(v,axis=1).argmax());print('peak',k,'toe h',J['toe_r'][k].round(3),'foot',J['foot_r'][k].round(3),'v',v[k].round(1))
# contact: the instep passes the plant foot at ball height, just before peak
for i in range(k-8,k+4):print(i,J['toe_r'][i].round(2),J['foot_l'][i].round(2),np.linalg.norm(v[i]).round(1),end=' | ')
print()
def rotY(a):c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def put(name,W,pel,dt,extra={}):clips[name]=dict(q=np.stack([quat(W[b]) for b in NB],1),p=pel,dt=dt,**extra)
kc=k-1;d=v[kc];phi=np.arctan2(0,-1)-np.arctan2(d[0],d[2]);Y=rotY(phi);ins=(J['toe_r'][kc]*.6+J['foot_r'][kc]*.4)
print('yaw',phi);tr=np.array([0,0,11.135])-(Y@ins)*[1,0,1]
W={b:np.einsum('ij,fjk->fik',Y,W[b]) for b in NB};pel=pel@Y.T+tr
JJ={b:J[b]@Y.T+tr for b in J};print('start pelvis',pel[0].round(2),'plant foot',JJ['foot_l'][kc].round(2),'instep',(JJ['toe_r'][kc]*.6+JJ['foot_r'][kc]*.4).round(2),'end',pel[-1].round(2),'kick at',kc*dt)
sl=np.diff(JJ['toe_l'],axis=0)/dt;print('plant foot slide m/s around contact',np.linalg.norm(sl[kc-6:kc+4][:,[0,2]],axis=1).round(2))
put('kick',W,pel,dt,{'at':kc})
for nm,f,a,b in(('joy','013/13_10.bvh',70,520),('woe','079/79_74.bvh',185,600)):
    W,pel,J,dt=bake(f,a,b);h=W['pelvis'][0]@np.array([0,0,1]);Y=rotY(np.pi-np.arctan2(h[0],h[2]));W={k_:np.einsum('ij,fjk->fik',Y,W[k_]) for k_ in NB};pel=(pel-pel[0]*[1,0,1])@Y.T;put(nm,W,pel,dt);print(nm,len(pel),pel[:,1].min().round(2),pel[:,1].max().round(2),np.ptp(pel,axis=0).round(2))
blob=b'';H={'bones':NB,'clips':{}}
for n_,c in clips.items():
    o=len(blob);blob+=np.round(c['q']*32767).astype('<i2').tobytes();o2=len(blob);blob+=np.round(c['p']*2000).astype('<i2').tobytes();H['clips'][n_]={'n':len(c['p']),'dt':c['dt'],'q':o,'p':o2,**({'at':c['at']} if 'at' in c else {})}
j=json.dumps(H).encode();raw=len(j).to_bytes(4,'little')+j;raw+=b' '*((-len(raw))%4);open('motion.bin','wb').write(raw+blob);print(len(raw+blob)//1024,'KB')
