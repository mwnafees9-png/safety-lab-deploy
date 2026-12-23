import sys; sys.path.insert(0, '/home/claude/cad')
from acft import *
A = Aircraft('barracuda')
F = Body([(0, .99, .99, .001), (.05, .935, 1.045, .062), (.2, .875, 1.10, .125), (.45, .825, 1.17, .18), (.75, .80, 1.225, .215, 2.4, 2.2), (1.1, .79, 1.25, .235, 2.7, 2.3), (2.0, .79, 1.25, .235, 2.7, 2.3), (2.45, .81, 1.22, .215, 2.4, 2.2), (2.85, .86, 1.17, .165), (3.08, .895, 1.135, .125)], .6, step=.1)
AX = 1.015; OUT = F.solid(); INN = F.solid(.006, x0=.02, x1=3.06)
sp = Body([(1.42, 1.20, 1.335, .10), (1.6, 1.15, 1.365, .125), (1.9, 1.15, 1.375, .125), (2.4, 1.12, 1.345, .095), (2.8, 1.10, 1.275, .06), (3.05, 1.09, 1.18, .02)], .01, n1=1); sp.xs = list(np.linspace(1.42, 3.05, 22)); SO = sp.solid()
# air path: top inlet, S duct, fan, nozzle
D = [(1.40, 0, 1.29, .085, .042), (1.55, 0, 1.285, .088, .045), (1.75, 0, 1.25, .09, .062), (1.95, 0, 1.17, .10, .085), (2.12, 0, 1.08, .118, .112), (2.26, 0, AX, .132, .132), (2.50, 0, AX, .132, .132), (2.75, 0, AX, .122, .122), (3.0, 0, AX, .106, .106), (3.12, 0, AX, .100, .100)]
_x = [q[0] for q in D]; _f = [PchipInterpolator(_x, [q[k] for q in D]) for k in range(5)]; D = [tuple(float(f(x)) for f in _f) for x in np.linspace(_x[0], _x[-1], 30)]; DU = tube(D); DO = tube([(x, y, z, a + .003, b + .003) for x, y, z, a, b in D[1:-1]]); A.env += [OUT, SO]; BW = fuse(OUT, SO); A.log('body', valid(OUT), valid(SO), valid(DU), valid(BW))
W = Surface([(0, 1.12, .78, .955, .11), (1.40, 1.66, .34, .985, .095), (1.47, 1.72, .26, .987, .085), (1.50, 1.79, .16, .988, .07)], camber=.012)
w = W.build(A, 'Wing skin', skin=.0025, upto=1.41, body=BW, mat='slate', gap=.0025, panels=[('Flap', .27, .78, .74, 1.05, 'solid', 'slate2'), ('Aileron', .80, 1.36, .72, 1.05, 'solid', 'slate2'), ('Leading edge', .26, 1.38, -.05, .08, 'skin', 'dk')]); wm = mirror_y(w)
q = [p for p in A.parts if p[0].startswith('Wing skin')]; A.parts = [p for p in A.parts if p not in q]
for n, g, m, s in q: t = W.panel(1.385, 1.6, -.2, 1.2); t = t if 'right' in n else mirror_y(t); A.add(n, g, m, cut(s, t)); A.add(n.replace('Wing skin', 'Wing tip'), g, 'amber', common(s, t))
for f, n in ((.22, 'Wing front spar'), (.66, 'Wing rear spar')): A.both(n, 'structure', 'primer', common(W.I, W.panel(0, 1.4, f, f + .02)))
for i, y in enumerate(np.arange(.28, 1.4, .16)): A.both('Wing rib %d' % (i + 1), 'structure', 'primer', common(W.I, W.panel(y, y + .003, .24, .66)))
# V tail, 38 degrees up from flat is too shallow: 48
VT = Surface([(0, 2.30, .56, 0, .10), (.80, 2.72, .30, 0, .09), (.84, 2.76, .24, 0, .08), (.86, 2.81, .16, 0, .07)]); V = VT.solid(); vr = lambda s: move(turn(s, (1, 0, 0), 46), m3((0, .055, 1.12)))
rud = common(V, VT.panel(.20, .78, .68, 1.06, .0025)); stb = cut(V, VT.panel(.1999, .7801, .68 - .006, 1.06)); tp = VT.panel(.785, 1, -.2, 1.2)
A.both('Tail fin', 'skin', 'slate', cut(vr(cut(stb, tp)), BW)); A.both('Tail fin tip', 'skin', 'amber', vr(common(stb, tp))); A.both('Ruddervator', 'skin', 'slate2', cut(vr(rud), BW)); V2 = [vr(V), mirror_y(vr(V))]
A.log('wing and tail')
# skins
K = Skin(A, cut(cut(OUT, INN), [w, wm, DU, *V2])); K.take('Radome', 'dk', bx(-.1, .19, -1, 1, 0, 3), bx(-.1, .192, -1, 1, 0, 3))
for n, x0, x1, z0, z1 in (('Avionics bay hatch', .26, .66, -.085, .085), ('Energy bay hatch', 1.02, 1.36, -.12, .12)): t = lambda g: prism([(x * M, y * M, 1000) for x, y in rr(x0, x1, z0, z1, .025, g)], (0, 0, 600)); K.take(n, 'slate2', t(0), t(.002))
for s, k in ((1, 'right'), (-1, 'left')):
    y = (.05, .4) if s > 0 else (-.4, -.05); K.take('Payload bay door, ' + k, 'slate2', xz(rr(.72, 1.02, .85, 1.0, .02), *y), xz(rr(.72, 1.02, .85, 1.0, .02, .002), *y)); K.take('Aft bay door, ' + k, 'slate2', xz(rr(1.94, 2.22, .845, .915, .015), *y), xz(rr(1.94, 2.22, .845, .915, .015, .002), *y))
sh = bx(2.93, 3.2, -1, 1, 0, 3); K.take('Fuselage tail ring', 'metal', sh, bx(2.928, 3.2, -1, 1, 0, 3))
A.add('Fuselage lower skin', 'skin', 'slate2', common(K.r, bx(-1, 4, -1, 1, 0, .885))); up = cut(K.r, bx(-1, 4, -1, 1, 0, .885)); A.add('Fuselage upper skin, forward', 'skin', 'slate', common(up, bx(0, 1.38, -1, 1, 0, 3))); A.add('Fuselage upper skin, aft', 'skin', 'slate', common(up, bx(1.382, 4, -1, 1, 0, 3)))
A.add('Inlet and dorsal fairing', 'skin', 'slate', cut(cut(cut(SO, sp.solid(.004)), OUT), [DU, *V2])); A.add('Inlet lip', 'skin', 'amber', cut(cut(tube([(1.405, 0, 1.289, .096, .053), (1.43, 0, 1.288, .102, .060), (1.47, 0, 1.287, .101, .058)]), DU), OUT)); A.add('Inlet duct', 'structure', 'primer', cut(cut(DO, DU), bx(2.9, 3.3, -1, 1, 0, 3)))
lettering(A, 'BARRACUDA', .075, F, OUT, 1.42, 1.98, 1.075, .12, 'amber')
A.log('skins')
# fan stage
h, b = prop((2.36, 0, AX), .1285, 11, .042, .046, 52, 30); A.add('Fan hub and spinner', 'engine', 'metal', h); A.add('Fan blades', 'engine', 'dark', b)
A.add('Fan guide vanes', 'engine', 'metal', compound([rotx(bx(2.43, 2.47, -.0012, .0012, .040, .1315), 360 / 9 * i) for i in range(9)]) if False else compound([move(rotx(bx(2.43, 2.47, -.0012, .0012, .040, .1315), 40 * i), (0, 0, AX * M)) for i in range(9)]))
A.add('Exhaust cone', 'engine', 'hot', rv([(2.62, 0), (2.62, .043), (2.75, .042), (2.95, .024), (3.08, .003), (3.08, 0)], (0, 0, AX), ((1, 4),)))
# frames, mast, sensor ball
for i, x in enumerate((.22, .46, .70, 1.03, 1.38, 1.64, 1.92, 2.24, 2.6, 2.9)): A.add('Fuselage frame FR%02d' % (i + 1), 'structure', 'primer', cut(F.frame(x, .0065, .014, .004), [DO, w, wm]))
A.add('Equipment tray', 'structure', 'floor', common(INN, bx(.2, 1.64, -.3, .3, .872, .875)))
A.add('Antenna mast', 'skin', 'slate2', cut(Surface([(1.20, .78, .20, 0, .16), (1.40, .85, .115, 0, .15), (1.42, .862, .09, 0, .13)], 'z').solid(), OUT)); A.add('Air data boom', 'skin', 'metal', compound([rod(m3((-.13, 0, .99)), m3((.02, 0, .99)), 4), rod(m3((-.19, 0, .99)), m3((-.12, 0, .99)), 2.4)]))
bl = sphere(m3((.86, 0, .755)), 62); A.add('Sensor ball', 'skin', 'dk', cut(fuse(bl, cut(cyl(m3((.86, 0, .755)), (0, 0, 1), 57, 60), OUT)), [cyl(m3((.79, .02, .745)), (1, 0, 0), 20, 22), cyl(m3((.79, -.025, .755)), (1, 0, 0), 13, 22)])); A.add('Sensor windows', 'skin', 'glass', compound([cyl(m3((.803, .02, .745)), (1, 0, 0), 19.5, 6), cyl(m3((.803, -.025, .755)), (1, 0, 0), 12.5, 6)]))
A.both('Landing skid', 'skin', 'dk', cut(tube([(x, .13, .822 - .030 * k, .004 + .007 * k, .006 + .014 * k) for x in np.linspace(1.12, 2.2, 14) for k in [min(1, math.sin(math.pi * (x - 1.12) / 1.08) * 2.2)]]), OUT))
# ground handling stand, not part of the aircraft
q = []
for x in (1.18, 2.12):
    q += [rod(m3((x, -.42, .02)), m3((x, -.15, .72)), 14), rod(m3((x, .42, .02)), m3((x, .15, .72)), 14), rod(m3((x, -.17, .70)), m3((x, .17, .70)), 14), rod(m3((x, -.46, .02)), m3((x, .46, .02)), 14)]; q += [rod(m3((x, s * .13, .70)), m3((x, s * .13, .755)), 20) for s in (-1, 1)]
q += [rod(m3((1.18, s * .34, .24)), m3((2.12, s * .34, .24)), 12) for s in (-1, 1)]; A.add('Ground handling stand', 'stand', 'steel', compound(q)); A.add('Stand wheels', 'stand', 'rubber', compound([wheel((x, s * .46, .05), .05, .035)[0] for x in (1.18, 2.12) for s in (-1, 1)]))
A.log('details')
Z = lambda c, n, *b: A.zones.append((c, n, b)); C2 = lambda s, a, b: (a, b) if s > 0 else (-b, -a)
Z('Z-U-FWD', 'Forward avionics bay', .0, .70, -.22, .22, .80, 1.23); Z('Z-U-ANT', 'Antenna group and mast', .70, 1.03, -.2, .2, 1.13, 1.45); Z('Z-U-PAY', 'Payload bay', .70, 1.03, -.24, .24, .66, 1.13); Z('Z-U-BATT', 'Main energy bay', 1.03, 1.64, -.24, .24, .78, 1.26); Z('Z-U-AFT', 'Aft termination and energy bay', 1.64, 2.24, -.24, .24, .78, 1.12); Z('Z-U-PROP', 'Propulsion bay and motor mount', 2.24, 3.15, -.22, .22, .80, 1.18); Z('Z-U-TAIL', 'Tail boom and empennage', 2.1, 3.1, -.72, .72, 1.12, 1.80)
for s, c, k in ((-1, 'L', 'Left'), (1, 'R', 'Right')): Z('Z-U-WING' + c, k + ' wing', 1.1, 2.05, *C2(s, .24, 1.52), .88, 1.05)
U = lambda i, n, p, s, y, z, **k: A.units.append((i, n, p, s, y, z, k))
U('AUT-1', 'Autonomy computer', (.55, -.055, .935), (.17, .10, .09), 'fcs', 'Z-U-FWD'); U('GNSS-1', 'GNSS and inertial unit', (.56, .065, .92), (.12, .085, .06), 'nav', 'Z-U-FWD'); U('C2-1', 'Command and control radio', (.55, .05, 1.03), (.14, .09, .045), 'com', 'Z-U-FWD'); U('DAA-1', 'Detect and avoid processor', (.36, 0, .92), (.13, .11, .06), 'nav', 'Z-U-FWD'); U('DAA-R', 'Detect and avoid radar', (.13, 0, .985), (.03, .09, .09), 'nav', 'Z-U-FWD'); U('ADU-1', 'Air data unit', (.36, 0, 1.03), (.09, .07, .04), 'avi', 'Z-U-FWD')
U('ANT-C2', 'C2 datalink antenna', (.905, 0, 1.31), (.05, .010, .10), 'com', 'Z-U-ANT', kind='plain', ext=True); U('ANT-G1', 'GNSS antenna 1', (.745, 0, 1.225), (.045, .045, .012), 'nav', 'Z-U-ANT', ext=True, kind='plain'); U('ANT-G2', 'GNSS antenna 2', (1.0, 0, 1.243), (.045, .045, .012), 'nav', 'Z-U-ANT', ext=True, kind='plain'); U('XPDR', 'Transponder', (.80, .05, 1.165), (.10, .06, .035), 'com', 'Z-U-ANT'); U('ADSB', 'ADS-B unit', (.93, -.05, 1.165), (.08, .06, .035), 'com', 'Z-U-ANT')
U('PAY-SEN', 'Mission sensor', (.86, 0, .755), (.07, .07, .07), 'pay', 'Z-U-PAY', ext=True); U('PAY-PRC', 'Payload processor', (.80, -.08, .95), (.13, .10, .08), 'pay', 'Z-U-PAY'); U('PAY-PSU', 'Payload power converter', (.94, .08, .94), (.11, .08, .07), 'eps', 'Z-U-PAY')
for i in range(2): U('BAT-T%d' % (i + 1), 'Traction pack module %d' % (i + 1), (1.28, (-.085, .085)[i], .985), (.38, .155, .20), 'bat', 'Z-U-BATT', kind='pack')
U('BMS-1', 'Battery management unit', (1.56, -.08, 1.0), (.09, .11, .07), 'eps', 'Z-U-BATT'); U('CNT-1', 'Contactor unit', (1.56, .08, 1.0), (.09, .10, .07), 'eps', 'Z-U-BATT'); U('VNT-1', 'Pack vent', (1.28, 0, .835), (.09, .09, .03), 'safe', 'Z-U-BATT', kind='rot')
U('FTU-1', 'Flight termination unit', (1.76, -.09, .92), (.12, .10, .07), 'safe', 'Z-U-AFT'); U('BAT-E', 'Emergency battery', (1.76, .09, .915), (.13, .09, .07), 'bat', 'Z-U-AFT', kind='pack'); U('PCU-1', 'Engine controller', (1.99, 0, .895), (.15, .16, .055), 'prop', 'Z-U-AFT')
U('MOT-1', 'Fan motor', (2.555, 0, AX), (.13, .078, .078), 'prop', 'Z-U-PROP', kind='rot'); U('INV-1', 'Inverter', (2.38, 0, .853), (.16, .13, .038), 'eps', 'Z-U-PROP'); U('TCP-1', 'Coolant pump', (2.60, 0, .865), (.07, .035, .035), 'ecs', 'Z-U-PROP')
for s, c, k in ((-1, 'L', 'left'), (1, 'R', 'right')):
    z = 'Z-U-WING' + c; U('FLP-' + c, 'Flap servo, ' + k, (W.at(.52, .58), s * .52, W.h(.52) + .004), (.07, .028, .028), 'fcs', z); U('AIL-' + c, 'Aileron servo, ' + k, (W.at(1.05, .54), s * 1.05, W.h(1.05) + .004), (.055, .02, .02), 'fcs', z); U('LT-' + c, 'Position light, ' + k, (1.84, s * 1.47, .988), (.03, .015, .012), 'eps', z, ext=True)
    p = np.array([2.69, .055 + .20 * math.cos(math.radians(46)), 1.12 + .20 * math.sin(math.radians(46))]); U('RV-' + c, 'Elevator and rudder servo, ' + k, (2.65, s * (p[1] - .01), p[2] - .01), (.06, .018, .018), 'fcs', 'Z-U-TAIL', ext=True)
U('PAR-1', 'Recovery parachute mortar', (2.32, 0, 1.262), (.22, .095, .095), 'safe', 'Z-U-TAIL', kind='bottle')
R = lambda n, k, d, p: A.routes.append((n, k, d, p))
R('Traction bus', 'hv', .012, [(1.56, .1, .95), (1.7, .16, .88), (2.2, .15, .87), (2.36, .05, .86)]); R('Forward harness', 'wire', .008, [(.45, .12, .90), (1.03, .19, .90), (1.6, .19, .90), (1.76, .15, .90)]); R('Aft harness', 'wire', .007, [(1.76, -.15, .90), (2.05, -.18, .95), (2.2, -.165, 1.08), (2.45, -.06, 1.19), (2.62, -.05, 1.2)]); R('Coolant loop', 'cool', .008, [(2.6, .02, .86), (2.45, .08, .86), (1.65, .14, .85), (1.5, .12, .86)]); R('C2 antenna cable', 'wire', .005, [(.60, .05, 1.06), (.78, 0, 1.19), (.88, 0, 1.27)])
for s, k in ((-1, 'left'), (1, 'right')): R('Wing harness, ' + k, 'wire', .006, [(1.6, s * .19, .90), (W.at(.3, .5), s * .3, W.h(.3)), (W.at(1.05, .5), s * 1.05, W.h(1.05)), (1.82, s * 1.45, .988)])
A.save()
