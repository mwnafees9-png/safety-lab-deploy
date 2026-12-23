"""The installed units and routes of Aeolus as shaped solids, at their places in items.js / routes.js."""
import sys, json, re, pickle; sys.path.insert(0, '/home/claude/cad')
from cadkit import *
from OCP.BinTools import BinTools
from OCP.TopoDS import TopoDS_Shape
from OCP.BRepFilletAPI import BRepFilletAPI_MakeChamfer
D = json.load(open('data.json')); M = 1000.0
def rd(n): s = TopoDS_Shape(); BinTools.Read_s(s, 'brep/%s.bin' % n); return s
WO, OUT, HO, FO, SP = (rd(n) for n in ('WO', 'OUT', 'HO', 'FO', 'SP'))
WOL = mirror_y(WO)
def chamfered(a, b, c):
    s = box(a, b); k = BRepFilletAPI_MakeChamfer(TopoDS.Solid_s(solids(s)[0])); e = TopExp_Explorer(s, TopAbs_EDGE); seen = []
    while e.More():
        if not any(e.Current().IsSame(q) for q in seen): seen.append(e.Current())
        e.Next()
    e = TopExp_Explorer(solids(s)[0], TopAbs_EDGE); seen = []
    while e.More():
        if not any(e.Current().IsSame(q) for q in seen): seen.append(e.Current()); k.Add(c, TopoDS.Edge_s(e.Current()))
        e.Next()
    k.Build(); return k.Shape() if k.IsDone() else s
def wheel(c, r, w):   # a tire with a crowned tread, a dished rim and a hub, axis along y
    h = w / 2; prof = [(-h * .55, r * .52), (-h * .95, r * .66), (-h, r * .82), (-h * .72, r * .96), (0, r), (h * .72, r * .96), (h, r * .82), (h * .95, r * .66), (h * .55, r * .52)]
    t = gp_Trsf(); t.SetRotation(gp_Ax1(P((0, 0, 0)), gp_Dir(0, 0, 1)), math.pi / 2)
    tire = revolve(prof, (0, 0, 0), ((0, 8),)); rim = revolve([(-h * .5, 0), (-h * .5, r * .2), (-h * .25, r * .3), (-h * .3, r * .47), (-h * .55, r * .53), (h * .55, r * .53), (h * .3, r * .47), (h * .25, r * .3), (h * .5, r * .2), (h * .5, 0)])
    f = lambda s: move(BRepBuilderAPI_Transform(s, t, True).Shape(), c); return f(tire), f(rim)
out = []
ATA = {q[1]: q[:3] for q in D['sys']}
def color(sysc):
    m = re.match(r'\d+', str(ATA.get(sysc, ('', '', '0'))[2])); n = int(m.group()) if m else 0
    return ((.93, .70, .15) if n == 24 else (.16, .42, .86) if n in (27, 22) else (.20, .66, .34) if n == 29 else (.86, .42, .14) if n == 28 else (.62, .64, .68) if n == 32 else (.62, .28, .66) if n == 52 else (.72, .30, .26) if n >= 70 else (.55, .40, .26) if n == 25 else (.16, .56, .68), .25, .42)
def unit(it):
    n, S = it['name'], [v * M for v in it['size']]; c = [v * M for v in it['pos']]; a = [c[i] - S[i] / 2 for i in range(3)]; b = [c[i] + S[i] / 2 for i in range(3)]
    k = S.index(max(S)); o = [i for i in range(3) if i != k]; r = min(S[o[0]], S[o[1]]) / 2; d = [0, 0, 0]; d[k] = 1; e0 = list(c); e0[k] = a[k]; L = S[k]
    def at(t): p = list(c); p[k] = a[k] + t * L; return p
    if 'bogie' in n.lower():
        z0 = a[2]; R = 690; ys = 480; xs = 800; rub, st = [], []
        for sx in (-1, 1):
            for sy in (-1, 1): t, q = wheel((c[0] + sx * xs, c[1] + sy * ys, z0 + R), R, 520); rub.append(t); st.append(q)
            st.append(rod((c[0] + sx * xs, c[1] - ys, z0 + R), (c[0] + sx * xs, c[1] + ys, z0 + R), 85))
        st += [rod((c[0] - xs - 120, c[1], z0 + R), (c[0] + xs + 120, c[1], z0 + R), 120), rod((c[0], c[1], z0 + R), (c[0], c[1], b[2]), 140)]
        return [('rubber', compound(rub)), ('steel', compound(st))]
    if it['id'] == 'LDG-NOSE-GEAR':
        z0 = 100; R = 520; rub, st = [], []
        for sy in (-1, 1): t, q = wheel((c[0], sy * 390, z0 + R), R, 400); rub.append(t); st.append(q)
        st += [rod((c[0], -390, z0 + R), (c[0], 390, z0 + R), 75), rod((c[0], 0, z0 + R), (c[0], 0, 2900), 115), rod((c[0], 0, 1500), (c[0] + 1500, 0, 2850), 55)]
        return [('rubber', compound(rub)), ('steel', compound(st))]
    if it['id'] == 'LDG-WSS': return [('steel', compound([rod((x + sx * 800 - 60, y + sy * 200, 790), (x + sx * 800 + 90, y + sy * 200, 900), 35) for x in (49000, 56000) for y in (-4800, 4800) for sx in (-1, 1) for sy in (-1, 1)]))]
    if it['id'].startswith('FUEL-TANK'):
        t = box(a, b); w = WO if c[1] > 100 else WOL if c[1] < -100 else None
        if w is None: return [(((.86, .42, .14), .1, .6), t)]
        lo = gp_Trsf(); lo.SetTranslation(gp_Vec(0, 0, 130)); hi = gp_Trsf(); hi.SetTranslation(gp_Vec(0, 0, -130))
        t = common(common(t, BRepBuilderAPI_Transform(w, lo, True).Shape()), BRepBuilderAPI_Transform(w, hi, True).Shape()); return [(((.86, .42, .14), .1, .6), t)]
    col = color(it['sys'])
    if re.match(r'Engine \d', n):
        r = 740; p = lambda *q: [(a[0] + x * L, y * r) for x, y in q]
        core = revolve(p((0.02, 0), (0.02, .60), (.06, .72), (.20, .60), (.24, .60), (.24, .70), (.27, .70), (.27, .56), (.42, .48), (.42, .60), (.45, .60), (.47, .74), (.58, .74), (.60, .60), (.63, .60), (.63, .72), (.66, .72), (.68, .62), (.86, .80), (.90, .80), (.90, .62), (.97, .50), (.97, 0)), (0, c[1], c[2]))
        pipes = [rod((a[0] + .08 * L, c[1] + r * .74 * math.cos(t), c[2] + r * .74 * math.sin(t)), (a[0] + .66 * L, c[1] + r * .80 * math.cos(t), c[2] + r * .80 * math.sin(t)), 22) for t in np.linspace(.4, 5.9, 9)]
        return [(((.50, .47, .44), .85, .38), compound([core] + pipes))]
    if re.search(r'\bbottle|accumulator|reservoir|oil tank\b', n, re.I) and L > 2.2 * r:
        s = fuse(fuse(cyl(at(r * .9 / L), d, r, L - 1.8 * r), common(sphere(at(r / L), r), box(a, b))), common(sphere(at(1 - r / L), r), box(a, b))); return [(col, s)]
    if re.search(r'actuat', n, re.I) and L > 2 * r:
        return [(col, cyl(e0, d, r, .56 * L)), ('steel', cyl(at(.56), d, r * .42, .36 * L)), ('steel', cyl(at(.90), d, r * .62, .10 * L))]
    if re.search(r'\b(pump|motor|generator|starter|valve|precooler|exciters?)\b', n, re.I) and 'computer' not in n.lower():
        return [(col, compound([cyl(e0, d, r * .80, L)])), (col, cyl(at(.30), d, r, .30 * L)), ('steel', cyl(at(.0), d, r * .95, .06 * L)), ('steel', cyl(at(.94), d, r * .95, .06 * L))]
    if min(S) < 25 or max(S) > 3500: return [(col, box(a, b))]
    m = min(S); body = chamfered(a, b, m * .07)
    if max(S) < 900:   # an avionics style box: connectors on the front face
        f = [rod((a[0] - m * .10, c[1] + q * S[1] * .24, a[2] + S[2] * .32), (a[0] + 5, c[1] + q * S[1] * .24, a[2] + S[2] * .32), m * .13) for q in (-1, 1)]; return [(col, body), ('steel', compound(f))]
    return [(col, body)]
res = []
for it in D['items']:
    if it['id'].startswith(('WIN-WS-', 'WIN-SIDE')): continue
    try:
        for i, (m, s) in enumerate(unit(it)): res.append((it['id'] + ' ' + it['name'], 'gear' if it['id'].startswith(('LDG-BOGIE', 'LRU-LDG-01', 'LDG-NOSE')) else 'equipment', m, s))
    except Exception as ex: print('unit', it['id'], it['size'], repr(ex)[:90]); a = [(p - s / 2) * M for p, s in zip(it['pos'], it['size'])]; b = [(p + s / 2) * M for p, s in zip(it['pos'], it['size'])]; res.append((it['id'], 'equipment', color(it['sys']), box(a, b)))
RC = dict(wire=((.93, .78, .16), .1, .5), hydraulic=((.14, .62, .28), .3, .35), fuel=((.66, .24, .66), .3, .35), bleed=((.80, .80, .82), .8, .35), oxygen=((.22, .66, .90), .3, .35))
for r in D['routes']:
    q = [np.array(p) * M for p in r['pts']]; sh = []
    for a, b in zip(q, q[1:]):
        if np.linalg.norm(b - a) > 1: sh.append(rod(a, b, r['d'] * M / 2))
    sh += [sphere(p, r['d'] * M / 2) for p in q[1:-1]]
    res.append((r['id'] + ' ' + r['name'], 'route', RC[r['kind']], compound(sh)))
idx = []
for i, (n, g, m, s) in enumerate(res): fn = 'brep/u%03d.bin' % i; BinTools.Write_s(s, fn); idx.append((n, g, m, fn))
pickle.dump(idx, open('units.pkl', 'wb')); print('units', len(D['items']), 'shapes', len(res))
# is everything inside the airplane?
env = [OUT, WO, WOL, HO, mirror_y(HO), FO, mirror_y(FO), SP, mirror_y(SP)]
def inn(p):
    if any(inside(e, [p], 1)[0] for e in env): return True
    x, y, z = p; 
    for ey in (-23000, -13000, 13000, 23000):
        if 29000 < x < 35900 and math.hypot(y - ey, z - 8000) < 1900: return True
        if 31600 < x < 45000 and abs(y - ey) < 520 and 9200 < z < 10900: return True
    return False
bad = []
for it in D['items']:
    c = np.array(it['pos']) * M; h = np.array(it['size']) * M / 2; pts = [c + h * np.array([i, j, k]) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    o = sum(not inn(p) for p in pts)
    if o: bad.append((it['id'], it['name'], o, 'center in' if inn(c) else 'CENTER OUT', it['pos'], it['size']))
print('units with corners outside:', len(bad)); [print('  ', b) for b in bad]
for r in D['routes']:
    q = [np.array(p) * M for p in r['pts']]; L = o = 0; w = []
    for a, b in zip(q, q[1:]):
        n = max(2, int(np.linalg.norm(b - a) / 150))
        for t in np.linspace(0, 1, n): 
            L += 1; p = a + (b - a) * t
            if not inn(p): o += 1; w.append(tuple(round(v / M, 1) for v in p))
    if o: print('   route', r['id'], '%d%% outside' % (100 * o / L), w[0], w[-1])
