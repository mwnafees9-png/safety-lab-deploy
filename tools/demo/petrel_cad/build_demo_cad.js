#!/usr/bin/env node
/* The Petrel BW-250 demo's CAD model, zones and risk volumes, made by Safety Lab's own code.
     node tools/demo/petrel_cad/make_step.js
     node tools/demo/petrel_cad/build_demo_cad.js
   Reads site/demo/petrel_bw250.step with Safety Lab's STEP reader and OpenCascade build (site/cad_*.js, vendor/occt-fast),
   then, on the Petrel project from demo_showcase_petrel.js, runs the CAD page's own engine (cad_zonal.js, zonal_model.js):
   the CAD model added, the 64 zones imported with their boxes, parts linked to the project's parts by ident and to their
   systems, every part placed in its zone (containment), and the particular risk volumes added. Writes:
     site/demo/petrel_cad_data.js   window.SL_PETREL_CAD = { sha256, fileName, projectConfig keys the demo adds }
     site/demo/petrel_cad_step.js   window.SL_PETREL_STEP = the STEP text (read by the 3D view the first time it is opened)
   Deterministic: the same STEP gives the same files. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const REPO = path.join(__dirname, '..', '..', '..'), SITE = path.join(REPO, 'site');
const GEO = require('./geometry');
const ITEMS = require('./items'), ITEM_BY_ID = {}; for (const it of ITEMS) ITEM_BY_ID[it.id] = it;
const STEP = process.argv[2] || path.join(SITE, 'demo', 'petrel_bw250.step');
const AT = '2026-12-14T09:00:00.000Z', BY = 'A. Lindqvist', MM = 1000;
const CAD_KEYS = ['cadModels', 'cadLinks', 'cadSeq', 'zones', 'zonesSchema', 'zoneSeq', 'zoneBarriers', 'praVolumes', 'praVolumeSeq'];

function sandbox(extra) {
  const sb = Object.assign({ console, Math, JSON, Object, Array, String, Number, Date, Map, Set, RegExp, Error, Promise, isFinite, parseFloat, parseInt, TextEncoder, TextDecoder,
    Uint8Array, Int8Array, Int32Array, Uint32Array, Uint16Array, Float32Array, Float64Array, ArrayBuffer, DataView, setTimeout: () => 0 }, extra || {});
  sb.window = sb; sb.globalThis = sb; sb.self = sb;
  vm.createContext(sb);
  return sb;
}
const run = (sb, f) => vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), sb, { filename: f });

(async () => {
  const t0 = Date.now();
  // 1. the parts, exactly as the CAD page reads them
  const rd = sandbox();
  for (const f of ['cad_step_struct.js', 'cad_import.js', 'cad_brep.js']) run(rd, f);
  const FM = await require(path.join(SITE, 'vendor', 'occt-fast', 'slcad_occt.js'))({ print: () => {}, printErr: () => {}, locateFile: (p) => path.join(SITE, 'vendor', 'occt-fast', p) });
  const bytes = new Uint8Array(fs.readFileSync(STEP));
  const cf = rd.SLCadBrep.convertFast(FM, bytes, { keep: false });
  if (!cf.model.tree || !cf.model.tree.full) throw new Error('The STEP structure was not read in full.');
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const parts = rd.SLCadImport.projectEntry(cf.model, {}).parts;

  // 2. the Petrel project and the CAD page's engine
  const kit = sandbox(); run(kit, 'demo_kit.js'); run(kit, 'demo_showcase_petrel.js');
  const sl = kit.SL_SHOWCASE_PETREL.build(), TABLES = kit.SL_SHOWCASE_PETREL.tables;
  const sb = sandbox({ scheduleAutosave: () => {}, projectName: sl.projectName, projectConfig: sl.projectConfig, systemsData: sl.systemsData, itemsData: sl.itemsData, acFhaData: sl.acFhaData, ftaPages: sl.ftaPages, zsaData: sl.zsaData, praData: sl.praData,
    SLChangeAck: { batch: (label, fn) => Promise.resolve({ acknowledged: true, result: fn() }), describe: () => {} } });
  for (const f of ['zonal_model.js', 'fta_engine.js', 'cad_zonal.js']) run(sb, f);
  const C = sb.SLCadZonal;
  const nameOf = {}; TABLES.ZONES.forEach((z) => { nameOf[z[0]] = z[1]; });
  const rows = GEO.ZONES.map(([code, b]) => ({ code, name: nameOf[code] || code, parentCode: '', xMin: b[0] * MM, xMax: b[1] * MM, yMin: b[2] * MM, yMax: b[3] * MM, zMin: b[4] * MM, zMax: b[5] * MM }));
  const zr = C.importZoneList(rows);
  if (zr.issues && zr.issues.length) throw new Error('Zone list: ' + zr.issues.join('; '));
  const added = C.addCadModel({ fileName: path.basename(STEP), sha256, revision: 'A', importedAt: AT, units: 'mm', parts });
  if (!added.ok) throw new Error('addCadModel: ' + JSON.stringify(added.issues));
  const m = added.model;
  C.applyExactLinks(m.id, 'exact identifier match', { at: AT });
  // every installed unit linked to the system it belongs to (by its designator, the unit's ident in items.js)
  let sysLinked = 0;
  for (const p of m.parts) {
    const it = ITEM_BY_ID[p.designator];
    if (!it) continue;
    const sysId = 'sys-' + it.sys;
    if (!sl.systemsData.some((s) => s.id === sysId)) continue;
    const r = C.confirmLink(m.id, p.pid, sysId, BY, { on: 'system', at: AT });
    if (r && r.ok) sysLinked++;
  }
  const ct = C.applyContainment(m.id, { apply: true, by: BY });
  // 3. the particular risk volumes, each tied to its row in the project's particular risk analysis
  const vols = [];
  for (const e of GEO.ENG) {
    vols.push({ kind: 'rotorBurst', label: 'Engine ' + e.n + ' fan disc burst', praId: 'PRA-00' + e.n, shape: { kind: 'disk-sector', center: [GEO.FAN_X * MM, e.y * MM, GEO.ENG_Z * MM], axis: [1, 0, 0], range: 12 * MM, spreadDeg: 15 } });
    vols.push({ kind: 'rotorBurst', label: 'Engine ' + e.n + ' turbine disc burst', praId: 'PRA-00' + e.n, shape: { kind: 'disk-sector', center: [GEO.HPT_X * MM, e.y * MM, GEO.ENG_Z * MM], axis: [1, 0, 0], range: 12 * MM, spreadDeg: 5 } });
  }
  for (const y of [-7.5, 7.5]) for (const x of [17.65, 19.35]) vols.push({ kind: 'tireBurst', label: 'Tire burst, ' + (y < 0 ? 'left' : 'right') + ' main gear ' + (x < 18.5 ? 'forward' : 'aft') + ' axle', praId: 'PRA-004', shape: { kind: 'sphere', center: [x * MM, y * MM, 0.65 * MM], radius: 2.2 * MM } });
  vols.push({ kind: 'tireBurst', label: 'Tire burst, nose gear', praId: 'PRA-005', shape: { kind: 'sphere', center: [7.0 * MM, 0, 0.5 * MM], radius: 1.8 * MM } });
  for (const z of ['Z-MLG-L', 'Z-MLG-R']) { const b = GEO.ZONE[z]; vols.push({ kind: 'fire', label: 'Wheel well fire, ' + (z.endsWith('L') ? 'left' : 'right'), praId: 'PRA-006', shape: { kind: 'box', min: [b[0] * MM, b[2] * MM, b[4] * MM], max: [b[1] * MM, b[3] * MM, b[5] * MM] } }); }
  for (const z of ['Z-HLD-L', 'Z-HLD-R']) { const b = GEO.ZONE[z]; vols.push({ kind: 'fire', label: 'Cargo hold fire, ' + (z.endsWith('L') ? 'left' : 'right'), praId: 'PRA-011', shape: { kind: 'box', min: [b[0] * MM, b[2] * MM, b[4] * MM], max: [b[1] * MM, b[3] * MM, b[5] * MM] } }); }
  { const b = GEO.ZONE['Z-BAT']; vols.push({ kind: 'fire', label: 'Battery thermal runaway', praId: 'PRA-013', shape: { kind: 'box', min: [b[0] * MM, b[2] * MM, b[4] * MM], max: [b[1] * MM, b[3] * MM, b[5] * MM] } }); }
  for (const v of vols) { const r = C.addRiskVolume(Object.assign({ source: 'manual' }, v)); if (!r.ok) throw new Error(v.label + ': ' + r.err); }

  // 4. what the demo adds to the project
  const pc = sb.projectConfig, add = {};
  for (const k of CAD_KEYS) if (pc[k] !== undefined) add[k] = pc[k];
  const data = { v: 1, fileName: path.basename(STEP), sha256, stepScript: 'demo/petrel_cad_step.js', projectConfig: add };
  const OUTD = process.env.SL_PETREL_CAD_OUT || path.join(SITE, 'demo');
  const header = '// Generated by tools/demo/petrel_cad/build_demo_cad.js from ' + path.basename(STEP) + ' (sha256 ' + sha256 + '). Do not edit by hand.\n';
  fs.writeFileSync(path.join(OUTD, 'petrel_cad_data.js'), header + 'window.SL_PETREL_CAD = ' + JSON.stringify(data) + ';\n');
  fs.writeFileSync(path.join(OUTD, 'petrel_cad_step.js'), header + 'window.SL_PETREL_STEP = ' + JSON.stringify({ sha256, text: Buffer.from(bytes).toString('latin1') }) + ';\n');
  const placed = (pc.zones || []).reduce((n, z) => n + ((z.equipment || []).length), 0);
  const linksN = Array.isArray(pc.cadLinks) ? pc.cadLinks.length : Object.keys(pc.cadLinks || {}).length;
  console.log(JSON.stringify({ parts: parts.length, sha256: sha256.slice(0, 12), zones: (pc.zones || []).length, zonesWithBox: (pc.zones || []).filter((z) => z.volume).length, links: linksN, sysLinked, equipmentPlaced: placed, volumes: (pc.praVolumes || []).length,
    containment: ct && (ct.summary || { placed: ct.placed, unplaced: ct.unplaced }), ms: Date.now() - t0 }));
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
