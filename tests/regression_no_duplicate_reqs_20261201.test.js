#!/usr/bin/env node
/*
 * Regression: AutoReq never writes a requirement twice (1 Dec 2026, assurance_modules.js genFHA + generate,
 * helpers_modules.js autoReqPreview).
 *
 * Waqas, 1 Dec 2026: "we should never be creating duplicate requirements". On the system FHA: "why is the system level
 *   creating a requirement at the aircraft level at all? it should just be linking to what already exists at the
 *   aircraft level OR flagging if a parent is missing at the aircraft level"; "how will a system failure condition be
 *   more severe than an aircraft one? worst case scenario they should be at the same level of severity"; "whichever
 *   target is more conservative of the two"; FDAL always just links.
 * THE BUG: a system FHA row traces to its aircraft parent by the parent's internal id in most projects (model_links.js
 *   'idOrCode'), but AutoReq matched the FC code only, so the link was missed and the system scope wrote its own copy of
 *   the aircraft requirement. Aircraft sub-functions of one function also got the same FDAL sentence.
 * FIXTURE (aircraft): FC-01 (101) Hazardous on F1 "Control pitch", FC-02 (102) Catastrophic on F2 "Control roll" (both
 *   sub-functions of "Flight control"), FC-03 (103) Major on F3 "Brake", FC-04 (104) Hazardous on F4 "Control pitch"
 *   (a second sub-function of the same name).
 *   System Actuation: S1 traces 101 (internal id) Hazardous; S2 traces "FC-02" (code) Hazardous; S3 traces 999 (no such
 *   row); S4 traces nothing; S5 traces 103, Catastrophic (above its Major parent); S6 traces "101, 102" in one field;
 *   S7 traces "101, 102", Catastrophic: above FC-01 but not above FC-02, so not above its parent.
 * CHECKS
 *   [L] links by internal id, by code and by a comma list; S3 and S4 have no parent.
 *   [A] the aircraft requirement takes the aircraft severity: S5 never tightens FC-03; S5 is flagged as above its parent.
 *   [S] system scope: no probability requirement for a linked row whose parent is as strict (S1, S2, S6); none for S3 or
 *       S4 (flagged instead); S5's stricter target is written once, traced to FC-03; no system FDAL row at all.
 *   [F] aircraft FDAL sentences name the sub-function, and two of the same name carry their ids; no two the same.
 *   [D] a new requirement whose sentence is already a live requirement anywhere in the project is not offered and is
 *       named; one whose twin is about to be offered for removal (source gone) still is.
 *   [P] the preview shows "Found, not written" with each finding.
 *   [X] no em dash in this test.
 * MUTATION PROOFS (SL_NODUP_MUTATE): codeonly, tighten, unlinkedsilent, unlinkedwrites, oneparent, nostricter, sysdal, funcname, nodup, noshow.
 *   Each turns this red.
 * Run: node tests/regression_no_duplicate_reqs_20261201.test.js
 */
'use strict';
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700) : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const S = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const MUT = process.env.SL_NODUP_MUTATE || '';
const swap = (src, a, b, label) => { if (src.indexOf(a) < 0) throw new Error('mutation anchor missing: ' + label); return src.replace(a, b); };
function mutate(file, src) {
    if (file === 'assurance_modules.js') {
        if (MUT === 'codeonly') {
            src = swap(src, "if (acFha.internalId != null) k.push(String(acFha.internalId));\n        (acFha._contributingIds || []).forEach(x => { if (x != null) k.push(String(x)); });", '', 'codeonly keys');
            src = swap(src, "return acFhaData.find(a => a && a.internalId != null && String(a.internalId) === s)\n            || acFhaData.find(", 'return acFhaData.find(', 'codeonly find');
        }
        if (MUT === 'tighten') src = swap(src, "const effSev = fha.severity;\n            const t = getNormalizedSafetyTarget(effSev, fha.phases);", "const effSev = linkedSysFha ? moreRestrictiveSev(fha.severity, linkedSysFha.severity) : fha.severity;\n            const t = getNormalizedSafetyTarget(effSev, fha.phases);", 'tighten');
        if (MUT === 'unlinkedsilent') src = swap(src, "if (!_findings.some(f => f.key === key)) _findings.push(", "if (kind !== 'no-parent' && !_findings.some(f => f.key === key)) _findings.push(", 'unlinkedsilent');
        if (MUT === 'unlinkedwrites') src = swap(src, "                    return;\n                }\n            }\n\n            const effSev = fha.severity;", "                }\n            }\n\n            const effSev = fha.severity;", 'unlinkedwrites');
        if (MUT === 'unlinkedwrites') src = swap(src, 'if (!parentT || t.prob === null || !(t.prob < parentT.prob)) return;', 'if (parents.length && (!parentT || t.prob === null || !(t.prob < parentT.prob))) return;', 'unlinkedwrites 2');
        if (MUT === 'oneparent') src = swap(src, "if ((SEV_ORDER[effSev] || 0) > (SEV_ORDER[parentSev] || 0)) {", "if (parents.some(a => (SEV_ORDER[effSev] || 0) > (SEV_ORDER[a.severity] || 0))) {", 'oneparent');
        if (MUT === 'nostricter') src = swap(src, 'if (!parentT || t.prob === null || !(t.prob < parentT.prob)) return;', 'return;', 'nostricter');
        if (MUT === 'sysdal') src = swap(src, "            if(!isAcScope){\n                if(!findAllAcFhasForSysFc(fha).length){", "            if(false){\n                if(!findAllAcFhasForSysFc(fha).length){", 'sysdal');
        if (MUT === 'funcname') src = swap(src, "const funcName = fmeta ? ((isAcScope ? (fmeta.subName || fmeta.funcName) : (fmeta.funcName || fmeta.subName)) || '') : '';", "const funcName = fmeta ? (fmeta.funcName || fmeta.subName || '') : '';", 'funcname');
        if (MUT === 'nodup') src = swap(src, "            if (hit) {\n                _note('duplicate'", "            if (false) {\n                _note('duplicate'", 'nodup');
    }
    if (file === 'helpers_modules.js' && MUT === 'noshow') src = swap(src, "html += sectionHtml('Found, not written', merge.findings || [], f => {", "html += sectionHtml('Found, not written', [], f => {", 'noshow');
    return src;
}
const L = f => mutate(f, S(f));

// ---- the project -----------------------------------------------------------------------------------------------
globalThis.window = globalThis;
globalThis.SLEnv = { get: n => globalThis[n] };
globalThis.flightPhasesData = [{ phase: 'Takeoff', duration: 2, durationUnit: 'min' }, { phase: 'Cruise', duration: 60, durationUnit: 'min' }, { phase: 'Landing', duration: 3, durationUnit: 'min' }];
globalThis.acFunctionsData = [
    { subId: 'F1', subName: 'Control pitch', funcName: 'Flight control' }, { subId: 'F2', subName: 'Control roll', funcName: 'Flight control' },
    { subId: 'F3', subName: 'Brake', funcName: 'Deceleration' }, { subId: 'F4', subName: 'Control pitch', funcName: 'Trim' }];
const A = (id, sub, fc, desc, sev) => ({ internalId: id, subId: sub, fcId: fc, fcDesc: desc, severity: sev, phases: 'Cruise' });
globalThis.acFhaData = [A(101, 'F1', 'FC-01', 'Loss of pitch control', 'Hazardous'), A(102, 'F2', 'FC-02', 'Loss of roll control', 'Catastrophic'),
    A(103, 'F3', 'FC-03', 'Loss of braking', 'Major'), A(104, 'F4', 'FC-04', 'Pitch trim runaway', 'Hazardous')];
const Sx = (id, fc, desc, sev, tr) => Object.assign({ internalId: id, subId: 'SF1', fcId: fc, fcDesc: desc, severity: sev, phases: 'Cruise' }, tr === undefined ? {} : { acTrace: tr });
const S1 = Sx(301, 'S1', 'Elevator actuator jam', 'Hazardous', '101'), S2 = Sx(302, 'S2', 'Aileron actuator loss', 'Hazardous', 'FC-02'),
    S3 = Sx(303, 'S3', 'Rudder actuator loss', 'Major', '999'), S4 = Sx(304, 'S4', 'Spoiler actuator loss', 'Major'),
    S5 = Sx(305, 'S5', 'Brake actuator lock', 'Catastrophic', '103'), S6 = Sx(306, 'S6', 'Actuation power loss', 'Hazardous', '101, 102'),
    S7 = Sx(307, 'S7', 'Actuation common jam', 'Catastrophic', '101, 102');
globalThis.systemsData = [{ id: 'sA', name: 'Actuation', functions: [{ funcId: 'SF1', funcName: 'Actuate surfaces', traceIds: ['F1', 'F2'] }], fha: [S1, S2, S3, S4, S5, S6, S7], req: [], asm: [], fcim: [] }];
globalThis.acFcimData = []; globalThis.acReqData = []; globalThis.acAssumptionsData = [];
globalThis.resourcesData = []; globalThis.itemsData = []; globalThis.routingData = [];
globalThis.cmaData = []; globalThis.zsaData = []; globalThis.praData = []; globalThis.fmeaData = [];
globalThis.ftaPages = []; globalThis.ftaConfig = {};
globalThis.projectConfig = { regulation: 'Part 25' };
globalThis.internalIdCounter = 1000;
globalThis._CKPT_SEV_RANK = { 'Catastrophic': 5, 'Hazardous': 4, 'Major': 3, 'Minor': 2, 'Negligible': 1, 'No Safety Effect': 1 };
globalThis.commitSaveChanges = () => {}; globalThis.scheduleAutosave = () => {}; globalThis.showToast = () => {};
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
globalThis.sys = () => null;
const hosts = {};
const host = id => hosts[id] || (hosts[id] = { id, value: '', checked: true, disabled: false, _html: '', get innerHTML() { return this._html; }, set innerHTML(v) { this._html = v; }, querySelectorAll: () => [], style: {}, classList: { add() {}, remove() {}, toggle() {} } });
globalThis.document = {
    getElementById: id => (/^ar-/.test(id) ? host(id) : null),
    createElement: () => ({ style: {}, appendChild: () => {}, setAttribute: () => {}, addEventListener: () => {} }),
    addEventListener: () => {}, querySelectorAll: () => [], querySelector: () => null, body: { appendChild: () => {} }, documentElement: { classList: { add() {}, remove() {} } } };

(0, eval)(['safety_targets.js', 'fn_resolver.js', 'helpers_modules.js', 'misc_fn_modules.js', 'support_modules.js', 'assurance_modules.js', 'fc_auto_trees.js'].map(L).join('\n;\n') + '\n;globalThis.__AR = AutoReq;');
const AutoReq = globalThis.__AR, G = globalThis;
const FHA_ONLY = { fha: true };
const ac = AutoReq.generate(FHA_ONLY, 'ac'), sy = AutoReq.generate(FHA_ONLY, 'sys-sA');
const all = m => m.isNew.concat(m.isUpdated.map(u => u.next), m.unchanged.map(u => u.next));
const prob = (m, fc) => all(m).filter(c => c.reqSource.generator === 'fha-prob' && c.reqSource.context.fcId === fc);
const dal = m => all(m).filter(c => c.reqSource.generator === 'fha-dal');
const finds = (m, kind, fc) => (m.findings || []).filter(f => f.kind === kind && (!fc || f.fcId === fc));

console.log('\n[L] links');
check('[L] the machinery loaded', typeof AutoReq.generate === 'function');
check('[L] S1 (traced by internal id 101), S2 (by code FC-02) and S6 ("101, 102") are linked: no "no parent" finding for them',
    !finds(sy, 'no-parent', 'S1').length && !finds(sy, 'no-parent', 'S2').length && !finds(sy, 'no-parent', 'S6').length, sy.findings);
check('[L] S3 (traces 999) and S4 (traces nothing) are flagged as having no aircraft parent, each in plain words',
    finds(sy, 'no-parent', 'S3').length >= 1 && /999/.test(finds(sy, 'no-parent', 'S3')[0].text) && finds(sy, 'no-parent', 'S4').length >= 1 && /does not trace/.test(finds(sy, 'no-parent', 'S4')[0].text), sy.findings);

console.log('\n[A] the aircraft requirement');
{
    const f1 = prob(ac, 'FC-01'), f3 = prob(ac, 'FC-03');
    check('[A] one probability requirement per aircraft failure condition (FC-01, FC-02, FC-03, FC-04)', ['FC-01', 'FC-02', 'FC-03', 'FC-04'].every(fc => prob(ac, fc).length === 1), all(ac).map(c => c.reqSource.sourceId));
    check('[A] FC-03 keeps its own severity (Major) though S5, rated Catastrophic, traces to it', f3.length === 1 && f3[0].reqSource.context.effSeverity === 'Major', f3[0] && f3[0].reqSource.context);
    check('[A] FC-01 keeps Hazardous and says S1, S6 and S7 trace to it and are covered', f1.length === 1 && f1[0].reqSource.context.effSeverity === 'Hazardous' && /S1, S6, S7 trace to it and are covered/.test(f1[0].rat), f1[0] && f1[0].rat);
    check('[A] S5 is flagged at the aircraft scope as more severe than its parent FC-03', finds(ac, 'above-parent', 'FC-03').length === 1 && /S5 is rated Catastrophic, above/.test(finds(ac, 'above-parent', 'FC-03')[0].text), ac.findings);
}

console.log('\n[S] the system scope');
{
    check('[S] no system probability requirement for S1, S2 or S6 (linked, parent as strict)', !prob(sy, 'S1').length && !prob(sy, 'S2').length && !prob(sy, 'S6').length, all(sy).map(c => c.text));
    check('[S] none for S3 or S4 (no parent: flagged, not written)', !prob(sy, 'S3').length && !prob(sy, 'S4').length);
    const s5 = prob(sy, 'S5');
    check('[S] S5 (Catastrophic, stricter than FC-03 Major) is written once, traced to FC-03', s5.length === 1 && s5[0].parentFcId === 'FC-03' && s5[0].reqSource.context.parentFcId === 'FC-03' && /traces to the aircraft failure condition FC-03/.test(s5[0].rat), s5[0]);
    check('[S] and S5 is flagged as above its parent there too', finds(sy, 'above-parent', 'S5').length === 1, sy.findings);
    check('[S] no system FDAL requirement at all (FDAL always links)', dal(sy).length === 0, dal(sy).map(c => c.text));
    check('[S] S7 (Catastrophic, feeding FC-01 Hazardous and FC-02 Catastrophic) is held to FC-02: not flagged, nothing written', !finds(sy, 'above-parent', 'S7').length && !finds(ac, 'above-parent').some(f => /S7/.test(f.text)) && !prob(sy, 'S7').length, sy.findings.concat(ac.findings));
    check('[S] the system scope wrote nothing but S5', all(sy).length === 1, all(sy).map(c => c.text));
}

console.log('\n[F] aircraft FDAL sentences');
{
    const T = dal(ac).map(c => c.text);
    check('[F] F1 and F2 (sub-functions of Flight control) get their own names', T.some(t => /^The Control pitch function \(F1\) shall/.test(t)) && T.some(t => /^The Control roll function shall/.test(t)), T);
    check('[F] two sub-functions named Control pitch carry their ids', T.some(t => /Control pitch function \(F1\)/.test(t)) && T.some(t => /Control pitch function \(F4\)/.test(t)), T);
    check('[F] no two FDAL sentences are the same', new Set(T).size === T.length && T.length === 4, T);
}

console.log('\n[D] a sentence that is already a requirement');
{
    const twin = prob(ac, 'FC-02')[0].text;
    G.acReqData.push({ internalId: 900, id: 'AC-REQ-7', text: twin, reqSource: { generator: 'manual', sourceId: 'manual:7' } });
    const m = AutoReq.generate(FHA_ONLY, 'ac');
    check('[D] FC-02\'s requirement is not offered: its sentence is already AC-REQ-7', !m.isNew.some(c => c.text === twin), m.isNew.map(c => c.text));
    check('[D] and the preview names it', finds(m, 'duplicate').some(f => /AC-REQ-7 in the aircraft requirements/.test(f.text)), m.findings);
    check('[D] the other three are still offered', m.isNew.filter(c => c.reqSource.generator === 'fha-prob').length === 3);
    G.acReqData.length = 0;
    G.systemsData[0].req.push({ internalId: 901, id: 'ACT-REQ-1', text: twin, reqSource: { generator: 'fha-prob', sourceId: 'sys-sA:fha:prob:999', fingerprint: 'x' } });
    const m2 = AutoReq.generate(FHA_ONLY, 'ac');
    check('[D] a twin in a system\'s requirements also counts', !m2.isNew.some(c => c.text === twin) && finds(m2, 'duplicate').some(f => /Actuation's requirements/.test(f.text)), m2.findings);
    G.systemsData[0].req.length = 0;
    G.acReqData.push({ internalId: 902, id: 'AC-REQ-8', text: twin, reqSource: { generator: 'fha-prob', sourceId: 'ac:fha:prob:gone', fingerprint: 'x' } });
    const m3 = AutoReq.generate(FHA_ONLY, 'ac');
    check('[D] a twin whose source is gone (offered for removal) does not block it', m3.orphaned.some(r => r.internalId === 902) && m3.isNew.some(c => c.text === twin), m3.isNew.map(c => c.text));
    G.acReqData.length = 0;
    G.acReqData.push({ internalId: 903, id: 'AC-REQ-9', text: twin, deleted: true, reqSource: { generator: 'manual', sourceId: 'manual:9' } });
    check('[D] a deleted twin does not block it', AutoReq.generate(FHA_ONLY, 'ac').isNew.some(c => c.text === twin));
    G.acReqData.length = 0;
}

console.log('\n[P] the preview');
{
    G._autoReqActiveScope = 'sys-sA';
    ['ar-gen-fta', 'ar-gen-dal', 'ar-gen-gate', 'ar-gen-pra', 'ar-gen-zsa', 'ar-gen-hf', 'ar-gen-fcim-mon'].forEach(id => { host(id).checked = false; });
    host('ar-gen-fha').checked = true;
    let err = null; try { G.autoReqPreview(); } catch (e) { err = e; }
    const h = host('ar-preview-area').innerHTML;
    check('[P] the preview ran', !err, err && err.stack);
    check('[P] it shows "Found, not written" with the missing parents and the severity error', /Found, not written \(\d+\)/.test(h) && /No aircraft parent/.test(h) && /More severe than its parent/.test(h) && /S3/.test(h) && /S4/.test(h), h.slice(0, 600));
}

check('[X] no em dash in this test', fs.readFileSync(__filename, 'utf8').indexOf(String.fromCharCode(0x2014)) < 0);
console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation ' + MUT + ')' : ''));
process.exit(fail ? 1 : 0);
