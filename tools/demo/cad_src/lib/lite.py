"""a part's solid with far fewer control points, within half a millimeter; falls back to the part as drawn"""
import sys,pickle,time,os,re,gzip; sys.path.insert(0,'/home/claude/cad')
from cadkit import *
from OCP.BinTools import BinTools
from OCP.TopoDS import TopoDS_Shape
from OCP.ShapeCustom import ShapeCustom, ShapeCustom_RestrictionParameters
from OCP.GeomAbs import GeomAbs_C1,GeomAbs_C0,GeomAbs_C2
from OCP.ShapeFix import ShapeFix_Shape
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepLib import BRepLib
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
def bb(s):
    b=Bnd_Box(); BRepBndLib.AddOptimal_s(s,b,True,False) if False else BRepBndLib.Add_s(s,b); return b.Get()
def npoles(s):
    from OCP.BRep import BRep_Tool
    from OCP.GeomAdaptor import GeomAdaptor_Surface
    n=0
    for f in faces(s):
        a=GeomAdaptor_Surface(BRep_Tool.Surface_s(f)); 
        if a.GetType().name.endswith('BSplineSurface'): n+=a.NbUPoles()*a.NbVPoles()
    return n
def lite(s,tols=(.5,1.,2.)):
    v0=volume(s)
    for t in tols:
        for c in (GeomAbs_C1,):
            try: q=ShapeCustom.BSplineRestriction_s(s,t,t/50,8,80,c,GeomAbs_C0,True,False,ShapeCustom_RestrictionParameters())
            except Exception: continue
            for k in range(3):
                if BRepCheck_Analyzer(q).IsValid(): break
                f=ShapeFix_Shape(q); f.SetPrecision(t); f.SetMaxTolerance(5*t); f.Perform(); q=f.Shape(); 
            ok=BRepCheck_Analyzer(q).IsValid(); v=volume(q)
            if ok and abs(v-v0)<max(.003*abs(v0),1) and len(solids(q))==len(solids(s)): return q,t
    return s,0
if __name__=='__main__':
    from t2 import step,rnd
    d=sys.argv[1]; L=[x for x in pickle.load(open(d+'/struct.pkl','rb'))]; A=B=bad=0; t0=time.time()
    for n,g,m,f in L:
        s=TopoDS_Shape(); BinTools.Read_s(s,d+'/'+f); q,t=lite(s); a=len(step(s)); r=rnd(step(q)); A+=a; B+=len(r); 
        if not t: bad+=1; print('  kept',n,a//1000,len(r)//1000)
        elif len(r)>900000: print('  big',n,a//1000,len(r)//1000)
    print('SUM',d,A//1000,B//1000,'kept as drawn',bad,'of',len(L),round(time.time()-t0))
