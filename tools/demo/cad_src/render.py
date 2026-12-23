import sys, pickle, os; sys.path.insert(0, '/home/claude/cad')
from cadkit import *
from OCP.BinTools import BinTools
from OCP.TopoDS import TopoDS_Shape
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopLoc import TopLoc_Location
import vtk
from vtk.util.numpy_support import numpy_to_vtk, numpy_to_vtkIdTypeArray
MAT = dict(white=((.93, .94, .95), .05, .32), wing=((.70, .73, .77), .25, .42), gray=((.60, .64, .69), .25, .45), belly=((.62, .66, .71), .15, .42), green=((.035, .30, .17), .1, .28), metal=((.80, .82, .85), .95, .24), dark=((.16, .17, .19), .6, .4), hot=((.42, .36, .31), .9, .38), fan=((.32, .34, .38), .9, .3), glass=((.025, .04, .06), .3, .08), door=((.90, .91, .93), .05, .32), primer=((.55, .63, .45), .1, .6), floor=((.40, .42, .45), .1, .7), rubber=((.035, .035, .04), 0, .75), steel=((.72, .74, .77), .9, .3))
def mesh(s, d=12.0, a=.22):
    BRepMesh_IncrementalMesh(s, d, False, a, True); V, F = [], []; n = 0
    e = TopExp_Explorer(s, TopAbs_FACE)
    while e.More():
        f = TopoDS.Face_s(e.Current()); e.Next(); L = TopLoc_Location(); t = BRep_Tool.Triangulation_s(f, L)
        if t is None: continue
        T = L.Transformation(); k = t.NbNodes(); p = np.empty((k, 3))
        for i in range(1, k + 1): q = t.Node(i).Transformed(T); p[i - 1] = (q.X(), q.Y(), q.Z())
        r = np.array([t.Triangle(i).Get() for i in range(1, t.NbTriangles() + 1)]) - 1
        if f.Orientation() == TopAbs_REVERSED: r = r[:, ::-1]
        V.append(p); F.append(r + n); n += k
    return np.vstack(V), np.vstack(F)
def poly(v, f):
    pd = vtk.vtkPolyData(); p = vtk.vtkPoints(); p.SetData(numpy_to_vtk(v, deep=1)); pd.SetPoints(p)
    c = vtk.vtkCellArray(); a = np.hstack([np.full((len(f), 1), 3), f]).astype(np.int64).ravel(); c.SetCells(len(f), numpy_to_vtkIdTypeArray(a, deep=1)); pd.SetPolys(c); return pd
def load(d='brep', skip=()):
    out = []
    for n, g, m, fn in pickle.load(open('struct.pkl', 'rb')):
        if g in skip: continue
        s = TopoDS_Shape(); BinTools.Read_s(s, fn); v, f = mesh(s); out.append((n, g, m, v, f))
    return out
def scene(meshes, size=(2000, 1125), op=None, edges=True, ground=True):
    r = vtk.vtkRenderer(); r.SetBackground(.80, .85, .91); r.SetBackground2(.97, .98, .99); r.GradientBackgroundOn(); w = vtk.vtkRenderWindow(); w.SetOffScreenRendering(1); w.SetMultiSamples(8); w.SetSize(*size); w.AddRenderer(r)
    # a soft studio sky for reflections
    im = vtk.vtkImageData(); W_, H_ = 512, 256; im.SetDimensions(W_, H_, 1); yy = np.linspace(-1, 1, H_)[:, None] * np.ones((1, W_)); xx = np.linspace(0, 2 * np.pi, W_)[None, :] * np.ones((H_, 1))
    L = np.where(yy > 0, .75 + .5 * yy, .42 + .25 * (yy + 1)); L += 2.5 * np.exp(-((yy - .55) / .12)**2) * (np.cos(xx * 2) > .3); arr = np.stack([L * .97, L * .99, L * 1.03], -1).astype(np.float32).reshape(-1, 3); im.GetPointData().SetScalars(numpy_to_vtk(arr, deep=1))
    tx = vtk.vtkTexture(); tx.SetInputData(im); tx.SetColorModeToDirectScalars(); tx.MipmapOn(); tx.InterpolateOn(); r.UseImageBasedLightingOn(); r.SetEnvironmentTexture(tx, False); r.SetEnvironmentUp(0, 0, 1); r.SetEnvironmentRight(0, 1, 0)
    for pos, k in (((-60000, -90000, 120000), 1.1), ((120000, 60000, 60000), .35)):
        l = vtk.vtkLight(); l.SetPosition(*pos); l.SetFocalPoint(50000, 0, 6000); l.SetIntensity(k); l.SetLightTypeToSceneLight(); r.AddLight(l)
    for n, g, m, v, f in meshes:
        o = 1 if op is None else op(n, g, m)
        if not o: continue
        c, me, ro = MAT[m] if isinstance(m, str) else m; pd = poly(v, f); cl = vtk.vtkCleanPolyData(); cl.SetInputData(pd); cl.SetTolerance(1e-7); nf = vtk.vtkPolyDataNormals(); nf.SetInputConnection(cl.GetOutputPort()); nf.SetFeatureAngle(32); nf.SplittingOn()
        mp = vtk.vtkPolyDataMapper(); mp.SetInputConnection(nf.GetOutputPort()); mp.ScalarVisibilityOff(); a = vtk.vtkActor(); a.SetMapper(mp); p = a.GetProperty(); p.SetInterpolationToPBR(); p.SetColor(*c); p.SetMetallic(me); p.SetRoughness(ro); p.SetOpacity(o); r.AddActor(a)
        if edges and o == 1 and g != 'route':
            fe = vtk.vtkFeatureEdges(); fe.SetInputConnection(cl.GetOutputPort()); fe.SetFeatureAngle(38); fe.BoundaryEdgesOn(); fe.ManifoldEdgesOff(); fe.NonManifoldEdgesOff(); fe.ColoringOff(); em = vtk.vtkPolyDataMapper(); em.SetInputConnection(fe.GetOutputPort()); em.ScalarVisibilityOff(); em.SetResolveCoincidentTopologyToPolygonOffset(); ea = vtk.vtkActor(); ea.SetMapper(em); ea.GetProperty().SetColor(.12, .14, .17); ea.GetProperty().SetLineWidth(1.1); ea.GetProperty().SetOpacity(.55); ea.GetProperty().LightingOff(); r.AddActor(ea)
    if ground:
        q = vtk.vtkDiskSource(); q.SetOuterRadius(300000); q.SetInnerRadius(0); q.SetCircumferentialResolution(80); gm = vtk.vtkPolyDataMapper(); gm.SetInputConnection(q.GetOutputPort()); ga = vtk.vtkActor(); ga.SetMapper(gm); ga.SetPosition(54000, 0, -5); ga.GetProperty().SetColor(.80, .83, .87); ga.GetProperty().SetInterpolationToPBR(); ga.GetProperty().SetRoughness(.85); r.AddActor(ga)
    if any((op or (lambda *a: 1))(n, g, m) not in (0, 1) for n, g, m, _, _ in meshes): r.SetUseDepthPeeling(1); r.SetMaximumNumberOfPeels(12); w.SetAlphaBitPlanes(1); w.SetMultiSamples(0)
    else:
        b = vtk.vtkRenderStepsPass(); ss = vtk.vtkSSAOPass(); ss.SetRadius(3500); ss.SetBias(60); ss.SetKernelSize(96); ss.BlurOn(); ss.SetDelegatePass(b); aa = vtk.vtkSSAAPass(); aa.SetDelegatePass(ss); r.SetPass(aa)
    return r, w
def shot(r, w, pos, foc, ang, fn):
    c = r.GetActiveCamera(); c.SetPosition(*pos); c.SetFocalPoint(*foc); c.SetViewUp(0, 0, 1); c.SetViewAngle(ang); r.ResetCameraClippingRange(); w.Render(); g = vtk.vtkWindowToImageFilter(); g.SetInput(w); g.ReadFrontBufferOff(); g.Update(); o = vtk.vtkPNGWriter(); o.SetFileName(fn); o.SetInputConnection(g.GetOutputPort()); o.Write()
