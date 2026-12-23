"""Shared solid modelling helpers on OpenCascade (all lengths mm)."""
import math, numpy as np
from scipy.interpolate import PchipInterpolator
from OCP.gp import gp_Pnt, gp_Dir, gp_Vec, gp_Ax1, gp_Ax2, gp_Trsf, gp_Pln, gp_Circ
from OCP.TColgp import TColgp_Array2OfPnt, TColgp_HArray1OfPnt
from OCP.GeomAPI import GeomAPI_PointsToBSplineSurface, GeomAPI_Interpolate
from OCP.GeomAbs import GeomAbs_C2
from OCP.Approx import Approx_IsoParametric
from OCP.BRepBuilderAPI import *
from OCP.BRepPrimAPI import *
from OCP.BRepAlgoAPI import BRepAlgoAPI_Cut, BRepAlgoAPI_Fuse, BRepAlgoAPI_Common
from OCP.BRepOffsetAPI import BRepOffsetAPI_ThruSections, BRepOffsetAPI_MakePipe
from OCP.TopTools import TopTools_ListOfShape
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import *
from OCP.TopoDS import TopoDS, TopoDS_Compound
from OCP.BRep import BRep_Builder, BRep_Tool
from OCP.BRepLib import BRepLib
from OCP.BRepAdaptor import BRepAdaptor_Curve
from OCP.BRepClass3d import BRepClass3d_SolidClassifier
from OCP.GProp import GProp_GProps
from OCP.BRepGProp import BRepGProp
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
P = lambda p: gp_Pnt(float(p[0]), float(p[1]), float(p[2]))
def _ls(ss):
    l = TopTools_ListOfShape()
    for s in ss: l.Append(s)
    return l
def _bool(cls, a, b, fuzzy=0.0):
    a = a if isinstance(a, (list, tuple)) else [a]; b = b if isinstance(b, (list, tuple)) else [b]
    op = cls(); op.SetArguments(_ls(a)); op.SetTools(_ls(b)); op.SetRunParallel(True)
    if fuzzy: op.SetFuzzyValue(fuzzy)
    op.Build()
    if not op.IsDone(): raise RuntimeError('boolean failed')
    return op.Shape()
cut = lambda a, b, f=0.0: _bool(BRepAlgoAPI_Cut, a, b, f)
fuse = lambda a, b, f=0.0: _bool(BRepAlgoAPI_Fuse, a, b, f)
common = lambda a, b, f=0.0: _bool(BRepAlgoAPI_Common, a, b, f)
def solids(s):
    e = TopExp_Explorer(s, TopAbs_SOLID); r = []
    while e.More(): r.append(TopoDS.Solid_s(e.Current())); e.Next()
    return r
def compound(ss):
    c = TopoDS_Compound(); b = BRep_Builder(); b.MakeCompound(c)
    for s in ss: b.Add(c, s)
    return c
def volume(s):
    g = GProp_GProps(); BRepGProp.VolumeProperties_s(s, g); return g.Mass()
def centroid(s):
    g = GProp_GProps(); BRepGProp.VolumeProperties_s(s, g); c = g.CentreOfMass(); return (c.X(), c.Y(), c.Z())
def bbox(s):
    b = Bnd_Box(); BRepBndLib.AddOptimal_s(s, b, False, False); return b.Get()
valid = lambda s: BRepCheck_Analyzer(s).IsValid()
def orient(s):
    s = TopoDS.Solid_s(s); BRepLib.OrientClosedSolid_s(s); return s
def surf_solid(grid, plane=True, capn=((1, 0, 0), (1, 0, 0)), iso=False):
    """grid[u][v] of points, v closed (first = last), an even count round: two smooth halves that share their edges, two caps."""
    nu, nv = len(grid), len(grid[0]) - 1; h = nv // 2; faces = []; srfs = []
    for rng in (list(range(0, h + 1)), list(range(h, nv)) + [0]):
        A = TColgp_Array2OfPnt(1, nu, 1, len(rng))
        for i in range(nu):
            for j, k in enumerate(rng): A.SetValue(i + 1, j + 1, P(grid[i][k]))
        api = GeomAPI_PointsToBSplineSurface(); api.Interpolate(A, Approx_IsoParametric) if iso else api.Interpolate(A); srf = api.Surface(); srfs.append(srf); faces.append(BRepBuilderAPI_MakeFace(srf, 1e-3).Face())
    b0, b1 = srfs[0].Bounds(), srfs[1].Bounds(); caps = []
    for k in (0, 1):
        w = BRepBuilderAPI_MakeWire(BRepBuilderAPI_MakeEdge(srfs[0].UIso(b0[k])).Edge(), BRepBuilderAPI_MakeEdge(srfs[1].UIso(b1[k])).Edge())
        q0 = srfs[0].Value(b0[k], b0[2]); mk = BRepBuilderAPI_MakeFace(gp_Pln(q0, gp_Dir(*map(float, capn[k]))), w.Wire(), True)
        if not mk.IsDone(): raise RuntimeError('cap')
        caps.append(mk.Face())
    for tol in (.5, .05, .005, 2.0, .2, .1, .02, .01, .001, 1.0):
        sew = BRepBuilderAPI_Sewing(tol)
        for f in faces + caps: sew.Add(f)
        sew.Perform(); sh = TopExp_Explorer(sew.SewedShape(), TopAbs_SHELL)
        if sh.More() and not sew.NbFreeEdges(): return orient(BRepBuilderAPI_MakeSolid(TopoDS.Shell_s(sh.Current())).Solid())
    raise RuntimeError('open shell, %d free edges' % sew.NbFreeEdges())
def spline_edge(pts):
    h = TColgp_HArray1OfPnt(1, len(pts))
    for i, p in enumerate(pts): h.SetValue(i + 1, P(p))
    it = GeomAPI_Interpolate(h, False, 1e-3); it.Perform(); return BRepBuilderAPI_MakeEdge(it.Curve()).Edge()
def poly_wire(pts):
    m = BRepBuilderAPI_MakePolygon()
    for p in pts: m.Add(P(p))
    m.Close(); return m.Wire()
def prism(pts, vec): return BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(poly_wire(pts), True).Face(), gp_Vec(*map(float, vec))).Shape()
def box(a, b): return BRepPrimAPI_MakeBox(P([min(a[i], b[i]) for i in range(3)]), P([max(a[i], b[i]) for i in range(3)])).Shape()
def cyl(o, d, r, L): return BRepPrimAPI_MakeCylinder(gp_Ax2(P(o), gp_Dir(*map(float, d))), float(r), float(L)).Shape()
def sphere(o, r): return BRepPrimAPI_MakeSphere(P(o), float(r)).Shape()
def rod(a, b, r):
    a, b = np.array(a, float), np.array(b, float); d = b - a; return cyl(a, d, r, np.linalg.norm(d))
def revolve(prof, o=(0, 0, 0), smooth=()):
    """prof: [(x, r)...] closed outline in the x-r plane, turned about the x axis through o. smooth: index runs splined."""
    pt = [(o[0] + x, o[1], o[2] + r) for x, r in prof]; n = len(pt); w = BRepBuilderAPI_MakeWire(); i = 0
    runs = {a: b for a, b in smooth}
    while i < n:
        j = runs.get(i)
        if j: w.Add(spline_edge(pt[i:j + 1])); i = j
        else:
            a, b = pt[i], pt[(i + 1) % n]
            if max(abs(a[k] - b[k]) for k in range(3)) > 1e-6: w.Add(BRepBuilderAPI_MakeEdge(P(a), P(b)).Edge())
            i += 1
    f = BRepBuilderAPI_MakeFace(w.Wire(), True).Face()
    return orient(solids(BRepPrimAPI_MakeRevol(f, gp_Ax1(P(o), gp_Dir(1, 0, 0))).Shape())[0])
def naca(tc, n=26, te=0.004, camber=0.0):
    """(x, zu, zl) on the unit chord, cosine spaced."""
    b = np.linspace(0, math.pi, n); x = (1 - np.cos(b)) / 2
    t = 5 * tc * (0.2969 * np.sqrt(x) - 0.1260 * x - 0.3516 * x**2 + 0.2843 * x**3 - 0.1036 * x**4) + te / 2 * x
    c = camber * 4 * x * (1 - x) * (1 + 0.4 * (x - .5)); return x, c + t, c - t
def foil_wire(le, chord, tc, up, camber=0.0, inset=0.0):
    """airfoil wire: le point, chord along +x, thickness along `up` ('y' or 'z')."""
    x, zu, zl = naca(tc, camber=camber); 
    if inset:
        # an offset outline: shorter chord, thinner by the inset on each side
        c2 = chord - inset * 5; s = max(0.2, 1 - 2 * inset / (tc * chord)); le = (le[0] + inset * 2, le[1], le[2]); zm = (zu + zl) / 2; h = (zu - zl) / 2 * s
        zu, zl = zm + h, zm - h; zu, zl = zu * chord / c2, zl * chord / c2; chord = c2
    f = (lambda a, b: (le[0] + a * chord, le[1], le[2] + b * chord)) if up == 'z' else (lambda a, b: (le[0] + a * chord, le[1] + b * chord, le[2]))
    U = [f(a, b) for a, b in zip(x, zu)]; Lo = [f(a, b) for a, b in zip(x, zl)]
    pts = U[::-1] + Lo[1:]
    w = BRepBuilderAPI_MakeWire(spline_edge(pts), BRepBuilderAPI_MakeEdge(P(Lo[-1]), P(U[-1])).Edge()); return w.Wire()
def loft(wires, ruled=True):
    t = BRepOffsetAPI_ThruSections(True, ruled, 1e-3); t.CheckCompatibility(False)
    for w in wires: t.AddWire(w)
    t.Build(); return orient(solids(t.Shape())[0])
def mirror_y(s):
    t = gp_Trsf(); t.SetMirror(gp_Ax2(gp_Pnt(0, 0, 0), gp_Dir(0, 1, 0))); r = BRepBuilderAPI_Transform(s, t, True).Shape(); return r
def move(s, v):
    t = gp_Trsf(); t.SetTranslation(gp_Vec(*map(float, v))); return BRepBuilderAPI_Transform(s, t, True).Shape()
def rotx(s, deg, o=(0, 0, 0)):
    t = gp_Trsf(); t.SetRotation(gp_Ax1(P(o), gp_Dir(1, 0, 0)), math.radians(deg)); return BRepBuilderAPI_Transform(s, t, True).Shape()
def inside(solid, pts, tol=1.0):
    c = BRepClass3d_SolidClassifier(solid); r = []
    for p in pts: c.Perform(P(p), tol); r.append(c.State() in (TopAbs_IN, TopAbs_ON))
    return r
def pipe(pts, r):
    e = spline_edge(pts); d = np.array(pts[1], float) - np.array(pts[0], float)
    c = BRepBuilderAPI_MakeFace(BRepBuilderAPI_MakeWire(BRepBuilderAPI_MakeEdge(gp_Circ(gp_Ax2(P(pts[0]), gp_Dir(*d)), r)).Edge()).Wire(), True).Face()
    return BRepOffsetAPI_MakePipe(BRepBuilderAPI_MakeWire(e).Wire(), c).Shape()

from OCP.ShapeFix import ShapeFix_Shape
def fixed(s):
    if valid(s): return s
    f = ShapeFix_Shape(s); f.Perform(); return f.Shape()
