"""meshes for the picture page: positions, normals and drawn edges, in meters."""
import sys; sys.path.insert(0, '/home/claude/cad')
from render import *
from vtk.util.numpy_support import vtk_to_numpy
import json
def run(out='scene'):
    man, blob, off = [], open(out + '.bin', 'wb'), 0
    def put(a):
        nonlocal off
        b = a.tobytes(); blob.write(b); o = off; off += len(b); return [o, a.size]
    mq = json.load(open('meta.json')).get('q') if os.path.exists('meta.json') else None; q_ = mq or (1 if 'hl1' in os.getcwd() or 'petrel' in os.getcwd() else .5)
    for pk in ('struct.pkl', 'units.pkl'):
        for n, g, m, fn in pickle.load(open(pk, 'rb')):
            s = TopoDS_Shape(); BinTools.Read_s(s, fn); big = g in ('skin',); v, f = mesh(s, (6. if big else 8.) * q_, .16 if big else .3)
            cl = vtk.vtkCleanPolyData(); cl.SetInputData(poly(v, f)); cl.ToleranceIsAbsoluteOn(); cl.SetAbsoluteTolerance(.02); nf = vtk.vtkPolyDataNormals(); nf.SetInputConnection(cl.GetOutputPort()); nf.SetFeatureAngle(30); nf.SplittingOn(); nf.ConsistencyOff(); nf.Update(); o = nf.GetOutput()
            if not o.GetNumberOfPolys(): continue
            tr = vtk_to_numpy(o.GetPolys().GetConnectivityArray()).astype(np.uint32); e = dict(n=n, g=g, m=m if isinstance(m, str) else [list(m[0]), m[1], m[2]], p=put((vtk_to_numpy(o.GetPoints().GetData()) / 1000).astype(np.float32).ravel()), N=put(vtk_to_numpy(o.GetPointData().GetNormals()).astype(np.float32).ravel()), i=put(tr))
            if g != 'route' and not n.startswith('Lettering'):
                fe = vtk.vtkFeatureEdges(); fe.SetInputConnection(cl.GetOutputPort()); fe.SetFeatureAngle(33); fe.ManifoldEdgesOff(); fe.NonManifoldEdgesOff(); fe.ColoringOff(); fe.Update(); q = fe.GetOutput()
                if q.GetNumberOfLines(): e['e'] = put((vtk_to_numpy(q.GetPoints().GetData())[vtk_to_numpy(q.GetLines().GetConnectivityArray())] / 1000).astype(np.float32).ravel())
            man.append(e)
    meta = json.load(open('meta.json')) if os.path.exists('meta.json') else {}
    MAT.update({k: (tuple(v[0]), v[1], v[2]) for k, v in meta.get('mat', {}).items()})
    json.dump(dict(size=meta.get('size'), ground=meta.get('ground'), parts=man, mat={k: [list(c), a, b] for k, (c, a, b) in MAT.items()}), open(out + '.json', 'w')); print(len(man), off / 1e6, 'MB', sum(e['i'][1] for e in man) // 3, 'triangles')
if __name__ == '__main__': run()
