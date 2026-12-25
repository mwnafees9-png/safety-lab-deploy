/* regression_ram_autopilot_20261225.test.js: the RAM Autopilot (ram_engine.js, ram_autopilot.js) and its AI skills.
 *
 * Waqas, 25 Dec 2026: "we need a full RAM autopilot suite as well"; "make sure we create AI skills for these and proper
 * simulation"; "link every thing back to the RAM plan". And the standing rule: "we cant fabricate reliability numbers".
 *
 * MUTATION PROOFS (SL_RAM_MUTATE): avg (home and away averaged for each part instead of for the aircraft), carry (what was
 * already out is forgotten on the way home), rng (the old random stream), guess (a missing repair time becomes 2 hours), trees
 * (the fault trees' refusal is ignored), numbers (a number the AI made up gets in), quote (a repair time not in the document
 * gets in), plan (the plan does not decide the steps), stale (an old simulation passes as current), hold (a number held back
 * is printed).
 * Run: node tests/regression_ram_autopilot_20261225.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_RAM_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? ' (' + JSON.stringify(d).slice(0, 700) + ')' : '')); } };
const M = { avg: ['ram_engine.js', 'return { dr: (Math.exp(lh) + Math.exp(la)) / 2, home:', 'return { dr: Math.exp((lh + la) / 2) * (1 - 0) - (Math.exp(lh) - Math.exp(la)) * 0.1, home:'], carry: ['ram_engine.js', 'atLeast(n - x, m + 1 - x, p)', 'atLeast(n, m + 1, p)'],
    rng: ['ram_engine.js', 'return (t >>> 0) / 4294967296; };', 'return Math.pow((t >>> 0) / 4294967296, 1.02); };'], guess: ['ram_autopilot.js', "x.miss = [].concat(", "if (!x.mttr) x.mttr = 2; x.miss = [].concat("], trees: ['ram_autopilot.js', "if (!t.ok) throw fail('The fault trees", "if (false) throw fail('The fault trees"],
    numbers: ['ram_autopilot.js', 'if (odd.length) throw', 'if (false) throw'], quote: ['ram_autopilot.js', ".indexOf(q.replace(/\\s+/g, ' ')) < 0) return;", ".indexOf(q.replace(/\\s+/g, ' ')) < -1) return;"], plan: ['ram_autopilot.js', "function dispatchOn() { return A('ramp.dispatch') !== 'no'; }", 'function dispatchOn() { return true; }'],
    stale: ['ram_autopilot.js', "stale: s.fp !== M('simfp', simFp)", 'stale: false'], hold: ['ram_autopilot.js', "function mayState() { return ", "function mayState() { return true || "] };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slram-')); let hit = !MUT;
['ram_engine.js', 'ram_autopilot.js'].forEach(f => { let b = fs.readFileSync(path.join(SITE, f), 'utf8'); if (MUT && M[MUT][0] === f) { if (b.indexOf(M[MUT][1]) >= 0) hit = true; b = b.replace(M[MUT][1], M[MUT][2]); } fs.writeFileSync(path.join(dir, f), b); });
if (!hit) { console.log('mutation text not found'); process.exit(2); }
console.log('regression_ram_autopilot_20261225' + (MUT ? ' [mutation ' + MUT + ']' : ''));
const EN = require(path.join(dir, 'ram_engine.js')); const throws = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } }; const near = (a, b, t) => Math.abs(a - b) <= t;

// ---------- the math ----------
const O = { L: 1, fh: 3000, away: 1, prep: 0.5, order: 8, kit: false };
// by hand: every one of the 2^4 x 2^4 ways four units can fail on the way out and back
const brute = (n, out, p) => { let away = 0, home = 0; for (let a = 0; a < 1 << n; a++) for (let b = 0; b < 1 << n; b++) { let w = 1, qa = 0; for (let i = 0; i < n; i++) { const f = a >> i & 1; w *= f ? p : 1 - p; qa += f; } const fixed = qa > out; let q = 0, dead = false; for (let i = 0; i < n; i++) { const f = b >> i & 1, was = !fixed && (a >> i & 1); if (was) { if (f) { dead = true; break; } q++; continue; } w *= f ? p : 1 - p; q += f; } if (dead) continue; if (fixed) away += w; if (q > out) home += w; } return { away, home }; };
[0, 1, 2, 3].forEach(out => { const r = EN.exactItem({ n: 4, rate: 0.4, mttr: 3, out }, O), b = brute(4, out, 1 - Math.exp(-0.1)); check('E1 the formula equals counting every case, 4 units with ' + out + ' allowed out', near(r.away, b.away, 1e-12) && near(r.home, b.home, 1e-12), [r, b]); });
const FIX = [{ id: 'a', name: 'A', n: 4, rate: 0.02, mttr: 3, out: 1 }, { id: 'b', name: 'B', n: 2, rate: 0.01, mttr: 6, out: 0 }, { id: 'c', name: 'C', n: 3, rate: 0.03, mttr: 1, out: 2 }, { id: 'd', name: 'D', n: 1, rate: 0.004, mttr: 9, out: 0 }, { id: 'e', name: 'E', n: 1, rate: 0.05, mttr: 0.3, out: 0 }];
const free = { fleet: 5, crews: Infinity, pl: 1, lead: 30, years: 300 };
[['short stops', {}], ['parts at the far end', { kit: true, away: 4, fh: 2000 }], ['long flights', { L: 9, fh: 4500, away: 3 }]].forEach(([n, o], i) => { const o1 = Object.assign({}, O, o), x = EN.exact(FIX, o1), zs = [1, 2, 3, 4].map(s => EN.same(x, EN.sim(FIX, o1, Object.assign({ seed: s * 7 + i }, free))).z), m = zs.reduce((a, b) => a + b, 0) / 4; check('E2 the fleet simulation and the formula agree: ' + n, Math.abs(m) < 1.7 && zs.every(z => Math.abs(z) < 4), zs); });
check('E3 an item that may be out holds up nothing; a repair that fits the stop holds up nothing', EN.exactItem({ n: 1, rate: 0.01, mttr: 50, out: 1 }, O).away === 0 && EN.exactItem({ n: 1, rate: 0.01, mttr: 0.2, out: 0 }, Object.assign({}, O, { kit: true })).away === 0);
check('E4 a fleet that cannot fly that much is refused, not reported', EN.times({ L: 10, fh: 8000, away: 3 }).ok === false);
const S = { fleet: 10, crews: 1, pl: 0.9, lead: 60, years: 40, seed: 5 }, s1 = EN.sim(FIX, O, S), s2 = EN.sim(FIX, O, S), sx = EN.sim(FIX, O, Object.assign({}, S, { crews: Infinity, pl: 1 }));
check('E5 the same settings give the same answer, another starting number does not', JSON.stringify(s1) === JSON.stringify(s2) && s1.late !== EN.sim(FIX, O, Object.assign({}, S, { seed: 6 })).late);
check('E6 one crew for ten aircraft and few spares cost departures, and the waits say why', s1.dr < sx.dr - 5 * (s1.se + sx.se) && s1.waitCrew > 0 && s1.waitPart > 0 && s1.short.length > 0 && sx.waitCrew === 0, [s1.dr, sx.dr]);
// spares by hand: with d away on average, P(a part is there) = P(fewer than s away)
const pois = (d, s) => { let t = Math.exp(-d), c = 0; for (let k = 0; k < s; k++) { c += t; t *= d / (k + 1); } return c; };
check('E7 the spares held are the fewest that keep a part on the shelf as often as asked', [0.1, 0.9, 3, 12].every(d => { const s = EN.stock(d, 0.95); return pois(d, s) >= 0.95 && (s === 1 || pois(d, s - 1) < 0.95); }) && EN.stock(0, 0.95) === 0);

// ---------- the page's rules ----------
const be = (id, item, o) => Object.assign({ id, displayId: 'BE-' + id, type: 'basic', name: 'ev ' + id, realizedByItemId: item, lambda: 0 }, o);
global.projectConfig = { ram: { tasks: [{ id: 'RAM-1', name: 'Pump inspection', itemId: 'P-1', activeRepair: 9, interval: 300 }] }, planAuto: { answers: { 'ramp.dispatch': 'fleet', 'ramp.msg3': 'msg3', 'ramp.target': '99.5', 'ramp.split': 'one' } }, ramSettings: { annualFH: 3000, fleetSize: 5 } };
global.systemsData = [{ id: 's1', name: 'Hydraulics' }];
global.itemsData = [1, 2].map(k => ({ internalId: k, itemId: 'P-' + k, name: 'Pump ' + k, type: 'Hydraulic', owningSystemId: 's1', rate: 1e-3, rateSource: { kind: 'supplier', ref: 'SR-7' } })).concat([{ internalId: 3, itemId: 'V-1', name: 'Shutoff valve', type: 'Hydraulic', owningSystemId: 's1' }, { internalId: 4, itemId: 'C-1', name: 'Controller', type: 'Computing', daType: 'Software', owningSystemId: 's1', rate: 5e-4 }, { internalId: 5, itemId: 'SW-1', name: 'Control software', type: 'Software', owningSystemId: 's1' }]);
global.ftaPages = [{ root: { id: 1, type: 'gate', children: [be(10, 1, { lambda: 2e-3 }), be(11, 3, { lambda: 4e-4, repairModel: 'periodic', tau: 600 })] } }];
global.mmelProtection = r => r === 'BE-10' ? { ok: true, minOrder: 3, sev: 'Catastrophic' } : { ok: false, minOrder: 1, sev: 'Catastrophic' };
const R = require(path.join(dir, 'ram_autopilot.js')), pc = global.projectConfig, G = n => { R.forget(); return R.groups().find(x => x.name === n); };
R.forget(); const names = R.groups().map(x => x.name + x.n);
check('R1 alike units are one part, software is not a part, everything else is there once', names.join() === 'Pump2,Shutoff valve1,Controller1', names);
check('R2 position words only: names that say something else stay apart', R.alike('Variable frequency generator 1, left engine') === 'Variable frequency generator' && R.alike('Engine 2 (left inboard)') === 'Engine' && R.alike('Backup computer (dissimilar)') === 'Backup computer (dissimilar)');
check('R3 looking changes nothing in the project', pc.ramAuto === undefined && pc.mmel === undefined);
check('R4 an inspection in the ledger is not a repair time; with none, the item is left out and named', !G('Pump').mttr && R.used().length === 0 && JSON.stringify(R.front()).includes('Pump') && R.openList().some(x => /no repair time/.test(x[0])));
check('R5 one rate in the plan: the valve takes the fault tree event that is its failure. Two rates: it does not, and is named', G('Shutoff valve').rate === 4e-4 && (() => { pc.planAuto.answers['ramp.split'] = 'two'; const r = G('Shutoff valve').rate; pc.planAuto.answers['ramp.split'] = 'one'; return r === 0; })());
R.setTypeTime('Hydraulic', 4); R.setTypeTime('Computing', 1); R.setTime(G('Pump').k, 3, 'Mock-up trial 2'); R.forget();
check('R6 a repair time goes into the maintainability ledger once, and beats the estimate for its kind', pc.ram.tasks.length === 2 && pc.ram.tasks[1].activeRepair === 3 && G('Pump').mttr === 3 && G('Shutoff valve').mttr === 4 && (R.setTime(G('Pump').k, 3.5, 'x'), pc.ram.tasks.length === 2));
check('R7 no result until every number about the flying is given; nothing is filled in', R.result() === null && R.openList().some(x => /flight/i.test(x[0]))); R.setOps('L', 2); R.setOps('away', 1.5); R.setOps('prep', 0.5); R.setOps('order', 10); R.forget();
check('R8 a wrong number is refused in words', throws(() => R.setOps('L', 'two'), /number from/) && throws(() => R.setRate(G('Controller').k, 3, 'supplier', 'x'), /per flight hour/) && throws(() => R.setRate(G('Controller').k, 1e-5, 'supplier', ''), /document/));
const before = R.result().dr; R.setRule(G('Pump').k, 'one'); R.forget();
check('R9 letting one pump be out adds one draft line to the dispatch list, checked by the fault trees, and helps the number', pc.mmel.items.length === 1 && pc.mmel.items[0].state === 'draft' && pc.mmel.items[0].installed === 2 && pc.mmel.items[0].required === 1 && pc.mmel.items[0].protection.minOrder === 3 && R.result().dr > before);
check('R10 what the fault trees refuse is not taken: the valve, and both pumps at once', throws(() => R.setRule(G('Shutoff valve').k, 'go'), /fault trees do not allow/) && throws(() => R.setRule(G('Pump').k, 'go'), /fault trees do not allow/));
R.setRule(G('Pump').k, 'fix'); check('R11 changing it back removes the line it made; an approved line is changed on the dispatch list only', pc.mmel.items.length === 0 && (() => { R.setRule(G('Pump').k, 'one'); pc.mmel.items[0].state = 'approved'; R.forget(); return throws(() => R.setRule(G('Pump').k, 'fix'), /approved on the dispatch list/); })()); pc.mmel.items[0].state = 'draft'; R.forget();
check('R12 only the items that matter and leave a choice are asked about', R.undecided().every(u => u.worth >= 1e-4 && u.g.name !== 'Shutoff valve'));
const c0 = R.checks(); check('R13 a hidden failure in the fault trees is asked about in the MSG-3 step', c0.length === 1 && c0[0].name === 'Shutoff valve' && R.askOf(c0[0]).f === 'evident');
R.setCheck(c0[0].id, 'evident', false); R.forget(); R.setCheck(R.checks()[0].id, 'safety', true); R.forget();
check('R14 the answers are the MSG-3 analysis\'s own, once, and hidden plus dangerous is category 8', pc.msg3.msis.length === 1 && pc.msg3.msis[0].itemId === 'V-1' && R.checks().length === 1 && R.catOf(R.checks()[0].f) === 8);
R.setFleet('crews', 2); R.setFleet('pl', 95); R.setFleet('lead', 30); R.forget(); const sim = R.fly(null, true); R.forget();
check('R15 the run keeps its settings and starting number, and the two methods agree', sim.agree.ok && sim.set.seed === 1 && sim.main.dep > 200000 && sim.crews.length >= 5 && !R.simNow().stale, sim.agree);
R.setOps('order', 30); R.forget(); check('R16 a change after the run says it has to be run again', R.simNow().stale === true && R.openList().some(x => /run again/.test(x[0]))); R.setOps('order', 10);
global.SLCcaReport = { LIGHT: { ink: '#000', sub: '#000', paper: '#fff', panelS: '#ccc', on: '#00f', ok: '#0a0', warn: '#a60' } };
const all = () => { R.forget(); return JSON.stringify(R.front().concat(...R.sections().map(s => s.blocks))); }, head = () => (100 * R.result().dr).toFixed(2) + '%';
check('R17 the report states the number, the goal, what is assumed and both methods', all().includes(head()) && /goal in the RAM plan is 99\.5%/.test(all()) && /2 of the 3 rates have no source/.test(all()) && /They share no math/.test(all()));
R.setAssumed('hold'); check('R18 a number held back is nowhere in the report', !all().includes(head()) && !all().includes((100 * sim.main.dr).toFixed(2) + '%') && /holds the number back/.test(all())); R.setAssumed('state');
const keys = () => { R.forget(); return R.steps().map(s => s.key).join(); };
check('R19 the RAM plan decides the steps', keys() === 'rate,time,check,disp,fleet,report' && (pc.planAuto.answers['ramp.dispatch'] = 'exact', keys() === 'rate,time,check,disp,report') && (pc.planAuto.answers['ramp.dispatch'] = 'no', pc.planAuto.answers['ramp.msg3'] = 'sup', keys() === 'rate,time,report') && R.sections().map(s => s.id).join() === 'rate,time');
pc.planAuto.answers['ramp.dispatch'] = 'fleet'; pc.planAuto.answers['ramp.msg3'] = 'msg3';
check('R20 no list is cut short and there is no em dash', !/and \d+ more/.test(all()) && !/\u2014/.test(all() + ['ram_autopilot.js', 'ram_engine.js'].map(f => fs.readFileSync(path.join(SITE, f), 'utf8')).join('')));

// ---------- the AI ----------
global.window = global; require(path.join(SITE, 'ai_skills.js')); let say = {}, asked = [];
const NEW = ['ram.repair.find', 'ram.msg3.answer', 'ram.mmel.propose', 'ram.dispatch.improve', 'ram.sim.explain', 'plan.handoffs'];
check('A1 the new skills are registered with a version, and each one says it never sets a number', NEW.every(k => { const s = global.SLABSkills.skillFor(k); return s && s.version === 1 && /never set, estimate, change or invent a number/.test(s.body) && !/\u2014/.test(s.body); }));
global.SafetyLabAI = { complete: async r => { asked.push(r); return { text: JSON.stringify(say), model: 'stub' }; } };
global.SafetyLabSourceDocs = { list: () => [{ name: 'AMM 29', text: 'Shutoff valve removal and installation takes 2 h 30 min with two people. The shop test takes 6 hours.' }] };
const refuse = async (f, re) => { try { await f(); return false; } catch (e) { return re.test(e.message); } };
(async () => {
    delete pc.ramAuto.typeTimes.Hydraulic; R.forget();
    say = { found: [{ key: 'V-1', document: 'AMM 29', quote: 'Shutoff valve removal and installation takes 2 h 30 min' }] }; const d = await R.AI.time();
    check('A2 a repair time is read by code from the exact words of the document, and waits for a person', d.list.length === 1 && d.list[0].v === 2.5 && !G('Shutoff valve').mttr);
    say = { found: [{ key: 'V-1', document: 'AMM 29', quote: 'Shutoff valve replacement takes 1 hour' }] }; check('A3 words that are not in the document are refused', await refuse(() => R.AI.time(), /No repair time was found/));
    R.state.drafts.time = d; R.acceptDraft('time'); check('A4 accepted, it is in the ledger with its source', G('Shutoff valve').mttr === 2.5 && /AMM 29: "Shutoff valve removal/.test(G('Shutoff valve').tsrc));
    say = { text: 'Letting one pump be out would lift the result to 99.93%.' }; check('A5 a number the page did not work out is refused', await refuse(() => R.AI.improve(), /did not work out \(99\.93\)/));
    say = { text: 'The pump costs the most departures. A part at the far end would help.' }; const n = await R.AI.improve(); R.state.drafts.improve = n; check('A6 a draft is not in the report until it is accepted', !all().includes('A part at the far end') && (R.acceptDraft('improve'), all().includes('A part at the far end')));
    say = { choice: 'go', reason: 'It is not needed.' }; check('A7 a proposal the fault trees do not allow is refused', await refuse(() => R.AI.rule(G('Shutoff valve').k), /fault trees do not allow/));
    say = { answer: 'unknown', reason: '' }; R.setCheck(R.checks()[0].id, 'evident', true); R.forget(); check('A8 when the AI cannot tell, a person answers', await refuse(() => R.AI.check(R.checks()[0].id), /could not tell/));
    check('A9 every call names its skill and carries the registered body', asked.every(r => NEW.includes(r.feature) && r.system === global.SLABSkills.bodyFor(r.feature)));
    const P = require(path.join(SITE, 'plan_autopilot.js')); ['ramp.need', 'ramp.promise', 'ramp.sup', 'ramp.ops', 'ramp.fail'].forEach(k => P.answer(k, P.QBY[k].opts[0][0])); P.forget(); const hid = P.assessments().find(a => a.id === 'ram-team').outputs[0].id;
    say = { findings: [{ ids: [hid], finding: 'No team says who receives it.' }, { ids: ['made.up'], finding: 'Something else.' }, { ids: [hid], finding: 'It is 47 days late.' }] }; const hf = await P.checkHandoffs(); check('A10 the handoff check keeps only what is about a handoff in the plans, with no number of its own', hf.length === 1 && hf[0].about.length === 1, hf);
    const IDX = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), at = s => IDX.indexOf(s), T = f => fs.readFileSync(path.join(SITE, f), 'utf8');
    check('P1 the page is wired: view, menu, tab list, load order, the plan\'s deliverable', /id="view-ram-auto"/.test(IDX) && /id="snav-ram-auto"/.test(IDX) && /'ram-auto'/.test(T('support_modules.js')) && /snav-ram-auto/.test(T('nav_areas.js')) && at('ram_engine.js?v=1.0') > 0 && at('ram_engine.js?v=1.0') < at('ram_autopilot.js?v=1.0') && at('cca_report.js?v=') < at('ram_autopilot.js?v=1.0') && /name: 'Dispatch reliability', plan: 'ramp', tab: 'ram-auto'/.test(T('plan_autopilot.js')) && /ramAuto: 1/.test(T('crdt_sync.js')));
    console.log('\n' + pass + ' passed, ' + fail + ' failed'); fs.rmSync(dir, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})();
