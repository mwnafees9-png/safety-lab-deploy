/* ============================================================================
 * demo/hl1_plans.js (23 Nov 2026): the Aeolus HL-1 demo with its three program plans answered in the Plan Autopilot:
 * the System Safety Program Plan, the Human Factors Plan and the RAM Plan, each "Ready to issue".
 *
 * Waqas, 23 Nov 2026: "lets fill those out in full ... a full scale demo that any customer can use".
 *
 * NOTHING HERE IS A RESULT. These are the program's choices, one per Plan Autopilot question, as the HL-1 program would
 * make them (a new Part 25 type, FAA first with EASA validation, special conditions for size, the nose door, the payload
 * restraint and semi-prepared operation). fill() answers them through the Plan Autopilot and applies the settings the
 * plans set, signed by the chief safety engineer on a fixed date (SLAutopilotUI.fillAs). The plan text, its diagrams and
 * its tables are written by the tool from these choices.
 * ==========================================================================*/
(function () {
    'use strict';
    var VERSION = '1.3';   // 1.2 25 Dec 2026: how the program runs its RAM and HF work, the scope and milestones of every analysis, the milestone dates
    // earlier: 1.1   // 1.1 3 Dec 2026: Major quantified (catmaj), the requirement levels answered
    const SIGNER = 'J. Okafor', SIGNED_AT = '2026-11-23T15:30:00.000Z';
    const ANSWERS = {
        // System Safety Program Plan
        'sspp.kind': 'new', 'sspp.authority': 'faa|easa', 'sspp.second': 'validation', 'basis.reg': 'Part 25', 'basis.mission': '3', 'basis.special': 'sc',
        'sspp.org': 'mixed', 'sspp.owner': 'cse', 'sspp.suppliers': 'theirs', 'sspp.deleg': 'der', 'sspp.reqs': 'both', 'sspp.reviews': 'srr_pdr_cdr',
        'sspp.signoff': 'indep_board', 'sspp.maint': 'ccmr|msg3', 'sspp.mmel': 'yes', 'sspp.testkind': 'lab|ironbird|ground|flight|sim', 'sspp.test': 'link',
        'sspp.afha': 'both', 'sspp.pasa': 'yes', 'sspp.combined': 'interdep|mac|coffe', 'sspp.sfha': 'mixed', 'sspp.pssa': 'fta|markov', 'sspp.quant': 'catmaj',
        'sspp.notg': 'no', 'sspp.fmea': 'ffmea|ppfmea|fmes', 'sspp.ssa': 'trees', 'sspp.asa': 'both', 'sspp.dal': 'indep', 'sspp.idal': 'arch',
        'sspp.items': 'sw|aeh|cots', 'sspp.indep': 'ledger', 'sspp.cma': 'yes', 'sspp.pra': 'rotor|tire|bird|fire|hirf|fluid|ice', 'sspp.zsa': 'cad',
        'sspp.stpa': 'yes', 'sspp.cea': 'yes', 'sspp.levels': 'each', 'sspp.transition': 'both', 'sspp.indepvv': 'group', 'sspp.valm': 'trace|analysis|review|test',
        'sspp.pa': 'qa', 'sspp.show': 'both', 'sspp.rmtool': 'jama', 'sspp.mbse': 'syslab', 'sspp.toolq': 'review', 'sspp.ai': 'accept', 'sspp.cm': 'gates',
        'sspp.ccat': 'dal', 'sspp.soi': 'soi', 'sspp.keep': 'life',
        // 30 Nov 2026: the questions added when the SSPP was graded, as a plan, against the ARP4754B checklist
        'sspp.objwhere': 'fha', 'sspp.partners': 'operator', 'sspp.reqkinds': 'indep|prob|single|monitor|protect|dal|limits', 'sspp.reqaccept': 'sysce', 'sspp.asm': 'ledger', 'sspp.asmlevel': 'split',
        'sspp.effects': 'eng|pilot|hist|guide', 'sspp.fhareview': 'multi', 'sspp.budget': 'alloc', 'sspp.rates': 'ramp', 'sspp.see': 'cathaz', 'sspp.wear': 'life', 'sspp.dalspecial': 'legacy|protect|fdala',
        'sspp.redo': 'func|arch|found|basis|review', 'sspp.commonres': 'cra',
        // 3 Dec 2026: the plan drives the tool. Major failure conditions are shown with numbers (the demo has a fault tree for
        // every one), and the level each type of requirement is written at is the plan's decision
        'sspp.lvl.prob': 'aircraft|system|item', 'sspp.lvl.spf': 'aircraft|system', 'sspp.lvl.ind': 'aircraft|system', 'sspp.lvl.dal': 'aircraft|system|item',
        'sspp.lvl.hid': 'system|item', 'sspp.lvl.inst': 'aircraft|system', 'sspp.lvl.crew': 'aircraft', 'sspp.lvl.ifc': 'system',
        // Human Factors Plan
        'hfp.need': 'full', 'hfp.basis': '25|cs25', 'hfp.crew': 'two', 'hfp.alloc': 'phase', 'hfp.workload': 'share|bedford', 'hfp.error': 'qual', 'hfp.alerts': '1322',
        'hfp.eval': 'analysis|mock|sim|flight', 'hfp.pilots': 'authority', 'hfp.mfc': 'appd', 'hfp.credit': 'asm', 'hfp.feed': 'events',
        // RAM Plan
        'ramp.need': 'full', 'ramp.rates': 'supplier|nprd', 'ramp.env': 'mix', 'ramp.alloc': 'yes', 'ramp.growth': 'crow', 'ramp.fracas': 'sl', 'ramp.life': 'yes',
        'ramp.mx': 'mttr|test', 'ramp.msg3': 'msg3', 'ramp.lcc': 'yes', 'ramp.sw': 'no', 'ramp.sneak': 'no', 'ramp.eta': 'yes',
        // 25 Dec 2026: how the program is run, and who hands what to whom
        'ramp.promise': 'goal', 'ramp.target': '96', 'ramp.support': 'part', 'ramp.who': 'sys', 'ramp.sup': 'rep', 'ramp.split': 'two', 'ramp.mttr': 'mock', 'ramp.ops': 'remote', 'ramp.mmelwho': 'ops', 'ramp.msg3who': 'grp', 'ramp.fail': 'board', 'ramp.dispatch': 'fleet',
        'hfp.voice': 'hf', 'hfp.power': 'hold', 'hfp.first': 'mock', 'hfp.proc': 'joint', 'hfp.time': 'meas', 'hfp.maint': 'yes', 'hfp.serv': 'data',
        // what each analysis covers
        'scope.afha': 'all|ground|emerg|outside', 'scope.mfs': 'all', 'scope.pasa': 'cathaz|major|multi', 'scope.sfha': 'all|iface|misuse', 'scope.pssa': 'major|sup|power', 'scope.dal': 'func|item|reuse', 'scope.zsa': 'all|maint|built', 'scope.pra': 'sys|struct|people|chain',
        'scope.cma': 'cat|haz|dal|dev|inst', 'scope.fmea': 'all|iface|detect', 'scope.ssa': 'pssa|maint|crew', 'scope.asa': 'all|cca|open', 'scope.ccmr': 'cathaz', 'scope.mmel': 'red|worst',
        'scope.hf-alloc': 'all|ground', 'scope.hf-tasks': 'normal|abn|turn', 'scope.hf-workload': 'normal|fail|busy|incap', 'scope.hf-error': 'fly|resp|load', 'scope.hf-alerts': 'cathaz|major|many|false', 'scope.hf-eval': 'whole|cond|size', 'scope.hf-mfc': 'normal|fail|incap', 'scope.hf-credit': 'major',
        'scope.ram-pred': 'all|nff', 'scope.ram-alloc': 'sys', 'scope.ram-dispatch': 'tech|divert|wait', 'scope.ram-mx': 'line|shop|find', 'scope.ram-msg3': 'sys|struct|zone|hirf', 'scope.ram-fracas': 'lab|ground|prod|serv', 'scope.ram-growth': 'both', 'scope.ram-life': 'safe|often', 'scope.ram-lcc': 'parts|labor|spares|down'
    };
    // the invented program's milestone dates
    const DATES = { start: '2026-01-12', srr: '2026-09-15', pdr: '2027-08-16', cdr: '2028-10-16', ff: '2030-03-18', tc: '2032-06-14', eis: '2032-12-06' };
    function fill() {
        const P = window.SLPlanAuto, U = window.SLAutopilotUI;
        if (!P || !U || !U.fillAs) return { ok: false, problems: ['The Plan Autopilot is not in this build.'] };
        return U.fillAs(SIGNER, SIGNED_AT, function () {
            const problems = [];
            // 3 Dec 2026: every plan is answered before any is checked: a pick in one plan can depend on another (the SSPP's
            // failure rates come from the RAM plan), so checking the SSPP before the RAM plan was answered reported two picks to fix
            P.PLANS.forEach(function (plan) {
                // every question this program answers (one that the basis keeps out of view, such as the Part 23 level, is not in the list)
                P.BY[plan.key].qs.forEach(function (q) {
                    const v = ANSWERS[q.k]; if (v == null) return;
                    try { P.answer(q.k, v); } catch (e) { problems.push(q.k + ': ' + e.message); }
                });
            });
            const S = window.SLPlanSchedule;
            if (S) { Object.keys(DATES).forEach(function (m) { if (!S.msOf(m).date) S.setMs(m, 'date', DATES[m]); }); P.PLANS.forEach(function (plan) { P.forget(); P.useSuggested(plan.key); }); }
            P.PLANS.forEach(function (plan) {
                try { const r = P.apply(plan.key); if (r && r.errs && r.errs.length) problems.push(plan.code + ' apply: ' + r.errs.join('; ')); } catch (e) { problems.push(plan.code + ' apply: ' + e.message); }
                const st = P.status(plan.key);
                if (st.state !== 'ready') problems.push(plan.code + ' is ' + st.label + (st.miss ? ': ' + P.gaps(plan.key).join('; ') : '') + (st.mm ? ': ' + P.mismatches(plan.key).map(function (m) { return m.msg; }).join('; ') : ''));
            });
            // the RAM Autopilot, as the RAM plan sets it up: remote places, a maintenance partner, the whole fleet simulated.
            // Repair times and how it is flown are invented, like the aircraft.
            const RA = window.SLRamAuto;
            if (RA) try {
                const H = { Computing: 0.75, Display: 0.75, Communication: 0.75, Recording: 0.75, Sensing: 1, Control: 1, Electrical: 2, Pneumatic: 3, Electromechanical: 3, Fluid: 3.5, Hydraulic: 4, Propulsion: 9, Structural: 12 };
                RA.forget(); Object.keys(H).forEach(function (k) { RA.setTypeTime(k, H[k]); });
                [['away', 6], ['prep', 0.5], ['order', 36]].forEach(function (x) { RA.setOps(x[0], x[1]); }); [['crews', 2], ['pl', 95], ['lead', 45]].forEach(function (x) { RA.setFleet(x[0], x[1]); });
                RA.setAssumed('state');
                RA.undecided().forEach(function (u) { RA.setRule(u.g.k, u.g.n > 1 && RA.treesSay(u.g, false).ok ? 'one' : 'fix'); });
                RA.fly(null, true);
            } catch (e) { problems.push('RAM Autopilot: ' + e.message); }
            return { ok: !problems.length, problems: problems };
        });
    }
    window.SLHl1Plans = { VERSION: VERSION, answers: ANSWERS, fill: fill };
})();
