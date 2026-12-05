// 13 Oct 2026 (math fix 7): the AND gates carried the DAL option in the wrong field (dalIndependence: 'option-1' / 'option-2'), which the allocator silently read as a non-provisional reduction. The option now sits in dalOption and the independence is the default claim, so no DAL reduction is taken until CMA substantiates it (the badge shows the would-be DAL); see tests/regression_dal_row_20261013.test.js
// demo_showcase_halcyon.js — Halcyon HA-10 — hybrid-electric coastal amphibian.
//
// A Part 23 Class III amphibian threaded through the FULL ARP 4761A
// spine — AFHA → PASA → SFHA → PSSA → SSA → ASA — as a COMPLETE END-TO-END
// PROGRAMME: allocation trees AND their verification mirrors, a Markov model
// on the hybrid powertrain, an MBSA architecture model, FMEA feeding an FMES
// rollup, the full CCA set (ZSA / PRA / CMA), reliability and maintainability,
// human-factors assumptions, and requirements carried through to verification.
//
// ---------------------------------------------------------------------------
// WHAT THIS IS
// ---------------------------------------------------------------------------
// The Halcyon HA-10 is a FICTIONAL aircraft: a ten-seat hybrid-electric
// amphibian sized for 100–500 nm coastal routes, operating from water and from
// short paved strips. It is NOT any company's programme. The configuration is
// a plausible answer to that mission and nothing more, and no number in it is
// taken from, or intended to describe, any real aircraft.
//
// Like the HL-1, it is built the way a real early-programme assessment is
// built — on a thin specification and a thick stack of assumptions:
//
//   [SPEC]   — fixed by the aircraft specification handed to the safety team.
//              Seat count, design range, water-operating limits, energy source.
//   [PRELIM] — preliminary design data, not yet frozen. Cite it, but expect it
//              to move.
//   everything else — our engineering assumption, recorded with state
//              'Assumed' so the first thing a reader sees is what was given to
//              us and what we invented.
//
// WHY THIS AIRCRAFT. It exercises the parts of the method a conventional
// demo cannot: a hybrid powertrain with two dissimilar energy paths (a Markov
// repair/degradation model rather than a single λ), an amphibious hull whose
// integrity is a flight-critical function, water-phase operations that sit
// inside the flight-phase exposure model, and a high-voltage energy store
// whose thermal behaviour is a particular risk in its own zone.
//
// This demonstrates method, not a safety assessment of any real aircraft.
// ---------------------------------------------------------------------------

(function () {
    'use strict';

    // Every failure condition, every phase (4 Dec 2026). See evaluateEveryPhase below.
    const NOT_RUNNING = 'The propulsion units are started for the water taxi; moored or parked they are off.';
    const PHASE_EVAL = {
        ac: {
            'SF-01-TL': [['Standing', NOT_RUNNING],
                         { p: 'Water taxi', sev: 'Major', ac: 'Adrift on the water with no propulsion; drift toward moored craft or the shore.', crew: 'Anchor deployed, tow called.', pax: 'Delay; possible minor injuries if the hull strikes something.' },
                         ['Rejected Takeoff', 'In a rejected take-off the thrust is already brought to idle to stop; losing it does not change the stop.'],
                         { p: 'Go-around', sev: 'Catastrophic', ac: 'All thrust lost in the go-around at low height and low speed; forced alighting or landing straight ahead.', crew: 'No recovery to a climb.', pax: 'Fatalities possible.' }],
            'SF-01-TL2': [['Standing', NOT_RUNNING],
                          ['Water taxi', 'On the water the crew sees at once that the aircraft has stopped moving; the loss is the detected case, SF-01-TL.'],
                          ['Cruise, Descent', 'Away from the ground the loss shows within seconds on the power and speed indications and becomes the detected case, SF-01-TL.'],
                          ['Approach', 'Power is low on the approach; an undetected loss matters when power is next called for, in the go-around (Go-around row).'],
                          ['Landing', 'In the landing the power is at idle and the aircraft is committed to alight or land.'],
                          ['Rejected Takeoff', 'In a rejected take-off the thrust is already brought to idle to stop.'],
                          { p: 'Go-around', sev: 'Catastrophic', ac: 'The go-around is begun on thrust that is not there; the aircraft settles before the crew sees why.', crew: 'Late recognition at low height.', pax: 'Fatalities possible.' }],
            'SF-01-PL': [['Standing', NOT_RUNNING],
                         { p: 'Water taxi', sev: 'Minor', ac: 'Reduced thrust on the water; slow taxi with the aircraft yawing toward the weaker side.', crew: 'Water rudder and differential power.', pax: 'Delay.' },
                         { p: 'Cruise, Descent', sev: 'Major', ac: 'Continued flight on reduced power to the nearest suitable water or strip.', crew: 'Diversion; workload raised.', pax: 'Discomfort.' },
                         ['Rejected Takeoff', 'In a rejected take-off the thrust is already brought to idle to stop.'],
                         { p: 'Go-around', sev: 'Hazardous', ac: 'Go-around climb gradient not assured on reduced thrust at maximum weight.', crew: 'Workload very high.', pax: 'Serious injuries possible.' }],
            'SF-01-M': [['Standing', NOT_RUNNING],
                        { p: 'Water taxi', sev: 'Major', ac: 'Uncommanded thrust rise on the water, where there are no brakes; the aircraft surges toward moored craft or the shore.', crew: 'Power off on the affected unit; water rudder.', pax: 'Minor injuries possible.' },
                        { p: 'Rejected Takeoff', sev: 'Hazardous', ac: 'Thrust rises on one side while stopping; directional excursion and a longer stop.', crew: 'Power off on the affected unit.', pax: 'Serious injuries possible.' },
                        { p: 'Go-around', sev: 'Hazardous', ac: 'Thrust on one side does not follow the go-around command; asymmetry at low speed.', crew: 'Workload very high.', pax: 'Serious injuries possible.' }],
            'SF-02-TL': [['Standing', NOT_RUNNING],
                         { p: 'Water taxi', sev: 'Major', ac: 'No energy to the propulsion units; adrift on the water.', crew: 'Anchor deployed, tow called.', pax: 'Delay.' },
                         ['Rejected Takeoff', 'In a rejected take-off the thrust is already brought to idle to stop.'],
                         { p: 'Go-around', sev: 'Catastrophic', ac: 'No energy to the propulsion units in the go-around; forced alighting or landing straight ahead.', crew: 'No recovery to a climb.', pax: 'Fatalities possible.' }],
            'SF-02-PL': [['Standing', NOT_RUNNING],
                         { p: 'Water taxi', sev: 'Minor', ac: 'Reduced energy on the water; slow taxi back.', crew: 'Return to the mooring.', pax: 'Delay.' },
                         ['Rejected Takeoff', 'In a rejected take-off the thrust is already brought to idle to stop.'],
                         { p: 'Go-around', sev: 'Major', ac: 'Go-around on reduced power; the climb is shallower but the remaining source supports it.', crew: 'Workload raised.', pax: 'Discomfort.' }],
            'SF-02-M2': [{ p: 'Standing, Water taxi', sev: 'Major', ac: 'The energy store runs outside its limits with no warning on the ground or water; a thermal event is possible with the occupants able to leave.', crew: 'Late recognition.', pax: 'Minor injuries possible during an evacuation.' },
                         { p: 'Rejected Takeoff', sev: 'Major', ac: 'The store outside its limits during the stop; the aircraft is on the surface and the occupants can leave.', crew: 'Late recognition.', pax: 'Minor injuries possible during an evacuation.' },
                         { p: 'Go-around', sev: 'Hazardous', ac: 'The store outside its limits when the go-around calls for full power; power may be cut back.', crew: 'Workload very high.', pax: 'Serious injuries possible.' }],
            'SF-03-TL': [['Standing, Water taxi', 'On the surface the hull carries the aircraft; the flight-path controls have no part until lift-off, and directional control on the water is SF-07-TL.'],
                         ['Rejected Takeoff', 'In a rejected take-off the aircraft stays on the surface; the flight-path controls have no part.'],
                         { p: 'Go-around', sev: 'Catastrophic', ac: 'Flight-path control lost in the go-around at low height.', crew: 'No recovery available.', pax: 'Fatalities.' }],
            'SF-03-PL': [['Standing, Water taxi', 'On the surface the hull carries the aircraft; the flight-path controls have no part until lift-off.'],
                         ['Rejected Takeoff', 'In a rejected take-off the aircraft stays on the surface; the flight-path controls have no part.'],
                         { p: 'Go-around', sev: 'Hazardous', ac: 'Reduced flight-path control in the go-around at low height.', crew: 'Workload very high.', pax: 'Serious injuries possible.' }],
            'SF-03-M2': [['Standing, Water taxi', 'On the surface the hull carries the aircraft; a control response has no effect before lift-off.'],
                         ['Rejected Takeoff', 'In a rejected take-off the aircraft stays on the surface; a control response has no effect.'],
                         { p: 'Go-around', sev: 'Catastrophic', ac: 'Erroneous control response in the go-around at low height, with no cue that it is wrong.', crew: 'No recovery available.', pax: 'Fatalities.' }],
            'SF-04-TL': [['Standing', 'Moored or parked, nothing is being controlled; the loss is found before departure and the aircraft does not leave.'],
                         { p: 'Water taxi', sev: 'Major', ac: 'Electric propulsion, displays and controls lost on the water; adrift.', crew: 'Anchor deployed, tow called.', pax: 'Delay.' },
                         { p: 'Rejected Takeoff', sev: 'Major', ac: 'Displays and electric propulsion lost during the stop; water drag or wheel braking stops the aircraft.', crew: 'Stop with what remains.', pax: 'Discomfort.' },
                         { p: 'Go-around', sev: 'Catastrophic', ac: 'All electrical power lost in the go-around: no propulsion, no displays, at low height.', crew: 'No recovery to a climb.', pax: 'Fatalities.' }],
            'SF-04-PL': [['Standing', 'Moored or parked, nothing is being controlled; the loss is found before departure.'],
                         { p: 'Water taxi', sev: 'Minor', ac: 'One channel lost on the water; the other carries the load for the taxi back.', crew: 'Return to the mooring.', pax: 'Delay.' },
                         ['Rejected Takeoff', 'In a rejected take-off the remaining channel carries everything the stop needs.'],
                         { p: 'Go-around', sev: 'Major', ac: 'One channel lost in the go-around; the other carries the load.', crew: 'Workload raised.', pax: 'Discomfort.' }],
            'SF-05-M2': [['Standing, Water taxi', 'On the surface the aircraft is not controlled by attitude or air data; they are cross-checked at the start of the take-off, which the Takeoff row covers.'],
                         ['Rejected Takeoff', 'The decision to reject is made in the take-off, which the Takeoff row covers; once stopping, the information is not used.'],
                         { p: 'Go-around', sev: 'Catastrophic', ac: 'Erroneous attitude or air data presented as valid in the go-around at low height.', crew: 'Crew acts on false data.', pax: 'Fatalities.' }],
            'SF-05-TL': [['Standing, Water taxi', 'On the surface the displays are not needed to control the aircraft; the loss is found before take-off and the aircraft does not depart.'],
                         ['Rejected Takeoff', 'Stopping does not need the flight displays.'],
                         { p: 'Go-around', sev: 'Hazardous', ac: 'All flight-crew information lost in the go-around; standby only.', crew: 'Workload very high.', pax: 'Serious injuries possible.' }],
            'SF-06-TL': [{ p: 'Standing', sev: 'Major', ac: 'The hull floods at the mooring; the aircraft settles and may sink.', crew: 'Occupants leave onto the dock.', pax: 'No injuries expected; aircraft may be lost.' },
                         ['Initial Climb, Cruise, Descent, Approach, Go-around', 'Airborne the hull carries no water load; it matters again on the water (Landing row).'],
                         { p: 'Rejected Takeoff', sev: 'Catastrophic', ac: 'Hull breached at high speed on the water during the stop; rapid flooding.', crew: 'Evacuation onto the water.', pax: 'Fatalities possible.' }],
            'SF-06-PL': [{ p: 'Standing', sev: 'Minor', ac: 'A slow leak at the mooring; pumped out or hauled out.', crew: 'Bilge pump; maintenance.', pax: 'Delay.' },
                         ['Initial Climb, Cruise, Descent, Approach, Go-around', 'Airborne the hull carries no water load; it matters again on the water (Landing row).'],
                         { p: 'Rejected Takeoff', sev: 'Hazardous', ac: 'Hull leaking during a high-speed stop on the water.', crew: 'Return to the shore and evacuate.', pax: 'Serious injuries possible.' }],
            'SF-07-TL': [['Standing', 'Moored, the aircraft is not moving.'],
                         ['Initial Climb, Cruise, Descent, Approach, Go-around', 'Airborne the water rudder and differential power on the water have no part.'],
                         { p: 'Landing', sev: 'Hazardous', ac: 'Directional control lost on the water after alighting; the aircraft swings toward obstacles at speed.', crew: 'Power off.', pax: 'Serious injuries possible.' },
                         { p: 'Rejected Takeoff', sev: 'Hazardous', ac: 'Directional control lost on the water during a high-speed stop.', crew: 'Power off.', pax: 'Serious injuries possible.' }],
            'SF-08-PL': [['Standing', 'On land the gear is down and locked with the ground locks fitted; moored, it is retracted.'],
                         ['Water taxi', 'On the water the gear is retracted.'],
                         ['Takeoff, Rejected Takeoff', 'The gear is down and locked through a take-off or stop on a strip, and retracted for one on water.'],
                         ['Initial Climb, Go-around', 'A leg that stays down after retraction has its effect at the next landing (Approach and Landing rows).'],
                         ['Cruise, Descent', 'In these phases the gear is retracted and carries no load.']],
            'SF-08-M': [['Standing, Water taxi, Takeoff, Rejected Takeoff', 'The configuration for the surface is set and checked before the take-off roll; a wrong indication matters when the gear is selected for the landing surface (Approach and Landing rows).'],
                        ['Initial Climb, Go-around', 'After retraction a wrong indication has its effect when the gear is next selected for landing (Approach and Landing rows).'],
                        ['Cruise, Descent', 'The gear is retracted and its indication is not used.']],
            'SF-09-TL': [{ p: 'Standing, Water taxi', sev: 'Major', ac: 'A fire or thermal event on the ground or water goes undetected; the occupants can leave once it is seen.', crew: 'Late recognition.', pax: 'Minor injuries possible during an evacuation.' },
                         ['Rejected Takeoff', 'The stop lasts seconds and ends with the aircraft on the surface, where the Standing and Water taxi row applies.'],
                         { p: 'Go-around', sev: 'Hazardous', ac: 'A fire goes undetected through the go-around.', crew: 'Late recognition.', pax: 'Serious injuries possible.' }],
            'SF-10-PL': [['Standing, Water taxi, Takeoff, Initial Climb, Descent, Approach, Landing, Rejected Takeoff, Go-around', 'These phases are short, and on the surface the doors can be opened; the cabin environment matters over the cruise.']]
        },
        trace: { 'PRL-FC-01': 'SF-01-PL', 'PRL-FC-02': 'SF-01-M', 'PRR-FC-01': 'SF-01-PL', 'PRR-FC-02': 'SF-01-M', 'EST-FC-01': 'SF-02-PL', 'EST-FC-02': 'SF-02-M2', 'EGN-FC-01': 'SF-02-PL',
                 'FCA-FC-01': 'SF-03-PL', 'FCA-FC-02': 'SF-03-M2', 'FCB-FC-01': 'SF-03-PL', 'EL1-FC-01': 'SF-04-PL', 'EL2-FC-01': 'SF-04-PL', 'DPP-FC-01': 'SF-05-M2', 'DPS-FC-01': 'SF-05-TL',
                 'HUF-FC-01': 'SF-06-PL', 'HUA-FC-01': 'SF-06-PL', 'HUA-FC-02': 'SF-07-TL', 'LG-FC-01': 'SF-08-M' },
        sys: {
            'PRL-FC-01': [{ p: 'Water taxi', sev: 'Minor', ac: 'Left unit lost on the water; slow taxi on the right unit and the water rudder.', crew: 'Return to the mooring.', pax: '' },
                          { p: 'Go-around', sev: 'Major', ac: 'Go-around on the right unit alone (SF-01-PL Go-around row, one unit).', crew: 'Asymmetric go-around.', pax: '' }],
            'PRR-FC-01': [{ p: 'Water taxi', sev: 'Minor', ac: 'Right unit lost on the water; slow taxi on the left unit and the water rudder.', crew: 'Return to the mooring.', pax: '' },
                          { p: 'Go-around', sev: 'Major', ac: 'Go-around on the left unit alone (SF-01-PL Go-around row, one unit).', crew: 'Asymmetric go-around.', pax: '' }],
            'PRL-FC-02': [{ p: 'Water taxi', sev: 'Major', ac: 'Left thrust rises uncommanded on the water (SF-01-M Water taxi row).', crew: 'Power off on the left unit.', pax: '' },
                          { p: 'Rejected Takeoff', sev: 'Hazardous', ac: 'Left thrust rises while stopping (SF-01-M Rejected Takeoff row).', crew: 'Power off on the left unit.', pax: '' },
                          { p: 'Go-around', sev: 'Hazardous', ac: 'Left thrust does not follow the go-around command (SF-01-M Go-around row).', crew: 'Workload very high.', pax: '' }],
            'PRR-FC-02': [{ p: 'Water taxi', sev: 'Major', ac: 'Right thrust rises uncommanded on the water (SF-01-M Water taxi row).', crew: 'Power off on the right unit.', pax: '' },
                          { p: 'Rejected Takeoff', sev: 'Hazardous', ac: 'Right thrust rises while stopping (SF-01-M Rejected Takeoff row).', crew: 'Power off on the right unit.', pax: '' },
                          { p: 'Go-around', sev: 'Hazardous', ac: 'Right thrust does not follow the go-around command (SF-01-M Go-around row).', crew: 'Workload very high.', pax: '' }],
            'EST-FC-01': [{ p: 'Water taxi', sev: 'Minor', ac: 'The turbogenerator carries the taxi back on the water.', crew: 'Return to the mooring.', pax: '' },
                          { p: 'Go-around', sev: 'Major', ac: 'Go-around on turbogenerator power alone (SF-02-PL Go-around row).', crew: 'Workload raised.', pax: '' }],
            'EGN-FC-01': [{ p: 'Water taxi', sev: 'Negligible', ac: 'The energy store carries the taxi on the water.', crew: 'Noted for maintenance.', pax: '' },
                          { p: 'Go-around', sev: 'Major', ac: 'Go-around on the energy store alone (SF-02-PL Go-around row).', crew: 'Workload raised.', pax: '' }],
            'EST-FC-02': [{ p: 'Standing, Water taxi', sev: 'Major', ac: 'The store runs outside its envelope with no warning on the ground or water (SF-02-M2 Standing, Water taxi row).', crew: 'Late recognition.', pax: '' },
                          { p: 'Rejected Takeoff', sev: 'Major', ac: 'The store outside its envelope during the stop (SF-02-M2 Rejected Takeoff row).', crew: 'Late recognition.', pax: '' },
                          { p: 'Go-around', sev: 'Hazardous', ac: 'The store outside its envelope when the go-around calls for full power (SF-02-M2 Go-around row).', crew: 'Workload very high.', pax: '' }],
            'FCA-FC-01': [{ p: 'Go-around', sev: 'Minor', ac: 'Channel B carries the go-around.', crew: 'Noted.', pax: '' }],
            'FCB-FC-01': [{ p: 'Go-around', sev: 'Minor', ac: 'Channel A carries the go-around.', crew: 'Noted.', pax: '' }],
            'FCA-FC-02': [{ p: 'Go-around', sev: 'Catastrophic', ac: 'Undetected erroneous channel A response in the go-around (SF-03-M2 Go-around row).', crew: 'No recovery available.', pax: '' }],
            'EL1-FC-01': [{ p: 'Water taxi', sev: 'Negligible', ac: 'Channel 2 carries the load on the water.', crew: 'Noted for maintenance.', pax: '' },
                          { p: 'Go-around', sev: 'Minor', ac: 'Channel 2 carries the load in the go-around.', crew: 'Noted.', pax: '' }],
            'EL2-FC-01': [{ p: 'Water taxi', sev: 'Negligible', ac: 'Channel 1 carries the load on the water.', crew: 'Noted for maintenance.', pax: '' },
                          { p: 'Go-around', sev: 'Minor', ac: 'Channel 1 carries the load in the go-around.', crew: 'Noted.', pax: '' }],
            'DPP-FC-01': [{ p: 'Go-around', sev: 'Catastrophic', ac: 'Erroneous attitude or air data presented as valid in the go-around (SF-05-M2 Go-around row).', crew: 'Crew acts on false data.', pax: '' }],
            'DPS-FC-01': [{ p: 'Go-around', sev: 'Minor', ac: 'The primary display carries the go-around without its standby.', crew: 'Noted.', pax: '' }],
            'HUF-FC-01': [{ p: 'Standing', sev: 'Minor', ac: 'The forward compartment floods at the mooring; the others keep the aircraft afloat.', crew: 'Pump out or haul out.', pax: '' },
                          { p: 'Rejected Takeoff', sev: 'Major', ac: 'The forward compartment floods during a high-speed stop on the water; the others keep the aircraft afloat.', crew: 'Return to the shore.', pax: '' }],
            'HUA-FC-01': [{ p: 'Standing', sev: 'Minor', ac: 'The aft compartment floods at the mooring; the others keep the aircraft afloat.', crew: 'Pump out or haul out.', pax: '' },
                          { p: 'Rejected Takeoff', sev: 'Major', ac: 'The aft compartment floods during a high-speed stop on the water; the others keep the aircraft afloat.', crew: 'Return to the shore.', pax: '' }],
            'HUA-FC-02': [{ p: 'Landing', sev: 'Hazardous', ac: 'Water-rudder authority lost after alighting (SF-07-TL Landing row).', crew: 'Power off.', pax: '' },
                          { p: 'Rejected Takeoff', sev: 'Hazardous', ac: 'Water-rudder authority lost during a high-speed stop (SF-07-TL Rejected Takeoff row).', crew: 'Power off.', pax: '' }]
        }
    };

    // 4 Dec 2026 (Waqas: "we should be evaluating for every phase not highlighting what we didnt assess"): every failure
    // condition in this demo is evaluated in every phase of its mission profile. Each phase is on one of the condition's
    // rows, or recorded as not applying with the reason (phaseNA on its first row, shown at the top of its Comments cell).
    // PHASE_EVAL holds those calls: ['Phases', 'reason'] for phases that do not apply, { p, sev, ac, crew, pax } for a row
    // the phases need. A system condition takes the not-applying phases of the aircraft condition it leads to (its acTrace,
    // or PHASE_EVAL.trace where the demo's system rows carry no trace), with that condition's reason, unless PHASE_EVAL
    // says otherwise for it. A call that names a phase already covered, or a
    // condition that is not in the FHA, stops the build: the demo tests build every demo.
    function evaluateEveryPhase(P, T, by, at) {
        const key = x => String(x == null ? '' : x).toLowerCase().replace(/[^a-z0-9]+/g, '');
        const prof = (P.flightPhasesData || []).map(p => String((p && p.phase) || '').trim()).filter(x => x && !/^all phases$/i.test(x));
        const phases = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const q = prof.find(y => key(y) === key(x)); if (!q) throw new Error('PHASE_EVAL: "' + x + '" is not a phase of this mission profile'); return q; });
        const condOf = r => String((r && (r.sourceCondId || r.srcCondId || r.fcId)) || '').trim();
        const allRows = (P.acFhaData || []).concat(...(P.systemsData || []).map(s => s.fha || []));
        let nid = Math.max(Number(P.internalIdCounter) || 0, ...allRows.map(r => Number(r && r.internalId) || 0)) + 1;
        const covered = (rows, c) => { const s = new Set(); rows.forEach(r => { if (!r || r.obsolete || condOf(r) !== c) return; String(r.phases || '').split(',').map(x => x.trim()).filter(Boolean).forEach(p => { if (/^all phases$/i.test(p)) prof.forEach(q => s.add(key(q))); else s.add(key(p)); }); (r.phaseNA || []).forEach(x => s.add(key(x.phase))); }); return s; };
        const headOf = (rows, c) => rows.find(r => r && !r.obsolete && condOf(r) === c);
        const na = (rows, head, ph, why) => { if (covered(rows, condOf(head)).has(key(ph))) throw new Error('PHASE_EVAL: ' + condOf(head) + ' already covers ' + ph); (head.phaseNA = head.phaseNA || []).push({ phase: ph, reason: why, by: by, at: at }); };
        const used = new Set();
        const apply = (rows, E, some) => Object.keys(E || {}).forEach(c => {
            const head = headOf(rows, c); if (!head) { if (some) return; throw new Error('PHASE_EVAL names ' + c + ', which is not in the aircraft FHA'); }
            used.add(c);
            E[c].forEach(it => {
                if (Array.isArray(it)) { phases(it[0]).forEach(ph => na(rows, head, ph, it[1])); return; }
                const ps = phases(it.p), have = covered(rows, c); ps.forEach(ph => { if (have.has(key(ph))) throw new Error('PHASE_EVAL: ' + c + ' already covers ' + ph); });
                const row = Object.assign({}, head, { internalId: nid++, phases: ps.join(', '), severity: it.sev, effAc: it.ac, effCrew: it.crew || '', effPax: it.pax || '', comments: '', assumptionIds: (head.assumptionIds || []).slice() });
                delete row.phaseNA; delete row.severityRationale; delete row.reqSource;
                let last = -1; rows.forEach((r, i) => { if (r && condOf(r) === c) last = i; }); rows.splice(last + 1, 0, row);
            });
        });
        apply(P.acFhaData, T.ac);
        const acById = new Map((P.acFhaData || []).map(r => [String(r.internalId), r]));
        (P.systemsData || []).forEach(s => {
            const rows = s.fha || []; apply(rows, T.sys, true);
            [...new Set(rows.filter(r => r && !r.obsolete).map(condOf))].forEach(c => {
                const head = headOf(rows, c), have = covered(rows, c);
                const tr = [].concat(head.acTrace != null ? head.acTrace : [], head.acTraces || []).map(x => acById.get(String(x))).filter(Boolean)[0];
                const acHead = (T.trace && T.trace[c]) ? headOf(P.acFhaData, T.trace[c]) : (tr && headOf(P.acFhaData, condOf(tr))); if (!acHead) return;
                (acHead.phaseNA || []).forEach(x => { if (!have.has(key(x.phase))) na(rows, head, x.phase, 'As ' + condOf(acHead) + ', the aircraft failure condition it leads to: ' + x.reason); });
            });
        });
        Object.keys(T.sys || {}).forEach(c => { if (!used.has(c)) throw new Error('PHASE_EVAL names ' + c + ', which is in no system FHA'); });
        P.internalIdCounter = nid + 1;
        return P;
    }

    function build() {
        let _nid = 9000;
        const id = () => _nid++;
        const NOW = '2026-08-04T09:00:00.000Z';

        // ---- node builders (same contract as the other showcases) ----------
        const gate = (gateType, name, kids, opts) => Object.assign({
            id: id(), name, type: 'gate', gateType, probability: 0, children: kids || []
        }, opts || {});
        const be = (name, lambda, opts) => Object.assign({
            id: id(), name, type: 'basic', lambda: lambda || 0, probability: 0,
            inputMode: lambda ? 'lambda' : 'probability', children: []
        }, opts || {});
        const seal = (node) => {
            if (node.logicalId == null) node.logicalId = node.id;
            if (!node.displayId) node.displayId = (node.type === 'gate' ? 'G-' : 'BE-') + node.id;
            (node.children || []).forEach(seal);
            return node;
        };

        // ====================================================================
        // FLIGHT PHASES — an amphibian's mission, water phases included.
        // Balked landing and rejected take-off are contingency phases: they are
        // held at r = 1 rather than sized into the mission, per the phase-table
        // ruling, because they are flown on a small fraction of departures.
        // ====================================================================
        const flightPhasesData = [
            { phase: 'Standing',            altFrom: '',     altFromUnit: 'AGL', altTo: '',      altToUnit: 'AGL', duration: '20', durationUnit: 'mins' },
            { phase: 'Water taxi',          altFrom: '0',    altFromUnit: 'AGL', altTo: '0',     altToUnit: 'AGL', duration: '6',  durationUnit: 'mins' },
            { phase: 'Takeoff',             altFrom: '0',    altFromUnit: 'AGL', altTo: '1500',  altToUnit: 'AGL', duration: '2',  durationUnit: 'mins' },
            { phase: 'Initial Climb',       altFrom: '1500', altFromUnit: 'AGL', altTo: '8000',  altToUnit: 'ASL', duration: '6',  durationUnit: 'mins' },
            { phase: 'Cruise',              altFrom: '8000', altFromUnit: 'ASL', altTo: '8000',  altToUnit: 'ASL', duration: '70', durationUnit: 'mins' },
            { phase: 'Descent',             altFrom: '8000', altFromUnit: 'ASL', altTo: '1500',  altToUnit: 'AGL', duration: '10', durationUnit: 'mins' },
            { phase: 'Approach',            altFrom: '1500', altFromUnit: 'AGL', altTo: '50',    altToUnit: 'AGL', duration: '7',  durationUnit: 'mins' },
            { phase: 'Landing',             altFrom: '50',   altFromUnit: 'AGL', altTo: '0',     altToUnit: 'AGL', duration: '3',  durationUnit: 'mins' },
            { phase: 'Rejected Takeoff',    altFrom: '0',    altFromUnit: 'AGL', altTo: '0',     altToUnit: 'AGL', duration: '1',  durationUnit: 'mins', special: true },
            { phase: 'Go-around',           altFrom: '50',   altFromUnit: 'AGL', altTo: '3000',  altToUnit: 'AGL', duration: '3',  durationUnit: 'mins', special: true }
        ];

        // ====================================================================
        // AIRCRAFT FUNCTIONS
        // ====================================================================
        let _fn = 100;
        const F = (subId, subName, subDef) => ({
            internalId: _fn++, funcId: 'AF-' + subId.split('-')[1], funcName: subName,
            subId, subName, subDef
        });
        const acFunctionsData = [
            F('SF-01', 'Provide propulsive thrust', 'Deliver and modulate thrust from the hybrid propulsion system across all flight and water phases.'),
            F('SF-02', 'Store and deliver propulsion energy', 'Store electrical energy and deliver it, with the turbogenerator, to the propulsion buses within declared limits.'),
            F('SF-03', 'Control the flight path', 'Provide pitch, roll and yaw control of the aircraft throughout the flight envelope.'),
            F('SF-04', 'Provide electrical power to aircraft systems', 'Generate, convert and distribute electrical power to flight-critical and cabin loads.'),
            F('SF-05', 'Provide flight-crew information', 'Present attitude, air data, powertrain state and warnings to the flight crew.'),
            F('SF-06', 'Maintain hull watertight integrity', 'Retain hull buoyancy and watertight integrity during water operations and after a water landing.'),
            F('SF-07', 'Provide directional control on water', 'Provide steering and directional stability during water taxi, take-off run and landing run.'),
            F('SF-08', 'Provide landing gear function', 'Extend, retract and indicate the amphibious landing gear for land and water operations.'),
            F('SF-09', 'Detect and contain fire and thermal events', 'Detect and contain fire or thermal runaway in the engine, energy-store and cabin zones.'),
            F('SF-10', 'Provide occupant environment', 'Maintain a survivable and habitable cabin environment throughout the mission.')
        ];

        // ====================================================================
        // FCIM — failure-condition identification matrix.
        // Every cell id is minted on the programme scheme ({PARENT}-{MODE}),
        // NOT a flat FC-### counter — this is what the numbering engine is for.
        // Awareness is paired: an Unaware row carries the undetected variants.
        // ====================================================================
        let _fc = 300;
        const FCIM = (subId, awareness, tl, pl, m) => {
            const suffix = awareness === 'Unaware' ? '2' : '';
            return {
                internalId: _fc++, subId, awareness,
                tlId: tl ? subId + '-TL' + suffix : '', tlDesc: tl || '',
                plId: pl ? subId + '-PL' + suffix : '', plDesc: pl || '',
                mId: m ? subId + '-M' + suffix : '', mDesc: m || ''
            };
        };
        const acFcimData = [
            FCIM('SF-01', 'Aware', 'Total loss of propulsive thrust', 'Partial loss of propulsive thrust', 'Uncommanded thrust change'),
            FCIM('SF-01', 'Unaware', 'Total loss of propulsive thrust, undetected by the crew', '', 'Uncommanded thrust change with no annunciation'),
            FCIM('SF-02', 'Aware', 'Total loss of propulsion energy delivery', 'Partial loss of propulsion energy delivery', 'Energy store operating outside declared limits'),
            FCIM('SF-02', 'Unaware', '', '', 'Energy store outside declared limits with no annunciation'),
            FCIM('SF-03', 'Aware', 'Total loss of flight-path control', 'Partial loss of flight-path control', 'Uncommanded control-surface motion'),
            FCIM('SF-03', 'Unaware', '', '', 'Erroneous control response with no annunciation'),
            FCIM('SF-04', 'Aware', 'Total loss of electrical power', 'Partial loss of electrical power', 'Electrical power outside declared quality limits'),
            FCIM('SF-05', 'Aware', 'Total loss of flight-crew information', 'Partial loss of flight-crew information', 'Erroneous flight-crew information'),
            FCIM('SF-05', 'Unaware', '', '', 'Erroneous flight-crew information presented as valid'),
            FCIM('SF-06', 'Aware', 'Loss of hull watertight integrity', 'Reduced hull watertight integrity', ''),
            FCIM('SF-07', 'Aware', 'Loss of directional control on water', 'Reduced directional control on water', 'Uncommanded water-rudder deflection'),
            FCIM('SF-08', 'Aware', 'Loss of landing gear function', 'Asymmetric landing gear configuration', 'Erroneous gear-position indication'),
            FCIM('SF-09', 'Aware', 'Loss of fire and thermal detection', '', 'Spurious fire or thermal indication'),
            FCIM('SF-10', 'Aware', 'Loss of occupant environment control', 'Degraded occupant environment', '')
        ];

        // ====================================================================
        // AIRCRAFT FHA — fcId IS the FCIM condition id (the golden-thread join)
        // ====================================================================
        let _fha = 1000;
        const FHA = (fcId, subId, fcDesc, severity, phases, effAc, effCrew, effPax, asm) => ({
            internalId: _fha++, fcId, subId, fcDesc, severity, phases,
            effAc, effCrew, effPax, assumptionIds: asm || [], comments: ''
        });
        const ALL = 'Takeoff, Initial Climb, Cruise, Descent, Approach, Landing';
        const acFhaData = [
            FHA('SF-01-TL', 'SF-01', 'Total loss of propulsive thrust', 'Catastrophic', ALL,
                'Forced descent with no thrust available; ditching or off-field landing.', 'Committed to a forced landing.', 'Serious or fatal injuries.', ['ASM-AC-001', 'ASM-AC-004']),
            FHA('SF-01-TL2', 'SF-01', 'Total loss of propulsive thrust, undetected by the crew', 'Catastrophic', 'Takeoff, Initial Climb',
                'Thrust lost without annunciation during the phase with least energy margin.', 'No cue to initiate the forced-landing procedure.', 'Serious or fatal injuries.', ['ASM-AC-001']),
            FHA('SF-01-PL', 'SF-01', 'Partial loss of propulsive thrust', 'Hazardous', 'Takeoff, Initial Climb, Approach, Landing',
                'Reduced climb capability; obstacle clearance not assured.', 'Increased workload managing an asymmetric powertrain.', 'Injuries possible.', ['ASM-AC-004']),
            FHA('SF-01-M', 'SF-01', 'Uncommanded thrust change', 'Hazardous', ALL,
                'Unexpected thrust excursion; flight-path deviation.', 'Immediate corrective action required.', 'Discomfort; injuries possible.', ['ASM-AC-002']),
            FHA('SF-02-TL', 'SF-02', 'Total loss of propulsion energy delivery', 'Catastrophic', ALL,
                'Both energy paths unavailable; propulsion lost.', 'Committed to a forced landing.', 'Serious or fatal injuries.', ['ASM-AC-005', 'ASM-AC-006']),
            FHA('SF-02-PL', 'SF-02', 'Partial loss of propulsion energy delivery', 'Major', ALL,
                'Reduced energy margin; range or reserve capability degraded.', 'Diversion decision required.', 'Inconvenience.', ['ASM-AC-005']),
            FHA('SF-02-M2', 'SF-02', 'Energy store outside declared limits with no annunciation', 'Hazardous', ALL,
                'Energy store operated beyond its declared thermal or state-of-charge envelope without crew awareness.', 'No cue to apply the limitation procedure.', 'Injuries possible.', ['ASM-AC-006', 'ASM-AC-012']),
            FHA('SF-03-TL', 'SF-03', 'Total loss of flight-path control', 'Catastrophic', ALL,
                'Departure from controlled flight; loss of the aircraft.', 'Unable to arrest flight-path divergence.', 'Fatalities.', ['ASM-AC-003']),
            FHA('SF-03-PL', 'SF-03', 'Partial loss of flight-path control', 'Hazardous', ALL,
                'Reduced control authority about one or more axes.', 'Significant increase in workload.', 'Injuries possible.', ['ASM-AC-003']),
            FHA('SF-03-M2', 'SF-03', 'Erroneous control response with no annunciation', 'Catastrophic', ALL,
                'Control response inconsistent with crew input and not annunciated.', 'Crew acts on a false picture of the control state.', 'Fatalities.', ['ASM-AC-003', 'ASM-AC-002']),
            FHA('SF-04-TL', 'SF-04', 'Total loss of electrical power', 'Catastrophic', ALL,
                'Loss of flight-critical electrical loads including displays and control electronics.', 'Reversion to standby instrumentation.', 'Serious injuries.', ['ASM-AC-007']),
            FHA('SF-04-PL', 'SF-04', 'Partial loss of electrical power', 'Major', ALL,
                'Loss of one distribution channel; redundant loads carried by the remaining channel.', 'Load-shed procedure required.', 'Inconvenience.', ['ASM-AC-007']),
            FHA('SF-05-M2', 'SF-05', 'Erroneous flight-crew information presented as valid', 'Catastrophic', ALL,
                'Crew flies to erroneous attitude or air-data information believed correct.', 'No cue that the displayed information is wrong.', 'Fatalities.', ['ASM-AC-008', 'ASM-AC-002']),
            FHA('SF-05-TL', 'SF-05', 'Total loss of flight-crew information', 'Hazardous', ALL,
                'Loss of primary attitude and air-data display.', 'Reversion to standby display; high workload.', 'Injuries possible.', ['ASM-AC-008']),
            FHA('SF-06-TL', 'SF-06', 'Loss of hull watertight integrity', 'Catastrophic', 'Water taxi, Takeoff, Landing',
                'Progressive flooding of the hull; loss of buoyancy after a water landing.', 'Evacuation required with limited time available.', 'Fatalities.', ['ASM-AC-009', 'ASM-AC-010']),
            FHA('SF-06-PL', 'SF-06', 'Reduced hull watertight integrity', 'Hazardous', 'Water taxi, Takeoff, Landing',
                'Water ingress at a rate the bilge system can hold for a limited period only.', 'Diversion to the nearest suitable ramp.', 'Injuries possible.', ['ASM-AC-009']),
            FHA('SF-07-TL', 'SF-07', 'Loss of directional control on water', 'Hazardous', 'Water taxi, Takeoff',
                'Unable to maintain heading during the water take-off run; excursion risk.', 'Take-off must be rejected.', 'Injuries possible.', ['ASM-AC-011']),
            FHA('SF-08-PL', 'SF-08', 'Asymmetric landing gear configuration', 'Hazardous', 'Approach, Landing',
                'Gear asymmetric between land and water configuration; unsafe landing configuration.', 'Configuration must be resolved before landing.', 'Injuries possible.', ['ASM-AC-013']),
            FHA('SF-08-M', 'SF-08', 'Erroneous gear-position indication', 'Hazardous', 'Approach, Landing',
                'Crew lands on water with gear extended, or on land with gear retracted.', 'Crew acts on a false configuration indication.', 'Serious injuries.', ['ASM-AC-013']),
            FHA('SF-09-TL', 'SF-09', 'Loss of fire and thermal detection', 'Hazardous', ALL,
                'A fire or thermal event in the engine or energy-store zone is not detected.', 'No cue to apply the containment procedure.', 'Serious injuries.', ['ASM-AC-012']),
            FHA('SF-10-PL', 'SF-10', 'Degraded occupant environment', 'Minor', 'Cruise',
                'Cabin temperature or ventilation outside the comfort band.', 'Nuisance.', 'Discomfort.', [])
        ];

        // ====================================================================
        // ASSUMPTIONS — what was given to us, and what we invented.
        // ====================================================================
        let _asm = 0;
        const A = (asmId, text, state, valStrategy, routeTo, type, hf) => ({
            asmId, text, state,
            valStrategy: valStrategy || '', valArtifact: '', verArtifact: '',
            origin: 'Aircraft-level safety assessment', routeTo: routeTo || 'Design — architecture',
            type: type || 'Design', hf: hf || null
        });
        const acAssumptionsData = [
            A('ASM-AC-001', '[SPEC] The aircraft carries ten occupants including two flight crew and is certified in the normal category, AC 23.1309-1E Class III.', 'Given', 'Fixed by the aircraft specification.', 'Program — certification basis', 'Certification'),
            A('ASM-AC-002', 'The flight crew recognizes and reacts to an annunciated powertrain or display failure within 3 seconds in the approach configuration.', 'Assumed', 'Simulator campaign on the flight-deck mock-up.', 'Ops — AFM procedure', 'Human Factors',
              { direction: 'recovery', workloadBand: 'high', taskTimeS: 3, basis: 'Assumed pending simulator evidence' }),
            A('ASM-AC-003', 'The flight-control system is implemented as two dissimilar channels with independent power and sensing.', 'Assumed', 'Architecture review at PDR.', 'Design — architecture', 'Design'),
            A('ASM-AC-004', '[SPEC] Propulsion is hybrid-electric: a turbogenerator and a high-voltage energy store feed a common propulsion bus.', 'Given', 'Fixed by the aircraft specification.', 'Design — architecture', 'Design'),
            A('ASM-AC-005', '[PRELIM] The energy store retains sufficient capacity for a single go-around and a diversion to an alternate at declared reserve.', 'Assumed', 'Energy-model validation against the flight-test campaign.', 'Design — performance', 'Performance'),
            A('ASM-AC-006', 'The battery management system annunciates any excursion beyond the declared thermal or state-of-charge envelope within 1 second.', 'Assumed', 'Bench qualification of the BMS.', 'Design — architecture', 'Design'),
            A('ASM-AC-007', 'Electrical distribution is two independent channels, either of which carries the flight-critical load set.', 'Assumed', 'Load analysis at PDR.', 'Design — architecture', 'Design'),
            A('ASM-AC-008', 'A standby attitude and air-data display is powered independently of both primary channels for 30 minutes.', 'Assumed', 'Standby power endurance test.', 'Design — architecture', 'Design'),
            A('ASM-AC-009', '[SPEC] The hull is divided into watertight compartments such that flooding of any single compartment retains positive buoyancy.', 'Given', 'Fixed by the aircraft specification.', 'Design — structure', 'Structure'),
            A('ASM-AC-010', 'Water operations are limited to a declared sea state; hull loads outside that state are outside the certified envelope.', 'Assumed', 'Water-load survey during the flight-test campaign.', 'Program — certification basis', 'Certification'),
            A('ASM-AC-011', 'The water rudder is mechanically independent of the air rudder control path.', 'Assumed', 'Architecture review at PDR.', 'Design — architecture', 'Design'),
            A('ASM-AC-012', 'Thermal runaway of a single energy-store module is contained within the store enclosure for at least 15 minutes.', 'Assumed', 'Module-level containment test.', 'Design — architecture', 'Design'),
            A('ASM-AC-013', 'The amphibious gear position is annunciated to the crew and cross-checked against the selected landing surface.', 'Assumed', 'Flight-deck evaluation.', 'Ops — AFM procedure', 'Human Factors',
              { direction: 'prevention', workloadBand: 'moderate', taskTimeS: 5, basis: 'Assumed pending flight-deck evaluation' }),
            A('ASM-AC-014', 'Maintenance intervals assume a 1,200 flight-hour annual utilisation in a marine environment.', 'Assumed', 'In-service data review after the first year.', 'Ops — maintenance program', 'Maintenance')
        ];

        // ====================================================================
        // SYSTEMS — thirteen, each with its own functions, FCs and requirements.
        // ====================================================================
        let _sr = 2000, _sf = 500;
        const sysReq = (rid, traceId, level, type, text, rat, method, status) => ({
            internalId: _sr++, id: rid, traceId, level, type, text, rat,
            verifMethod: method, verifStatus: status, verifEvidence: status === 'Passed' ? 'Test report ' + rid + '-TR' : ''
        });
        const sysFha = (fcId, subId, fcDesc, severity, phases, effAc) => ({
            internalId: _fha++, fcId, subId, fcDesc, severity, phases,
            effAc, effCrew: '', effPax: '', assumptionIds: [], comments: ''
        });
        const SYS = (sysid, name, role, funcs, fhas, reqs) => ({
            id: sysid, name, role, asmCounter: 1,
            functions: funcs.map(f => ({ internalId: _sf++, funcId: f[0], funcName: f[1], subId: f[0], traceIds: f[2] || [] })),
            fcim: [], extractedFCs: [], fha: fhas || [], req: reqs || [], asm: []
        });

        // The redundant systems are modelled as the CHANNELS they physically
        // are, not as one box each. Two lanes depend on that granularity and
        // cannot be answered without it: the MBSA minimum-acceptable
        // configuration is a statement about how many MEMBERS must survive, and
        // the zonal analysis asks whether one zone can take them all. With a
        // single 'Flight Control System' node, losing it loses everything — and
        // that is exactly why the first build of this demo showed twenty
        // single-zone Catastrophic trips against MC-04. Splitting the pairs is
        // not a workaround for the invariant; the invariant was reading a real
        // gap in the architecture capture.
        const systemsData = [
            SYS('prop-l', 'Left Propulsion Unit', 'Converts electrical energy to shaft power on the left side',
                [['PRL-01', 'Convert energy to shaft power (left)', ['SF-01']], ['PRL-02', 'Modulate left thrust to command', ['SF-01']]],
                [ sysFha('PRL-FC-01', 'PRL-01', 'Loss of left propulsion unit output', 'Major', ALL, 'Asymmetric thrust; climb capability reduced.'),
                  sysFha('PRL-FC-02', 'PRL-02', 'Left thrust does not follow the commanded setting', 'Hazardous', ALL, 'Thrust excursion on one side.') ],
                [ sysReq('REQ-PRL-001', 'PRL-FC-01', 'L2', 'Safety', 'The probability of loss of left propulsion unit output shall not exceed 1.0E-05 per flight hour.', 'Allocated from the SF-01-TL budget, which requires the loss of both units.', 'Analysis', 'Passed'),
                  sysReq('REQ-PRL-002', 'PRL-FC-02', 'L2', 'Safety', 'The left propulsion control shall annunciate a thrust-command mismatch exceeding 5% within 1 second.', 'Supports crew detection assumed in ASM-AC-002.', 'Test', 'Passed') ]),

            SYS('prop-r', 'Right Propulsion Unit', 'Converts electrical energy to shaft power on the right side',
                [['PRR-01', 'Convert energy to shaft power (right)', ['SF-01']], ['PRR-02', 'Modulate right thrust to command', ['SF-01']]],
                [ sysFha('PRR-FC-01', 'PRR-01', 'Loss of right propulsion unit output', 'Major', ALL, 'Asymmetric thrust; climb capability reduced.'),
                  sysFha('PRR-FC-02', 'PRR-02', 'Right thrust does not follow the commanded setting', 'Hazardous', ALL, 'Thrust excursion on one side.') ],
                [ sysReq('REQ-PRR-001', 'PRR-FC-01', 'L2', 'Safety', 'The probability of loss of right propulsion unit output shall not exceed 1.0E-05 per flight hour.', 'Allocated from the SF-01-TL budget, which requires the loss of both units.', 'Analysis', 'Passed'),
                  sysReq('REQ-PRR-002', 'PRR-FC-02', 'L2', 'Safety', 'The right propulsion control shall annunciate a thrust-command mismatch exceeding 5% within 1 second.', 'Supports crew detection assumed in ASM-AC-002.', 'Test', 'Passed') ]),

            SYS('estore', 'High-Voltage Energy Store', 'Stores propulsion energy and manages its state',
                [['EST-01', 'Store propulsion energy', ['SF-02']], ['EST-02', 'Manage energy-store state', ['SF-02']]],
                [ sysFha('EST-FC-01', 'EST-01', 'Loss of energy delivery from the store', 'Major', ALL, 'Store path unavailable; the turbogenerator carries the load.'),
                  sysFha('EST-FC-02', 'EST-02', 'Energy store operated outside its declared envelope undetected', 'Hazardous', ALL, 'Thermal margin eroded without crew awareness.') ],
                [ sysReq('REQ-EST-001', 'EST-FC-01', 'L2', 'Safety', 'The probability of loss of energy delivery from the store shall not exceed 1.0E-05 per flight hour.', 'Allocated from the SF-02-TL budget.', 'Analysis', 'Passed'),
                  sysReq('REQ-EST-002', 'EST-FC-02', 'L2', 'Safety', 'The battery management system shall annunciate any excursion beyond the declared thermal envelope within 1 second.', 'Implements ASM-AC-006.', 'Test', 'Passed'),
                  sysReq('REQ-EST-003', 'EST-FC-02', 'L3', 'Maintainability', 'Each energy-store module shall be inspected for cell-balance drift at intervals not exceeding 500 flight hours.', 'Latent-failure detection credit taken in the SF-02 allocation; inside the CCMR not-to-exceed bound.', 'Inspection', 'Planned') ]),

            SYS('egen', 'Turbogenerator Set', 'Generates propulsion energy in flight',
                [['EGN-01', 'Generate propulsion energy', ['SF-02']]],
                [ sysFha('EGN-FC-01', 'EGN-01', 'Loss of turbogenerator output', 'Major', ALL, 'Generation path unavailable; the store carries the load to the declared reserve.') ],
                [ sysReq('REQ-EGN-001', 'EGN-FC-01', 'L2', 'Safety', 'The probability of loss of turbogenerator output shall not exceed 1.0E-05 per flight hour.', 'Allocated from the SF-02-TL budget; the stored-energy path carries the load to the declared reserve.', 'Analysis', 'Passed') ]),

            SYS('fcs-a', 'Flight Control Channel A', 'Commands and monitors the control surfaces on channel A',
                [['FCA-01', 'Command control-surface position (channel A)', ['SF-03']], ['FCA-02', 'Monitor control-surface response (channel A)', ['SF-03']]],
                [ sysFha('FCA-FC-01', 'FCA-01', 'Loss of flight-control channel A', 'Minor', ALL, 'Channel B carries control; no aircraft-level loss.'),
                  sysFha('FCA-FC-02', 'FCA-02', 'Undetected erroneous channel A control response', 'Catastrophic', ALL, 'Crew acts on a false control picture.') ],
                [ sysReq('REQ-FCA-001', 'FCA-FC-01', 'L2', 'Safety', 'The probability of losing both flight-control channels shall not exceed 1.0E-08 per flight hour.', 'Catastrophic classification of SF-03-TL per AC 23.1309-1E, Class III.', 'Analysis', 'Passed'),
                  sysReq('REQ-FCA-002', 'FCA-FC-02', 'L2', 'Independence', 'Channel A shall be dissimilar to channel B and shall not share power, sensing or processing resources.', 'Implements ASM-AC-003; independence claimed in the DAL allocation.', 'Inspection', 'Passed') ]),

            SYS('fcs-b', 'Flight Control Channel B', 'Commands and monitors the control surfaces on channel B',
                [['FCB-01', 'Command control-surface position (channel B)', ['SF-03']]],
                [ sysFha('FCB-FC-01', 'FCB-01', 'Loss of flight-control channel B', 'Minor', ALL, 'Channel A carries control; no aircraft-level loss.') ],
                [ sysReq('REQ-FCB-001', 'FCB-FC-01', 'L2', 'Independence', 'Channel B shall be installed in the opposite forward bay to channel A and powered from the opposite distribution channel.', 'Physical and electrical separation is the basis of the SF-03-TL independence claim.', 'Inspection', 'Passed') ]),

            SYS('elec-1', 'Electrical Distribution Channel 1', 'Generates and distributes channel 1 electrical power',
                [['EL1-01', 'Distribute electrical power (channel 1)', ['SF-04']]],
                [ sysFha('EL1-FC-01', 'EL1-01', 'Loss of channel 1 distribution', 'Minor', ALL, 'Channel 2 carries the flight-critical load set.') ],
                [ sysReq('REQ-EL1-001', 'EL1-FC-01', 'L2', 'Safety', 'The probability of losing both electrical distribution channels shall not exceed 1.0E-08 per flight hour.', 'Catastrophic classification of SF-04-TL per AC 23.1309-1E, Class III.', 'Analysis', 'Passed') ]),

            SYS('elec-2', 'Electrical Distribution Channel 2', 'Generates and distributes channel 2 electrical power',
                [['EL2-01', 'Distribute electrical power (channel 2)', ['SF-04']]],
                [ sysFha('EL2-FC-01', 'EL2-01', 'Loss of channel 2 distribution', 'Minor', ALL, 'Channel 1 carries the flight-critical load set.') ],
                [ sysReq('REQ-EL2-001', 'EL2-FC-01', 'L2', 'Independence', 'Channel 2 shall be installed in the opposite wing root to channel 1 and shall share no generation, conversion or bus element with it.', 'Implements ASM-AC-007.', 'Inspection', 'Passed') ]),

            SYS('disp-p', 'Primary Flight Display', 'Presents primary attitude and air data to the crew',
                [['DPP-01', 'Present attitude and air data (primary)', ['SF-05']]],
                [ sysFha('DPP-FC-01', 'DPP-01', 'Erroneous attitude or air data presented as valid', 'Catastrophic', ALL, 'Crew flies to false information.') ],
                [ sysReq('REQ-DPP-001', 'DPP-FC-01', 'L2', 'Safety', 'Displayed attitude and air data shall be cross-compared between independent sources, and a disagreement shall be annunciated within 1 second.', 'Prevents the undetected-erroneous case SF-05-M2.', 'Test', 'Passed') ]),

            SYS('disp-s', 'Standby Display', 'Presents standby attitude and air data on independent power',
                [['DPS-01', 'Present standby attitude and air data', ['SF-05']]],
                [ sysFha('DPS-FC-01', 'DPS-01', 'Loss of the standby display', 'Minor', ALL, 'Primary display carries the information; no aircraft-level loss.') ],
                [ sysReq('REQ-DPS-001', 'DPS-FC-01', 'L2', 'Independence', 'The standby display shall be powered independently of the primary display for at least 30 minutes.', 'Implements ASM-AC-008.', 'Test', 'Passed') ]),

            SYS('hull-f', 'Hull — Forward Compartment', 'Retains watertight integrity forward of the bulkhead',
                [['HUF-01', 'Retain watertight integrity (forward compartment)', ['SF-06']]],
                [ sysFha('HUF-FC-01', 'HUF-01', 'Flooding of the forward compartment', 'Major', 'Water taxi, Takeoff, Landing', 'Positive buoyancy retained on the aft compartment; diversion required.') ],
                [ sysReq('REQ-HUF-001', 'HUF-FC-01', 'L2', 'Safety', 'The hull shall retain positive buoyancy with the forward compartment flooded.', 'Implements ASM-AC-009.', 'Analysis', 'Passed'),
                  sysReq('REQ-HUF-002', 'HUF-FC-01', 'L3', 'Maintainability', 'Forward compartment seals shall be inspected for degradation at intervals not exceeding 400 flight hours.', 'Latent-failure detection credit taken in the SF-06 allocation; inside the CCMR not-to-exceed bound.', 'Inspection', 'Planned') ]),

            SYS('hull-a', 'Hull — Aft Compartment & Water Systems', 'Retains watertight integrity aft of the bulkhead and steers on water',
                [['HUA-01', 'Retain watertight integrity (aft compartment)', ['SF-06']], ['HUA-02', 'Provide water directional control', ['SF-07']]],
                [ sysFha('HUA-FC-01', 'HUA-01', 'Flooding of the aft compartment', 'Major', 'Water taxi, Takeoff, Landing', 'Positive buoyancy retained on the forward compartment; diversion required.'),
                  sysFha('HUA-FC-02', 'HUA-02', 'Loss of water-rudder authority', 'Hazardous', 'Water taxi, Takeoff', 'Directional control on water lost.') ],
                [ sysReq('REQ-HUA-001', 'HUA-FC-01', 'L2', 'Safety', 'The hull shall retain positive buoyancy with the aft compartment flooded.', 'Implements ASM-AC-009; the watertight bulkhead is the separation the SF-06-TL tree relies on.', 'Analysis', 'Passed'),
                  sysReq('REQ-HUA-002', 'HUA-FC-02', 'L2', 'Safety', 'The probability of loss of water-rudder authority shall not exceed 1.0E-07 per flight hour.', 'Hazardous classification of SF-07-TL per AC 23.1309-1E, Class III.', 'Analysis', 'Passed') ]),

            SYS('gear', 'Amphibious Landing Gear', 'Extends, retracts and indicates the gear',
                [['LG-01', 'Position the landing gear', ['SF-08']], ['LG-02', 'Indicate gear position', ['SF-08']]],
                [ sysFha('LG-FC-01', 'LG-02', 'Erroneous gear-position indication', 'Hazardous', 'Approach, Landing', 'Landing surface and gear configuration mismatched.') ],
                [ sysReq('REQ-LG-001', 'LG-FC-01', 'L2', 'Safety', 'Gear position shall be sensed by two independent means and any disagreement shall be annunciated to the crew.', 'Prevents the surface/configuration mismatch in SF-08-M.', 'Test', 'Passed') ])
        ];

        // ---- FCIM ---------------------------------------------------------------
        // 16 Sep 2026. These systems shipped with an EMPTY matrix, so every SFHA row
        // below pointed at a failure condition that existed nowhere: extractedFCs is
        // derived from fcim and rebuilt on every load, so there was nothing to derive.
        // Every id and description here is the one already written on the SFHA row it
        // belongs to — this matrix states which column each of those conditions sits in.
        const DEMO_FCIM = {
            'prop-l': [
                { subId: 'PRL-01', tlId: 'PRL-FC-01', tlDesc: 'Loss of left propulsion unit output' },
                { subId: 'PRL-02', mId: 'PRL-FC-02', mDesc: 'Left thrust does not follow the commanded setting' },
            ],
            'prop-r': [
                { subId: 'PRR-01', tlId: 'PRR-FC-01', tlDesc: 'Loss of right propulsion unit output' },
                { subId: 'PRR-02', mId: 'PRR-FC-02', mDesc: 'Right thrust does not follow the commanded setting' },
            ],
            'estore': [
                { subId: 'EST-01', tlId: 'EST-FC-01', tlDesc: 'Loss of energy delivery from the store' },
                { subId: 'EST-02', mId: 'EST-FC-02', mDesc: 'Energy store operated outside its declared envelope undetected' },
            ],
            'egen': [
                { subId: 'EGN-01', tlId: 'EGN-FC-01', tlDesc: 'Loss of turbogenerator output' },
            ],
            'fcs-a': [
                { subId: 'FCA-01', tlId: 'FCA-FC-01', tlDesc: 'Loss of flight-control channel A' },
                { subId: 'FCA-02', mId: 'FCA-FC-02', mDesc: 'Undetected erroneous channel A control response' },
            ],
            'fcs-b': [
                { subId: 'FCB-01', tlId: 'FCB-FC-01', tlDesc: 'Loss of flight-control channel B' },
            ],
            'elec-1': [
                { subId: 'EL1-01', tlId: 'EL1-FC-01', tlDesc: 'Loss of channel 1 distribution' },
            ],
            'elec-2': [
                { subId: 'EL2-01', tlId: 'EL2-FC-01', tlDesc: 'Loss of channel 2 distribution' },
            ],
            'disp-p': [
                { subId: 'DPP-01', mId: 'DPP-FC-01', mDesc: 'Erroneous attitude or air data presented as valid' },
            ],
            'disp-s': [
                { subId: 'DPS-01', tlId: 'DPS-FC-01', tlDesc: 'Loss of the standby display' },
            ],
            'hull-f': [
                { subId: 'HUF-01', tlId: 'HUF-FC-01', tlDesc: 'Flooding of the forward compartment' },
            ],
            'hull-a': [
                { subId: 'HUA-01', tlId: 'HUA-FC-01', tlDesc: 'Flooding of the aft compartment' },
                { subId: 'HUA-02', tlId: 'HUA-FC-02', tlDesc: 'Loss of water-rudder authority' },
            ],
            'gear': [
                { subId: 'LG-02', mId: 'LG-FC-01', mDesc: 'Erroneous gear-position indication' },
            ],
        };
        systemsData.forEach(function (s) {
            s.fcim = (DEMO_FCIM[s.id] || []).map(function (r, i) {
                return Object.assign({ internalId: 90000 + i, awareness: '', rationale: '' }, r);
            });
        });

        const S = (sid) => systemsData.find(x => x.id === sid);

        // ====================================================================
        // AIRCRAFT REQUIREMENTS
        // ====================================================================
        let _r = 1100;
        const REQ = (rid, traceId, level, type, text, rat, method, status) => ({
            internalId: _r++, id: rid, traceId, level, type, text, rat,
            verifMethod: method, verifStatus: status,
            verifEvidence: status === 'Passed' ? 'Analysis report ' + rid + '-AR' : ''
        });
        const acReqData = [
            REQ('REQ-AC-001', 'SF-01-TL', 'L1', 'Safety', 'The probability of total loss of propulsive thrust shall not exceed 1.0E-08 per flight hour.', 'Catastrophic per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-002', 'SF-01-PL', 'L1', 'Safety', 'The probability of partial loss of propulsive thrust shall not exceed 1.0E-07 per flight hour.', 'Hazardous per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-003', 'SF-02-TL', 'L1', 'Safety', 'The probability of total loss of propulsion energy delivery shall not exceed 1.0E-08 per flight hour.', 'Catastrophic per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-004', 'SF-02-M2', 'L1', 'Safety', 'Operation of the energy store beyond its declared envelope shall be annunciated to the flight crew.', 'Removes the undetected case that drives the SF-02-M2 classification.', 'Test', 'Passed'),
            REQ('REQ-AC-005', 'SF-03-TL', 'L1', 'Safety', 'The probability of total loss of flight-path control shall not exceed 1.0E-08 per flight hour.', 'Catastrophic per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-006', 'SF-03', 'L1', 'Safety', 'The flight-path control function shall be developed to FDAL B.', 'Allocated from the Catastrophic classification of SF-03-TL at Part 23 Class III.', 'Inspection', 'Passed'),
            REQ('REQ-AC-007', 'SF-04-TL', 'L1', 'Safety', 'The probability of total loss of electrical power shall not exceed 1.0E-08 per flight hour.', 'Catastrophic per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-008', 'SF-05-M2', 'L1', 'Safety', 'Erroneous attitude or air-data information shall be detected and annunciated to the flight crew.', 'Removes the undetected case that drives the SF-05-M2 classification.', 'Test', 'Passed'),
            REQ('REQ-AC-009', 'SF-06-TL', 'L1', 'Safety', 'The probability of loss of hull watertight integrity shall not exceed 1.0E-08 per flight hour.', 'Catastrophic per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-010', 'SF-06', 'L1', 'Structural', 'The hull shall be divided into watertight compartments such that flooding of any single compartment retains positive buoyancy.', 'Implements ASM-AC-009.', 'Analysis', 'Passed'),
            REQ('REQ-AC-011', 'SF-07-TL', 'L1', 'Safety', 'The probability of loss of directional control on water shall not exceed 1.0E-07 per flight hour.', 'Hazardous per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-012', 'SF-08-M', 'L1', 'Safety', 'Landing gear position shall be indicated to the flight crew by two independent means.', 'Prevents the surface/configuration mismatch case.', 'Test', 'Passed'),
            REQ('REQ-AC-013', 'SF-09-TL', 'L1', 'Safety', 'Fire and thermal events in the engine and energy-store zones shall be detected and annunciated within 5 seconds.', 'Hazardous per AC 23.1309-1E, normal-category Class III.', 'Test', 'Passed'),
            REQ('REQ-AC-014', 'SF-02', 'L1', 'Maintainability', 'The energy store shall be inspected for cell-balance drift at intervals not exceeding 600 flight hours.', 'Candidate CMR — coordinate with the scheduled-maintenance program.', 'Inspection', 'Planned'),
            REQ('REQ-AC-015', 'SF-01-TL2', 'L1', 'Safety', 'Total loss of propulsive thrust shall be annunciated to the flight crew within 1 second.', 'Removes the undetected case that drives the SF-01-TL2 classification.', 'Test', 'Passed'),
            REQ('REQ-AC-016', 'SF-01-M', 'L1', 'Safety', 'The probability of an uncommanded thrust change shall not exceed 1.0E-07 per flight hour.', 'Hazardous per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-017', 'SF-05-TL', 'L1', 'Safety', 'The probability of total loss of flight-crew information shall not exceed 1.0E-07 per flight hour.', 'Hazardous per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed'),
            REQ('REQ-AC-018', 'SF-08-PL', 'L1', 'Safety', 'The probability of an asymmetric landing gear configuration shall not exceed 1.0E-07 per flight hour.', 'Hazardous per AC 23.1309-1E, normal-category Class III.', 'Analysis', 'Passed')
        ];

        // ====================================================================
        // FAULT TREES — allocation trees AND their verification mirrors.
        // The mirror is the as-built picture: same structure, measured λ.
        // ====================================================================
        const pages = [];
        const page = (pid, name, opts) => { const p = Object.assign({ id: pid, name, root: null }, opts || {}); pages.push(p); return p; };

        // --- SF-01-TL : total loss of thrust (Catastrophic) -----------------
        const pThrust = page('pg-ac-thrust', 'SF-01-TL · Total loss of propulsive thrust',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[0].internalId] });
        pThrust.root = seal(gate('AND', 'Total loss of propulsive thrust', [
            gate('OR', 'Loss of the generation path', [
                be('Turbogenerator mechanical failure', 2.4e-5),
                be('Fuel supply interruption to the turbogenerator', 1.1e-5),
                be('Generator power electronics failure', 1.8e-5)
            ]),
            gate('OR', 'Loss of the stored-energy path', [
                be('Energy store internal fault', 4.0e-6, { repairModel: 'periodic', tau: 100, markovModelId: 'mkv-powertrain' }),
                be('Store contactor fails open', 6.5e-6),
                be('Store power electronics failure', 1.8e-5)
            ])
        ]));
        const vThrust = page('pg-ac-thrust-v', 'SF-01-TL · Total loss of propulsive thrust (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-thrust', linkedFhaIds: [acFhaData[0].internalId] });
        vThrust.root = seal(gate('AND', 'Total loss of propulsive thrust', [
            gate('OR', 'Loss of the generation path', [
                be('Turbogenerator mechanical failure', 2.1e-5),
                be('Fuel supply interruption to the turbogenerator', 9.0e-6),
                be('Generator power electronics failure', 1.5e-5)
            ]),
            gate('OR', 'Loss of the stored-energy path', [
                be('Energy store internal fault', 3.0e-6, { repairModel: 'periodic', tau: 100, markovModelId: 'mkv-powertrain' }),
                be('Store contactor fails open', 5.0e-6),
                be('Store power electronics failure', 1.4e-5)
            ])
        ]));

        // --- SF-03-TL : total loss of flight-path control -------------------
        const pFcs = page('pg-ac-fcs', 'SF-03-TL · Total loss of flight-path control',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[7].internalId] });
        pFcs.root = seal(gate('AND', 'Total loss of flight-path control', [
            gate('OR', 'Channel A unavailable', [
                be('Channel A computer failure', 3.2e-5, { dalOption: 'opt1' }),
                be('Channel A actuator failure', 2.0e-5),
                be('Channel A power loss', 1.5e-5)
            ], { dalOption: 'opt1' }),
            gate('OR', 'Channel B unavailable', [
                be('Channel B computer failure', 3.2e-5),
                be('Channel B actuator failure', 2.0e-5),
                be('Channel B power loss', 1.5e-5)
            ])
        ], { dalOption: 'opt1' }));
        const vFcs = page('pg-ac-fcs-v', 'SF-03-TL · Total loss of flight-path control (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-fcs', linkedFhaIds: [acFhaData[7].internalId] });
        vFcs.root = seal(gate('AND', 'Total loss of flight-path control', [
            gate('OR', 'Channel A unavailable', [
                be('Channel A computer failure', 2.8e-5), be('Channel A actuator failure', 1.7e-5), be('Channel A power loss', 1.2e-5)
            ]),
            gate('OR', 'Channel B unavailable', [
                be('Channel B computer failure', 2.8e-5), be('Channel B actuator failure', 1.7e-5), be('Channel B power loss', 1.2e-5)
            ])
        ]));

        // --- SF-04-TL : total loss of electrical power ----------------------
        const pElec = page('pg-ac-elec', 'SF-04-TL · Total loss of electrical power',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[10].internalId] });
        pElec.root = seal(gate('AND', 'Total loss of electrical power', [
            gate('OR', 'Channel 1 lost', [ be('Channel 1 generator failure', 4.0e-5), be('Channel 1 bus fault', 1.2e-5) ]),
            gate('OR', 'Channel 2 lost', [ be('Channel 2 generator failure', 4.0e-5), be('Channel 2 bus fault', 1.2e-5) ]),
            be('Standby battery unavailable', 9.0e-6, { repairModel: 'periodic', tau: 50 })
        ]));
        const vElec = page('pg-ac-elec-v', 'SF-04-TL · Total loss of electrical power (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-elec', linkedFhaIds: [acFhaData[10].internalId] });
        vElec.root = seal(gate('AND', 'Total loss of electrical power', [
            gate('OR', 'Channel 1 lost', [ be('Channel 1 generator failure', 3.4e-5), be('Channel 1 bus fault', 1.0e-5) ]),
            gate('OR', 'Channel 2 lost', [ be('Channel 2 generator failure', 3.4e-5), be('Channel 2 bus fault', 1.0e-5) ]),
            be('Standby battery unavailable', 7.5e-6, { repairModel: 'periodic', tau: 50 })
        ]));

        // --- SF-06-TL : loss of hull watertight integrity -------------------
        const pHull = page('pg-ac-hull', 'SF-06-TL · Loss of hull watertight integrity',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[14].internalId] });
        pHull.root = seal(gate('AND', 'Loss of hull watertight integrity', [
            gate('OR', 'Forward compartment flooded', [
                be('Forward compartment seal failure', 8.8e-6),
                be('Forward compartment hull breach', 3.0e-6)
            ]),
            gate('OR', 'Aft compartment flooded', [
                be('Aft compartment seal failure', 8.8e-6),
                be('Aft compartment hull breach', 3.0e-6)
            ]),
            be('Compartment water-level detection unavailable', 1.0e-5, { repairModel: 'periodic', tau: 100 })
        ]));
        const vHull = page('pg-ac-hull-v', 'SF-06-TL · Loss of hull watertight integrity (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-hull', linkedFhaIds: [acFhaData[14].internalId] });
        vHull.root = seal(gate('AND', 'Loss of hull watertight integrity', [
            gate('OR', 'Forward compartment flooded', [ be('Forward compartment seal failure', 7.0e-6), be('Forward compartment hull breach', 2.4e-6) ]),
            gate('OR', 'Aft compartment flooded', [ be('Aft compartment seal failure', 7.0e-6), be('Aft compartment hull breach', 2.4e-6) ]),
            be('Compartment water-level detection unavailable', 8.0e-6, { repairModel: 'periodic', tau: 100 })
        ]));

        // --- SF-05-M2 : undetected erroneous crew information ---------------
        const pDisp = page('pg-ac-disp', 'SF-05-M2 · Erroneous flight-crew information presented as valid',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[12].internalId] });
        pDisp.root = seal(gate('AND', 'Erroneous information presented as valid', [
            be('Air-data source produces erroneous output', 5.0e-5),
            be('Cross-comparison monitor fails to detect the disagreement', 4.0e-5, { repairModel: 'periodic', tau: 8 })
        ]));
        const vDisp = page('pg-ac-disp-v', 'SF-05-M2 · Erroneous flight-crew information (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-disp', linkedFhaIds: [acFhaData[12].internalId] });
        vDisp.root = seal(gate('AND', 'Erroneous information presented as valid', [
            be('Air-data source produces erroneous output', 4.2e-5),
            be('Cross-comparison monitor fails to detect the disagreement', 3.1e-5, { repairModel: 'periodic', tau: 8 })
        ]));

        // --- SF-02-TL : total loss of propulsion energy delivery -----------
        const pEnergy = page('pg-ac-energy', 'SF-02-TL · Total loss of propulsion energy delivery',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[4].internalId, acFhaData[5].internalId] });
        pEnergy.root = seal(gate('AND', 'Total loss of propulsion energy delivery', [
            gate('OR', 'Generation unavailable', [ be('Turbogenerator shutdown', 2.4e-5), be('Generator excitation failure', 1.0e-5) ]),
            gate('OR', 'Stored energy unavailable', [ be('Store isolation on fault', 8.0e-6, { markovModelId: 'mkv-powertrain' }), be('Store depleted below reserve', 4.0e-6) ])
        ]));
        const vEnergy = page('pg-ac-energy-v', 'SF-02-TL · Total loss of propulsion energy delivery (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-energy', linkedFhaIds: [acFhaData[4].internalId, acFhaData[5].internalId] });
        vEnergy.root = seal(gate('AND', 'Total loss of propulsion energy delivery', [
            gate('OR', 'Generation unavailable', [ be('Turbogenerator shutdown', 2.0e-5), be('Generator excitation failure', 8.2e-6) ]),
            gate('OR', 'Stored energy unavailable', [ be('Store isolation on fault', 6.4e-6, { markovModelId: 'mkv-powertrain' }), be('Store depleted below reserve', 3.2e-6) ])
        ]));

        // --- SF-01-TL2 / SF-01-PL / SF-01-M : the thrust family -------------
        const pThrustUndet = page('pg-ac-thrust-undet', 'SF-01-TL2 · Total loss of thrust, undetected',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[1].internalId, acFhaData[2].internalId, acFhaData[3].internalId,
                S('prop-l').fha[1].internalId, S('prop-r').fha[1].internalId] });
        pThrustUndet.root = seal(gate('AND', 'Thrust lost without annunciation', [
            be('Propulsion output falls below the commanded value', 6.0e-5),
            be('Thrust-mismatch monitor fails to annunciate', 3.5e-5, { repairModel: 'periodic', tau: 8 })
        ]));
        const vThrustUndet = page('pg-ac-thrust-undet-v', 'SF-01-TL2 · Total loss of thrust, undetected (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-thrust-undet', linkedFhaIds: [acFhaData[1].internalId, acFhaData[2].internalId, acFhaData[3].internalId,
                S('prop-l').fha[1].internalId, S('prop-r').fha[1].internalId] });
        vThrustUndet.root = seal(gate('AND', 'Thrust lost without annunciation', [
            be('Propulsion output falls below the commanded value', 5.1e-5),
            be('Thrust-mismatch monitor fails to annunciate', 2.8e-5, { repairModel: 'periodic', tau: 8 })
        ]));

        // --- SF-03-M2 / SF-03-PL : erroneous control response ---------------
        const pCtlErr = page('pg-ac-ctl-err', 'SF-03-M2 · Erroneous control response, unannunciated',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[9].internalId, acFhaData[8].internalId] });
        pCtlErr.root = seal(gate('AND', 'Erroneous control response, unannunciated', [
            be('Control channel produces an erroneous surface command', 4.5e-5),
            be('Cross-channel comparison fails to detect the error', 3.0e-5, { repairModel: 'periodic', tau: 8 })
        ]));
        const vCtlErr = page('pg-ac-ctl-err-v', 'SF-03-M2 · Erroneous control response (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-ctl-err', linkedFhaIds: [acFhaData[9].internalId, acFhaData[8].internalId] });
        vCtlErr.root = seal(gate('AND', 'Erroneous control response, unannunciated', [
            be('Control channel produces an erroneous surface command', 3.8e-5),
            be('Cross-channel comparison fails to detect the error', 2.4e-5, { repairModel: 'periodic', tau: 8 })
        ]));

        // --- the remaining Hazardous set, on compact trees -------------------
        const pEnergyEnv = page('pg-ac-energy-env', 'SF-02-M2 · Energy store outside limits, unannunciated',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[6].internalId, S('estore').fha[1].internalId] });
        pEnergyEnv.root = seal(gate('AND', 'Envelope excursion not annunciated', [
            be('Energy store exceeds its declared thermal envelope', 7.0e-5),
            be('Battery management monitoring unavailable', 2.5e-5, { repairModel: 'periodic', tau: 100 })
        ]));
        const vEnergyEnv = page('pg-ac-energy-env-v', 'SF-02-M2 · Energy store outside limits (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-energy-env', linkedFhaIds: [acFhaData[6].internalId, S('estore').fha[1].internalId] });
        vEnergyEnv.root = seal(gate('AND', 'Envelope excursion not annunciated', [
            be('Energy store exceeds its declared thermal envelope', 5.8e-5),
            be('Battery management monitoring unavailable', 2.0e-5, { repairModel: 'periodic', tau: 100 })
        ]));

        const pDispLoss = page('pg-ac-disp-loss', 'SF-05-TL · Total loss of flight-crew information',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[13].internalId] });
        pDispLoss.root = seal(gate('AND', 'Total loss of flight-crew information', [
            gate('OR', 'Primary display unavailable', [ be('Primary flight display failure', 5.5e-5), be('Display power loss', 2.0e-5) ]),
            be('Standby display unavailable', 3.0e-5, { repairModel: 'periodic', tau: 50 })
        ]));
        const vDispLoss = page('pg-ac-disp-loss-v', 'SF-05-TL · Total loss of flight-crew information (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-disp-loss', linkedFhaIds: [acFhaData[13].internalId] });
        vDispLoss.root = seal(gate('AND', 'Total loss of flight-crew information', [
            gate('OR', 'Primary display unavailable', [ be('Primary flight display failure', 4.6e-5), be('Display power loss', 1.7e-5) ]),
            be('Standby display unavailable', 2.4e-5, { repairModel: 'periodic', tau: 50 })
        ]));

        const pWater = page('pg-ac-water', 'SF-06-PL / SF-07-TL · Water operations',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[15].internalId, acFhaData[16].internalId, S('hull-a').fha[1].internalId] });
        pWater.root = seal(gate('OR', 'Loss of water handling capability', [
            gate('AND', 'Reduced watertight integrity', [
                be('Hull seal degraded beyond the inspection limit', 2.0e-5, { repairModel: 'periodic', tau: 100 }),
                be('Bilge pump unavailable', 1.5e-5)
            ]),
            gate('AND', 'Loss of water directional control', [
                be('Water rudder actuator failure', 3.0e-5),
                be('Water rudder linkage jam', 8.0e-6)
            ])
        ]));
        const vWater = page('pg-ac-water-v', 'SF-06-PL / SF-07-TL · Water operations (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-water', linkedFhaIds: [acFhaData[15].internalId, acFhaData[16].internalId, S('hull-a').fha[1].internalId] });
        vWater.root = seal(gate('OR', 'Loss of water handling capability', [
            gate('AND', 'Reduced watertight integrity', [ be('Hull seal degraded beyond the inspection limit', 1.6e-5, { repairModel: 'periodic', tau: 100 }), be('Bilge pump unavailable', 1.2e-5) ]),
            gate('AND', 'Loss of water directional control', [ be('Water rudder actuator failure', 2.5e-5), be('Water rudder linkage jam', 6.5e-6) ])
        ]));

        const pGear = page('pg-ac-gear', 'SF-08 · Landing gear configuration',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[17].internalId, acFhaData[18].internalId] });
        pGear.root = seal(gate('OR', 'Unsafe landing configuration', [
            gate('AND', 'Asymmetric gear position', [ be('Gear actuator failure, one side', 4.0e-5), be('Asymmetry monitor unavailable', 2.0e-5, { repairModel: 'periodic', tau: 50 }) ]),
            gate('AND', 'Erroneous gear indication', [ be('Position sensor set A erroneous', 3.5e-5), be('Position sensor set B erroneous', 3.5e-5) ])
        ]));
        const vGear = page('pg-ac-gear-v', 'SF-08 · Landing gear configuration (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-gear', linkedFhaIds: [acFhaData[17].internalId, acFhaData[18].internalId] });
        vGear.root = seal(gate('OR', 'Unsafe landing configuration', [
            gate('AND', 'Asymmetric gear position', [ be('Gear actuator failure, one side', 3.2e-5), be('Asymmetry monitor unavailable', 1.6e-5, { repairModel: 'periodic', tau: 50 }) ]),
            gate('AND', 'Erroneous gear indication', [ be('Position sensor set A erroneous', 2.8e-5), be('Position sensor set B erroneous', 2.8e-5) ])
        ]));

        const pFire = page('pg-ac-fire', 'SF-09-TL · Loss of fire and thermal detection',
            { treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [acFhaData[19].internalId] });
        pFire.root = seal(gate('AND', 'Fire or thermal event undetected', [
            be('Detection loop failure in the affected zone', 4.0e-5, { repairModel: 'periodic', tau: 50 }),
            be('Annunciation path unavailable', 1.8e-5)
        ]));
        const vFire = page('pg-ac-fire-v', 'SF-09-TL · Loss of fire and thermal detection (Verification)',
            { treeLevel: 'aircraft', mode: 'bottom-up', verifies: 'pg-ac-fire', linkedFhaIds: [acFhaData[19].internalId] });
        vFire.root = seal(gate('AND', 'Fire or thermal event undetected', [
            be('Detection loop failure in the affected zone', 3.3e-5, { repairModel: 'periodic', tau: 50 }),
            be('Annunciation path unavailable', 1.5e-5)
        ]));

        // --- SYSTEM-LEVEL allocation trees (the PSSA layer) -----------------
        // Each carries systemId, so the PSSA box sees its system covered, and
        // links to that system's own failure condition.
        const sysTree = (pid, name, sysId, fhaIid, root) => {
            const pg = page(pid, name, { treeLevel: 'system', mode: 'top-down', systemId: sysId, linkedFhaIds: [fhaIid] });
            pg.root = seal(root); return pg;
        };
        const sysMirror = (pid, name, sysId, srcId, fhaIid, root) => {
            const pg = page(pid, name, { treeLevel: 'system', mode: 'bottom-up', systemId: sysId, verifies: srcId, linkedFhaIds: [fhaIid] });
            pg.root = seal(root); return pg;
        };
        sysTree('pg-sys-prop', 'PRL-FC-01 · Loss of left propulsion unit output', 'prop-l', S('prop-l').fha[0].internalId,
            gate('OR', 'Left unit output lost', [ be('Left motor drive failure', 6.3e-6), be('Left inverter failure', 3.8e-6) ]));
        sysMirror('pg-sys-prop-v', 'PRL-FC-01 · Loss of left propulsion unit output (Verification)', 'prop-l', 'pg-sys-prop', S('prop-l').fha[0].internalId,
            gate('OR', 'Left unit output lost', [ be('Left motor drive failure', 5.0e-6), be('Left inverter failure', 3.0e-6) ]));
        sysTree('pg-sys-prop-r', 'PRR-FC-01 · Loss of right propulsion unit output', 'prop-r', S('prop-r').fha[0].internalId,
            gate('OR', 'Right unit output lost', [ be('Right motor drive failure', 6.3e-6), be('Right inverter failure', 3.8e-6) ]));
        sysMirror('pg-sys-prop-r-v', 'PRR-FC-01 · Loss of right propulsion unit output (Verification)', 'prop-r', 'pg-sys-prop-r', S('prop-r').fha[0].internalId,
            gate('OR', 'Right unit output lost', [ be('Right motor drive failure', 5.0e-6), be('Right inverter failure', 3.0e-6) ]));
        sysTree('pg-sys-energy', 'EST-FC-01 · Loss of energy delivery from the store', 'estore', S('estore').fha[0].internalId,
            gate('OR', 'Store delivery lost', [ be('Cell string open circuit', 7.5e-6, { markovModelId: 'mkv-powertrain' }), be('Store contactor fails open', 3.8e-6) ]));
        sysMirror('pg-sys-energy-v', 'EST-FC-01 · Loss of energy delivery (Verification)', 'estore', 'pg-sys-energy', S('estore').fha[0].internalId,
            gate('OR', 'Store delivery lost', [ be('Cell string open circuit', 6.0e-6, { markovModelId: 'mkv-powertrain' }), be('Store contactor fails open', 3.0e-6) ]));
        sysTree('pg-sys-egen', 'EGN-FC-01 · Loss of turbogenerator output', 'egen', S('egen').fha[0].internalId,
            gate('OR', 'Generation lost', [ be('Turbine mechanical failure', 7.5e-6), be('Generator excitation failure', 3.1e-6) ]));
        sysMirror('pg-sys-egen-v', 'EGN-FC-01 · Loss of turbogenerator output (Verification)', 'egen', 'pg-sys-egen', S('egen').fha[0].internalId,
            gate('OR', 'Generation lost', [ be('Turbine mechanical failure', 6.0e-6), be('Generator excitation failure', 2.5e-6) ]));
        sysTree('pg-sys-fcs', 'FCA-FC-01 · Loss of flight-control channel A', 'fcs-a', S('fcs-a').fha[0].internalId,
            gate('OR', 'Channel A lost', [ be('Channel A computer failure', 3.2e-5), be('Channel A actuator failure', 2.0e-5) ], { dalOption: 'opt1' }));
        sysMirror('pg-sys-fcs-v', 'FCA-FC-01 · Loss of flight-control channel A (Verification)', 'fcs-a', 'pg-sys-fcs', S('fcs-a').fha[0].internalId,
            gate('OR', 'Channel A lost', [ be('Channel A computer failure', 2.8e-5), be('Channel A actuator failure', 1.7e-5) ]));
        sysTree('pg-sys-fcs-err', 'FCA-FC-02 · Undetected erroneous channel A control response', 'fcs-a', S('fcs-a').fha[1].internalId,
            gate('AND', 'Erroneous response undetected', [ be('Channel produces an erroneous command', 4.5e-5), be('Cross-channel monitor unavailable', 3.0e-5, { repairModel: 'periodic', tau: 8 }) ]));
        sysMirror('pg-sys-fcs-err-v', 'FCA-FC-02 · Undetected erroneous control response (Verification)', 'fcs-a', 'pg-sys-fcs-err', S('fcs-a').fha[1].internalId,
            gate('AND', 'Erroneous response undetected', [ be('Channel produces an erroneous command', 3.8e-5), be('Cross-channel monitor unavailable', 2.4e-5, { repairModel: 'periodic', tau: 8 }) ]));
        sysTree('pg-sys-fcs-b', 'FCB-FC-01 · Loss of flight-control channel B', 'fcs-b', S('fcs-b').fha[0].internalId,
            gate('OR', 'Channel B lost', [ be('Channel B computer failure', 3.2e-5), be('Channel B actuator failure', 2.0e-5) ]));
        sysMirror('pg-sys-fcs-b-v', 'FCB-FC-01 · Loss of flight-control channel B (Verification)', 'fcs-b', 'pg-sys-fcs-b', S('fcs-b').fha[0].internalId,
            gate('OR', 'Channel B lost', [ be('Channel B computer failure', 2.8e-5), be('Channel B actuator failure', 1.7e-5) ]));
        sysTree('pg-sys-elec', 'EL1-FC-01 · Loss of channel 1 distribution', 'elec-1', S('elec-1').fha[0].internalId,
            gate('OR', 'Channel 1 lost', [ be('Channel 1 generation lost', 4.0e-5), be('Channel 1 bus fault', 1.2e-5) ]));
        sysMirror('pg-sys-elec-v', 'EL1-FC-01 · Loss of channel 1 distribution (Verification)', 'elec-1', 'pg-sys-elec', S('elec-1').fha[0].internalId,
            gate('OR', 'Channel 1 lost', [ be('Channel 1 generation lost', 3.4e-5), be('Channel 1 bus fault', 1.0e-5) ]));
        sysTree('pg-sys-elec-2', 'EL2-FC-01 · Loss of channel 2 distribution', 'elec-2', S('elec-2').fha[0].internalId,
            gate('OR', 'Channel 2 lost', [ be('Channel 2 generation lost', 4.0e-5), be('Channel 2 bus fault', 1.2e-5) ]));
        sysMirror('pg-sys-elec-2-v', 'EL2-FC-01 · Loss of channel 2 distribution (Verification)', 'elec-2', 'pg-sys-elec-2', S('elec-2').fha[0].internalId,
            gate('OR', 'Channel 2 lost', [ be('Channel 2 generation lost', 3.4e-5), be('Channel 2 bus fault', 1.0e-5) ]));
        sysTree('pg-sys-hull', 'HUF-FC-01 · Flooding of the forward hull compartment', 'hull-f', S('hull-f').fha[0].internalId,
            gate('OR', 'Forward compartment flooded', [ be('Forward compartment seal failure', 6.3e-6), be('Forward compartment hull breach', 2.5e-6) ]));
        sysMirror('pg-sys-hull-v', 'HUF-FC-01 · Flooding of the forward hull compartment (Verification)', 'hull-f', 'pg-sys-hull', S('hull-f').fha[0].internalId,
            gate('OR', 'Forward compartment flooded', [ be('Forward compartment seal failure', 5.0e-6), be('Forward compartment hull breach', 2.0e-6) ]));
        sysTree('pg-sys-hull-a', 'HUA-FC-01 · Flooding of the aft hull compartment', 'hull-a', S('hull-a').fha[0].internalId,
            gate('OR', 'Aft compartment flooded', [ be('Aft compartment seal failure', 6.3e-6), be('Aft compartment hull breach', 2.5e-6) ]));
        sysMirror('pg-sys-hull-a-v', 'HUA-FC-01 · Flooding of the aft hull compartment (Verification)', 'hull-a', 'pg-sys-hull-a', S('hull-a').fha[0].internalId,
            gate('OR', 'Aft compartment flooded', [ be('Aft compartment seal failure', 5.0e-6), be('Aft compartment hull breach', 2.0e-6) ]));
        sysTree('pg-sys-disp', 'DPP-FC-01 · Erroneous attitude or air data presented as valid', 'disp-p', S('disp-p').fha[0].internalId,
            gate('AND', 'Erroneous data presented as valid', [ be('Air data module erroneous', 5.0e-5), be('Cross-compare monitor unavailable', 4.0e-5, { repairModel: 'periodic', tau: 8 }) ]));
        sysMirror('pg-sys-disp-v', 'DPP-FC-01 · Erroneous attitude or air data (Verification)', 'disp-p', 'pg-sys-disp', S('disp-p').fha[0].internalId,
            gate('AND', 'Erroneous data presented as valid', [ be('Air data module erroneous', 4.2e-5), be('Cross-compare monitor unavailable', 3.1e-5, { repairModel: 'periodic', tau: 8 }) ]));
        sysTree('pg-sys-disp-s', 'DPS-FC-01 · Loss of the standby display', 'disp-s', S('disp-s').fha[0].internalId,
            gate('OR', 'Standby display lost', [ be('Standby display failure', 3.0e-5), be('Standby power loss', 1.2e-5, { repairModel: 'periodic', tau: 8 }) ]));
        sysMirror('pg-sys-disp-s-v', 'DPS-FC-01 · Loss of the standby display (Verification)', 'disp-s', 'pg-sys-disp-s', S('disp-s').fha[0].internalId,
            gate('OR', 'Standby display lost', [ be('Standby display failure', 2.4e-5), be('Standby power loss', 9.5e-6, { repairModel: 'periodic', tau: 8 }) ]));
        sysTree('pg-sys-gear', 'LG-FC-01 · Erroneous gear-position indication', 'gear', S('gear').fha[0].internalId,
            gate('AND', 'Both sensing means erroneous', [ be('Sensor set A erroneous', 3.5e-5), be('Sensor set B erroneous', 3.5e-5) ]));
        sysMirror('pg-sys-gear-v', 'LG-FC-01 · Erroneous gear-position indication (Verification)', 'gear', 'pg-sys-gear', S('gear').fha[0].internalId,
            gate('AND', 'Both sensing means erroneous', [ be('Sensor set A erroneous', 2.9e-5), be('Sensor set B erroneous', 2.9e-5) ]));

        // --------------------------------------------------------------------
        // WHAT INV-03 ACTUALLY COMPARES — measured on the live build, not assumed.
        //
        // An earlier revision of this demo converted every allocation leaf from λ
        // to a probability budget with a 25% margin, on the theory that INV-03
        // rolls both trees up and compares them. It does not, and the transform
        // changed nothing: an ALLOCATION page's root probability is the SAFETY
        // TARGET derived from the linked failure condition's severity over the
        // mission (Catastrophic → 1.0E-08/FH × 1.6 h = 1.6E-08 at Class III), and
        // the mirror's root is the as-built rollup. INV-03 therefore asks the SSA
        // question — does the achieved figure meet the target — and the twelve
        // failures it reported were real: latent legs carrying 400–600 h test
        // intervals dominate a rollup at λ·τ/2, which is orders of magnitude
        // above a Catastrophic budget.
        //
        // So the fix is engineering, not arithmetic: continuously-running
        // comparison monitors are proved by the daily BITE (τ = 8 h) rather than
        // by a 400 h inspection; scheduled-test items sit at 50–100 h, inside
        // their CCMR not-to-exceed bounds; and hull seal degradation is annunciated
        // by the water-level system in service, so the periodic model belongs on
        // the DETECTION leg rather than on the flooding event itself.
        // --------------------------------------------------------------------

        // ====================================================================
        // ITEMS / RESOURCES / ROUTING
        // ====================================================================
        let _it = 4000;
        const IT = (itemId, name, type, dal, owner, desc, traceIds) => ({
            internalId: _it++, itemId, name, type, dal, daType: 'IDAL',
            owningSystemId: owner, description: desc, traceIds: traceIds || []
        });
        const itemsData = [
            IT('ITM-001', 'Left propulsion control unit', 'LRU', 'B', 'prop-l', 'Left motor drive and control computer.', ['PRL-01']),
            IT('ITM-002', 'Right propulsion control unit', 'LRU', 'B', 'prop-r', 'Right motor drive and control computer, dissimilar to the left.', ['PRR-01']),
            IT('ITM-003', 'Turbogenerator', 'LRU', 'C', 'egen', 'Turbine-driven generator feeding propulsion bus 2.', ['EGN-01']),
            IT('ITM-004', 'High-voltage energy store', 'LRU', 'C', 'estore', 'Modular high-voltage battery feeding propulsion bus 1.', ['EST-01']),
            IT('ITM-005', 'Battery management unit', 'LRU', 'C', 'estore', 'Monitors cell state and enforces the declared envelope.', ['EST-02']),
            IT('ITM-006', 'Flight control computer A', 'LRU', 'B', 'fcs-a', 'Channel A flight-control computer.', ['FCA-01']),
            IT('ITM-007', 'Flight control computer B', 'LRU', 'B', 'fcs-b', 'Channel B flight-control computer, dissimilar to A.', ['FCB-01']),
            IT('ITM-008', 'Generator control unit 1', 'LRU', 'B', 'elec-1', 'Channel 1 electrical generation control.', ['EL1-01']),
            IT('ITM-009', 'Generator control unit 2', 'LRU', 'B', 'elec-2', 'Channel 2 electrical generation control.', ['EL2-01']),
            IT('ITM-010', 'Standby battery', 'LRU', 'B', 'elec-2', 'Independent standby power for the standby display.', ['EL2-01']),
            IT('ITM-011', 'Primary flight display', 'LRU', 'B', 'disp-p', 'Primary attitude and air-data display.', ['DPP-01']),
            IT('ITM-012', 'Air data module', 'LRU', 'B', 'disp-p', 'Air-data sensing and processing.', ['DPP-01']),
            IT('ITM-016', 'Standby display', 'LRU', 'B', 'disp-s', 'Standby attitude and air-data display on independent power.', ['DPS-01']),
            IT('ITM-013', 'Hull bilge pump, forward', 'LRU', 'C', 'hull-f', 'Removes water ingress from the forward compartment.', ['HUF-01']),
            IT('ITM-014', 'Water rudder actuator', 'LRU', 'C', 'hull-a', 'Positions the water rudder for directional control.', ['HUA-02']),
            IT('ITM-015', 'Gear position sensor set', 'LRU', 'C', 'gear', 'Two independent gear-position sensing means.', ['LG-02'])
        ];
        let _rs = 4500;
        // Resources are the CROSS-SYSTEM dependency the cascade model walks: a
        // provider going down takes the resource, and the resource takes every
        // consumer. There is therefore no such thing here as a single shared
        // bus feeding both channels — that would be the common-cause the
        // architecture exists to avoid, and the graph would show it as one.
        const resourcesData = [
            { internalId: _rs++, resId: 'RES-HV1', name: 'High-voltage bus 1 (store → left unit)', type: 'Electrical', providedBy: ['estore'], consumedBy: [], consumedBySystems: ['prop-l'] },
            { internalId: _rs++, resId: 'RES-HV2', name: 'High-voltage bus 2 (turbogenerator → right unit)', type: 'Electrical', providedBy: ['egen'], consumedBy: [], consumedBySystems: ['prop-r'] },
            { internalId: _rs++, resId: 'RES-28V1', name: '28 V DC channel 1', type: 'Electrical', providedBy: ['elec-1'], consumedBy: [], consumedBySystems: ['fcs-a', 'disp-p'] },
            { internalId: _rs++, resId: 'RES-28V2', name: '28 V DC channel 2', type: 'Electrical', providedBy: ['elec-2'], consumedBy: [], consumedBySystems: ['fcs-b', 'disp-s'] },
            { internalId: _rs++, resId: 'RES-COOL', name: 'Turbogenerator cooling loop', type: 'Thermal', providedBy: ['egen'], consumedBy: [], consumedBySystems: ['prop-r'] }
        ];
        let _rt = 4600;
        // Routing is what resolves a zone to a SYSTEM precisely. Housing an
        // aircraft function in a zone is ambiguous once a function is owned by
        // two channels — the zone holds one channel's equipment, not both — so
        // the programme routes the ITEMS, which carry a single owning system.
        const routingData = [
            { internalId: _rt++, routingId: 'RT-01', name: 'HV bus 1 — store to left unit', kind: 'Electrical', desc: 'High-voltage feed from the energy store to the left propulsion unit.', routesThroughZones: ['Z-30', 'Z-45'], carriesFunctions: [], carriesItems: ['ITM-004', 'ITM-005', 'ITM-001'] },
            { internalId: _rt++, routingId: 'RT-02', name: 'HV bus 2 — turbogenerator to right unit', kind: 'Electrical', desc: 'High-voltage feed from the turbogenerator to the right propulsion unit, separated from RT-01.', routesThroughZones: ['Z-40', 'Z-46'], carriesFunctions: [], carriesItems: ['ITM-003', 'ITM-002'] },
            { internalId: _rt++, routingId: 'RT-03', name: 'Channel A control harness', kind: 'Electrical', desc: 'Channel A flight-control signaling and power, with the primary display.', routesThroughZones: ['Z-10', 'Z-20'], carriesFunctions: [], carriesItems: ['ITM-006', 'ITM-008', 'ITM-011', 'ITM-012'] },
            { internalId: _rt++, routingId: 'RT-04', name: 'Channel B control harness', kind: 'Electrical', desc: 'Channel B flight-control signaling and power, with the standby display; separated from RT-03.', routesThroughZones: ['Z-11', 'Z-21'], carriesFunctions: [], carriesItems: ['ITM-007', 'ITM-009', 'ITM-010', 'ITM-016'] },
            { internalId: _rt++, routingId: 'RT-05', name: 'Forward bilge run', kind: 'Mechanical', desc: 'Bilge suction and discharge for the forward compartment only.', routesThroughZones: ['Z-50'], carriesFunctions: [], carriesItems: ['ITM-013'] },
            { internalId: _rt++, routingId: 'RT-06', name: 'Water rudder control run', kind: 'Mechanical', desc: 'Water-rudder control run, aft of the watertight bulkhead.', routesThroughZones: ['Z-51'], carriesFunctions: [], carriesItems: ['ITM-014'] }
        ];

        // ====================================================================
        // CCA — ZSA / PRA / CMA
        // ====================================================================
        let _z = 5000;
        const Z = (zoneId, desc, equip, severity, interference, mitigation, housed) => ({
            internalId: _z++, zoneId, desc, equip, severity, interference, mitigation, housedFunctions: housed || []
        });
        // Ten zones, paired left/right and forward/aft. The separation claim is
        // testable rather than asserted: no zone below holds more than one
        // member of any minimum-acceptable-configuration clause, which is what
        // MC-04 sweeps for.
        const zsaData = [
            Z('Z-10', 'Forward flight-deck bay, left', 'Flight control computer A, primary flight display, GCU 1 feed', 'Catastrophic', 'Channel A equipment and its harness share this bay.', 'Channel B equipment is installed in the opposite bay.', []),
            Z('Z-11', 'Forward flight-deck bay, right', 'Flight control computer B, standby display, GCU 2 feed', 'Catastrophic', 'Channel B equipment and its harness share this bay.', 'Channel A equipment is installed in the opposite bay.', []),
            Z('Z-20', 'Left wing root equipment bay', 'Generator control unit 1', 'Hazardous', 'Adjacent to the left nacelle fire zone.', 'Firewall between the nacelle and the equipment bay.', []),
            Z('Z-21', 'Right wing root equipment bay', 'Generator control unit 2', 'Hazardous', 'Adjacent to the right nacelle fire zone.', 'Firewall between the nacelle and the equipment bay.', []),
            Z('Z-30', 'Energy store compartment', 'High-voltage energy store, battery management unit', 'Catastrophic', 'High stored energy; thermal-runaway hazard to adjacent structure.', 'Dedicated enclosure with thermal containment and venting overboard.', []),
            Z('Z-40', 'Turbogenerator bay', 'Turbogenerator and its power electronics', 'Catastrophic', 'Rotating machinery and high-voltage distribution in one bay.', 'Rotor-burst shielding; the stored-energy path is routed clear of the burst zone.', []),
            Z('Z-45', 'Left nacelle', 'Left motor, inverter and propeller', 'Hazardous', 'Rotating machinery and high-voltage conversion.', 'The right unit is installed in the opposite nacelle on a separate bus.', []),
            Z('Z-46', 'Right nacelle', 'Right motor, inverter and propeller', 'Hazardous', 'Rotating machinery and high-voltage conversion.', 'The left unit is installed in the opposite nacelle on a separate bus.', []),
            Z('Z-50', 'Hull compartment, forward', 'Bilge pump, hull seals', 'Catastrophic', 'Water ingress path in a flight-critical buoyancy compartment.', 'Watertight bulkhead to the aft compartment; positive buoyancy retained on either compartment alone.', []),
            Z('Z-51', 'Hull compartment, aft', 'Water rudder actuator, hull seals', 'Catastrophic', 'Water ingress path in a flight-critical buoyancy compartment.', 'Watertight bulkhead to the forward compartment; positive buoyancy retained on either compartment alone.', ['SF-07'])
        ];

        // Six more zones. The ten above covered the channels and the powertrain;
        // these are the rest of the aircraft, and two of them carry the events
        // that a coastal amphibian is actually most exposed to.
        zsaData.push(
            Z('Z-60', 'Forward avionics bay', 'Air data modules, radio and navigation set, transponder', 'Hazardous', 'Both air-data modules sit in one bay behind a single access panel.', 'Cross-comparison is the mitigation, and it is annunciated; physical separation is not claimed.', []),
            Z('Z-61', 'Cabin and occupant volume', 'Cabin lighting, occupant restraints, emergency exits, cabin wiring run', 'Hazardous', 'The cabin wiring run passes directly above the energy-store enclosure vent path.', 'Vent path redirected outboard of the run; run relocated at the next structural revision.', []),
            Z('Z-62', 'Empennage and control runs', 'Elevator and rudder runs, trim actuator, static ports', 'Catastrophic', 'Both control channels converge before entering the empennage.', 'Convergence length limited and shielded; the length is the residual in CMA-07.', []),
            Z('Z-63', 'Left wing box and float strut', 'Left fuel cell, left float attachment, aileron run, position light', 'Hazardous', 'Fuel cell and flight-control run share the wing box.', 'Run sealed and drained; no electrical connector inside the cell bay.', []),
            Z('Z-64', 'Right wing box and float strut', 'Right fuel cell, right float attachment, aileron run, position light', 'Hazardous', 'Fuel cell and flight-control run share the wing box.', 'Run sealed and drained; no electrical connector inside the cell bay.', []),
            Z('Z-65', 'Energy-store vent path and overboard duct', 'Vent duct, burst disc, thermal sensing', 'Catastrophic', 'The vent duct runs through the cabin volume before exiting overboard.', 'Duct rated for the vent case along its whole length; thermal sensing at the cabin penetration.', [])
        );

        let _p = 5100;
        const P = (praId, threat, desc, systems, csfl, mitigation, zones) => ({
            internalId: _p++, praId, threat, desc, systems, csfl, mitigation, affectedZones: zones || []
        });
        const praData = [
            P('PRA-01', 'Bird strike', 'Bird strike during the water take-off run or low-level coastal cruise.', ['prop-l', 'prop-r', 'disp-p'], 'Loss of thrust on one side, or of display function.', 'Windshield and inlet design to the declared bird-strike case.', ['Z-45', 'Z-46']),
            P('PRA-02', 'Rotor burst', 'Uncontained turbogenerator rotor failure.', ['egen', 'prop-r', 'elec-2'], 'Damage to adjacent HV distribution and control harnesses.', 'The rotor-burst zone is kept clear of the stored-energy path and of both control channels.', ['Z-40']),
            P('PRA-03', 'Energy-store thermal runaway', 'Thermal runaway propagating from a single energy-store module.', ['estore', 'prop-l'], 'Loss of the stored-energy path and a fire hazard to adjacent structure.', 'Module-level containment, venting overboard, and detection per REQ-AC-013.', ['Z-30']),
            P('PRA-04', 'Water ingress', 'Water ingress through a degraded hull seal during water operations.', ['hull-f', 'hull-a'], 'Progressive flooding of a buoyancy compartment.', 'Compartmentation per ASM-AC-009 and the seal inspection in REQ-AC-014.', ['Z-50', 'Z-51']),
            P('PRA-05', 'Salt-fog corrosion', 'Corrosion of electrical connectors in a marine operating environment.', ['elec-1', 'elec-2', 'fcs-a', 'fcs-b'], 'Common degradation of both channels over time.', 'Composite structure, sealed connectors and the corrosion inspection program.', ['Z-20', 'Z-21']),
            P('PRA-06', 'Lightning strike', 'Lightning attachment during coastal operations.', ['elec-1', 'elec-2', 'fcs-a', 'fcs-b', 'disp-p'], 'Transient upset of both control channels.', 'Bonding and transient protection to the declared lightning environment.', ['Z-10', 'Z-11']),
            P('PRA-07', 'Hail and heavy precipitation', 'Hail encounter in a coastal convective environment.', ['prop-l', 'prop-r', 'disp-p'], 'Inlet and air-data probe damage.', 'Probe heating and inlet protection.', ['Z-45', 'Z-46']),
            P('PRA-08', 'High sea state', 'Water landing outside the declared sea state.', ['hull-f', 'hull-a'], 'Hull loads beyond the certified envelope.', 'Operating limitation per ASM-AC-010, published in the AFM.', ['Z-50', 'Z-51'])
        ];

        // The App L.1.3 entries the catalogue could not offer before today, in
        // the form an amphibian meets them.
        praData.push(
            P('PRA-09', 'Fuel tank or line leakage', 'Escape of fuel from a wing cell, coupling or the turbogenerator feed line.', ['egen', 'elec-1', 'elec-2'], 'Flammable fluid in a bay containing a flight-control run and an electrical connector.', 'Wing box declared a flammable-fluid leakage zone with drainage and ventilation; no connector inside the cell bay.', ['Z-63', 'Z-64', 'Z-40']),
            P('PRA-10', 'Wheel flange or hub fragment release', 'Liberation of a metallic wheel flange or hub fragment on a wheel-plane trajectory, distinct from tire burst.', ['gear', 'hull-f'], 'Amphibious gear fragment into the hull pressure and buoyancy boundary.', 'Wheel-plane fragment envelope applied and cleared of the hull boundary; fuse-plug behavior demonstrated.', ['Z-50']),
            P('PRA-11', 'Hazardous chemical container rupture', 'Rupture of a fire-extinguishing container or of the emergency flotation inflation bottle.', ['hull-a', 'gear'], 'Pressure release in the aft compartment, which is also a buoyancy compartment.', 'Bottle relief direction fixed and piped; the relief path assessed as part of the aft compartment.', ['Z-51']),
            P('PRA-12', 'High-pressure duct rupture', 'Failure of the turbogenerator bleed or cooling duct into the powertrain bay.', ['egen', 'prop-r'], 'Sustained heating of the high-voltage bus and its harness, qualified for a far lower environment.', 'Bay relief sized for the burst case; impingement envelope cleared of the HV run; overheat detection independent of the duct.', ['Z-40', 'Z-46'])
        );

        let _c = 5200;
        const CM = (cmaId, subject, claim, findings, mitigation, status, gates) => ({
            internalId: _c++, cmaId, subject, claim, modes: [], linkedGateIds: gates || [],
            findings, mitigation, status, scope: 'aircraft', owningSystemId: ''
        });
        const cmaData = [
            CM('CMA-01', 'Flight-control channel independence', 'Channels A and B are independent for both failure and error.', 'Dissimilar hardware and software, separate power and separate routing zones confirmed.', 'Independence substantiated; DAL reduction accepted.', 'Closed — Accepted', ['pg-ac-fcs:' + pFcs.root.id]),
            CM('CMA-02', 'Electrical channel independence', 'Distribution channels 1 and 2 are independent.', 'Separate generation, separate bus bars, separate wing-root bays.', 'Independence substantiated.', 'Closed — Accepted', []),
            CM('CMA-03', 'Shared powertrain cooling loop', 'The generation and stored-energy paths are independent.', 'Both paths share the powertrain cooling loop — a common resource that can defeat the claim.', 'Cooling loop failure modeled explicitly as a common-cause contributor; independence claim narrowed.', 'Mitigated', []),
            CM('CMA-04', 'Marine corrosion as a common degradation mechanism', 'Redundant channels degrade independently over time.', 'Salt-fog exposure acts on both channels simultaneously; independence is not time-invariant.', 'Corrosion inspection program applied to both channels on staggered intervals.', 'Mitigated', []),
            CM('CMA-05', 'Common maintenance error across channels', 'Maintenance error does not affect both control channels.', 'Both channels are serviced at the same scheduled visit by the same crew.', 'Staggered maintenance and independent post-maintenance checks required.', 'Open', []),
            CM('CMA-06', 'Shared air-data sensing', 'Displayed air data is cross-compared between independent sources.', 'Both sources sit in the same forward fuselage region and share the probe-heat supply.', 'Probe-heat supply split across both electrical channels.', 'Closed — Accepted', [])
        ];

        // The MAC model states five pair claims. Each one gets a row, because a
        // clause is a claim and a claim that nobody examined is not evidence.
        cmaData.push(
            CM('CMA-07', 'Control-run convergence in the empennage', 'Channels A and B remain separated all the way to the surfaces.', 'Both runs converge before entering the empennage; the separation claim holds to Z-62 and not beyond it.', 'Convergence length limited and shielded; residual accepted only for the length that cannot be separated.', 'Mitigated', []),
            CM('CMA-08', 'Propulsion unit commonality', 'The left and right propulsion units fail independently.', 'Same motor and inverter part numbers from one production lot, serviced at the same visit.', 'Staggered replacement across the two sides; a lot-commonality factor retained in the quantitative model.', 'Mitigated', []),
            CM('CMA-09', 'Energy-store vent path through the occupant volume', 'A store thermal event does not reach the cabin.', 'The vent duct crosses the cabin volume before exiting overboard, and the cabin wiring run sits above the enclosure.', 'Duct rated for the vent case along its whole length; wiring relocation scheduled at the next structural revision.', 'Open', []),
            CM('CMA-10', 'Air-data source separation', 'The two air-data sources fail independently.', 'Both modules sit in one avionics bay behind a single access panel; separation is not claimed, only cross-comparison.', 'Cross-comparison annunciated within 1 s; physical separation to be assessed at the next bay layout revision.', 'Open', []),
            CM('CMA-11', 'Common maintenance error across the hull compartments', 'Compartment seal maintenance error affects one compartment only.', 'Both compartments are sealed in one task by one technician against one datum, which is the same shape as the flight-control finding in CMA-05.', 'Independent post-task verification, and a water-level check at the first water taxi.', 'Mitigated', [])
        );


        // ====================================================================
        // FMEA — feeding the FMES rollup and the trees from the bottom up
        // ====================================================================
        let _fm = 5300;
        const FM = (fmeaId, owner, part, mode, local, next, end, detection, severity, comp) => ({
            // These are piece-part (Table J2) rows. HISTORY: until 5 Aug 2026,
            // _pruneFmeaToPerSystem() deleted every hand-authored FUNCTIONAL row
            // on load — which is how this demo lost all twelve of its original
            // J1 rows on its first live load, and why they were re-authored as
            // piece-part. The prune was fixed 5 Aug (functional rows persist);
            // these stay piece-part because that is what they now model.
            internalId: _fm++, fmeaType: 'piece-part', scope: 'system', owningSystemId: owner,
            fmeaId, part, mode, localEffect: local, nextEffect: next, endEffect: end,
            detection, severity, compensating: comp, remarks: '', beId: '', parentLibKey: '',
            rate: 0, time: 0, prob: 0
        });
        const fmeaData = [
            FM('FMEA-001', 'prop-l', 'Left propulsion control unit', 'Loss of output', 'Channel A thrust command lost', 'Thrust follows channel B', 'No aircraft-level effect', 'Annunciated', 'Minor', 'Channel B assumes control'),
            FM('FMEA-002', 'prop-l', 'Left propulsion control unit', 'Erroneous output', 'Thrust command inconsistent with lever position', 'Mismatch monitor trips', 'Thrust excursion if undetected', 'Cross-compare monitor', 'Hazardous', 'Mismatch annunciation per REQ-PRL-002'),
            FM('FMEA-003', 'egen', 'Turbogenerator', 'Loss of output', 'Generation path unavailable', 'Propulsion carried by the energy store', 'Reduced energy margin', 'Annunciated', 'Hazardous', 'Store carries the load to the declared reserve'),
            FM('FMEA-004', 'estore', 'High-voltage energy store', 'Internal cell fault', 'Reduced store capacity', 'Energy margin reduced', 'Diversion may be required', 'BMS annunciation', 'Major', 'BMS isolates the affected module'),
            FM('FMEA-005', 'estore', 'High-voltage energy store', 'Thermal runaway', 'Module thermal event', 'Containment enclosure loaded', 'Fire hazard to adjacent structure', 'Thermal detection', 'Catastrophic', 'Containment and overboard venting per ASM-AC-012'),
            FM('FMEA-006', 'estore', 'Battery management unit', 'Loss of monitoring', 'Store state not observed', 'Envelope excursion undetected', 'SF-02-M2 case', 'Latent — periodic test', 'Hazardous', 'Cell-balance inspection per REQ-EST-003'),
            FM('FMEA-007', 'fcs-a', 'Flight control computer A', 'Loss of output', 'Channel A unavailable', 'Channel B carries control', 'No aircraft-level effect', 'Annunciated', 'Minor', 'Channel B assumes control'),
            FM('FMEA-008', 'fcs-b', 'Flight control computer B', 'Loss of output', 'Channel B unavailable', 'Channel A carries control', 'No aircraft-level effect', 'Annunciated', 'Minor', 'Channel A assumes control'),
            FM('FMEA-009', 'elec-1', 'Generator control unit 1', 'Loss of regulation', 'Channel 1 power quality degraded', 'Loads transfer to channel 2', 'Partial loss of electrical power', 'Annunciated', 'Major', 'Automatic transfer to channel 2'),
            FM('FMEA-010', 'disp-p', 'Air data module', 'Erroneous output', 'Air data incorrect', 'Cross-compare monitor trips', 'SF-05-M2 case if the monitor also fails', 'Cross-compare monitor', 'Catastrophic', 'Disagreement annunciation per REQ-DPP-001'),
            FM('FMEA-011', 'hull-f', 'Hull seal, forward compartment', 'Degradation', 'Water ingress at low rate', 'Bilge pump holds the level', 'Reduced watertight integrity', 'Latent — periodic inspection', 'Hazardous', 'Seal inspection per REQ-HUF-002'),
            FM('FMEA-012', 'gear', 'Gear position sensor set', 'Erroneous indication', 'Gear position misreported', 'Second sensing means disagrees', 'Configuration mismatch if both agree wrongly', 'Cross-compare', 'Hazardous', 'Two independent means per REQ-LG-001')
        ];

        // ====================================================================
        // PROJECT CONFIG — certification basis, MBSA model, Markov model,
        // programme scope. This is what makes it an end-to-end PROGRAMME
        // rather than a set of analyses.
        // ====================================================================
        const projectConfig = {
            regulation: 'Part 23',
            // Hybrid-electric is outside ASTM F3230 Table 3 (its note B): Assessment Level III
            // is recorded as the level agreed with the authority (p23_assessment_level.js).
            part23Class: 'III', part23CertLevel: '3', part23Propulsion: 'other', part23ManualLevel: 'III',
            missionDuration: 1.6,
            override: null, piQ: 1, piE: 1,
            libraryStandard: 'MIL-HDBK-217F', libraryEnv: 'AIC', libraryQuality: 'COMMERCIAL',
            useStressPrediction: false, operatingTempC: 40, activationEnergyEv: 0.7, customLibrary: [],
            aiSettings: {},

            // --- Markov: the hybrid powertrain. Two dissimilar energy paths
            // with a restoration path — a single λ cannot express it.
            markovModels: [{
                id: 'mkv-powertrain',
                name: 'Hybrid powertrain — dual energy path',
                states: [
                    { name: 'Both paths available', isFailed: false },
                    { name: 'Generation path only', isFailed: false },
                    { name: 'Store path only', isFailed: false },
                    { name: 'No propulsion energy', isFailed: true }
                ],
                transitions: [
                    { from: 'Both paths available', to: 'Generation path only', rate: 3.3e-5 },
                    { from: 'Both paths available', to: 'Store path only', rate: 5.3e-5 },
                    { from: 'Generation path only', to: 'No propulsion energy', rate: 5.3e-5 },
                    { from: 'Store path only', to: 'No propulsion energy', rate: 3.3e-5 },
                    { from: 'Generation path only', to: 'Both paths available', rate: 2.0e-3 },
                    { from: 'Store path only', to: 'Both paths available', rate: 2.0e-3 }
                ]
            }],

            // --- MBSA: the minimum acceptable configuration model.
            // Clause members are SYSTEM ids — INV-16 sweeps them against the live
            // system list, and item ids do not resolve there.
            macModels: [
                { id: 'mac-01', subId: 'SF-03', phase: 'all',
                  clauses: [{ min: 1, of: ['fcs-a', 'fcs-b'] }],
                  substantiation: { kind: 'sdd', ref: 'HA10-SDD-FCS-001' } },
                { id: 'mac-02', subId: 'SF-04', phase: 'all',
                  clauses: [{ min: 1, of: ['elec-1', 'elec-2'] }],
                  substantiation: { kind: 'sdd', ref: 'HA10-SDD-ELEC-001' } },
                { id: 'mac-03', subId: 'SF-01', phase: 'all',
                  clauses: [{ min: 1, of: ['prop-l', 'prop-r'] }, { min: 1, of: ['estore', 'egen'] }],
                  substantiation: { kind: 'sdd', ref: 'HA10-SDD-PROP-001' } },
                { id: 'mac-04', subId: 'SF-05', phase: 'all',
                  clauses: [{ min: 1, of: ['disp-p', 'disp-s'] }],
                  substantiation: { kind: 'sdd', ref: 'HA10-SDD-DISP-001' } },
                { id: 'mac-05', subId: 'SF-06', phase: 'Landing',
                  clauses: [{ min: 1, of: ['hull-f', 'hull-a'] }],
                  substantiation: { kind: 'assumed', ref: 'Pending hull SDD issue' } },
                { id: 'mac-06', subId: 'SF-02', phase: 'all',
                  clauses: [{ min: 1, of: ['estore', 'egen'] }],
                  substantiation: { kind: 'sdd', ref: 'HA10-SDD-ENERGY-001' } },
                { id: 'mac-07', subId: 'SF-08', phase: 'Landing',
                  clauses: [{ min: 1, of: ['gear'] }],
                  substantiation: { kind: 'sdd', ref: 'HA10-SDD-GEAR-001' } }
            ],

            coffe: { verdicts: {} },
            interdep: { cells: {}, cra: {} },
            ipDispositions: {},
            interfaces: [
                { id: 'IF-1', fromSystemId: 'estore', toSystemId: 'prop-l', kind: 'resource', direction: 'a_to_b', medium: 'High-voltage DC bus 1', icdRef: 'HA10-ICD-001' },
                { id: 'IF-2', fromSystemId: 'egen', toSystemId: 'prop-r', kind: 'resource', direction: 'a_to_b', medium: 'High-voltage DC bus 2', icdRef: 'HA10-ICD-004' },
                { id: 'IF-3', fromSystemId: 'disp-p', toSystemId: 'fcs-a', kind: 'functional', direction: 'bidirectional', medium: 'Air data and attitude (ARINC 429)', icdRef: 'HA10-ICD-002' },
                { id: 'IF-4', fromSystemId: 'elec-1', toSystemId: 'fcs-a', kind: 'resource', direction: 'a_to_b', medium: '28 V DC channel 1 power', icdRef: 'HA10-ICD-003' }
            ],
            ram: { tasks: [], spares: [], alloc: [], msg3: [] },
            relAnalytics: {}, rbdMc: {}, swrel: {}, sneak: {}
        };

        // ====================================================================
        // REVIEW APPROVALS — the programme has been reviewed, not just drawn.
        // ====================================================================
        const reviewApprovalsData = [];
        const approve = (kind, iid, systemId, by, daysAgo) => reviewApprovalsData.push({
            kind, id: iid, systemId: systemId || null, approvedBy: by,
            approvedAt: new Date(Date.parse(NOW) - daysAgo * 86400000).toISOString(), note: ''
        });
        acFhaData.forEach(f => approve('acFha', f.internalId, null, 'Safety Lab Aero', 8));
        acReqData.forEach(r => { if (r.verifStatus === 'Passed') approve('acReq', r.internalId, null, 'Safety Lab Aero', 6); });
        systemsData.forEach(s => {
            (s.fha || []).forEach(f => approve('sysFha', f.internalId, s.id, 'Safety Lab Aero', 7));
            (s.req || []).forEach(r => { if (r.verifStatus === 'Passed') approve('sysReq', r.internalId, s.id, 'Safety Lab Aero', 5); });
        });
        pages.forEach(p => approve('ftaPage', p.id, p.systemId || null, 'Safety Lab Aero', 4));
        praData.forEach(r => approve('pra', r.internalId, null, 'Safety Lab Aero', 6));
        zsaData.forEach(r => approve('zsa', r.internalId, null, 'Safety Lab Aero', 6));
        cmaData.forEach(r => { if (r.status !== 'Open') approve('cma', r.internalId, null, 'Safety Lab Aero', 3); });
        fmeaData.forEach(r => approve('fmea', r.internalId, r.owningSystemId, 'Safety Lab Aero', 2));

        // ------------------------------------------------------------------
        // PROGRAMME STATE. The Halcyon assessment is further along than the
        // others — the architecture closes and the budgets close — and it is
        // still a live programme, which means concerns raised against signed
        // artifacts and dispositions that have not all been signed back.
        // ------------------------------------------------------------------
        let _cmt = 600;
        const _fcIid = fid => (acFhaData.find(f => f.fcId === fid) || {}).internalId;
        const _reqIid = rid => (acReqData.find(r => r.id === rid) || {}).internalId;
        const _zIid = zid => (zsaData.find(z => z.zoneId === zid) || {}).internalId;
        const comment = (kind, iid, systemId, author, text, resolved) => ({
            commentId: _cmt++, target: { kind, id: iid, systemId: systemId || null },
            authorName: author, timestamp: Date.parse(NOW) - 3 * 86400000, text,
            status: resolved ? 'resolved' : 'open', parentId: null,
            resolvedAt: resolved ? Date.parse(NOW) : null, resolvedBy: resolved || null,
            resolutionNote: resolved ? 'Accepted — the duct rating covers the whole run.' : '',
        });
        const reviewCommentsData = [
            comment('acFha', _fcIid('SF-06-TL'), null, 'M. Chen',
                'Catastrophic here rests on ASM-AC-009 — positive buoyancy with any single compartment flooded. That assumption is still Assumed, not Validated, and the whole min-1-of-2 hull claim hangs off it.'),
            comment('acFha', _fcIid('SF-05-M2'), null, 'R. Váldez',
                'The cross-comparison monitor is credited at a daily BITE interval. CMA-10 says both air-data modules sit behind one access panel, so a single maintenance action can disturb both sources between two BITEs.'),
            comment('acReq', _reqIid('REQ-AC-013'), null, 'J. Okafor',
                'Detection within 5 s was verified on the pre-vent-duct-revision layout. Re-test owed against the current duct routing before this stays Passed.'),
            comment('zsa', _zIid('Z-65'), null, 'J. Okafor',
                'The vent duct crosses the occupant volume. Rating the duct addresses the duct; it does not address what happens at the cabin penetration if the burst disc releases at the rated pressure.'),
            comment('acFha', _fcIid('SF-02-M2'), null, 'M. Chen',
                'Raised while the BMS annunciation interval was still 600 h, and closed once it came inside the CCMR bound at 100 h.', 'R. Váldez'),
        ].filter(c => c.target.id != null);

        projectConfig.problemReports = [
            { id: 'PR-H01', title: 'Cell-balance drift beyond limit on one module at 380 h', description: 'One module drifted past the balance limit well inside the 500 h inspection interval.', safetyRelated: true, source: 'Endurance rig ER-EST-004', linked: 'SF-02-M2', state: 'closed', raisedBy: 'J. Okafor', raisedAt: '2026-07-02T09:00:00.000Z', deferral: null, disposition: 'Balance algorithm revised; interval retained at 500 h with the revised algorithm demonstrated to 900 h.', history: [ { state: 'open', by: 'J. Okafor', at: '2026-07-02T09:00:00.000Z', note: 'raised from the rig' }, { state: 'analyzed', by: 'M. Chen', at: '2026-07-08T09:00:00.000Z', note: 'balance algorithm slow at low state of charge' }, { state: 'verified', by: 'J. Okafor', at: '2026-07-20T09:00:00.000Z', note: 'demonstrated to 900 h' }, { state: 'closed', by: 'R. Váldez', at: '2026-07-22T09:00:00.000Z', note: 'closed with evidence' } ] },
            { id: 'PR-H02', title: 'Hull seal witness leak at the forward bulkhead after water trials', description: 'Seepage found at the forward bulkhead seal after twelve water landings.', safetyRelated: true, source: 'Water trials WT-006', linked: 'SF-06-PL', state: 'deferred', raisedBy: 'M. Chen', raisedAt: '2026-07-18T09:00:00.000Z', deferral: { by: 'R. Váldez', at: '2026-07-24T09:00:00.000Z', until: '2026-12-15', rationale: 'Rate is inside the bilge capacity with margin; seal material change scheduled with the second airframe, inspection interval held at 400 h meanwhile.' }, disposition: '', history: [ { state: 'open', by: 'M. Chen', at: '2026-07-18T09:00:00.000Z', note: 'raised from water trials' }, { state: 'deferred', by: 'R. Váldez', at: '2026-07-24T09:00:00.000Z', note: 'signed deferral to the second airframe' } ] },
            { id: 'PR-H03', title: 'Vent duct routing crosses the occupant volume', description: 'The energy-store vent duct runs through the cabin before exiting overboard.', safetyRelated: true, source: 'Design review finding DR-H-011', linked: 'SF-09-TL', state: 'analyzed', raisedBy: 'J. Okafor', raisedAt: '2026-07-28T09:00:00.000Z', deferral: null, disposition: '', history: [ { state: 'open', by: 'J. Okafor', at: '2026-07-28T09:00:00.000Z', note: 'raised at design review' }, { state: 'analyzed', by: 'M. Chen', at: '2026-08-01T09:00:00.000Z', note: 'duct rated; cabin penetration case still open' } ] },
            { id: 'PR-H04', title: 'Air-data modules share a single access panel', description: 'Both modules are reached through one panel, so one maintenance action can disturb both sources.', safetyRelated: true, source: 'Maintainability review', linked: 'SF-05-M2', state: 'deferred', raisedBy: 'R. Váldez', raisedAt: '2026-07-30T09:00:00.000Z', deferral: null, disposition: '', history: [ { state: 'open', by: 'R. Váldez', at: '2026-07-30T09:00:00.000Z', note: 'raised at the maintainability review' }, { state: 'deferred', by: 'M. Chen', at: '2026-08-02T09:00:00.000Z', note: 'held pending the bay layout revision' } ] }
        ];

        // Superseded when the monitor interval moved inside the CCMR bound.
        (function () {
            const loser = acReqData.find(r => r.id === 'REQ-AC-014');
            const winner = acReqData.find(r => r.id === 'REQ-AC-004');
            if (!loser || !winner) return;
            loser.reqSource = Object.assign({}, loser.reqSource, {
                generator: 'fta-interval', sourceId: 'ac:fta:interval:est-balance',
                obsolete: { supersededBy: winner.id, reason: 'Superseded when the cell-balance interval moved to 500 h under REQ-EST-003 — this row still states 600 h, which is outside the CCMR not-to-exceed bound it was written against.', taggedAt: '2026-08-03T09:00:00.000Z' },
            });
        })();

        return evaluateEveryPhase({
            projectName: 'Halcyon HA-10 · Hybrid-Electric Amphibian',
            acFunctionsData, acFcimData, acExtractedFCs: [],
            acFhaData, acReqData, acAssumptionsData, acAsmCounter: acAssumptionsData.length + 1,
            systemsData, activeSystemId: null,
            praData, zsaData, cmaData, routingData,
            resourcesData, fmeaData, fmeaCounter: fmeaData.length + 1, itemsData,
            flightPhasesData,
            ftaPages: pages, activeFTAPageId: 'pg-ac-thrust',
            internalIdCounter: _nid + 500,
            typeCounters: { gate: 1, basic: 1, undeveloped: 1, conditioning: 1, house: 1 },
            ftaConfig: { mode: 'top-down', apportion: 'equal', targetP: 1e-9, linkedFhaId: '', exposureTime: 1.6, exposureSource: 'manual' },
            projectConfig,
            reviewApprovalsData, reviewCommentsData, reviewCounter: _cmt + 1,
        }, PHASE_EVAL, 'Safety Lab Aero', NOW);
    }

    // Run the real engines over the loaded model — nothing here is precomputed.
    function postLoad() {
        try { if (typeof calculateAllProbabilities === 'function') calculateAllProbabilities(); } catch (_) {}
        try { if (typeof deriveMaintTasks === 'function') deriveMaintTasks(true); } catch (_) {}
        try { if (typeof deriveSpares === 'function') deriveSpares(true); } catch (_) {}
        try { if (typeof deriveAlloc === 'function') deriveAlloc(true); } catch (_) {}
        try { if (typeof deriveRbdAll === 'function') deriveRbdAll(true); } catch (_) {}
        try { if (typeof deriveMsg3 === 'function') deriveMsg3(true); } catch (_) {}
        try { if (typeof mmelDerive === 'function') mmelDerive(true); } catch (_) {}
    }

    // Same contract as the other showcases: the module exposes build + postLoad,
    // and halcyon_showcase.js owns the lazy-load, gating and apply.
    if (typeof window !== 'undefined') window.SL_SHOWCASE_HALCYON = { build: build, postLoad: postLoad };
    if (typeof module !== 'undefined' && module.exports) module.exports = { build: build };
})();
