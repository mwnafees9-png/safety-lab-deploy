#!/usr/bin/env node
/* The Petrel BW-250 demo aircraft as a STEP AP214 assembly, written directly as STEP text with the same B-rep writers as
   the Aeolus HL-1 model (tools/demo/hl1_cad/make_step.js): the primary structure of a blended wing body, every installed
   unit of items.js placed as an installed copy named by its ident, and every harness, pipe and duct run of routes.js as an
   assembly named by its line number. Meters in the model, millimeters in the file. The same inputs give the same bytes.
     node tools/demo/petrel_cad/make_step.js [out.step] */
'use strict';
const fs = require('fs'), path = require('path');
const GEO = require('./geometry'), ITEMS = require('./items'), ROUTES = require('./routes');

function generate(OUT) {
  const fd = fs.openSync(OUT, 'w');
  let buf = [], bufLen = 0, bytes = 0, id = 0;
  const flush = () => { if (!buf.length) return; const s = buf.join(''); fs.writeSync(fd, s, null, 'latin1'); bytes += s.length; buf = []; bufLen = 0; };
  const w = s => { buf.push(s); bufLen += s.length; if (bufLen > 1 << 20) flush(); };
  const E = s => { id++; w('#' + id + '=' + s + ';\n'); return id; };
  const f = v => { const r = Math.round(v * 1e4) / 1e4; return Number.isInteger(r) ? r + '.' : String(r); };
  const q = s => String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, c => ({ '×': 'x', '\u2013': '-', '\u2014': '-', 'Ø': 'D' }[c] || '?'));
  const P = (x, y, z) => E("CARTESIAN_POINT('',(" + f(x) + ',' + f(y) + ',' + f(z) + '))');
  const D = (x, y, z) => E("DIRECTION('',(" + f(x) + ',' + f(y) + ',' + f(z) + '))');
  const AX = (o, z, x) => E("AXIS2_PLACEMENT_3D('',#" + P(o[0], o[1], o[2]) + ',#' + D(z[0], z[1], z[2]) + ',#' + D(x[0], x[1], x[2]) + ')');
  const MM = 1000;

  w("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Petrel BW-250 blended wing body airliner: structure, equipment and routing'),'2;1');\n" +
    "FILE_NAME('petrel_bw250.step','2026-10-17T00:00:00',('Petrel systems team'),('Petrel program (demo)'),'make_step.js','Safety Lab demo','');\n" +
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n");
  const appCtx = E("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  E("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#" + appCtx + ')');
  const prodCtx = E("PRODUCT_CONTEXT('',#" + appCtx + ",'mechanical')");
  const pdCtx = E("PRODUCT_DEFINITION_CONTEXT('part definition',#" + appCtx + ",'design')");
  const mm = E('( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) )');
  const rad = E('( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.) )');
  const sr = E('( NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT() )');
  const unc = E("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-03),#" + mm + ",'distance_accuracy_value','confusion accuracy')");
  const ctx = E('( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#' + unc + ')) GLOBAL_UNIT_ASSIGNED_CONTEXT((#' + mm + ',#' + rad + ',#' + sr + ")) REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY') )");

  // ---------------- colors, one style per color
  const styled = [], psaOf = {};
  const style = (item, rgb) => {
    const key = rgb.join(',');
    if (!psaOf[key]) {
      const c = E("COLOUR_RGB(''," + f(rgb[0]) + ',' + f(rgb[1]) + ',' + f(rgb[2]) + ')');
      const fa = E("FILL_AREA_STYLE('',(#" + E("FILL_AREA_STYLE_COLOUR('',#" + c + ')') + '))');
      const ssa = E("SURFACE_SIDE_STYLE('',(#" + E('SURFACE_STYLE_FILL_AREA(#' + fa + ')') + '))');
      psaOf[key] = E('PRESENTATION_STYLE_ASSIGNMENT((#' + E('SURFACE_STYLE_USAGE(.BOTH.,#' + ssa + ')') + '))');
    }
    styled.push(E("STYLED_ITEM('color',(#" + psaOf[key] + '),#' + item + ')'));
  };

  // ---------------- products
  let nProducts = 0;
  const product = (pn, name, descr, repType, items) => {
    nProducts++;
    const prod = E("PRODUCT('" + q(pn) + "','" + q(name) + "','" + q(descr || '') + "',(#" + prodCtx + '))');
    E("PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#" + prod + '))');
    const pdf = E("PRODUCT_DEFINITION_FORMATION('','',#" + prod + ')');
    const pd = E("PRODUCT_DEFINITION('design','',#" + pdf + ',#' + pdCtx + ')');
    const pds = E("PRODUCT_DEFINITION_SHAPE('','',#" + pd + ')');
    const origin = AX([0, 0, 0], [0, 0, 1], [1, 0, 0]);
    return { pd, origin, items: [origin].concat(items || []), repType, pds };
  };
  // The CAD tool's own attributes on a product (19 Oct 2026, build 6), as CATIA and Creo export them: the CAx-IF
  // Recommended Practices for User Defined Attributes (GENERAL_PROPERTY, PROPERTY_DEFINITION, a REPRESENTATION holding
  // a DESCRIPTIVE_REPRESENTATION_ITEM, tied by GENERAL_PROPERTY_ASSOCIATION). Sys Lab reads a run's type from them.
  const udaCtx = E("REPRESENTATION_CONTEXT('user defined attributes','')");
  const uda = (pd, attrs) => { for (const [k, v] of attrs) { const gp = E("GENERAL_PROPERTY('','" + q(k) + "',$)"), pdef = E("PROPERTY_DEFINITION('" + q(k) + "',$,#" + pd + ')'), it = E("DESCRIPTIVE_REPRESENTATION_ITEM('','" + q(v) + "')"), rep = E("REPRESENTATION('',(#" + it + '),#' + udaCtx + ')'); E('PROPERTY_DEFINITION_REPRESENTATION(#' + pdef + ',#' + rep + ')'); E("GENERAL_PROPERTY_ASSOCIATION('',$,#" + gp + ',#' + pdef + ')'); } };
  const closeRep = r => { r.rep = E(r.repType + "('',(" + r.items.map(i => '#' + i).join(',') + '),#' + ctx + ')'); E('SHAPE_DEFINITION_REPRESENTATION(#' + r.pds + ',#' + r.rep + ')'); return r; };
  const partProduct = (pn, name, descr, solid, rgb) => { const ss = Array.isArray(solid) ? solid : [solid]; const r = product(pn, name, descr, 'ADVANCED_BREP_SHAPE_REPRESENTATION', ss); ss.forEach(x => style(x, rgb)); return closeRep(r); };

  // ---------------- B-rep solids (millimeters, in the part's own frame)
  const VP = p => E("VERTEX_POINT('',#" + P(p[0], p[1], p[2]) + ')');
  const lineEdge = (va, vb, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    const ln = E("LINE('',#" + P(a[0], a[1], a[2]) + ",#" + E("VECTOR('',#" + D(dx / L, dy / L, dz / L) + ',' + f(L) + ')') + ')');
    return E("EDGE_CURVE('',#" + va + ',#' + vb + ',#' + ln + ',.T.)');
  };
  const OE = (e, fwd) => E("ORIENTED_EDGE('',*,*,#" + e + ',' + (fwd ? '.T.' : '.F.') + ')');
  const loop = oes => E("EDGE_LOOP('',(" + oes.map(o => '#' + o).join(',') + '))');
  const planeFace = (origin, n, xdir, bounds) => {
    const pl = E("PLANE('',#" + AX(origin, n, xdir) + ')');
    const bs = bounds.map((b, i) => E((i === 0 ? 'FACE_OUTER_BOUND' : 'FACE_BOUND') + "('',#" + b + ',.T.)'));
    return E("ADVANCED_FACE('',(" + bs.map(b => '#' + b).join(',') + '),#' + pl + ',.T.)');
  };
  const solid = faces => E("MANIFOLD_SOLID_BREP('',#" + E("CLOSED_SHELL('',(" + faces.map(x => '#' + x).join(',') + '))') + ')');
  // an extruded polygon (counterclockwise in XY), height h along Z
  const prism = (pts, h) => {
    const k = pts.length, B = pts.map(p => [p[0], p[1], 0]), T = pts.map(p => [p[0], p[1], h]);
    const vb = B.map(VP), vt = T.map(VP), eb = [], et = [], ev = [];
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; eb.push(lineEdge(vb[i], vb[j], B[i], B[j])); et.push(lineEdge(vt[i], vt[j], T[i], T[j])); }
    for (let i = 0; i < k; i++) ev.push(lineEdge(vb[i], vt[i], B[i], T[i]));
    const faces = [planeFace([0, 0, h], [0, 0, 1], [1, 0, 0], [loop(et.map(e => OE(e, true)))]), planeFace([0, 0, 0], [0, 0, -1], [1, 0, 0], [loop(eb.slice().reverse().map(e => OE(e, false)))])];
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k, dx = B[j][0] - B[i][0], dy = B[j][1] - B[i][1], L = Math.hypot(dx, dy);
      faces.push(planeFace(B[i], [dy / L, -dx / L, 0], [dx / L, dy / L, 0], [loop([OE(eb[i], true), OE(ev[j], true), OE(et[i], false), OE(ev[i], false)])]));
    }
    return solid(faces);
  };
  // the same, its outline drawn in the XZ plane (side view) and pushed along +Y by h: one solid, so a unit keeps one part
  // (and its designator) however its outline goes. The rotation (x, y, z) -> (x, h - z, y) is proper: faces stay valid.
  const prismXZ = (pts, h) => {
    const T = p => [p[0], h - p[2], p[1]], Td = d => [d[0], -d[2], d[1]];
    const k = pts.length, B = pts.map(p => T([p[0], p[1], 0])), Tp = pts.map(p => T([p[0], p[1], h]));
    const vb = B.map(VP), vt = Tp.map(VP), eb = [], et = [], ev = [];
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; eb.push(lineEdge(vb[i], vb[j], B[i], B[j])); et.push(lineEdge(vt[i], vt[j], Tp[i], Tp[j])); }
    for (let i = 0; i < k; i++) ev.push(lineEdge(vb[i], vt[i], B[i], Tp[i]));
    const faces = [planeFace(T([0, 0, h]), Td([0, 0, 1]), Td([1, 0, 0]), [loop(et.map(e => OE(e, true)))]), planeFace(T([0, 0, 0]), Td([0, 0, -1]), Td([1, 0, 0]), [loop(eb.slice().reverse().map(e => OE(e, false)))])];
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k, dx = pts[j][0] - pts[i][0], dy = pts[j][1] - pts[i][1], L = Math.hypot(dx, dy);
      faces.push(planeFace(B[i], Td([dy / L, -dx / L, 0]), Td([dx / L, dy / L, 0]), [loop([OE(eb[i], true), OE(ev[j], true), OE(et[i], false), OE(ev[i], false)])]));
    }
    return solid(faces);
  };
  // a side-view outline: wheels (circles of radius r centred at (x, r)) on a beam, and a strut up to height H
  const gearOutline = (xs, r, beamT, strutW, H) => {
    const n = 14, th = Math.asin(Math.min(0.95, beamT / r)), out = [], arc = (cx, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + r * Math.cos(a), r + r * Math.sin(a)]); } };
    const mid = (xs[0] + xs[xs.length - 1]) / 2;
    if (xs.length === 1) {   // one wheel and the strut above it
      const sx = Math.min(strutW, r * 0.9);
      arc(xs[0], Math.PI / 2 + Math.asin(sx / r), 2 * Math.PI + Math.PI / 2 - Math.asin(sx / r));
      out.push([xs[0] + sx, H], [xs[0] - sx, H]);
      return out;
    }
    const a = xs[0], b = xs[xs.length - 1];
    arc(b, Math.PI + th, 2 * Math.PI + Math.PI - th);          // the rear wheel, from the beam's bottom round to its top
    out.push([mid + strutW, r + beamT], [mid + strutW, H], [mid - strutW, H], [mid - strutW, r + beamT]);   // the strut on the beam
    arc(a, th, 2 * Math.PI - th);                              // the front wheel
    return out;
  };
  // a box a × b × c with a corner at the origin
  const box = (a, b, c) => prism([[0, 0], [a, 0], [a, b], [0, b]], c);
  const circle = (z, r) => E("CIRCLE('',#" + AX([0, 0, z], [0, 0, 1], [1, 0, 0]) + ',' + f(r) + ')');
  const cylSurf = r => E("CYLINDRICAL_SURFACE('',#" + AX([0, 0, 0], [0, 0, 1], [1, 0, 0]) + ',' + f(r) + ')');
  const cylFace = (cTop, cBot, seam, r, outward) => E("ADVANCED_FACE('',(#" + E("FACE_OUTER_BOUND('',#" + loop([OE(cBot, true), OE(seam, true), OE(cTop, false), OE(seam, false)]) + ',.T.)') + '),#' + cylSurf(r) + ',' + (outward ? '.T.' : '.F.') + ')');
  // a rod of radius r and length L along +Z
  const rod = (r, L) => {
    const v0 = VP([r, 0, 0]), v1 = VP([r, 0, L]);
    const c0 = E("EDGE_CURVE('',#" + v0 + ',#' + v0 + ',#' + circle(0, r) + ',.T.)'), c1 = E("EDGE_CURVE('',#" + v1 + ',#' + v1 + ',#' + circle(L, r) + ',.T.)');
    const s0 = lineEdge(v0, v1, [r, 0, 0], [r, 0, L]);
    return solid([planeFace([0, 0, 0], [0, 0, -1], [1, 0, 0], [loop([OE(c0, false)])]), cylFace(c1, c0, s0, r, true), planeFace([0, 0, L], [0, 0, 1], [1, 0, 0], [loop([OE(c1, true)])])]);
  };
  // a rod of radius r and length L from o along the unit axis z (x: any unit vector square to z), in the part's frame
  const rodAt = (r, L, o, z, x) => {
    const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
    const o1 = add(o, z, L), p0 = add(o, x, r), p1 = add(o1, x, r);
    const v0 = VP(p0), v1 = VP(p1);
    const C = (c) => E("CIRCLE('',#" + AX(c, z, x) + ',' + f(r) + ')');
    const c0 = E("EDGE_CURVE('',#" + v0 + ',#' + v0 + ',#' + C(o) + ',.T.)'), c1 = E("EDGE_CURVE('',#" + v1 + ',#' + v1 + ',#' + C(o1) + ',.T.)');
    const s0 = lineEdge(v0, v1, p0, p1);
    const surf = E("CYLINDRICAL_SURFACE('',#" + AX(o, z, x) + ',' + f(r) + ')');
    const side = E("ADVANCED_FACE('',(#" + E("FACE_OUTER_BOUND('',#" + loop([OE(c0, true), OE(s0, true), OE(c1, false), OE(s0, false)]) + ',.T.)') + '),#' + surf + ',.T.)');
    return solid([planeFace(o, z.map(v => -v), x, [loop([OE(c0, false)])]), side, planeFace(o1, z, x, [loop([OE(c1, true)])])]);
  };
  // a solid box from corner a to corner b (millimeters, in the part's frame)
  const boxAt = (a, b) => {
    const k = [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], h = b[2] - a[2];
    const B = k.map(p => [p[0], p[1], a[2]]), T = k.map(p => [p[0], p[1], b[2]]);
    const vb = B.map(VP), vt = T.map(VP), eb = [], et = [], ev = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; eb.push(lineEdge(vb[i], vb[j], B[i], B[j])); et.push(lineEdge(vt[i], vt[j], T[i], T[j])); }
    for (let i = 0; i < 4; i++) ev.push(lineEdge(vb[i], vt[i], B[i], T[i]));
    const faces = [planeFace(T[0], [0, 0, 1], [1, 0, 0], [loop(et.map(e => OE(e, true)))]), planeFace(B[0], [0, 0, -1], [1, 0, 0], [loop(eb.slice().reverse().map(e => OE(e, false)))])];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, dx = B[j][0] - B[i][0], dy = B[j][1] - B[i][1], L = Math.hypot(dx, dy); faces.push(planeFace(B[i], [dy / L, -dx / L, 0], [dx / L, dy / L, 0], [loop([OE(eb[i], true), OE(ev[j], true), OE(et[i], false), OE(ev[i], false)])])); }
    void h; return solid(faces);
  };
  // a ring (a frame, a nacelle barrel): outer radius ro, inner ri, depth L along +Z
  const ring = (ro, ri, L) => {
    const vo0 = VP([ro, 0, 0]), vo1 = VP([ro, 0, L]), vi0 = VP([ri, 0, 0]), vi1 = VP([ri, 0, L]);
    const co0 = E("EDGE_CURVE('',#" + vo0 + ',#' + vo0 + ',#' + circle(0, ro) + ',.T.)'), co1 = E("EDGE_CURVE('',#" + vo1 + ',#' + vo1 + ',#' + circle(L, ro) + ',.T.)');
    const ci0 = E("EDGE_CURVE('',#" + vi0 + ',#' + vi0 + ',#' + circle(0, ri) + ',.T.)'), ci1 = E("EDGE_CURVE('',#" + vi1 + ',#' + vi1 + ',#' + circle(L, ri) + ',.T.)');
    const so = lineEdge(vo0, vo1, [ro, 0, 0], [ro, 0, L]), si = lineEdge(vi0, vi1, [ri, 0, 0], [ri, 0, L]);
    return solid([planeFace([0, 0, 0], [0, 0, -1], [1, 0, 0], [loop([OE(co0, false)]), loop([OE(ci0, true)])]), cylFace(co1, co0, so, ro, true), cylFace(ci1, ci0, si, ri, false),
      planeFace([0, 0, L], [0, 0, 1], [1, 0, 0], [loop([OE(co1, true)]), loop([OE(ci1, false)])])]);
  };

  // ---------------- assemblies: children [{ child, m: [ox,oy,oz, zx,zy,zz, xx,xy,xz], name }]
  let nComponents = 0;
  const assembly = (pn, name, descr, children) => {
    const r = product(pn, name, descr, 'SHAPE_REPRESENTATION', []), links = [];
    children.forEach(c => { const ax = AX([c.m[0], c.m[1], c.m[2]], [c.m[3], c.m[4], c.m[5]], [c.m[6], c.m[7], c.m[8]]); r.items.push(ax); links.push({ c, ax }); });
    closeRep(r);
    links.forEach((l, i) => {
      nComponents++;
      const nauo = E("NEXT_ASSEMBLY_USAGE_OCCURRENCE('" + (i + 1) + "','" + q(l.c.name || '') + "','',#" + r.pd + ',#' + l.c.child.pd + ',$)');
      const pds = E("PRODUCT_DEFINITION_SHAPE('Placement','Placement of an item',#" + nauo + ')');
      const idt = E("ITEM_DEFINED_TRANSFORMATION('','',#" + l.c.child.origin + ',#' + l.ax + ')');
      const rel = E("( REPRESENTATION_RELATIONSHIP('','',#" + l.c.child.rep + ',#' + r.rep + ') REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#' + idt + ') SHAPE_REPRESENTATION_RELATIONSHIP() )');
      E('CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(#' + rel + ',#' + pds + ')');
    });
    return r;
  };
  const at = (x, y, z) => [x * MM, y * MM, z * MM, 0, 0, 1, 1, 0, 0];
  // a frame whose local Z runs along d (a unit vector), any X square to it
  const along = (o, d) => { const ax = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let xx = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]]; const n = Math.hypot(...xx); xx = xx.map(v => v / n); return [o[0] * MM, o[1] * MM, o[2] * MM, d[0], d[1], d[2], xx[0], xx[1], xx[2]]; };

  // ---------------- the primary structure of a blended wing body: section ribs across the span (each an upper and a
  // lower cap, so the inside stays visible), spars, the cabin floor and bay walls, the two nacelles on their pylons
  // above the aft centerbody, the winglets and the landing gear
  const GREY = [0.72, 0.74, 0.78], DARK = [0.55, 0.58, 0.62], BLUE = [0.62, 0.68, 0.8];
  const { ENG, ENG_X, ENG_Z, ENG_D } = GEO;
  const structKids = [], cache = {};
  const r3 = v => Math.round(v * 1e3) / 1e3;
  const boxPart = (pn, name, a, b, c, rgb) => cache[pn + '|' + a + '|' + b + '|' + c] || (cache[pn + '|' + a + '|' + b + '|' + c] = partProduct(pn, name, '', box(a * MM, b * MM, c * MM), rgb || GREY));
  const putBox = (pn, name, x0, x1, y0, y1, z0, z1, inst, rgb) => structKids.push({ child: boxPart(pn, name, r3(x1 - x0), r3(y1 - y0), r3(z1 - z0), rgb), m: at(x0, y0, z0), name: inst });
  // a rib cap: the band between the section surface and the same surface moved 0.14 m toward the middle
  const cap = (y, upper) => {
    const n = 16, a = GEO.xLE(y), b = GEO.xTE(y), s0 = 0.03, s1 = 0.97, outer = [], inner = [];
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, x = a + (b - a) * s, z = GEO.surf(y, s, upper); outer.push([x * MM, z * MM]); inner.push([x * MM, (z + (upper ? -0.14 : 0.14)) * MM]); }
    return upper ? inner.concat(outer.slice().reverse()) : outer.concat(inner.slice().reverse());
  };
  const ribYs = [];
  for (let y = 0; y <= GEO.CB + 1e-9; y += 1.8) ribYs.push(Math.round(y * 10) / 10);
  for (let y = 14; y <= GEO.HALF; y += 1.5) ribYs.push(y);
  for (const y0 of ribYs) for (const s of (y0 === 0 ? [1] : [-1, 1])) {
    const y = s * y0, tag = (y0 === 0 ? 'C' : s < 0 ? 'L' : 'R') + String(Math.round(y0 * 10)).padStart(3, '0');
    for (const up of [true, false]) {
      const part = partProduct('BW250-5310-' + tag + (up ? 'U' : 'L'), 'Section rib ' + (up ? 'upper' : 'lower') + ' cap, station ' + y0.toFixed(1) + ' m', 'Chordwise rib cap', prismXZ(cap(y, up), 60), y0 <= GEO.CB ? GREY : BLUE);
      structKids.push({ child: part, m: at(0, y - 0.03, 0), name: 'RIB-' + tag + (up ? '-U' : '-L') });
    }
  }
  // spars of the outer wings (a thin web following the sweep), front and rear
  for (const s of [-1, 1]) for (const [nm, f] of [['FS', 0.18], ['RS', 0.72]]) {
    const pts = [GEO.CB, GEO.HALF].map(a => { const y = s * a, x = GEO.xLE(y) + (GEO.xTE(y) - GEO.xLE(y)) * f; return [x, y]; });
    const poly = [[pts[0][0], pts[0][1]], [pts[1][0], pts[1][1]], [pts[1][0] + 0.08, pts[1][1]], [pts[0][0] + 0.08, pts[0][1]]].map(p => [p[0] * MM, p[1] * MM]);
    const ccw = s > 0 ? poly.slice().reverse() : poly;
    structKids.push({ child: partProduct('BW250-5710-' + nm + (s < 0 ? 'L' : 'R'), 'Outer wing ' + (nm === 'FS' ? 'front' : 'rear') + ' spar', 'Spar web', prism(ccw, 500), DARK), m: at(0, 0, 3.85), name: 'WING-' + (s < 0 ? 'L' : 'R') + '-' + nm });
  }
  // centerbody: forward pressure wall, floors, bay wall sills and headers, spanwise frames, keel web
  { // the cabin floor follows the leading edge
    const fl = [[24, -12.5], [24, 12.5]]; for (let y = 12.5; y >= -12.5 - 1e-9; y -= 1.25) fl.push([Math.max(5.6, GEO.xLE(y) + 0.5), y]);
    structKids.push({ child: partProduct('BW250-5320-001', 'Cabin floor', 'Cabin and cargo hold floor', prism(fl.map(p => [p[0] * MM, p[1] * MM]), 60), DARK), m: at(0, 0, GEO.FLOOR - 0.06), name: 'FLOOR-CABIN' }); }
  putBox('BW250-5320-002', 'Flight deck floor', 2, 5.6, -2.2, 2.2, GEO.FLOOR - 0.06, GEO.FLOOR, 'FLOOR-FD', DARK);
  putBox('BW250-5340-001', 'Forward pressure wall', 1.95, 2.0, -1.5, 1.5, 3.0, 5.0, 'WALL-FWD', DARK);
  for (const y of GEO.BAY.slice(1, 5)) { const t = (y < 0 ? 'L' : 'R') + Math.round(Math.abs(y) * 10); putBox('BW250-5330-001', 'Bay wall sill', 10, 22, y - 0.05, y + 0.05, GEO.FLOOR, GEO.FLOOR + 0.12, 'BAY-SILL-' + t); putBox('BW250-5330-002', 'Bay wall header', 10, 22, y - 0.05, y + 0.05, GEO.CEIL - 0.12, GEO.CEIL, 'BAY-HDR-' + t); }
  for (const x of [8.5, 13, 17.5, 22, 24]) { putBox('BW250-5350-001', 'Spanwise frame, lower', x - 0.05, x + 0.05, -9, 9, 1.6, 1.8, 'FRAME-L-' + Math.round(x * 10)); putBox('BW250-5350-002', 'Spanwise frame, upper', x - 0.05, x + 0.05, -9, 9, GEO.CROWN - 0.15, GEO.CROWN, 'FRAME-U-' + Math.round(x * 10)); }
  putBox('BW250-5330-010', 'Keel web', 8.5, 24, -0.04, 0.04, 1.6, 2.1, 'KEEL-WEB', DARK);
  // elevons along the trailing edge and the winglets
  putBox('BW250-5750-001', 'Inboard elevon', 31.2, 32, -5, -0.2, 3.95, 4.1, 'ELEVON-IL', BLUE); putBox('BW250-5750-001', 'Inboard elevon', 31.2, 32, 0.2, 5, 3.95, 4.1, 'ELEVON-IR', BLUE);
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'L' : 'R';
    const ob = [[GEO.xTE(s * 13) - 1.2, 13], [GEO.xTE(s * 27.5) - 0.7, 27.5], [GEO.xTE(s * 27.5), 27.5], [GEO.xTE(s * 13), 13]].map(p => [p[0] * MM, s * p[1] * MM]);
    structKids.push({ child: partProduct('BW250-5751-' + L, 'Outboard elevons, ' + (s < 0 ? 'left' : 'right'), 'Trailing edge surfaces', prism(s > 0 ? ob.slice().reverse() : ob, 120), BLUE), m: at(0, 0, 4.05), name: 'ELEVON-O' + L });
    const wl = [[17.2, 4.1], [21.2, 4.1], [24.0, 8.5], [22.4, 8.5]].map(p => [p[0] * MM, p[1] * MM]);
    structKids.push({ child: cache.wl || (cache.wl = partProduct('BW250-5560-001', 'Winglet with rudder', 'Winglet', prismXZ(wl, 140), GREY)), m: at(0, s * GEO.HALF - 0.07, 0), name: 'WINGLET-' + L });
  }
  // nacelles, pylons and the rotors a rotor burst comes from
  for (const e of ENG) {
    putBox('BW250-5410-001', 'Pylon', 26, 31, e.y - 0.35, e.y + 0.35, 6.0, 6.5, 'PYL-' + e.n);
    const nac = cache.nac || (cache.nac = partProduct('BW250-5420-001', 'Nacelle barrel', 'Nacelle, inlet lip to nozzle', ring(ENG_D / 2 * MM, (ENG_D / 2 - 0.08) * MM, (ENG_X[1] - ENG_X[0]) * MM), GREY));
    structKids.push({ child: nac, m: along([ENG_X[0], e.y, ENG_Z], [1, 0, 0]), name: 'NAC-' + e.n });
    const fan = cache.fan || (cache.fan = partProduct('BW250-7221-001', 'Fan rotor disc', 'Fan disc and blades, plane of rotation', rodAt(ENG_D / 2 * 0.9 * MM, 250, [0, 0, 0], [0, 0, 1], [1, 0, 0]), [0.45, 0.47, 0.52]));
    structKids.push({ child: fan, m: along([GEO.FAN_X, e.y, ENG_Z], [1, 0, 0]), name: 'ENG-' + e.n + '-FAN' });
    const hpt = cache.hpt || (cache.hpt = partProduct('BW250-7250-001', 'High pressure turbine disc', 'Turbine disc, plane of rotation', rodAt(520, 160, [0, 0, 0], [0, 0, 1], [1, 0, 0]), [0.6, 0.35, 0.3]));
    structKids.push({ child: hpt, m: along([GEO.HPT_X, e.y, ENG_Z], [1, 0, 0]), name: 'ENG-' + e.n + '-HPT' });
  }
  // landing gear: two four wheel main gears and a two wheel nose gear
  const mlg = partProduct('BW250-3210-001', 'Main landing gear', 'Four wheel bogie and strut', prismXZ(gearOutline([650, 2350], 620, 190, 140, 2600), 1300), DARK);
  for (const s of [-1, 1]) structKids.push({ child: mlg, m: at(17.0, s * 7.5 - 0.65, 0.02), name: 'MLG-' + (s < 0 ? 'L' : 'R') });
  structKids.push({ child: partProduct('BW250-3220-001', 'Nose landing gear', 'Two wheels and strut', prismXZ(gearOutline([500], 480, 150, 110, 2700), 700), DARK), m: at(6.5, -0.35, 0.02), name: 'NLG' });
  const structure = assembly('BW250-5000', 'STRUCTURE', 'Primary structure (simplified)', structKids);

  // ---------------- the equipment: one assembly per system, each unit placed as an installed copy named by its ident
  const ATA_COLOR = a => { const n = parseInt(a, 10); return n === 24 ? [0.95, 0.75, 0.2] : n === 27 || n === 22 ? [0.25, 0.5, 0.9] : n === 29 ? [0.3, 0.75, 0.4] : n === 28 ? [0.85, 0.45, 0.2] : n === 32 ? [0.5, 0.5, 0.55] : n === 52 ? [0.7, 0.35, 0.7] : n >= 70 ? [0.8, 0.3, 0.3] : n === 25 ? [0.6, 0.45, 0.3] : [0.35, 0.65, 0.75]; };
  const sysOf = {}; for (const it of ITEMS) sysOf[it.sys] = { name: it.sysName, code: it.sys.toUpperCase(), ata: it.ata };
  // 4 Nov 2026: a unit's shape inside its box (a corner at the origin, size in meters): what it is, at its size
  const ROUND = /\b(core and fan|actuators?|actuation|pump|motor|generator|valve|bottle|cylinder|accumulator|reservoir|torque shaft|turbine)\b/i;
  const unitShape = (name, size) => {
    const S = size.map(v => v * MM);
    if (/bogie-not-used/i.test(name)) {   // two axles of wheels on a beam, and a strut up to the gear bay (one solid, seen from the side)
      const r = Math.min(S[0] / 4.4, S[2] / 3.2);
      return prismXZ(gearOutline([r * 1.05, S[0] - r * 1.05], r, r * 0.3, Math.min(S[0], S[1]) * 0.07, S[2]), S[1]);
    }
    if (/nose-gear-not-used/i.test(name)) {   // the wheels and the strut
      const r = Math.min(S[0], S[2]) * 0.24;
      return prismXZ(gearOutline([S[0] / 2], r, r * 0.3, Math.min(S[0], S[1]) * 0.08, S[2]), S[1] * 0.8);
    }
    if (ROUND.test(name)) {      // a cylinder along the long axis, as wide as the box allows
      const k = S.indexOf(Math.max(...S)), o = S.map(v => v / 2), z = [0, 0, 0], x = [0, 0, 0];
      const others = [0, 1, 2].filter(i => i !== k), r = Math.min(S[others[0]], S[others[1]]) / 2;
      o[k] = 0; z[k] = 1; x[others[0]] = 1;
      return rodAt(r, S[k], o, z, x);
    }
    return box(S[0], S[1], S[2]);
  };
  const unitProducts = {}, byId = {}; for (const it of ITEMS) byId[it.id] = it;
  const sysKids = {};
  for (const it of ITEMS) {
    const base = it.useOf && byId[it.useOf] ? byId[it.useOf] : it, s = sysOf[it.sys] || { name: it.sys, code: it.sys, ata: '00' };
    // 4 Nov 2026: each copy keeps its own name (Air data computer 2, not the first copy's name), so the analyses can say which
    const key = (base.pn || base.id) + '|' + it.size.join('x') + '|' + it.name;
    const prod = unitProducts[key] || (unitProducts[key] = partProduct(base.pn || base.id, it.name, s.name, unitShape(it.name, it.size), ATA_COLOR(s.ata)));
    (sysKids[it.sys] = sysKids[it.sys] || []).push({ child: prod, m: at(it.pos[0] - it.size[0] / 2, it.pos[1] - it.size[1] / 2, it.pos[2] - it.size[2] / 2), name: it.id });
  }
  const sysAsm = Object.keys(sysKids).sort().map(code => { const s = sysOf[code] || { name: code, ata: '00' }; return { child: assembly('SYS-' + code.toUpperCase(), 'ATA ' + s.ata + ' ' + s.name, s.name, sysKids[code]), m: at(0, 0, 0), name: 'SYS-' + code.toUpperCase() }; });
  const equipment = assembly('BW250-EQUIP', 'EQUIPMENT', 'Installed equipment by system', sysAsm);

  // ---------------- the routing: one assembly per run, named by its line number; one tube per stretch of at most 1 m
  const KIND = { wire: ['WIRING', 'Electrical wiring interconnection (EWIS)', [0.95, 0.85, 0.3]], hydraulic: ['HYDRAULIC LINES', 'Hydraulic tubing', [0.2, 0.7, 0.35]], fuel: ['FUEL LINES', 'Fuel tubing', [0.75, 0.3, 0.75]], bleed: ['BLEED DUCTS', 'Bleed and conditioned air ducting', [0.85, 0.5, 0.25]], oxygen: ['OXYGEN LINES', 'Oxygen tubing', [0.3, 0.75, 0.95]] };
  const tubes = {}, kindKids = {};
  let nStretches = 0, routeLength = 0;
  for (const r of ROUTES) {
    const kids = [];
    let n = 0;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (L < 1e-6) continue;
      routeLength += L;
      const k = Math.max(1, Math.ceil(L / 1.0)), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L], len = Math.round(L / k * MM);
      const tk = r.kind + '|' + Math.round(r.d * MM) + '|' + len;
      const kd = KIND[r.kind] || KIND.wire;
      const tube = tubes[tk] || (tubes[tk] = partProduct('TUBE-' + r.kind.toUpperCase() + '-D' + Math.round(r.d * MM) + '-L' + len, (r.kind === 'wire' ? 'Harness' : r.kind === 'bleed' ? 'Duct' : 'Tube') + ' D' + Math.round(r.d * MM) + ' x ' + len, kd[1], rod(r.d / 2 * MM, len), kd[2]));
      for (let j = 0; j < k; j++) { const o = [a[0] + d[0] * L * j / k, a[1] + d[1] * L * j / k, a[2] + d[2] * L * j / k]; kids.push({ child: tube, m: along(o, d), name: r.id + '.' + String(++n).padStart(2, '0') }); nStretches++; }
    }
    const runAsm = assembly(r.id, r.id, r.name, kids);
    // what the CAD tool says the run is: its line type, and the system it belongs to (routes.js lineType; one run is
    // left without a line type on purpose: seeded finding, the type is not in the CAD)
    const lt = ROUTES.lineType(r);
    uda(runAsm.pd, [...(lt ? [['Line type', lt]] : []), ['Outside diameter', Math.round(r.d * MM) + ' mm']]);
    (kindKids[r.kind] = kindKids[r.kind] || []).push({ child: runAsm, m: at(0, 0, 0), name: r.id });
  }
  const routing = assembly('BW250-ROUTING', 'ROUTING', 'Harness, tube and duct runs by line number', Object.keys(kindKids).sort().map(k => { const f = assembly('BW250-RT-' + k.toUpperCase(), (KIND[k] || KIND.wire)[0], (KIND[k] || KIND.wire)[1], kindKids[k]); uda(f.pd, [['System', (KIND[k] || KIND.wire)[1]]]); return { child: f, m: at(0, 0, 0), name: (KIND[k] || KIND.wire)[0] }; }));

  const top = assembly('BW250-0000', 'Petrel BW-250', 'Petrel BW-250 blended wing body airliner (demo, fictional)', [{ child: structure, m: at(0, 0, 0), name: 'STRUCTURE' }, { child: equipment, m: at(0, 0, 0), name: 'EQUIPMENT' }, { child: routing, m: at(0, 0, 0), name: 'ROUTING' }]);
  E("MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(" + styled.map(x => '#' + x).join(',') + '),#' + ctx + ')');
  w('ENDSEC;\nEND-ISO-10303-21;\n');
  flush(); fs.closeSync(fd);
  void top;
  return { out: OUT, bytes, entities: id, products: nProducts, components: nComponents, units: ITEMS.length, runs: ROUTES.length, stretches: nStretches, routeMeters: Math.round(routeLength), structureParts: structKids.length };
}
module.exports = { generate };
if (require.main === module) {
  const out = process.argv[2] || path.join(__dirname, '..', '..', '..', 'site', 'demo', 'petrel_bw250.step'), t = Date.now();
  console.log(JSON.stringify(Object.assign(generate(out), { ms: Date.now() - t })));
}
