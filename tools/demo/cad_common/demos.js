/* What each demo aircraft's CAD model brings to its demo project (23 Dec 2026): the project it belongs to, the zone boxes,
   which unit belongs to which system of the project, and the particular risk volumes with the row each one shows.
   Meters, x aft from the nose, y to the right, z up. Read by build.js. */
'use strict';
const fs = require('fs'), path = require('path');
const { sandbox, run, SITE } = require('./bundle');
const LAY = JSON.parse(fs.readFileSync(path.join(__dirname, 'zones.json'), 'utf8'));
const M = 1000;
const page = () => { const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null });
  return sandbox({ addEventListener() {}, removeEventListener() {}, setInterval: () => 0, clearInterval() {}, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '', hostname: '' }, navigator: {},
    document: Object.assign(el(), { createElement: el, getElementById: () => null, head: el(), body: el(), readyState: 'complete' }) }); };
const show = (files, glob) => () => { const sb = page(); for (const f of ['demo_kit.js'].concat(files)) run(sb, f); return sb[glob].build(); };
const boxOf = (key, code) => { const z = LAY[key].find((q) => q[0] === code); if (!z) throw new Error(key + ': no zone ' + code); const b = z[2]; return { kind: 'box', min: [b[0] * M, b[2] * M, b[4] * M], max: [b[1] * M, b[3] * M, b[5] * M] }; };
const disk = (c, axis, range, spread) => ({ kind: 'disk-sector', center: c.map((v) => v * M), axis, range: range * M, spreadDeg: spread });
const ball = (c, r) => ({ kind: 'sphere', center: c.map((v) => v * M), radius: r * M });
const first = (rules) => (id) => { for (const [rx, sys] of rules) if (rx.test(id)) return sys; return null; };

const hl1Geo = require('../hl1_cad/geometry'), hl1Items = {}; for (const it of require('../hl1_cad/items')) hl1Items[it.id] = it;
const HL1SYS = { FCS: 'sys-fcs', PROP: 'sys-prp', PP1: 'sys-prp1', PP2: 'sys-prp2', PP3: 'sys-prp3', PP4: 'sys-prp4', EPS: 'sys-eps', HYD: 'sys-hyd', HYDA: 'sys-hyd-a', HYDB: 'sys-hyd-b', HYDC: 'sys-hyd-c',
  FUEL: 'sys-fue', LDG: 'sys-ldg', AVI: 'sys-avi', IPS: 'sys-ips', ECS: 'sys-ecs', CRG: 'sys-crg', NZD: 'sys-nzd', EWIS: 'sys-ews', FPR: 'sys-fpr', OXY: 'sys-oxy',
  AFS: 'sys-afs', APU: 'sys-apu', COM: 'sys-com', LGT: 'sys-lgt', WW: 'sys-wws' };
// units whose own name says a narrower system than their group (the project analyzes these systems on their own)
const HL1UNIT = { 'AVI-EAFR-1': 'sys-rec', 'AVI-EAFR-2': 'sys-rec', 'NAV-TCAS': 'sys-saw', 'NAV-TAWS': 'sys-saw', 'NAV-AOA-1': 'sys-stw', 'NAV-AOA-2': 'sys-stw', 'NAV-AOA-3': 'sys-stw', 'WIN-WIPERS': 'sys-wsh', 'WIN-WS-L': 'sys-wsh', 'WIN-WS-R': 'sys-wsh' };

const petGeo = require('../petrel_cad/geometry'), petItems = {}; for (const it of require('../petrel_cad/placed')) petItems[it.id] = it;
const petrelShow = () => { const sb = page(); for (const f of ['demo_kit.js', 'demo_showcase_petrel.js']) run(sb, f); return sb.SL_SHOWCASE_PETREL; };

module.exports = {
  hl1: { glob: 'SL_HL1_CAD', file: 'aeolus_hl1.step', at: '2026-12-15T09:00:00.000Z', by: 'Aisha Okonkwo', project: () => require(path.join(SITE, 'demo_showcase_hl1.js')).build(),
    zones: () => hl1Geo.ZONES.map((z) => [z[0], z[1], z[2], '']).concat(hl1Geo.CHILDREN.map((z) => [z[0], z[1], z[2], z[3]])),
    system: (id, name) => { const it = hl1Items[id]; if (!it) return null; if (HL1UNIT[id]) return HL1UNIT[id]; if (HL1SYS[it.sys]) return HL1SYS[it.sys]; if (!/^(EFC|IGN|EAIR|EIND|OIL|STRT|TRV|ECTL)$/.test(it.sys)) return null; const n = /-(\d)\b/.exec(id || name || ''); return n ? 'sys-prp' + n[1] : 'sys-prp'; },
    risks: () => hl1Geo.ENG.map((e) => ({ kind: 'rotorBurst', label: 'Engine ' + e.n + ' rotor burst', praId: 'PRA-001', shape: disk([hl1Geo.ENG_X[0] + 0.7, e.y, hl1Geo.ENG_Z], [1, 0, 0], 30, 15) }))
      .concat([[49, -4.8], [56, -4.8], [49, 4.8], [56, 4.8]].map(([x, y]) => ({ kind: 'tireBurst', label: 'Tire burst, main bogie ' + (y < 0 ? 'left' : 'right') + (x < 52 ? ' forward' : ' aft'), praId: 'PRA-003', shape: ball([x, y, 1.3], 2.5) })))
      .concat([{ kind: 'fire', label: 'Wheel-well fire after a rejected take-off', praId: 'PRA-012', shape: { kind: 'box', min: [45 * M, -6.8 * M, 0], max: [61 * M, 6.8 * M, 3.4 * M] } },
        { kind: 'fire', label: 'Hold fire', praId: 'PRA-008', shape: { kind: 'box', min: [8.5 * M, -4.3 * M, 3.4 * M], max: [95 * M, 4.3 * M, 11 * M] } }]) },
  petrel: { glob: 'SL_PETREL_CAD', file: 'petrel_bw250.step', at: '2026-12-15T09:00:00.000Z', by: 'A. Lindqvist', project: () => petrelShow().build(),
    zones: () => { const N = {}; petrelShow().tables.ZONES.forEach((z) => { N[z[0]] = z[1]; }); return petGeo.ZONES.map(([c, b]) => [c, N[c] || c, b, '']); },
    system: (id) => (petItems[id] ? 'sys-' + petItems[id].sys : null), optional: true,
    risks: () => petGeo.ENG.flatMap((e) => [{ kind: 'rotorBurst', label: 'Engine ' + e.n + ' fan disc burst', praId: 'PRA-00' + e.n, shape: disk([petGeo.FAN_X, e.y, petGeo.ENG_Z], [1, 0, 0], 12, 15) },
        { kind: 'rotorBurst', label: 'Engine ' + e.n + ' turbine disc burst', praId: 'PRA-00' + e.n, shape: disk([petGeo.HPT_X, e.y, petGeo.ENG_Z], [1, 0, 0], 12, 5) }])
      .concat([-7.5, 7.5].flatMap((y) => [17.65, 19.35].map((x) => ({ kind: 'tireBurst', label: 'Tire burst, ' + (y < 0 ? 'left' : 'right') + ' main gear ' + (x < 18.5 ? 'forward' : 'aft') + ' axle', praId: 'PRA-004', shape: ball([x, y, 0.65], 2.2) }))))
      .concat([{ kind: 'tireBurst', label: 'Tire burst, nose gear', praId: 'PRA-005', shape: ball([7, 0, 0.5], 1.8) }])
      .concat([['Z-MLG-L', 'Wheel well fire, left', 'PRA-006'], ['Z-MLG-R', 'Wheel well fire, right', 'PRA-006'], ['Z-HLD-L', 'Cargo hold fire, left', 'PRA-011'], ['Z-HLD-R', 'Cargo hold fire, right', 'PRA-011'], ['Z-BAT', 'Battery thermal runaway', 'PRA-013']]
        .map(([z, label, praId]) => { const b = petGeo.ZONE[z]; return { kind: 'fire', label, praId, shape: { kind: 'box', min: [b[0] * M, b[2] * M, b[4] * M], max: [b[1] * M, b[3] * M, b[5] * M] } }; })) },
  kestrel: { glob: 'SL_KESTREL_CAD', file: 'kestrel_k350.step', at: '2026-12-15T09:00:00.000Z', by: 'K350 demo', project: show(['demo_showcase.js'], 'SL_SHOWCASE'),
    system: first([[/FCS/, 'sys-fcs'], [/PRL|^ENG-1/, 'sys-prl'], [/PRR|^ENG-2/, 'sys-prr'], [/EPS/, 'sys-eps'], [/^FUE/, 'sys-fue'], [/AVI|^NAV|^COM/, 'sys-avi'], [/SBY/, 'sys-sby'], [/LDG/, 'sys-ldg']]),
    risks: (U) => ['1', '2'].map((n) => ({ kind: 'rotorBurst', label: 'Engine ' + n + ' rotor burst', praId: 'PRA-001', shape: disk(U('ENG-' + n), [1, 0, 0], 8, 15) }))
      .concat([-1, 1].map((s) => ({ kind: 'tireBurst', label: 'Tire burst, ' + (s < 0 ? 'left' : 'right') + ' main gear', praId: 'PRA-004', shape: ball([6.2, s * 2.65, 0.38], 1.3) }))) },
  halcyon: { glob: 'SL_HALCYON_CAD', file: 'halcyon_ha10.step', at: '2026-12-15T09:00:00.000Z', by: 'HA-10 demo', project: show(['demo_showcase_halcyon.js'], 'SL_SHOWCASE_HALCYON'),
    system: first([[/^(FCC|CTL)-A$/, 'fcs-a'], [/^(FCC|CTL)-B$/, 'fcs-b'], [/^PFD-1$/, 'disp-p'], [/^SBY-1$/, 'disp-s'], [/^GCU-1$/, 'elec-1'], [/^GCU-2$/, 'elec-2'], [/^(ESS|BMU|VENT)/, 'estore'], [/^TG-/, 'egen'],
      [/^(MOT|INV|PCU)-L$/, 'prop-l'], [/^(MOT|INV|PCU)-R$/, 'prop-r'], [/^(BILGE-1|SEN-W1)$/, 'hull-f'], [/^(BILGE-2|WR-ACT)$/, 'hull-a'], [/^(NLG-ACT|MLG-HPU)$/, 'gear']]),
    risks: (U) => [{ kind: 'rotorBurst', label: 'Turbogenerator rotor burst', praId: 'PRA-02', shape: disk(U('TG-1'), [1, 0, 0], 6, 15) },
      { kind: 'fire', label: 'Energy store thermal runaway', praId: 'PRA-03', shape: boxOf('halcyon', 'Z-30') }]
      .concat(['L', 'R'].map((s) => ({ kind: 'generic', label: 'Wheel fragment, ' + (s === 'L' ? 'left' : 'right') + ' main wheel', praId: 'PRA-10', wheel: s }))) },
  vayu: { glob: 'SL_VAYU_CAD', file: 'vayu_v1.step', at: '2026-12-15T09:00:00.000Z', by: 'V-1 demo', project: show(['demo_showcase_vayu.js'], 'SL_SHOWCASE_VAYU'),
    system: first([[/^(FCC|MON)/, 'sys-fcc'], [/^(ADP|DSP|IRS|OBS|GWY)/, 'sys-avi'], [/^(INC|ELV|RUD)/, 'sys-fcs'], [/^PACK-1$/, 'sys-pk1'], [/^PACK-2$/, 'sys-pk2'], [/^PACK-3$/, 'sys-pk3'], [/^(PACK|CNT|CAB-PDU)/, 'sys-eps'], [/^(BMS|VNT)/, 'sys-bms'],
      [/^LM-1$/, 'sys-rot1'], [/^LM-2$/, 'sys-rot2'], [/^LM-3$/, 'sys-rot3'], [/^LM-4$/, 'sys-rot4'], [/^(LM|CM)-/, 'sys-dep'], [/^(LC|CC)-/, 'sys-mca'], [/^(PMP|RAD|RES)/, 'sys-thm'], [/^(BRK|PRK|STR)/, 'sys-ldg'], [/^SEAT/, 'sys-occ']]),
    risks: (U) => [['Z-PACK-F', 'forward packs'], ['Z-PACK-A', 'aft packs']].map(([z, n]) => ({ kind: 'fire', label: 'Battery thermal runaway, ' + n, praId: 'PRA-001', shape: boxOf('vayu', z) }))
      .concat([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ kind: 'rotorBurst', label: 'Lift rotor ' + n + ' blade or hub release', praId: 'PRA-002', rotor: n }))) },
  barracuda: { glob: 'SL_BARRACUDA_CAD', file: 'barracuda.step', at: '2026-12-15T09:00:00.000Z', by: 'Barracuda demo', project: show(['demo_showcase_sora.js'], 'SL_SHOWCASE_SORA'),
    system: first([[/^AUT/, 'sys-auto'], [/^(GNSS|ANT-G|ADU)/, 'sys-nav'], [/^(C2|ANT-C2)/, 'sys-c2'], [/^DAA/, 'sys-daa'], [/^(FTU|PAR)/, 'sys-fts'], [/^(MOT|INV|PCU|BAT-T|BMS|CNT|VNT|TCP)/, 'sys-prop']]),
    risks: () => [{ kind: 'fire', label: 'Traction battery thermal runaway', praId: 'PRA-U3', shape: boxOf('barracuda', 'Z-U-BATT') }] }
};
for (const k of Object.keys(module.exports)) if (!module.exports[k].zones) module.exports[k].zones = () => LAY[k].map((z) => [z[0], z[1], z[2], '']);
