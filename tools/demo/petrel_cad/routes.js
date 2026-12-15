/* The harness, pipe and duct runs of the Petrel BW-250, as a CAD tool would hold them: one assembly per run, named by its
   line number, one tube per stretch between the waypoints (meters, geometry.js frame). [id, kind, name, diameter m, points]
   Channel A and the left services keep to the crown and the left side; channel B and the right services keep under the
   floor and to the right. The runs that the demo's routing table lists (RT-001 to RT-010) are marked with rt. */
'use strict';
const R = [];
const W = (id, kind, name, d, pts, rt) => R.push({ id, kind, name, d, pts, rt: rt || '' });
const mirror = pts => pts.map(p => [p[0], -p[1], p[2]]);
// ---- flight controls ----
W('W-FCS-A', 'wire', 'Flight control channel A: flight deck, crown, aft pressure wall, left inboard elevons', 0.04, [[3.2, -1.0, 5.0], [5.4, -1.6, 5.1], [8.4, -3.0, 5.2], [8.7, -3.0, 5.75], [23.8, -3.0, 5.75], [24.3, -3.0, 5.6], [25.0, -3.0, 5.4], [29.6, -3.0, 4.6], [30.8, -3.0, 4.4]], 'RT-001');
W('W-FCS-A-OL', 'wire', 'Flight control channel A: branch to the left outboard elevons and winglet', 0.03, [[26.0, -3.0, 5.2], [26.0, -8.8, 4.4], [25.0, -12.6, 4.2], [23.4, -20, 4.2], [20.6, -27, 4.2], [20.2, -28.6, 4.4]], 'RT-001');
W('W-FCS-B', 'wire', 'Flight control channel B: forward equipment bay, underfloor tunnel, aft pressure wall, right inboard elevons', 0.04, [[3.2, 1.0, 2.4], [5.4, 1.6, 2.2], [8.4, 1.6, 2.2], [8.8, 0.9, 2.2], [23.8, 0.9, 2.2], [24.3, 0.9, 2.4], [25.0, 3.0, 3.8], [29.6, 3.0, 4.4], [30.8, 3.0, 4.4]], 'RT-002');
W('W-FCS-B-OR', 'wire', 'Flight control channel B: branch to the right outboard elevons and winglet', 0.03, [[26.0, 3.0, 4.0], [26.0, 8.8, 4.2], [25.0, 12.6, 4.2], [23.4, 20, 4.2], [20.6, 27, 4.2], [20.2, 28.6, 4.4]], 'RT-002');
W('W-FCS-BKP', 'wire', 'Backup flight control computer to the electro hydrostatic actuators', 0.025, [[12.0, 0.4, 5.8], [23.8, 0.4, 5.8], [24.3, 0.4, 5.6], [25.0, 0.4, 5.2], [29.6, 0, 4.6], [30.4, -2.4, 4.5]]);
// ---- hydraulics ----
W('H-A', 'hydraulic', 'Hydraulic system A: engine 1 pump to the hydraulic bay', 0.03, [[29.0, -3.6, 6.7], [28.5, -3.6, 6.25], [28.5, -4.6, 5.6], [25.0, -4.6, 3.8], [24.3, -4.6, 2.0], [23.8, -4.6, 1.3], [18.0, -4.6, 1.3], [17.5, -2.0, 1.3], [17.5, 1.4, 1.3], [17.5, 2.0, 2.0]], 'RT-003');
W('H-A-MLG', 'hydraulic', 'Hydraulic system A: hydraulic bay to the left main gear bay', 0.025, [[17.5, 2.0, 2.0], [17.0, 1.4, 1.3], [17.0, -4.8, 1.3], [17.0, -6.5, 1.8], [18.0, -7.5, 2.2]], 'RT-003');
W('H-A-TE', 'hydraulic', 'Hydraulic system A: left inboard elevon actuator', 0.02, [[25.0, -4.6, 3.8], [29.6, -4.4, 4.0], [30.8, -4.2, 4.0]], 'RT-003');
W('H-A-OL', 'hydraulic', 'Hydraulic system A: left outboard elevons', 0.02, [[26.5, -4.6, 4.2], [26.5, -8.8, 4.0], [25.2, -12.6, 4.0], [23.2, -20, 4.0]], 'RT-003');
W('H-B', 'hydraulic', 'Hydraulic system B: engine 2 pump to the hydraulic bay', 0.03, [[29.0, 3.6, 6.7], [28.5, 3.6, 6.25], [28.5, 4.6, 5.6], [25.0, 4.6, 3.8], [24.3, 4.6, 2.0], [23.8, 4.6, 1.3], [18.6, 4.6, 1.3], [18.6, 4.6, 2.0]], 'RT-004');
W('H-B-MLG', 'hydraulic', 'Hydraulic system B: hydraulic bay to the right main gear bay', 0.025, [[18.6, 4.6, 2.0], [18.2, 4.8, 1.3], [18.2, 5.2, 1.3], [18.2, 6.5, 1.8], [18.5, 7.5, 2.2]], 'RT-004');
W('H-B-TE', 'hydraulic', 'Hydraulic system B: right inboard elevon actuator', 0.02, [[25.0, 4.6, 3.8], [29.6, 4.4, 4.0], [30.8, 4.2, 4.0]], 'RT-004');
W('H-B-OR', 'hydraulic', 'Hydraulic system B: right outboard elevons', 0.02, [[26.5, 4.6, 4.2], [26.5, 8.8, 4.0], [25.2, 12.6, 4.0], [23.2, 20, 4.0]], 'RT-004');
W('H-C', 'hydraulic', 'Hydraulic system C: aft equipment bay to the left inboard elevon', 0.025, [[21.5, -3.0, 2.3], [21.5, -1.0, 2.0], [23.8, -0.6, 2.0], [24.3, -0.6, 2.2], [25.0, -0.6, 3.8], [29.6, -2.0, 3.8], [30.8, -2.2, 3.8]], 'RT-005');
W('H-C-R', 'hydraulic', 'Hydraulic system C: branch to the right inboard elevon', 0.02, [[25.0, -0.6, 3.8], [25.4, 2.0, 3.8], [29.6, 2.0, 3.8], [30.8, 2.2, 3.8]], 'RT-005');
// ---- fuel ----
const FEED = [[18.5, -17, 3.5], [20.5, -14, 3.8], [24.0, -12.6, 4.0], [25.5, -9.2, 4.4], [26.5, -4.2, 5.6], [27.5, -3.8, 6.25], [28.6, -3.6, 6.9]];
W('F-FEED-L', 'fuel', 'Left engine fuel feed, shrouded', 0.05, FEED, 'RT-006');
W('F-FEED-R', 'fuel', 'Right engine fuel feed, shrouded', 0.05, mirror(FEED), 'RT-007');
const TRIM = [[27, -3.5, 3.0], [27, -6, 3.8], [25, -12.6, 4.0], [21.5, -13.5, 4.0]];
W('F-TRIM-L', 'fuel', 'Trim fuel transfer line, left', 0.04, TRIM, 'RT-010');
W('F-TRIM-R', 'fuel', 'Trim fuel transfer line, right', 0.04, mirror(TRIM), 'RT-010');
W('F-XFEED', 'fuel', 'Crossfeed line between the inner tanks', 0.04, [[21.0, -15.5, 3.4], [21.6, -12.6, 3.3], [21.8, -9.2, 2.8], [21.8, 9.2, 2.8], [21.6, 12.6, 3.3], [21.0, 15.5, 3.4]]);
// ---- electrical power ----
W('W-GEN-L', 'wire', 'Left generator feeders: engine 1, crown, main equipment bay', 0.06, [[29.4, -3.2, 6.9], [29.0, -3.2, 6.25], [28.0, -2.4, 5.6], [25.0, -2.2, 5.6], [24.3, -2.2, 5.7], [23.8, -2.2, 5.85], [10.0, -2.2, 5.85], [9.2, -2.2, 5.6], [9.2, -2.6, 3.2], [9.6, -3.0, 2.4]], 'RT-008');
W('W-GEN-R', 'wire', 'Right generator feeders: engine 2, underfloor tunnel, main equipment bay', 0.06, [[29.4, 3.2, 6.9], [29.0, 3.2, 6.25], [28.0, 2.4, 5.2], [25.0, 0.4, 3.8], [24.3, 0.4, 2.6], [23.8, -0.4, 2.6], [12.5, -0.4, 2.6], [11.5, -1.4, 2.5], [10.5, -2.4, 2.4]], 'RT-009');
W('W-APUGEN', 'wire', 'APU generator feeder', 0.05, [[33.0, 0.3, 3.6], [30.0, 0.6, 3.6], [25.0, 0.6, 3.6], [24.3, 0.6, 2.8], [23.8, 0.6, 2.8], [12.4, 0.6, 2.8], [10.5, -2.0, 2.6]]);
W('W-RAT', 'wire', 'Ram air turbine generator to the emergency bus', 0.04, [[20.0, 2.3, 2.3], [20.0, 0.4, 2.9], [11.0, -0.4, 2.9], [10.5, -2.0, 2.7]]);
W('W-BATT', 'wire', 'Battery bay to the emergency bus', 0.04, [[10.0, 2.3, 2.3], [10.0, 0, 1.9], [10.0, -2.0, 2.2]]);
W('W-270-L', 'wire', '270 V supply to the left actuators', 0.035, [[10.4, -3.4, 2.5], [12.2, -1.0, 1.9], [23.8, -1.0, 1.9], [24.3, -1.0, 2.2], [25.0, -1.6, 3.6], [29.6, -3.6, 4.2], [30.6, -3.8, 4.2]]);
W('W-270-R', 'wire', '270 V supply to the right actuators', 0.035, [[10.4, -2.0, 5.4], [10.4, 2.6, 5.9], [23.8, 2.6, 5.9], [24.3, 2.6, 5.6], [25.0, 2.6, 5.0], [29.6, 3.6, 4.2], [30.6, 3.8, 4.2]]);
// ---- engine control, avionics network, sensors ----
W('W-EEC-1', 'wire', 'Engine 1 control harness', 0.03, [[27.0, -3.6, 7.0], [27.0, -3.6, 6.25], [26.6, -3.4, 5.6], [25.0, -3.4, 5.5], [24.3, -3.4, 5.65], [23.8, -3.4, 5.8], [9.0, -3.4, 5.8], [8.6, -2.0, 5.2], [5.4, -1.2, 4.6], [4.0, -0.8, 3.6]]);
W('W-EEC-2', 'wire', 'Engine 2 control harness', 0.03, [[27.0, 3.6, 7.0], [27.0, 3.6, 6.25], [26.6, 3.4, 5.0], [25.0, 1.0, 3.8], [24.3, 1.0, 2.4], [23.8, 1.1, 2.4], [9.0, 1.1, 2.4], [8.4, 1.7, 2.4], [5.4, 1.7, 2.4], [4.0, 0.8, 2.4]]);
W('W-NET-A', 'wire', 'Avionics data network A', 0.02, [[4.0, -1.5, 2.6], [5.4, -1.8, 2.6], [8.4, -1.8, 2.6], [9.0, -2.5, 2.6], [11.8, -3.0, 2.6], [12.2, -0.9, 2.6], [18.8, -0.9, 2.6], [20.0, -2.5, 2.6]]);
W('W-NET-B', 'wire', 'Avionics data network B', 0.02, [[4.0, 1.5, 4.6], [5.4, 1.8, 5.0], [8.6, 2.4, 5.6], [23.0, 2.4, 5.6], [23.4, 2.4, 5.4], [23.4, -2.0, 5.4], [23.4, -3.0, 3.1], [22.5, -3.4, 2.6]]);
W('W-ADR-L', 'wire', 'Air data and angle of attack probes, left', 0.015, [[7.0, -5.0, 3.6], [6.0, -2.4, 3.3], [5.4, -1.9, 2.8], [4.2, -1.4, 2.5]]);
W('W-ADR-R', 'wire', 'Air data and angle of attack probes, right', 0.015, [[7.0, 5.0, 3.6], [6.0, 2.4, 3.3], [5.4, 1.9, 2.8], [4.2, 1.4, 2.5]]);
// ---- air, oxygen ----
const DUCT = [[14.0, -3.5, 2.5], [14.0, -6.6, 2.9], [14.0, -8.8, 3.4], [14.0, -8.8, 5.2], [14.0, -7.2, 5.6], [21.0, -7.2, 5.6]];
W('D-ECS-L', 'bleed', 'Cabin air supply duct, left pack', 0.18, DUCT);
W('D-ECS-R', 'bleed', 'Cabin air supply duct, right pack', 0.18, mirror(DUCT));
W('D-INERT', 'bleed', 'Nitrogen enriched air to the fuel tanks', 0.05, [[18.0, -20.5, 3.8], [18.6, -17.5, 4.6], [18.6, -15.5, 4.6], [22.6, -12.6, 4.4], [25.0, -8.0, 3.6], [26.0, -2.0, 3.2]]);
W('O-CREW-L', 'oxygen', 'Crew oxygen, captain', 0.012, [[3.0, -1.5, 2.0], [3.0, -1.9, 3.2], [2.8, -1.4, 4.4]]);
W('O-CREW-R', 'oxygen', 'Crew oxygen, first officer', 0.012, [[3.0, -1.5, 2.0], [3.4, 1.9, 2.4], [3.4, 1.9, 3.2], [2.8, 1.4, 4.4]]);
const POWER = /^W-(GEN|APUGEN|RAT|BATT|270)/, DATA = /^W-NET/;
R.lineType = r => r.kind === 'wire' ? (POWER.test(r.id) ? 'Power feeder' : DATA.test(r.id) ? 'Data bus' : 'Signal') : r.kind === 'hydraulic' ? 'Hydraulic, 5000 psi' : r.kind === 'fuel' ? 'Fuel' : r.kind === 'bleed' ? 'Conditioned air' : 'Oxygen';
module.exports = R;
