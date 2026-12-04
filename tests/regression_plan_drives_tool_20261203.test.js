/* THE PLAN DRIVES THE TOOL (3 Dec 2026).
 * Waqas, on the wire-first list ("lets get 2 and 3 done", "lets get both done"): one answer, one home; the plan decides which
 * pages exist (pages disappear, work is hidden not deleted, the team is warned before the switch); AutoReq follows the plan.
 *   0  files: plan_policy.js loaded first, pins, no em dash in the new code
 *   1  node: the policy reads only what was applied; the gate form of 'gate-indep' told apart; the DAL row rule
 *   2  the Aeolus demo: its plans Ready to issue and applied (Major quantified, the levels answered), its demo unchanged
 *   3  one home: the requirement levels are the plan's answer (the PASA shows it and writes it); the PASA and PSSA method come
 *      from the plan; the PASA's CoFFE answer writes the plan's combined methods
 *   4  pages: no PASA hides the PASA page (and its Interdependence, MAC and CoFFE page), makes no aircraft tree, keeps the
 *      PASA trees and answers; the warning lists the hidden work before applying, and a refused warning applies nothing
 *   5  the combined methods pick the Autopilots on their page
 *   6  AutoReq: a kind the plan leaves out is not offered and its stored rows are not offered for removal; budgets off;
 *      the objective set in the PASA or PSSA; the DAL special cases said in the preview
 *   7  quantification: cathaz makes Major qualitative (unless its chart says complex); all makes Minor quantitative
 *   8  DALs: no lowering holds every member; items at their function's DAL in system trees; the PSSA stops asking;
 *      a protection function under a Hazardous condition keeps DAL C
 *   9  RAM: the maintainability answer decides each page (and the R&M hub's cards); MSG-3 tied across the two plans
 *  10  HF scope: only the functions marked changed; the PRA only the risks picked; the ZSA from a zone list does not use CAD
 *  11  no page errors
 * Mutations (SL_MUT): nohold (AutoReq ignores the plan), noorphan (held rows offered for removal), noquant (the quant line
 * ignored), nodalrow (the DAL rule ignored), nolevels (the levels not read from the plan), nolane (no PASA lane), nowarn (no
 * warning before hiding work), noaps (the Autopilots not filtered), nochg (HF scope ignored).
 */
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? ' (' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 1200) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_MUT || '';
function mutate(file, body) {
    const rep = (a, b) => { if (body.indexOf(a) < 0) throw new Error('mutation site missing: ' + a.slice(0, 80)); body = body.split(a).join(b); };
    if (MUT === 'nohold' && file === 'assurance_modules.js') rep('const _P = _planPolicy();', 'const _P = null;');
    if (MUT === 'noorphan' && file === 'assurance_modules.js') rep("if(_heldIds.has(r.reqSource.sourceId) || (_P && _P.heldBack(r.reqSource))) return;", '');
    if (MUT === 'noquant' && file === 'assurance_modules.js') rep("const floor = P && P.quantFloor ? P.quantFloor() : '';", "const floor = '';");
    if (MUT === 'nodalrow' && file === 'support_modules.js') rep('const pr = P.dalRow(pg);', 'const pr = null;');
    if (MUT === 'nolevels' && file === 'req_trace.js') rep("return P && P.answer ? P.answer('sspp.lvl.' + type).split('|').filter(Boolean) : [];", 'return [];');
    if (MUT === 'nolane' && file === 'plan_autopilot.js') rep("set: [LANE('pasa', ['yes', 'own'], ['none'])]", 'set: []');
    if (MUT === 'nowarn' && file === 'plan_autopilot.js') rep("var warns = wires(key).filter(function (x) { return !x.same && x.warn; });", 'var warns = [];');
    if (MUT === 'noaps' && file === 'apx_autopilots.js') rep("var P = root.SLPlanPolicy, c = P && P.combinedApplied ? P.combinedApplied() : null; if (!c) return true;", 'return true;');
    if (MUT === 'nochg' && file === 'hf_autopilot.js') rep('function functions() { var all = allFunctions(); if (!changedOnly()) return all;', 'function functions() { var all = allFunctions(); return all;');
    return body;
}
(async () => {
    const idx = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), pol = fs.readFileSync(path.join(SITE, 'plan_policy.js'), 'utf8');
    check('0 plan_policy.js is loaded before the modules that read it', idx.indexOf('plan_policy.js?v=1.0') > 0 && idx.indexOf('plan_policy.js?v=1.0') < idx.indexOf('support_modules.js?v=') && idx.indexOf('plan_policy.js?v=1.0') < idx.indexOf('assurance_modules.js?v='));
    check('0 pins: plan_autopilot 3.2, program_plan 2.11, assurance 1.50, support 66.68, fc_auto_trees 2.2, req_trace 1.3, pasa 2.10, pssa 2.6, apx 1.9, hf 2.3, pra 2.12, zsa 1.12, ram_hub 1.4, hl1_showcase 15',
        ['plan_autopilot.js?v=3.2"', 'program_plan.js?v=2.11"', 'assurance_modules.js?v=1.50"', 'support_modules.js?v=66.68"', 'fc_auto_trees.js?v=2.2"', 'req_trace.js?v=1.3"', 'pasa_autopilot.js?v=2.10"', 'pssa_autopilot.js?v=2.6"', 'apx_autopilots.js?v=1.9"', 'hf_autopilot.js?v=2.3"', 'pra_autopilot.js?v=2.12"', 'zsa_autopilot.js?v=1.12"', 'ram_hub.js?v=1.4"', 'hl1_showcase.js?v=15"'].every(x => idx.indexOf(x) > 0));
    check('0 no em dash in plan_policy.js or this test', pol.indexOf(String.fromCharCode(0x2014)) < 0 && fs.readFileSync(__filename, 'utf8').indexOf(String.fromCharCode(0x2014)) < 0);

    // ---- 1 node --------------------------------------------------------------------------------------------------------
    globalThis.projectConfig = { planAuto: { answers: { 'sspp.reqkinds': 'prob|dal', 'sspp.dal': 'no' } } };
    delete require.cache[require.resolve(path.join(SITE, 'plan_policy.js'))];
    const P = require(path.join(SITE, 'plan_policy.js'));
    check('1 an answer not applied changes nothing', P.heldBack('gate-indep-or') === '' && P.dalLowering() === true && P.dalRow({}) === null);
    P.set('sspp.reqkinds', 'prob|dal|own', 'T'); P.set('sspp.dal', 'no', 'T'); P.set('sspp.budget', 'whole', 'T');
    check('1 applied: a kind left out is held back, a kept one runs; "our own way" is dropped', /no single failure/.test(P.heldBack('gate-indep-or')) && P.heldBack('fha-prob') === '' && P.list('sspp.reqkinds').join() === 'prob|dal'.split('|').join());
    check('1 the gate form of gate-indep is told apart (OR = no single failure, AND = independence)', P.kindOf(P.genOf({ generator: 'gate-indep', sourceId: 'ac:gate-indep:1', context: { gateType: 'OR' } })) === 'single' && P.kindOf(P.genOf({ generator: 'gate-indep', sourceId: 'ac:gate-indep:1', context: { gateType: 'AND' } })) === 'indep');
    check('1 budgets off holds back the event budgets only', /whole target/.test(P.heldBack('fta-event')) && P.heldBack('fha-prob') === '');
    check('1 no DAL lowering: the row rule holds every tree; items at their function\'s DAL: system trees only', P.dalRow({ treeLevel: 'aircraft' }).floorLevels === 0 && (P.set('sspp.dal', 'indep', 'T'), P.set('sspp.idal', 'fdal', 'T'), P.dalRow({ treeLevel: 'aircraft' }) === null && P.dalRow({ treeLevel: 'system' }).plan === 'idal'));
    P.set('sspp.quant', 'cathaz', 'T');
    check('1 the quantification line', P.quantFloor() === 'Hazardous' && (P.set('sspp.quant', 'all', 'T'), P.quantFloor() === 'Minor'));
    delete globalThis.projectConfig;

    let pw; try { pw = require('playwright'); } catch (_) { console.log('  SKIP  browser checks'); return done(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
    const srv = http.createServer((q, r) => {
        let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
        const f = path.join(SITE, path.normalize(p)); let b;
        try { if (fs.statSync(f).isDirectory()) throw 0; b = fs.readFileSync(f); } catch (_) { r.writeHead(404); return r.end(); }
        if (/\.js$/.test(f)) b = Buffer.from(mutate(path.basename(f), b.toString('utf8')));
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const brw = await pw.chromium.launch(), errs = [], tick = ms => new Promise(r => setTimeout(r, ms));
    try {
        const pg = await (await brw.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
        pg.on('pageerror', e => errs.push(String(e).slice(0, 300))); pg.on('dialog', d => d.dismiss().catch(() => {}));
        await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await tick(5000);
        await pg.evaluate(() => { document.documentElement.classList.remove('sl-auth-gate-blocked'); const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); if (window.__slDismissBootSplash) window.__slDismissBootSplash(); });
        await pg.addStyleTag({ content: '#signup-modal{display:none!important} .modal-overlay{display:none!important}' });
        await pg.evaluate(async () => { await loadHL1Demo(); }); await tick(12000);

        // ---- 2 the demo ------------------------------------------------------------------------------------------------
        const D = await pg.evaluate(() => ({ fill: window.__slHl1PlansFill, st: ['sspp', 'hfp', 'ramp'].map(k => SLPlanAuto.status(k).state), q: SLPlanPolicy.get('sspp.quant'), lv: SLPlanAuto.questions('sspp').filter(q => /^sspp\.lvl\./.test(q.k)).length, rt: SLReqTrace.TYPES.map(t => t.id).join(),
            lvk: SLPlanAuto.questions('sspp').filter(q => /^sspp\.lvl\./.test(q.k)).map(q => q.k.replace('sspp.lvl.', '')).join(), pasa: PROGRAM_PLAN.laneOn('pasa'), apx: PROGRAM_PLAN.laneOn('apx'),
            majTrees: (function () { const T = SLFcTrees; return T.groups('ac').filter(g => g.gov.severity === 'Major' && g.needsTree).length; })() }));
        check('2 the demo\'s plans are filled and Ready to issue', D.fill && D.fill.ok && D.st.every(s => s === 'ready'), D);
        check('2 applied: Major quantified (the demo has a tree for each); the PASA and its methods page in', D.q === 'catmaj' && D.majTrees > 0 && D.pasa && D.apx, D);
        check('2 the eight requirement level questions are req_trace.js\'s eight types', D.lv === 8 && D.lvk === D.rt, D);

        // ---- 3 one home ----------------------------------------------------------------------------------------------
        const H = await pg.evaluate(() => {
            const o = {}, RT = SLReqTrace;
            o.from = RT.pasaLevels('prob', null); o.pssa = RT.pssaLevels('hid', systemsData[0].id, null);
            RT.toggleLevel('crew', 'system', 'types'); o.after = SLPlanAuto.questions('sspp').find(q => q.k === 'sspp.lvl.crew') && projectConfig.planAuto.answers['sspp.lvl.crew'];
            RT.toggleLevel('crew', 'system', 'types');
            o.pasaM = SLPlanPolicy.methodText('pasa'); o.pssaM = SLPlanPolicy.methodText('pssa');
            switchTab('pasa'); return o;
        });
        check('3 the PASA reads the requirement levels from the plan, and the PSSA its system and item part', H.from.from === 'plan' && H.from.levels.join() === 'aircraft,system' && H.pssa.from === 'plan' && H.pssa.levels.join() === 'system,item', H);
        check('3 a level ticked on the PASA is written into the plan (one home)', H.after === 'aircraft|system', H);
        check('3 the PASA and PSSA method come from the plan\'s sentences', /interdependence analysis/i.test(H.pasaM) && /fault trees/i.test(H.pssaM) && /Major/.test(H.pasaM), H);
        await tick(1500);
        const Hm = await pg.evaluate(() => ({ card: !!document.querySelector('[data-paq-planmethod]'), txt: (document.querySelector('[data-paq-planmethod]') || {}).textContent || '' }));
        check('3 the PASA method card shows the plan\'s answer', Hm.card && /From the Safety Program Plan/.test(Hm.txt), Hm);
        const Hc = await pg.evaluate(() => { SLPasaAuto.ui.pick('pasa.coffe', 'no'); const a = projectConfig.planAuto.answers['sspp.combined']; SLPasaAuto.ui.pick('pasa.coffe', 'yes'); return { no: a, yes: projectConfig.planAuto.answers['sspp.combined'] }; });
        check('3 the PASA\'s CoFFE answer writes the plan\'s combined methods', Hc.no === 'interdep|mac' && Hc.yes === 'interdep|mac|coffe', Hc);

        // ---- 4 no PASA ----------------------------------------------------------------------------------------------
        const N = await pg.evaluate(async () => {
            const o = {}, A = SLPlanAuto;
            o.pages0 = ftaPages.length; o.ans0 = Object.keys(projectConfig.pasaAuto.fc || {}).length;
            A.answer('sspp.pasa', 'none'); A.setWhy('sspp.pasa', 'Derivative program: the systems are assessed straight from the AFHA.');
            const w = A.wires('sspp').find(x => x.k === 'sspp.pasa'); o.after = w && w.after; o.warn = w && w.warn;
            const keep = window.slConfirm; let asked = ''; window.slConfirm = async m => { asked = m; return false; };
            await A.ui.apply('sspp'); o.refused = PROGRAM_PLAN.laneOn('pasa'); o.asked = asked;
            window.slConfirm = async m => { asked = m; return true; };
            await A.ui.apply('sspp'); window.slConfirm = keep;
            o.lane = PROGRAM_PLAN.laneOn('pasa'); o.navHidden = (document.getElementById('snav-pasa') || {}).style ? document.getElementById('snav-pasa').style.display : '?'; o.apxTab = PROGRAM_PLAN.tabOn('interdep');
            o.guard = PROGRAM_PLAN._guardTab('interdep');
            const g = SLFcTrees.groups('ac'); o.need = g.filter(x => x.needsTree).length; o.noPasa = g.filter(x => x.noPasa).length;
            SLFcTrees.sweep({ quiet: true, noAsk: true }); o.pages1 = ftaPages.length; o.ans1 = Object.keys(projectConfig.pasaAuto.fc || {}).length;
            o.pssaFront = document.createElement('div');
            A.answer('sspp.pasa', 'yes'); A.apply('sspp'); o.back = PROGRAM_PLAN.laneOn('pasa');
            delete o.pssaFront; return o;
        });
        check('4 no PASA: the plan shows the lane going out, with a warning naming the hidden work', N.after === 'Out' && /PASA/.test(N.warn || '') && /hidden/.test(N.warn || ''), N);
        check('4 the warning is shown before applying; refused, nothing changes', /hidden/.test(N.asked) && N.refused === true, N);
        check('4 applied: the PASA page and its methods page disappear (the tab is guarded)', N.lane === false && N.navHidden === 'none' && N.apxTab === false && N.guard === 'plan-auto', N);
        check('4 no aircraft-level tree is asked for, and the PASA trees and answers are kept (hidden, not deleted)', N.need === 0 && N.noPasa > 0 && N.pages1 === N.pages0 && N.ans1 === N.ans0, N);
        check('4 answered back, the PASA returns', N.back === true, N);

        // ---- 5 the combined methods ------------------------------------------------------------------------------------
        const C = await pg.evaluate(() => { const A = SLPlanAuto; A.answer('sspp.combined', 'interdep|mac'); A.apply('sspp'); const a = SLApxAuto.apsOn().join(); A.answer('sspp.combined', 'interdep|mac|coffe'); A.apply('sspp'); return { a, b: SLApxAuto.apsOn().join() }; });
        check('5 the page offers only the Autopilots the plan uses', C.a === 'idp,mac' && C.b === 'idp,mac,cof', C);

        // ---- 6 AutoReq ---------------------------------------------------------------------------------------------------
        const R = await pg.evaluate(() => {
            const A = SLPlanAuto, o = {};
            const gens = sc => { const m = AutoReq.generate(undefined, sc); const c = {}; m.isNew.concat(m.isUpdated.map(u => u.next), m.unchanged.map(u => u.next)).forEach(x => { c[x.reqSource.generator] = (c[x.reqSource.generator] || 0) + 1; }); return { c, m }; };
            const base = gens('ac'); o.or0 = base.c['gate-indep-or'] || 0; o.ev0 = base.c['fta-event'] || 0;
            // a stored no-single-failure row: kept, never offered for removal
            const cand = base.m.isNew.find(x => x.reqSource.generator === 'gate-indep-or'); const row = JSON.parse(JSON.stringify(cand)); row.internalId = 990001; row.id = 'REQ-T-1'; acReqData.push(row);
            A.answer('sspp.reqkinds', 'indep|prob|monitor|protect|dal|limits'); A.answer('sspp.budget', 'whole'); A.apply('sspp');
            const after = gens('ac'); o.or1 = after.c['gate-indep-or'] || 0; o.ev1 = after.c['fta-event'] || 0; o.prob = after.c['fha-prob'] || 0;
            o.orphan = after.m.orphaned.some(r => r === row); o.find = after.m.findings.filter(f => f.kind === 'plan').map(f => f.text);
            AutoReq.recomputeFlags('ac'); o.flag = !!(row.reqSource && row.reqSource.orphan);
            acReqData.splice(acReqData.indexOf(row), 1);
            A.answer('sspp.objwhere', 'pssa'); A.apply('sspp');
            const ow = gens('ac'); o.objD = ow.m.isNew.concat(ow.m.isUpdated.map(u => u.next)).filter(x => x.reqSource.generator === 'fha-prob').map(x => x.derivationType + ':' + (x.reqSource.context || {}).setIn);
            A.answer('sspp.reqkinds', 'indep|prob|single|monitor|protect|dal|limits'); A.answer('sspp.budget', 'alloc'); A.answer('sspp.objwhere', 'fha'); A.apply('sspp');
            o.or2 = gens('ac').c['gate-indep-or'] || 0;
            return o;
        });
        check('6 a kind the plan leaves out is not offered, and the preview says why', R.or0 > 0 && R.or1 === 0 && R.find.some(t => /no single failure/.test(t)), R);
        check('6 a stored row of that kind is kept: not offered for removal, not flagged orphan', R.orphan === false && R.flag === false, R);
        check('6 budgets off: no event budgets, the failure condition objectives still written', R.ev0 > 0 && R.ev1 === 0 && R.prob > 0, R);
        check('6 the objective set in the PASA: derived from its tree', R.objD.length > 0 && R.objD.every(x => x === 'derived:pasa'), R);
        check('6 back to the plan\'s kinds, they are offered again', R.or2 === R.or0, R);

        // ---- 7 quantification ---------------------------------------------------------------------------------------
        const Q = await pg.evaluate(() => {
            const A = SLPlanAuto, o = {};
            A.answer('sspp.quant', 'cathaz'); const w = A.wires('sspp').find(x => x.k === 'sspp.quant'); o.warn = w && w.warn;
            A.apply('sspp');
            const maj = acFhaData.find(r => r.severity === 'Major'), cp0 = maj.chartProps;
            o.d1 = AutoReq.decideAnalysisDepth(Object.assign({}, maj, { chartProps: {} })).branch;
            o.d2 = AutoReq.decideAnalysisDepth(Object.assign({}, maj, { chartProps: { isSimple: false, isRedundant: false } })).mode;
            o.r1 = SLFcTrees.route(Object.assign({}, maj, { chartProps: {} }));
            A.answer('sspp.quant', 'all'); A.apply('sspp');
            const mi = acFhaData.find(r => r.severity === 'Minor') || { severity: 'Minor', chartProps: {} };
            o.m1 = AutoReq.decideAnalysisDepth(mi).mode; o.m2 = SLFcTrees.route(mi);
            A.answer('sspp.quant', 'catmaj'); A.apply('sspp'); o.back = AutoReq.decideAnalysisDepth(Object.assign({}, maj, { chartProps: {} })).mode;
            maj.chartProps = cp0; return o;
        });
        check('7 cathaz: the plan warns which trees it would drop before applying', /fault tree/.test(Q.warn || ''), Q);
        check('7 cathaz: a Major failure condition is qualitative, unless its chart says complex', Q.d1 === 'plan-major-qualitative' && Q.r1 === 'qual' && Q.d2 === 'qual-quant', Q);
        check('7 all: a Minor failure condition is quantitative', Q.m1 === 'qual-quant' && Q.m2 === 'quant', Q);
        check('7 catmaj: the 1309 chart decides again', Q.back === 'qual-quant', Q);

        // ---- 8 DALs ---------------------------------------------------------------------------------------------------
        const L = await pg.evaluate(() => {
            const A = SLPlanAuto, o = {};
            const bases = () => { const b = {}; ftaPages.forEach(p => (function w(n) { if (!n) return; const d = n._dalDerivation; if (d) b[d.basis + (d.plan ? '/' + d.plan : '')] = (b[d.basis + (d.plan ? '/' + d.plan : '')] || 0) + 1; (n.children || n._children || []).forEach(w); })(p.root)); return b; };
            propagateDalAllRoots(); o.b0 = bases();
            A.answer('sspp.dal', 'no'); const w = A.wires('sspp').find(x => x.k === 'sspp.dal'); o.warn = w && w.warn; A.apply('sspp'); propagateDalAllRoots(); o.b1 = bases();
            A.answer('sspp.dal', 'indep'); A.answer('sspp.idal', 'fdal'); A.apply('sspp'); propagateDalAllRoots(); o.b2 = bases();
            o.sysReduced = 0; ftaPages.filter(p => p.treeLevel === 'system').forEach(p => (function w(n) { if (!n) return; const d = n._dalDerivation; if (d && (d.basis === 'option1' || d.basis === 'option2' || d.basis === 'row-hold')) o.sysReduced++; (n.children || n._children || []).forEach(w); })(p.root));
            A.answer('sspp.idal', 'arch'); A.apply('sspp'); propagateDalAllRoots(); o.b3 = bases();
            // a protection function: AND(house, basic) under a Hazardous (DAL B) failure condition, option 1
            A.answer('sspp.dalspecial', 'legacy|protect'); A.apply('sspp');
            const root = { id: 'T1', type: 'gate', gateType: 'AND', dalOption: 'opt1', indepClaim: 'claimed', children: [{ id: 'T2', type: 'house', name: 'Engine fire' }, { id: 'T3', type: 'basic', name: 'Fire protection fails' }] };
            allocateDAL(root, 'B', new Set(), null); o.prot = root.children[1].allocatedDAL; o.protD = root.children[1]._dalDerivation && root.children[1]._dalDerivation.protectFloor;
            A.answer('sspp.dalspecial', 'legacy|protect|fdala'); A.apply('sspp'); propagateDalAllRoots();
            return o;
        });
        check('8 no DAL lowering: the plan warns, then every reduction is held and says the plan holds it', /goes back/.test(L.warn || '') && ((L.b0.option1 || 0) + (L.b0.option2 || 0)) > 0 && !L.b1.option1 && !L.b1.option2 && (L.b1['compliance-basis/dal'] || 0) > 0, L);
        check('8 items at their function\'s DAL: no reduction in a system tree, aircraft trees still reduce', L.sysReduced === 0 && (L.b2['compliance-basis/idal'] || 0) >= 0 && ((L.b2.option1 || 0) + (L.b2.option2 || 0)) > 0, L);
        check('8 back to the architecture: the reductions return', JSON.stringify(L.b3) === JSON.stringify(L.b0), L);
        check('8 a protection function under a Hazardous condition keeps DAL C', L.prot === 'C' && L.protD === true, L);

        // ---- 9 RAM ------------------------------------------------------------------------------------------------------
        const M = await pg.evaluate(() => {
            const A = SLPlanAuto, o = {};
            A.answer('ramp.mx', 'lora'); A.apply('ramp');
            o.mttr = PROGRAM_PLAN.laneOn('ram-mttr'); o.test = PROGRAM_PLAN.laneOn('ram-testab'); o.lora = PROGRAM_PLAN.laneOn('ram-lora'); o.tabMx = PROGRAM_PLAN.tabOn('ram-mx'); o.tabLora = PROGRAM_PLAN.tabOn('ram-lora');
            switchTab('ram-hub'); return o;
        });
        await tick(800);
        const Mh = await pg.evaluate(() => { const h = document.getElementById('ram-hub-host'); const t = h ? h.textContent : ''; const A = SLPlanAuto; A.answer('ramp.mx', 'mttr|test'); A.apply('ramp'); A.answer('ramp.msg3', 'own0'); const mm = A.mismatches('sspp').concat(A.mismatches('ramp')).map(x => x.msg); A.answer('ramp.msg3', 'msg3'); return { mttrCard: /MTTR \/ MDT Task Ledger/.test(t), loraCard: /LORA/.test(t), mm }; });
        check('9 the maintainability answer decides each page: LORA only hides repair times and testability', M.mttr === false && M.test === false && M.lora === true && M.tabMx === false && M.tabLora === true, M);
        check('9 the R&M hub shows only the pages in the program', Mh.loraCard && !Mh.mttrCard, Mh);
        check('9 MSG-3: safety tasks handed to MSG-3 with a RAM plan that does not use it is a pick to fix, in both plans', Mh.mm.filter(m => /MSG-3/.test(m)).length === 2, Mh);

        // ---- 10 HF, PRA, ZSA ------------------------------------------------------------------------------------------------
        const X = await pg.evaluate(() => {
            const A = SLPlanAuto, o = {};
            o.f0 = SLHfAuto.functions().length;
            A.answer('hfp.need', 'changed'); A.apply('hfp'); o.f1 = SLHfAuto.functions().length;
            SLHfAuto.setChanged(acFunctionsData[0].internalId, true); o.f2 = SLHfAuto.functions().length; o.kept = Object.keys(projectConfig.hfAuto.answers).length;
            A.answer('hfp.need', 'full'); A.apply('hfp'); o.f3 = SLHfAuto.functions().length;
            const k0 = ((SLPraAuto.compute() || {}).risks || []).map(r => r.kind);
            A.answer('sspp.pra', 'bird'); A.apply('sspp'); const k1 = ((SLPraAuto.compute() || {}).risks || []).map(r => r.kind);
            A.answer('sspp.pra', 'rotor|tire|bird|fire|hirf|fluid|ice'); A.apply('sspp');
            o.k0 = Array.from(new Set(k0)).join(); o.k1 = Array.from(new Set(k1)).join();
            o.z0 = !!SLZsaAuto.compute(); A.answer('sspp.zsa', 'list'); A.apply('sspp'); o.z1 = !!SLZsaAuto.compute(); A.answer('sspp.zsa', 'cad'); A.apply('sspp'); o.z2 = !!SLZsaAuto.compute();
            return o;
        });
        check('10 HF scope "changed": only the functions marked changed, answers kept; full scope brings back every function', X.f0 > 1 && X.f1 === 0 && X.f2 === 1 && X.f3 === X.f0 && X.kept > 0, X);
        check('10 the PRA works through only the risks the plan picks', X.k0.split(',').length > 1 && X.k1 === 'BIRD', X);
        check('10 the ZSA from a zone list does not work zones out from the CAD model; from CAD it does', X.z0 && !X.z1 && X.z2, X);
        check('11 no page errors', !errs.length, errs);
    } catch (e) { fail++; console.log('  FAIL  ' + (e && e.stack || e)); }
    await brw.close(); srv.close(); done();
})();
function done() { console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation ' + MUT + ')' : '')); process.exit(fail ? 1 : 0); }
