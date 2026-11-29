#!/usr/bin/env node

/*
 * Regression: the zonal file carries what Sys Lab needs for true geometry (28 Nov 2026, zonal_exchange 1.4).
 * Waqas: "true geometry" (Sys Lab item 1). Sys Lab measures a route's exact tubes against the zones, and takes Safety
 * Lab's answer on the parts' true shapes where Safety Lab has accepted them. The file now carries:
 *   V1 each zone's volume exactly as stored (box, or the CAD bodies that draw it), with its unit
 *   V2 each part: how its zone was worked out ('true shape' or 'box'), every zone its true surface reaches, and the
 *      zones whose boundary it touches closer than the meshing tolerance can tell; cad.containment for the model
 *   V3 the parts of Sys Lab's routes always, even when a large model sends only the parts that matter
 *   V4 the fingerprint still covers everything, and an older reader's fields are unchanged
 * The synthetic aircraft is the one regression_zonal_exchange_20261015 uses (its helpers, copied).
 * Run: node tests/regression_zonal_volumes_20261128.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? '  -- ' + d : '')); } };
const read = f => fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8');
const SRC = read('zonal_exchange.js'), ZM = read('zonal_model.js'), FE = read('fta_engine.js'), CZ = read('cad_zonal.js'), REFS = read('pra_refs_data.js'), PM = read('pra_models.js');
const J = x => JSON.stringify(x);
const EM = String.fromCharCode(0x2014);
const FIX = path.join(__dirname, 'fixtures', 'zonal_exchange');

// ---------------------------------------------------------------- the synthetic aircraft
const box = (x0, x1, y0, y1, z0, z1) => ({ min: [x0, y0, z0], max: [x1, y1, z1] });
const part = (pid, name, partNumber, b, extra) => Object.assign({ pid, name, partNumber, path: ['Aircraft', 'Fuselage', name], bbox: b }, extra || {});
function cadA() {
    return { fileName: 'ac_revA.step', sha256: 'aaaa', revision: 'A', importedAt: '2026-10-13T08:00:00Z', units: 'mm', parts: [
        part('p-fcc1', 'FCC-1', 'PN-FCC-100', box(1400, 1550, -100, 100, -100, 100)),
        part('p-fcc2', 'FCC-2', 'PN-FCC-200', box(1800, 2000, -100, 100, -100, 100)),
        part('p-ant', 'Antenna coupler', null, box(1780, 1820, -50, 50, -50, 50)),
        part('p-hyd', 'HYD pump', 'PN-HYD-1', box(4500, 4800, -200, 200, -200, 200), { designator: 'HYD-P1' }),
        part('p-bat', 'BAT-1', null, box(6000, 6200, 4000, 4200, -50, 50)),
        part('p-adc', 'Air data computer assy', null, box(2200, 2300, -100, 100, -100, 100)),
        part('p-bracket', 'Bracket', null, box(2900, 4100, -20, 20, -20, 20)),
        part('p-amb', 'Wing fitting', null, box(3000, 3100, 2900, 3100, -10, 10)),
        part('p-out', 'Pitot probe', null, box(-500, -400, 0, 10, 0, 10)),
        part('p-valve-1', 'Valve', 'PN-VALVE', box(8000, 8050, 700, 750, 0, 50)),
        part('p-valve-2', 'Valve', 'PN-VALVE', box(8100, 8150, 700, 750, 0, 50))
    ] };
}
const ZONE_ROWS = [
    { code: '110', name: 'Avionics bay', parentCode: '100', xMin: 1000, yMin: -1500, zMin: -1500, xMax: 3000, yMax: 1500, zMax: 1500 },
    { code: '100', name: 'Fuselage', parentCode: '', xMin: 0, yMin: -1500, zMin: -1500, xMax: 10000, yMax: 1500, zMax: 1500 },
    { code: '120', name: 'Hydraulic bay', parentCode: '100', xMin: 4000, yMin: -1500, zMin: -1500, xMax: 6000, yMax: 1500, zMax: 1500 },
    { code: '500', name: 'Wing', xMin: 0, yMin: 1500, zMin: -500, xMax: 9000, yMax: 9000, zMax: 500 },
    { code: '510', name: 'Wing root fwd', parentCode: '500', xMin: 2500, yMin: 2500, zMin: -500, xMax: 3500, yMax: 3500, zMax: 500 },
    { code: '520', name: 'Wing root aft', parentCode: '500', xMin: 2800, yMin: 2000, zMin: -500, xMax: 4000, yMax: 3500, zMax: 500 }
];
const leaf = (id, name, sysId) => Object.assign({ id, type: 'basic', displayId: id, name, probability: 1e-5 }, sysId ? { identity: { kind: 'item', systemId: sysId } } : {});
function trees() {
    return [
        { id: 'P1', name: 'SF-001 Loss of pitch control', linkedFhaIds: [7], root: { id: 'G1', type: 'gate', gateType: 'AND', displayId: 'SF-001', name: 'Loss of pitch control', children: [
            { id: 'G2', type: 'gate', gateType: 'OR', displayId: 'G-002', name: 'Channel 1 lost', children: [leaf('BE1', 'FCC-1 processor fails', 'FCC1')] },
            { id: 'G3', type: 'gate', gateType: 'OR', displayId: 'G-003', name: 'Channel 2 lost', children: [leaf('BE3', 'FCC-2 processor fails', 'FCC2'), leaf('BE4', 'Battery fails', 'BAT')] }
        ] } },
        { id: 'P2', name: 'SF-002 Loss of hydraulic power', linkedFhaIds: [8], root: { id: 'G4', type: 'gate', gateType: 'OR', displayId: 'SF-002', name: 'Loss of hydraulic power', children: [leaf('BE5', 'Pump fails', 'HYD'), leaf('BE6', 'Reservoir leak', null)] } }
    ];
}
function systems() {
    return [
        { id: 'FCC1', name: 'Flight control computer 1', partNumber: 'PN-FCC-100', designator: 'FCC-1', functions: [{ funcId: 'F-PITCH-1', funcName: 'Pitch command channel 1', traceIds: ['AF-1'] }] },
        { id: 'FCC2', name: 'Flight control computer 2', partNumber: 'PN-FCC-200', designator: 'FCC-2', functions: [{ funcId: 'F-PITCH-2', funcName: 'Pitch command channel 2', traceIds: ['AF-1'] }] },
        { id: 'HYD', name: 'Hydraulic pump', partNumber: 'PN-HYD-1', designator: 'HYD-P1' },
        { id: 'BAT', name: 'Main battery', designator: 'BAT-1' },
        { id: 'ADC', name: 'Air data computer' },
        { id: 'VALVE', name: 'Shutoff valve', partNumber: 'PN-VALVE' }
    ];
}
function load(src, opts) {
    opts = opts || {};
    const ack = { batches: [] };
    const sb = { console, Math, JSON, Object, Array, String, Number, Date, Map, Set, RegExp, Error, Promise, isFinite, parseFloat, Int32Array, setTimeout: () => 0,
        scheduleAutosave: () => {}, projectName: 'Synthetic aircraft',
        projectConfig: {}, systemsData: systems(),
        acFhaData: [{ internalId: 7, fcId: 'SF-001', fcDesc: 'Loss of pitch control', severity: 'Catastrophic' }, { internalId: 8, fcId: 'SF-002', fcDesc: 'Loss of hydraulic power', severity: 'Major' }],
        ftaPages: trees(),
        zsaData: [{ internalId: 1, zoneId: '110', desc: 'Avionics bay', equip: 'FCC 1 and 2', severity: 'Catastrophic', interference: 'Both computers on one shelf', mitigation: 'Separate shelves' }, { internalId: 2, zoneId: 'Wing', desc: 'Wing' }, { internalId: 3, zoneId: 'Wing area', desc: 'not a zone name' }, { internalId: 4, zoneId: '999', desc: 'no such zone' }],
        praData: [{ internalId: 11, praId: 'PRA-001', threat: 'Uncontained rotor burst', mitigation: 'Shield the avionics bay', affectedZones: ['110', 'wing', 'Wing area', 'Z-NOPE'] }, { internalId: 12, praId: 'PRA-002', threat: 'Hydraulic fire', affectedZones: ['120'] }],
        SLChangeAck: { batch: (label, fn) => { ack.batches.push(label); const r = fn(); return Promise.resolve({ acknowledged: true, result: r }); }, describe: () => {} } };
    if (opts.reverse) { sb.systemsData.reverse(); sb.ftaPages.reverse(); sb.zsaData.reverse(); sb.praData.reverse(); }
    sb.window = sb; sb.globalThis = sb; sb.self = sb;
    vm.createContext(sb);
    vm.runInContext(ZM, sb, { filename: 'zonal_model.js' });
    vm.runInContext(FE, sb, { filename: 'fta_engine.js' });
    vm.runInContext(CZ, sb, { filename: 'cad_zonal.js' });
    vm.runInContext(REFS, sb, { filename: 'pra_refs_data.js' });
    if (!opts.noModels) vm.runInContext(PM, sb, { filename: 'pra_models.js' });
    vm.runInContext(src || SRC, sb, { filename: 'zonal_exchange.js' });
    sb._ack = ack;
    return sb;
}
const AT = '2026-10-15T09:00:00.000Z';
function scenario(src, opts) {
    opts = opts || {};
    const sb = load(src, opts), C = sb.SLCadZonal, Z = sb.ZONES, X = sb.SLZonalExchange;
    const rows = opts.reverse ? ZONE_ROWS.slice().reverse() : ZONE_ROWS;
    C.importZoneList(rows);
    const a = cadA(); if (opts.reverse) a.parts.reverse();
    const m = C.addCadModel(a).model;
    C.applyExactLinks(m.id, 'exact identifier match', { at: AT });
    C.confirmLink(m.id, 'p-valve-1', 'VALVE', 'W. Engineer', { at: AT });
    C.applyContainment(m.id, { apply: true, by: 'W. Engineer' });
    C.addRiskVolume({ id: 'prv-rotor', kind: 'rotorBurst', label: 'No. 1 engine rotor burst', source: 'manual', praId: 'PRA-001', shape: { kind: 'disk-sector', center: [1800, 3000, 0], axis: [1, 0, 0], range: 5000 } });
    C.addRiskVolume({ id: 'prv-fire', kind: 'fire', label: 'Hydraulic bay fire', source: 'manual', praId: 12, shape: { kind: 'box', min: [4400, -300, -300], max: [4900, 300, 300] } });
    const zid = code => Z.all().find(z => z.code === code).id;
    return { sb, C, Z, X, m, zid, pic: X.exportPicture({ at: AT }) };
}

const S = scenario();
const { C, Z, X, zid } = S, P = S.pic;
const byId = (list, k, v) => list.find(x => x[k] === v);

console.log('\n[V1] zone volumes');
{
    const z110 = byId(P.zones, 'code', '110');
    check('V1: a box zone carries its volume exactly as stored, in millimeters', J(z110.volume) === J({ kind: 'box', min: [1000, -1500, -1500], max: [3000, 1500, 1500] }) && z110.volumeUnits === 'mm');
    check('V1: every zone with a volume carries it; the older fields are all still there', P.zones.every(z => !z.hasVolume || (z.volume && z.volumeUnits === 'mm')) && P.zones.every(z => 'hasVolume' in z && 'equipment' in z && 'depth' in z));
    Z.addZone({ code: '130', name: 'Drawn as bodies', parentId: null, volume: { kind: 'parts', cadId: S.m.id, pids: ['p-bracket'] }, source: 'cad' });
    const pic = X.exportPicture({ at: AT }), z130 = byId(pic.zones, 'code', '130');
    check('V1: a zone drawn as CAD bodies carries its bodies (kind parts, the CAD model and the part ids)', z130 && z130.volume && z130.volume.kind === 'parts' && z130.volume.cadId === S.m.id && J(z130.volume.pids) === J(['p-bracket']), J(z130));
    check('V1: a zone with no volume carries none', (() => { Z.addZone({ code: '140', name: 'No volume', parentId: null }); const z = byId(X.exportPicture({ at: AT }).zones, 'code', '140'); return z && !('volume' in z) && z.hasVolume === false; })());
}

console.log('\n[V2] parts on their true shapes');
{
    check('V2: on boxes (true shapes not accepted): every part says box, and the model says box', P.cad.containment === 'box' && P.parts.filter(p => p.zoneId).every(p => p.how === 'box'));
    // the true-shape answer as cad_zonal.js _containmentTrue gives it, for two parts
    const real = C.containment;
    C.containment = function (cadId, o) { const r = real(cadId, o); r.how = 'true shape'; r.parts = r.parts.map(x => x.pid === 'p-adc' ? Object.assign({}, x, { how: 'true shape', zones: [zid('100'), zid('110'), zid('120')], boundary: [zid('520')] }) : x.estimated ? x : Object.assign({}, x, { how: 'true shape', zones: x.zoneId ? [x.zoneId] : [] })); return r; };
    const pic = X.exportPicture({ at: AT }), br = byId(pic.parts, 'pid', 'p-adc');
    C.containment = real;
    check('V2: the model says true shape', pic.cad.containment === 'true shape');
    check('V2: a part says how, every zone its surface reaches, and the zone boundary it only touches', br.how === 'true shape' && J(br.zones) === J([zid('100'), zid('110'), zid('120')].sort()) && J(br.boundary) === J([zid('520')]), J(br));
    check('V2: the fingerprint covers the new fields', X.checkPicture(pic) === null && (() => { const t = JSON.parse(J(pic)); byId(t.parts, 'pid', 'p-adc').zones = []; return /fingerprint/.test(X.checkPicture(t) || ''); })());
}

console.log('\n[V3] the parts of Sys Lab\'s routes, on a large model');
{
    const sb = load(); const C2 = sb.SLCadZonal, X2 = sb.SLZonalExchange;
    C2.importZoneList(ZONE_ROWS);
    const a = cadA();
    for (let i = 0; i < 20005; i++) a.parts.push(part('p-filler-' + String(i).padStart(5, '0'), 'Filler ' + i, null, box(100 + i % 50, 101 + i % 50, 0, 1, 0, 1)));
    a.parts.push(part('p-tube-7', 'Tube 7', null, box(1200, 2800, 0, 20, 0, 20)));
    const m = C2.addCadModel(a).model; C2.applyContainment(m.id, { apply: true, by: 'W. Engineer' });
    let pic = X2.exportPicture({ at: AT, zsa: false });
    check('V3: a model over the part limit sends only the parts that matter (the tube is none of them yet)', pic.cad.partsComplete === false && !byId(pic.parts, 'pid', 'p-tube-7'));
    sb.projectConfig.sysLabPhysical = { routing: { routes: [{ line: 'H-A-01', parts: ['p-tube-7'] }] } };
    pic = X2.exportPicture({ at: AT, zsa: false });
    const t7 = byId(pic.parts, 'pid', 'p-tube-7');
    check('V3: a part of a Sys Lab route is always sent, with its zone', t7 && t7.zoneId === sb.ZONES.all().find(z => z.code === '110').id && t7.how === 'box', J(t7));
    check('V3: the gap says the route parts are in', pic.gaps.some(g => /belong to a Sys Lab route are in this file/.test(g)));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
