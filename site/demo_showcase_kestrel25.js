// 13 Oct 2026 (math fix 7): the AND gates carried the DAL option in the wrong field (dalIndependence: 'option-1' / 'option-2'), which the allocator silently read as a non-provisional reduction. The option now sits in dalOption and the independence is the default claim, so no DAL reduction is taken until CMA substantiates it (the badge shows the would-be DAL); see tests/regression_dal_row_20261013.test.js
// demo_showcase_kestrel25.js — the Kestrel RJ Part 25 transport showcase.
// A twin-turbofan regional jet taken through the full 14 CFR Part 25 / ARP 4761A
// / 4754B thread: aircraft FHA → flight-control system deep-dive → fault trees
// with DAL allocation and independence → requirements → CCA (PRA/ZSA/CMA), with
// reliability (RAM), human factors, and a MAC/MBSA model on the same connected
// model. Installs window.SL_SHOWCASE_KESTREL25 = { build, postLoad }; the real
// engines compute over it at load (postLoad). Catastrophic conditions target
// 1E-9/fh (AC 25.1309-1A). Kept distinct from the Part 23 K350 Kestrel showcase.
(function () {
    'use strict';

    // Every failure condition, every phase (4 Dec 2026). See evaluateEveryPhase below.
    const PHASE_EVAL = {
        ac: {
            'FC-02': [['Taxi', 'On the ground the landing gear holds the pitch attitude; a surface motion has no effect before rotation.'],
                      { p: 'Descent, Landing', sev: 'Catastrophic', ac: 'Uncommanded elevator motion in the descent or the flare; a pitch upset the crew may not arrest in time.', crew: 'No recovery available close to the ground.', pax: 'Fatalities.' }],
            'FC-04': [['Taxi', 'On the ground the aircraft is not controlled by attitude or air data.'],
                      { p: 'Take-off', sev: 'Catastrophic', ac: 'All attitude and air data lost in the take-off; below decision speed the crew rejects, after rotation the climb is into cloud with no reference.', crew: 'No attitude reference after rotation.', pax: 'Fatalities.' },
                      { p: 'Landing', sev: 'Major', ac: 'Lost below the decision height; the landing is completed visually.', crew: 'Workload raised.', pax: 'Discomfort.' }],
            'FC-05': [['Taxi', 'On the ground the aircraft is not controlled by attitude.'],
                      { p: 'Take-off', sev: 'Catastrophic', ac: 'Misleading attitude after rotation, into cloud; the crew follows it.', crew: 'No cue that the data is wrong.', pax: 'Fatalities.' },
                      { p: 'Landing', sev: 'Major', ac: 'Misleading attitude below the decision height, where the crew flies by outside view.', crew: 'Outside view takes over.', pax: 'Discomfort.' }],
            'FC-06': [{ p: 'Taxi', sev: 'Minor', ac: 'Unable to stop with the wheel brakes at taxi speed; stopped with the parking brake.', crew: 'Parking brake.', pax: 'No effect.' },
                      { p: 'Take-off', sev: 'Hazardous', ac: 'A rejected take-off with no deceleration capability; overrun possible.', crew: 'Reverse only.', pax: 'Serious injuries possible.' },
                      ['Climb, Cruise, Descent, Approach', 'Airborne the wheel brakes, the ground spoilers and the reversers have no part until touchdown.']],
            'FC-08': [{ p: 'Taxi', sev: 'Minor', ac: 'Both engines lost at taxi; stopped and towed clear.', crew: 'Stop and call for a tow.', pax: 'Delay.' },
                      { p: 'Descent, Approach', sev: 'Catastrophic', ac: 'Both engines lost in the descent or on the approach; a glide to a runway may not be possible.', crew: 'Forced-landing procedure.', pax: 'Fatalities.' },
                      ['Landing', 'In the landing the thrust is at idle and the aircraft is committed; losing it changes nothing.']]
        },
        sys: {}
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
        let _nid = 7000;
        const id = () => _nid++;
        const NOW = '2026-07-22T09:00:00.000Z';
        const PH = 'Taxi, Take-off, Climb, Cruise, Descent, Approach, Landing';

        // ---- node builders (identical discipline to the verified showcases) ----
        const gate = (gateType, name, kids, opts) => Object.assign({ id: id(), name, type: 'gate', gateType, probability: 0, children: kids || [] }, opts || {});
        const be = (name, prob, opts) => Object.assign({ id: id(), name, type: 'basic', lambda: 0, probability: prob || 0, inputMode: 'probability', children: [] }, opts || {});
        const xfer = (linkedPageId, name) => ({ id: id(), name, type: 'gate', gateType: 'TRANSFER', linkedPageId, probability: 0, children: [] });
        const seal = (node) => { if (node.logicalId == null) node.logicalId = node.id; if (!node.displayId) node.displayId = (node.type === 'gate' ? 'G-' : 'BE-') + node.id; (node.children || []).forEach(seal); return node; };

        // ---- aircraft functions (transport decomposition, flight-control led) ---
        const FN = [
            ['AF-01', 'Control the flight path', 'SF-01', 'Provide pitch control', 'Provide continuous pitch control of the aircraft across the flight envelope.'],
            ['AF-01', 'Control the flight path', 'SF-02', 'Provide roll control', 'Provide continuous roll control of the aircraft across the flight envelope.'],
            ['AF-01', 'Control the flight path', 'SF-03', 'Provide yaw control', 'Provide directional (yaw) control across the flight envelope.'],
            ['AF-02', 'Inform the flight crew', 'SF-04', 'Present attitude & air data', 'Present valid attitude, airspeed and altitude to the flight crew.'],
            ['AF-03', 'Provide electrical power', 'SF-05', 'Supply essential electrical power', 'Provide and distribute electrical power to flight-critical loads.'],
            ['AF-04', 'Provide hydraulic power', 'SF-06', 'Supply flight-control hydraulic power', 'Provide hydraulic power to the primary flight-control actuators.'],
            ['AF-05', 'Decelerate on the ground', 'SF-07', 'Provide wheel braking', 'Decelerate the aircraft on the runway within the available field length.'],
            ['AF-06', 'Provide propulsive thrust', 'SF-08', 'Provide and control thrust', 'Provide and control propulsive thrust throughout the mission.'],
        ];
        const acFunctionsData = FN.map(f => ({ internalId: id(), funcId: f[0], funcName: f[1], subId: f[2], subName: f[3], subDef: f[4] }));

        // ---- aircraft FHA (Part 25 failure conditions) --------------------------
        const F = (iid, fcId, subId, desc, sev, phases, eff, crew, pax, asm) => ({
            internalId: iid, fcId, subId, fcDesc: desc, severity: sev, phases,
            effAc: eff, effCrew: crew, effPax: pax, assumptionIds: asm || [], comments: '',
        });
        const acFhaData = [
            F(7101, 'FC-01', 'SF-01', 'Loss of pitch control', 'Catastrophic', PH,
              'Aircraft cannot be controlled in pitch.', 'Loss of control — task exceeds crew capability.', 'Fatalities likely.', ['ASM-RJ-002']),
            F(7102, 'FC-02', 'SF-01', 'Erroneous pitch command (uncommanded surface motion)', 'Catastrophic', 'Take-off, Climb, Cruise, Approach',
              'Surface commanded away from crew intent.', 'Rapid excursion; recovery may exceed crew capability.', 'Fatalities likely.', ['ASM-RJ-004']),
            F(7103, 'FC-03', 'SF-02', 'Loss of roll control', 'Catastrophic', PH,
              'Aircraft cannot be controlled in roll.', 'Loss of control.', 'Fatalities likely.', []),
            F(7104, 'FC-04', 'SF-04', 'Loss of all attitude / air-data display (primary and standby)', 'Catastrophic', 'Climb, Cruise, Descent, Approach',
              'No valid attitude reference in IMC.', 'Spatial disorientation, loss of control.', 'Fatalities likely.', ['ASM-RJ-003']),
            F(7105, 'FC-05', 'SF-04', 'Misleading attitude displayed as valid', 'Catastrophic', 'Climb, Cruise, Descent, Approach',
              'Hazardously misleading primary display accepted as valid.', 'Crew flies an erroneous attitude — the defining catastrophic case.', 'Fatalities likely.', ['ASM-RJ-004']),
            F(7106, 'FC-06', 'SF-07', 'Loss of deceleration capability on landing', 'Hazardous', 'Landing',
              'Wheel braking degraded or lost.', 'High workload; runway-overrun risk on a contaminated runway.', 'Injuries possible in an overrun.', ['ASM-RJ-005']),
            F(7107, 'FC-07', 'SF-05', 'Total loss of electrical power', 'Hazardous', PH,
              'Loss of the essential electrical distribution.', 'Reversion to standby power and instruments; high workload.', 'Discomfort.', []),
            F(7108, 'FC-08', 'SF-08', 'Loss of thrust from both engines', 'Catastrophic', 'Take-off, Climb, Cruise',
              'No propulsive thrust available.', 'Forced descent / off-airport landing.', 'Fatalities possible.', []),
        ];

        // ---- FCIM (failure-condition interaction matrix) ------------------------
        const M = (subId, aw, tlId, tlDesc, plId, plDesc, mId, mDesc) => ({ internalId: id(), subId, awareness: aw, tlId, tlDesc, plId, plDesc, mId, mDesc });
        const acFcimData = [
            M('SF-01', 'Both', 'FC-01', 'Loss of pitch control', 'SF01-PL', 'Degraded control authority — screened: dual-lane FCS + direct-law reversion', 'FC-02', 'Erroneous pitch command'),
            M('SF-04', 'Aware', 'FC-04', 'Loss of all attitude display', 'SF04-PL', 'Single display loss — screened: cross-side + standby reversion', 'FC-05', 'Misleading attitude displayed as valid'),
            M('SF-05', 'Aware', 'FC-07', 'Total loss of electrical power', 'SF05-PL', 'Single generator loss — screened: bus tie + APU/RAT', 'SF05-M', 'Bus transient — screened: essential-bus isolation'),
            M('SF-07', 'Both', 'FC-06', 'Loss of deceleration', 'SF07-PL', 'Single brake-system loss — screened: independent accumulator + thrust reverser', 'SF07-M', 'Uncommanded braking — screened: brake-control monitor'),
        ];

        // ---- requirements (aircraft L1 + human factors) -------------------------
        const R = (iid, rid, traceId, level, type, text, rat, vm, vs) => ({ internalId: iid, id: rid, traceId, level, type, text, rat, verifMethod: vm, verifStatus: vs, verifEvidence: '' });
        const acReqData = [
            R(7301, 'REQ-RJ-001', 'FC-01', 'L1', 'Quantitative', 'The probability of loss of pitch control shall not exceed 1E-9 per flight hour.', 'Catastrophic failure condition — AC 25.1309-1A objective.', 'Analysis', 'Passed'),
            R(7302, 'REQ-RJ-002', 'FC-01', 'L1', 'Independence', 'The two flight-control lanes shall be independent in power source, computing and hydraulic supply such that no single failure and no probable combination defeats both.', 'Substantiates the AND-claim on the loss-of-pitch tree.', 'Analysis', 'Passed'),
            R(7303, 'REQ-RJ-003', 'FC-02', 'L1', 'Architecture', 'The flight-control function shall be command/monitor: a dissimilar monitor shall detect and passivate an erroneous surface command before it becomes hazardous.', 'Bounds the erroneous-command condition to 1E-9/fh.', 'Test', 'Pending'),
            R(7304, 'REQ-RJ-004', 'FC-04', 'L1', 'Architecture', 'A dissimilar standby attitude and air-data source, independently powered, shall remain available on loss of both primary air-data computers.', 'Prevents total loss of attitude reference.', 'Test', 'Passed'),
            R(7305, 'REQ-RJ-005', 'FC-05', 'L1', 'Monitor', 'Air-data and attitude sources shall be continuously compared; a miscompare shall be annunciated and the affected source removed from the control and display path.', 'Keeps a single erroneous source from being presented or used as valid.', 'Test', 'Pending'),
            R(7306, 'REQ-RJ-006', 'FC-07', 'L1', 'Architecture', 'An essential electrical bus shall be sustainable from an independent source (APU generator or ram-air turbine) for the remainder of flight after loss of both main generators.', 'Bounds the total-electrical-loss condition.', 'Analysis', 'Pending'),
            R(7307, 'REQ-RJ-007', 'FC-06', 'L2', 'Functional', 'Independent accumulator braking shall provide at least six full-brake applications after loss of normal hydraulic braking.', 'Deceleration reversion for the landing overrun case.', 'Test', 'Passed'),
            R(7308, 'REQ-RJ-HF1', 'FC-05', 'L1', 'Human Factors', 'On an annunciated attitude miscompare, the flight-crew procedure and display design shall enable reversion to the valid source within 3 seconds without loss of control.', 'Human-factors mitigation carried on the thread (ASM-RJ-004).', 'Test', 'Pending'),
            R(7309, 'REQ-RJ-008', 'FC-03', 'L1', 'Quantitative', 'The probability of loss of roll control shall not exceed 1E-9 per flight hour.', 'Catastrophic failure condition — AC 25.1309-1A objective.', 'Analysis', 'Passed'),
            R(7310, 'REQ-RJ-009', 'FC-08', 'L1', 'Quantitative', 'The probability of loss of thrust from both engines (independent causes) shall not exceed 1E-9 per flight hour.', 'Catastrophic dual-engine condition.', 'Analysis', 'Pending'),
            R(7311, 'REQ-RJ-010', 'FC-08', 'L1', 'Independence', 'The two powerplants, their fuel feeds and their control channels shall be independent such that no single event causes a dual power loss.', 'Substantiates the independence of the dual-engine-loss combination.', 'Analysis', 'Pending'),
            R(7312, 'REQ-RJ-011', 'FC-05', 'L1', 'Qualification', 'The air-data and display line-replaceable units shall be qualified to RTCA DO-160 §20 (HIRF) and §22 (lightning) for the installed environment.', 'Environmental protection against the HIRF/lightning particular risk (PRA-RJ1).', 'Test', 'Pending'),
            R(7313, 'REQ-RJ-012', 'FC-01', 'L1', 'Installation', 'The second flight-control hydraulic system shall be routed outside the 15° uncontained-rotor-burst trajectory cone of both engines.', 'Physical separation against the rotor-burst particular risk (PRA-RJ2 / ZSA Z-RJ-WING).', 'Inspection', 'Passed'),
            R(7314, 'REQ-RJ-013', 'FC-02', 'L1', 'Monitor', 'Flight-envelope protection shall reject any command that would exceed the structural or aerodynamic limits of the aircraft.', 'Bounds an erroneous command from becoming a structural overload.', 'Test', 'Passed'),
            R(7315, 'REQ-RJ-DER1', 'FC-01', 'L1', 'Derived', 'Each flight-control lane (computing + actuation) shall exhibit a loss failure rate not exceeding 2E-5 per flight hour.', 'DERIVED — apportioned from the 1E-9 loss-of-pitch budget across two independent lanes (REQ-RJ-001); auto-generated from the fault-tree logic.', 'Analysis', 'Pending'),
            R(7316, 'REQ-RJ-014', 'FC-07', 'L1', 'Functional', 'On loss of both main generators the ram-air turbine shall deploy and the essential-bus load-shed shall complete within 2 seconds.', 'Continuity of essential power for the electrical-loss condition.', 'Test', 'Pending'),
        ];

        // ---- assumptions (incl. typed human-factors) ----------------------------
        const A = (aid, text, state, strat, route) => ({ asmId: aid, text, state, valStrategy: strat, valArtifact: '', verArtifact: '', origin: 'AC FHA', routeTo: route });
        const acAssumptionsData = [
            A('ASM-RJ-002', 'The two flight-control lanes share no power, computing or hydraulic resource, and the installation carries no common-mode beyond the modeled β = 3%.', 'Validated', 'Installation review + CMA-RJ1 disposition.', 'Design — flight control'),
            A('ASM-RJ-003', 'The standby attitude/air-data module is dissimilar to the primary air-data computers and is powered from the hot battery bus for at least 30 minutes.', 'Verified', 'Standby power endurance test.', 'Design — avionics'),
            Object.assign(A('ASM-RJ-004', 'On an annunciated attitude miscompare, the pilot flying recognizes and reverts to the valid source within 3 seconds.', 'Proposed', 'Full-flight-simulator evaluation — in work.', 'HFA — task analysis (REQ-RJ-HF1)'),
                { type: 'Human Factors', hf: { direction: 'recovery', responsePhase: 'Approach', crewmember: 'PF', taskTimeS: 3, taskTimeBasis: 'FFS evaluation (pending)', coActivation: ['pilot monitoring callout'], channels: ['visual', 'cognitive', 'motor'] } }),
            Object.assign(A('ASM-RJ-005', 'The flight crew selects reverse thrust and maximum manual braking within 2 seconds of main-gear touchdown on a contaminated runway.', 'Validated', 'Landing-performance task analysis + line data.', 'HFA — task analysis'),
                { type: 'Human Factors', hf: { direction: 'workload', responsePhase: 'Landing', crewmember: 'PF', taskTimeS: 2, taskTimeBasis: 'Task analysis', coActivation: ['reverser deploy', 'brake application'], channels: ['visual', 'motor'] } }),
        ];

        // ---- systems (flight control led; deep FHA + requirements) --------------
        const sf = (traces, fid, name) => ({ internalId: id(), traceIds: traces, funcId: fid, funcName: name, funcDef: '' });
        const sysFha = (iid, fcId, subId, desc, sev, acTrace, phases) => ({ internalId: iid, subId, fcId, fcDesc: desc, severity: sev, acTrace, phases: phases || PH, effAc: 'See traced aircraft failure condition.', effCrew: '', effPax: '', assumptionIds: [], comments: '' });
        const sysReq = (iid, traceId, type, text, rat, vs) => ({ internalId: iid, traceId, level: 'L2', type, text, rat, verifMethod: 'Analysis', verifStatus: vs, verifEvidence: '' });
        const mkSys = (sid, name, role, fns, fha, req, asm) => ({ id: sid, name, role, asmCounter: (asm || []).length + 1, functions: fns, fcim: [], extractedFCs: [], fha: fha || [], req: req || [], asm: asm || [] });
        const systemsData = [
            mkSys('sys-fcs', 'Primary flight control (fly-by-wire)', 'Flight control',
                [sf(['SF-01', 'SF-02', 'SF-03'], 'SFN-FCS1', 'Command the primary control surfaces')],
                [sysFha(7201, 'FC-FCS01', 'SF-01', 'Loss of pitch-axis control output', 'Catastrophic', 7101),
                 sysFha(7202, 'FC-FCS02', 'SF-01', 'Erroneous pitch-axis control output', 'Catastrophic', 7102),
                 sysFha(7203, 'FC-FCS03', 'SF-02', 'Loss of roll-axis control output', 'Catastrophic', 7103)],
                [sysReq(7221, 'FC-FCS01', 'Architecture', 'The flight-control computer shall be dual-lane command/monitor with independent fault detection and automatic lane switching.', 'Bounds the loss/erroneous pitch conditions.', 'Passed'),
                 sysReq(7222, 'FC-FCS02', 'Monitor', 'The monitor lane shall be dissimilar to the command lane and shall passivate a disagreeing command within 100 ms.', 'Supports REQ-RJ-003.', 'Pending')]),
            mkSys('sys-avi', 'Avionics — air data & display', 'Avionics',
                [sf(['SF-04'], 'SFN-AVI1', 'Provide attitude and air data')],
                [sysFha(7204, 'FC-AVI01', 'SF-04', 'Loss of both air-data computers', 'Hazardous', 7104),
                 sysFha(7205, 'FC-AVI02', 'SF-04', 'Undetected erroneous air-data output', 'Catastrophic', 7105)],
                [sysReq(7223, 'FC-AVI02', 'Monitor', 'Dual air-data computers shall be cross-compared and a miscompare shall remove the affected source and annunciate to the crew.', 'Supports REQ-RJ-005.', 'Pending')]),
            mkSys('sys-eps', 'Electrical power', 'Electrical',
                [sf(['SF-05'], 'SFN-EPS1', 'Generate and distribute electrical power')],
                [sysFha(7206, 'FC-EPS01', 'SF-05', 'Loss of both main generators', 'Hazardous', 7107)],
                [sysReq(7224, 'FC-EPS01', 'Architecture', 'The essential bus shall be fed from an APU generator or ram-air turbine after loss of both main generators.', 'Supports REQ-RJ-006.', 'Pending')]),
            mkSys('sys-hyd', 'Hydraulic power', 'Hydraulic',
                [sf(['SF-06'], 'SFN-HYD1', 'Supply flight-control hydraulic power')],
                [sysFha(7207, 'FC-HYD01', 'SF-06', 'Loss of a flight-control hydraulic system', 'Hazardous', 7101)],
                [sysReq(7225, 'FC-HYD01', 'Independence', 'Two independent hydraulic systems shall each be capable of controlling the aircraft; no single event shall deplete both.', 'Independence input to the loss-of-pitch AND gate.', 'Passed')]),
            mkSys('sys-ldg', 'Landing gear & braking', 'Mechanical',
                [sf(['SF-07'], 'SFN-LDG1', 'Decelerate on the ground')],
                [sysFha(7208, 'FC-LDG01', 'SF-07', 'Loss of normal wheel braking', 'Hazardous', 7106)],
                [sysReq(7226, 'FC-LDG01', 'Architecture', 'An independent accumulator shall provide at least six full-brake applications on loss of normal braking.', 'Supports REQ-RJ-007.', 'Passed')]),
            mkSys('sys-prop', 'Propulsion', 'Powerplant',
                [sf(['SF-08'], 'SFN-PROP1', 'Provide and control thrust')],
                [sysFha(7209, 'FC-PROP01', 'SF-08', 'In-flight shutdown of an engine', 'Major', 7108)],
                [sysReq(7227, 'FC-PROP01', 'Independence', 'The two powerplants and their fuel feeds shall be independent so that no single event causes a dual shutdown.', 'Bounds the dual-engine-loss condition.', 'Pending')]),
        ];

        // ---- FCIM ---------------------------------------------------------------
        // 16 Sep 2026. These systems shipped with an EMPTY matrix, so every SFHA row
        // below pointed at a failure condition that existed nowhere: extractedFCs is
        // derived from fcim and rebuilt on every load, so there was nothing to derive.
        // Every id and description here is the one already written on the SFHA row it
        // belongs to — this matrix states which column each of those conditions sits in.
        const DEMO_FCIM = {
            'sys-fcs': [
                { subId: 'SF-01', tlId: 'FC-FCS01', tlDesc: 'Loss of pitch-axis control output', mId: 'FC-FCS02', mDesc: 'Erroneous pitch-axis control output' },
                { subId: 'SF-02', tlId: 'FC-FCS03', tlDesc: 'Loss of roll-axis control output' },
            ],
            'sys-avi': [
                { subId: 'SF-04', tlId: 'FC-AVI01', tlDesc: 'Loss of both air-data computers', mId: 'FC-AVI02', mDesc: 'Undetected erroneous air-data output' },
            ],
            'sys-eps': [
                { subId: 'SF-05', tlId: 'FC-EPS01', tlDesc: 'Loss of both main generators' },
            ],
            'sys-hyd': [
                { subId: 'SF-06', tlId: 'FC-HYD01', tlDesc: 'Loss of a flight-control hydraulic system' },
            ],
            'sys-ldg': [
                { subId: 'SF-07', tlId: 'FC-LDG01', tlDesc: 'Loss of normal wheel braking' },
            ],
            'sys-prop': [
                { subId: 'SF-08', tlId: 'FC-PROP01', tlDesc: 'In-flight shutdown of an engine' },
            ],
        };
        systemsData.forEach(function (s) {
            s.fcim = (DEMO_FCIM[s.id] || []).map(function (r, i) {
                return Object.assign({ internalId: 90000 + i, awareness: '', rationale: '' }, r);
            });
        });

        // ---- resources (drive the interfaces) -----------------------------------
        const resourcesData = [
            { internalId: id(), resId: 'RES-1', name: '28 VDC essential bus', type: 'Electrical', providedBy: ['sys-eps'], consumedBy: [], consumedBySystems: ['sys-fcs', 'sys-avi'] },
            { internalId: id(), resId: 'RES-2', name: 'Flight-control hydraulic power', type: 'Hydraulic', providedBy: ['sys-hyd'], consumedBy: [], consumedBySystems: ['sys-fcs', 'sys-ldg'] },
            { internalId: id(), resId: 'RES-3', name: 'Attitude / air-data (ARINC 429)', type: 'Data', providedBy: ['sys-avi'], consumedBy: [], consumedBySystems: ['sys-fcs'] },
        ];

        // ---- items / LRUs (DAL where DO-178C / DO-254 applies) ------------------
        const item = (itemId, name, type, dal, daType, sysId, desc, traces) => ({ internalId: id(), itemId, name, type, dal, daType, owningSystemId: sysId, description: desc, traceIds: traces || [] });
        const itemsData = [
            item('LRU-FCS-A', 'Flight-control computer — lane A', 'Computing', 'A', 'Software', 'sys-fcs', 'Command lane of the dual-lane FBW computer.', ['SF-01', 'SF-02', 'SF-03']),
            item('LRU-FCS-B', 'Flight-control computer — lane B (monitor)', 'Computing', 'A', 'Software', 'sys-fcs', 'Dissimilar monitor lane.', ['SF-01', 'SF-02']),
            item('LRU-ACT-EL', 'Elevator actuator (dual tandem)', 'Actuation', 'A', 'Hardware', 'sys-fcs', 'Dual-tandem elevator power control unit.', ['SF-01']),
            item('LRU-ADC-1', 'Air-data computer 1', 'Sensor', 'A', 'Hardware', 'sys-avi', 'Primary air-data / attitude source 1.', ['SF-04']),
            item('LRU-ADC-2', 'Air-data computer 2', 'Sensor', 'A', 'Hardware', 'sys-avi', 'Primary air-data / attitude source 2.', ['SF-04']),
            item('LRU-SBY', 'Standby attitude & air-data module', 'Sensor', 'A', 'Hardware', 'sys-avi', 'Dissimilar, battery-backed standby source.', ['SF-04']),
            item('LRU-GEN-1', 'Main generator 1 (IDG)', 'Electrical', 'B', 'Hardware', 'sys-eps', 'Engine-driven integrated drive generator 1.', ['SF-05']),
            item('LRU-GEN-2', 'Main generator 2 (IDG)', 'Electrical', 'B', 'Hardware', 'sys-eps', 'Engine-driven integrated drive generator 2.', ['SF-05']),
            item('LRU-HYDP', 'Engine-driven hydraulic pump', 'Hydraulic', 'B', 'Hardware', 'sys-hyd', 'Primary flight-control hydraulic pump.', ['SF-06']),
            item('LRU-BRK', 'Brake control unit', 'Computing', 'B', 'Software', 'sys-ldg', 'Antiskid / brake-by-wire control unit.', ['SF-07']),
            item('LRU-FADEC', 'FADEC (per engine)', 'Computing', 'A', 'Software', 'sys-prop', 'Full-authority digital engine control.', ['SF-08']),
        ];

        // ---- declared system interfaces (lateral golden-thread edges) -----------
        const _interfaces = [
            { fromSystemId: 'sys-avi', toSystemId: 'sys-fcs', kind: 'functional', direction: 'a_to_b', medium: 'Attitude / air data (ARINC 429)', icdRef: 'ICD-AVI-FCS-001' },
            { fromSystemId: 'sys-eps', toSystemId: 'sys-fcs', kind: 'interface', direction: 'a_to_b', medium: '28 VDC essential bus', icdRef: 'ICD-EPS-FCS-002' },
            { fromSystemId: 'sys-hyd', toSystemId: 'sys-fcs', kind: 'interface', direction: 'a_to_b', medium: 'Flight-control hydraulic power', icdRef: 'ICD-HYD-FCS-003' },
        ];

        // ---- FTA pages ----------------------------------------------------------
        const pages = [];
        const page = (pid, name, opts) => { const p = Object.assign({ id: pid, name, root: null }, opts || {}); pages.push(p); return p; };

        // Loss of pitch control (aircraft, Catastrophic) — the marquee tree.
        // Two independent lanes each ~3E-5; AND (independent) → ~9E-10 ≈ 1E-9.
        const laneA = gate('OR', 'Flight-control lane A pitch output lost', [
            be('FCC lane A failure', 2e-5, { realizedByItemId: 'LRU-FCS-A' }),
            be('Elevator actuator side A failure', 1e-5, { realizedByItemId: 'LRU-ACT-EL' }),
        ]);
        const laneB = gate('OR', 'Flight-control lane B pitch output lost', [
            be('FCC lane B failure', 2e-5, { realizedByItemId: 'LRU-FCS-B' }),
            be('Elevator actuator side B failure', 1e-5, { realizedByItemId: 'LRU-ACT-EL' }),
        ]);
        page('pg-rj-pitch', 'PASA · Loss of pitch control', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [7101],
            root: seal(gate('AND', 'Loss of pitch control (both lanes)', [laneA, laneB], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // Erroneous pitch command (aircraft, Catastrophic) — command/monitor.
        const cmdErr = be('Command lane computes an erroneous surface command', 1e-4, { realizedByItemId: 'LRU-FCS-A' });
        const monFail = be('Dissimilar monitor fails to detect / passivate', 1e-5, { realizedByItemId: 'LRU-FCS-B' });
        page('pg-rj-erroneous', 'PASA · Erroneous pitch command', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [7102],
            root: seal(gate('AND', 'Erroneous command reaches the surface undetected', [cmdErr, monFail], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // Loss of all attitude display (aircraft, Catastrophic) — primary + standby.
        const adcBoth = gate('AND', 'Both primary air-data computers lost', [
            be('ADC-1 failure', 3e-4, { realizedByItemId: 'LRU-ADC-1' }),
            be('ADC-2 failure', 3e-4, { realizedByItemId: 'LRU-ADC-2' }),
        ], { dalOption: 'opt2' });
        const sbyFail = be('Standby module unavailable', 5e-4, { realizedByItemId: 'LRU-SBY' });
        page('pg-rj-display', 'PSSA · Loss of all attitude / air-data', {
            treeLevel: 'system', systemId: 'sys-avi', mode: 'top-down', linkedFhaIds: [7204],
            root: seal(gate('AND', 'No valid attitude reference available', [adcBoth, sbyFail], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // Loss of deceleration on landing (system, Hazardous).
        const brkNorm = be('Normal (antiskid) braking lost', 5e-4, { realizedByItemId: 'LRU-BRK' });
        const brkAcc = be('Accumulator reversion braking fails', 1e-3);
        page('pg-rj-decel', 'PSSA · Loss of deceleration on landing', {
            treeLevel: 'system', systemId: 'sys-ldg', mode: 'top-down', linkedFhaIds: [7208],
            root: seal(gate('AND', 'Wheel deceleration lost (normal and reversion)', [brkNorm, brkAcc], { allocatedDAL: 'C' })),
        });

        // ---- CCA: PRA / ZSA / CMA ----------------------------------------------
        const praData = [
            { internalId: id(), praId: 'PRA-RJ1', threat: 'HIRF / lightning', desc: 'High-intensity radiated fields and lightning attachment to the forward fuselage', systems: 'Avionics, Flight control', csfl: 'Common upset of the air-data / display and FBW computing in the forward bay', mitigation: 'Bonding, shielding and DO-160 §20/§22 qualification; dissimilar standby not co-located', affectedZones: ['Z-RJ-FWD'] },
            { internalId: id(), praId: 'PRA-RJ2', threat: 'Uncontained engine rotor burst', desc: 'Rotor-burst fragment trajectory through the wing/center fuselage', systems: 'Hydraulic, Flight control', csfl: 'Loss of a hydraulic system feeding the flight-control actuators', mitigation: 'Hydraulic routing separation; the second system routed outside the 15° burst cone', affectedZones: ['Z-RJ-WING'] },
        ];
        const zsaData = [
            { internalId: id(), zoneId: 'Z-RJ-FWD', desc: 'Forward avionics bay', equip: 'FCC A/B, ADC-1, ADC-2', severity: 'Catastrophic', interference: 'Primary computing and air data share the forward bay', mitigation: 'Standby module (LRU-SBY) housed separately; physical segregation of the two FCC lanes', housedFunctions: ['SF-01', 'SF-04'] },
            { internalId: id(), zoneId: 'Z-RJ-WING', desc: 'Wing / engine zone', equip: 'Hydraulic pumps, generators, engine accessories', severity: 'Hazardous', interference: 'Rotor-burst and fluid hazards near hydraulic and electrical runs', mitigation: 'System-2 routing outside the burst cone; fire zones and drainage', housedFunctions: ['SF-05', 'SF-06', 'SF-08'] },
        ];
        const cmaData = [
            { internalId: id(), cmaId: 'CMA-RJ1', subject: 'Flight-control lane A / lane B independence', claim: 'FCC lane A and lane B fail independently (option-1 claim on the loss-of-pitch AND gate).', modes: ['shared-resource', 'design-error'], linkedGateIds: ['pg-rj-pitch:' + laneA.id], findings: 'Dissimilar hardware and software, separate power and hydraulic supply; installation carries β = 3% for the shared bay environment.', mitigation: 'Physical segregation verified; β retained in the quantitative model.', status: 'Closed — Accepted', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-RJ2', subject: 'Common air-data source to both flight-control lanes', claim: 'A single erroneous air-data source does not drive both lanes to the same erroneous command.', modes: ['shared-resource', 'common-input'], linkedGateIds: ['pg-rj-erroneous:' + cmdErr.id], findings: 'Both lanes consume air data; a single miscompared source is a credible common input.', mitigation: 'Cross-compare removes a miscompared source before use (REQ-RJ-005); residual carried.', status: 'Open', scope: 'aircraft', owningSystemId: '' },
        ];

        // ---- MAC / MBSA models (flight-control + display rules) -----------------
        const macModels = [
            { id: 'mac-sf01', level: 0, subId: 'SF-01', phase: 'All phases',
              clauses: [{ min: 1, of: ['sys-fcs'] }],
              lanes: ['loss', 'erroneous'],
              flows: [
                  { id: 'fl-mac-sf01-1', from: 'sys-avi', to: 'sys-fcs', lane: 'erroneous', transfer: 'block',
                    note: 'Control laws reject a miscompared air-data source — monitor claim owned by CMA-RJ2' },
              ],
              substantiation: { kind: 'assumption', ref: '', by: 'M. Chen', at: NOW } },
            { id: 'mac-sf04', level: 0, subId: 'SF-04', phase: 'All phases',
              clauses: [{ min: 1, of: ['sys-avi'] }],
              lanes: ['loss', 'erroneous'],
              modes: [
                  { id: 'md-mac-sf04-1', name: 'Primary EFIS', active: ['sys-avi'], entry: 'Normal operation', lambda: 3e-4 },
                  { id: 'md-mac-sf04-2', name: 'Standby reversion', active: ['sys-avi'], entry: 'Automatic reversion on air-data miscompare/loss', switchP: 0.001, lambda: 5e-4 },
              ],
              substantiation: { kind: 'assumption', ref: '', by: 'M. Chen', at: NOW } },
        ];

        // ---- reliability (RAM) --------------------------------------------------
        const _ram = {
            tasks: [
                { id: 'RAM-RJ1', name: 'FCC lane swap and retest', itemId: 'LRU-FCS-B', beRef: '', activeRepair: 2.5, logistics: 48, admin: 8, interval: null, demonstrated: 2.2, by: 'J. Okafor' },
                { id: 'RAM-RJ2', name: 'ADC-1 removal and bench check', itemId: 'LRU-ADC-1', beRef: '', activeRepair: 0.8, logistics: 36, admin: 4, interval: null, demonstrated: null, by: '' },
                { id: 'RAM-RJ3', name: 'Generator 1 brush/bearing inspection', itemId: 'LRU-GEN-1', beRef: '', activeRepair: 1.0, logistics: 12, admin: 2, interval: 1200, demonstrated: null, by: '' },
                { id: 'RAM-RJ4', name: 'Brake control unit BITE download', itemId: 'LRU-BRK', beRef: '', activeRepair: 0.5, logistics: 6, admin: 1, interval: 800, demonstrated: null, by: '' },
                { id: 'RAM-RJ5', name: 'Standby module battery capacity check', itemId: 'LRU-SBY', beRef: '', activeRepair: 0.5, logistics: 6, admin: 1, interval: 2000, demonstrated: null, by: '' },
            ],
            field: [
                { id: 'FLD-RJ1', beRef: '', observedMtbf: 21000, hours: 0, failures: null },
            ],
            dispatch: {
                targets: [{ name: 'Dispatch reliability', target: 99.7 }],
                records: [
                    { month: '2026-04', cycles: 210, delays: 1, cancellations: 0 },
                    { month: '2026-05', cycles: 233, delays: 2, cancellations: 0 },
                    { month: '2026-06', cycles: 248, delays: 1, cancellations: 1 },
                ],
            },
        };
        const _relAnalytics = {
            lifeData: [],
            growth: [{ id: 'GR-RJ1', name: 'FCS integration rig — reliability growth', times: [50, 140, 320, 600, 1050, 1600, 2400, 3300], T: 3800 }],
            alloc: null, spares: [], demo: null,
        };
        const _ramSettings = { annualFH: 2200, fleet: 8, confidence: 0.6, dutyDefault: 1, kNonopDefault: 0.03 };

        // ---- flight phases ------------------------------------------------------
        const ph = (phase, dur) => ({ phase, altFrom: '', altFromUnit: 'AGL', altTo: '', altToUnit: 'AGL', duration: String(dur), durationUnit: 'hours' });
        const flightPhasesData = [ph('Taxi', 0.1), ph('Take-off', 0.05), ph('Climb', 0.3), ph('Cruise', 1.6), ph('Descent', 0.3), ph('Approach', 0.1), ph('Landing', 0.05)];

        // ---- project configuration (Part 25 / AC 25.1309-1A) --------------------
        const projectConfig = {
            regulation: 'Part 25', missionDuration: 2.5, override: false,
            piQ: 1, piE: 1, markovModels: [],
            libraryStandard: 'MIL-HDBK-217F', libraryEnv: 'AIC', libraryQuality: 'B2',
            aiSettings: { anthropicModel: 'claude-fable-5', voyageModel: 'voyage-3-large', maxTokens: 4096, costCap: 40, topK: 5 },
            macModels, interfaces: _interfaces,
            ram: _ram, relAnalytics: _relAnalytics, ramSettings: _ramSettings,
            safetyProgramPlan: {
                slots: { combinedEffects: 2, aircraftTrees: 2, quantification: 2, independence: 1 },
                notes: 'Kestrel RJ — twin-turbofan transport, flight-control led. Catastrophic conditions to 1E-9/fh.',
                intake: { at: NOW, basis: '14 CFR Part 25 / AC 25.1309-1A', route: 'sample' },
            },
            // Independent requirement validation attestations (keyed by requirement internalId).
            reqVal: {
                '7301': { by: 'M. Chen', at: NOW, independent: true },
                '7302': { by: 'M. Chen', at: NOW, independent: true },
                '7304': { by: 'R. Váldez', at: NOW, independent: true },
                '7309': { by: 'M. Chen', at: NOW, independent: true },
                '7313': { by: 'J. Okafor', at: NOW, independent: true },
                '7314': { by: 'M. Chen', at: NOW, independent: true },
            },
        };

        // ---- sign-offs (approve the reviewed baseline) --------------------------
        const reviewApprovalsData = [];
        const approve = (kind, iid, systemId, who) => reviewApprovalsData.push({ kind, id: iid, systemId: systemId || null, approvedBy: who, approvedAt: Date.parse(NOW), note: '' });
        acFhaData.forEach(f => approve('acFha', f.internalId, null, 'R. Váldez'));
        acReqData.forEach(r => { if (r.verifStatus === 'Passed') approve('acReq', r.internalId, null, 'M. Chen'); });
        systemsData.forEach(s => { (s.fha || []).forEach(f => approve('sysFha', f.internalId, s.id, 'J. Okafor')); });
        pages.forEach(pg => approve('ftaPage', pg.id, pg.systemId || null, 'R. Váldez'));
        praData.forEach(r => approve('pra', r.internalId, null, 'J. Okafor'));
        zsaData.forEach(r => approve('zsa', r.internalId, null, 'J. Okafor'));
        cmaData.forEach(r => { if (r.status !== 'Open') approve('cma', r.internalId, null, 'M. Chen'); });

        return evaluateEveryPhase({
            projectName: 'Kestrel RJ · Part 25 Transport Showcase',
            acFunctionsData, acFcimData, acExtractedFCs: [],
            acFhaData, acReqData, acAssumptionsData, acAsmCounter: 6,
            systemsData, activeSystemId: null,
            praData, zsaData, cmaData, routingData: [],
            resourcesData, fmeaData: [], fmeaCounter: 1, itemsData,
            flightPhasesData,
            ftaPages: pages, activeFTAPageId: 'pg-rj-pitch',
            internalIdCounter: _nid + 500,
            typeCounters: { gate: 1, basic: 1, undeveloped: 1, conditioning: 1, house: 1 },
            ftaConfig: { mode: 'top-down', apportion: 'equal', targetP: 1e-9, linkedFhaId: '', exposureTime: 2.5, exposureSource: 'manual' },
            projectConfig,
            reviewApprovalsData, reviewCommentsData: [], reviewCounter: 1,
        }, PHASE_EVAL, 'Safety Lab Aero', NOW);
    }

    function postLoad() {
        // Run the FULL analysis suite live over the loaded model — nothing precomputed.
        // Every lane is exercised by the real engine exactly as on a customer project.
        var _alert = null;
        try { if (typeof window !== 'undefined' && typeof window.alert === 'function') { _alert = window.alert; window.alert = function () {}; } } catch (_) {}

        // 1) MBSA / MAC — compile the Minimum-Acceptable-Configuration rules to MF&MS trees.
        try { if (typeof macCompileAll === 'function') macCompileAll(); } catch (_) {}
        // 2) FTA — quantify every tree.
        try { if (typeof calculateAllProbabilities === 'function') calculateAllProbabilities(); } catch (_) {}
        // 3) Auto DAL allocation — propagate development-assurance levels down each tree.
        try {
            if (typeof allocateDAL === 'function' && typeof ftaPages !== 'undefined' && Array.isArray(ftaPages)) {
                ftaPages.forEach(function (pg) { try { if (pg && pg.root) allocateDAL(pg.root, pg.root.allocatedDAL || 'A'); } catch (_) {} });
            }
        } catch (_) {}
        // 4) Auto-rebalance the catastrophic trees to the 1E-9 objective (MCS-aware apportionment).
        try {
            if (typeof mcsAwareRebalance === 'function' && typeof ftaPages !== 'undefined' && Array.isArray(ftaPages)) {
                ftaPages.forEach(function (pg) { try { if (pg && pg.root && pg.root.allocatedDAL === 'A') mcsAwareRebalance(pg.root, 1e-9); } catch (_) {} });
            }
        } catch (_) {}
        try { if (typeof calculateAllProbabilities === 'function') calculateAllProbabilities(); } catch (_) {}
        // 5) Auto-generate requirements from EVERY analysis (FHA, FTA events, DAL algebra,
        //    gate independence, PRA, ZSA) — aircraft level and the flight-control systems.
        try {
            if (typeof AutoReq !== 'undefined' && AutoReq && typeof AutoReq.generate === 'function') {
                var gens = { fha: true, ftaEvent: true, dalgebra: true, gateIndependence: true, praZonal: true, zsaSeparation: true };
                ['ac', 'sys-fcs', 'sys-avi'].forEach(function (scope) {
                    try {
                        var merge = AutoReq.generate(gens, scope);
                        if (merge) {
                            AutoReq.applyMerge(merge, { acceptNew: true, acceptUpdates: true, acceptOrphanRemoval: false });
                            if (typeof AutoReq.recomputeFlags === 'function') AutoReq.recomputeFlags(scope);
                        }
                    } catch (_) {}
                });
            }
        } catch (_) {}
        // 6) Reliability (RAM) — the derivation engines run over the model.
        try { if (typeof deriveMaintTasks === 'function') deriveMaintTasks(true); } catch (_) {}
        try { if (typeof deriveAlloc === 'function') deriveAlloc(true); } catch (_) {}
        try { if (typeof deriveSpares === 'function') deriveSpares(true); } catch (_) {}
        try { if (typeof deriveRbdAll === 'function') deriveRbdAll(true); } catch (_) {}
        // 7) Refresh the dashboard so every analysis lane reads current.
        try { if (typeof updateDashboard === 'function') updateDashboard(); } catch (_) {}
        try { if (_alert) window.alert = _alert; } catch (_) {}
    }

    window.SL_SHOWCASE_KESTREL25 = { build, postLoad };
})();
