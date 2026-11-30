/* regression_sspp_planning_gaps_20261130.test.js: the System Safety Program Plan closes the gaps found when it was
 * graded, as a plan, against the ARP4754B checklist (Clint's DA Process Architecture Workbench).
 *
 * Waqas, 29 to 30 Nov 2026: "run the rest of our plans against his checklist, evaluate where we are falling short, and
 * plug those gaps"; "the safety program plan needs to be graded against them too"; "in fact do that one first";
 * "identify and classify failure conditions and things like requirements and all from a planning perspective mean, what,
 * when, how, methods and tools, what are we getting from whom, what will be giving to other teams ... what artifacts you
 * plan on producing"; "tools doesnt just mean physical tools ... defining our methods of achieving that objective, what
 * inputs and outputs to expect to consider the objective met"; "now we plug in the gaps"; "add any additional diagrams".
 *
 *   [Q] the new planning choices: each in its section, with its objectives, an explanation of the question and of every
 *       answer, and plan text for every answer
 *   [W] what the answers write: how the work will be done, when it is done again, and what makes an output accepted
 *   [F] the flows: system failure conditions up to the aircraft FHA, new failure conditions back to the FHAs, DALs back to
 *       aircraft level, the assumptions sent out and the answers sent back, open problem reports into the SSA and ASA,
 *       crew procedures to the flight manual, final DALs to the development assurance plan, rates and life data by source
 *   [N] the choices that do not work with the rest of the plan are flagged
 *   [P] the program's other plans: what this plan gives each and takes from each, named in Sys Lab when Sys Lab is the
 *       systems tool
 *   [D] the three new diagrams: assumptions, the feedback between assessments, the other plans
 * MUTATION PROOFS: SL_SSPP_MUTATE=noup (system failure conditions no longer go up), =noasm (assumptions not sent back),
 *   =noplans (the other plans table empty), =noloop (the feedback diagram loses its arrows back), =noneed (wear-out from
 *   RAM life data no longer checked) must each turn this test red.
 * Run: node tests/regression_sspp_planning_gaps_20261130.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SRC = path.join(__dirname, '..', 'site', 'plan_autopilot.js');
const MUT = process.env.SL_SSPP_MUTATE || '';
const MUTS = {
  noup: ["{ id: 'sfha.up', what: 'System failure conditions that reach the aircraft or other systems', to: [fhaUp],", "{ id: 'sfha.up', what: 'System failure conditions that reach the aircraft or other systems', to: [],"],
  noasm: ["{ id: 'asm.back', what: 'Each assumption confirmed or corrected, sent back to the assessment that made it', to: (A('sspp.asm') === 'ssa' ? [] : [isSup() ? 'sfha' : 'afha', 'pssa']).concat(['ssa'])", "{ id: 'asm.back', what: 'Each assumption confirmed or corrected, sent back to the assessment that made it', to: ['ssa']"],
  noplans: ['        return r;\n    }\n    function standardsRows() {', '        return [];\n    }\n    function standardsRows() {'],
  noloop: ["s += poly([[X.sfha + 70, 130],", "s += ''; void ([[X.sfha + 70, 130],"],
  nodisc: ['.concat(figDisc(key), ioProse(key).reduce(function (acc, para) { var a0 = assessmentOf(para.io); return acc.concat([para], a0 ? figDiscA(a0) : []); }, []), figIO(key)', '.concat(figDisc(key), ioProse(key), figIO(key)'],
  noneed: ["return v === 'life' && A('ramp.life') !== 'yes' ?", "return false ?"]
};
let file = SRC;
if (MUT) {
  const m = MUTS[MUT]; if (!m) { console.log('unknown mutation ' + MUT); process.exit(2); }
  const src = fs.readFileSync(SRC, 'utf8'); if (!src.includes(m[0])) { console.log('mutation target not found: ' + MUT); process.exit(2); }
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sspp-')), 'plan_autopilot.js'); fs.writeFileSync(file, src.replace(m[0], m[1]));
}
console.log('regression_sspp_planning_gaps_20261130' + (MUT ? ' [mutation ' + MUT + ']' : ''));
globalThis.projectConfig = { name: 'Test program' };
const P = require(file);
const NEW = { 'sspp.objwhere': 'Certification basis and safety objectives', 'sspp.partners': 'How the safety program is organized', 'sspp.reqkinds': 'Safety responsibilities', 'sspp.reqaccept': 'Safety responsibilities', 'sspp.asm': 'Safety responsibilities', 'sspp.asmlevel': 'Safety responsibilities',
  'sspp.effects': 'The safety assessment process and its methods', 'sspp.fhareview': 'The safety assessment process and its methods', 'sspp.budget': 'The safety assessment process and its methods', 'sspp.rates': 'The safety assessment process and its methods', 'sspp.see': 'The safety assessment process and its methods',
  'sspp.wear': 'The safety assessment process and its methods', 'sspp.dalspecial': 'The safety assessment process and its methods', 'sspp.redo': 'The safety assessment process and its methods', 'sspp.commonres': 'Common cause analyses' };
const plain = svg => String(svg).replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
const txt = bl => bl.map(b => b.text || (b.rows ? JSON.stringify(b.rows) : '') || b.title || '').join('\n');
const fill = (over) => {   // every question answered with its first real answer (all picks for pick-several ones), then the overrides
  const pick = q => (q.opts || []).filter(x => x[0] !== 'own' && !/^(none|none0|no)$/.test(x[0]));
  for (let r = 0; r < 4; r++) for (const key of ['sspp', 'hfp', 'ramp']) for (const q of P.BY[key].qs) { if (over && q.k in over) continue; const o = pick(q); if (!o.length) continue; try { P.answer(q.k, q.type === 'checks' ? o.map(x => x[0]) : o[0][0]); } catch (e) { } }
  for (const [k, v] of Object.entries(over || {})) P.answer(k, v);
  P.forget();
};

// ---------- [Q] ----------
const sec = Object.entries(NEW).filter(([k, s]) => !P.QBY[k] || P.QBY[k].sec !== s).map(([k]) => k);
check('Q1 the fifteen new planning choices are in the plan, each in its section', !sec.length, sec);
const noDa = Object.keys(NEW).filter(k => !(P.QBY[k].da || []).length);
check('Q2 each new choice names the development assurance objectives it helps meet', !noDa.length, noDa);
fill();
const exMiss = [];
for (const k of Object.keys(NEW)) { const q = P.QBY[k]; const fake = { k, opts: q.opts }; if (!P.ui || 1) { /* explanations are shown on the cards: read them from the module's card text */ } }
const html = (() => { try { return P.questions('sspp').filter(q => NEW[q.k]).map(q => q.k).length; } catch (e) { return 0; } })();
check('Q3 every new choice is asked once the plan is filled (follow-ups shown when their parent asks for them)', html === Object.keys(NEW).length, html);
const bad = [];
for (const k of Object.keys(NEW)) {
  const q = P.QBY[k];
  if (k === 'sspp.asmlevel') P.answer('sspp.asm', 'ledger');   // asked only when assumptions are managed as they are made
  for (const o of q.opts.filter(x => x[0] !== 'own')) { P.answer(k, o[0]); if (o[0] === 'none') P.setWhy(k, 'tested'); P.forget(); const t = txt(P.doc('sspp').filter(b => b.q === k)); if (!t || /undefined|NaN|To be decided/.test(t)) bad.push(k + '=' + o[0] + ': ' + t.slice(0, 80)); }
  if (q.type === 'checks') { const all = q.opts.filter(x => !/^(own|none|none0)$/.test(x[0])).map(x => x[0]); P.answer(k, all); P.forget(); const t = txt(P.doc('sspp').filter(b => b.q === k)); if (!t || /undefined|NaN/.test(t)) bad.push(k + '=all'); }
}
check('Q4 every answer to every new choice writes plan text that reads (no "undefined", nothing left as "to be decided")', !bad.length, bad);
const src = fs.readFileSync(file, 'utf8');
const exBlock = src.slice(src.indexOf("    // 30 Nov 2026: the explanations for the questions added"), src.indexOf("    var OWN_EX = "));
const exGap = Object.keys(NEW).filter(k => { const q = P.QBY[k]; const i = exBlock.indexOf("'" + k + "': { q: '"); if (i < 0) return true; const body = exBlock.slice(i, exBlock.indexOf("} }", i) + 3); return q.opts.filter(x => x[0] !== 'own').some(o => !new RegExp('[{ ]' + o[0] + ": '").test(body)); });
check('Q5 a proper explanation for every new question and every one of its answers', !exGap.length, exGap);

// ---------- [W] ----------
fill({ 'sspp.redo': ['func', 'arch', 'found'], 'sspp.fhareview': 'multi', 'sspp.reqaccept': 'board', 'sspp.effects': ['eng', 'pilot'], 'sspp.dalspecial': ['protect'] });
const proc = P.procRows('sspp'), row = n => proc.find(r => r.Process === n) || {};
check('W1 the FHA row says how effects are backed up, when it is done again, and how it is shown complete',
  /effects backed up by engineering evaluation by the system and safety engineers and pilot evaluation/.test(row('Aircraft functional hazard assessment')['How it will be done']) && /done again when a function, phase or operation changes and a failure condition or assumption is found later/.test(row('Aircraft functional hazard assessment')['Inputs, and when they are needed']) && /^Shown complete by a review across the disciplines/.test(row('Aircraft functional hazard assessment')['Checks before it is complete']), JSON.stringify(row('Aircraft functional hazard assessment')));
check('W2 the PSSA row is done again when the architecture changes, sends new failure conditions back, and its requirements are accepted on the design side',
  /done again when the architecture changes/.test(row('Preliminary system safety assessments')['Inputs, and when they are needed']) && /new failure conditions sent back to the FHAs/.test(row('Preliminary system safety assessments').Outputs) && /accepted on the design side by systems engineering and the design disciplines together, at a requirements review/.test(row('Preliminary system safety assessments')['Checks before it is complete']), JSON.stringify(row('Preliminary system safety assessments')));
const acc = P.outputsOf('sspp'), out = id => acc.find(o => o.id === id) || {};
check('W3 what makes an output accepted follows the answers: the FHA reviewed as planned, the requirements accepted by the design side, DAL special cases handled',
  /shown complete by a review across the disciplines, against the checklist/.test(out('afha.fc').accept) && /accepted on the design side by systems engineering and the design disciplines together/.test(out('pssa.req').accept) && /special case handled as the plan sets out/.test(out('dal.levels').accept), [out('afha.fc').accept, out('pssa.req').accept, out('dal.levels').accept].join(' | '));
check('W4 a pick-several answer reads as one phrase in the process table ("fault trees, dependence diagrams and Markov models")', /^Fault trees, dependence diagrams and Markov models/.test(row('Preliminary system safety assessments')['How it will be done']), row('Preliminary system safety assessments')['How it will be done']);

// Waqas, 30 Nov 2026: "named receiver doesnt mean a person or a designation, it means domain or discipline, same applies for inputs"
{ const TITLE = /\b(lead|engineer|manager|chief|head of|analyst|approver|person|officer|director)\b/i, bad = [];
  ['sspp', 'hfp', 'ramp'].forEach(k => P.outputsOf(k).forEach(o => { if (TITLE.test(o.role || '')) bad.push(k + ' ' + o.id + ' accepted by ' + o.role); }));
  P.assessments().forEach(a => { a.inputs.forEach(i => { if (TITLE.test(i[1])) bad.push(a.id + ' input from ' + i[1]); }); a.outputs.forEach(o => (o.to || []).forEach(t => { if (TITLE.test(t)) bad.push(a.id + ' output to ' + t); })); });
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8');
  for (const f of ['plan_autopilot.js', 'pasa_autopilot.js', 'pssa_autopilot.js', 'ssa_autopilot.js', 'asa_autopilot.js', 'pra_autopilot.js', 'cma_autopilot.js', 'zsa_autopilot.js', 'cca_report.js']) {
    const s = src(f);
    for (const m of s.matchAll(/\brole: '([^']+)'/g)) if (m[1] !== 'user' && m[1] !== 'assistant' && m[1] !== 'does' && TITLE.test(m[1])) bad.push(f + ' role ' + m[1]);
    for (const m of s.matchAll(/\b(?:to|from): '([^']+)'/g)) if (TITLE.test(m[1])) bad.push(f + ' to/from ' + m[1]);
    for (const m of s.matchAll(/var (?:ROLE_OF|ROLE_CLAIM|ROLE_REQ|NODE_NAMES|PROSE_NAMES)\s*=\s*([^;]+);/g)) for (const v of m[1].matchAll(/'([^']+)'/g)) if (TITLE.test(v[1])) bad.push(f + ' ' + v[1]);
    if (/Accepted by \(role\)|by the role named/.test(s)) bad.push(f + ' still says accepted by a role');
  }
  check('F9 every input says the discipline it comes from, every output the discipline it goes to, and every acceptance the discipline that accepts it: never a person or a job title', !bad.length, bad.slice(0, 12).join(' | '));
}

// Waqas, 30 Nov 2026: "that data flow between different domains should be shown diagramatically in the plans"; "discipline flow diagrams highlight the information being exchanged between different domains"
{ fill({ 'sspp.asm': 'ledger', 'hfp.need': 'full', 'ramp.need': 'full' });
  const bad = [];
  for (const k of ['sspp', 'hfp', 'ramp']) {
    const f = P.doc(k).find(b => b.k === 'fig' && b.name === 'disc'); if (!f) { bad.push(k + ': no discipline flow diagram'); continue; }
    const t = plain(f.svg).replace(/•/g, ' ').replace(/\s+/g, ' ');
    // every exchange with another discipline is drawn, with the information it carries
    const lines = [...f.svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"[^>]*data-disc-flow/g)].map(m => ({ x1: +m[1], y: +m[2], x2: +m[3] }));
    const texts = [...f.svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="9.5" fill="[^"]*" xml:space="preserve">([^<]*)<\/text>/g)].map(m => ({ x: +m[1], y: +m[2], w: m[3].replace(/&#?\w+;/g, "x").length * 5.4, t: m[3] }));
    for (const ln of lines) for (const tx of texts) if (tx.x < Math.max(ln.x1, ln.x2) && tx.x + tx.w > Math.min(ln.x1, ln.x2) && tx.y > ln.y - 2 && tx.y - 10 < ln.y) bad.push(k + ': "' + tx.t + '" runs over a flow line');
    for (const tx of texts) if ((tx.x < 395 && tx.x + tx.w > 395) || (tx.x > 505 && tx.x + tx.w > 734)) bad.push(k + ': "' + tx.t + '" runs into a box');
    if (!lines.length) bad.push(k + ': no flows drawn');
    if (/\b(lead|engineer|manager|chief)\b/i.test(t)) bad.push(k + ': a job title on the diagram');
    if (k === 'sspp' && !(/Each assumption, sent to the discipline that must confirm it/.test(t) && /Certification/.test(t) && /Development assurance/.test(t) && /Configuration management/.test(t))) bad.push('sspp: missing flows ' + t.slice(0, 200));
  }
  // and one for each artifact (Waqas, 30 Nov 2026: "it can be one per artifact, like one for AFHA, one for PASA, one for SFHA, PSSA etc")
  for (const k of ['sspp', 'hfp', 'ramp']) {
    const figs = P.doc(k).filter(b => b.k === 'fig' && /^disc-/.test(b.name)).map(b => b.name.slice(5));
    for (const a of P.assessments().filter(a => a.plan === k)) if ((a.inputs.length || a.outputs.length) && !figs.includes(a.id)) bad.push(k + ': no diagram for ' + a.name);
  }
  for (const k of ['sspp', 'hfp', 'ramp']) for (const f of P.doc(k).filter(b => b.k === 'fig' && /^disc-/.test(b.name))) {
    const lines = [...f.svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"[^>]*data-disc-flow/g)].map(m => ({ x1: +m[1], y: +m[2], x2: +m[3] }));
    const texts = [...f.svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="9.5" fill="[^"]*" xml:space="preserve">([^<]*)<\/text>/g)].map(m => ({ x: +m[1], y: +m[2], w: m[3].replace(/&#?\w+;/g, 'x').length * 5.4, t: m[3] }));
    for (const ln of lines) for (const tx of texts) if (tx.x < Math.max(ln.x1, ln.x2) && tx.x + tx.w > Math.min(ln.x1, ln.x2) && tx.y > ln.y - 2 && tx.y - 10 < ln.y) bad.push(f.name + ': "' + tx.t + '" runs over a flow line');
    for (const tx of texts) if ((tx.x < 395 && tx.x + tx.w > 395) || (tx.x > 505 && tx.x + tx.w > 734)) bad.push(f.name + ': "' + tx.t + '" runs into a box');
  }
  { const f = P.doc('sspp').find(b => b.name === 'disc-afha'), t = f ? plain(f.svg) : '';
    if (!/Aircraft FHA/.test(t) || !/Design and development/.test(t) || !/Human factors/.test(t) || !/to PASA, System FHAs/.test(t)) bad.push('afha: its diagram misses its disciplines or receivers ' + t.slice(0, 160)); }
  fill({ 'sspp.asm': 'ssa' });
  const t2 = plain((P.doc('sspp').find(b => b.k === 'fig' && b.name === 'disc') || {}).svg || '');
  if (/Each assumption, sent to the discipline that must confirm it/.test(t2)) bad.push('sspp: the diagram did not follow the answer (assumptions gathered at the SSA)');
  check('F10 each plan draws the information it exchanges with every other discipline: the disciplines as boxes, each arrow carrying the information itself, following the answers, no text over a line or a box', !bad.length, bad.slice(0, 8).join(' | '));
}

// ---------- [F] ----------
fill({ 'sspp.asm': 'ledger', 'sspp.asmlevel': 'split', 'sspp.wear': 'life', 'ramp.need': 'full', 'ramp.life': 'yes', 'sspp.rates': 'ramp', 'hfp.need': 'full' });
const AS = P.assessments(), as = id => AS.find(a => a.id === id) || { inputs: [], outputs: [] }, outTo = (id, oid) => ((as(id).outputs.find(o => o.id === oid) || {}).to || []);
check('F1 system failure conditions that reach the aircraft go up to the aircraft FHA; new failure conditions found in the PASA and PSSAs go back to the FHAs',
  outTo('sfha', 'sfha.up').includes('afha') && outTo('pasa', 'pasa.newfc').includes('afha') && outTo('pssa', 'pssa.newfc').includes('afha') && outTo('pssa', 'pssa.newfc').includes('sfha'), JSON.stringify([outTo('sfha', 'sfha.up'), outTo('pasa', 'pasa.newfc'), outTo('pssa', 'pssa.newfc')]));
check('F2 the DALs go back to the aircraft level for confirmation, and the final DALs from the ASA to the development assurance plan', outTo('dal', 'dal.up').includes('pasa') && outTo('dal', 'dal.levels').includes('dap') && outTo('asa', 'asa.dal').includes('dap'), JSON.stringify([outTo('dal', 'dal.up'), outTo('asa', 'asa.dal')]));
check('F3 the assumptions: made in the FHAs and PSSAs, sent to the teams that confirm them (design, the HF plan\'s crew actions), the answers back to the FHA, PSSAs and SSAs',
  as('asm').inputs.map(i => i[1]).join() === 'afha,pssa' || as('asm').inputs.map(i => i[1]).slice(0, 2).join() === 'afha,pssa' ? outTo('asm', 'asm.sent').includes('design') && outTo('asm', 'asm.sent').includes('hf-credit') && ['afha', 'pssa', 'ssa'].every(x => outTo('asm', 'asm.back').includes(x)) : false, JSON.stringify(as('asm')));
check('F4 the SSA takes the assumptions it rests on, the open problem reports and the RAM plan\'s life data; the ASA takes the open problem reports and their deferral',
  ['asm', 'prs', 'ram-life'].every(x => as('ssa').inputs.some(i => i[1] === x)) && as('asa').inputs.some(i => i[1] === 'prs') && outTo('ram-life', 'ram.life').includes('ssa'), JSON.stringify(as('ssa').inputs));
check('F8 Waqas, 30 Nov: an open assumption does not stop an assessment from being baselined; one found wrong sends each assessment resting on it back for an update',
  /An open assumption does not stop an assessment from being baselined/.test(fs.readFileSync(SRC, 'utf8')) && !/not signed while an assumption/.test(fs.readFileSync(SRC, 'utf8')) && /even one already baselined/.test(as('asm').outputs.map(o => o.accept).join(' ')), as('asm').outputs.map(o => o.accept).join(' | '));
check('F5 the SSAs send issues back to design, and the crew procedures and limitations to the flight manual and the HF plan', outTo('ssa', 'ssa.back').includes('design') && outTo('ssa', 'ssa.crew').includes('afm') && outTo('ssa', 'ssa.crew').includes('hf-tasks'));
fill({ 'sspp.rates': 'handbook', 'sspp.asm': 'ssa', 'ramp.need': 'full', 'ramp.life': 'yes' });
const AS2 = P.assessments(), pssa2 = AS2.find(a => a.id === 'pssa'), asm2 = AS2.find(a => a.id === 'asm');
check('F6 rates from handbooks come from the failure data sources, not the RAM plan; assumptions gathered at the SSA go only to the SSA', pssa2.inputs.some(i => i[0] === 'Failure rates' && i[1] === 'sources') && asm2 && !asm2.outputs.some(o => o.id === 'asm.sent') && asm2.outputs.find(o => o.id === 'asm.back').to.join() === 'ssa', JSON.stringify([pssa2.inputs, asm2 && asm2.outputs]));
fill({ 'sspp.kind': 'supplier', 'sspp.asm': 'ledger' });
const AS3 = P.assessments(), sfha3 = AS3.find(a => a.id === 'sfha'), dal3 = AS3.find(a => a.id === 'dal');
check('F7 a supplier program sends its system failure conditions and DALs up to the aircraft maker', sfha3.outputs.find(o => o.id === 'sfha.up').to.join() === 'aircraft maker' && dal3.outputs.find(o => o.id === 'dal.up').to.join() === 'aircraft maker');
P.answer('sspp.kind', 'new'); P.forget();
const names = ['prs', 'afm', 'dap', 'suppliers'].map(id => P.assessments() && id);
const ioTxt = txt(P.doc('sspp'));
check('F8 the new places the work exchanges with are named in the plan\'s inputs and outputs', /Configuration management \(problem reports\)/.test(ioTxt) && /Flight operations \(flight manual and procedures\)/.test(ioTxt) && /Development assurance \(the DAP\)/.test(ioTxt), '');

// ---------- [N] ----------
fill({ 'sspp.combined': ['mac'], 'sspp.commonres': 'interdep', 'sspp.wear': 'life', 'ramp.life': 'no' });
const mm = P.mismatches('sspp').map(x => x.k);
check('N1 shared resources checked in an interdependence analysis the plan does not have, and wear-out from RAM life data the RAM plan does not plan, are both flagged', mm.includes('sspp.commonres') && mm.includes('sspp.wear'), mm);
P.answer('sspp.combined', ['interdep', 'mac']); P.answer('ramp.life', 'yes'); P.forget();
const mm2 = P.mismatches('sspp').map(x => x.k);
check('N2 put right, the flags clear', !mm2.includes('sspp.commonres') && !mm2.includes('sspp.wear'), mm2);
let refused = false; try { P.answer('sspp.dalspecial', ['none0', 'protect']); } catch (e) { refused = true; }
const ex = P.QBY['sspp.dalspecial'].excl;
check('N3 "None of these arise" and "No one beyond the suppliers" exclude the other answers', ex.includes('none0') && P.QBY['sspp.partners'].excl.includes('none0'), JSON.stringify([ex, P.QBY['sspp.partners'].excl]));

// ---------- [P] ----------
fill({ 'sspp.mbse': 'syslab' });
const pt = P.doc('sspp').find(b => b.k === 'table' && b.name === 'plans');
check('P1 the Development assurance section lists the program\'s other plans, what this plan gives each and takes from each, named as Sys Lab\'s plans when Sys Lab is the systems tool',
  pt && pt.rows.length === 6 && pt.rows.every(r => r['This plan gives it'] && r['This plan takes from it'] && /in Sys Lab\)$/.test(r.Plan)) && ['DAP', 'RMP', 'VALP', 'VERP', 'CMP', 'PAP'].every(c => pt.rows.some(r => r.Plan.includes(c))), pt && JSON.stringify(pt.rows.map(r => r.Plan)));
P.answer('sspp.mbse', 'cameo'); P.forget();
const pt2 = P.doc('sspp').find(b => b.k === 'table' && b.name === 'plans');
check('P2 with another systems tool they are the program\'s own plans, not Sys Lab\'s', pt2 && pt2.rows.every(r => /^The program's /.test(r.Plan) && !/Sys Lab/.test(r.Plan)), pt2 && JSON.stringify(pt2.rows.map(r => r.Plan)));

// ---------- [D] ----------
fill({ 'sspp.asm': 'ledger', 'sspp.redo': ['func', 'arch'], 'sspp.mbse': 'syslab' });
const figs = P.doc('sspp').filter(b => b.k === 'fig'), fig = n => figs.find(f => f.name === n);
check('D1 the three new diagrams are in their sections: the assumptions (Safety responsibilities), the feedback between assessments (methods), the other plans (Development assurance)',
  fig('assume') && fig('loops') && fig('plans') && (() => { const bl = P.doc('sspp'); const at = n => bl.indexOf(bl.find(b => b.name === n)); const h = t => bl.findIndex(b => b.k === 'h' && b.text.includes(t)); return at('assume') > h('Safety responsibilities') && at('assume') < h('The safety assessment process') && at('loops') > h('The safety assessment process') && at('loops') < h('Common cause') && at('plans') > h('7. Development assurance') && at('plans') < h('8. Tools'); })(), figs.map(f => f.name).join());
check('D2 the assumptions diagram shows the answers sent back only when they are managed as they are made', /Confirmed or corrected, sent back/.test(plain(fig('assume').svg)) && (() => { P.answer('sspp.asm', 'ssa'); P.forget(); const f = P.doc('sspp').find(b => b.name === 'assume'); P.answer('sspp.asm', 'ledger'); P.forget(); return !/Confirmed or corrected, sent back/.test(plain(f.svg)) && /Collected and confirmed when the SSAs are written/.test(plain(f.svg)); })());
const lp = plain(fig('loops').svg);
check('D3 the feedback diagram draws the arrows back (system failure conditions up, new failure conditions back, levels confirmed, issues to design) and what sends an assessment round again, as answered',
  /System failure conditions that reach the aircraft/.test(lp) && /New failure conditions found, for classification/.test(lp) && /Levels confirmed at the aircraft level/.test(lp) && /Issues the SSAs find/.test(lp) && /When a function, phase or operation changes and the architecture changes/.test(lp), lp.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 600));
const pf = plain(fig('plans').svg), pfRaw = fig('plans').svg;
check('D4 the other plans diagram has a box for each plan with what passes each way, the same as the table', ['Development Assurance Plan', 'Requirements Management Plan', 'Validation Plan', 'Verification Plan', 'Configuration Management Plan', 'Process Assurance Plan'].every(n => pf.includes(n)) && (pfRaw.match(/marker-end/g) || []).length >= 12);
const overflow = [];
for (const f of [fig('assume'), fig('loops'), fig('plans')]) {   // every line of text inside the drawing, and within its box
  const W = f.w, H = f.h; const re = /<text x="([\d.]+)" y="([\d.]+)"([^>]*)>([^<]*)<\/text>/g; let m;
  while ((m = re.exec(f.svg))) { const x = +m[1], y = +m[2], n = m[4].replace(/&#39;/g, "'").length, mid = /text-anchor="middle"/.test(m[3]), cw = /font-size="1[34]/.test(m[3]) ? 7 : 5.6; const l = mid ? x - n * cw / 2 : x, r = mid ? x + n * cw / 2 : x + n * cw; if (y > H - 2 || y < 10 || l < 0 || r > W) overflow.push(f.name + ': ' + m[4]); }
}
check('D5 no text runs off a diagram', !overflow.length, overflow.slice(0, 5));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
