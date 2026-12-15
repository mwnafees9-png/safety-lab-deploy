/* Every installed unit of the Petrel BW-250 CAD model: the parts of the demo project (site/demo_showcase_petrel.js, same
   ident, LRU-<system>-<number>), each placed in one of the 64 zones by the rules below. A part the project counts once but
   the aircraft carries several times ("each", "set", "per bay") is installed once per place; the first copy keeps the
   project's ident and the others add a suffix. Parts that are software or events, not hardware, are not in the CAD model.
   Positions are in meters in the geometry.js frame. Deterministic. */
'use strict';
const path = require('path');
const GEO = require('./geometry'), ATA = require('./systems');
const g = {}; g.window = g; const saved = global.window; global.window = g;
require(path.join(__dirname, '..', '..', '..', 'site', 'demo_showcase_petrel.js'));
const TABLES = g.SL_SHOWCASE_PETREL.tables; global.window = saved;
const NOT_HARDWARE = /software|function\b|contamination|initiating event|Common probe icing|database|control logic|Loading computer check|Lines and fittings|Engine feed line/i;
const C5 = ['Z-CAB-1', 'Z-CAB-2', 'Z-CAB-3', 'Z-CAB-4', 'Z-CAB-5'], G3 = ['Z-MLG-L', 'Z-MLG-R', 'Z-NLG'], LR = c => [c + '-L', c + '-R'];
// per system: [pattern on the part name, zone or zones]; the first match wins; the last entry is the default
const RULES = {
  fcs: [[/computer 1/, 'Z-FEB'], [/computer 2/, 'Z-AEB'], [/computer 3/, 'Z-UFL'], [/Backup/, 'Z-CRN'], [/Inboard.*left/, 'Z-TE-IL'], [/Inboard.*right/, 'Z-TE-IR'], [/Outboard.*left/, ['Z-TE-OL', 'Z-TE-OL']], [/Outboard.*right/, ['Z-TE-OR', 'Z-TE-OR']],
    [/Winglet.*left/, 'Z-WT-L'], [/Winglet.*right/, 'Z-WT-R'], [/drag rudder/, LR('Z-WT')], [/Spoiler/, ['Z-TE-OL', 'Z-TE-OR']], [/Side stick|pedal/, 'Z-FD'], [/channel A/, 'Z-ACB'], [/channel B/, 'Z-AEB'], [/./, 'Z-AEB']],
  hlf: [[/power drive/, 'Z-UFL'], [/computer 1/, 'Z-FEB'], [/computer 2/, 'Z-AEB'], [/left/, 'Z-LE-L'], [/right/, 'Z-LE-R'], [/./, 'Z-MEB']],
  prp: [[/Thrust lever/, 'Z-FD'], [/./, 'Z-AEB']],
  prp1: [[/electronic control/, 'Z-NAC-1'], [/./, 'Z-CORE-1']], prp2: [[/electronic control/, 'Z-NAC-2'], [/./, 'Z-CORE-2']],
  trv: [[/engine 1/, 'Z-TRV-1'], [/engine 2/, 'Z-TRV-2'], [/lock/, ['Z-TRV-1', 'Z-TRV-2']], [/./, 'Z-ACB']],
  fue: [[/left tank/, 'Z-TK-L'], [/right tank/, 'Z-TK-R'], [/Crossfeed/, 'Z-UFL'], [/channel 1/, 'Z-FEB'], [/channel 2/, 'Z-AEB'], [/probe set, left/, ['Z-TK-L', 'Z-TKO-L']], [/probe set, right/, ['Z-TK-R', 'Z-TKO-R']], [/Trim transfer pump/, ['Z-TKT', 'Z-TKT']], [/Low level/, ['Z-TK-L', 'Z-TK-R', 'Z-TKT']], [/./, 'Z-UFL']],
  ing: [[/Air separation/, 'Z-DRY-L'], [/Oxygen sensor/, ['Z-TK-L', 'Z-TK-R', 'Z-TKT']], [/energy limiter/, LR('Z-DRY')], [/thermal cut out/, ['Z-TK-L', 'Z-TK-R']], [/./, LR('Z-SRG')]],
  eps: [[/generator [12],/, 'Z-CORE-1'], [/generator [34],/, 'Z-CORE-2'], [/APU generator/, 'Z-APU'], [/control unit 2/, 'Z-AEB'], [/rectifier unit, left/, 'Z-TE-IL'], [/rectifier unit, right/, 'Z-TE-IR'], [/./, 'Z-MEB']],
  emp: [[/Ram air turbine/, 'Z-RAT'], [/Emergency bus/, 'Z-MEB'], [/./, 'Z-BAT']],
  hyd: [[/Priority/, ['Z-HYB', 'Z-TEC']], [/./, 'Z-HYB']], hyda: [[/Engine driven/, 'Z-CORE-1'], [/./, 'Z-HYB']], hydb: [[/Engine driven/, 'Z-CORE-2'], [/./, 'Z-HYB']], hydc: [[/./, 'Z-AEB']],
  ldg: [[/unit 1/, 'Z-FEB'], [/unit 2/, 'Z-AEB'], [/selector valve/, 'Z-HYB'], [/Main gear/, ['Z-MLG-L', 'Z-MLG-R']], [/Nose gear/, 'Z-NLG'], [/Ground lock/, 'Z-FD'], [/./, G3]],
  brk: [[/channel 1/, 'Z-FEB'], [/channel 2/, 'Z-AEB'], [/accumulator/, 'Z-HYB'], [/pedal/, 'Z-FD'], [/Carbon brake|tire/, ['Z-MLG-L', 'Z-MLG-L', 'Z-MLG-R', 'Z-MLG-R']], [/./, ['Z-MLG-L', 'Z-MLG-R']]],
  str: [[/control unit/, 'Z-FEB'], [/./, 'Z-NLG']],
  avi: [[/Display unit|standby/, 'Z-FD'], [/cabinet 2|pair B/, 'Z-MEB'], [/./, 'Z-FEB']],
  adr: [[/module 3|vane 3/, 'Z-RAD'], [/module|vane/, 'Z-LEC'], [/unit 1/, 'Z-FEB'], [/unit 2/, 'Z-AEB'], [/./, 'Z-MEB']],
  nav: [[/receiver 1/, 'Z-FEB'], [/receiver 2/, 'Z-COM'], [/altimeter/, 'Z-BLY'], [/./, 'Z-FEB']],
  cas: [[/./, 'Z-FD']], sur: [[/radar/, 'Z-RAD'], [/Transponder 2/, 'Z-COM'], [/./, 'Z-FEB']], afs: [[/panel/, 'Z-FD'], [/./, 'Z-AEB']],
  ecs: [[/pack 1/, 'Z-ECS-L'], [/pack 2/, 'Z-ECS-R'], [/compressor|controller/, LR('Z-ECS')], [/Recirculation/, 'Z-CAB-3'], [/cooling fan/, ['Z-FEB', 'Z-MEB']], [/./, 'Z-CRN']],
  prs: [[/controller 1/, 'Z-ECS-L'], [/controller 2/, 'Z-ECS-R'], [/Outflow valve, forward/, 'Z-BLY'], [/warning sensor|Manual/, 'Z-FD'], [/./, 'Z-APW']],
  oxy: [[/cylinder/, 'Z-FEB'], [/mask|Manual/, 'Z-FD'], [/per bay/, C5], [/controller/, 'Z-MEB'], [/./, 'Z-CRN']],
  pvs: [[/Blow out/, C5], [/window/, ['Z-CAB-1', 'Z-CAB-5']], [/sensor/, ['Z-CAB-1', 'Z-CAB-3', 'Z-CAB-5']], [/skin joint/, 'Z-UPS'], [/./, 'Z-APW']],
  fpr: [[/loop A/, ['Z-NAC-1', 'Z-NAC-2']], [/loop B/, ['Z-CORE-1', 'Z-CORE-2']], [/bottle 1/, 'Z-PYL-1'], [/bottle 2/, 'Z-PYL-2'], [/left hold/, 'Z-HLD-L'], [/right hold/, 'Z-HLD-R'], [/Cargo suppression|Lavatory/, 'Z-CAB-AFT'], [/Equipment bay/, ['Z-FEB', 'Z-MEB', 'Z-AEB']],
    [/fire wall/, ['Z-PYL-1', 'Z-PYL-2']], [/liner/, LR('Z-HLD')], [/smoke removal/, 'Z-FD'], [/./, 'Z-MEB']],
  ips: [[/mat set, left/, 'Z-LE-L'], [/mat set, right/, 'Z-LE-R'], [/controller 2|controller 3/, 'Z-AEB'], [/Ice detector/, 'Z-LEC'], [/inlet/, ['Z-INL-1', 'Z-INL-2']], [/upper surface|Upper surface/, 'Z-UPS'], [/Windshield/, 'Z-FD'], [/./, 'Z-FEB']],
  lhp: [[/foil/, 'Z-UPS'], [/return network/, 'Z-BLY'], [/flight controls/, 'Z-CRN'], [/suppressor/, 'Z-FEB'], [/./, 'Z-ACB']],
  apu: [[/./, 'Z-APU']], com: [[/radio 1/, 'Z-FEB'], [/Audio/, 'Z-FD'], [/./, 'Z-COM']],
  cab: [[/per bay/, C5], [/interphone/, ['Z-CAB-FWD', 'Z-CAB-AFT']], [/./, 'Z-CAB-FWD']],
  drs: [[/Passenger door/, ['Z-CAB-FWD', 'Z-CAB-FWD', 'Z-CAB-AFT', 'Z-CAB-AFT']], [/control and indication/, 'Z-MEB'], [/Flight lock/, ['Z-CAB-FWD', 'Z-CAB-AFT']], [/./, LR('Z-CDR')]],
  evc: [[/forward door/, 'Z-CAB-FWD'], [/aft door/, 'Z-CAB-AFT'], [/arming/, ['Z-CAB-FWD', 'Z-CAB-AFT']], [/per bay/, C5], [/marking/, 'Z-CAB-3'], [/./, 'Z-CAB-FWD']],
  crg: [[/./, LR('Z-HLD')]], lgt: [[/Anti collision/, ['Z-UPS', 'Z-BLY']], [/Navigation/, ['Z-WT-L', 'Z-WT-R', 'Z-TLC']], [/left/, 'Z-WR-L'], [/right/, 'Z-WR-R'], [/./, 'Z-TLC']],
  rec: [[/./, 'Z-TLC']]
};
const SIZES = [[/core and fan/, [5.0, 1.9, 1.9]], [/APU gas generator/, [1.5, 0.8, 0.8]], [/Air conditioning pack/, [1.4, 0.9, 0.7]], [/Ram air turbine and/, [0.9, 0.5, 0.5]], [/Escape slide/, [0.9, 0.5, 0.3]], [/radar/i, [0.3, 0.7, 0.7]],
  [/tire/, [1.1, 0.4, 1.1]], [/Carbon brake/, [0.45, 0.3, 0.45]], [/generator|compressor/i, [0.6, 0.35, 0.35]], [/actuat/i, [0.8, 0.22, 0.22]], [/pump/i, [0.45, 0.25, 0.25]], [/valve/i, [0.25, 0.2, 0.2]], [/bottle|cylinder/i, [0.5, 0.25, 0.25]],
  [/accumulator|Reservoir|Air separation/i, [0.7, 0.35, 0.35]], [/battery/i, [0.5, 0.4, 0.3]], [/cabinet/i, [0.6, 0.5, 0.8]], [/Display unit/, [0.06, 0.35, 0.28]], [/bus|rectifier|contactor/i, [0.5, 0.3, 0.4]],
  [/computer|control unit|controller|electronic|unit\b|processor|amplifier|recorder|radio|receiver|Transponder|charger/i, [0.4, 0.2, 0.3]], [/sensor|probe|detector|transducer|vane|module|switch|loop|light/i, [0.14, 0.14, 0.14]],
  [/torque shaft/, [2.4, 0.12, 0.12]], [/heater mat|liner|foil|network|panel|window|wall|joint|marking|lock set|latch|net\b/i, [0.8, 0.5, 0.06]]];
const sizeOf = n => { for (const [re, s] of SIZES) if (re.test(n)) return s.slice(); return [0.3, 0.25, 0.2]; };
const slots = {};
// the next free place in a zone: a grid across the zone floor, then up
function place(zone, size) {
  // the leading and trailing edge zones are boxes around a swept edge: their units sit along the edge itself, inside the wing
  const edge = /^Z-(LE|TE-O)-?([LR])$/.exec(zone);
  if (edge) { const k = slots[zone] = (slots[zone] || 0) + 1, s = edge[2] === 'L' ? -1 : 1, y = s * (15.6 + (k - 1) * 1.1), te = edge[1] !== 'LE';
    return { pos: [Math.round((te ? Math.max(22.3, GEO.xTE(y) - 1.3) : Math.min(14.2, GEO.xLE(y) + 0.6)) * 1000) / 1000, y, 4.1], size: size.map((v, a) => Math.min(v, [2.4, 0.8, 0.35][a])) }; }
  const b = GEO.ZONE[zone], X = b[1] - b[0], Y = b[3] - b[2], H = b[5] - b[4], k = slots[zone] = (slots[zone] || 0) + 1, i = k - 1;
  const s = size.map((v, a) => Math.min(v, [X, Y, H][a] * 0.8));
  const nx = Math.max(1, Math.floor((X - 0.3) / 1.0)), ny = Math.max(1, Math.floor((Y - 0.3) / 0.8)), nz = Math.max(1, Math.floor((H - 0.2) / 0.7));
  const ix = i % nx, iy = Math.floor(i / nx) % ny, iz = Math.floor(i / (nx * ny)) % nz;
  const c = (lo, len, n, j, half) => Math.min(lo + len - half - 0.05, Math.max(lo + half + 0.05, lo + (j + 0.5) * len / n));
  return { pos: [c(b[0], X, nx, ix, s[0] / 2), c(b[2], Y, ny, iy, s[1] / 2), c(b[4], H, nz, iz, s[2] / 2)].map(v => Math.round(v * 1000) / 1000), size: s };
}
const L = [];
for (const s of TABLES.SYS) {
  const code = s[0], rules = RULES[code]; if (!rules) throw new Error('petrel_cad items: no placement rule for system ' + code);
  s[4].forEach((it, q) => {
    const name = it[0]; if (NOT_HARDWARE.test(name)) return;
    const rule = rules.find(r => r[0].test(name)), zones = Array.isArray(rule[1]) ? rule[1] : [rule[1]];
    const ident = 'LRU-' + code.toUpperCase() + '-' + String(q + 1).padStart(2, '0');
    zones.forEach((zone, k) => {
      if (!GEO.ZONE[zone]) throw new Error('petrel_cad items: ' + ident + ' goes to unknown zone ' + zone);
      let p;
      if (/core and fan/.test(name)) { const e = GEO.ENG[code === 'prp1' ? 0 : 1]; p = { pos: [28.6, e.y, GEO.ENG_Z], size: [5.0, 1.9, 1.9] }; }
      else if (/Pressure wall, cabin to left/.test(name)) p = { pos: [16, -9.04, 4.15], size: [12, 0.06, 2.3] }, zone = 'Z-HLD-L';
      else if (/Pressure wall, cabin to right/.test(name)) p = { pos: [16, 9.04, 4.15], size: [12, 0.06, 2.3] }, zone = 'Z-HLD-R';
      else if (/^Aft pressure wall/.test(name)) p = { pos: [24.3, 0, 4.15], size: [0.08, 17.6, 2.3] };
      else p = place(zone, sizeOf(name));
      L.push({ id: ident + (k ? '-' + (k + 1) : ''), ident: ident, name: name + (zones.length > 1 ? ', ' + (k + 1) + ' of ' + zones.length : ''), sys: code, ata: ATA[code], sysName: s[1], zone: zone, pos: p.pos, size: p.size, type: it[1], dal: it[2], pn: 'BW250-' + ATA[code] + String(q + 1).padStart(2, '0') + '-' + String(100 + TABLES.SYS.indexOf(s)) });
    });
  });
}
module.exports = L;
module.exports.TABLES = TABLES;
if (require.main === module) {
  const by = {}; L.forEach(i => { by[i.zone] = (by[i.zone] || 0) + 1; });
  // every unit sits inside its zone box
  let out = 0; L.forEach(i => { const b = GEO.ZONE[i.zone]; if (i.pos[0] < b[0] || i.pos[0] > b[1] || i.pos[1] < b[2] || i.pos[1] > b[3] || i.pos[2] < b[4] || i.pos[2] > b[5]) { out++; console.log('outside', i.id, i.zone); } });
  console.log(L.length + ' units, ' + new Set(L.map(i => i.ident)).size + ' project parts, ' + Object.keys(by).length + ' zones used, ' + out + ' outside their zone');
  console.log('empty zones: ' + GEO.ZONES.map(z => z[0]).filter(z => !by[z]).join(', '));
}
