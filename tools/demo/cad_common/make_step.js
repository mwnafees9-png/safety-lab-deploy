#!/usr/bin/env node
/* A demo aircraft's STEP file (AP214), written from its exact geometry (22 Dec 2026).
     node tools/demo/cad_common/make_step.js <aircraft.json> <out.step>
   aircraft.json is what the CAD scripts in tools/demo/cad_src export (OpenCascade solids as STEP entities with local
   numbers, colors, names, units, routes); this puts them in one assembly the way a CAD tool hands an aircraft over:
     <aircraft> / STRUCTURE / SKIN | PRIMARY STRUCTURE | ENGINES | LANDING GEAR   every part of the airframe
     <aircraft> / EQUIPMENT / ATA nn <system>                                     every unit, its copy named by its ident
     <aircraft> / ROUTING / <kind> / <line number>                                every run, one tube per stretch of at most 1 m
   Deterministic: the same input gives the same bytes. */
'use strict';
const fs = require('fs');

function generate(DEF, OUT) {
  const fd = fs.openSync(OUT, 'w');
  let buf = [], bufLen = 0, bytes = 0, id = 0;
  const flush = () => { if (!buf.length) return; const s = buf.join(''); fs.writeSync(fd, s, null, 'latin1'); bytes += s.length; buf = []; bufLen = 0; };
  const w = s => { buf.push(s); bufLen += s.length; if (bufLen > 1 << 20) flush(); };
  const E = s => { id++; w('#' + id + '=' + s + ';\n'); return id; };
  const f = v => { const r = Math.round(v * 1e4) / 1e4; return Number.isInteger(r) ? r + '.' : String(r); };
  const q = s => String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, c => ({ '×': 'x', '–': '-', '—': '-', 'Ø': 'D' }[c] || '?'));
  const P = (x, y, z) => E("CARTESIAN_POINT('',(" + f(x) + ',' + f(y) + ',' + f(z) + '))');
  const D = (x, y, z) => E("DIRECTION('',(" + f(x) + ',' + f(y) + ',' + f(z) + '))');
  const AX = (o, z, x) => E("AXIS2_PLACEMENT_3D('',#" + P(o[0], o[1], o[2]) + ',#' + D(z[0], z[1], z[2]) + ',#' + D(x[0], x[1], x[2]) + ')');
  const MM = 1000;

  w("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('" + q(DEF.title) + "'),'2;1');\n" +
    "FILE_NAME('" + DEF.file + "','" + DEF.at + "',('" + q(DEF.author) + "'),('Safety Lab demo'),'make_step.js','OpenCascade','');\n" +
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

  // a part whose geometry comes from the export: its entities with their numbers moved into this file
  const exact = (pn, name, descr, g, rgb) => {
    const base = id; for (const e of g.e) E(e.replace(/#(\d+)/g, (_, k) => '#' + (base + +k)));
    return partProduct(pn, name, descr, g.s.map(k => base + k), rgb);
  };
  const O = at(0, 0, 0);

  // ---------------- the airframe
  const groups = {};
  for (const p of DEF.structure) (groups[p.group] = groups[p.group] || []).push({ child: exact(p.pn, p.name, '', p, p.rgb), m: O, name: p.id });
  const structure = assembly(DEF.pn + '-5000', 'STRUCTURE', 'Airframe', ['SKIN', 'PRIMARY STRUCTURE', 'ENGINES', 'LANDING GEAR', 'CARGO', 'STAND'].filter(k => groups[k]).map(k => ({ child: assembly(DEF.pn + '-' + k.replace(/ /g, ''), k, k, groups[k]), m: O, name: k })));

  // ---------------- the equipment: one assembly per system
  const sys = {};
  for (const u of DEF.units) (sys[u.sys] = sys[u.sys] || { u, kids: [] }).kids.push({ child: exact(u.pn, u.name, u.sysName, u, u.rgb), m: O, name: u.id });
  const equipment = assembly(DEF.pn + '-EQUIP', 'EQUIPMENT', 'Installed equipment by system', Object.keys(sys).sort().map(c => ({ child: assembly('SYS-' + c, 'ATA ' + sys[c].u.ata + ' ' + sys[c].u.sysName, sys[c].u.sysName, sys[c].kids), m: O, name: 'SYS-' + c })));

  // ---------------- the routing
  const tubes = {}, kinds = {}; let nStretches = 0, routeLength = 0;
  for (const r of DEF.routes) {
    const kids = r.tubes.map((t, i) => {
      const T = DEF.tubes[t.t]; nStretches++; routeLength += T.len / 1000;
      const child = tubes[t.t] || (tubes[t.t] = exact(T.pn, T.name, r.kindName, T, r.rgb));
      return { child, m: along(t.o, t.d), name: r.id + '.' + String(i + 1).padStart(2, '0') };
    });
    const run = assembly(r.id, r.id, r.name, kids);
    uda(run.pd, [...(r.lineType ? [['Line type', r.lineType]] : []), ['Outside diameter', Math.round(r.d * MM) + ' mm']]);
    (kinds[r.kindDir] = kinds[r.kindDir] || { r, kids: [] }).kids.push({ child: run, m: O, name: r.id });
  }
  const routing = assembly(DEF.pn + '-ROUTING', 'ROUTING', 'Harness, tube and duct runs by line number', Object.keys(kinds).sort().map(k => { const g = assembly(DEF.pn + '-RT-' + k.replace(/ /g, ''), k, kinds[k].r.kindName, kinds[k].kids); uda(g.pd, [['System', kinds[k].r.kindName]]); return { child: g, m: O, name: k }; }));

  assembly(DEF.pn + '-0000', DEF.name, DEF.title, [[structure, 'STRUCTURE'], [equipment, 'EQUIPMENT'], [routing, 'ROUTING']].map(([child, name]) => ({ child, m: O, name })));
  E("MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(" + styled.map(x => '#' + x).join(',') + '),#' + ctx + ')');
  w('ENDSEC;\nEND-ISO-10303-21;\n');
  flush(); fs.closeSync(fd);
  return { out: OUT, bytes, entities: id, products: nProducts, components: nComponents, structure: DEF.structure.length, units: DEF.units.length, runs: DEF.routes.length, stretches: nStretches, routeMeters: Math.round(routeLength) };
}
module.exports = { generate };
if (require.main === module) console.log(JSON.stringify(generate(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), process.argv[3])));
