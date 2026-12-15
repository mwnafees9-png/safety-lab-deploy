/* ============================================================================
 * demo/petrel_plans.js (14 Dec 2026): the Petrel BW-250 demo with its three program plans answered in the Plan Autopilot:
 * the System Safety Program Plan, the Human Factors Plan and the RAM Plan, each "Ready to issue".
 *
 * NOTHING HERE IS A RESULT. These are the program's choices, one per Plan Autopilot question, as the Petrel program would
 * make them (a new Part 25 type, FAA first with EASA validation, special conditions for the flat sided pressure cabin,
 * evacuation from a wide cabin and engines above the aft centerbody, a 10 hour mission). fill() answers them through the
 * Plan Autopilot and applies the settings the plans set, signed by the chief safety engineer on a fixed date
 * (SLAutopilotUI.fillAs). The plan text, its diagrams and its tables are written by the tool from these choices.
 * ==========================================================================*/
(function () {
    'use strict';
    var VERSION = '1.0';
    const SIGNER = 'A. Lindqvist', SIGNED_AT = '2026-12-10T15:30:00.000Z';
    const ANSWERS = {
        // System Safety Program Plan
        'sspp.kind': 'new', 'sspp.authority': 'faa|easa', 'sspp.second': 'validation', 'basis.reg': 'Part 25', 'basis.mission': '10', 'basis.special': 'sc',
        'sspp.org': 'mixed', 'sspp.owner': 'cse', 'sspp.suppliers': 'theirs', 'sspp.deleg': 'der', 'sspp.reqs': 'both', 'sspp.reviews': 'srr_pdr_cdr',
        'sspp.signoff': 'indep_board', 'sspp.maint': 'ccmr|msg3', 'sspp.mmel': 'yes', 'sspp.testkind': 'lab|ironbird|ground|flight|sim', 'sspp.test': 'link',
        'sspp.afha': 'both', 'sspp.pasa': 'yes', 'sspp.combined': 'interdep|mac|coffe', 'sspp.sfha': 'mixed', 'sspp.pssa': 'fta|markov', 'sspp.quant': 'catmaj',
        'sspp.notg': 'no', 'sspp.fmea': 'ffmea|ppfmea|fmes', 'sspp.ssa': 'trees', 'sspp.asa': 'both', 'sspp.dal': 'indep', 'sspp.idal': 'arch',
        'sspp.items': 'sw|aeh|cots', 'sspp.indep': 'ledger', 'sspp.cma': 'yes', 'sspp.pra': 'rotor|tire|bird|fire|hirf|fluid|battery|ice', 'sspp.zsa': 'cad',
        'sspp.stpa': 'yes', 'sspp.cea': 'yes', 'sspp.levels': 'each', 'sspp.transition': 'both', 'sspp.indepvv': 'group', 'sspp.valm': 'trace|analysis|review|test',
        'sspp.pa': 'qa', 'sspp.show': 'both', 'sspp.rmtool': 'jama', 'sspp.mbse': 'syslab', 'sspp.toolq': 'review', 'sspp.ai': 'accept', 'sspp.cm': 'gates',
        'sspp.ccat': 'dal', 'sspp.soi': 'soi', 'sspp.keep': 'life',
        // the questions on objectives, partners, requirement kinds and assumptions
        'sspp.objwhere': 'fha', 'sspp.partners': 'partners', 'sspp.reqkinds': 'indep|prob|single|monitor|protect|dal|limits', 'sspp.reqaccept': 'sysce', 'sspp.asm': 'ledger', 'sspp.asmlevel': 'split',
        'sspp.effects': 'eng|pilot|hist|guide', 'sspp.fhareview': 'multi', 'sspp.budget': 'alloc', 'sspp.rates': 'ramp', 'sspp.see': 'cathaz', 'sspp.wear': 'life', 'sspp.dalspecial': 'legacy|protect|fdala',
        'sspp.redo': 'func|arch|found|basis|review', 'sspp.commonres': 'cra',
        // the plan drives the tool: Major failure conditions are shown with numbers, and the plan sets the level each type of requirement is written at
        'sspp.lvl.prob': 'aircraft|system|item', 'sspp.lvl.spf': 'aircraft|system', 'sspp.lvl.ind': 'aircraft|system', 'sspp.lvl.dal': 'aircraft|system|item',
        'sspp.lvl.hid': 'system|item', 'sspp.lvl.inst': 'aircraft|system', 'sspp.lvl.crew': 'aircraft', 'sspp.lvl.ifc': 'system',
        // Human Factors Plan
        'hfp.need': 'full', 'hfp.basis': '25|cs25', 'hfp.crew': 'two', 'hfp.alloc': 'phase', 'hfp.workload': 'share|bedford', 'hfp.error': 'qual', 'hfp.alerts': '1322',
        'hfp.eval': 'analysis|mock|sim|flight', 'hfp.pilots': 'authority', 'hfp.mfc': 'appd', 'hfp.credit': 'asm', 'hfp.feed': 'events',
        // RAM Plan
        'ramp.need': 'full', 'ramp.rates': 'supplier|nprd', 'ramp.env': 'mix', 'ramp.alloc': 'yes', 'ramp.growth': 'crow', 'ramp.fracas': 'sl', 'ramp.life': 'yes',
        'ramp.mx': 'mttr|test', 'ramp.msg3': 'msg3', 'ramp.lcc': 'yes', 'ramp.sw': 'no', 'ramp.sneak': 'no', 'ramp.eta': 'yes'
    };
    function fill() {
        const P = window.SLPlanAuto, U = window.SLAutopilotUI;
        if (!P || !U || !U.fillAs) return { ok: false, problems: ['The Plan Autopilot is not in this build.'] };
        return U.fillAs(SIGNER, SIGNED_AT, function () {
            const problems = [];
            // every plan is answered before any is checked: a pick in one plan can depend on another
            P.PLANS.forEach(function (plan) {
                // every question this program answers (one that the basis keeps out of view, such as the Part 23 level, is not in the list)
                P.BY[plan.key].qs.forEach(function (q) {
                    const v = ANSWERS[q.k]; if (v == null) return;
                    try { P.answer(q.k, v); } catch (e) { problems.push(q.k + ': ' + e.message); }
                });
            });
            P.PLANS.forEach(function (plan) {
                try { const r = P.apply(plan.key); if (r && r.errs && r.errs.length) problems.push(plan.code + ' apply: ' + r.errs.join('; ')); } catch (e) { problems.push(plan.code + ' apply: ' + e.message); }
                const st = P.status(plan.key);
                if (st.state !== 'ready') problems.push(plan.code + ' is ' + st.label + (st.miss ? ': ' + P.gaps(plan.key).join('; ') : '') + (st.mm ? ': ' + P.mismatches(plan.key).map(function (m) { return m.msg; }).join('; ') : ''));
            });
            return { ok: !problems.length, problems: problems };
        });
    }
    window.SLPetrelPlans = { VERSION: VERSION, answers: ANSWERS, fill: fill };
})();
