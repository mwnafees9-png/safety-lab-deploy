import sys, json; sys.path.insert(0, '/home/claude/cad')
from acft import *
A = Aircraft('petrel'); D = json.load(open('/home/claude/cad/petrel/data.json')); HALF, CB = 29, 12.5
_ln = PchipInterpolator([0, 1, 2.5, 5, 7, 9, 10.8, 12.5], [0, .30, 1.05, 2.35, 3.45, 4.75, 6.9, 10.0])
_le = lambda a: np.where(a <= CB, _ln(np.minimum(a, CB)), 10 + 7 * (a - CB) / (HALF - CB)); _te = lambda a: np.where(a <= 5, 32, np.where(a <= CB, 32 - 3.5 * (a - 5) / (CB - 5), 28.5 - 7.5 * (a - CB) / (HALF - CB))); _tk = lambda a: np.where(a <= CB, 5.4 - 1.6 * (a / CB), np.where(a <= 15, 3.8 - 2.2 * (a - CB) / (15 - CB), 1.6 - 1.1 * (a - 15) / (HALF - 15)))
u_ = np.linspace(-2.5, 2.5, 41); g_ = np.exp(-u_**2 / 2); g_ /= g_.sum()
sm = lambda f, y, w: float((f(np.abs(y + u_ * w)) * g_).sum())     # the demo's own planform with its corners rounded
xLE = lambda y: sm(_le, y, .55) - sm(_le, 0, .55) * max(0, 1 - (y / 3)**2)**2; xTE = lambda y: sm(_te, y, .7); TK = lambda y: sm(_tk, y, .9)
def full(y): t = min(1, max(0, (abs(y) - 9.5) / 5.0)); return 1 - t * t * (3 - 2 * t)       # 1 on the centerbody, 0 on the wing
def kf(s, y):   # upper face
    s = np.maximum(0, np.asarray(s, float)); a = np.sqrt(s) * (1 - s) / .385; b = s**.42 * np.maximum(0, 1 - s**3.2) / .80; f = .62 * full(y); return a * (1 - f) + b * f * .93
def kl(s, y):   # lower face, a flat full belly on the centerbody
    s = np.maximum(0, np.asarray(s, float)); a = np.sqrt(s) * (1 - s) / .385; b = np.maximum(0, 1 - (1 - np.minimum(s / .2, 1))**2.2)**.6 * (1 - np.maximum(0, (s - .66) / .34)**1.8); f = .85 * full(y); return a * (1 - f) + b * f
ZM = lambda y: 4.0 + .1 * (1 - full(y)); TE = .025
def surf(x, y):
    a, b = xLE(y), xTE(y); s = (x - a) / (b - a)
    if s <= 0 or s >= 1: return 4.0, 4.0
    t = TK(y); return ZM(y) - .48 * t * float(kl(s, y)), ZM(y) + .52 * t * float(kf(s, y))
N = 36; S_ = (1 - np.cos(np.linspace(0, math.pi, N + 1))) / 2
def ring(y, ins=0.0, z0=None, n=(0, 1), a=None, b=None, t=None):
    a, b, t = xLE(y) if a is None else a, xTE(y) if b is None else b, TK(y) if t is None else t; z0 = ZM(y) if z0 is None else z0; te = TE * S_ * np.sqrt(np.maximum(0, 1 - S_**40)); zu, zl = .52 * t * kf(S_, y) + te, .48 * t * kl(S_, y) + te; xs = a + (b - a) * S_
    if ins:
        zu, zl = zu - ins, zl - ins
        if ins > 0:
            fx = np.linspace(a, b, 4000); fs = (fx - a) / (b - a); fu, fl = .52 * t * kf(fs, y) - ins, .48 * t * kl(fs, y) - ins; ok = (fu > .012) & (fl > .012); i0, i1 = np.argmax(ok), len(fx) - 1 - np.argmax(ok[::-1]); xx = fx[i0] + (fx[i1] - fx[i0]) * S_; w = np.sqrt(np.maximum(0, 1 - np.maximum(0, 1 - np.minimum(S_, 1 - S_) / .02)**2)); zu, zl = np.interp(xx, fx, fu) * w, np.interp(xx, fx, fl) * w; xs = xx
    f = lambda x, d: (x * M, (y - n[0] * d) * M, (z0 + n[1] * d) * M); up = [f(x, d) for x, d in zip(xs, zu)][::-1]; lo = [f(x, -d) for x, d in zip(xs, zl)][1:-1]; r = up + lo; return r + [r[0]]
from OCP.BRepFill import BRepFill
def shell(y, up, ins=.035):   # one skin at one station: its outer face and its inner face, leading to trailing edge
    a, b, t = xLE(y), xTE(y), TK(y); h = lambda q: (.52 * t * kf(q, y) if up else .48 * t * kl(q, y)) + TE * q; z = h(S_); xs = a + (b - a) * S_; g = 1 if up else -1; z0 = ZM(y)
    fs = np.linspace(.5, 1, 3000); x1 = a + (b - a) * fs[np.argmax(h(fs) < .055)]; xi = a + ins + (x1 - a - ins) * S_; q = h((xi - a) / (b - a)) - ins
    return [[(x * M, y * M, (z0 + g * d) * M) for x, d in zip(xx, zz)] for xx, zz in ((xs, z), (xi, q))]
def shell_solid(st, up):
    g = [shell(y, up) for y in st]; sf = []
    for k in (0, 1):
        A_ = TColgp_Array2OfPnt(1, len(st), 1, N + 1)
        for i in range(len(st)):
            for j in range(N + 1): A_.SetValue(i + 1, j + 1, P(g[i][k][j]))
        api = GeomAPI_PointsToBSplineSurface(); api.Interpolate(A_, Approx_IsoParametric); sf.append(api.Surface())
    E_ = lambda c: BRepBuilderAPI_MakeEdge(c).Edge(); B = [q.Bounds() for q in sf]; fc = [BRepBuilderAPI_MakeFace(q, 1e-3).Face() for q in sf]
    for j in (2, 3): fc.append(BRepFill.Face_s(E_(sf[0].VIso(B[0][j])), E_(sf[1].VIso(B[1][j]))))
    for i in (0, 1):
        c = [sf[k].UIso(B[k][i]) for k in (0, 1)]; w = BRepBuilderAPI_MakeWire(); ln = lambda v: BRepBuilderAPI_MakeEdge(sf[0].Value(B[0][i], B[0][v]), sf[1].Value(B[1][i], B[1][v])).Edge()
        for e in (E_(c[0]), ln(3), E_(c[1]), ln(2)): w.Add(e)
        fc.append(BRepBuilderAPI_MakeFace(gp_Pln(sf[0].Value(B[0][i], B[0][2]), gp_Dir(0, 1, 0)), w.Wire(), True).Face())
    sew = BRepBuilderAPI_Sewing(.1); [sew.Add(f) for f in fc]; sew.Perform(); sh = TopExp_Explorer(sew.SewedShape(), TopAbs_SHELL); assert not sew.NbFreeEdges(), sew.NbFreeEdges(); return orient(BRepBuilderAPI_MakeSolid(TopoDS.Shell_s(sh.Current())).Solid())
ys = [0, .5, 1, 1.5, 2, 2.6, 3.2, 4, 4.8, 5.6, 6.4, 7.3, 8.2, 9.1, 10, 10.8, 11.5, 12.1, 12.7, 13.3, 13.9, 14.5, 15.2, 16, 17, 18.5, 20, 22, 24, 26, 27.2, 28]; YS = [-v for v in ys[:0:-1]] + ys
CY = ((0, 1, 0), (0, 1, 0)); OUT = surf_solid([ring(y) for y in YS], capn=CY, iso=True); A.log('outer', valid(OUT)); YI = [y for y in YS if abs(y) < 27.5]; INN = surf_solid([ring(y, .035) for y in YI], capn=CY, iso=True); IN2 = surf_solid([ring(y, .20) for y in YS if abs(y) < 25], capn=CY, iso=True); A.log('skin', valid(INN), valid(IN2))
A.env.append(OUT)
# tail cone with the auxiliary power unit
TC = Body([(28.0, 3.4, 4.9, .9), (29.5, 3.2, 5.25, 1.35), (31.0, 3.1, 5.30, 1.45), (32.5, 3.15, 5.25, 1.35), (34.0, 3.42, 5.08, 1.05), (35.2, 3.8, 4.9, .68), (36.0, 4.15, 4.75, .34)], .01, n1=1); TC.xs = list(np.linspace(28, 36, 22)); TO = TC.solid(); A.env.append(TO); ts = cut(cut(TO, TC.solid(.03, x1=35.7)), OUT); ex = cyl(m3((35.2, 0, 4.45)), (1, 0, 0), 230, 1200); ts = cut(ts, ex)
T = Skin(A, ts); [T.take('APU access door, ' + k, 'white', xz(rr(32.4, 33.9, 3.55, 4.05, .12), *y), xz(rr(32.4, 33.9, 3.55, 4.05, .12, .012), *y)) for k, y in (('right', (.2, 2)), ('left', (-2, -.2)))]; A.add('Tail cone', 'skin', 'white', T.r); A.add('APU exhaust', 'skin', 'hot', cut(cyl(m3((35.1, 0, 4.45)), (1, 0, 0), 226, 930), cyl(m3((35.05, 0, 4.45)), (1, 0, 0), 200, 1000)))
# blended winglets
P_ = [(28, 4.1, xLE(28), xTE(28), TK(28), 0), (28.45, 4.17, 17.0, 21.75, .50, 20), (28.85, 4.48, 17.6, 22.1, .44, 48), (29.1, 5.05, 18.3, 22.5, .38, 70), (29.28, 6.0, 19.2, 22.95, .32, 79), (29.42, 7.3, 20.35, 23.5, .25, 82), (29.52, 8.35, 21.35, 23.95, .18, 84), (29.545, 8.6, 21.9, 24.05, .12, 84)]
g = [ring(20.0, z0=z, n=(math.sin(math.radians(q)), math.cos(math.radians(q))), a=a, b=b, t=t) for y, z, a, b, t, q in P_]; g = [[(p[0], p[1] + (y - 20.0) * M, p[2]) for p in r] for r, (y, *_ ) in zip(g, P_)]; g[0] = ring(28); q = math.radians(84); WG = surf_solid(g, capn=((0, 1, 0), (0, math.cos(q), math.sin(q))), iso=True)
hinge = lambda z, f: float(np.interp(z, [p[1] for p in P_], [p[2] + f * (p[3] - p[2]) for p in P_])); rp = lambda g_: xz([(hinge(5.0, .68) - g_, 5.0 - g_), (hinge(5.0, 1.1), 5.0 - g_), (hinge(8.2, 1.1), 8.2 + g_), (hinge(8.2, .68) - g_, 8.2 + g_)], 27, 31)
A.both('Winglet', 'skin', 'plum', cut(WG, rp(.012))); A.both('Winglet rudder', 'skin', 'plum', common(WG, rp(0))); A.env += [WG, mirror_y(WG)]
A.log('winglets', valid(WG))
# engines on pylons over the aft deck
EY, EZ = 3.6, 8.0; o = lambda s: (0, s * EY, EZ)
cowl = [(24.5, 1.19), (24.52, 1.27), (24.7, 1.355), (25.2, 1.44), (26.2, 1.50), (27.6, 1.51), (29.0, 1.48), (30.4, 1.35), (31.5, 1.15), (31.98, 1.045), (31.98, 1.02), (31.4, 1.035), (30.2, 1.0), (28.8, 1.02), (27.6, 1.08), (26.6, 1.17), (25.6, 1.12), (24.9, 1.10), (24.6, 1.125)]
core = [(27.05, .46), (27.6, .64), (28.6, .72), (29.8, .69), (30.9, .56), (31.7, .43), (31.7, .40), (30.9, .53), (29.8, .66), (28.6, .69), (27.6, .61), (27.05, .43)]
for s, k, n in ((-1, 'left', 1), (1, 'right', 2)):
    c = rv(cowl, o(s), ((0, 9), (10, 18))); py = Surface([(4.2, 25.7, 6.3, s * EY, .11), (6.45, 25.9, 5.6, s * EY, .11), (7.25, 26.2, 4.9, s * EY, .10)], 'z').solid(); cz = cyl(m3((24, s * EY, EZ)), (1, 0, 0), 1000, 9000)
    A.add('Pylon, engine %d' % n, 'skin', 'white', cut(cut(cut(py, rv(cowl[:10] + [(31.98, 0), (24.5, 0)], o(s), ((0, 9),))), OUT), cz)); full_ = rv(cowl[:10] + [(31.98, 0), (24.5, 0)], o(s), ((0, 9),)); A.env.append(full_)
    A.add('Inlet lip, engine %d' % n, 'skin', 'metal', common(c, bx(24, 24.78, -9, 9, 5, 11))); A.add('Fan cowl, engine %d' % n, 'skin', 'plum', common(c, bx(24.785, 28.4, -9, 9, 5, 11))); A.add('Thrust reverser sleeve, engine %d' % n, 'skin', 'white', common(c, bx(28.41, 33, -9, 9, 5, 11))); A.add('Core cowl, engine %d' % n, 'skin', 'metal', rv(core, o(s), ((0, 5), (6, 11)))); A.add('Exhaust plug, engine %d' % n, 'engine', 'hot', rv([(30.8, 0), (30.8, .30), (31.4, .31), (32.0, .17), (32.35, .01), (32.35, 0)], o(s), ((1, 4),)))
    h, b = prop((26.6, s * EY, EZ), 1.155, 20, .40, .36, 58, 26); A.add('Fan spinner, engine %d' % n, 'engine', 'dark', h); A.add('Fan blades, engine %d' % n, 'engine', 'fan', b)
    A.add('Fan guide vanes, engine %d' % n, 'engine', 'fan', compound([move(rotx(bx(27.25, 27.5, -.012, .012, .52, 1.185), 360 / 28 * i), m3((0, s * EY, EZ))) for i in range(28)]))
A.log('engines')
# the shell: first in regions, then each region cut into its parts
sp = [(-31, ZM(20)), (-15, ZM(15)), (-13.5, ZM(13.5)), (-12, ZM(12)), (-9.5, 4.0), (9.5, 4.0), (12, ZM(12)), (13.5, ZM(13.5)), (15, ZM(15)), (31, ZM(20))]; below = yz([(y, z - .012) for y, z in sp] + [(31, -1), (-31, -1)], -1, 40); above = yz([(y, z - .012) for y, z in sp] + [(31, 11), (-31, 11)], -1, 40)
def vol(q): g = GProp_GProps(); BRepGProp.VolumeProperties_s(q, g, 1e-3, False, False); return g.Mass() / 1e9
def safe(op, a, t, what=''):   # a boolean whose result is checked by volume, with a small tolerance tried where the first fails
    va = vol(a)
    for f in (0, .01, .1, .5, 1.5):
        try: c, r = common(a, t, f), cut(a, t, f)
        except Exception: continue
        vc, vr = vol(c), vol(r)
        if abs(vc + vr - va) < .08 * va + 1e-5 and vc > -1e-9 and vr > -1e-9 and (vc < 1e-7 or inb(c, a, t)): return (c, r)
    print('  BOOLEAN', what, va, vc, vr, flush=True); return (c, r)
REG = {}
def inb(c, *o): b = bbox(c); return all(b[i] > q[i] - 3 and b[i + 3] < q[i + 3] + 3 for q in map(bbox, o) for i in range(3))
for nm, a_, b_ in (('Centerbody, middle', -2.6, 2.6), ('Centerbody, inner', 2.604, 7.8), ('Centerbody, outer', 7.804, 12.5), ('Wing root', 12.504, 15), ('Outer wing, inner panel', 15.004, 21.35), ('Outer wing, outer panel', 21.354, 28)):
    st_ = [a_] + [y for y in YS if a_ + .2 < y < b_ - .2] + [b_]
    for u in 'ul': REG[nm, u] = shell_solid(st_, u == 'u')
A.log('regions', {k: (round(vol(v), 2), valid(v)) for k, v in REG.items()})
bb = {k: bbox(v) for k, v in REG.items()}
hit = lambda a, b: all(a[i] < b[i + 3] and b[i] < a[i + 3] for i in range(3))
MID = 'Centerbody, middle'
class KK:   # openings are cut on the right side and mirrored; the middle strip is cut on both sides
    def cutr(s, k, t, sym):
        old = REG[k]; REG[k] = safe(0, old, t, 'cut ' + k[0])[1]; v0, v1 = vol(common(old, t)), vol(old) - vol(REG[k])
        if k[0] != MID or sym:
            for d in ((.7, 1.3, .2), (-1.1, 3.7, .4), (2.3, -4.1, .9), (3.1, 6.3, -.7), (5.2, -7.7, 1.9)):
                left = vol(common(REG[k], move(t, (0, 0, .05)))); 
                if left < 2e-4: break
                print('   recut', k, round(left, 5), flush=True); REG[k] = cut(old, move(t, d))
        if k[0] == MID and not sym: REG[k] = safe(0, REG[k], mirror_y(t), 'cut ' + k[0])[1]
    def drop(s, t, sym=False):
        for q in (t if isinstance(t, list) else [t]):
            for k in REG:
                if hit(bbox(q), bb[k]): s.cutr(k, q, sym)
    def take(s, n, mat, t, clear=None, only='ul', sym=False):
        b, out, t0 = bbox(t), [], time.time()
        for k in REG:
            if k[1] in only and hit(b, bb[k]):
                for f in (0, .02, .2, 1.0):
                    c = common(REG[k], t, f)
                    if solids(c): break
                if not solids(c):
                    for d in ((.7, 1.3, .2), (-1.1, 3.7, .4), (2.3, -4.1, .9)):
                        c = common(REG[k], move(t, d))
                        if solids(c): t = move(t, d); clear = None if clear is None else move(clear, d); print('   nudged', n, k); break
                if not solids(c): continue
                if not inb(c, REG[k], t): print('  BAD', n, k, flush=True)
                out += solids(c); s.cutr(k, t if clear is None else clear, sym)
        (A.add if sym else A.both)(n, 'skin', mat, compound(out)); A.log('   ', n, len(out), round(time.time() - t0, 1))
K = KK(); K.drop(TO, sym=True); K.drop(bx(5.9, 8.2, -.62, .62, .5, 2.4), sym=True); K.drop(bx(16.6, 20.4, 6.35, 8.75, .5, 2.75))
pn = lambda a, b, f0, f1, g_, s: xy([(xLE(a) + f0 * (xTE(a) - xLE(a)) - (g_ if f0 > .3 else 0), s * (a - g_)), (xLE(a) + f1 * (xTE(a) - xLE(a)) + (g_ if f0 < .3 else 0), s * (a - g_)), (xLE(b) + f1 * (xTE(b) - xLE(b)) + (g_ if f0 < .3 else 0), s * (b + g_)), (xLE(b) + f0 * (xTE(b) - xLE(b)) - (g_ if f0 > .3 else 0), s * (b + g_))], 0, 9)
up_ = bx(-1, 40, -30, 30, 4.05, 9)
for s, k in ((1, 'right'),):
    for n, a, b, f0, f1 in (('Inboard elevon 1', 2.75, 5.1, .915, 1.05), ('Inboard elevon 2', 5.25, 7.66, .90, 1.05), ('Inboard elevon 3', 7.95, 12.3, .885, 1.05), ('Outboard elevon 1', 13.2, 17.8, .80, 1.05), ('Outboard elevon 2', 17.95, 22.6, .77, 1.05), ('Outboard elevon 3', 22.75, 27.3, .74, 1.05)): A.both(n, 'skin', 'gray', common(OUT, pn(a, b, f0, f1, 0, s))); K.drop(pn(a, b, f0, f1, .014, s))
    for i, (a, b) in enumerate(((15.6, 17.5), (17.7, 19.6), (19.8, 21.7), (21.9, 23.8))): K.take('Spoiler %d' % (i + 1), 'gray', pn(a, b, .66, .755, 0, s), pn(a, b, .66, .755, .012, s), 'u')
    for i, (a, b) in enumerate(((15.2, 18.2), (18.3, 21.3), (21.4, 24.4), (24.5, 27.5))): K.take('Leading edge high lift section %d' % (i + 1), 'metal', pn(a, b, -.05, .085, 0, s), pn(a, b, -.05, .085, .010, s))
A.log('surfaces')
fw = lambda p, x0, x1: yz(p, x0, x1)
for s, k in ((1, 'right'),):
    q = [[(.03, 5.02), (.80, 5.0), (.74, 5.62), (.03, 5.66)], [(.86, 5.0), (1.58, 4.95), (1.46, 5.55), (.80, 5.615)], [(1.64, 4.94), (2.30, 4.86), (2.12, 5.40), (1.52, 5.54)]]; K.take('Windshield', 'glass', compound([fw([(s * a, b) for a, b in p], .2, 5) for p in q]))
    K.take('Forward passenger door', 'white', fw([(s * a, b) for a, b in rr(6.55, 7.65, 3.05, 4.95, .16)], .5, 7), fw([(s * a, b) for a, b in rr(6.55, 7.65, 3.05, 4.95, .16, .014)], .5, 7))
    K.take('Cabin windows', 'glass', compound([fw([(s * a, b) for a, b in rr(y - .15, y + .15, 4.22, 4.66, .13, n=7)], .1, 9) for y in [3.0 + .52 * i for i in range(7)] + [8.2 + .52 * i for i in range(3)]]))
    K.take('Cargo door', 'white', fw([(s * a, b) for a, b in rr(10.1, 12.2, 3.12, 4.86, .16)], 3, 13), fw([(s * a, b) for a, b in rr(10.1, 12.2, 3.12, 4.86, .16, .014)], 3, 13))
    K.take('Overwing exit', 'white', xy(rr(21.9, 23.1, 6.2, 7.3, .15), 4, 9), xy(rr(21.9, 23.1, 6.2, 7.3, .15, .014), 4, 9))
K.take('Radome', 'belly', bx(-1, .95, -2.58, 2.58, 0, 9), bx(-1, .96, -2.7, 2.7, 0, 9), sym=True)
K.take('Upper surface suction panel, middle', 'white', xy(rr(9.5, 22, -2.45, 2.45, .3), 4.5, 9), xy(rr(9.5, 22, -2.45, 2.45, .3, .010), 4.5, 9), 'u', True)
for n, y0, y1 in (('inner', 2.75, 7.65),): K.take('Upper surface suction panel, ' + n, 'white', xy(rr(9.5, 21.4, y0, y1, .3), 4.5, 9), xy(rr(9.5, 21.4, y0, y1, .3, .010), 4.5, 9), 'u')
A.log('openings')
for (n, u), q in REG.items(): (A.add if n == MID else A.both)(n + (', upper skin' if u == 'u' else ', lower skin'), 'skin', 'white' if u == 'u' else 'belly', q)
OF = surf_solid([ring(y, -.004) for y in YS if abs(y) < 6], capn=CY, iso=True)
A.add('Lettering on the crown', 'skin', 'plum', compound([q for s in text('PETREL', 1.5, (12.6, -.55, 6.0), (1, 0, 0), (0, 0, 1), 2.0) for q in solids(cut(common(s, OF), OUT))]))
A.log('shell')
# structure
RG = cut(INN, IN2); A.add('Cabin floor', 'structure', 'floor', common(INN, bx(1.8, 24.3, -12.45, 12.45, 2.93, 2.99)))
for i, x in enumerate(np.arange(3.0, 30, 1.5)): A.add('Centerbody frame %02d' % (i + 1), 'structure', 'primer', common(RG, bx(x, x + .03, -12.4, 12.4, 0, 9)))
for s, k in ((1, 'right'), (-1, 'left')):
    for i, y in enumerate((12.6, 13.8, 15, 16.2, 17.4, 18.6, 20, 21, 22.2, 23.4, 24.6, 26, 27)): c = xTE(y) - xLE(y); A.add('Wing rib %02d, %s' % (i + 1, k), 'structure', 'primer', common(INN, bx(xLE(y) + .12 * c, xLE(y) + .74 * c, *sorted((s * y, s * (y + .02))), 0, 9)))
    for n, f in (('front', .14), ('center', .42), ('rear', .70)): A.add('Wing %s spar, %s' % (n, k), 'structure', 'primer', common(INN, xy([(xLE(a) + f * (xTE(a) - xLE(a)) + d, s * a) for a, d in ((12.65, 0), (12.65, .03), (27.1, .03), (27.1, 0))], 0, 9)))
for i, y in enumerate((-9, -5.4, -1.8, 1.8, 5.4, 9)): A.add('Cabin bay wall %d' % (i + 1), 'structure', 'primer', common(INN, bx(10, 22, y - .02, y + .02, 3.0, 9)) if abs(y) < 9 else common(INN, bx(8.5, 24.3, y - .02, y + .02, 3.0, 9)))
A.add('Aft pressure bulkhead', 'structure', 'primer', common(INN, bx(24.36, 24.42, -9, 9, 1, 9)))
st = []
for b in range(5):
    q = []
    for r in range(13):
        for y in (-1.27, -.76, .76, 1.27): x, yy = 10.7 + .85 * r, -7.2 + 3.6 * b + y; q += [bx(x, x + .46, yy - .22, yy + .22, 3.38, 3.52), bx(x + .42, x + .54, yy - .22, yy + .22, 3.45, 4.12)]
    A.add('Passenger seats, bay %d' % (b + 1), 'equipment', 'seat', compound(q))
A.log('structure')
# landing gear: four wheels each side, two at the nose
for s, k in ((1, 'right'), (-1, 'left')):
    a, b = zip(*[wheel((18.5 + dx, s * (7.5 - .46), .60), .60, .42) for dx in (-.78, .78)]); c = [wheel((18.5 + dx, s * 7.96, .60), .60, .42)[1] for dx in (-.78, .78)]
    A.add('Main gear inner tires, ' + k, 'gear', 'rubber', compound(a)); A.add('Main landing gear, ' + k, 'gear', 'steel', compound(list(b) + c + [rod(m3((17.55, s * 7.5, .60)), m3((19.45, s * 7.5, .60)), 105)] + [rod(m3((18.5 + dx, s * 7.0, .60)), m3((18.5 + dx, s * 8.0, .60)), 70) for dx in (-.78, .78)] + [rod(m3((18.5, s * 7.5, .60)), m3((18.5, s * 7.5, 1.75)), 95), rod(m3((18.5, s * 7.5, 1.5)), m3((18.5, s * 7.5, 2.7)), 135), rod(m3((18.4, s * 7.5, 1.6)), m3((17.0, s * 7.5, 2.55)), 60), rod(m3((18.5, s * 7.4, 1.6)), m3((18.5, s * 6.5, 2.45)), 55)]))
    A.add('Main gear doors, ' + k, 'skin', 'belly', compound([bx(16.7, 20.3, *sorted((s * 8.78, s * 8.81)), 1.25, 2.4), bx(17.6, 19.3, *sorted((s * 6.30, s * 6.33)), 1.2, 2.1)]))
gear(A, 'Nose gear', 7.0, 0, 2.35, .45, .30, twin=.52, leg=.10, x_top=6.95, brace=(6.0, 0, 2.2)); A.both('Nose gear door', 'skin', 'belly', bx(5.95, 8.15, .63, .65, .85, 1.62))
A.add('Antennas', 'skin', 'dark', compound([Surface([(6.0, x, .55, 0, .1), (7.05 if x < 20 else 6.6, x + .25, .28, 0, .1)], 'z').solid() for x in (7.4,)]))
# zones and units
A.zones = [(c, c, tuple(b)) for c, b in D['zones']]
def ov(it):   # landing gear items: put on the gear itself, in their own zone
    n, z = it['name'], it['zone']; k = int(re.search(r'-(\d+)$', it['id']).group(1)) if re.search(r'-\d+-\d+$', it['id']) else 1
    if z in ('Z-MLG-L', 'Z-MLG-R'):
        s = -1 if z.endswith('L') else 1; f = lambda x, y, zz: [x, s * y, zz]
        for p, q in ((r'retraction', f(17.45, 7.5, 2.32)), (r'Uplock', f(19.7, 6.9, 2.45)), (r'Down lock and brace', f(17.95, 7.5, 2.05)), (r'set A', f(18.5, 7.72, 1.95)), (r'set B', f(18.5, 7.28, 1.95)), (r'Weight on wheels', f(18.5, 7.68, 1.2)), (r'Normal brake', f(18.95, 7.72, 2.40)), (r'Alternate brake', f(18.95, 7.28, 2.40)), (r'Wheel speed', f(18.5, 7.5, .80)), (r'Carbon brake', f((17.72, 19.28)[(k - 1) % 2], 7.31, .60)), (r'tire', f((17.72, 19.28)[(k - 1) % 2], 7.96, .60))):
            if re.search(p, n): return q
    if z == 'Z-NLG':
        for p, q in ((r'retraction', [6.35, 0, 2.05]), (r'Uplock', [7.75, .3, 2.1]), (r'Down lock and brace', [6.72, 0, 1.55]), (r'set A', [7.1, .17, 1.6]), (r'set B', [7.1, -.17, 1.6]), (r'Weight on', [7.12, .12, 1.0]), (r'servo valve', [7.3, .3, 1.75]), (r'Steering actuator', [7.05, 0, 1.28]), (r'feedback', [7.0, .22, 1.45]), (r'shut off', [7.3, -.3, 1.75])):
            if re.search(p, n): return q
def col(it):
    m = re.match(r'\d+', str(it['ata'])); n = int(m.group()) if m else 0
    return ((.93, .70, .15) if n == 24 else (.16, .42, .86) if n in (27, 22) else (.20, .66, .34) if n == 29 else (.86, .42, .14) if n in (28, 47) else (.62, .64, .68) if n == 32 else (.62, .28, .66) if n in (52, 23) else (.72, .30, .26) if n >= 70 or n == 49 else (.80, .16, .20) if n == 26 else (.42, .66, .82) if n in (21, 30, 35, 36) else (.55, .40, .26) if n == 25 else (.16, .56, .68))
moved = []; ZB = dict((c, b) for c, b in D['zones']); taken = {}
EXT = re.compile(r'light set|foil|return network|skin joint|ice shed|vane|probe|heater mat|suction|Ice detector|antenna', re.I)
SLOT = [180, 0, 270, 200, 340, 292, 160, 20, 248, 90, 220, 320]; used = {}
def fits(p, S, z, g=.05):
    o = 0
    for i in (-1, 1):
        for j in (-1, 1):
            if z in ('Z-APU', 'Z-TLC'): continue
            l, h = surf(p[0] + i * S[0] / 2, p[1] + j * S[1] / 2)
            if p[2] - S[2] / 2 < l + g or p[2] + S[2] / 2 > h - g: return False
    if z in ('Z-APU', 'Z-TLC'):
        for i in (-1, 1):
            x = p[0] + i * S[0] / 2; zb, zt, w = TC.zb(x), TC.zt(x), TC.w(x)
            for j in (-1, 1):
                for k in (-1, 1):
                    if ((p[1] + j * S[1] / 2) / (w - g))**2 + ((p[2] + k * S[2] / 2 - (zb + zt) / 2) / ((zt - zb) / 2 - g))**2 > 1: return False
    return True
free = lambda p, S, z: all(any(abs(p[i] - q[i]) > (S[i] + R[i]) / 2 + .03 for i in range(3)) for q, R in taken.get(z, []))
WGZ = [WG, mirror_y(WG)]
def seat(it):
    p, S, z, n = list(it['pos']), list(it['size']), it['zone'], it['name']; b = ZB[z]
    if 'core and fan' in n or 'ressure wall' in n: return p, S
    m = re.match(r'Z-(NAC|CORE|TRV)-([12])', z)
    if m:
        c = (-3.6, 3.6)[int(m.group(2)) - 1]; key = m.group(2) + m.group(1); i = used[key] = used.get(key, 0) + 1; th = math.radians(SLOT[i - 1]); r = 1.15 if m.group(1) == 'TRV' else 1.26; x = 27.62 if m.group(1) == 'NAC' else 30.92 if m.group(1) == 'TRV' else (28.55 if i % 2 else 29.6)
        rad = S[1] if abs(math.cos(th)) > .7 else S[2]
        if m.group(1) == 'TRV': S = [min(S[0], .7), min(S[1], .2), min(S[2], .2)]
        return [x, c + r * math.cos(th), 8.0 + r * math.sin(th)], S
    if z.startswith('Z-PYL'): i = used[z] = used.get(z, 0) + 1; return [27.2 + .75 * i, (-3.6, 3.6)[int(z[-1]) - 1], 6.25], [min(S[0], .6), min(S[1], .3), S[2]]
    if z.startswith('Z-INL'): c = (-3.6, 3.6)[int(z[-1]) - 1]; return [25.55, c, 8.0 - 1.30], [S[0], S[1], min(S[2], .2)]
    if z.startswith('Z-WT'):
        s = -1 if z.endswith('L') else 1; i = used[z] = used.get(z, 0) + 1
        if 'light' in n: return [18.0, s * 28.95, 4.62], S
        zz = 4.55 + .42 * i; yy = float(np.interp(zz, [q[1] for q in P_], [q[0] for q in P_])); S = [min(S[0], .6), .13, .13]; return [hinge(zz, .52), s * yy, zz], S
    if EXT.search(n) and not z.startswith(('Z-TK', 'Z-LE-L', 'Z-LE-R')) and z != 'Z-TLC' and min(S) < .2 and z in ('Z-UPS', 'Z-BLY'):
        i = used[z] = used.get(z, 0) + 1; x, y = min(max(p[0], b[0] + .5), b[1] - .5), (-1.2, 1.2, -2.6, 2.6, 0, 3.4)[(i - 1) % 6]; l, h = surf(x, y); return [x, y, max(b[4], min(b[5], h - .06)) if z == 'Z-UPS' else min(b[5], l + .08)], S
    if fits(p, S, z) and free(p, S, z): return p, S
    best = None
    for shrink in (1, .8, .6, .35):
        T = [S[0], S[1], S[2] * shrink]
        for x in np.arange(b[0] + .1, b[1] - .05, .15):
            for y in np.arange(b[2] + .1, b[3] - .05, .15):
                l, h = surf(x, y)
                for zz in np.arange(max(b[4], l) + .05, min(b[5], h), .08) if z not in ('Z-APU', 'Z-TLC') else np.arange(b[4], b[5], .1):
                    q = [float(x), float(y), float(zz)]; d = (q[0] - p[0])**2 + (q[1] - p[1])**2 + (q[2] - p[2])**2
                    if (best is None or d < best[0]) and free(q, T, z) and fits(q, T, z): best = (d, q, T)
        if best: return best[1], best[2]
    print('   no place for', it['id'], n, z); return p, S
for it in D['items']:
    p0, S0 = it['pos'], it['size']; q = ov(it); k = dict(col=col(it)); n = it['name']; p, S = (q, S0) if q else seat(it); p = [round(v, 3) for v in p]
    taken.setdefault(it['zone'], []).append((p, S)); d = math.dist(p, p0)
    if d > .005 or S != S0: moved.append((it['id'], n, it['zone'], p0, p, round(d, 2), S0, S))
    b = ZB[it['zone']]; assert all(b[2 * i] - .01 <= p[i] <= b[2 * i + 1] + .01 for i in range(3)) or 'ressure wall' in n, (it['id'], n, p, b)
    k['ext'] = True
    if min(S) < .09: k['kind'] = 'plain'
    if 'ressure wall' in n: k['col'] = (.62, .66, .70)
    if 'core and fan' in n: S = [4.0, 1.24, 1.24]; p = [29.05, p[1], p[2]]; k['kind'] = 'eng'
    A.units.append((it['id'], n, p, S, 'fcs', it['zone'], k))
print('moved', len(moved), 'farthest', sorted(((m[5], m[0], m[1], m[2]) for m in moved), reverse=True)[:12])
_us = unit_shape
def unit_shape(name, pos, size, sys_, **k):
    if 'wheel tire' in name: return [('rubber', wheel(tuple(pos), .60, .42)[0])]
    if name.startswith('Carbon brake'): return [('steel', cyl([v * M for v in (pos[0], pos[1] - .12, pos[2])], (0, 1, 0), 250, 240))]
    return _us(name, pos, size, sys_, **k)
import acft; acft.unit_shape = unit_shape
A.routes = [(r['id'] + ' ' + r['name'], r['kind'] if r['kind'] in RC else 'bleed' if 'duct' in r['kind'] or 'air' in r['kind'] else 'wire', r['d'], [tuple(p) for p in r['pts']]) for r in D['routes']]; print(sorted({r['kind'] for r in D['routes']}))
json.dump(moved, open('/home/claude/cad/petrel/moved.json', 'w')); print('moved', len(moved)); A.save()
