/* Petrel BW-250 geometry, in meters: x aft from the nose tip, y to the right, z up from the ground with the aircraft on
   its wheels. An invented blended wing body airliner for the Safety Lab demo: 36 m long, 58 m span, two engines above
   the aft centerbody, five cabin bays side by side with a cargo hold outboard on each side. A plausible layout, not a
   design. The 64 zones are the zones of the demo's zonal analysis (same codes), each as a box [x0, x1, y0, y1, z0, z1]. */
const LENGTH = 36, SPAN = 58, HALF = 29, CB = 12.5;          // CB: half width of the centerbody
const FLOOR = 3.0, CEIL = 5.3, CROWN = 6.2;                  // cabin floor, ceiling and the top of the crown
const ENG = [{ n: 1, y: -3.6, pos: 'left' }, { n: 2, y: 3.6, pos: 'right' }];
const ENG_X = [24.5, 32], ENG_Z = 8.0, ENG_D = 3.0, FAN_X = 26.6, HPT_X = 29.4;
// the planform: leading and trailing edge x at span station y
const xLE = y => { const a = Math.abs(y); return a <= CB ? 10 * Math.pow(a / CB, 2.6) : 10 + 7 * (a - CB) / (HALF - CB); };
const xTE = y => { const a = Math.abs(y); return a <= 5 ? 32 : a <= CB ? 32 - 3.5 * (a - 5) / (CB - 5) : 28.5 - 7.5 * (a - CB) / (HALF - CB); };
// section thickness and mid height at span station y, and the section outline (side view) as [x, z] points, counterclockwise
const thick = y => { const a = Math.abs(y); return a <= CB ? 5.4 - 1.6 * (a / CB) : a <= 15 ? 3.8 - 2.2 * (a - CB) / (15 - CB) : 1.6 - 1.1 * (a - 15) / (HALF - 15); };
const zMid = y => (Math.abs(y) <= CB ? 4.0 : 4.1);
const surf = (y, s, upper) => { const k = Math.sqrt(Math.max(0, s)) * (1 - s) / 0.385; return zMid(y) + (upper ? 0.52 : -0.48) * thick(y) * Math.min(1, k); };
const section = (y, n) => { n = n || 18; const a = xLE(y), b = xTE(y), out = []; for (let i = 0; i <= n; i++) { const s = i / n; out.push([a + (b - a) * s, surf(y, s, false)]); } for (let i = n - 1; i >= 1; i--) { const s = i / n; out.push([a + (b - a) * s, surf(y, s, true)]); } return out; };
const BAY = [-9, -5.4, -1.8, 1.8, 5.4, 9];                   // the walls between the five cabin bays
const Z = [];
const zone = (code, b) => Z.push([code, b]);
zone('Z-RAD', [0.4, 2, -1.5, 1.5, 3.0, 5.0]);
zone('Z-FD', [2, 5.5, -2.2, 2.2, FLOOR, 5.4]);
zone('Z-FEB', [2, 5.5, -2.2, 2.2, 2.0, FLOOR]);
zone('Z-NLG', [5.5, 8.5, -1.0, 1.0, 0.2, FLOOR]);
zone('Z-LEC', [5.5, 8.5, -9, 9, FLOOR, CEIL]);
zone('Z-COM', [5.5, 8.5, -2, 2, CEIL, CROWN]);
zone('Z-CAB-FWD', [8.5, 10, -9, 9, FLOOR, CEIL]);
for (let k = 0; k < 5; k++) zone('Z-CAB-' + (k + 1), [10, 22, BAY[k], BAY[k + 1], FLOOR, CEIL]);
zone('Z-CAB-AFT', [22, 24, -9, 9, FLOOR, CEIL]);
zone('Z-CRN', [8.5, 24, -9, 9, CEIL, CROWN]);
zone('Z-UPS', [10, 24.5, -9, 9, CROWN, 6.7]);
zone('Z-UFL', [8.5, 24, -1.2, 1.2, 1.6, FLOOR]);
zone('Z-MEB', [8.5, 12, -6, -1.2, 1.6, FLOOR]);
zone('Z-BAT', [8.5, 12, 1.2, 3.5, 1.6, FLOOR]);
zone('Z-ECS-L', [12, 16, -6, -1.2, 1.6, FLOOR]);
zone('Z-ECS-R', [12, 16, 1.2, 6, 1.6, FLOOR]);
zone('Z-HYB', [16, 19, 1.2, 6, 1.6, FLOOR]);
zone('Z-RAT', [19, 21.5, 1.2, 3.5, 1.6, FLOOR]);
zone('Z-AEB', [19, 24, -6, -1.2, 1.6, FLOOR]);
zone('Z-MLG-L', [16, 21, -9, -6, 0.2, FLOOR]);
zone('Z-MLG-R', [16, 21, 6, 9, 0.2, FLOOR]);
zone('Z-BLY', [8.5, 24, -5, 5, 0.9, 1.6]);
zone('Z-CDR-L', [10, 13, -12.5, -9, FLOOR, CEIL]);
zone('Z-CDR-R', [10, 13, 9, 12.5, FLOOR, CEIL]);
zone('Z-HLD-L', [13, 22, -12.5, -9, FLOOR, CEIL]);
zone('Z-HLD-R', [13, 22, 9, 12.5, FLOOR, CEIL]);
zone('Z-APW', [24, 24.6, -9, 9, 1.6, CROWN]);
zone('Z-ACB', [24.6, 30, -9, 9, 3.4, 6.0]);
zone('Z-TKT', [24.6, 30, -4, 4, 2.0, 3.4]);
zone('Z-TEC', [30, 32, -1.5, 1.5, 3.0, 5.0]);
zone('Z-TE-IL', [30, 32, -5, -1.5, 3.0, 5.0]);
zone('Z-TE-IR', [30, 32, 1.5, 5, 3.0, 5.0]);
zone('Z-APU', [32, 34.5, -1.2, 1.2, 3.2, 5.2]);
zone('Z-TLC', [34.5, 36, -0.8, 0.8, 3.6, 5.0]);
for (const e of ENG) {
  const a = e.y - 1.6, b = e.y + 1.6, n = e.n;
  zone('Z-INL-' + n, [24.5, 26, a, b, 6.5, 9.6]);
  zone('Z-NAC-' + n, [26, 28, a, b, 6.5, 9.6]);
  zone('Z-CORE-' + n, [28, 30.5, a, b, 6.5, 9.6]);
  zone('Z-TRV-' + n, [30.5, 32, a, b, 6.5, 9.6]);
  zone('Z-PYL-' + n, [26, 31, e.y - 0.5, e.y + 0.5, 6.0, 6.5]);
}
for (const s of [-1, 1]) {
  const L = s < 0 ? 'L' : 'R', y = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
  zone('Z-WR-' + L, [13, 25, ...y(12.5, 15), 3.2, 5.0]);
  zone('Z-TK-' + L, [14.5, 22, ...y(15, 20), 3.4, 4.8]);
  zone('Z-DRY-' + L, [14.5, 22, ...y(20, 21), 3.5, 4.7]);
  zone('Z-TKO-' + L, [16.5, 21.5, ...y(21, 26), 3.6, 4.6]);
  zone('Z-SRG-' + L, [17.2, 21, ...y(26, 28), 3.7, 4.5]);
  zone('Z-LE-' + L, [11, 14.5, ...y(15, 28), 3.6, 4.6]);
  zone('Z-TE-O' + L, [22, 28, ...y(15, 28), 3.6, 4.6]);
  zone('Z-WT-' + L, [17, 25, ...y(28, 29.5), 3.6, 8.6]);
}
const ZONE = {}; for (const [c, b] of Z) ZONE[c] = b;
module.exports = { LENGTH, SPAN, HALF, CB, FLOOR, CEIL, CROWN, ENG, ENG_X, ENG_Z, ENG_D, FAN_X, HPT_X, xLE, xTE, thick, zMid, surf, section, BAY, ZONES: Z, ZONE };
if (require.main === module) {
  // no two zones overlap, and all 64 are here
  let bad = 0; for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) { const a = Z[i][1], b = Z[j][1]; if (a[0] < b[1] - 1e-9 && b[0] < a[1] - 1e-9 && a[2] < b[3] - 1e-9 && b[2] < a[3] - 1e-9 && a[4] < b[5] - 1e-9 && b[4] < a[5] - 1e-9) { bad++; console.log('overlap', Z[i][0], Z[j][0]); } }
  console.log(Z.length + ' zones, ' + bad + ' overlaps');
}
