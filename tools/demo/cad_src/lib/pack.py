"""the aircraft as drawn -> out/<key>.json: every part's exact geometry as STEP entities with local numbers, its color, its place in the assembly"""
import sys,json,re,os,pickle,gzip,math; import numpy as np; sys.path[:0]=['/home/claude/cad/lib','/home/claude/cad']
from lite2 import *; from render import MAT; from multiprocessing import Pool; from OCP.TopAbs import TopAbs_REVERSED
REF=re.compile(r'#(\d+)')
def entities(txt):
    E={}
    for l in txt.split('\n'):
        m=re.match(r'#(\d+)=(.*);$',l)
        if m: E[int(m.group(1))]=m.group(2)
    return E
def geometry(s):
    """[entity text...] with #k local references (1-based), indexes of the solids"""
    E=entities(step_text(s)); roots=[k for k,v in E.items() if v.startswith(('MANIFOLD_SOLID_BREP','BREP_WITH_VOIDS'))]; order=[]; num={}
    if not roots: raise ValueError('no solid')
    st=[(r,False) for r in roots[::-1]]
    while st:
        k,done=st.pop()
        if done:
            if k not in num: num[k]=len(order)+1; order.append(k)
            continue
        if k in num: continue
        st.append((k,True)); st+=[(int(q),False) for q in REF.findall(E[k]) if int(q) not in num]
    return [REF.sub(lambda m:'#%d'%num[int(m.group(1))],E[k]) for k in order],[num[r] for r in roots]
def srgb(c): return [round(12.92*v if v<=.0031308 else 1.055*v**(1/2.4)-.055,4) for v in c]
def weld(s,g,n):
    """one body where the real part is one piece: touching pieces fused, blades on a hub, a unit's loose pieces joined by a thin link"""
    q=solids(s)
    if len(q)<2: return s
    if g=='engine' and re.search('blades|vanes',n,re.I):
        B=[bb(x) for x in q]; lo=[min(b[i] for b in B) for i in range(3)]; hi=[max(b[i+3] for b in B) for i in range(3)]; ext=[hi[i]-lo[i] for i in range(3)]; k=ext.index(min(ext)); c=[(lo[i]+hi[i])/2 for i in range(3)]; o=[i for i in range(3) if i!=k]
        R=max(ext)/2; vs=vertices(s); r=[math.hypot(p[o[0]]-c[o[0]],p[o[1]]-c[o[1]]) for p in vs]; ring='vanes' in n.lower(); h=min(ext)
        a=list(c); a[k]=lo[k]+h*.2; dv=[0,0,0]; dv[k]=1
        if ring: from OCP.gp import gp_Ax2; q.append(cut(cyl(a,dv,R*1.0,h*.6),cyl([v-(5 if i==k else 0) for i,v in enumerate(a)],dv,R*.985,h*.6+10)))
        else: q.append(cyl(a,dv,sorted(r)[max(0,int(len(r)*.04))]*1.12,h*.6))
    try:
        f=q[0]
        for x in q[1:]: f=fuse(f,x)
        v=sum(abs(volume(x)) for x in q); 
        if solids(f) and BRepCheck_Analyzer(f).IsValid() and abs(volume(f))>.5*v: q=solids(f)
    except Exception: pass
    if g=='unit' and len(q)>1:
        C=[center(x) for x in q]; r=max(1.,min(min(b[i+3]-b[i] for i in range(3)) for b in map(bb,q))*.12); done=[0]; f=q[0]
        while len(done)<len(q):
            i,j=min(((i,j) for i in done for j in range(len(q)) if j not in done),key=lambda t:np.linalg.norm(np.array(C[t[0]])-C[t[1]])); f=fuse(fuse(f,rod(C[i],C[j],r)),q[j]); done.append(j)
        if len(solids(f))==1 and BRepCheck_Analyzer(f).IsValid(): q=solids(f)
    return q[0] if len(q)==1 else compound(q)
def vertices(s):
    from OCP.TopAbs import TopAbs_VERTEX
    e=TopExp_Explorer(s,TopAbs_VERTEX); o=[]
    while e.More(): p=BRep_Tool.Pnt_s(TopoDS.Vertex_s(e.Current())); o.append((p.X(),p.Y(),p.Z())); e.Next()
    return o
def center(s):
    from OCP.GProp import GProp_GProps; from OCP.BRepGProp import BRepGProp
    g=GProp_GProps(); BRepGProp.VolumeProperties_s(s,g); c=g.CentreOfMass(); return (c.X(),c.Y(),c.Z())
def faces(s):
    e=TopExp_Explorer(s,TopAbs_FACE); o=[]
    while e.More(): o.append(TopoDS.Face_s(e.Current())); e.Next()
    return o
def reads_back(q):
    """the rounded text, read again by OpenCascade, is the same bodies with the same volume and draws"""
    from OCP.STEPControl import STEPControl_Reader; from OCP.BRepMesh import BRepMesh_IncrementalMesh; from OCP.TopLoc import TopLoc_Location
    f='/tmp/rb%d.stp'%os.getpid(); open(f,'w').write("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((''),'2;1');\nFILE_NAME('','',(''),(''),'','','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n"+step_text(q)+"\nENDSEC;\nEND-ISO-10303-21;\n")
    r=STEPControl_Reader(); r.ReadFile(f); r.TransferRoots(); 
    if not r.NbShapes(): return False
    s=r.OneShape(); a,b=solids(s),solids(q)
    if len(a)!=len(b) or len(faces(s))!=sum(len(faces(x)) for x in a): return False
    b0=bb(q); D=max(b0[i+3]-b0[i] for i in range(3)); (v0,a0,n0,c0),(v1,a1,n1,c1)=meshed(q,D),meshed(s,D)
    return n0==n1 and abs(a1-a0)<.01*a0 and abs(v1-v0)<max(.02*abs(v0),2) and max(abs(x-y) for x,y in zip(c0,c1))<max(2,.004*D)
def meshed(s,D):
    from OCP.BRepMesh import BRepMesh_IncrementalMesh; from OCP.TopLoc import TopLoc_Location
    BRepMesh_IncrementalMesh(s,max(.5,D*.001),False,.3,False); V=A=n=0; lo,hi=[1e18]*3,[-1e18]*3
    for f in faces(s):
        L=TopLoc_Location(); t=BRep_Tool.Triangulation_s(f,L)
        if t is None: continue
        n+=1; T=L.Transformation(); P=np.array([(p.X(),p.Y(),p.Z()) for p in (t.Node(i).Transformed(T) for i in range(1,t.NbNodes()+1))]); F=np.array([t.Triangle(i).Get() for i in range(1,t.NbTriangles()+1)])-1
        a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; k=np.cross(b-a,c-a); A+=np.linalg.norm(k,axis=1).sum()/2; v=(a*np.cross(b,c)).sum()/6; V+=-v if f.Orientation()==TopAbs_REVERSED else v; lo=[min(x,y) for x,y in zip(lo,P.min(0))]; hi=[max(x,y) for x,y in zip(hi,P.max(0))]
    return V,A,n,lo+hi
def one(a):
    d,n,g,mt,fs,k=a
    try:
        L=[]
        for f in fs: s=TopoDS_Shape(); BinTools.Read_s(s,d+'/'+f); L.append(s)
        s=L[0] if len(L)==1 else compound([q for x in L for q in solids(x)])
        if g in('unit','gear','engine','equipment','structure') or n.startswith('WIN-'): s0=s; s=weld(s,'unit' if g=='unit' or n.startswith('WIN-') else g,n)
        else: s0=s
        size,how,q=slim(s)
        for how2,q2 in ((how,None),('drawn',s),('loose',None),('loose drawn',s0)):
            if how2=='loose':
                if s0 is s: continue
                q2=slim(s0)[2]
            if q2 is not None: q,how=q2,how2
            if reads_back(q): break
        else: how='NOT READ BACK'
        ents,sol=geometry(q); return dict(n=n,g=g,mt=mt,e=ents,s=sol,how=how,ns=len(solids(s)),bad=not BRepCheck_Analyzer(q).IsValid())
    except Exception as x: return dict(n=n,g=g,err=repr(x)[:200])
if __name__=='__main__':
    d=sys.argv[1]; meta=json.load(open(d+'/meta.json')) if os.path.exists(d+'/meta.json') else {}; M=dict(MAT); M.update({k:tuple(v) for k,v in meta.get('mat',{}).items()}); jobs=[]
    for n,g,m,f in pickle.load(open(d+'/struct.pkl','rb')): jobs.append([d,n,g,m,[f],0])
    U={}
    for n,g,m,f in pickle.load(open(d+'/units.pkl','rb')):
        if g=='route': continue
        if n in U: U[n][4].append(f)
        else: U[n]=[d,n,'unit',m,[f],0]; jobs.append(U[n])
    with Pool(2) as p: R=p.map(one,jobs,chunksize=4)
    er=[r for r in R if 'err' in r]; ok=[r for r in R if 'err' not in r]
    for r in ok: c=M[r['mt']] if isinstance(r['mt'],str) else r['mt']; r['rgb']=srgb(c[0]); r['fin']=[c[1],c[2]]; r['mt']=r['mt'] if isinstance(r['mt'],str) else ''
    json.dump(dict(key=d,parts=ok),open('out/%s.json'%d,'w'),separators=(',',':')); print(d,'parts',len(ok),'errors',er[:4],len(er),'invalid',[r['n'] for r in ok if r['bad']],'not read back',[r['n'] for r in ok if r['how'].startswith('NOT')],'second choice',[(r['n'],r['how']) for r in ok if r['how'] in('loose','loose drawn')],'MB',round(os.path.getsize('out/%s.json'%d)/1e6,1))
