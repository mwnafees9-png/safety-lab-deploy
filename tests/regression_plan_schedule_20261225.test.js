/* regression_plan_schedule_20261225.test.js: the plans' milestones, Gantt charts and gate reviews (plan_schedule.js), and
 * the questions about how a program is run and what each analysis covers (plan_questions.js, plan_autopilot.js 4.0).
 *
 * Waqas, 25 Dec 2026: "I want a ghantt chart of safety deliverables in the safety plan and a ghantt chart in all the
 * respective plan for their deliverables tied to specific milestones"; "as long as those deliverables are provide you can
 * proceed with the review, you can still proceed with the review with explanations provided ... tied to specific action
 * items"; "the choices should be around how different teams plans vary"; "they need to define the scope of the analyses so
 * questions need to be asked around those and then which milestone they need to be delivered by".
 *
 * MUTATION PROOFS (SL_SCH_MUTATE): noaction (an explanation alone is enough), nowhy (an action alone is enough), closedok (a
 * closed action counts), nocarry (what an earlier milestone is owed is forgotten), stale (a changed deliverable still
 * counts), madeup (a date is invented), status (a state gets into the plan), alias (older section text is lost), serial (finished and preliminary are
 * treated alike), order (an order the milestones do not allow is not said).
 * Run: node tests/regression_plan_schedule_20261225.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_SCH_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? ' (' + JSON.stringify(d).slice(0, 900) + ')' : '')); } };
const M = { noaction: ['plan_schedule.js', "open.length ? [] : [acts.length ?", "true ? [] : [acts.length ?"], nowhy: ['plan_schedule.js', "x.why ? [] : ['an explanation']", "[]"], closedok: ['plan_schedule.js', "return a.state === 'open'; });\n            x.needs", "return true; });\n            x.needs"],
    nocarry: ['plan_schedule.js', "if (!here && (x.state === 'provided' || later)) return;", "if (!here) return;"], stale: ['plan_schedule.js', "s.state === 'reopened' ? 'changed' : 'open'", "s.state === 'reopened' ? 'provided' : 'open'"], madeup: ['plan_schedule.js', "date: o.date || '',", "date: o.date || '2027-01-01',"],
    serial: ['plan_schedule.js', "[l.type === 'prelim' ? 'first' : 'final']); });", "['first']); });"], order: ['plan_schedule.js', "if (l.type !== 'side' && at >= g.first) out.push", "if (false) out.push"],
    status: ['plan_schedule.js', "Decided: x.decided ? 'Yes' : 'Suggested' }", "Decided: x.decided ? 'Yes' : 'Suggested', State: x.state }"], alias: ['plan_autopilot.js', "return was.length ? {", "return false ? {"] };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slsch-'));
['plan_questions.js', 'plan_schedule.js', 'plan_autopilot.js'].forEach(f => { let b = fs.readFileSync(path.join(SITE, f), 'utf8'); if (MUT && M[MUT][0] === f) { if (b.indexOf(M[MUT][1]) < 0) { console.log('mutation text not found'); process.exit(2); } b = b.replace(M[MUT][1], M[MUT][2]); } fs.writeFileSync(path.join(dir, f), b); });
console.log('regression_plan_schedule_20261225' + (MUT ? ' [mutation ' + MUT + ']' : ''));
global.projectConfig = { regulation: 'Part 25' };
const P = require(path.join(dir, 'plan_autopilot.js')), S = require(path.join(dir, 'plan_schedule.js')), Q = require(path.join(dir, 'plan_questions.js'));
const throws = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
const pc = () => global.projectConfig, plain = t => String(t).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

process.on('uncaughtException', e => { console.log('  FAIL  stopped early (' + e.message.slice(0, 300) + ')'); process.exit(1); });
// ---------- the questions ----------
const team = Q.TEAM.ramp.concat(Q.TEAM.hfp);
check('Q1 each question about how the program is run has two or more ways, each with what it means, its plan sentence and well formed handoffs', team.filter(t => t.type !== 'num').every(t => t.o.length >= 2 && t.o.every(o => o[1] && o[2].length > 20 && /\.$/.test(o[3]) && Array.isArray(o[4]) && Array.isArray(o[5]) && o[4].every(f => f.length === 4 && f[2]) && o[5].every(f => f.length === 5 && f[4]))));
check('Q2 every handoff names a discipline the plans know and a milestone that exists', team.concat([{ o: Q.CREDIT }]).every(t => (t.o || []).every(o => o[4].concat(o[5]).every(f => (Q.NODES[f[1]] || ['hf', 'ram', 'design', 'verification', 'authority', 'program'].includes(f[1])) && (f[3] === '' || S.msOf(f[3]))))));
check('Q3 no em dash in the questions or the schedule', !/\u2014/.test(fs.readFileSync(path.join(SITE, 'plan_questions.js'), 'utf8') + fs.readFileSync(path.join(SITE, 'plan_schedule.js'), 'utf8')));
const PICK = { 'hfp.need': 'full', 'hfp.crew': 'two', 'ramp.need': 'full', 'ramp.life': 'yes', 'ramp.mttr': 'mock', 'hfp.maint': 'yes', 'ramp.msg3': 'msg3', 'sspp.kind': 'new', 'sspp.pasa': 'yes' };
const fillAll = () => { for (let r = 0; r < 4; r++) ['sspp', 'hfp', 'ramp'].forEach(k => { P.forget(); P.questions(k).forEach(q => { if (((pc().planAuto || {}).answers || {})[q.k] || /^(due|link)\./.test(q.k)) return; if (q.type === 'num') return P.answer(q.k, 97.5); const o = q.opts.filter(x => !/^(none|none0|own|no)$/.test(x[0]))[0]; if (PICK[q.k] || o) P.answer(q.k, PICK[q.k] || o[0]); }); }); P.forget(); };
fillAll();
const ids = P.assessments().map(a => a.id).filter(i => !/-team$/.test(i));
const all = ['sspp', 'hfp', 'ramp'].reduce((a, k) => a.concat(P.questions(k)), []);
check('Q4 every analysis in the three plans is asked which milestones it is due at, and every one but the plan itself and the assumptions what it covers', ids.length >= 28 && ids.every(i => all.some(q => q.k === 'due.' + i)) && ids.filter(i => !['spp', 'asm'].includes(i)).every(i => all.some(q => q.k === 'scope.' + i)), ids.filter(i => !all.some(q => q.k === 'due.' + i)));
P.answer('sspp.pasa', 'none'); P.setWhy('sspp.pasa', 'single system aircraft'); P.forget();
check('Q5 an analysis the plan leaves out is not asked about', !P.questions('sspp').some(q => q.k === 'scope.pasa' || q.k === 'due.pasa')); P.answer('sspp.pasa', 'yes'); P.forget();
check('Q6 the number: only a real percentage is taken, and leaving it blank is not a gap', throws(() => P.answer('ramp.target', '140'), /number from/) && throws(() => P.answer('ramp.target', 'high'), /number from/) && (() => { P.answer('ramp.target', ''); P.forget(); const ok = !P.gaps('ramp').some(g => /What will the number be/.test(g)); P.answer('ramp.target', '97.5%'); return ok && pc().planAuto.answers['ramp.target'] === '97.5'; })());
P.answer('scope.afha', ['all', 'changed']); P.forget();
check('Q7 a scope that contradicts itself is a pick to fix', P.mismatches('sspp').some(m => m.k === 'scope.afha')); P.answer('scope.afha', ['all', 'ground']); P.forget();
P.answer('ramp.mttr', 'desk'); P.forget();
check('Q8 the two plans check each other: repair trials one plan offers and the other does not use', P.mismatches('hfp').some(m => m.k === 'hfp.maint')); P.answer('ramp.mttr', 'mock'); P.forget();
const flows = P.doc('ramp').find(b => b.name === 'disc');
check('Q9 the answers draw the handoffs: suppliers, operators and the maintenance side appear with what passes and when', flows && /Suppliers/.test(flows.svg) && /Operators/.test(flows.svg) && /design reviews?|contract award|Before/i.test(flows.svg));
const outs = ['sspp', 'hfp', 'ramp'].reduce((a, k) => a.concat(P.outputsOf(k)), []).map(o => o.what.toLowerCase().replace(/^the /, ''));
check('Q10 no deliverable is listed twice, in one plan or across them (no duplicates)', new Set(outs).size === outs.length, outs.filter((o, i) => outs.indexOf(o) !== i));

// ---------- the milestones and the charts ----------
check('S1 no milestone has a date until someone gives one, and the chart and the plan say so', S.milestones().every(m => m.date === '') && /no date/.test(S.gantt('sspp')[0].svg) && /Not to scale/.test(S.gantt('sspp')[0].svg) && S.msRows().every(r => r.Date === 'To be set'));
check('S2 looking at the plans and charts writes nothing to the project', pc().programSchedule === undefined);
check('S3 suggested milestones are drawn as suggestions until the plan decides', S.raw('sspp').every(d => !d.decided) && /Suggested, not decided yet/.test(S.gantt('sspp').map(g => g.svg).join('')));
check('S4 a gate counts only what the plan has decided', S.gate('srr').due.filter(x => !/-team$/.test(x.gid)).length === 0 && S.gate('srr').undecided.length > 5);
['sspp', 'hfp', 'ramp'].forEach(k => P.useSuggested(k)); P.forget();
['sspp', 'hfp', 'ramp'].forEach(k => { const g = S.gantt(k), bars = (g[0].svg.match(/data-gantt-bar=/g) || []).length, f = P.doc(k).filter(b => b.k === 'fig' && /^gantt/.test(b.name)), gids = new Set(S.raw(k).filter(d => d.dir !== 'in').map(d => d.gid)); check('S5 ' + k + ': one Gantt chart in the plan, one page, one row for each analysis, no deliverable left out of it', g.length === 1 && f.length === 1 && g[0].h <= 1000 && [...gids].every(i => g[0].svg.includes('data-gantt-bar="' + i + '"')) && bars === S.ganttRows(k).length && S.raw(k).filter(d => d.dir !== 'in').every(d => S.ganttRows(k).some(r => r.D.some(x => x.out === d.out))), { n: g.length, bars, h: g[0].h }); });
check('S6 a date is a real date', throws(() => S.setMs('pdr', 'date', '2027-02-30'), /not a date/) && throws(() => S.setMs('pdr', 'date', 'June'), /not a date/));
const D = { start: '2026-01-05', srr: '2026-09-01', pdr: '2027-06-01', cdr: '2028-06-01', ff: '2029-06-01', tc: '2030-12-01', eis: '2031-03-01' }; Object.keys(D).forEach(k => S.setMs(k, 'date', D[k]));
const xOf = (svg, id) => { const m = new RegExp('data-gantt-due="' + id.replace(/[.@]/g, '\\$&') + '"').exec(svg); if (!m) return null; const p = svg.lastIndexOf('<path d="M', m.index); return parseFloat(svg.slice(p + 10)); };
const svgA = S.gantt('sspp').map(g => g.svg).join(''), x0 = xOf(svgA, 'afha@srr'), x1 = xOf(svgA, 'pssa@pdr'), x2 = xOf(svgA, 'pssa@cdr'), day = d => Date.parse(d), span = (day(D.eis) - day(D.start));
check('S7 with every date set the chart is to scale', /Drawn to scale/.test(svgA) && Math.abs((x2 - x1) / (868 - 372) - (day(D.cdr) - day(D.pdr)) / span) < 1e-6 && Math.abs((x1 - x0) / (868 - 372) - (day(D.pdr) - day(D.srr)) / span) < 1e-6, [x0, x1, x2]);
S.setMs('pdr', 'date', '2027-12-01'); check('S8 moving a milestone moves everything due at it', xOf(S.gantt('sspp').map(g => g.svg).join(''), 'pssa@pdr') > x1 + 20 && /2027-12-01/.test(P.outputsOf('sspp').find(o => o.id === 'pssa.trees').due));
S.setMs('cdr', 'date', '2027-01-01'); check('S9 dates out of order are said, and the chart stops claiming a scale', S.dateProblems().length === 1 && /out of order/.test(S.gantt('sspp')[0].svg)); S.setMs('cdr', 'date', D.cdr); S.setMs('pdr', 'date', D.pdr);
const T = S.addMs('TRR', 'Test readiness review', 'cdr'); check('S10 a program can add its own milestone, in place, and pick it', S.milestones().map(m => m.code).join() === 'Start,SRR,PDR,CDR,TRR,FF,TC,EIS' && P.QBY['due.ssa'].opts.some(o => o[0] === T) && throws(() => S.addMs('pdr', '', 'cdr'), /already/)); S.dropMs(T);
S.holdMs('ff', false); check('S11 a milestone the program does not hold hands what was due at it to the next', S.stages('ff').length === 1 && S.stages('ff')[0].m.id === 'tc'); S.holdMs('ff', true);
const planTxt = JSON.stringify(P.doc('sspp').concat(P.doc('hfp'), P.doc('ramp')).filter(b => b.name === 'due' || b.name === 'milestones' || /^gantt/.test(b.name || '')));
check('S12 the plan carries dates, never where the work stands', !/provided"|"open"|accepted by|GA-\d/i.test(planTxt.replace(/Decided|Deliverable/g, '')) && !/State/.test(planTxt));

// ---------- one after the other, or in parallel ----------
const L0 = JSON.stringify(pc().planAuto.answers), lk = q => P.QBY['link.' + q], start = g => S.milestones()[S.begin(g, S.groups())].id;
check('L1 every analysis that rests on another in the plans is asked: one after the other, on the preliminary issue, or in parallel', ids.every(i => (P.preds(i).length > 0) === all.some(q => q.k === 'link.' + i)) && P.preds('pssa').join() === 'pasa,sfha,ram-pred' && /in parallel/.test(lk('pasa').text) && ids.filter(i => P.preds(i).length).length >= 20, ids.filter(i => (P.preds(i).length > 0) !== all.some(q => q.k === 'link.' + i)));
check('L2 nothing rests on itself, however far back', (() => { const seen = {}, go = (i, path) => { if (path.includes(i)) return false; if (seen[i]) return true; const ok = (Q.PRED[i] || []).every(p => go(p, path.concat([i]))); seen[i] = 1; return ok; }; return Object.keys(Q.PRED).every(i => go(i, [])); })());
check('L3 the suggested order fits the suggested milestones', ['sspp', 'hfp', 'ramp'].every(k => !P.mismatches(k).some(m => /^link\./.test(m.k))), P.mismatches('sspp').concat(P.mismatches('hfp'), P.mismatches('ramp')));
P.pickLink('pasa', 'afha', 'after'); P.forget();
check('L4 the PASA waiting for a finished AFHA, both due at SRR, is a pick to fix, in words', /first issue is due at SRR, but the work waits for the final issue of the Aircraft FHA, due at SRR/.test((P.mismatches('sspp').find(m => m.k === 'link.pasa') || {}).msg || ''));
P.answer('due.pasa', ['pdr', 'cdr']); P.answer('due.pssa', ['cdr', 'tc']); P.forget();
check('L5 with the PASA moved to PDR the order fits, and the chart starts it at SRR with an arrow from the AFHA', !P.mismatches('sspp').some(m => m.k === 'link.pasa') && start('pasa') === 'srr' && /data-gantt-link="afha(>|&gt;)pasa"/.test(S.gantt('sspp')[0].svg));
P.pickLink('pasa', 'afha', 'side'); P.forget();
check('L6 in parallel: no arrow, it starts with the AFHA, and the plan says so', !/data-gantt-link="afha(>|&gt;)pasa"/.test(S.gantt('sspp')[0].svg) && start('pasa') === 'start' && P.doc('sspp').some(b => /The PASA will run in parallel with the aircraft FHA, and will not be final before it is\./.test(b.text || '')));
P.pickLink('pssa', 'pasa', 'prelim'); P.forget(); check('L7 on the preliminary issue: it starts at the first issue, not the last', start('pssa') === 'pdr'); P.pickLink('pssa', 'pasa', 'after'); P.answer('due.pssa', ['tc']); P.forget(); check('L8 one after the other: it starts at the last issue', start('pssa') === 'cdr');
P.answer('due.pasa', ['tc']); P.answer('due.pssa', ['cdr']); P.pickLink('pssa', 'pasa', 'side'); P.forget(); check('L9 in parallel but final before the work it rests on is a pick to fix', /rests on the PASA, final at TC/.test((P.mismatches('sspp').find(m => m.k === 'link.pssa') || {}).msg || ''));
delete pc().planAuto.answers['link.pssa']; P.forget(); check('L10 an unanswered order is a gap in the plan', P.gaps('sspp').some(g => /PSSAs wait for the work they rest on/.test(g)), P.gaps('sspp').slice(0, 3));
pc().planAuto.answers = JSON.parse(L0); P.forget();
P.answer('sspp.pasa', 'none'); P.setWhy('sspp.pasa', 'x'); P.forget(); check('L11 an analysis left out is no longer something to wait for', !P.preds('pssa').includes('pasa') && !/data-gantt-bar="pasa"/.test(S.gantt('sspp')[0].svg)); pc().planAuto.answers = JSON.parse(L0); P.forget();
check('L12 rows are numbered so nothing sits above what it rests on', ['sspp', 'hfp', 'ramp'].every(k => { const R = S.ganttRows(k); return R.every(r => r.links.every(l => { const p = R.find(x => x.gid === l.from); return !p || p.n < r.n; })); }));

// ---------- the gate review ----------
const G = () => S.gate('srr'), n0 = G().due.length;
check('G1 nothing provided: not ready, and recording is refused with the names of what is missing', n0 > 5 && G().verdict === 'blocked' && throws(() => S.record('srr'), /cannot be recorded yet[\s\S]*Aircraft failure conditions/));
G().due.forEach(x => S.provide(x.id));
check('G2 everything provided: ready', G().verdict === 'ready' && G().missing.length === 0, G().missing.map(x => x.id));
check('G3 accepting in the gate is the same acceptance the plan keeps, one record', P.acceptance('sspp').find(o => o.id === 'afha.fc').state === 'accepted');
global.acFhaData = [{ fcId: 'FC-1', severity: 'Major', fcDesc: 'x' }]; P.forget(); S.provide('pasa.newfc@srr');   // the PASA's own list counts the same rows: accepted again
check('G4 a deliverable changed after it was accepted is missing again', G().missing.some(x => x.out === 'afha.fc' && x.state === 'changed') && G().verdict === 'blocked');
S.setWhy('srr', 'afha.fc', 'The FHA review meets the week after. The review goes ahead on the draft.');
check('G5 an explanation alone is not enough', G().verdict === 'blocked' && (G().blocked.find(x => x.out === 'afha.fc') || { needs: [] }).needs.join() === 'an action');
check('G6 an action needs words, an owner and a due date that is not past', throws(() => S.addAction('srr', 'afha.fc', { owner: 'Safety', due: '2030-01-01' }), /what will be done/) && throws(() => S.addAction('srr', 'afha.fc', { text: 'x', due: '2030-01-01' }), /owner/) && throws(() => S.addAction('srr', 'afha.fc', { text: 'x', owner: 'Safety' }), /due date/) && throws(() => S.addAction('srr', 'afha.fc', { text: 'x', owner: 'Safety', due: '2020-01-01' }), /past/));
const a1 = S.addAction('srr', 'afha.fc', { text: 'Finish the FHA review', owner: 'Safety', due: '2099-10-01' });
check('G7 with an explanation and an action the review can go ahead', G().verdict === 'actions' && /^GA-001-[A-Z2-9]{2}$/.test(a1));
S.setWhy('srr', 'afha.fc', ''); check('G8 an action alone is not enough', G().verdict === 'blocked'); S.setWhy('srr', 'afha.fc', 'Goes ahead on the draft.');
S.closeAction(a1, 'Reviewed on the draft'); check('G9 a closed action does not answer for something still missing', G().verdict === 'blocked' && /closed/.test((G().blocked[0] || { needs: [] }).needs.join())); S.reopenAction(a1);
const r1 = S.record('srr', 'Held in person'); const frozen = JSON.stringify(r1);
check('G10 the record keeps what was missing, why, and the actions', r1.outcome === 'Went ahead with actions' && r1.items.filter(i => i.state !== 'provided').every(i => i.why && i.actions.length));
S.provide('afha.fc@srr'); const r2 = S.record('srr');
check('G11 a recorded review never changes; holding it again adds another', S.reviews('srr').length === 2 && JSON.stringify(S.reviews('srr')[0]) === frozen && r2.outcome === 'Went ahead with everything provided');
S.unprovide('spp.obj@srr');
const pd = S.gate('pdr'), c = pd.due.find(x => x.out === 'spp.obj');
check('G12 what SRR never got is carried into PDR and answered for there', c && c.carried === 'srr' && c.missing);
check('G13 a deliverable due at both is asked for once at the later one, not twice', pd.due.filter(x => x.out === 'sfha.fc').length === 1 && !pd.due.find(x => x.out === 'sfha.fc').carried);
S.setWhy('pdr', 'spp.obj', 'w'); S.addAction('pdr', 'spp.obj', { text: 'y', owner: 'Safety', due: '2099-01-01' }); const free = S.actions(a => a.state === 'open').pop().id; S.linkAction(free, 'sfha.fc');
check('G14 one action can answer for several deliverables', S.gate('pdr').due.find(x => x.out === 'sfha.fc').actions.map(a => a.id).join() === free);
const gd = P.gateDoc('srr', r1).map(b => (b.text || '') + JSON.stringify(b.rows || '')).join('\n');
check('G15 the written record carries the outcome, the explanation and the action with its owner and date', /Went ahead with actions/.test(gd) && /Goes ahead on the draft/.test(gd) && /GA-001-[A-Z2-9]{2}: Finish the FHA review \(Safety, due 2099-10-01\)/.test(gd));
check('G16 the status report says where each milestone stands', (() => { const t = P.statusDoc('sspp').find(b => b.name === 'st-gates'); return t && /Went ahead/.test(t.rows.find(r => /^SRR/.test(r.Milestone)).Review); })());
// ---------- what was already in a plan ----------
pc().planAuto.authored['ramp|Allocation and growth'] = { text: 'Our growth curve is planned.', by: 'A', at: '2026-11-11' }; pc().planAuto.authored['ramp|Other reliability analyses'] = { text: 'Cost is estimated yearly.', by: 'A', at: '2026-11-11' }; P.forget();
const au = P.doc('ramp').map(b => b.text || '').join('\n');
check('A1 text written under a section that was renamed is still in the plan', /Our growth curve is planned/.test(au) && /Cost is estimated yearly/.test(au));
const IDX = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), at = s => IDX.indexOf(s);
check('A2 the page loads the questions and the schedule before the Plan Autopilot', at('plan_questions.js?v=1.0') > 0 && at('plan_questions.js?v=1.0') < at('plan_autopilot.js?v=4.0') && at('plan_schedule.js?v=1.0') < at('plan_autopilot.js?v=4.0') && at('plan_schedule.js?v=1.0') > 0);
console.log('\n' + pass + ' passed, ' + fail + ' failed'); fs.rmSync(dir, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
