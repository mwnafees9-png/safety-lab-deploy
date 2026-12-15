/* ============================================================================
 * demo/petrel_hf.js (14 Dec 2026): the Petrel BW-250 demo with the HF Autopilot done, all ten steps answered and signed.
 *
 * NOTHING HERE IS A RESULT. This file holds what a human factors engineer types into the HF Autopilot: who does each
 * aircraft function in each flight phase, which pilot does each crew function, what the crew does for each failure
 * condition, the share of each pilot's time each task takes and how long each failure response takes (assumed, and
 * labeled as assumed until there is simulator evidence), the ways each task can go wrong and how they are caught, the
 * alert for each failure condition, the 25.1302, reach and view answers for every flight deck control and display,
 * situation awareness per phase, the minimum crew assessment, and which crew actions the safety analysis counts on.
 * fill() puts them in through the Autopilot's own actions, so every HF table, the workload charts and the HF assumptions
 * on the register come from the tool, signed by the demo's human factors engineer on a fixed date.
 * ==========================================================================*/
(function () {
    'use strict';
    var VERSION = '1.0';
    const SIGNER = 'S. Marchetti', SIGNED_AT = '2026-12-11T16:30:00.000Z';
    const BASIS = 'Assumed pending simulator evidence: estimated from comparable twin engine transport procedures';
    const PHASES = ['Standing', 'Taxi', 'Takeoff', 'Climb', 'Cruise', 'Descent', 'Approach', 'Landing'];
    // 1. who does each aircraft function, phase by phase (c crew, s both: the automation does it and the crew watches, a automation, n not in that phase)
    const ALLOC = {
        'SF-01': 'nncssssc', 'SF-02': 'nncssssc', 'SF-03': 'nccssssc', 'SF-04': 'nnaaaaaa', 'SF-05': 'ssaaaaaa', 'SF-06': 'nccssssc', 'SF-07': 'nnaaaaaa',
        'SF-08': 'cccnnnnc', 'SF-09': 'nnannnna', 'SF-10': 'nccnnnnc', 'SF-11': 'nncnnnnc', 'SF-12': 'nnnnnncn', 'SF-13': 'aaaaaaaa', 'SF-14': 'aaaaaaaa',
        'SF-15': 'nsssssss', 'SF-16': 'aaaaaaaa', 'SF-17': 'nnaaaaaa', 'SF-18': 'nnnsssss', 'SF-19': 'aaaaaaaa', 'SF-20': 'saaaaaaa', 'SF-21': 'nnnaaann',
        'SF-22': 'aaaaaaaa', 'SF-23': 'ssssssss', 'SF-24': 'ssssssss', 'SF-25': 'ssssssss', 'SF-26': 'aaaaaaaa', 'SF-27': 'ssssssss', 'SF-28': 'aaaaaaaa',
        'SF-29': 'saaaaaaa', 'SF-30': 'aaaaaaaa', 'SF-31': 'nnaaaaaa', 'SF-32': 'nnssssss', 'SF-33': 'nsssssss', 'SF-34': 'aaaaaaaa', 'SF-35': 'aaaaaaaa',
        'SF-36': 'cnnnnnnn', 'SF-37': 'annnnnna', 'SF-38': 'cccccccc', 'SF-39': 'cccccccc', 'SF-40': 'aaaaaaaa', 'SF-41': 'nncnnncc', 'SF-42': 'caaaaaaa'
    };
    const CODE = { c: 'crew', s: 'shared', a: 'automation', n: 'na' };
    // 2. which pilot does each crew function
    const WHO = {
        'SF-01': 'PF', 'SF-02': 'PF', 'SF-03': 'PF', 'SF-05': 'PM', 'SF-06': 'PF', 'SF-08': 'PF', 'SF-10': 'PF', 'SF-11': 'PF', 'SF-12': 'PM', 'SF-15': 'PM',
        'SF-18': 'PF', 'SF-20': 'PM', 'SF-23': 'PM', 'SF-24': 'PM', 'SF-25': 'PM', 'SF-27': 'PM', 'SF-29': 'PM', 'SF-32': 'PM', 'SF-33': 'PM', 'SF-36': 'Both',
        'SF-38': 'PM', 'SF-39': 'PM', 'SF-41': 'PM', 'SF-42': 'PM'
    };
    // what the crew does for each failure condition (the rest are a non-normal procedure)
    const EMERGENCY = ['FC-02', 'FC-04', 'FC-06', 'FC-08', 'FC-12', 'FC-15', 'FC-16', 'FC-22', 'FC-28', 'FC-37', 'FC-38', 'FC-41', 'FC-42', 'FC-45', 'FC-46', 'FC-47', 'FC-48', 'FC-49', 'FC-50', 'FC-57', 'FC-61', 'FC-71'];
    const NO_RECOVERY = ['FC-01', 'FC-11', 'FC-43', 'FC-44', 'FC-55', 'FC-56', 'FC-69', 'FC-70', 'FC-79', 'FC-83', 'FC-84'];
    // 3. the response window of each phase (seconds), the share of the pilot's time its normal tasks take, and the failure response times
    const WINDOW = { Standing: 900, Taxi: 300, Takeoff: 90, Climb: 300, Cruise: 900, Descent: 300, Approach: 180, Landing: 60 };
    const NORMAL_LOAD = 45;   // per cent of each pilot's time in a phase, shared out over that pilot's tasks
    const RESPONSE = { emergency: { reactionS: 2, execS: 8 }, nonnormal: { reactionS: 4, execS: 14 } };
    // 10. the crew actions the safety analysis counts on (the classification of these failure conditions takes credit for the response)
    const CREDIT = ['FC-02', 'FC-04', 'FC-12', 'FC-37', 'FC-42', 'FC-45', 'FC-47', 'FC-49', 'FC-57'];
    // 6, 8. the few answers that leave something open in the design (everything else meets the question): [step, subject pattern, row, note]
    const OPEN_POINTS = [
        ['cd', /^Side stick unit, first officer$/, 'd', 'The two side sticks are not linked. A dual input is shown by a light and a voice call. Whether the crew notices it during an upset is to be tried in the simulator.'],
        ['cd', /^Mode control panel$/, 'c', 'The speed and Mach knob changes meaning at the crossover altitude with only a small label change. Proposed: a separate annunciation on the primary display.'],
        ['ergo', /^Manual deployment switch$/, 'view', 'The passenger oxygen manual switch is on the aft overhead panel, behind the normal head position. A guarded switch on the forward overhead panel is proposed.'],
        ['ergo', /^Evacuation signal panel$/, 'reach', 'With the cabin five bays wide, the cabin crew member at an outer door cannot reach the evacuation panel of the next bay. One panel at each door is proposed.']
    
];
    const gapFor = (stage, subject, row) => { const g = OPEN_POINTS.find(x => x[0] === stage && x[1].test(subject) && x[2] === row); return g ? g[3] : null; };
    const SA_OPEN = { 'Approach': { L1: 'The pilots sit far ahead of the main gear and cannot see the wing tips of a 58 m span. Ground clearance cues on approach and in the flare come from the cameras and the head-up display; to be tried in the simulator.' } };
    // 9. the minimum crew
    const MFC_ROLE = { fpc: 'PF', ca: 'Shared', nav: 'PM', comm: 'PM', sys: 'PM', cmd: 'Shared' };
    const MFC_BEDFORD = { fpc: '4', ca: '3', nav: '3', comm: '3', sys: '4', cmd: '3' };
    const MFC_FACTORS = [
        'Acceptable: every control needed in flight is within reach of both seats; the nose wheel steering tiller is on both sides',
        'Acceptable: alerts are on the two primary displays and the alerting display, each with the action that clears it',
        'Acceptable: center of gravity is managed by automatic trim fuel transfer, with a crew check at each waypoint',
        'Acceptable: the worst phase, approach with one engine out, stays under the 80 percent line for both pilots',
        'Acceptable: systems are monitored by the alerting function; the crew checks the synoptics at each waypoint',
        'Acceptable: no task in flight needs a pilot away from the seat; the cargo holds and the cabin bays are watched by camera',
        'Acceptable: hydraulic and electrical isolation is automatic, with the crew confirming on the synoptic',
        'Needs attention: on long oceanic sectors the workload is acceptable with two pilots and a relief pilot, not with two pilots for the whole flight',
        'Acceptable: either pilot can fly and manage the systems if the other is incapacitated, with the autopilot engaged',
        'Acceptable: the flight deck follows a common transport layout; type training covers the pitch response of the tailless aircraft and the envelope protection'
    ];
    const PLAN_FOR = { 'ASM-AC-006': 'sim', 'ASM-AC-007': 'sim', 'ASM-AC-019': 'analysis' };

    function fill() {
        const H = window.SLHfAuto, U = window.SLAutopilotUI;
        if (!H || !U || !U.fillAs) return { ok: false, problems: ['The HF Autopilot is not in this build.'] };
        return U.fillAs(SIGNER, SIGNED_AT, function () { return fillNow(H); });
    }
    function fillNow(H) {
        const problems = [], env = n => { try { return window.SLEnv.get(n); } catch (_) { return undefined; } };
        const fns = (env('acFunctionsData') || []), fhas = (env('acFhaData') || []);
        const fnOf = sub => fns.find(f => f.subId === sub), sevRank = { Catastrophic: 5, Hazardous: 4, Major: 3, Minor: 2 };
        const worstFc = sub => fhas.filter(f => f.subId === sub).sort((a, b) => (sevRank[b.severity] || 0) - (sevRank[a.severity] || 0))[0];
        const ok = (r, what) => { if (r === false) problems.push(what); };
        // 1
        Object.keys(ALLOC).forEach(sub => { const f = fnOf(sub); if (!f) { problems.push('No function ' + sub); return; } PHASES.forEach((p, i) => ok(H.setAlloc(f.internalId, p, CODE[ALLOC[sub][i]]), 'alloc ' + sub + ' ' + p)); });
        // 2
        Object.keys(WHO).forEach(sub => { const f = fnOf(sub); if (f) ok(H.answer('who:' + f.internalId, WHO[sub]), 'who ' + sub); });
        fhas.forEach(fc => { if (!fc.fcId) return; const pick = NO_RECOVERY.indexOf(fc.fcId) >= 0 ? 'none' : EMERGENCY.indexOf(fc.fcId) >= 0 ? 'emergency' : 'nonnormal'; H.answer('tidf:' + fc.fcId, pick); });
        // 3
        let res = H.compute();
        res.byKey.load.questions.filter(q => q.kind === 'loadphase').forEach(q => {
            ok(H.setPhase(q.phase, 'window', null, WINDOW[q.phase]), 'window ' + q.phase);
            const n = { PF: 0, PM: 0 }; q.tasks.forEach(t => { if (t.crew === 'PF' || t.crew === 'Both') n.PF++; if (t.crew === 'PM' || t.crew === 'Both') n.PM++; });
            const each = Math.max(1, Math.floor(NORMAL_LOAD / Math.max(1, n.PF, n.PM)));
            q.tasks.forEach(t => ok(H.setPhase(q.phase, 'share', t.taskId, each), 'share ' + q.phase));
            H.setPhase(q.phase, 'basis', null, BASIS);
        });
        res.byKey.load.questions.filter(q => q.kind === 'proc').forEach(q => {
            const fcId = q.task.fcId, r = RESPONSE[EMERGENCY.indexOf(fcId) >= 0 ? 'emergency' : 'nonnormal'];
            ok(H.setLoad(fcId, 'reactionS', r.reactionS), 'reaction ' + fcId); H.setLoad(fcId, 'execS', r.execS); H.setLoad(fcId, 'basis', BASIS);
            ['visual', 'cognitive', 'motor'].forEach(ch => H.setLoad(fcId, 'channel', ch));
        });
        // 4: the five ways each task goes wrong
        res = H.compute();
        res.byKey.err.questions.forEach(q => {
            const g = q.task, own = g.fcId || ((worstFc((fns.find(f => String(f.internalId) === String(g.fnId)) || {}).subId) || {}).fcId) || 'nse';
            const set = (mode, v, d, r) => { H.setErr(g.key, mode, 'v', v); if (v === 'yes') { H.setErr(g.key, mode, 'detect', d); H.setErr(g.key, mode, 'recover', r); H.setErr(g.key, mode, 'fc', own); } };
            if (g.fcId) { set('omission', 'yes', 'alert', 'procedure'); set('commission', 'yes', 'xcheck', 'procedure'); set('timing', 'yes', 'alert', 'procedure'); set('sequence', 'no'); set('selection', 'yes', 'xcheck', 'procedure'); }
            else { set('omission', 'yes', 'xcheck', 'procedure'); set('commission', 'no'); set('timing', 'yes', 'response', 'procedure'); set('sequence', 'no'); set('selection', 'yes', 'response', 'protection'); }
        });
        // 5: the alert for each failure condition
        res.byKey.alert.questions.forEach(q => {
            const fc = q.fc, sev = fc.severity, tactile = /^FC-0[1-8]$/.test(fc.fcId);   // stick shaker: the flight control and envelope conditions
            const pick = sev === 'Catastrophic' || sev === 'Hazardous' ? 'warning' : sev === 'Major' ? 'caution' : 'advisory';
            H.setAlert(fc.fcId, 'pick', pick); H.setAlert(fc.fcId, 'modality', 'visual'); if (pick !== 'advisory') H.setAlert(fc.fcId, 'modality', 'aural'); if (tactile) H.setAlert(fc.fcId, 'modality', 'tactile');
        });
        // 6, 8: every control and display (the alerts are on the list now), 7: situation awareness
        res = H.compute();
        ['cd', 'ergo'].forEach(stage => res.byKey[stage].questions.forEach(q => q.rows.forEach(r => {
            const gap = gapFor(stage, q.subject || '', r.id);
            H.setGrid(q.id, r.id, 'v', gap ? 'gap' : 'ok'); if (gap) H.setGrid(q.id, r.id, 'note', gap);
        })));
        res.byKey.sa.questions.forEach(q => q.rows.forEach(r => { const gap = (SA_OPEN[q.phase] || {})[r.id]; H.setGrid(q.id, r.id, 'v', gap ? 'gap' : 'ok'); if (gap) H.setGrid(q.id, r.id, 'note', gap); }));
        // 9
        Object.keys(MFC_ROLE).forEach(k => { H.setMfc('role', k, MFC_ROLE[k]); H.setMfc('bedford', k, MFC_BEDFORD[k]); });
        MFC_FACTORS.forEach((t, i) => H.setMfc('factor', i, t));
        H.setMfc('crew', '', '2');
        // 10
        res = H.compute();
        res.byKey.credit.questions.forEach(q => {
            if (/^credit:/.test(q.id)) { const fcId = (q.why.match(/FC-\d+/) || [''])[0]; H.answer(q.id, CREDIT.indexOf(fcId) >= 0 ? 'yes' : 'no'); }
        });
        res = H.compute();
        res.byKey.credit.questions.forEach(q => { if (/^plan:/.test(q.id) && !q.done) H.answer(q.id, PLAN_FOR[q.asm.asmId] || 'sim'); });
        // sign each step, in order
        H.STAGES.forEach(st => { if (!H.sign(st.key)) { const c = H.coverage().find(x => x.key === st.key); problems.push('Step ' + st.n + ' not signed: ' + (c ? c.answered + ' of ' + c.questions + ' answered' : '')); } });
        return { ok: !problems.length, problems: problems };
    }
    window.SLPetrelHf = { VERSION: VERSION, fill: fill };
})();
