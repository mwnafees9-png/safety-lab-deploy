import sys; sys.path.insert(0, '/home/claude/cad')
from acft import *
A = Aircraft('kestrel')
# x aft from the nose tip, z up from the ground
F = Body([(0, 1.42, 1.42, .002), (.12, 1.24, 1.60, .18), (.5, 1.08, 1.80, .37), (1.1, .98, 2.02, .54), (1.8, .92, 2.20, .67), (2.3, .905, 2.33, .735), (2.75, .90, 2.60, .785), (3.15, .90, 2.79, .815), (3.7, .90, 2.87, .835), (4.5, .90, 2.88, .84), (9.0, .90, 2.88, .84), (10.2, 1.05, 2.86, .775), (11.4, 1.36, 2.80, .60), (12.6, 1.74, 2.70, .38), (13.5, 2.04, 2.60, .19), (13.95, 2.2, 2.52, .09)], 1.8, step=.28)
OUT = F.solid(); INN = F.solid(.022, x0=.05, x1=13.7); SKIN = cut(OUT, INN); A.env.append(OUT); A.log('body', valid(OUT), valid(SKIN))
# wing, low, with nacelles at 2.65 m
W = Surface([(0, 5.05, 2.42, 1.13, .165), (2.65, 5.12, 2.22, 1.30, .16), (8.45, 5.62, 1.12, 1.92, .125), (8.62, 5.68, 1.03, 1.95, .12)], camber=.012)
w = W.build(A, 'Wing skin', skin=.012, upto=8.45, body=OUT, panels=[('Inboard flap', .98, 2.2, .74, 1.05, 'solid', 'gray'), ('Outboard flap', 3.12, 5.5, .74, 1.05, 'solid', 'gray'), ('Aileron', 5.6, 8.2, .74, 1.05, 'solid', 'gray'), ('Leading edge deice boot, inboard', 1.0, 2.15, -.05, .07, 'skin', 'boot'), ('Leading edge deice boot, outboard', 3.15, 8.3, -.05, .08, 'skin', 'boot')])
wl = Surface([(0, 0, 1.03, 0, .10), (.22, .10, .92, 0, .10), (.86, .62, .42, 0, .09)], 'z').solid(); wl = move(turn(wl, (1, 0, 0), -12), m3((5.68, 8.60, 1.955))); A.both('Winglet', 'skin', 'blue', cut(wl, w))
for f, n in ((.18, 'Wing front spar'), (.68, 'Wing rear spar')): A.both(n, 'structure', 'primer', common(W.I, W.panel(0, 8.4, f, f + .018)))
for i, y in enumerate(np.arange(1.2, 8.3, .55)): A.both('Wing rib %02d' % (i + 1), 'structure', 'primer', common(W.I, W.panel(y, y + .008, .2, .68)))
# tail
FN = Surface([(2.35, 10.9, 2.85, 0, .10), (3.0, 11.45, 2.2, 0, .11), (4.42, 12.55, 1.42, 0, .11)], 'z'); FN.build(A, 'Fin', mat='blue', mirror=False, body=OUT, panels=[('Rudder', 2.98, 4.36, .68, 1.06, 'solid', 'blue')])
HT = Surface([(0, 12.42, 1.62, 4.46, .11), (.12, 12.46, 1.55, 4.46, .11), (2.72, 13.05, .82, 4.46, .10), (2.82, 13.17, .66, 4.46, .08)]); HT.build(A, 'Horizontal stabilizer', mat='white', panels=[('Elevator', .16, 2.68, .64, 1.06, 'solid', 'gray'), ('Stabilizer deice boot', .2, 2.6, -.05, .08, 'solid', 'boot')])
bl = rv([(12.1, 0), (12.2, .07), (12.5, .135), (13.2, .14), (13.9, .08), (14.2, 0)], (0, 0, 4.46), ((0, 5),)); A.add('Tail bullet fairing', 'skin', 'white', cut(bl, [HT.W, mirror_y(HT.W)]))
A.log('wing and tail')
# engines
NC = Body([(3.72, 1.66, 2.02, .175, 2.2, 2.2), (3.8, 1.55, 2.06, .24), (4.1, 1.36, 2.12, .325), (4.7, 1.24, 2.15, .375), (5.4, 1.16, 2.12, .39), (6.2, 1.12, 1.98, .385), (7.0, 1.14, 1.80, .31), (7.7, 1.26, 1.62, .17), (8.0, 1.36, 1.54, .07)], .01, n1=1, step=.2, y=2.65)
NC.xs = list(np.linspace(3.72, 8.0, 22)); NO = NC.solid(); NI = NC.solid(.014); A.env += [NO, mirror_y(NO)]
sc = surf_solid([[((x) * M, (2.65 + .20 * k * math.copysign(abs(math.cos(v))**.7, math.cos(v))) * M, (z + .085 * k * math.copysign(abs(math.sin(v))**.7, math.sin(v))) * M) for v in np.linspace(0, 2 * math.pi, 33)] for x, z, k in ((3.74, 1.47, 1), (3.9, 1.42, 1.05), (4.2, 1.36, 1.05), (4.7, 1.31, .95), (5.2, 1.27, .6))]); mouth = surf_solid([[((x) * M, (2.65 + .175 * math.copysign(abs(math.cos(v))**.7, math.cos(v))) * M, (z + .062 * math.copysign(abs(math.sin(v))**.7, math.sin(v))) * M) for v in np.linspace(0, 2 * math.pi, 33)] for x, z in ((3.7, 1.475), (3.9, 1.425), (4.2, 1.38))])
nac = cut(cut(cut(NO, NI), w), mouth); wb = bx(5.55, 6.75, 2.42, 2.88, .9, 1.24); nac = cut(nac, wb)
A.both('Engine cowl, forward', 'skin', 'white', common(nac, bx(3.5, 5.0, 2, 3.4, 0, 3))); A.both('Engine nacelle, aft', 'skin', 'white', common(nac, bx(5.006, 8.2, 2, 3.4, 0, 3))); A.both('Engine air inlet', 'skin', 'metal', cut(cut(sc, mouth), NO))
for s in (-1, 1): ex = compound([cut(rod(m3((4.45, 2.65 + s * .28, 1.86)), m3((4.86, 2.65 + s * .53, 1.90)), 88), rod(m3((4.60, 2.65 + s * .37, 1.872)), m3((4.95, 2.65 + s * .585, 1.91)), 74))]); A.both('Exhaust stack ' + ('outboard' if s > 0 else 'inboard'), 'skin', 'hot', cut(ex, NO))
h, b = prop((3.60, 2.65, 1.86), 1.33, 5, .175, .235, 66, 26, phase=18); A.add('Propeller hub and spinner, right', 'skin', 'metal', h); A.add('Propeller blades, right', 'engine', 'dark', b); h, b = prop((3.60, -2.65, 1.86), 1.33, 5, .175, .235, 66, 26, phase=18); A.add('Propeller hub and spinner, left', 'skin', 'metal', h); A.add('Propeller blades, left', 'engine', 'dark', b)
A.log('engines')
# fuselage openings
rest = SKIN
fr = [[(.018, 2.33), (.60, 2.27), (.50, 2.70), (.018, 2.755)]]; fr = fr + [[(-a, c) for a, c in fr[0]]]
sd = [[(2.55, 2.20), (3.02, 2.20), (3.02, 2.62), (2.86, 2.62)], [(3.06, 2.20), (3.52, 2.22), (3.40, 2.60), (3.06, 2.62)]]
gl = [('Windshield, right', yz(fr[0], 2.0, 3.3)), ('Windshield, left', yz(fr[1], 2.0, 3.3))] + [('Side windows, right', compound([xz(p, .5, 1.2) for p in sd])), ('Side windows, left', compound([xz(p, -1.2, -.5) for p in sd]))]
for n, t in gl: A.add(n, 'skin', 'glass', common(rest, t)); rest = cut(rest, t)
for s, n in ((1, 'right'), (-1, 'left')):
    a, b = (.4, 1.2) if s > 0 else (-1.2, -.4); q = [xz(rr(x, x + .27, 2.08, 2.45, .13, n=7), a, b) for x in [4.15 + .68 * i for i in range(7)] if not (s < 0 and x > 8.0)]; t = compound(q); A.add('Cabin windows, ' + n, 'skin', 'glass', common(rest, t)); rest = cut(rest, t)
for n, s, x0, x1, z0, z1 in (('Airstair door', -1, 8.42, 9.12, 1.10, 2.45), ('Emergency exit', 1, 6.12, 6.72, 1.98, 2.55), ('Nose avionics bay door, right', 1, .95, 1.65, 1.62, 1.95), ('Nose avionics bay door, left', -1, .95, 1.65, 1.62, 1.95)):
    a, b = (.25, 1.2) if s > 0 else (-1.2, -.25); src = rest; A.add(n, 'skin', 'white', common(src, xz(rr(x0, x1, z0, z1, .08), a, b))); rest = cut(rest, xz(rr(x0, x1, z0, z1, .08, .007), a, b))
rest = cut(rest, [w, mirror_y(w)]); rest = cut(rest, bx(1.35, 2.35, -.17, .17, .8, 1.12)); rest = cut(rest, FN.W)
A.add('Radome', 'skin', 'belly', common(rest, bx(-.1, .62, -2, 2, 0, 4))); rest = cut(rest, bx(-.1, .626, -2, 2, 0, 4))
pl = [(0, .3), (15, .3), (15, 2.36), (13.2, 2.14), (11.6, 1.75), (10.2, 1.50), (8.8, 1.42), (.4, 1.42), (0, 1.42)]
st1 = [(0, 1.42), (8.8, 1.42), (10.2, 1.50), (11.6, 1.75), (13.2, 2.14), (15, 2.36), (15, 2.50), (13.2, 2.32), (11.6, 1.93), (10.2, 1.64), (8.8, 1.53), (0, 1.50)]
lo, bd = xz(pl, -2.1, 2.1), xz(st1, -2.1, 2.1); A.add('Fuselage lower skin', 'skin', 'belly', common(rest, lo)); A.add('Cheatline', 'skin', 'blue', common(rest, bd)); up = cut(rest, [lo, bd])
for i, (a, b) in enumerate(((0, 3.72), (3.725, 7.6), (7.605, 10.2), (10.205, 15))): A.add('Fuselage upper skin, section %d' % (i + 1), 'skin', 'white', common(up, bx(a, b, -2, 2, 0, 4)))
lettering(A, 'KESTREL', .30, F, OUT, 9.55, 11.35, 1.98, .3, 'blue')
# inside structure
for i, x in enumerate(np.arange(.9, 13.4, .42)): A.add('Fuselage frame FR%02d' % (i + 1), 'structure', 'primer', cut(F.frame(float(x), .024, .055, .012), [w, mirror_y(w)]) if 4.9 < x < 7.6 else F.frame(float(x), .024, .055, .012))
fl = lambda x0, x1, z: common(INN, bx(x0, x1, -1, 1, z - .02, z)); A.add('Cabin floor', 'structure', 'floor', fl(2.35, 10.2, 1.32)); A.add('Forward pressure bulkhead', 'structure', 'primer', F.plate(2.3, .024, .02)); A.add('Aft pressure bulkhead', 'structure', 'primer', F.plate(10.25, .024, .02))
# landing gear
gear(A, 'Nose gear', 1.95, 0, 1.08, .25, .17, leg=.045, x_top=1.95, brace=(1.45, 0, 1.12))
for s, n in ((1, 'right'), (-1, 'left')): gear(A, 'Main gear, ' + n, 6.15, 2.65 * s, 1.28, .29, .17, twin=.36, leg=.05, brace=(5.6, 2.65 * s, 1.25))
A.both('Main gear door', 'skin', 'white', compound([bx(5.6, 6.7, 2.42, 2.432, .78, 1.13), bx(5.6, 6.7, 2.868, 2.88, .78, 1.13)])); A.both('Nose gear door', 'skin', 'belly', bx(1.4, 2.3, .15, .16, .70, .97))
A.add('Antennas', 'skin', 'dark', compound([Surface([(2.84, 4.9, .30, 0, .1), (3.12, 5.05, .16, 0, .1)], 'z').solid(), Surface([(2.84, 8.3, .26, 0, .1), (3.06, 8.42, .14, 0, .1)], 'z').solid(), Surface([(.62, 7.9, .24, 0, .1), (.93, 7.8, .3, 0, .1)], 'z').solid()]))
A.log('structure')
# zones of the demo's zonal analysis, as boxes, and what is installed in them
Z = lambda c, n, *b: A.zones.append((c, n, b))
Z('Z-NOSE', 'Nose avionics bay', .3, 2.3, -.75, .75, 1.12, 2.3); Z('Z-NLGB', 'Nose landing gear bay', 1.3, 2.4, -.3, .3, .6, 1.12); Z('Z-FDCK', 'Flight deck and instrument panel', 2.3, 3.9, -.84, .84, 1.32, 2.85); Z('Z-CABIN', 'Passenger cabin and pressure vessel', 3.9, 10.25, -.84, .84, 1.32, 2.88); Z('Z-CWG', 'Center wing / fuel gallery', 5.0, 7.5, -.95, .95, .9, 1.32)
Z('Z-BATT', 'Battery and hot-battery bus bay', 7.5, 8.6, -.7, .7, .9, 1.32); Z('Z-AFTE', 'Aft fuselage equipment bay', 10.25, 11.9, -.75, .75, 1.05, 2.85); Z('Z-TCONE', 'Tail cone and empennage runs', 11.9, 14.3, -2.9, 2.9, 1.5, 4.7)
for s, c, q in ((-1, 'L', ('Left', 'left')), (1, 'R', ('Right', 'right'))):
    y = lambda a, b: (a * s, b * s) if s > 0 else (b * s, a * s); Z('Z-NAC' + c, q[0] + ' nacelle', 3.4, 8.1, *y(2.2, 3.1), 1.24, 2.25); Z('Z-MLG' + ('R' if s > 0 else 'W'), q[0] + ' main landing gear wheel well', 5.5, 6.8, *y(2.4, 2.9), 0, 1.24); Z('Z-WBX' + c, q[0] + ' wing box and fuel bay', 5.0, 7.5, *y(3.1, 8.9), 1.0, 2.3)
U = lambda i, n, p, s, y, z, **k: A.units.append((i, n, p, s, y, z, k))
U('LRU-FCS-01', 'Elevator servo channel A', (12.5, -.1, 2.35), (.24, .10, .10), 'fcs', 'Z-TCONE'); U('LRU-FCS-02', 'Elevator servo channel B', (12.5, .1, 2.35), (.24, .10, .10), 'fcs', 'Z-TCONE'); U('LRU-FCS-03', 'Flight control computer', (1.75, -.30, 1.55), (.36, .20, .20), 'fcs', 'Z-NOSE')
U('LRU-FCS-04', 'Aileron servo channel A', (6.34, -6.6, 1.735), (.17, .07, .07), 'fcs', 'Z-WBXL'); U('LRU-FCS-05', 'Aileron servo channel B', (6.34, 6.6, 1.735), (.17, .07, .07), 'fcs', 'Z-WBXR'); U('FCS-RUD', 'Rudder servo', (12.3, 0, 2.1), (.24, .10, .10), 'fcs', 'Z-TCONE'); U('FCS-TRIM', 'Pitch trim actuator', (13.05, 0, 4.46), (.20, .08, .08), 'fcs', 'Z-TCONE')
for s, c, k in ((-1, 'PRL', 'Left'), (1, 'PRR', 'Right')):
    n = 1 if s < 0 else 2; zc = 'Z-NAC' + k[0]; U('LRU-%s-01' % c, k + ' FADEC', (5.55, s * 2.80, 1.86), (.28, .14, .22), 'prop', zc); U('ENG-%d' % n, k + ' engine', (4.75, s * 2.65, 1.80), (1.55, .50, .50), 'prop', zc, kind='eng'); U('LRU-EPS-0%d' % n, 'Starter-generator %d' % n, (5.72, s * 2.52, 1.70), (.32, .17, .17), 'eps', zc); U('FUE-SOV-%d' % n, 'Fuel shut-off valve, ' + k.lower(), (6.1, s * 2.65, 1.75), (.12, .10, .10), 'fuel', zc); U('FPR-LOOP-%d' % n, 'Fire detection loop, ' + k.lower(), (4.8, s * 2.65, 2.09), (1.0, .02, .02), 'safe', zc, kind='plain'); U('FPR-BTL-%d' % n, 'Fire extinguisher bottle, ' + k.lower(), (6.55, s * 2.65, 1.62), (.26, .14, .14), 'safe', zc)
    wz = 'Z-WBX' + k[0]; I_ = W.I if s > 0 else mirror_y(W.I); U('FUE-TK-%d' % n, k + ' wing tank', (6.0, s * 4.95, 1.55), (1.25, 3.6, .9), 'fuel', wz, kind='tank', within=I_, ext=True); U('FUE-BP-%d' % n, 'Boost pump, ' + k.lower(), (6.55, s * 3.3, 1.355), (.12, .09, .09), 'fuel', wz)
    mz = 'Z-MLG' + ('W' if s < 0 else 'R'); U('LDG-ACT-%d' % n, k + ' gear actuator', (5.85, s * 2.65, 1.20), (.40, .07, .07), 'ldg', mz, ext=True)
U('LRU-EPS-03', 'Bus power control unit', (1.75, .30, 1.55), (.36, .22, .22), 'eps', 'Z-NOSE'); U('LRU-AVI-01', 'Primary flight display', (2.62, -.36, 2.10), (.05, .30, .22), 'avi', 'Z-FDCK'); U('AVI-PFD-2', 'Primary flight display 2', (2.62, .36, 2.10), (.05, .30, .22), 'avi', 'Z-FDCK'); U('AVI-MFD', 'Multifunction display', (2.62, 0, 2.10), (.05, .30, .22), 'avi', 'Z-FDCK')
U('LRU-AVI-02', 'Air data computer 1', (1.25, -.24, 1.72), (.26, .13, .13), 'avi', 'Z-NOSE'); U('LRU-AVI-03', 'Air data computer 2', (1.25, .24, 1.72), (.26, .13, .13), 'avi', 'Z-NOSE'); U('LRU-SBY-01', 'Standby attitude module', (2.62, -.60, 2.02), (.10, .09, .09), 'avi', 'Z-FDCK'); U('LRU-LDG-01', 'Brake control unit', (2.05, 0, 1.30), (.24, .16, .12), 'ldg', 'Z-NOSE'); U('LRU-LDG-02', 'Brake accumulator', (2.02, .30, 1.27), (.26, .11, .11), 'hyd', 'Z-NOSE'); U('NAV-WXR', 'Weather radar', (.42, 0, 1.42), (.10, .30, .30), 'nav', 'Z-NOSE')
U('LDG-STR', 'Nosewheel steering unit', (1.95, 0, 1.03), (.16, .10, .10), 'ldg', 'Z-NLGB', ext=True); U('FUE-XF', 'Crossfeed valve', (6.1, 0, 1.12), (.12, .12, .12), 'fuel', 'Z-CWG'); U('FUE-GAL', 'Refuel gallery', (6.4, 0, 1.12), (.10, .9, .08), 'fuel', 'Z-CWG', kind='plain'); U('EPS-BAT-1', 'Main battery', (7.95, -.24, 1.09), (.40, .24, .20), 'bat', 'Z-BATT', kind='pack'); U('EPS-BAT-2', 'Standby battery', (7.95, .22, 1.07), (.26, .17, .16), 'bat', 'Z-BATT', kind='pack'); U('EPS-HOT', 'Hot battery bus', (8.35, 0, 1.09), (.16, .30, .15), 'eps', 'Z-BATT')
U('EPS-INV', 'Static inverter', (10.75, -.28, 1.55), (.32, .22, .20), 'eps', 'Z-AFTE'); U('COM-ELT', 'Emergency locator transmitter', (11.3, .20, 2.35), (.22, .10, .10), 'com', 'Z-AFTE'); U('OXY-BTL', 'Oxygen bottle', (10.8, .30, 1.62), (.58, .19, .19), 'ecs', 'Z-AFTE'); U('EPS-JB', 'Aft junction box', (11.35, -.18, 1.75), (.24, .18, .18), 'eps', 'Z-AFTE'); U('ECS-ACM', 'Air cycle machine', (10.85, 0, 2.4), (.44, .30, .28), 'ecs', 'Z-AFTE')
for i, x in enumerate((3.02,)): [U('SEAT-FD-%d' % (1 if s < 0 else 2), 'Flight deck seat, ' + ('left' if s < 0 else 'right'), (3.35, s * .38, 1.86), (.60, .46, 1.04), 'cabin', 'Z-FDCK') for s in (-1, 1)]
for i in range(4): [U('SEAT-%d%s' % (i + 1, 'A' if s < 0 else 'B'), 'Passenger seat %d%s' % (i + 1, 'A' if s < 0 else 'B'), (4.75 + i * 1.0, s * .44, 1.85), (.66, .50, 1.02), 'cabin', 'Z-CABIN') for s in (-1, 1)]
R = lambda n, k, d, p: A.routes.append((n, k, d, p))
for s, k in ((-1, 'left'), (1, 'right')):
    R('Generator feeder, ' + k, 'wire', .025, [(5.75, s * 2.5, 1.62), (5.75, s * 2.35, 1.30), (5.75, s * .6, 1.14), (5.2, s * .6, 1.2), (2.2, s * .6, 1.24), (1.9, s * .3, 1.45)]); R('Fuel feed, ' + k, 'fuel', .022, [(6.5, s * 3.3, 1.37), (6.2, s * 2.7, 1.32), (6.1, s * 2.65, 1.7), (5.3, s * 2.65, 1.62)]); R('Brake line, ' + k, 'hyd', .012, [(2.02, s * .3, 1.22), (2.4, s * .45, 1.2), (5.9, s * .5, 1.16), (6.1, s * 2.55, 1.28), (6.15, s * 2.62, .5)]); R('Bleed duct, ' + k, 'bleed', .05, [(5.2, s * 2.55, 1.95), (6.0, s * 2.4, 1.36), (6.55, s * .7, 1.16), (8.8, s * .5, 1.2), (10.4, s * .4, 1.3), (10.7, s * .15, 2.3)])
    R('Elevator control run ' + ('A' if s < 0 else 'B'), 'wire', .014, [(1.8, s * .3, 1.45), (2.3, s * .72, 1.7), (3.5, s * .77, 1.62), (10.2, s * .74, 1.62), (11.6, s * .4, 1.9), (12.45, s * .1, 2.32)]); R('Aileron control run, ' + k, 'wire', .012, [(5.5, s * .75, 1.6), (6.62, s * .8, 1.22), (6.62, s * 3.4, 1.36), (6.34, s * 6.6, 1.735)])
R('Crossfeed line', 'fuel', .022, [(6.5, -3.3, 1.35), (6.1, -.9, 1.14), (6.1, .9, 1.14), (6.5, 3.3, 1.35)]); R('Battery feeder', 'wire', .025, [(7.8, -.2, 1.22), (7.3, -.4, 1.26), (2.3, -.4, 1.22), (1.9, .2, 1.45)])
A.save()
