import sys; sys.path.insert(0, '/home/claude/cad')
from acft import *
A = Aircraft('vayu')
F = Body([(0, 1.10, 1.10, .002), (.1, .95, 1.24, .19), (.4, .77, 1.42, .42), (.9, .63, 1.66, .61), (1.4, .57, 1.90, .72, 2.3, 2.2), (1.9, .55, 2.05, .78, 2.6, 2.4), (2.5, .55, 2.12, .80, 2.8, 2.5), (3.8, .55, 2.13, .80, 2.8, 2.5), (4.6, .64, 2.12, .74, 2.6, 2.4), (5.4, .90, 2.07, .56, 2.4, 2.2), (6.1, 1.25, 1.99, .33), (6.6, 1.52, 1.91, .16), (6.8, 1.62, 1.86, .09)], 1.2, step=.2)
OUT = F.solid(); INN = F.solid(.016, x0=.04, x1=6.65); SKIN = cut(OUT, INN); A.env.append(OUT); A.log('body', valid(OUT), valid(SKIN))
BY, BZ = 2.55, 2.20
W = Surface([(0, 3.05, 1.70, 2.12, .15), (.8, 3.10, 1.65, 2.13, .15), (BY, 3.45, 1.42, 2.17, .145), (6.0, 4.35, .82, 2.27, .12), (6.12, 4.42, .72, 2.275, .10)], camber=.014)
sad = Body([(2.5, 2.03, 2.05, .12), (2.75, 1.9, 2.16, .40), (3.2, 1.8, 2.27, .56), (3.9, 1.8, 2.30, .60), (4.7, 1.8, 2.24, .52), (5.5, 1.8, 2.11, .30), (5.9, 1.9, 2.02, .12)], .01, n1=1); sad.xs = list(np.linspace(2.5, 5.9, 20)); SD = sad.solid(); A.env.append(SD); BW = fuse(OUT, SD)
w = W.build(A, 'Wing skin', skin=.009, upto=6.0, body=BW, mat='white', panels=[('Inboard elevon', .95, 2.30, .74, 1.05, 'solid', 'gray'), ('Outboard elevon', 2.80, 5.85, .72, 1.05, 'solid', 'gray'), ('Leading edge, inboard', .95, 2.35, -.05, .07, 'skin', 'gray'), ('Leading edge, outboard', 2.75, 5.9, -.05, .08, 'skin', 'gray')]); wm = mirror_y(w)
for f, n in ((.18, 'Wing front spar'), (.66, 'Wing rear spar')): A.both(n, 'structure', 'primer', common(W.I, W.panel(0, 5.95, f, f + .02)))
for i, y in enumerate(np.arange(.3, 5.9, .45)): A.both('Wing rib %02d' % (i + 1), 'structure', 'primer', common(W.I, W.panel(y, y + .006, .2, .66)))
# tip fins with rudders
TF = Surface([(1.92, 4.62, .42, 6.10, .09), (2.22, 4.38, .80, 6.10, .10), (3.20, 4.95, .46, 6.16, .10), (3.26, 5.03, .34, 6.163, .08)], 'z'); TF.build(A, 'Tip fin', mat='copper', panels=[('Rudder', 2.34, 3.12, .66, 1.06, 'solid', 'copper')])
A.log('wing')
# booms and eight lift rotors
NB = Body([(-.55, BZ - .03, BZ + .03, .03), (-.4, BZ - .10, BZ + .08, .09), (0, BZ - .14, BZ + .11, .125), (.8, BZ - .15, BZ + .12, .14), (4.0, BZ - .16, BZ + .13, .15), (7.6, BZ - .13, BZ + .11, .125), (8.3, BZ - .08, BZ + .08, .08), (8.6, BZ - .02, BZ + .04, .03)], .01, n1=1, y=BY); NB.xs = list(np.linspace(-.55, 8.6, 30)); BO = NB.solid(); BI = NB.solid(.008); A.env += [BO, mirror_y(BO)]
bs = cut(cut(BO, BI), w); RX = (.10, 1.98, 5.92, 7.80); RZ = BZ + .36
for i, (a, b, n) in enumerate(((-1, 1.04, 'nose'), (1.045, 4.0, 'forward'), (4.005, 6.86, 'aft'), (6.865, 9, 'tail'))): A.both('Rotor boom, ' + n, 'skin', 'copper' if i in (0, 3) else 'white', common(bs, bx(a, b, 2, 3.2, 1.5, 3)))
num = {(-1, 0): 1, (1, 0): 2, (-1, 3): 3, (1, 3): 4, (-1, 1): 5, (1, 1): 6, (-1, 2): 7, (1, 2): 8}
for (s, i), k in num.items():
    x = RX[i]; pod = turn(rv([(-.17, 0), (-.165, .06), (-.12, .105), (0, .115), (.17, .11), (.20, .085), (.20, 0)], (0, 0, 0), ((0, 6),)), (0, 1, 0), -90); pod = move(pod, m3((x, s * BY, BZ + .06))); A.add('Lift motor pod %d' % k, 'skin', 'gray', cut(pod, BO if s > 0 else mirror_y(BO)))
    cw = (i + (s > 0)) % 2; h, b = prop((x, BY if cw == 0 else -BY, RZ), .88, 3, .085, .105, 24, 10, axis='z', phase=25 + 17 * k)
    if (s > 0) != (cw == 0): h, b = mirror_y(h), mirror_y(b)
    A.add('Lift rotor hub %d' % k, 'engine', 'metal', h); A.add('Lift rotor blades %d' % k, 'engine', 'dark', b)
A.log('booms')
# cruise propellers on the wing
CY = 4.35; CZ = W.h(CY) - .01; x0 = W.le(CY); NA = Body([(x0 - .52, CZ - .085, CZ + .085, .085), (x0 - .44, CZ - .125, CZ + .115, .12), (x0 - .15, CZ - .15, CZ + .135, .14), (x0 + .3, CZ - .145, CZ + .13, .135), (x0 + .8, CZ - .09, CZ + .10, .09), (x0 + 1.2, CZ - .01, CZ + .05, .03)], .01, n1=1, y=CY); NA.xs = list(np.linspace(x0 - .52, x0 + 1.2, 16)); NO = NA.solid(); A.env += [NO, mirror_y(NO)]; A.both('Cruise motor nacelle', 'skin', 'white', cut(cut(NO, NA.solid(.008)), w))
h, b = prop((x0 - .57, CY, CZ), .80, 5, .085, .115, 60, 26, phase=10)
for s, k in ((1, 'right'), (-1, 'left')): A.add('Cruise propeller hub, ' + k, 'skin', 'metal', h if s > 0 else mirror_y(h)); A.add('Cruise propeller blades, ' + k, 'engine', 'dark', b if s > 0 else mirror_y(b))
A.log('cruise')
# cabin glazing, doors
A.add('Wing fairing', 'skin', 'white', cut(cut(SD, sad.solid(.01)), [OUT, w, wm]))
K = Skin(A, cut(SKIN, [w, wm]))
ws = xz([(.98, 1.47), (1.62, 1.33), (1.66, 2.3), (.98, 2.3)], -.9, .9); K.take('Windshield', 'glass', ws)
for s, k in ((1, 'right'), (-1, 'left')):
    a, b = (.3, 1.1) if s > 0 else (-1.1, -.3); dr = [(1.72, .86), (2.62, .80), (2.66, 1.94), (1.80, 1.90)]; wn = [(1.70, 1.32), (2.60, 1.30), (2.62, 1.86), (1.72, 1.80)]; w2 = [(2.70, 1.30), (3.52, 1.32), (3.34, 1.86), (2.70, 1.87)]; w3 = [(3.60, 1.34), (4.16, 1.42), (3.92, 1.80), (3.42, 1.85)]
    K.take('Side windows, ' + k, 'glass', compound([xz(q, a, b) for q in (wn, w2, w3)]))
    K.take('Cabin door, ' + k, 'white', xz(rr(1.74, 2.62, .84, 1.29, .05), a, b), xz(rr(1.74, 2.62, .84, 1.29, .05, .005), a, b)); K.take('Aft battery bay door, ' + k, 'white', xz(rr(4.22, 5.05, .98, 1.32, .05), a, b), xz(rr(4.22, 5.05, .98, 1.32, .05, .005), a, b))
    K.take('Radiator inlet, ' + k, 'dark', xz(rr(5.22, 5.62, 1.42, 1.60, .05), .2 * s if s > 0 else -1, 1 if s > 0 else -.2))
K.take('Sensor nose', 'dark', bx(-.1, .26, -1, 1, 0, 3), bx(-.1, .264, -1, 1, 0, 3))
lo = xz([(0, .2), (7, .2), (7, 1.66), (6.1, 1.32), (5.4, 1.02), (4.6, .80), (3.8, .74), (1.2, .78), (.4, .98), (0, 1.1)], -1.2, 1.2); st = xz([(0, 1.1), (.4, .98), (1.2, .78), (3.8, .74), (4.6, .80), (5.4, 1.02), (6.1, 1.32), (7, 1.66), (7, 1.74), (6.1, 1.42), (5.4, 1.10), (4.6, .87), (3.8, .80), (1.2, .84), (.4, 1.04), (0, 1.14)], -1.2, 1.2)
K.take('Fuselage lower skin', 'belly', lo); K.take('Stripe', 'copper', st)
for i, (a, b) in enumerate(((0, 2.665), (2.668, 4.19), (4.193, 7))): A.add('Fuselage upper skin, section %d' % (i + 1), 'skin', 'white', common(K.r, bx(a, b, -2, 2, 0, 3)))
lettering(A, 'VAYU', .22, F, OUT, 4.36, 4.98, 1.52, .3, 'copper')
for i, x in enumerate((.55, .95, 1.42, 1.9, 2.66, 3.4, 4.12, 4.6, 5.15, 5.7, 6.2)): A.add('Fuselage frame FR%02d' % (i + 1), 'structure', 'primer', F.frame(float(x), .018, .04, .01))
A.add('Cabin floor', 'structure', 'floor', common(INN, bx(1.0, 4.1, -1, 1, .885, .90))); A.add('Fire bulkhead behind the cabin', 'structure', 'primer', F.plate(4.13, .018, .014)); A.add('Bulkhead ahead of the thermal bay', 'structure', 'primer', F.plate(5.18, .018, .012)); A.add('Avionics shelf', 'structure', 'primer', common(INN, bx(4.16, 5.16, -.7, .7, 1.50, 1.51)))
# fixed gear in fairings
gear(A, 'Nose gear', .95, 0, .72, .17, .12, leg=.032, x_top=1.0)
for s, k in ((1, 'right'), (-1, 'left')): gear(A, 'Main gear, ' + k, 4.35, s * 1.05, .92, .20, .14, leg=.03, x_top=4.25, y_top=s * .55)
for n, x, y, r, L in (('Nose wheel', .95, 0, .17, .34), ('Main wheel', 4.35, 1.05, .20, .42)):
    pt = tube([(x - L, y, r + .06, .03, .03), (x - L * .75, y, r + .07, .085, .10), (x - L * .2, y, r + .08, .115, .15), (x + L * .4, y, r + .09, .10, .12), (x + L * 1.0, y, r + .11, .05, .06), (x + L * 1.45, y, r + .13, .012, .015)]); pt = cut(pt, bx(x - r - .02, x + r + .02, y - .085, y + .085, 0, r * 2 + .008)); (A.both if y else A.add)(n + ' fairing', 'skin', 'white', pt)
A.log('fuselage and gear')
Z = lambda c, n, *b: A.zones.append((c, n, b)); C2 = lambda s, a, b: (a, b) if s > 0 else (-b, -a)
Z('Z-NOSE', 'Nose bay', 0, 1.0, -.65, .65, .6, 1.75); Z('Z-FCC', 'Avionics bay', 4.14, 5.17, -.72, .72, 1.5, 2.13); Z('Z-CAB', 'Cabin and flight deck', 1.0, 4.13, -.8, .8, .9, 2.0); Z('Z-PACK-F', 'Forward battery bay, packs 1 to 3', 1.05, 4.13, -.72, .72, .55, .885); Z('Z-PACK-A', 'Aft battery bay, packs 4 to 6', 4.14, 5.17, -.72, .72, .62, 1.5); Z('Z-THM', 'Thermal management bay', 5.19, 6.4, -.6, .6, .9, 2.05); Z('Z-LDG', 'Landing gear', .6, 5.0, -1.3, 1.3, 0, .75); Z('Z-EWIS', 'High-voltage and signal routing spine', 1.4, 6.0, -.5, .5, 2.0, 2.3)
for s, k, q in ((-1, 'L', 'left'), (1, 'R', 'right')): Z('Z-BOOM-F' + k, 'Forward-%s rotor boom' % q, -.8, 2.95, *C2(s, 1.6, 3.5), 1.95, 2.8); Z('Z-BOOM-A' + k, 'Aft-%s rotor boom' % q, 4.9, 8.8, *C2(s, 1.6, 3.5), 1.95, 2.8); Z('Z-WING-' + k, q.capitalize() + ' wing', 3.0, 5.5, *C2(s, .8, 6.3), 1.8, 3.3)
U = lambda i, n, p, s, y, z, **k: A.units.append((i, n, p, s, y, z, k))
for i, (y, k) in enumerate(((-.12, 1), (.12, 2))): U('ADP-%d' % k, 'Air data probe %d' % k, (.12, y, 1.02), (.16, .02, .02), 'avi', 'Z-NOSE', kind='act')
U('IRS-1', 'Inertial and air data unit 1', (.62, -.22, 1.08), (.20, .15, .13), 'nav', 'Z-NOSE'); U('IRS-2', 'Inertial and air data unit 2', (.62, .22, 1.08), (.20, .15, .13), 'nav', 'Z-NOSE'); U('IRS-3', 'Inertial and air data unit 3', (.62, 0, 1.28), (.20, .15, .13), 'nav', 'Z-NOSE'); U('OBS', 'Obstacle sensor', (.20, 0, 1.12), (.10, .16, .10), 'nav', 'Z-NOSE'); U('ANT-F', 'Forward antenna unit', (.50, 0, .96), (.14, .14, .05), 'com', 'Z-NOSE')
for i, L in enumerate('ABC'): U('FCC-' + L, 'Flight control computer, lane ' + L, (4.38, (-.36, 0, .36)[i], 1.63), (.32, .20, .18), 'fcs', 'Z-FCC'); U('MON-' + L, 'Control law monitor ' + L, (4.75, (-.36, 0, .36)[i], 1.60), (.20, .18, .13), 'fcs', 'Z-FCC')
for i in (0, 1): U('GWY-%d' % (i + 1), 'Control bus gateway %d' % (i + 1), (5.02, (-.2, .2)[i], 1.59), (.16, .20, .12), 'com', 'Z-FCC')
U('DSP-1', 'Primary display', (1.42, 0, 1.33), (.04, .46, .22), 'avi', 'Z-CAB'); U('DSP-2', 'Standby display', (1.42, .33, 1.33), (.04, .13, .13), 'avi', 'Z-CAB'); U('INC-L', 'Control inceptor, left', (1.75, -.30, 1.22), (.07, .07, .16), 'fcs', 'Z-CAB', kind='act'); U('INC-R', 'Control inceptor, right', (1.75, .30, 1.22), (.07, .07, .16), 'fcs', 'Z-CAB', kind='act'); U('CAB-PDU', 'Cabin power distribution unit', (3.95, .3, 1.02), (.22, .24, .20), 'eps', 'Z-CAB')
U('SEAT-1', 'Pilot seat', (2.10, 0, 1.40), (.60, .50, .98), 'cabin', 'Z-CAB'); [U('SEAT-%d' % (2 + i), 'Passenger seat %d' % (i + 1), (x, y, 1.40), (.60, .46, .98), 'cabin', 'Z-CAB') for i, (x, y) in enumerate(((2.86, -.36), (2.86, .36), (3.56, -.36), (3.56, .36)))]
for i in range(3): U('PACK-%d' % (i + 1), 'High-voltage battery pack %d' % (i + 1), (1.72 + i * .80, 0, .735), (.72, 1.02, .22), 'bat', 'Z-PACK-F', kind='pack', col=(.86, .55, .12))
for i in range(3): U('PACK-%d' % (i + 4), 'High-voltage battery pack %d' % (i + 4), (4.62, 0, .90 + .20 * i), (.76, .86, .17), 'bat', 'Z-PACK-A', kind='pack')
U('CNT-F', 'Contactor box, forward', (1.24, .26, .755), (.16, .26, .13), 'eps', 'Z-PACK-F'); U('BMS-F', 'Battery management unit, forward', (1.24, -.26, .755), (.16, .26, .13), 'eps', 'Z-PACK-F'); U('CNT-A', 'Contactor box, aft', (5.08, .26, 1.24), (.12, .24, .18), 'eps', 'Z-PACK-A'); U('BMS-A', 'Battery management unit, aft', (5.08, -.26, 1.24), (.12, .24, .18), 'eps', 'Z-PACK-A'); U('VNT-F', 'Pack vent, forward', (3.95, 0, .72), (.10, .5, .08), 'safe', 'Z-PACK-F', kind='plain'); U('VNT-A', 'Pack vent, aft', (4.22, 0, .86), (.06, .5, .12), 'safe', 'Z-PACK-A', kind='plain')
for (s, i), k in num.items():
    z = 'Z-BOOM-%s%s' % ('F' if i < 2 else 'A', 'L' if s < 0 else 'R'); U('LM-%d' % k, 'Lift motor %d' % k, (RX[i], s * BY, BZ + .13), (.17, .17, .16), 'prop', z, kind='rot', ext=True); U('LC-%d' % k, 'Lift motor controller %d' % k, (RX[i] + (.42 if i in (0, 2) else -.42), s * BY, BZ - .02), (.32, .15, .10), 'eps', z)
for s, k, q in ((-1, 'L', 'left'), (1, 'R', 'right')):
    z = 'Z-WING-' + k; U('CM-' + k, 'Cruise motor, ' + q, (x0 - .30, s * CY, CZ - .005), (.26, .19, .19), 'prop', z, kind='rot'); U('CC-' + k, 'Cruise motor controller, ' + q, (x0 + .10, s * CY, CZ - .06), (.30, .14, .08), 'eps', z)
    for n, y, f in (('ELVI', 1.7, .60), ('ELVO', 3.6, .56)): U('%s-%s' % (n, k), 'Elevon actuator, ' + ('inboard ' if n == 'ELVI' else 'outboard ') + q, (W.at(y, f), s * y, W.h(y) + .012), (.20, .07, .07), 'fcs', z)
    U('RUDA-' + k, 'Rudder actuator, ' + q, (4.80, s * 6.10, 2.34), (.15, .04, .04), 'fcs', z)
for i, s in enumerate((-1, 1)): U('PMP-%d' % (i + 1), 'Coolant pump, loop %d' % (i + 1), (5.42, s * .20, 1.24), (.20, .12, .12), 'ecs', 'Z-THM'); U('RAD-%d' % (i + 1), 'Radiator, loop %d' % (i + 1), (5.42, s * .28, 1.60), (.34, .10, .26), 'ecs', 'Z-THM', kind='pack'); U('RES-%d' % (i + 1), 'Coolant reservoir, loop %d' % (i + 1), (5.78, s * .14, 1.52), (.16, .16, .20), 'ecs', 'Z-THM', kind='rot')
U('BRK-L', 'Wheel brake, left', (4.35, -.94, .20), (.16, .05, .16), 'ldg', 'Z-LDG', ext=True, kind='rot'); U('BRK-R', 'Wheel brake, right', (4.35, .94, .20), (.16, .05, .16), 'ldg', 'Z-LDG', ext=True, kind='rot'); U('PRK', 'Parking brake unit', (3.98, .32, .66), (.10, .14, .09), 'ldg', 'Z-LDG', ext=True); U('STR', 'Nosewheel steering actuator', (1.0, 0, .69), (.16, .06, .06), 'ldg', 'Z-LDG', ext=True)
R = lambda n, k, d, p: A.routes.append((n, k, d, p))
R('High-voltage bus spine 1', 'hv', .03, [(1.6, -.09, 2.02), (2.6, -.09, 2.08), (5.0, -.09, 2.08), (5.6, -.09, 2.0)]); R('High-voltage bus spine 2', 'hv', .03, [(1.6, .09, 2.02), (2.6, .09, 2.08), (5.0, .09, 2.08), (5.6, .09, 2.0)]); R('Control bus', 'wire', .012, [(1.5, 0, 1.4), (1.62, .0, 1.95), (2.6, 0, 2.10), (4.4, 0, 2.08), (4.45, 0, 1.72)]); R('Sensor harness', 'wire', .012, [(.62, .1, 1.16), (1.1, .42, 1.2), (1.6, .66, 1.3), (3.9, .72, 1.4), (4.38, .5, 1.62)])
for s, q in ((-1, 'left'), (1, 'right')):
    R('Pack riser, forward ' + q, 'hv', .025, [(1.3, s * .3, .81), (1.42, s * .62, .95), (1.72, s * .70, 1.3), (1.9, s * .5, 1.88), (2.1, s * .09, 2.04)]); R('Pack riser, aft ' + q, 'hv', .025, [(5.06, s * .26, 1.3), (5.1, s * .42, 1.7), (4.95, s * .3, 2.0), (4.9, s * .09, 2.08)])
    R('Rotor feed, ' + q, 'hv', .024, [(3.6, s * .09, 2.08), (3.6, s * .6, 2.14), (3.75, s * BY, 2.18)]); R('Boom feed, ' + q, 'hv', .022, [(.5, s * BY, 2.12), (3.75, s * BY, 2.11), (7.4, s * BY, 2.13)]); R('Cruise motor feed, ' + q, 'hv', .02, [(3.78, s * BY, 2.18), (x0 + .25, s * CY, CZ)]); R('Elevon and rudder harness, ' + q, 'wire', .010, [(4.4, s * .3, 1.75), (4.3, s * .5, 2.1), (W.at(1.7, .52), s * 1.7, 2.155), (W.at(3.6, .50), s * 3.6, 2.21), (4.74, s * 5.95, 2.27)])
    R('Coolant loop, ' + q, 'cool', .022, [(5.42, s * .2, 1.2), (5.15, s * .5, 1.05), (4.6, s * .5, .86), (4.1, s * .56, .80), (1.7, s * .56, .80)]); R('Brake line, ' + q, 'hyd', .008, [(1.75, s * .2, .93), (3.9, s * .68, .92), (4.25, s * .55, .88), (4.35, s * .96, .3)])
A.save()
