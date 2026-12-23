"""slim(part): the same solid with each face carrying only its own patch of the surface, curves and surfaces refit within
a tolerance; the smallest valid result wins. step_text(): STEP text without duplicate parameter curves, 0.1 micron rounding."""
import sys,os,re,gzip; sys.path[:0]=['/home/claude/cad/lib','/home/claude/cad']
from lite import *
from OCP.BRep import BRep_Tool, BRep_Builder
from OCP.TopExp import TopExp_Explorer, TopExp
from OCP.TopAbs import TopAbs_EDGE, TopAbs_FACE
from OCP.TopoDS import TopoDS
from OCP.TopLoc import TopLoc_Location
from OCP.Geom import Geom_BSplineSurface, Geom_BSplineCurve
from OCP.BRepTools import BRepTools
from OCP.BRepBuilderAPI import BRepBuilderAPI_Copy, BRepBuilderAPI_NurbsConvert
from OCP.STEPControl import STEPControl_Writer, STEPControl_AsIs, STEPControl_Controller
from OCP.Interface import Interface_Static as IS
STEPControl_Controller.Init_s(); IS.SetIVal_s('write.surfacecurve.mode',0)
R=re.compile(r"-?\d+\.\d{4,}(?:E[-+]?\d+)?")
def _n(m,d=4): v=('%.*f'%(d,float(m.group(0)))).rstrip('0'); return '0.' if v in('-0.','0.') else v
def step_text(s):
    f='/tmp/st%d.stp'%os.getpid(); w=STEPControl_Writer(); w.Transfer(s,STEPControl_AsIs); w.Write(f); t=open(f).read(); i=t.index('DATA;'); t=t[i+5:t.rindex('ENDSEC;')]
    t=re.sub(r"\n\s+"," ",t); t=re.sub(r'\s*([=,()])\s*',r'\1',t); o=[]
    for l in t.split('\n'):
        l=l.strip()
        if not l: continue
        if 'CARTESIAN_POINT' in l: l=R.sub(_n,l)
        elif 'DIRECTION' in l or 'KNOTS' in l: l=R.sub(lambda m:_n(m,7),l)
        elif 'UNCERTAINTY' not in l: l=R.sub(lambda m:_n(m,6),l)
        o.append(l)
    return '\n'.join(o)
def segment(s):
    s=BRepBuilderAPI_Copy(s,True,False).Shape(); B=BRep_Builder(); e=TopExp_Explorer(s,TopAbs_FACE); done=[]
    while e.More():
        f=TopoDS.Face_s(e.Current()); e.Next()
        if any(f.IsSame(g) for g in done): continue
        done.append(f); L=TopLoc_Location(); S=BRep_Tool.Surface_s(f,L)
        if not isinstance(S,Geom_BSplineSurface): continue
        r=BRepTools.UVBounds_s(f); u0,u1,v0,v1=r if r else (None,)*4; U0,U1,V0,V1=S.Bounds(); du,dv=(U1-U0)*.004,(V1-V0)*.004
        a,b,c,d=max(U0,u0-du),min(U1,u1+du),max(V0,v0-dv),min(V1,v1+dv)
        if (b-a)*(d-c)>.8*(U1-U0)*(V1-V0) or S.IsUPeriodic() or S.IsVPeriodic(): continue
        N=S.Copy(); N.Segment(a,b,c,d,1e-9,1e-9)
        if N.NbUPoles()*N.NbVPoles()>=.9*S.NbUPoles()*S.NbVPoles(): continue
        ed=TopExp_Explorer(f,TopAbs_EDGE); jobs=[]; bad=False; seen=[]
        while ed.More():
            E_=TopoDS.Edge_s(ed.Current()); ed.Next()
            if any(E_.IsSame(q) for q in seen): bad=True; break      # a seam: left alone
            seen.append(E_); c2=BRep_Tool.CurveOnSurface_s(E_,f,0.,0.); 
            if c2 is None: bad=True; break
            jobs.append((E_,c2,BRep_Tool.Tolerance_s(E_)))
        if bad: continue
        B.UpdateFace(f,N,L,BRep_Tool.Tolerance_s(f))
        for E_,c2,t in jobs:
            r=BRep_Tool.Range_s(E_,0.,0.) if False else None; B.UpdateEdge(E_,c2,N,L,t)
    return s
def slim(s):
    n=lambda q:len(solids(q)); v0,n0=volume(s),n(s); ok=lambda q:BRepCheck_Analyzer(q).IsValid() and n(q)==n0 and abs(volume(q)-v0)<max(.003*abs(v0),1); c=[(len(step_text(s)),'drawn',s)]
    try:
        g=segment(s)
        if ok(g): c.append((len(step_text(g)),'segment',g))
        else: g=s
    except Exception as x: g=s
    for src in ([g,s] if g is not s else [s]):
        q,t=lite(src)
        if t and ok(q): c.append((len(step_text(q)),'fit %.1f'%t,q)); break
    return min(c,key=lambda r:r[0])
if __name__=='__main__':
    d=sys.argv[1]; W=sys.argv[2:]; tot=z=0; from collections import Counter; K=Counter(); t0=time.time()
    for n,g,m,f in pickle.load(open(d+'/struct.pkl','rb')):
        if W and n not in W: continue
        s=TopoDS_Shape(); BinTools.Read_s(s,d+'/'+f); k,how,q=slim(s); K[how]+=1; tot+=k; t=step_text(q); gz=len(gzip.compress(t.encode())); z+=gz
        if k>300000 or W: print('P',n,len(step_text(s))//1000,'->',k//1000,how,'gz',gz//1000,flush=True)
    print('SUM',d,tot//1000,'KB gz',z//1000,K,round(time.time()-t0))
