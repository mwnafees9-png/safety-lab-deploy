import sys; sys.path.insert(0, '/home/claude/cad')
from acft import *
A = Aircraft('halcyon')
F = Body([(0, 1.74, 1.74, .002), (.15, 1.52, 1.92, .24), (.6, 1.27, 2.12, .50), (1.3, 1.10, 2.30, .70), (2.0, 1.02, 2.46, .81, 2.3, 2.3), (2.5, .99, 2.69, .86, 2.5, 2.3), (3.0, .98, 2.86, .885, 2.6, 2.4), (3.8, .98, 2.92, .89, 2.7, 2.5), (8.6, .98, 2.92, .89, 2.7, 2.5), (9.8, 1.20, 2.91, .80, 2.5, 2.4), (11.2, 1.60, 2.86, .58, 2.3, 2.2), (12.6, 2.0, 2.78, .34), (13.6, 2.27, 2.72, .17), (13.95, 2.37, 2.68, .10)], 1.6, step=.3)
def hull(rows, g=0.0, zi=.45):
    """V bottom with hard chines: (x, keel, chine half width, chine height)"""
    w = []
    for x, k, c, h in rows: c = max(.02, c - g); k += g; h += g * .3; w.append(poly_wire([(x * M, 0, k * M), (x * M, c * M, h * M), (x * M, c * .72 * M, (h + zi) * M), (x * M, -c * .72 * M, (h + zi) * M), (x * M, -c * M, h * M)]))
    return loft(w, False)
HF = [(.42, 1.36, .16, 1.60), (.9, 1.07, .43, 1.42), (1.6, .84, .67, 1.23), (2.6, .69, .83, 1.08), (4.0, .61, .915, 1.0), (5.5, .59, .935, .98), (7.0, .59, .935, .98)]
HA = [(6.9, .80, .90, 1.06), (8.4, .86, .85, 1.13), (9.8, 1.03, .69, 1.30), (11.2, 1.36, .46, 1.60), (12.7, 1.82, .20, 2.02)]
B0 = F.solid(); H1, H2 = hull(HF), hull(HA, zi=.3); OUT = fuse(fuse(B0, H1), H2); A.log('hull', valid(OUT), len(solids(OUT)))
INN = fuse(fuse(F.solid(.022, x0=.05, x1=13.7), hull(HF, .026)), hull(HA, .026, .3)); SKIN = cut(OUT, INN); A.env.append(OUT); A.log('skin', valid(SKIN))
# high wing on a saddle that also carries the turbogenerator
NY, NZ = 2.95, 3.27
W = Surface([(0, 5.15, 2.05, 3.22, .165), (2.95, 5.15, 2.05, 3.28, .16), (8.75, 5.52, 1.22, 3.42, .13), (8.95, 5.62, 1.0, 3.425, .115), (9.03, 5.78, .72, 3.427, .09)], camber=.02)
sad = Body([(4.2, 2.86, 2.90, .16), (4.45, 2.78, 3.08, .48), (4.9, 2.7, 3.30, .66), (5.6, 2.7, 3.50, .74), (7.0, 2.7, 3.54, .76), (8.6, 2.6, 3.50, .74), (9.8, 2.5, 3.38, .62), (11.0, 2.5, 3.12, .38), (12.0, 2.6, 2.90, .14)], .01, n1=1); sad.xs = list(np.linspace(4.2, 12.0, 30)); SD = sad.solid(); A.env.append(SD); BW = fuse(OUT, SD)
w = W.build(A, 'Wing skin', skin=.012, upto=8.76, body=BW, mat='white', panels=[('Inboard flap', 1.0, 2.5, .72, 1.05, 'solid', 'gray'), ('Outboard flap', 3.4, 5.9, .72, 1.05, 'solid', 'gray'), ('Aileron', 6.0, 8.5, .73, 1.05, 'solid', 'gray'), ('Leading edge, inboard', 1.0, 2.5, -.05, .07, 'skin', 'metal'), ('Leading edge, outboard', 3.45, 8.6, -.05, .08, 'skin', 'metal')]); wm = mirror_y(w)
A.parts = [(n, g, 'white' if n.startswith('Wing skin') else m, s) for n, g, m, s in A.parts]
tc = W.panel(8.45, 9.2, -.2, 1.2); q = [p for p in A.parts if p[0].startswith('Wing skin')]; A.parts = [p for p in A.parts if p not in q]
for n, g, m, s in q: t = tc if 'right' in n else mirror_y(tc); A.add(n, g, 'white', cut(s, t)); A.add(n.replace('Wing skin', 'Wing tip'), g, 'teal', common(s, t))
for f, n in ((.18, 'Wing front spar'), (.64, 'Wing rear spar')): A.both(n, 'structure', 'primer', common(W.I, W.panel(0, 8.7, f, f + .018)))
for i, y in enumerate(np.arange(.4, 8.6, .58)): A.both('Wing rib %02d' % (i + 1), 'structure', 'primer', common(W.I, W.panel(y, y + .008, .2, .64)))
A.log('wing')
# cruciform tail
FN = Surface([(2.55, 11.1, 2.75, 0, .10), (3.0, 11.75, 2.05, 0, .115), (5.15, 12.85, 1.22, 0, .11), (5.27, 13.0, .95, 0, .08)], 'z'); HT = Surface([(0, 12.35, 1.42, 4.05, .12), (2.75, 12.75, .90, 4.10, .11), (2.85, 12.88, .68, 4.10, .08)])
FN.build(A, 'Fin', mat='teal', mirror=False, body=fuse(fuse(BW, HT.W if hasattr(HT, 'W') else HT.solid()), mirror_y(HT.solid())), panels=[('Rudder, upper', 4.28, 5.1, .68, 1.06, 'solid', 'teal'), ('Rudder, lower', 2.85, 3.86, .68, 1.06, 'solid', 'teal')])
HT.build(A, 'Horizontal stabilizer', mat='white', body=FN.W, panels=[('Elevator', .28, 2.7, .62, 1.06, 'solid', 'gray')])
wr = Surface([(1.42, 12.95, .40, 0, .09), (1.98, 12.78, .55, 0, .09)], 'z').solid(); A.add('Water rudder', 'skin', 'teal', cut(wr, OUT)); A.add('Water rudder post', 'gear', 'steel', cut(compound([rod(m3((12.92, 0, 1.86)), m3((13.0, 0, 2.5)), 28)]), OUT))
A.log('tail')
# motor nacelles, tractor propellers
NA = Body([(4.30, NZ - .15, NZ + .15, .15), (4.42, NZ - .22, NZ + .20, .21), (4.8, NZ - .29, NZ + .245, .265), (5.5, NZ - .31, NZ + .25, .28), (6.3, NZ - .29, NZ + .24, .265), (7.1, NZ - .19, NZ + .19, .18), (7.75, NZ - .03, NZ + .10, .06)], .01, n1=1, y=NY); NA.xs = list(np.linspace(4.30, 7.75, 22)); NO = NA.solid(); NI = NA.solid(.012); A.env += [NO, mirror_y(NO)]
sc = tube([(4.40, NY, NZ - .235, .13, .055), (4.6, NY, NZ - .26, .14, .062), (5.0, NY, NZ - .28, .13, .06), (5.5, NY, NZ - .28, .07, .04)], p=.75); mo = tube([(4.35, NY, NZ - .235, .115, .042), (4.6, NY, NZ - .257, .115, .042), (4.85, NY, NZ - .26, .1, .036)], p=.75); nac = cut(cut(cut(NO, NI), w), mo)
A.both('Motor cowl', 'skin', 'white', common(nac, bx(4, 5.12, 2, 4, 2, 4))); A.both('Nacelle, aft', 'skin', 'white', common(nac, bx(5.126, 8, 2, 4, 2, 4))); A.both('Motor cooling inlet', 'skin', 'dark', cut(cut(sc, mo), NO))
for s, k in ((1, 'right'), (-1, 'left')):
    h, b = prop((4.2, s * NY, NZ), 1.18, 5, .15, .19, 62, 25, phase=20)
    if s < 0: h, b = [mirror_y(v) for v in prop((4.2, NY, NZ), 1.18, 5, .15, .19, 62, 25, phase=20)]
    A.add('Propeller hub and spinner, ' + k, 'skin', 'metal', h); A.add('Propeller blades, ' + k, 'engine', 'dark', b)
# tip floats on struts
fy = 6.75; FL = Body([(5.05, 1.42, 1.46, .02), (5.2, 1.24, 1.55, .12), (5.6, 1.08, 1.62, .205, 1.55, 2.4), (6.2, 1.02, 1.64, .23, 1.5, 2.6), (6.9, 1.08, 1.63, .215, 1.5, 2.6), (7.5, 1.26, 1.60, .14, 1.6, 2.3), (7.85, 1.42, 1.55, .05, 2, 2)], .01, n1=1, y=fy); FL.xs = list(np.linspace(5.05, 7.85, 22)); fl = FL.solid(); A.env += [fl, mirror_y(fl)]
bt = xz([(5, .8), (8, .8), (8, 1.40), (5, 1.33)], 6, 7.5); fs = cut(fl, FL.solid(.01)); A.both('Tip float, lower', 'skin', 'teal', common(fs, bt)); A.both('Tip float, upper', 'skin', 'white', cut(fs, bt))
for n, a, b in (('forward', 5.62, 5.72), ('aft', 6.62, 6.48)):
    st = loft([foil_wire(m3((a, fy, 1.55)), 190, .22, 'y'), foil_wire(m3((b, fy, 3.42)), 190, .22, 'y')]); A.both('Float strut, ' + n, 'skin', 'white', cut(cut(st, w), fl))
A.both('Float brace', 'skin', 'steel', cut(cut(compound([rod(m3((5.72, fy, 1.6)), m3((6.54, fy, 3.35)), 11), rod(m3((6.1, fy - .02, 1.62)), m3((6.05, 5.35, 3.34)), 17)]), w), fl))
A.log('nacelles and floats')
# turbogenerator inlet and exhaust on the saddle
inl = tube([(7.55, 0, 3.60, .24, .10), (7.8, 0, 3.61, .26, .115), (8.3, 0, 3.56, .25, .11), (9.0, 0, 3.44, .16, .08)], p=.75); im = tube([(7.5, 0, 3.60, .215, .08), (7.9, 0, 3.60, .21, .08), (8.35, 0, 3.52, .17, .07)], p=.75)
A.add('Turbogenerator air inlet', 'skin', 'teal', cut(cut(inl, im), SD))
for s, k in ((1, 'right'), (-1, 'left')): pt = lambda g: [m3((9.9, s * .30, 3.05)), m3((10.1, s * .42, 3.07)), m3((10.35, s * .52, 3.08)), m3((10.62 + g, s * .58, 3.09))]; A.add('Turbogenerator exhaust, ' + k, 'skin', 'hot', cut(cut(pipe(pt(0), 82), pipe(pt(.01), 71)), BW))
sk = cut(cut(cut(SD, sad.solid(.014)), OUT), [w, wm, im, FN.W]); V = Skin(A, sk)
for s, k in ((1, 'right'), (-1, 'left')): V.take('Turbogenerator bay door, ' + k, 'white', xz(rr(8.35, 9.75, 2.99, 3.30, .06), min(s * .1, s * 1.2), max(s * .1, s * 1.2)), xz(rr(8.35, 9.75, 2.99, 3.30, .06, .006), min(s * .1, s * 1.2), max(s * .1, s * 1.2)))
A.add('Wing and powertrain fairing', 'skin', 'white', V.r); A.log('fairing')
# fuselage openings
K = Skin(A, cut(SKIN, [w, wm])); K.drop(FN.W)
ws = [(.016, 2.30), (.66, 2.22), (.55, 2.62), (.016, 2.74)]
for s, k in ((1, 'right'), (-1, 'left')):
    K.take('Windshield, ' + k, 'glass', yz([(s * a, b) for a, b in ws], 1.6, 3.2)); a, b = (.45, 1.3) if s > 0 else (-1.3, -.45)
    K.take('Side windows, flight deck ' + k, 'glass', compound([xz([(2.52, 2.14), (2.98, 2.14), (2.98, 2.56), (2.78, 2.56)], a, b), xz([(3.02, 2.14), (3.50, 2.16), (3.44, 2.55), (3.02, 2.56)], a, b)]))
    K.take('Cabin windows, ' + k, 'glass', compound([xz(rr(x, x + .52, 2.02, 2.50, .13, n=7), a, b) for x in [3.98 + .88 * i for i in range(5 if s > 0 else 4)]]))
    K.hatch('Avionics bay door, ' + k, 'white', .85, 1.5, 1.72, 2.02, .06, min(a, b), max(a, b)) if False else None
    K.take('Nose avionics door, ' + k, 'white', xz(rr(.85, 1.55, 1.72, 2.02, .06), min(s * .2, s * 1.2), max(s * .2, s * 1.2)), xz(rr(.85, 1.55, 1.72, 2.02, .06, .006), min(s * .2, s * 1.2), max(s * .2, s * 1.2)))
K.hatch('Cabin door', 'white', 7.68, 8.45, 1.42, 2.62, .1, -1.3, -.4); K.hatch('Emergency exit', 'white', 3.88, 4.60, 1.86, 2.62, .12, .4, 1.3)
for s in (-1, 1): K.drop(bx(7.12, 8.02, min(s * .66, s * 1.2), max(s * .66, s * 1.2), 1.10, 1.40) if False else xz(rr(7.10, 7.86, 1.12, 1.40, .05), min(s * .5, s * 1.2), max(s * .5, s * 1.2)))
K.drop(bx(1.55, 2.45, -.16, .16, .5, 1.05))
K.take('Radome', 'gray', bx(-.1, .40, -2, 2, 0, 4), bx(-.1, .406, -2, 2, 0, 4))
kl = xz([(0, .3), (14.5, .3), (14.5, 2.26), (12.7, 1.93), (11.2, 1.56), (9.8, 1.28), (8.4, 1.12), (7.0, 1.0), (4.0, 1.0), (2.6, 1.07), (1.6, 1.22), (.9, 1.41), (.42, 1.60), (0, 1.7)], -2, 2)
bd = xz([(0, 1.7), (.42, 1.60), (.9, 1.41), (1.6, 1.22), (2.6, 1.07), (4.0, 1.0), (7.0, 1.0), (8.4, 1.12), (9.8, 1.28), (11.2, 1.56), (12.7, 1.93), (14.5, 2.26), (14.5, 2.46), (12.7, 2.16), (11.2, 1.83), (9.8, 1.56), (8.4, 1.38), (7.0, 1.28), (4.0, 1.27), (2.6, 1.32), (1.6, 1.42), (.9, 1.56), (.42, 1.68), (0, 1.76)], -2, 2)
K.take('Hull bottom', 'belly', kl); K.take('Hull side band', 'teal', bd)
for i, (a, b) in enumerate(((0, 3.72), (3.725, 7.0), (7.005, 9.9), (9.905, 15))): A.add('Fuselage upper skin, section %d' % (i + 1), 'skin', 'white', common(K.r, bx(a, b, -2, 2, 0, 4)))
lettering(A, 'HALCYON', .28, F, B0, 9.5, 11.35, 2.02, .3, 'teal')
A.log('fuselage')
for i, x in enumerate(np.arange(.9, 13.3, .45)): A.add('Fuselage frame FR%02d' % (i + 1), 'structure', 'primer', F.frame(float(x), .024, .055, .012))
for i, x in enumerate((1.4, 2.6, 4.15, 6.85, 8.8, 10.4)):
    A.add('Watertight hull bulkhead %d' % (i + 1), 'structure', 'primer', common(INN, bx(x, x + .012, -1.2, 1.2, .3, 1.17 if x < 9 else 1.75)))
A.add('Cabin floor', 'structure', 'floor', common(INN, bx(2.35, 8.8, -1, 1, 1.17, 1.19))); A.add('Cabin aft bulkhead', 'structure', 'primer', F.plate(8.82, .024, .02)); A.add('Flight deck forward bulkhead', 'structure', 'primer', F.plate(1.18, .024, .015))
A.add('Keel beam', 'structure', 'primer', common(INN, bx(1.3, 11.5, -.02, .02, .5, 1.02)))
# retractable gear, shown down
gear(A, 'Nose gear', 2.0, 0, 1.02, .22, .15, leg=.04, x_top=1.95, brace=(1.62, 0, 1.0))
for s, k in ((1, 'right'), (-1, 'left')): gear(A, 'Main gear, ' + k, 7.48, s * 1.12, 1.26, .27, .17, leg=.05, y_top=s * .80, brace=(7.2, s * .72, 1.28))
A.both('Nose gear door', 'skin', 'belly', bx(1.56, 2.44, .16, .172, .52, .78))
A.add('Antennas', 'skin', 'dark', compound([Surface([(2.88, 3.95, .26, 0, .1), (3.14, 4.08, .14, 0, .1)], 'z').solid(), Surface([(5.25, 13.1, .3, 0, .1), (5.42, 13.25, .12, 0, .1)], 'z').solid()]))
A.log('structure')
Z = lambda c, n, *b: A.zones.append((c, n, b)); C2 = lambda s, a, b: (a, b) if s > 0 else (-b, -a)
Z('Z-60', 'Forward avionics bay', .2, 1.18, -.72, .72, 1.1, 2.3)
for s, a, b, k in ((-1, 'Z-10', 'Z-20', 'left'), (1, 'Z-11', 'Z-21', 'right')): Z(a, 'Forward flight-deck bay, ' + k, 1.18, 2.6, *C2(s, 0, .9), 1.02, 2.4); Z(b, k.capitalize() + ' wing root equipment bay', 5.2, 7.2, *C2(s, 0, .95), 2.92, 3.5)
Z('Z-30', 'Energy store compartment', 4.15, 6.85, -.9, .9, .59, 1.17); Z('Z-40', 'Turbogenerator bay', 7.5, 10.7, -.8, .8, 2.3, 3.7)
for s, a, b, k in ((-1, 'Z-45', 'Z-63', 'Left'), (1, 'Z-46', 'Z-64', 'Right')): Z(a, k + ' nacelle', 3.9, 7.8, *C2(s, 2.6, 3.3), 2.9, 3.6); Z(b, k + ' wing box and float strut', 5.0, 7.9, *C2(s, .95, 9.1), .95, 3.6)
Z('Z-50', 'Hull compartment, forward', .4, 4.15, -.95, .95, .55, 1.17); Z('Z-51', 'Hull compartment, aft', 6.85, 13.4, -.95, .95, .75, 1.9); Z('Z-61', 'Cabin and occupant volume', 2.6, 8.8, -.9, .9, 1.17, 2.92); Z('Z-62', 'Empennage and control runs', 10.7, 14.1, -2.9, 2.9, 1.9, 5.5); Z('Z-65', 'Energy-store vent path and overboard duct', 6.3, 6.85, .5, .95, 1.0, 2.95)
U = lambda i, n, p, s, y, z, **k: A.units.append((i, n, p, s, y, z, k))
for s, k, L, z in ((-1, 'left', 'A', 'Z-10'), (1, 'right', 'B', 'Z-11')): U('FCC-' + L, 'Flight control computer ' + L, (1.55, s * .36, 1.52), (.36, .20, .20), 'fcs', z); U('CTL-' + L, 'Pilot control electronics ' + L, (2.2, s * .5, 1.40), (.24, .16, .14), 'fcs', z)
U('PFD-1', 'Primary flight display', (2.36, -.34, 1.95), (.05, .32, .22), 'avi', 'Z-10'); U('SBY-1', 'Standby display', (2.36, .10, 1.97), (.05, .14, .14), 'avi', 'Z-11'); U('MFD-1', 'Multifunction display', (2.36, .42, 1.95), (.05, .32, .22), 'avi', 'Z-11')
U('ADM-1', 'Air data module 1', (.75, -.22, 1.62), (.14, .10, .10), 'avi', 'Z-60'); U('ADM-2', 'Air data module 2', (.75, .22, 1.62), (.14, .10, .10), 'avi', 'Z-60'); U('NAV-RAD', 'Radio and navigation set', (1.0, -.24, 1.86), (.28, .20, .16), 'nav', 'Z-60'); U('XPDR', 'Transponder', (1.0, .24, 1.86), (.24, .14, .12), 'com', 'Z-60'); U('WXR', 'Weather radar', (.40, 0, 1.68), (.08, .24, .24), 'nav', 'Z-60')
U('GCU-1', 'Generator control unit 1', (6.25, -.42, 3.03), (.34, .24, .14), 'eps', 'Z-20'); U('GCU-2', 'Generator control unit 2', (6.25, .42, 3.03), (.34, .24, .14), 'eps', 'Z-21')
for i in range(6): U('ESS-M%d' % (i + 1), 'High-voltage energy store module %d' % (i + 1), (4.60 + .72 * (i % 3), (-.26, .26)[i // 3], .97), (.62, .46, .26), 'bat', 'Z-30', kind='pack')
U('BMU-1', 'Battery management unit', (6.66, -.28, 1.0), (.18, .30, .16), 'eps', 'Z-30'); U('ESS-CNT', 'High-voltage contactor box', (6.66, .18, 1.0), (.18, .26, .16), 'eps', 'Z-30')
U('TG-1', 'Turbogenerator', (8.95, 0, 2.86), (1.45, .52, .52), 'prop', 'Z-40', kind='eng'); U('TG-PE', 'Turbogenerator power electronics', (10.2, 0, 2.62), (.36, .44, .22), 'eps', 'Z-40'); U('TG-GEN', 'Generator', (8.05, 0, 3.12), (.32, .34, .34), 'eps', 'Z-40', kind='rot'); U('FIRE-BTL', 'Fire extinguisher bottle', (9.7, .45, 2.6), (.30, .15, .15), 'safe', 'Z-40')
for s, k, q, z in ((-1, 'left', 'L', 'Z-45'), (1, 'right', 'R', 'Z-46')):
    U('MOT-' + q, 'Electric motor, ' + k, (4.72, s * NY, NZ - .01), (.50, .38, .38), 'prop', z, kind='rot'); U('INV-' + q, 'Inverter, ' + k, (5.45, s * NY, 3.10), (.44, .30, .14), 'eps', z); U('PCU-' + q, 'Propeller pitch unit, ' + k, (5.95, s * NY, 3.09), (.20, .16, .10), 'prop', z)
    z = 'Z-63' if s < 0 else 'Z-64'; I_ = W.I if s > 0 else wm and mirror_y(W.I); U('FUEL-' + q, k.capitalize() + ' fuel cell', (5.98, s * 4.7, 3.33), (.95, 2.4, .9), 'fuel', z, kind='tank', within=I_, ext=True); U('AIL-' + q, 'Aileron servo, ' + k, (6.38, s * 7.2, 3.40), (.18, .07, .07), 'fcs', z); U('FLT-' + q, 'Float attachment fitting, ' + k, (6.15, s * fy, 3.37), (.62, .10, .07), 'ldg', z, kind='plain'); U('LT-' + q, 'Position light, ' + k, (5.80, s * 8.92, 3.43), (.10, .05, .04), 'eps', z, ext=True); U('BP-' + q, 'Boost pump, ' + k, (6.0, s * 3.5, 3.30), (.13, .08, .08), 'fuel', z)
U('BILGE-1', 'Bilge pump, forward', (3.4, 0, .88), (.24, .14, .14), 'hyd', 'Z-50'); U('SEN-W1', 'Water sensor, forward', (3.75, .2, .86), (.08, .08, .06), 'safe', 'Z-50'); U('NLG-ACT', 'Nose gear actuator', (2.78, 0, 1.0), (.34, .07, .07), 'ldg', 'Z-50'); U('BILGE-2', 'Bilge pump, aft', (8.6, 0, 1.03), (.24, .14, .14), 'hyd', 'Z-51'); U('MLG-HPU', 'Gear power unit', (8.0, 0, 1.05), (.34, .28, .18), 'hyd', 'Z-51'); U('WR-ACT', 'Water rudder actuator', (12.35, 0, 1.86), (.26, .07, .07), 'fcs', 'Z-51'); U('FLOT-BTL', 'Emergency flotation inflation bottle', (9.5, .22, 1.25), (.46, .16, .16), 'safe', 'Z-51')
U('ELV-1', 'Elevator servo', (12.55, 0, 2.42), (.24, .10, .10), 'fcs', 'Z-62'); U('RUD-1', 'Rudder servo', (12.1, 0, 2.6), (.24, .10, .10), 'fcs', 'Z-62'); U('TRM-1', 'Pitch trim actuator', (13.0, 0, 4.06), (.18, .07, .07), 'fcs', 'Z-62'); U('SP-L', 'Static port, left', (10.95, -.55, 2.3), (.05, .02, .05), 'avi', 'Z-62', ext=True); U('SP-R', 'Static port, right', (10.95, .55, 2.3), (.05, .02, .05), 'avi', 'Z-62', ext=True); U('ELT', 'Emergency locator transmitter', (11.2, 0, 2.5), (.22, .10, .10), 'com', 'Z-62')
U('VENT-D', 'Vent duct', (6.58, .74, 1.95), (.11, .11, 1.5), 'safe', 'Z-65', kind='rot'); U('VENT-BD', 'Burst disc', (6.58, .70, 1.12), (.13, .13, .06), 'safe', 'Z-65'); U('VENT-TS', 'Thermal sensor', (6.74, .74, 1.40), (.05, .05, .05), 'safe', 'Z-65')
for s in (-1, 1): U('SEAT-F' + ('L' if s < 0 else 'R'), 'Flight deck seat, ' + ('left' if s < 0 else 'right'), (3.15, s * .38, 1.72), (.60, .46, 1.04), 'cabin', 'Z-61')
for i in range(4): [U('SEAT-%d%s' % (i + 1, 'A' if s < 0 else 'B'), 'Passenger seat %d%s' % (i + 1, 'A' if s < 0 else 'B'), (4.25 + i * .92, s * .44, 1.70), (.64, .48, 1.0), 'cabin', 'Z-61') for s in (-1, 1)]
R = lambda n, k, d, p: A.routes.append((n, k, d, p))
for s, k in ((-1, 'left'), (1, 'right')):
    R('High-voltage feeder, ' + k, 'hv', .032, [(6.66, s * .25, 1.10), (7.0, s * .80, 1.25), (7.0, s * .82, 2.5), (6.7, s * .55, 3.0), (6.35, s * 1.0, 3.18), (6.2, s * 2.7, 3.22), (5.7, s * NY, 3.12)]); R('Generator feed, ' + k, 'hv', .028, [(8.0, s * .1, 3.0), (7.3, s * .3, 3.0), (6.45, s * .42, 3.05)]); R('Fuel feed, ' + k, 'fuel', .02, [(6.2, s * 3.45, 3.24), (6.75, s * 2.4, 3.24), (6.8, s * .7, 3.1), (7.6, s * .45, 2.98), (8.5, s * .22, 2.8)])
    R('Aileron run, ' + k, 'wire', .012, [(1.7, s * .42, 1.5), (2.5, s * .78, 1.6), (3.7, s * .82, 1.7), (5.6, s * .82, 2.4), (6.1, s * .7, 3.0), (6.45, s * 1.2, 3.22), (6.40, s * 7.2, 3.39)])
R('Elevator run', 'wire', .012, [(1.7, -.4, 1.42), (2.6, -.6, 1.25), (8.8, -.65, 1.25), (10.6, -.42, 1.75), (12.45, -.03, 2.4)]); R('Rudder run', 'wire', .012, [(1.7, .4, 1.42), (2.6, .6, 1.25), (8.8, .65, 1.25), (10.6, .42, 1.85), (12.0, .03, 2.58)]); R('Vent duct lower run', 'cool', .05, [(6.2, .45, 1.08), (6.45, .66, 1.1), (6.58, .74, 1.25)]); R('Bleed and cooling duct', 'bleed', .06, [(9.0, .2, 3.05), (8.2, .42, 3.2), (7.2, .5, 3.25)])
A.save()
