import sys, json, math, time, pickle; sys.path.insert(0, '/home/claude/cad')
from cadkit import *
from OCP.BinTools import BinTools
D = json.load(open('data.json')); M = 1000.0; T0 = time.time()
parts = []   # name, group, material, shape
def add(name, group, mat, s):
    s = fixed(s); n = len(solids(s))
    if n == 0: print('  EMPTY', name); return
    parts.append((name, group, mat, s))
def log(*a): print('%5.0fs' % (time.time() - T0), *a, flush=True)
# ---------------------------------------------------------------- fuselage outline (m)
def tab(rows, knee=9.0):
    x = np.array([r[0] for r in rows], float); f = lambda v: np.where(v < knee, np.sqrt(np.maximum(v, 0) * knee), v)
    ip = PchipInterpolator(f(x), [r[1] for r in rows]); return lambda v: float(ip(f(np.array(float(v)))))
ZB = tab([(0, 5.3), (.5, 4.2), (1.5, 3.45), (3, 2.85), (5, 2.42), (7, 2.24), (9, 2.2), (40, 2.2), (45.5, 1.97), (58, 1.97), (64, 2.2), (88, 2.2), (92, 2.32), (95, 2.75), (98, 3.7), (101, 4.95), (104, 6.2), (107, 7.25), (109, 7.9)])
ZM = tab([(0, 5.3), (.5, 6.45), (1.5, 7.45), (3, 8.65), (5, 10.15), (6.5, 10.95), (8, 11.1), (9, 11.1), (98, 11.1), (104, 10.95), (107, 10.6), (109, 10.15)])
W = tab([(0, 0.001), (.5, 1.25), (1.5, 2.2), (3, 3.1), (5, 4.12), (7, 4.65), (9, 4.8), (93, 4.8), (97, 4.65), (101, 4.1), (104, 3.2), (107, 1.95), (109, 1.05)])
ZH = tab([(0, 4), (3, 7.6), (4.5, 9.2), (5.5, 10.3), (6.4, 11.35), (7.2, 12.45), (8, 13.15), (9.5, 13.72), (12, 13.85), (17, 13.8), (21, 13.55), (25, 12.65), (29, 11.3), (33, 11.0), (37, 11.5), (41, 12.15), (47, 12.35), (55, 12.2), (61, 11.6), (67, 10.6), (75, 9.5), (109, 7.5)])
HW = tab([(0, 1), (5, 2.2), (8, 2.75), (22, 2.75), (30, 3.3), (38, 4.3), (60, 4.3), (75, 3.5), (109, .8)])
def zc(x): return min(max(6.8, (ZB(x) + ZM(x)) / 2 if x > 95 else 0), ZM(x)) if x > 9 else (ZB(x) + ZM(x)) / 2 * (1 - x / 9) + 6.8 * x / 9
def section(x, inset=0.0, nv=72):
    c0 = zc(x); a = W(x) - inset; bu = ZM(x) - c0 - inset; bl = c0 - ZB(x) - inset; hz = ZH(x) - inset; hw = HW(x) - inset; hh = max(1.6, min(hw * 1.0, hz - 8.2)) if hz > 9 else 1.6
    a, bu, bl = max(a, .02), max(bu, .02), max(bl, .02); k = min(1, x / 9); nU = 2 + 1.3 * k * (1 if x < 95 else max(0, 1 - (x - 95) / 12)); nL = 2 + 1.8 * k * (1 if x < 92 else max(0, 1 - (x - 92) / 14)); r = []
    for j in range(nv):
        th = -math.pi / 2 + 2 * math.pi * j / nv; c, s = math.cos(th), math.sin(th); b, n = (bu, nU) if s >= 0 else (bl, nL)
        R = (abs(c / a)**n + abs(s / b)**n)**(-1 / n); zh = hz - hh - c0
        if s > 0 and hz > c0 + 1:
            A = (c / hw)**2 + (s / hh)**2; B = -2 * s * zh / hh**2; Cc = zh**2 / hh**2 - 1; d = B * B - 4 * A * Cc
            Rh = (-B + math.sqrt(d)) / (2 * A) if d > 0 else 0
            q = .16; m = max(R, Rh); R = m + q * math.log1p(math.exp(-abs(R - Rh) / q)) - 0.0
        r.append((x * M, R * c * M, (c0 + R * s) * M))
    return r + [r[0]]
US = [9 * (k / 26)**2 for k in range(1, 27)] + [9.75, 10.6, 11.6, 12.8, 14.2, 15.8, 17.6, 19.6, 21.8, 24.1, 26.5, 29, 31.5, 34, 36.5, 39, 41.5, 44, 46.5, 49, 51.5, 54, 56.5, 59, 61.5, 64, 66.8, 70, 73.5, 77.5, 81.3, 84.7, 87.6, 90, 92, 93.8, 95.5, 97.2, 98.9, 100.6, 102.3, 104, 105.6, 107.1, 108.3, 109]
OUT = surf_solid([section(x) for x in US]); log('outer', valid(OUT), round(volume(OUT) / 1e9), 'm3')
UI = [x for x in US if .15 <= x <= 107.5]
INN = surf_solid([section(x, .06) for x in UI]); log('inner', valid(INN))
SKIN = cut(OUT, INN)
# ---------------------------------------------------------------- wing: planform and section (m)
LE = lambda y: 38.4 + (y - 4) * (1.8 / 19) if y <= 23 else 40.2 + (y - 23) * (11.6 / 17)
TE = lambda y: 60.0 if y <= 23 else 60.0 - (y - 23) * (1.6 / 17)
TC = lambda y: .142 if y <= 23 else .142 - .022 * (y - 23) / 17
ZW = 10.58; CAM = .012
ST = [0, 4, 23, 38.9, 39.75, 40]
def st(y):
    if y > 38.9: k = {39.75: 1.0, 40: 2.2}[y]; return LE(38.9) + k * .9, TE(38.9) - k * .05, .118 if k < 2 else .085
    return LE(max(y, 0) if y >= 4 else 4), TE(y), TC(y)
wf = lambda ins: loft([foil_wire((st(y)[0] * M, y * M, ZW * M), (st(y)[1] - st(y)[0]) * M, st(y)[2], 'z', CAM, ins) for y in (ST if not ins else ST[:4])])
WO = wf(0); WI = wf(45); log('wing', valid(WO), valid(WI), [round(v / M, 2) for v in bbox(WO)])
WS = cut(WO, WI)
G = .02
def panel(ya, yb, fa, fb, g=G):   # plan-view panel between chord fractions
    q = lambda y, f: LE(y) + f * (TE(y) - LE(y)); a, b = ya + g, yb - g
    return prism([(q(a, fa) * M, a * M, 7000), (q(a, fb) * M, a * M, 7000), (q(b, fb) * M, b * M, 7000), (q(b, fa) * M, b * M, 7000)], (0, 0, 8000))
CTRL = [('Slat 1', 5.6, 11.2, -.05, .075), ('Slat 2', 14.8, 21.2, -.05, .075), ('Slat 3', 24.8, 31.6, -.05, .085), ('Slat 4', 31.6, 38.4, -.05, .09)]
FLAP = [('Inboard flap', 5.4, 13.4, .82, 1.05), ('Center flap', 13.4, 21.4, .82, 1.05), ('Outboard flap', 21.4, 29.6, .80, 1.05), ('Aileron', 30.0, 38.2, .77, 1.05)]
SPL = [('Spoiler %d' % (i + 1), 6 + 3.9 * i, 6 + 3.9 * (i + 1), .70, .81) for i in range(6)]
fuse_cut = OUT
half = box((30 * M, 0, 5 * M), (65 * M, 41 * M, 15 * M)); outb = box((30 * M, 4.0 * M, 5 * M), (65 * M, 41 * M, 15 * M))
zup = box((30 * M, 0, ZW * M), (65 * M, 41 * M, 15 * M))
box_skin = WS; surf = []
for n, a, b, f0, f1 in CTRL: surf.append((n, 'metal', common(WS, panel(a, b, f0, f1))))
for n, a, b, f0, f1 in FLAP: surf.append((n, 'gray', common(WO, panel(a, b, f0, f1))))
for n, a, b, f0, f1 in SPL: surf.append((n, 'gray', common(common(WS, panel(a, b, f0, f1)), zup)))
tools = [panel(a, b, f0 , f1 + .003, 0) for n, a, b, f0, f1 in CTRL] + [panel(a, b, f0 - .002, f1, 0) for n, a, b, f0, f1 in FLAP] + [common(panel(a, b, f0 - .001, f1, 0), zup) for n, a, b, f0, f1 in SPL]
box_skin = cut(cut(WS, tools), OUT)
def both(name, group, mat, s):
    add(name + ', right', group, mat, s); add(name + ', left', group, mat, mirror_y(s))
both('Wing skin', 'skin', 'wing', box_skin)
for n, m, s in surf: both(n, 'skin', m, s)
log('wing panels', len(parts))
# flap track fairings
for y in (8.5, 17.4, 26):
    xq = LE(y) + .70 * (TE(y) - LE(y)); L = (TE(y) - xq) + 1.3; zt = ZW - .52
    pr = [(0, .01), (L * .12, .2), (L * .3, .3), (L * .55, .28), (L * .8, .15), (L, .01)]
    g = []
    for t in np.linspace(.02, .985, 16):
        rr = .34 * math.sin(math.pi * t**.8)**.7 + .01; g.append([((xq + t * L) * M, (y + .62 * rr * math.cos(v)) * M, (zt + .25 * t + 1.25 * rr * math.sin(v)) * M) for v in np.linspace(0, 2 * math.pi, 25)])
    both('Flap track fairing at %.0f m' % y, 'skin', 'wing', cut(surf_solid(g), WO))
# spars and ribs inside the wing
xs1 = lambda y: 43.05 if y <= 23 else 43.05 + (y - 23) * .55; xs2 = lambda y: LE(y) + .685 * (TE(y) - LE(y))
def spar(f, t): return common(WI, compound([prism([(f(a) * M, a * M, 7000), ((f(a) + t) * M, a * M, 7000), ((f(b) + t) * M, b * M, 7000), (f(b) * M, b * M, 7000)], (0, 0, 8000)) for a, b in ((0, 23), (23, 38.8))]))
both('Wing front spar', 'structure', 'primer', spar(xs1, .09)); both('Wing rear spar', 'structure', 'primer', spar(xs2, .08))
for i, y in enumerate(np.arange(5.4, 38.5, 2.2)):
    both('Wing rib %02d' % (i + 1), 'structure', 'primer', common(WI, prism([(xs1(y) * M + 95, y * M, 7000), (xs2(y) * M - 5, y * M, 7000), (xs2(y) * M - 5, y * M + 35, 7000), (xs1(y) * M + 95, y * M + 35, 7000)], (0, 0, 8000))))
log('spars and ribs')
# ---------------------------------------------------------------- tail
HO = loft([foil_wire((x0 * M, y * M, 10800), (x1 - x0) * M, tc, 'z') for y, x0, x1, tc in ((0, 97.2, 106.2, .125), (15.3, 100.2, 105.9, .11), (16, 101.6, 105.8, .07))]); HP = lambda y, f: (97.2 + y * 3 / 15.3) + f * ((106.2 - y * .3 / 15.3) - (97.2 + y * 3 / 15.3))
el = prism([(HP(a, f) * M, a * M, 9000) for a, f in ((1.7, .7), (1.7, 1.05), (15.1, 1.05), (15.1, .7))], (0, 0, 3000)); el2 = prism([(HP(a, f) * M, a * M, 9000) for a, f in ((1.68, .697), (1.68, 1.06), (15.12, 1.06), (15.12, .697))], (0, 0, 3000))
FY = 6.72
FO = loft([foil_wire((x0 * M, FY * M, z * M), (x1 - x0) * M, tc, 'y') for z, x0, x1, tc in ((9.35, 98.0, 106.9, .11), (10.8, 96.6, 107.6, .15), (20.5, 101.6, 108.5, .115), (21, 102.7, 108.5, .07))]); FP = lambda z, f: (96.6 + (z - 10.8) * 5 / 9.7) * (1 - f) + (107.6 + (z - 10.8) * .9 / 9.7) * f
ru = prism([(FP(z, f) * M, 0, z * M) for z, f in ((11.55, .815), (11.55, 1.06), (20.2, 1.06), (20.2, .815))], (0, 9000, 0)); ru2 = prism([(FP(z, f) * M, 0, z * M) for z, f in ((11.53, .812), (11.53, 1.07), (20.22, 1.07), (20.22, .812))], (0, 9000, 0))
both('Horizontal stabilizer', 'skin', 'wing', cut(cut(cut(HO, el2), FO), OUT)); both('Elevator', 'skin', 'gray', cut(common(HO, el), FO))
both('Fin', 'skin', 'green', cut(FO, ru2)); both('Rudder', 'skin', 'green', common(FO, ru)); log('tail', valid(HO), valid(FO))
# ---------------------------------------------------------------- engines
def nacelle(y):
    o = (0, y * M, 8000); r = lambda pr, sm=(): revolve([(a * M, b * M) for a, b in pr], o, sm)
    out = [(29.0, 1.60), (29.06, 1.70), (29.35, 1.80), (30.2, 1.885), (31.6, 1.90), (33.4, 1.82), (35.0, 1.62), (35.9, 1.47)]
    inn = [(35.9, 1.43), (35.0, 1.44), (33.0, 1.44), (31.2, 1.42), (30.1, 1.40), (29.5, 1.42), (29.12, 1.50), (29.0, 1.60)]
    lip = box((28 * M, (y - 3) * M, 5000), (29.42 * M, (y + 3) * M, 11000)); fan = box((29.44 * M, (y - 3) * M, 5000), (32.6 * M, (y + 3) * M, 11000)); rev = box((32.62 * M, (y - 3) * M, 5000), (37 * M, (y + 3) * M, 11000))
    N = r(out + inn, ((0, 7), (8, 15))); s = y > 0
    core = r([(31.9, .78), (33.0, .97), (34.6, 1.0), (36.2, .86), (37.35, .66), (37.35, .61), (36.2, .80), (34.6, .94), (33.0, .91), (31.95, .74)], ((0, 4), (5, 9)))
    plug = r([(36.3, 0), (36.3, .50), (36.9, .49), (37.7, .33), (38.35, .10), (38.45, 0)], ((1, 4),))
    spin = r([(29.75, 0), (29.8, .10), (30.05, .27), (30.4, .40), (30.62, .44), (30.62, 0)], ((1, 4),))
    return [('Inlet lip', 'metal', common(N, lip)), ('Fan cowl', 'white', common(N, fan)), ('Thrust reverser cowl', 'white', common(N, rev)), ('Core cowl', 'dark', core), ('Exhaust plug', 'hot', plug), ('Spinner', 'dark', spin)]
def fan_rotor(y):
    hub = revolve([(30.62 * M, 0), (30.62 * M, .44 * M), (30.95 * M, .50 * M), (30.95 * M, 0)], (0, y * M, 8000)); bl = []
    B = []
    for r0, ang, ch in ((.42, 22, .30), (.75, 38, .36), (1.08, 52, .40), (1.385, 62, .42)):
        ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang)); pts = []
        for t, h in ((-.5, 0), (-.2, .018), (.15, .016), (.5, 0), (.15, -.006), (-.2, -.004)): pts.append(((30.785 + t * ch * ca - h * sa) * M, (y + t * ch * sa + h * ca) * M, (8 + r0) * M))
        B.append(poly_wire(pts))
    b = loft(B); bl = [rotx(b, 360 / 24 * k, (0, y * M, 8000)) for k in range(24)]
    return hub, bl
for i, y in enumerate((-23, -13, 13, 23)):
    n = i + 1
    for nm, mt, s in nacelle(y): add('%s, engine %d' % (nm, n), 'skin' if nm not in ('Spinner', 'Exhaust plug') else 'engine', mt, s)
    hub, bl = fan_rotor(y); add('Fan rotor disc, engine %d' % n, 'engine', 'fan', compound(solids(fuse(hub, bl))))
    add('High-pressure turbine disc, engine %d' % n, 'engine', 'hot', cyl((34.6 * M, y * M, 8000), (1, 0, 0), 560, 160))
    # pylon: a lofted fairing from the nacelle crown up into the wing
    zz = [(9.25, 31.6, 38.6, .115), (10.05, 32.6, 41.6, .13), (10.7, 35.6, 45.0, .13)]
    py = loft([foil_wire((a * M, y * M, z * M), (b - a) * M, tc, 'y') for z, a, b, tc in zz])
    ncl = revolve([(28.9 * M, 0), (28.9 * M, 1.6 * M), (30.2 * M, 1.885 * M), (31.6 * M, 1.90 * M), (33.4 * M, 1.82 * M), (35.0 * M, 1.62 * M), (35.9 * M, 1.47 * M), (35.9 * M, .98 * M), (36.2 * M, .86 * M), (37.35 * M, .66 * M), (37.35 * M, 0)], (0, y * M, 8000), ((1, 6),))
    add('Pylon fairing %d' % n, 'skin', 'white', cut(cut(py, mirror_y(WO) if y < 0 else WO), ncl))
log('engines')
# ---------------------------------------------------------------- main gear sponsons
g = []
for x in [42.2, 42.8, 43.8, 45, 46.6, 48.5, 51, 54, 56.5, 58.6, 60.4, 62.2, 63.8, 65.2, 66]:
    t = (x - 42.2) / 23.8; k = max(.02, math.sin(math.pi * min(1, max(0, (t * 1.0))))**.25) if 0 < t < 1 else .02
    if x <= 42.2 or x >= 66: k = .03
    g.append([(x * M, (4.3 + 2.55 * k * math.copysign(abs(math.cos(v))**.62, math.cos(v))) * M, (3.45 + 1.9 * k * math.copysign(abs(math.sin(v))**.62, math.sin(v))) * M) for v in np.linspace(0, 2 * math.pi, 41)])
SP = surf_solid(g); wells = [box((a * M, 3.9 * M, 0), (b * M, 5.75 * M, 3.0 * M)) for a, b in ((47.2, 50.8), (54.2, 57.8))]
SPi = surf_solid([[(p[0] if 0 < i < len(g) - 1 else p[0], 4300 + (p[1] - 4300) * .965, 3450 + (p[2] - 3450) * .95) for p in row] for i, row in enumerate(g[1:-1], 1)])
both('Main gear sponson', 'skin', 'belly', cut(cut(cut(SP, SPi), OUT), wells))
for x in (49, 56): both('Main gear strut fitting at %d m' % x, 'gear', 'steel', compound([rod((x * M, 4800, 2350), (x * M, 4800, 4300), 170), rod((x * M, 4800, 3000), ((x + 1.5) * M, 4500, 4000), 75)])); log('sponsons', valid(SP))
# ---------------------------------------------------------------- fuselage skin split into its panels
big = lambda x0, x1, z0=-5, z1=30, y0=-12, y1=12: box((x0 * M, y0 * M, z0 * M), (x1 * M, y1 * M, z1 * M))
XV = 8.55
wing_hole = fuse(WO, mirror_y(WO)); wing_hole = compound(solids(wing_hole))
# the visor: everything forward of the hinge line, below the flight deck
def wedge(e): return prism([(-1 * M, -12 * M, -5 * M), ((XV - e) * M, -12 * M, -5 * M), ((XV - e) * M, -12 * M, (10.72 - e) * M), (5.25 * M, -12 * M, (10.72 - e) * M), ((4.2 - e) * M, -12 * M, (12.2 - e) * M), (-1 * M, -12 * M, 12.2 * M)], (0, 24 * M, 0))
vis = fixed(common(SKIN, wedge(.015))); add('Nose radome', 'skin', 'belly', common(vis, big(-1, 1.7))); vis = fixed(cut(vis, big(-1, 1.712))); rest = cut(SKIN, wedge(-.0))
# windshield and flight deck glass: cut with side- and front-projected panes
def yz(pts, x0, x1): return prism([(x0 * M, p[0] * M, p[1] * M) for p in pts], ((x1 - x0) * M, 0, 0))
def xz(pts, y0, y1): return prism([(p[0] * M, y0 * M, p[1] * M) for p in pts], (0, (y1 - y0) * M, 0))
front = [[(.04, 11.98), (1.12, 11.92), (1.02, 12.78), (.04, 12.86)], [(1.2, 11.92), (2.02, 11.86), (1.74, 12.66), (1.1, 12.77)]]
sidew = [[(8.55, 11.95), (9.45, 11.95), (9.5, 12.72), (8.78, 12.72)], [(9.58, 11.95), (10.5, 11.97), (10.35, 12.68), (9.62, 12.72)]]
gl = [yz(p, 5.8, 8.5) for p in front] + [yz([(-a, b) for a, b in p], 5.8, 8.5) for p in front] + [xz(p, 1.2, 4) for p in sidew] + [xz(p, -4, -1.2) for p in sidew]
gt = compound(gl); 
for un, q in (('WIN-WS-R', gl[0:2]), ('WIN-WS-L', gl[2:4]), ('WIN-SIDE-R', gl[4:6]), ('WIN-SIDE-L', gl[6:8])): add(un, 'skin', 'glass', common(rest, compound(q)))
rest = cut(rest, gt)
# doors and small windows
def rr(x0, x1, z0, z1, r=.18, g=0):
    x0, x1, z0, z1 = x0 - g, x1 + g, z0 - g, z1 + g; p = []
    for cx, cz, a in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for k in range(5): t = math.radians(a + 22.5 * k); p.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    return p
doors = [('Crew entry door', -1, 17.75, 19.05, 4.3, 6.5), ('Aft service door', 1, 89.45, 90.55, 4.4, 6.4), ('Aft service door, left', -1, 89.45, 90.55, 4.4, 6.4), ('Forward service door', 1, 14.6, 15.7, 4.3, 6.4)]
for n, s, x0, x1, z0, z1 in doors:
    a, b = (3.5, 6) if s > 0 else (-6, -3.5); add(n, 'skin', 'door', common(rest, xz(rr(x0, x1, z0, z1), a, b))); rest = cut(rest, xz(rr(x0, x1, z0, z1, g=.022), a, b))
wins = [rr(x, x + .30, 11.78, 12.2, .13) for x in (13.4, 14.5, 15.6, 16.7, 17.8, 18.9)]
for s in (-1, 1):
    a, b = (1.4, 4) if s > 0 else (-4, -1.4); W1 = compound([xz(p, a, b) for p in wins]); add('Crew rest windows, ' + ('right' if s > 0 else 'left'), 'skin', 'glass', common(rest, W1)); rest = cut(rest, W1)
dwin = [xz(rr(18.27, 18.53, 5.6, 5.98, .12), -6, -3.5)]
# nose gear doors open at the well, main wheel wells, wing carry-through
nw = box((9.9 * M, -1.0 * M, 1.5 * M), (13.1 * M, 1.0 * M, 3.0 * M)); rest = cut(rest, nw)
rest = cut(rest, wing_hole); rest = cut(rest, [box((a * M, s * 3.6 * M, 0), (b * M, s * 5.75 * M, 3.0 * M)) for s in (-1, 1) for a, b in ((47.2, 50.8), (54.2, 57.8))])
log('openings')
# paint: a white upper body, a green band, a gray belly
ZL = 4.15; belt = [(-1, 3.9), (9, 3.9), (88, 3.9), (112, 9.3)]
low = xz([(-2.7, -6.3), (112, -6.3), (112, 9.2), (109.2, 8.75), (104, 7.35), (100, 5.95), (96, 4.75), (92, 4.05), (87, 3.75), (-2.7, 3.75)], -13.3, 13.3)
band = xz([(-2.7, 3.75), (87, 3.75), (92, 4.05), (96, 4.75), (100, 5.95), (104, 7.35), (109.2, 8.75), (112, 9.2), (112, 9.65), (109.2, 9.2), (104, 7.8), (100, 6.4), (96, 5.15), (92, 4.42), (87, 4.1), (-2.7, 4.1)], -13.3, 13.3)
tail = xz([(94.4, 12), (90.2, 4.2), (92, 4.42), (96, 5.15), (100, 6.4), (104, 7.8), (109.2, 9.2), (112, 9.65), (112, 13), (94.4, 13)], -12, 12)
for nm, src in (('Nose visor door', vis), ('Fuselage', rest)):
    add(nm + ' lower skin', 'skin', 'belly', common(src, low)); add(nm + ' cheatline', 'skin', 'green', common(src, band)); up = cut(src, [low, band])
    if nm == 'Fuselage':
        add('Aft fuselage tail paint', 'skin', 'green', common(up, tail)); up = cut(up, tail)
        rem = fixed(up); cuts = [24, 38, 66, 82]
        for k, xq in enumerate(cuts + [None]):
            pc = rem if xq is None else fixed(cut(rem, big(xq, 130, -7, 33, -14, 14))); v0 = volume(rem)
            if xq is not None: rem = fixed(cut(rem, big(-9, xq + .012, -7, 33, -14, 14)))
            print('   upper section', 41 + k, round(volume(pc) / 1e9, 2), 'of', round(v0 / 1e9, 2)); add('Fuselage upper skin, section %d' % (41 + k), 'skin', 'white', pc)
    else: add(nm + ' upper skin', 'skin', 'white', up)
from OCP.StdPrs import StdPrs_BRepTextBuilder, StdPrs_BRepFont
from OCP.NCollection import NCollection_Utf8String
from OCP.gp import gp_Ax3
FT = StdPrs_BRepFont(NCollection_Utf8String('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'), 1900.0, 0)
def text(t, o, xd, n, depth, fnt=None):
    s_ = StdPrs_BRepTextBuilder().Perform(fnt or FT, NCollection_Utf8String(t), gp_Ax3(P(o), gp_Dir(*n), gp_Dir(*xd))); return BRepPrimAPI_MakePrism(s_, gp_Vec(*[c * depth for c in n])).Shape()
OUT5 = surf_solid([section(x, -.006) for x in US if x > .5])
for sd, nm, o, xd, n in ((-1, 'left', (23.6 * M, -4.2 * M, 7.0 * M), (1, 0, 0), (0, -1, 0)), (1, 'right', (35.2 * M, 4.2 * M, 7.0 * M), (-1, 0, 0), (0, 1, 0))):
    try: add('Livery lettering, ' + nm, 'skin', 'green', compound([cut(common(q, OUT5), OUT) for q in solids(text('AEOLUS', o, xd, n, 1500))]))
    except Exception as ex: print('text', repr(ex))
log('fuselage panels', [round(volume(q)/1e9,3) for q in (vis, common(vis, low), common(vis, band), low)], valid(vis), valid(low), bbox(vis))
# frames, stringers, floors
INF = surf_solid([section(x, .24) for x in UI]); IN1 = surf_solid([section(x, .065) for x in UI])
FX = [float(x) for x in np.arange(1.6, 107, 1.9)]
def outline(x, ins): 
    p = section(x, ins); return BRepBuilderAPI_MakeWire(spline_edge(p[:37]), spline_edge(p[36:])).Wire()
for i, x in enumerate(FX):
    pl = gp_Pln(gp_Pnt(x * M, 0, 0), gp_Dir(1, 0, 0)); fo = BRepBuilderAPI_MakeFace(pl, outline(x, .067), True).Face(); fi = BRepBuilderAPI_MakeFace(pl, outline(x, .24), True).Face(); v = gp_Vec(70, 0, 0)
    f = cut(BRepPrimAPI_MakePrism(fo, v).Shape(), BRepPrimAPI_MakePrism(BRepBuilderAPI_Transform(fi, (lambda t: (t.SetTranslation(gp_Vec(-50, 0, 0)), t)[1])(gp_Trsf()), True).Shape(), gp_Vec(200, 0, 0)).Shape())
    if 38 < x < 61: f = cut(f, wing_hole)
    add('Fuselage frame FR%02d' % (i + 1), 'structure', 'primer', f)
_u = [x for x in US if 2.1 <= x <= 104.2]; ncls = sorted(set([round(x, 4) for x in _u] + [round((a_ + b_) / 2, 4) for a_, b_ in zip(_u, _u[1:])]))   # as close as the skin's own sections, so a stringer follows the skin
for k in range(28):
    j = round(k * 72 / 28) % 72; runs, cur = [], []
    for x in ncls:
        p = section(x, .14)[j]; hit = any(inside(WO, [(p[0], abs(p[1]) + 1, p[2])], 60))
        if hit: runs.append(cur); cur = []
        else: cur.append(p)
    runs.append(cur)
    for r_ in [q for q in runs if len(q) > 4 and q[-1][0] - q[0][0] > 14000]:
        add('Fuselage stringer %02d%s' % (k + 1, '' if len(runs) == 1 else ' forward' if r_[0][0] < 20000 else ' aft'), 'structure', 'primer', surf_solid([[(p[0], p[1] + 28 * math.cos(v), p[2] + 28 * math.sin(v)) for v in np.linspace(0, 2 * math.pi, 9)] for p in r_]))
add('Cargo floor', 'structure', 'floor', common(INF, big(8.7, 95, 3.2, 3.4))); add('Flight deck floor', 'structure', 'floor', common(INF, big(7.4, 21, 10.86, 10.96)))
add('Keel beam', 'structure', 'primer', box((14.5 * M, -300, 2480), (45 * M, 300, 2620))); add('Aft pressure bulkhead', 'structure', 'primer', BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(gp_Pln(gp_Pnt(99950, 0, 0), gp_Dir(1, 0, 0)), outline(99.95, .07), True).Face(), gp_Vec(60, 0, 0)).Shape())
log('interior structure')
import OCP
with open('struct.pkl', 'wb') as fh:
    from OCP.BRepTools import BRepTools
    import io, os
    os.makedirs('brep', exist_ok=True); idx = []
    for i, (n, gname, m, s) in enumerate(parts): BinTools.Write_s(s, 'brep/%03d.bin' % i); idx.append((n, gname, m, 'brep/%03d.bin' % i))
    pickle.dump(idx, fh)
for n, s in (('OUT', OUT), ('INN', INN), ('WO', WO), ('HO', HO), ('FO', FO), ('SP', SP)): BinTools.Write_s(s, 'brep/%s.bin' % n)
bad = [n for n, _, _, s in parts if not valid(s)]; log('parts', len(parts), 'invalid', bad)
