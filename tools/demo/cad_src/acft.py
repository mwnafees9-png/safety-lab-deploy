"""Airplane building blocks on cadkit: bodies from outline tables, lifting surfaces with their moving panels, nacelles,
propellers, landing gear and installed units. Lengths in meters here, millimeters in the solids."""
import sys, os, pickle, re, time; sys.path.insert(0, '/home/claude/cad')
from cadkit import *
from OCP.BinTools import BinTools
from OCP.BRepFilletAPI import BRepFilletAPI_MakeChamfer
from OCP.StdPrs import StdPrs_BRepTextBuilder, StdPrs_BRepFont
from OCP.NCollection import NCollection_Utf8String
from OCP.gp import gp_Ax3
M = 1000.0
m3 = lambda p: tuple(float(v) * M for v in p)
class Aircraft:
    def __init__(s, key): s.key, s.parts, s.t0, s.env = key, [], time.time(), []; s.zones = []; s.units = []; s.routes = []
    def add(s, name, group, mat, shape):
        shape = fixed(shape)
        if not solids(shape): print('  EMPTY', name, flush=True); return
        s.parts.append((name, group, mat, shape))
    def both(s, name, group, mat, shape): s.add(name + ', right', group, mat, shape); s.add(name + ', left', group, mat, mirror_y(shape))
    def log(s, *a): print('%5.0fs' % (time.time() - s.t0), *a, flush=True)
    def save(s):
        d = '/home/claude/cad/' + s.key; os.makedirs(d + '/brep', exist_ok=True); idx = []
        for i, (n, g, m, sh) in enumerate(s.parts): f = 'brep/%03d.bin' % i; BinTools.Write_s(sh, d + '/' + f); idx.append((n, g, m, f))
        k = [q for q in idx]; pickle.dump(k, open(d + '/struct.pkl', 'wb')); pickle.dump(dict(zones=s.zones, units=[tuple(u[:6]) for u in s.units], routes=s.routes), open(d + '/layout.pkl', 'wb'))
        idx = []; n = 0
        for u in s.units:
            for mt, sh in unit_shape(*u[1:5], **(u[6] if len(u) > 6 else {})): f = 'brep/u%03d.bin' % n; n += 1; BinTools.Write_s(sh, d + '/' + f); idx.append((u[0] + ' ' + u[1], 'equipment', mt, f))
        for r in s.routes: f = 'brep/u%03d.bin' % n; n += 1; BinTools.Write_s(route_shape(r[2], r[3]), d + '/' + f); idx.append((r[0] + ' ' + r[0], 'route', RC[r[1]], f))
        pickle.dump(idx, open(d + '/units.pkl', 'wb')); bad = [n for n, _, _, q in s.parts if not valid(q)]
        s.log('saved: airframe parts', len(s.parts), 'units', len(s.units), 'routes', len(s.routes), 'invalid', bad); s.fit()
    def fit(s):
        out = []
        for u in s.units:
            if (u[6] if len(u) > 6 else {}).get('ext'): continue
            c, h = np.array(u[2]) * M, np.array(u[3]) * M / 2; P_ = [c + h * .92 * np.array([i, j, k]) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; o = 0
            for p in P_:
                if not any(inside(e, [p], 1)[0] for e in s.env): o += 1
            z = next((b for n, _, b in s.zones if n == u[5]), None); zin = z and all(z[2 * i] * M - 1 <= c[i] <= z[2 * i + 1] * M + 1 for i in range(3))
            if o or not zin: out.append('%s: %d corners out%s' % (u[0] + ' ' + u[1], o, '' if zin else ', NOT IN ZONE ' + str(u[5])))
        print('fit check:', len(s.units), 'units,', len(out), 'to look at'); [print('   ', q) for q in out]
def table(rows, knee=0.0):
    x = np.array([r[0] for r in rows], float); knee = knee if x[0] >= 0 else 0; f = lambda v: np.where(v < knee, np.sqrt(np.maximum(v, 0) * knee), v) if knee else v
    ip = PchipInterpolator(f(x), [r[1] for r in rows]); return lambda v: float(ip(f(np.array(float(v)))))
class Body:
    """rows: (x, bottom, top, half width[, lower squareness, upper squareness[, height of the widest point 0..1]])"""
    def __init__(s, rows, knee, n1=26, step=.3, nv=72, y=0, ztip=None):
        c = lambda k, d: table([(r[0], r[k] if len(r) > k and r[k] is not None else d) for r in rows], knee)
        s.zb, s.zt, s.w = c(1, 0), c(2, 0), c(3, 0); s.nl, s.nu, s.hc = c(4, 2.1), c(5, 2.1), c(6, .5); s.L = rows[-1][0]; s.nv = nv; s.y = y
        a = [knee * (k / n1)**2 for k in range(1, n1 + 1)]; d = 2 * knee / n1
        while a[-1] < s.L - step * 1.2: d = min(step, d * 1.12); a.append(a[-1] + d)
        s.xs = [q for q in a if q < s.L - .02] + [s.L]; s.knee = knee
    def section(s, x, inset=0.0):
        zb, zt = s.zb(x) + inset, s.zt(x) - inset; w = max(.004, s.w(x) - inset); 
        if zt - zb < .008: m_ = (zb + zt) / 2; zb, zt = m_ - .004, m_ + .004
        c0 = zb + (zt - zb) * s.hc(x); r = []
        for j in range(s.nv):
            t = -math.pi / 2 + 2 * math.pi * j / s.nv; c, q = math.cos(t), math.sin(t); b, n = (zt - c0, s.nu(x)) if q >= 0 else (c0 - zb, s.nl(x)); b = max(b, .003)
            R = (abs(c / w)**n + abs(q / b)**n)**(-1 / n); r.append(((x) * M, (s.y + R * c) * M, (c0 + R * q) * M))
        return r + [r[0]]
    def solid(s, inset=0.0, x0=None, x1=None):
        xs = [x for x in s.xs if (x0 is None or x >= x0) and (x1 is None or x <= x1)]; return surf_solid([s.section(x, inset) for x in xs])
    def outline(s, x, ins):
        p = s.section(x, ins); h = s.nv // 2; return BRepBuilderAPI_MakeWire(spline_edge(p[:h + 1]), spline_edge(p[h:])).Wire()
    def plate(s, x, ins, t): return BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(gp_Pln(gp_Pnt(x * M, 0, 0), gp_Dir(1, 0, 0)), s.outline(x, ins), True).Face(), gp_Vec(t * M, 0, 0)).Shape()
    def frame(s, x, ins, depth, t): return cut(s.plate(x, ins, t), move(s.plate(x, ins + depth, t * 3), (-t * M, 0, 0)))
    def stringer(s, j, xs, ins, r): return surf_solid([[(p[0], p[1] + r * M * math.cos(v), p[2] + r * M * math.sin(v)) for v in np.linspace(0, 2 * math.pi, 9)] for p in [s.section(x, ins)[j] for x in xs]])
class Surface:
    """st: [(span, x leading edge, chord, height (or y for a fin), thickness ratio)]; axis 'y' for a wing, 'z' for a fin"""
    def __init__(s, st, axis='y', camber=0.0):
        s.st, s.ax, s.cam = st, axis, camber; a = [q[0] for q in st]; s.le = lambda v: float(np.interp(v, a, [q[1] for q in st])); s.ch = lambda v: float(np.interp(v, a, [q[2] for q in st])); s.h = lambda v: float(np.interp(v, a, [q[3] for q in st])); s.tc = lambda v: float(np.interp(v, a, [q[4] for q in st]))
        s.at = lambda v, f: s.le(v) + f * s.ch(v)
    def solid(s, inset=0.0, upto=None):
        w = []
        for v, x, c, h, t in s.st:
            if inset and upto is not None and v > upto: break
            w.append(foil_wire((x * M, v * M, h * M) if s.ax == 'y' else (x * M, h * M, v * M), c * M, t, 'z' if s.ax == 'y' else 'y', s.cam, inset * M))
        return loft(w)
    def panel(s, a, b, f0, f1, g=0.0, lo=-60, hi=60):
        a, b = a + g, b - g; q = [(s.at(a, f0), a), (s.at(a, f1), a), (s.at(b, f1), b), (s.at(b, f0), b)]
        return prism([(x * M, v * M, lo * M) for x, v in q], (0, 0, (hi - lo) * M)) if s.ax == 'y' else prism([(x * M, lo * M, v * M) for x, v in q], (0, (hi - lo) * M, 0))
    def build(s, ac, name, group='skin', mat='wing', skin=.0, upto=None, panels=(), body=None, mirror=True, keep=None, gap=.006, holes=()):
        W = s.solid(); I = s.solid(skin, upto) if skin else None; S = cut(W, I) if I else W; put = ac.both if mirror else ac.add; tools = []
        for n, a, b, f0, f1, kind, mt in panels:
            base = W if kind in ('solid',) else S; p = common(base, s.panel(a, b, f0, f1, gap)); t = s.panel(a - 1e-4, b + 1e-4, f0 - (gap / s.ch(a) if f0 > .2 else 0), f1 + (gap / s.ch(a) if f0 < .2 else 0))
            if kind == 'upper': up = box((-5 * M, -60 * M, -5 * M), (60 * M, 60 * M, 60 * M)); zz = min(s.h(a), s.h(b)) ; up = prism([(-5 * M, a * M - 50, s.h(a) * M), (60 * M, a * M - 50, s.h(a) * M), (60 * M, b * M + 50, s.h(b) * M), (-5 * M, b * M + 50, s.h(b) * M)], (0, 0, 3 * M)); p = common(p, up); t = common(t, up)
            if body is not None: p = cut(p, body)
            put(n, group, mt, p); tools.append(t)
        K = cut(S, tools) if tools else S
        if body is not None: K = cut(K, body)
        for h in holes: K = cut(K, h)
        put(name, group, mat, K); s.W, s.I = W, I; ac.env += [W] + ([mirror_y(W)] if mirror else []); return W
def yz(p, x0, x1): return prism([(x0 * M, a * M, b * M) for a, b in p], ((x1 - x0) * M, 0, 0))
def xz(p, y0, y1): return prism([(a * M, y0 * M, b * M) for a, b in p], (0, (y1 - y0) * M, 0))
def xy(p, z0, z1): return prism([(a * M, b * M, z0 * M) for a, b in p], (0, 0, (z1 - z0) * M))
def rr(x0, x1, z0, z1, r=.05, g=0, n=5):
    x0, x1, z0, z1 = x0 - g, x1 + g, z0 - g, z1 + g; r = min(r + g, (x1 - x0) / 2 - 1e-4, (z1 - z0) / 2 - 1e-4); p = []
    for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for k in range(n): t = math.radians(a + 90 / (n - 1) * k); p.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    return p
bx = lambda x0, x1, y0, y1, z0, z1: box((x0 * M, y0 * M, z0 * M), (x1 * M, y1 * M, z1 * M))
rv = lambda pr, o=(0, 0, 0), sm=(): revolve([(a * M, b * M) for a, b in pr], m3(o), sm)
def turn(s, axis, deg, o=(0, 0, 0)):
    t = gp_Trsf(); t.SetRotation(gp_Ax1(P(m3(o)), gp_Dir(*axis)), math.radians(deg)); return BRepBuilderAPI_Transform(s, t, True).Shape()
def blade(R, hub, chord, root_deg, tip_deg, tc=.10, n=6):
    """one blade standing along +z, turning about x, thrust along -x"""
    ws = []
    for r in np.linspace(hub, R, n):
        f = (r - hub) / (R - hub); c = chord * (.62 + 1.1 * f - 1.05 * f * f) * (1 if f < .999 else .7); a = math.radians(root_deg + (tip_deg - root_deg) * f**.7); th = c * (tc * 2.2 * (1 - f)**2 + tc * .8); p = []
        for t, h in ((-.5, 0), (-.38, .32), (-.15, .5), (.15, .42), (.5, .03), (.5, -.03), (.15, -.18), (-.15, -.22), (-.38, -.16)): u, v = t * c, h * th; p.append(((-u * math.sin(a) * -1 - v * math.cos(a)) * M, (u * math.cos(a) + v * math.sin(a)) * M, r * M))
        ws.append(poly_wire(p))
    return loft(ws)
def prop(c, R, n, hub, chord, root=62, tip=24, spin=True, tcap=True, axis='x', phase=0):
    """(hub and spinner, blades) of a propeller or a lift rotor at c"""
    B = blade(R, hub * .7, chord, root, tip); bl = [rotx(B, 360 / n * k + phase) for k in range(n)]
    if axis == 'x': sp = rv([(-hub * 1.9, 0), (-hub * 1.8, hub * .22), (-hub * 1.3, hub * .62), (-hub * .5, hub * .93), (hub * .35, hub), (hub * .35, 0)], (0, 0, 0), ((1, 4),))
    else: sp = rv([(-hub * .9, 0), (-hub * .85, hub * .45), (-hub * .5, hub * .85), (hub * .5, hub), (hub * .5, 0)], (0, 0, 0), ((1, 3),))
    out = [sp, compound(bl)]
    if axis == 'z': out = [turn(q, (0, 1, 0), 90) for q in out]   # thrust up: nose of the spinner points to +z
    return [move(q, m3(c)) for q in out]
def wheel(c, r, w):
    h = w / 2; prof = [(-h * .55, r * .52), (-h * .95, r * .66), (-h, r * .82), (-h * .72, r * .96), (0, r), (h * .72, r * .96), (h, r * .82), (h * .95, r * .66), (h * .55, r * .52)]
    rim = [(-h * .5, 0), (-h * .5, r * .2), (-h * .25, r * .3), (-h * .3, r * .47), (-h * .55, r * .53), (h * .55, r * .53), (h * .3, r * .47), (h * .25, r * .3), (h * .5, r * .2), (h * .5, 0)]
    f = lambda s: move(turn(s, (0, 0, 1), 90), m3(c)); return f(rv(prof, (0, 0, 0), ((0, 8),))), f(rv(rim))
def gear(ac, name, x, y, top, r, w, twin=0.0, leg=.05, brace=None, x_top=None, y_top=None):
    ys = [y - twin / 2, y + twin / 2] if twin else [y]; ru, st = [], []; x1 = x if x_top is None else x_top; y1 = y if y_top is None else y_top
    for q in ys: a, b = wheel((x, q, r), r, w); ru.append(a); st.append(b)
    off = 0 if twin else (w / 2 + leg * 1.3) * (1 if y <= 0 else -1)
    st += [rod(m3((x, min(ys) + (0 if twin else min(off, 0)), r)), m3((x, max(ys) + (0 if twin else max(off, 0)) + (1e-3 if not twin and not off else 0), r)), leg * .62 * M)] if twin or off else []
    st += [rod(m3((x, y + off, r)), m3((x1, y1 + off, r + (top - r) * .55)) if x1 != x or y1 != y else m3((x, y + off, r + (top - r) * .55)), leg * .72 * M), rod(m3((x + (x1 - x) * .5, y + (y1 - y) * .5 + off, r + (top - r) * .48)), m3((x1, y1 + off, top)), leg * M)]
    if brace: st.append(rod(m3((x + (x1 - x) * .6, y + (y1 - y) * .6 + off, r + (top - r) * .55)), m3(brace), leg * .5 * M))
    ac.add(name + ' tires', 'gear', 'rubber', compound(ru)); ac.add(name, 'gear', 'steel', compound(st))
COL = dict(fcs=(.16, .42, .86), avi=(.16, .56, .68), eps=(.93, .70, .15), bat=(.86, .55, .12), fuel=(.86, .42, .14), hyd=(.20, .66, .34), prop=(.72, .30, .26), ldg=(.62, .64, .68), safe=(.80, .16, .20), ecs=(.42, .66, .82), cabin=(.52, .42, .32), cargo=(.55, .40, .26), com=(.62, .28, .66), nav=(.30, .48, .72), pay=(.45, .45, .75))
RC = dict(wire=((.93, .78, .16), .1, .5), hv=((.95, .45, .08), .1, .45), hyd=((.14, .62, .28), .3, .35), fuel=((.66, .24, .66), .3, .35), bleed=((.80, .80, .82), .8, .35), oxy=((.22, .66, .90), .3, .35), cool=((.15, .50, .80), .3, .35))
def route_shape(d, pts):
    q = [np.array(p, float) * M for p in pts]; sh = [rod(a, b, d * M / 2) for a, b in zip(q, q[1:]) if np.linalg.norm(b - a) > 1] + [sphere(p, d * M / 2) for p in q[1:-1]]; return compound(sh)
def chamfered(a, b, c):
    s = box(a, b); so = solids(s)[0]; k = BRepFilletAPI_MakeChamfer(so); e = TopExp_Explorer(so, TopAbs_EDGE); seen = []
    while e.More():
        if not any(e.Current().IsSame(q) for q in seen): seen.append(e.Current()); k.Add(c, TopoDS.Edge_s(e.Current()))
        e.Next()
    k.Build(); return k.Shape() if k.IsDone() else s
def unit_shape(name, pos, size, sys_, kind=None, ext=False, within=None, col=None):
    S = [v * M for v in size]; c = [v * M for v in pos]; a = [c[i] - S[i] / 2 for i in range(3)]; b = [c[i] + S[i] / 2 for i in range(3)]; cl = (col or COL[sys_], .25, .42); m = min(S)
    k = S.index(max(S)); o = [i for i in range(3) if i != k]; r = min(S[o[0]], S[o[1]]) / 2; d = [0, 0, 0]; d[k] = 1; L = S[k]
    def at(t): p = list(c); p[k] = a[k] + t * L; return p
    kd = kind or ('bottle' if re.search(r'bottle|accumulator|cylinder', name, re.I) else 'act' if re.search(r'actuator|servo', name, re.I) and 'electronics' not in name else 'rot' if re.search(r'pump|motor|generator|starter|valve|fan\b', name, re.I) and not re.search(r'control|unit\b', name, re.I) else 'seat' if re.search(r'\bseat', name, re.I) else 'disp' if re.search('display|panel', name, re.I) else 'tank' if within is not None else 'lru')
    if kd == 'tank': return [((COL['fuel'], .1, .6), common(box(a, b), within) if within is not None else box(a, b))]
    if kd == 'plain': return [(cl, box(a, b))]
    if kd == 'bottle': return [(cl, compound(solids(fuse(fuse(cyl(at(r / L * .8), d, r, L - 1.6 * r), common(sphere(at(r / L), r), box(a, b))), common(sphere(at(1 - r / L), r), box(a, b))))))]
    if kd == 'act': return [(cl, cyl(at(0), d, r, .56 * L)), ('steel', cyl(at(.56), d, r * .42, .36 * L)), ('steel', cyl(at(.9), d, r * .62, .1 * L))]
    if kd == 'rot': return [(cl, cyl(at(.05), d, r * .82, .9 * L)), (cl, cyl(at(.28), d, r, .34 * L)), ('steel', cyl(at(0), d, r * .95, .07 * L)), ('steel', cyl(at(.93), d, r * .95, .07 * L))]
    if kd == 'seat':
        sx, sy, sz = S; q = lambda x0, x1, z0, z1, g=0: chamfered([a[0] + x0 * sx, a[1] + g * sy, a[2] + z0 * sz], [a[0] + x1 * sx, b[1] - g * sy, a[2] + z1 * sz], min(sx, sz) * .035)
        return [(cl, q(.08, .88, .30, .44)), (cl, turn(q(.72, .90, .40, .86), (0, 1, 0), 10, ((a[0] + .8 * sx) / M, 0, (a[2] + .4 * sz) / M))), (cl, turn(q(.76, .90, .86, 1.0, .22), (0, 1, 0), 10, ((a[0] + .8 * sx) / M, 0, (a[2] + .4 * sz) / M))), ('dark', q(.2, .75, 0, .30, .28))]
    if kd == 'disp': return [('dark', chamfered(a, b, m * .12)), (((.10, .30, .46), .1, .15), box([a[0] - 0 if False else b[0], a[1] + .08 * S[1], a[2] + .1 * S[2]], [b[0] + 3, b[1] - .08 * S[1], b[2] - .1 * S[2]]))]
    if kd == 'pack':
        n = max(2, int(round(S[k] / (S[o[0]] if o[0] != 2 else S[o[1]]) * 2))); q = [(cl, chamfered(a, b, m * .06))]; bars = []
        for i in range(n):
            x0, x1 = list(a), list(b); w = S[k] / n; x0[k] = a[k] + i * w + w * .12; x1[k] = a[k] + (i + 1) * w - w * .12; x0[2] = b[2]; x1[2] = b[2] + min(12, m * .08)
            for j in range(2):
                if j != k: x0[j] += S[j] * .1; x1[j] -= S[j] * .1
            bars.append(box(x0, x1))
        return q + [('dark', compound(bars))]
    if kd == 'eng':
        p = [(0, 0), (0, .55), (.05, .75), (.22, .62), (.26, .8), (.34, .8), (.38, .62), (.52, .66), (.55, 1), (.72, 1), (.76, .7), (.9, .78), (.96, .5), (1, .45), (1, 0)]
        return [(((.50, .47, .44), .85, .38), revolve([(a[0] + x * L, y * r) for x, y in p], (0, c[1], c[2])))]
    f = [rod((a[0] - m * .10, c[1] + q * S[1] * .24, a[2] + S[2] * .32), (a[0] + 2, c[1] + q * S[1] * .24, a[2] + S[2] * .32), m * .11) for q in (-1, 1)]
    return [(cl, chamfered(a, b, m * .07)), ('steel', compound(f))]
_F = {}
def text(t, h, o, xd, n, depth):
    f = _F.get(h) or _F.setdefault(h, StdPrs_BRepFont(NCollection_Utf8String('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'), h * M, 0))
    return solids(BRepPrimAPI_MakePrism(StdPrs_BRepTextBuilder().Perform(f, NCollection_Utf8String(t), gp_Ax3(P(m3(o)), gp_Dir(*n), gp_Dir(*xd))), gp_Vec(*[c * depth * M for c in n])).Shape())
def lettering(ac, t, h, body, OUT, x_left, x_right, z, y, mat):
    O2 = body.solid(-.003, x0=body.knee * .3)
    for nm, o, xd, n in (('left', (x_left, -y, z), (1, 0, 0), (0, -1, 0)), ('right', (x_right, y, z), (-1, 0, 0), (0, 1, 0))):
        ac.add('Lettering, ' + nm, 'skin', mat, compound([q for s in text(t, h, o, xd, n, 2.5) for q in solids(cut(common(s, O2), OUT))]))
def tube(sec, n=33, p=1.0):
    """sec: [(x, y, z, half width, half height)] sections normal to x"""
    f = lambda v: math.copysign(abs(v)**p, v); return surf_solid([[(x * M, (y + a * f(math.cos(v))) * M, (z + b * f(math.sin(v))) * M) for v in np.linspace(0, 2 * math.pi, n)] for x, y, z, a, b in sec])
class Skin:
    """a shell being cut into its named parts"""
    def __init__(s, ac, rest): s.a, s.r = ac, rest
    def take(s, n, mat, tool, clear=None, group='skin'): s.a.add(n, group, mat, common(s.r, tool)); s.r = cut(s.r, tool if clear is None else clear)
    def hatch(s, n, mat, x0, x1, z0, z1, r, a, b, g=.006): s.take(n, mat, xz(rr(x0, x1, z0, z1, r), a, b), xz(rr(x0, x1, z0, z1, r, g), a, b))
    def drop(s, t): s.r = cut(s.r, t)
