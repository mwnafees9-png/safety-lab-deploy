exec(open('/tmp/chk.py').read().split('import subprocess')[0])
import json,math,subprocess
R=json.load(open('/tmp/petroutes.json'))
def body(x,y):   # limits inside the body at x,y (None: no body there)
    lo,hi=surf(x,y)
    return (lo,hi) if hi-lo>.12 else None
def clampz(x,y,z,r):
    b=body(x,y)
    if 28<x<36 and abs(y)<1.3: b=(min(b[0],3.25) if b else 3.25,max(b[1],5.05) if b else 5.05)
    if b is None: return z
    m=.09+r; lo,hi=b[0]+m,b[1]-m
    if lo>hi: return (b[0]+b[1])/2
    return min(max(z,lo),hi)
def simp(P,e=.012):
    P=[np.array(p) for p in P]
    if len(P)<3: return P
    a,b=P[0],P[-1]; d=b-a; L=np.linalg.norm(d); D=[np.linalg.norm(p-a-d*(0 if L==0 else np.clip(np.dot(p-a,d)/L**2,0,1))) for p in P]; i=int(np.argmax(D))
    return [a,b] if D[i]<e else simp(P[:i+1],e)[:-1]+simp(P[i:],e)
new={}; tot=[]
for r in R:
    rad=r['d']/2; P=[np.array(p,float) for p in r['pts']]; Q=[]; changed=False
    eng=[24.5<p[0]<31.6 and 2.9<abs(p[1])<4.2 and p[2]>surf(p[0],p[1])[1]-.05 for p in P]
    # an engine end: along the inside of the body to the foot of the pylon, then up inside it
    W=[]
    for k,p in enumerate(P):
        if eng[k]:
            s=math.copysign(3.6,p[1]); x=min(max(p[0],26.3),30.6); up=np.array([x,s,p[2]])
            foot=np.array([x,s,surf(x,s)[1]-.14-rad])
            prev=k>0 and eng[k-1]; nxt=k+1<len(P) and eng[k+1]
            if not prev and k>0: W.append((foot,0))
            W.append((up,1))
            if not nxt and k+1<len(P): W.append((foot,0))
        else: W.append((p,0))
    W2=[]
    for w in W:   # the pylon stretch goes straight up: one x for all of it
        W2.append(w)
    out_=[W2[0][0] if W2[0][1] else np.array([*W2[0][0][:2],clampz(*W2[0][0],rad)])]
    for (a,ta),(b,tb) in zip(W2,W2[1:]):
        if ta and tb: out_.append(b); continue
        if ta or tb: out_.append(b); continue
        n=max(1,int(np.linalg.norm(b-a)/.15)); 
        for j in range(1,n+1): q=a+(b-a)*j/n; out_.append(np.array([q[0],q[1],clampz(*q,rad)]))
    S=simp(out_)
    # how far from the old line
    def far(q,PL): return min(np.linalg.norm(q-(u+(v-u)*np.clip(np.dot(q-u,v-u)/max(1e-9,np.dot(v-u,v-u)),0,1))) for u,v in zip(PL,PL[1:]))
    m=max(far(q,P) for q in S)
    if m>.02: new[r['id']]=[[round(float(c),3) for c in q] for q in S]; tot.append((round(m,2),r['id'],len(P),len(S)))
print(sorted(tot,reverse=True))
json.dump(new,open('/tmp/newroutes.json','w'))
for x in np.arange(9.5,17,.5): print(x,[round(surf(x,y)[1],2) for y in (-8.59,-3.6,-2.4,-1.2,0,1.2)])
