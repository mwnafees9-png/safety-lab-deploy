/* ============================================================================
 * demo/petrel_apx.js (14 Dec 2026): the Petrel BW-250 demo with the Interdependence, MAC and CoFFE Autopilots done for
 * every aircraft failure condition and sent to the PASA.
 *
 * NOTHING HERE IS A RESULT. This file holds only what an engineer types into the three Autopilots: how each system
 * function is built, what each resource failure does to each function it feeds, the answer to each question, the
 * outcomes and what they mean, and the budget for each event. fill() puts them in through the Autopilots' own steps and
 * sends each failure condition, so the tables, the gates, the math, the CMA list, the system FHA lines and the PASA text
 * all come from the live engine.
 *
 * The Petrel has 84 aircraft failure conditions, so the answers follow one stated rule instead of being typed one by one,
 * and the rule reads the project that is open (its functions, its fault trees, its resources):
 *   how a function is built   its redundant units are the parts under the AND gates of that function's fault trees; for
 *                             each aircraft function, the first system function that can act wrongly has a monitoring pair
 *   a loss condition          is reached when every unit of a function it depends on is lost
 *   a wrong action condition  is reached when the wrong action comes together with degraded monitoring
 *   a resource                hydraulic and emergency power are redundant supplies (no effect alone); the others degrade
 *   a budget                  the failure condition's target per flight, shared equally over the events that reach it
 * It is signed by the demo's safety engineer on a fixed date (SLApxAuto.fillAs).
 * ==========================================================================*/
(function () {
    'use strict';
    var VERSION = '1.0';
    const SIGNER = 'T. Okonkwo', SIGNED_AT = '2026-12-11T10:00:00.000Z';
    const EV = 'Petrel BW-250 performance and handling assessment (assumption register, specification and preliminary design data), to be replaced by simulator evidence';
    const PARTIAL_PHRASE = { none: 'No effect. Loss of redundancy', partial: 'Partial loss of this function', total: 'Total loss of this function', wrong: 'Wrong output' };
    const TARGET = { Catastrophic: 1e-8, Hazardous: 1e-6, Major: 1e-4, Minor: 1e-2, 'No Safety Effect': 1e-2 };   // per flight of 10 hours
    const MAIN = ': redundant units', MON = ': monitoring';
    const env = n => { try { return window.SLEnv.get(n); } catch (_) { return undefined; } };
    const fmt = v => { const s = v.toExponential(0).toUpperCase(), m = /^(\d)E([+-])(\d+)$/.exec(s); return m ? m[1] + 'E' + m[2] + (m[3].length < 2 ? '0' + m[3] : m[3]) : s; };
    const lower1 = s => String(s || '').charAt(0).toLowerCase() + String(s || '').slice(1);

    // how each system function is built, read from the open project
    function builds() {
        const systems = env('systemsData') || [], pages = env('ftaPages') || [], out = {};
        // one monitoring pair for each aircraft function: on the first system function that serves it and can act wrongly (this keeps every table small enough to read)
        const monFor = {}, seen = {}; systems.forEach(sy => (sy.functions || []).forEach(fn => { if (!(sy.fcim || []).some(r => r.subId === fn.funcId && r.mId)) return; (fn.traceIds || []).forEach(sf => { if (!seen[sf]) { seen[sf] = true; monFor[fn.funcId] = true; } }); }));
        systems.forEach(sy => (sy.functions || []).forEach(fn => {
            const codes = []; (sy.fcim || []).filter(r => r.subId === fn.funcId).forEach(r => { if (r.tlId) codes.push(r.tlId); if (r.mId) codes.push(r.mId); });
            const ids = (sy.fha || []).filter(r => codes.indexOf(r.fcId) >= 0).map(r => r.internalId);
            const units = [], walk = (n, inAnd) => { if (!n) return; if (n.type === 'basic') { if (inAnd) { const nm = String(n.name || '').replace(/, second unit fails$| fails$/, ''); if (nm && units.indexOf(nm) < 0) units.push(nm); } return; } (n.children || []).forEach(c => walk(c, inAnd || n.gateType === 'AND')); };
            pages.filter(p => !p.verifies && (p.linkedFhaIds || []).some(x => ids.indexOf(x) >= 0)).forEach(p => walk(p.root, false));
            const u = units.length >= 3 ? units.slice(0, 3) : units.length === 2 ? units : units.length === 1 ? [units[0], 'Alternate means of ' + lower1(fn.funcName)] : [fn.funcName + ', channel 1', fn.funcName + ', channel 2'];
            const wrong = !!monFor[fn.funcId];
            out[fn.funcId] = [{ name: fn.funcName + MAIN, pattern: u.length === 3 ? 'triple' : 'shared', units: u }].concat(wrong ? [{ name: fn.funcName + MON, pattern: 'shared', units: ['Command monitor', 'Independent monitor'] }] : []);
        }));
        return out;
    }
    // what a resource failure does to a function it feeds, and at aircraft level
    const resRule = r => /hydraulic|emergency/i.test(String(r.row.name || '')) ? { state: 'none', why: /hydraulic/i.test(r.row.name) ? 'Powered from any one of the three hydraulic systems, with electro hydrostatic backup on the inboard elevons' : 'Used only after the normal supply is lost', ac: 'Loss of redundancy only' } : { state: 'partial', why: '', ac: 'Degraded, failure condition not reached' };
    // the outcome level of a case: a loss condition needs every unit of one of its functions lost; a wrong action needs degraded monitoring with it
    const levelOf = (isWrong, ds, c) => {
        let anyLost = false, wrong = false, monDown = false, anyMon = false;
        ds.forEach((d, i) => { if (d.isM) { if (c[i] === 'M') wrong = true; return; } const mon = String(d.name || '').slice(-MON.length) === MON; if (mon) { anyMon = true; if (c[i] !== 'O') monDown = true; } else if (c[i] === 'F') anyLost = true; });
        return isWrong ? ((wrong && (monDown || !anyMon)) ? 1 : 0) : (anyLost ? 1 : 0);
    };

    // Puts the plan in through the Autopilots' own steps and sends each failure condition. Returns { ok, sent, problems }.
    function fill() {
        const A = window.SLApxAuto, M = window.SLApxMac, C = window.SLApxCof, X = window.SLApx;
        if (!A || !M || !C || !X || !A.fillAs) return { ok: false, sent: 0, problems: ['The Autopilots are not in this build.'] };
        return A.fillAs(SIGNER, SIGNED_AT, function () { return fillNow(A, M, C, X); });
    }
    function fillNow(A, M, C, X) {
        const problems = [], fcs = A.model.fcs(), fcBy = id => fcs.find(f => f.fcId === id), fresh = f => A.model.fcOf(f.key);
        const resources = A.model.resources().filter(r => r.row && r.row.resId), BUILDS = builds();
        const fhaRows = env('acFhaData') || [], fnRows = env('acFunctionsData') || [];
        const descOf = id => { const r = fhaRows.find(x => x.fcId === id); return r ? r.fcDesc : id; }, subOf = id => { const r = fhaRows.find(x => x.fcId === id), f = r ? fnRows.find(x => x.subId === r.subId) : null; return f ? f.subName : 'The function'; };
        // 1. how each system function is built: once, on the first failure condition that uses it (a build belongs to the function)
        Object.keys(BUILDS).forEach(fid => {
            const colId = 'fn:' + fid, f = fcs.find(x => A.model.picked(x).some(c => c.colId === colId));
            if (!f) return;   // a function no aircraft failure condition depends on directly
            if (M.model.groupsOf(colId).length) return;
            BUILDS[fid].forEach((b, k) => {
                const gid = k === 0 ? '' : M.act.addGroup(fresh(f), colId).id;
                const g = M.act.setPattern(fresh(f), colId, gid, b.pattern, 'hand', '');
                M.act.setGroupName(fresh(f), colId, g.id, b.name);
                b.units.forEach((u, i) => M.act.setUnit(fresh(f), colId, g.id, i, 'name', u));
                if (b.co) M.act.setCo(fresh(f), colId, g.id, b.co);
            });
        });
        let sent = 0;
        fcs.map(f => f.fcId).filter((x, i, a) => x && a.indexOf(x) === i).filter(x => !Array.isArray(window.SL_PETREL_APX_ONLY) || window.SL_PETREL_APX_ONLY.indexOf(x) >= 0).forEach(id => {
            const f0 = fcBy(id), isWrong = Number(String(id).replace(/\D/g, '')) % 2 === 0;
            const plan = { best: isWrong ? 'The wrong action is caught by its monitoring' : subOf(id) + ': kept', worst: descOf(id), why: isWrong ? 'The wrong action is not caught: its monitoring is lost or degraded at the same time' : 'No working unit of a function this depends on is left', malf: {} };
            const _t0 = Date.now(); const fc = () => fresh(f0), cols = A.model.picked(fc()).map(c => c.colId);
            // 2. the resources: each one that feeds a checked function, its failure modes and what each does
            resources.forEach(r => {
                const fed = cols.filter(cid => { const c = A.model.picked(fc()).find(x => x.colId === cid); return c && (r.row.consumedBySystems || []).indexOf(c.sysId) >= 0; });
                if (!fed.length) return;
                const rule = resRule(r), m = 'Total loss';
                if (!A.model.resState(fc(), r).on) A.act.resTick(fc(), r.key);
                fed.forEach(cid => { if (!A.model.resState(fc(), r).feeds[cid]) A.act.feed(fc(), r.key, cid); });
                A.act.mode(fc(), r.key, m, true);
                fed.forEach(cid => { const k = r.key + '|' + m + '|' + cid; A.act.setCra(fc(), k, PARTIAL_PHRASE[rule.state]); if (rule.state === 'none') A.act.setCraWhy(fc(), k, rule.why); });
                A.act.setCra(fc(), r.key + '|' + m + '|', rule.ac);
            });
            // 3. the wrong actions that matter
            if (isWrong) cols.forEach(cid => { if ((BUILDS[cid.slice(3)] || []).length > 1) M.act.setMalf(fc(), cid, true, 'combo'); });
            const lvl = (ds, c) => levelOf(isWrong, ds, c);
            const top = 1 + (plan.mid || []).length;
            try {
                // 4. the MAC: every switch-off question, the reason for each rule, the evidence
                for (let n = 0; ; n++) {
                    const s = M.model.solved(fc()); if (!s || s.error) { problems.push(id + ' MAC: ' + (s && s.error)); break; } if (s.done) break;
                    const c = X.nextQuestion(s.cols, s.m1, { lo: 0, hi: 1, among: s.cases });
                    M.act.answer(fc(), c, lvl(M.model.macCols(fc()), c) === top);
                    if (n > 5000) { problems.push(id + ' MAC: too many questions'); break; }
                }
                const ms = M.model.solved(fc()); if (ms && ms.done) M.model.rules(ms).forEach(x => M.act.setWhy(fc(), x.c, plan.why || ''));
                M.act.setEv(fc(), EV);
                // 5. the CoFFE: the outcomes, every question, what each outcome means and whether it is a failure condition of its own
                C.act.setOutcome(fc(), 0, plan.worst); C.act.setOutcome(fc(), 1, plan.best);
                (plan.mid || []).slice().reverse().forEach(x => { C.act.addOutcome(fc()); C.act.setOutcome(fc(), 1, x[0]); });
                for (let n = 0; ; n++) {
                    const s = C.model.solved(fc()); if (!s) { problems.push(id + ' CoFFE: ' + C.model.left(fc()).join(' ')); break; }
                    const q = C.model.next(s); if (!q) break;
                    const lv = lvl(s.ds, q.c);
                    if (q.phase === 1) C.act.answer(fc(), 1, q.c, lv === top); else C.act.answer(fc(), 2, q.c, lv);
                    if (n > 5000) { problems.push(id + ' CoFFE: too many questions'); break; }
                }
                C.act.setOutDef(fc(), 0, plan.worst);
                (plan.mid || []).forEach((x, i) => { C.act.setOutFc(fc(), i + 1, x[1] === 'none' ? 'none' : fcBy(x[1]).key); C.act.setOutDef(fc(), i + 1, x[2]); });
                // 6. the budgets
                const s = C.model.solved(fc());
                if (s && s.done) { const evs = C.model.budgetEvents(fc(), s), top2 = evs.filter(x => x.e.st !== 'D').length || 1, tgt = TARGET[f0.sev] || 1e-4;
                    evs.forEach(x => C.act.setBudget(fc(), x.k, x.e.st === 'D' ? '2E-04' : fmt(tgt / top2))); }
            } catch (e) { problems.push(id + ': ' + (e && e.message ? e.message : String(e))); return; }
            // 7. send each Autopilot to the PASA
            const r1 = A.act.send(fc(), SIGNER), r2 = r1.ok ? M.act.send(fc(), SIGNER) : r1, r3 = r2.ok ? C.act.send(fc(), SIGNER) : r2;
            if (r3.ok) sent++; else problems.push(id + ' not sent: ' + r3.why);
            if (window.SL_PETREL_APX_TIMES) window.SL_PETREL_APX_TIMES.push(id + ' ' + cols.length + ' cols ' + (Date.now() - _t0) + ' ms');
        });
        classify(A, M, C, problems);
        return { ok: !problems.length, sent: sent, problems: problems };
    }
    // 8. The system engineer classifies each system FHA line the Autopilots added (the tool never sets a severity itself).
    // The demo's rule: what the loss does on its own, with everything else working, read from each CoFFE that uses it: the
    // worst outcome takes that failure condition's severity; a lesser outcome that is a failure condition of its own takes
    // that one's; a lesser outcome that is not, one class below; no effect on its own but in a combination that causes it,
    // Minor; losing one or all units of a group built with more than one is at least Minor (a loss of redundancy); nothing
    // at all, No Safety Effect. A line used by several takes the most severe.
    const SEV = ['No Safety Effect', 'Minor', 'Major', 'Hazardous', 'Catastrophic'];
    function classify(A, M, C, problems) {
        const fcs = A.model.fcs(), byId = {}, sevOf = {};
        fcs.forEach(fc => { byId[fc.fcId] = fc; });
        fcs.forEach(fc0 => {
            const fc = A.model.fcOf(fc0.key), sol = C.model.solved(fc); if (!sol || !sol.done) return;
            const inGate = {}, mark = g => C.model.gateEvents(g).forEach(x => { inGate[x.col + '|' + x.st] = true; });
            mark(C.model.gate(fc, sol)); C.model.linkedChecks(fc, sol).forEach(l => { if (l.g) mark(l.g); });
            M.model.allEvents(fc).forEach(e => {
                const link = M.model.linkOf(fc, e.k), row = link ? M.model.sysFcRow(link) : null; if (!row || !row.apx) return;
                const i = sol.ds.findIndex(d => e.st === 'M' ? (d.isM && d.colId === e.k.split('|')[0]) : d.id + '|' + e.st === e.k);
                let sev;
                if (i === -1) sev = e.st === 'M' ? fc.sev : 'No Safety Effect';      // a wrong action that causes it alone
                else {
                    const c = sol.ds.map((d, j) => j === i ? e.st : 'O').join(''), lv = sol.lvl[c], up = sol.FL - (lv == null ? 0 : lv);
                    if (lv == null || lv === 0) sev = inGate[sol.ds[i].id + '|' + e.st] ? 'Minor' : 'No Safety Effect';
                    else if (lv === sol.FL) sev = fc.sev;
                    else { const lk = C.model.outFc(fc, up); sev = lk && lk !== 'none' && fcs.find(f => f.key === lk) ? fcs.find(f => f.key === lk).sev : SEV[Math.max(1, SEV.indexOf(fc.sev) - 1)]; }
                }
                const d0 = i === -1 ? null : sol.ds[i];
                if (d0 && !d0.isM && d0.units && d0.units.length > 1 && SEV.indexOf(sev) < 1) sev = 'Minor';
                const key = row.fcId + '@' + link.sysId;
                if (!sevOf[key] || SEV.indexOf(sev) > SEV.indexOf(sevOf[key].sev)) sevOf[key] = { row: row, sev: sev };
            });
        });
        Object.keys(sevOf).forEach(k => { const x = sevOf[k]; if (!x.row.severity) x.row.severity = x.sev; });
        try { if (A.kit && A.kit.save) A.kit.save(); } catch (_) {}
        if (!Object.keys(sevOf).length) problems.push('No system FHA line was added.');
    }
    window.SLPetrelApx = { VERSION: VERSION, fill: fill, builds: builds };
})();
