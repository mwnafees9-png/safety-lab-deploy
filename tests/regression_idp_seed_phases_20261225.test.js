#!/usr/bin/env node
/*
 * Regression, 25 Dec 2026: a tree built from the Interdependence table lists each system failure condition once, for the
 * flight phases the tree is about (site/idp_seed_trees.js 1.7).
 *
 * THE FAULT. The top event followed Waqas's 26 Oct ruling (the most conservative classification only); below it every SFHA row
 * became an event. A condition written once for flight and once for taxi stood in the tree twice, and the budget was shared out
 * over the copies: loss of all generated electrical power got 1.25 x 10^-10 per flight hour instead of 2.5 x 10^-10.
 *   [R] the rule on made-up rows: phases, ties, partial overlap, no phase named, left out
 *   [L] saved trees: an unedited one is rebuilt and says so once; an edited one is never changed, and is told which events go
 *   [D] every demo in the app, nothing listed by hand: no condition twice, every event in the tree's phases, the link the most
 *       conservative row there, the budgets add up, and FC-26 has its 2.5 x 10^-10
 * THE SECOND FAULT, found by [D]: the page was linked to one row of the aircraft condition, so with two worst rows (landing; takeoff)
 * its exposure was the time of one: FC-08 came out at half its probability. The page is linked to all its rows now.
 * MUTATION PROOFS: SL_IP_MUTATE=perrow | ownworst | anyrow | rewrite | onelink. Each turns this red.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_IP_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900) : '')); } };
let SRC = fs.readFileSync(path.join(SITE, 'idp_seed_trees.js'), 'utf8');
const M = { perrow: ["var k = r.fcId ? 'fc:' + String(r.fcId).trim() : 'row:' + r.internalId;", "var k = 'row:' + r.internalId;"], ownworst: ["var P = _treePhases(fc), L = {}, order = [];", "var P = [], L = {}, order = [];"],
    onelink: ["linkedFhaIds: _links(fc),", "linkedFhaIds: [fc.internalId],"], anyrow: ["if (a > b || (a === b && _hours(x.p) > _hours(top.p))) top = x;", ""], rewrite: ["if (_rootFp(pg.root) === pg._idpRootFp) {\n                    if (byRule", "if (true) {\n                    if (byRule"] };
if (MUT) { if (!M[MUT] || SRC.split(M[MUT][0]).length !== 2) { console.log('  FAIL  mutation anchor ' + MUT); process.exit(1); } SRC = SRC.replace(M[MUT][0], M[MUT][1]); }

const HOURS = { Taxi: 0.2, Takeoff: 0.1, Climb: 0.5, Cruise: 6, Descent: 0.5, Approach: 0.2, Landing: 0.1 };
function world(rows, sys) {
    const w = { console, internalIdCounter: 1000, acFhaData: rows, systemsData: sys, ftaPages: [], module: { exports: {} }, journal: [] };
    w.jrnl = (k, m) => w.journal.push(k + ': ' + m); w.idpContributors = () => sys.map((s) => s.id).slice();
    w.getPhaseExposureRatio = (p) => ({ exposedHours: String(p || '').split(',').map((x) => HOURS[x.trim()] || 0).reduce((a, b) => a + b, 0) });
    w.SLFcTrees = { groupOf: (r) => { const g = rows.filter((x) => x.fcId === r.fcId), R = { Catastrophic: 5, Hazardous: 4, Major: 3, Minor: 2 }; const s = g.slice().sort((a, b) => R[b.severity] - R[a.severity]); return { gov: s[0], rows: g }; }, governingPhases: (p) => { const R = { Catastrophic: 5, Hazardous: 4, Major: 3, Minor: 2 }, L = rows.filter((x) => (p.linkedFhaIds || [p.linkedFhaId]).includes(x.internalId)), m = Math.max(...L.map((x) => R[x.severity])); return [...new Set(L.filter((x) => R[x.severity] === m).map((x) => x.phases).join(', ').split(', '))].join(', '); } };
    vm.createContext(w); vm.runInContext(SRC, w); w.IDP = w.module.exports; return w;
}
const ac = (id, sev, ph) => ({ internalId: id, fcId: 'FC-1', fcDesc: 'Aircraft thing', severity: sev, phases: ph }), sy = (id, fc, sev, ph, t) => ({ internalId: id, fcId: fc, fcDesc: 'Condition ' + fc, severity: sev, phases: ph, acTrace: t || 1 });
const ev = (w) => w.ftaPages[0].root.children.map((c) => [c.externalSource ? c.externalSource.targetId : c.type, c._idpPhases || '']);

(async () => {
    console.log('\n[R] the rule');
    { const w = world([ac(1, 'Catastrophic', 'Takeoff, Climb, Cruise'), ac(2, 'Major', 'Taxi')], [{ id: 'a', name: 'A', fha: [sy(11, 'S1', 'Catastrophic', 'Takeoff, Climb, Cruise'), sy(12, 'S1', 'Major', 'Taxi'), sy(13, 'S2', 'Minor', 'Cruise', 2), sy(14, 'S3', 'Hazardous', 'Taxi', 2)] }, { id: 'b', name: 'B', fha: [sy(21, 'T1', 'Major', 'Taxi', 2)] }]); w.IDP.run();
      check('R1 the taxi copy is gone; a minor condition in the tree\'s phases stays; one about taxi only is left out', JSON.stringify(ev(w)) === JSON.stringify([['SYS_11', 'Takeoff, Climb, Cruise'], ['SYS_13', 'Cruise'], ['undeveloped', '']]), ev(w));
      check('R2 what is left out is listed on the tree, and a system with nothing else keeps its place, saying why', w.ftaPages[0]._idpLeftOut.map((x) => x.fcId).join() === 'S3,T1' && /all in other flight phases/.test(w.ftaPages[0].root.children[2].name) && /Left out, because this tree is about other flight phases: S3 Condition S3 \(A, Taxi\); T1/.test(w.IDP.note(w.ftaPages[0]).text), w.IDP.note(w.ftaPages[0])); }
    { const w = world([ac(1, 'Catastrophic', 'Landing'), ac(2, 'Major', 'Taxi'), ac(3, 'Catastrophic', 'Takeoff')], [{ id: 'a', name: 'A', fha: [sy(11, 'S1', 'Catastrophic', 'Landing'), sy(12, 'S1', 'Major', 'Taxi', 2), sy(13, 'S1', 'Catastrophic', 'Takeoff', 3), sy(14, 'S2', 'Major', 'Landing'), sy(15, 'S2', 'Major', 'Takeoff, Climb', 3)] }, { id: 'b', name: 'B', fha: [] }]); w.IDP.run();
      check('R3 two worst phases: one event each, the phases added together, each once, only the tree\'s own', JSON.stringify(ev(w).slice(0, 2)) === JSON.stringify([['SYS_11', 'Landing, Takeoff'], ['SYS_14', 'Landing, Takeoff']]), ev(w)); }
    { const w = world([ac(1, 'Hazardous', 'Approach, Landing'), ac(2, 'Major', 'Takeoff')], [{ id: 'a', name: 'A', fha: [sy(12, 'W', 'Major', 'Takeoff', 2), sy(11, 'W', 'Minor', 'Approach'), sy(13, 'W', 'Major', 'Landing')] }, { id: 'b', name: 'B', fha: [] }]); w.IDP.run();
      check('R4 the aircraft condition decides the phases, not the system condition\'s own worst; the link is the most conservative row in them', JSON.stringify(ev(w)[0]) === JSON.stringify(['SYS_13', 'Approach, Landing']), ev(w)); }
    { const w = world([ac(1, 'Hazardous', 'Cruise')], [{ id: 'a', name: 'A', fha: [sy(11, 'N', 'Major', ''), sy(12, 'M', 'Major', 'Climb', 1)] }, { id: 'b', name: 'B', fha: [] }]); w.IDP.run();
      const w2 = world([ac(1, 'Hazardous', '')], [{ id: 'a', name: 'A', fha: [sy(11, 'N', 'Major', 'Taxi'), sy(12, 'N', 'Major', 'Cruise')] }, { id: 'b', name: 'B', fha: [] }]); w2.IDP.run();
      check('R5 a row that names no phase holds in every phase', ev(w)[0][0] === 'SYS_11' && w.ftaPages[0]._idpLeftOut.length === 1 && JSON.stringify(ev(w2)[0]) === JSON.stringify(['SYS_12', 'Taxi, Cruise']), [ev(w), ev(w2)]); }

    console.log('\n[L] trees saved by an older build');
    const facts = () => [[ac(1, 'Catastrophic', 'Cruise'), ac(2, 'Major', 'Taxi')], [{ id: 'a', name: 'A', fha: [sy(11, 'S1', 'Catastrophic', 'Cruise'), sy(12, 'S1', 'Major', 'Taxi', 2)] }, { id: 'b', name: 'B', fha: [sy(21, 'T1', 'Hazardous', 'Cruise')] }]];
    const KEYS = ['type', 'gateType', 'name', 'children', 'externalSource', 'kind', 'targetId', 'probability', 'lambda'];
    const old = (w, touch) => { let i = 500; const e = (n, t) => ({ id: i++, name: n, type: 'basic', probability: 0, lambda: 0, children: [], externalSource: { kind: 'fha', targetId: t } }); const root = { id: i++, name: 'FC-1 \u2014 Aircraft thing', type: 'gate', gateType: 'OR', probability: 0, children: [e('A \u2014 Condition S1', 'SYS_11'), e('A \u2014 Condition S1', 'SYS_12'), e('B \u2014 Condition T1', 'SYS_21')] };
        const p = { id: 'idp-pg-1', name: 'MF&MS FC-1', root, linkedFhaId: 1, _idpFp: 'a:11.12|b:21', _idpRootFp: JSON.stringify(root, KEYS) }; if (touch) root.children[1].name = 'worked on by an engineer'; w.ftaPages.push(p); return p; };
    { const w = world(...facts()); old(w); w.IDP.run(); const p = w.ftaPages[0], n = w.IDP.note(p);
      check('L1 one nobody edited is rebuilt, says so once and goes in the change log', p.root.children.length === 2 && n && n.kind === 'rebuilt' && /3 events became 2/.test(n.text) && w.journal.length === 1 && /tree-rebuilt/.test(w.journal[0]), [n, w.journal]); delete p._idpNote; w.IDP.run(); check('L2 and is left alone after that', !w.ftaPages[0]._idpNote && w.journal.length === 1 && w.ftaPages[0] === p); }
    { const w = world(...facts()), p = old(w, true), before = JSON.stringify(p.root); w.IDP.run(); const n = w.IDP.note(w.ftaPages[0]);
      check('L3 one an engineer edited is not changed; it says which events repeat a condition and for which phase', w.ftaPages[0] === p && JSON.stringify(p.root) === before && n && n.kind === 'stale' && /worked on by an engineer \(Taxi\)/.test(n.text) && !/T1/.test(n.text), n);
      p.root.children.splice(1, 1); w.IDP.run(); check('L4 once that event is taken out the flag goes', !p._idpStale && w.IDP.note(p) === null, p._idpStale); }

    { const f = [[ac(1, 'Catastrophic', 'Landing'), ac(2, 'Catastrophic', 'Takeoff')], [{ id: 'a', name: 'A', fha: [sy(11, 'S1', 'Catastrophic', 'Landing'), sy(12, 'S1', 'Major', 'Taxi', 2)] }, { id: 'b', name: 'B', fha: [sy(21, 'T1', 'Hazardous', 'Landing')] }]], w = world(...f), p = old(w, true), b = JSON.stringify(p.root); w.IDP.run();
      check('L5 a page linked to one of two worst rows counts both phases now, edited or not, and says so', p.linkedFhaIds.join() === '1,2' && JSON.stringify(p.root) === b && /counts Landing, Takeoff; before 25 Dec 2026 it counted Landing only/.test(w.IDP.note(p).text) && w.journal.some((j) => /tree-exposure/.test(j)), [w.IDP.note(p), w.journal]); }

    console.log('\n[D] the demos, in the app');
    let pw = null; for (const m of ['playwright', 'playwright-core', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw) console.log('  SKIP  Playwright is not installed here');
    else {
        const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
        const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let b; try { b = p.endsWith('idp_seed_trees.js') ? SRC : fs.readFileSync(path.join(SITE, path.normalize(p))); } catch (_) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
        const br = await pw.chromium.launch(), tick = (ms) => new Promise((r) => setTimeout(r, ms));
        const DEMOS = { Aeolus: 'loadHL1Demo', Petrel: 'loadPetrelDemo', K350: 'loadSampleProject', Halcyon: 'loadHalcyonDemo', Barracuda: 'loadSoraShowcase', Vayu: 'loadVayuDemo' };
        for (const name of Object.keys(DEMOS)) {
            const ctx = await br.newContext(), pg = await ctx.newPage(); pg.on('dialog', (d) => d.dismiss().catch(() => {})); await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await tick(3500);
            const has = await pg.evaluate((f) => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); return typeof window[f] === 'function'; }, DEMOS[name]); if (!has) { check('D ' + name + ': the demo loads', false, DEMOS[name]); await ctx.close(); continue; }
            await pg.evaluate((f) => { window[f](); }, DEMOS[name]); await tick(12000);
            const r = await pg.evaluate(() => { SL_IDP.run(); const rows = {}; systemsData.forEach((s) => (s.fha || []).forEach((x) => { rows['SYS_' + x.internalId] = { r: x, s: s.id }; })); const R = SEVERITY_RANK, bad = [], T = SLFcTrees; let trees = 0, events = 0, left = 0;
                const ph = (x) => String(x || '').split(',').map((y) => y.trim().toLowerCase()).filter(Boolean);
                ftaPages.filter((p) => /^idp-pg-/.test(String(p.id)) && p.root).forEach((p) => { trees++; const P = ph(T.governingPhases ? T.governingPhases(p) : slGoverningPhases(p)), seen = {}; left += (p._idpLeftOut || []).length;
                    p.root.children.forEach((c) => { const t = c.externalSource && c.externalSource.targetId; if (!t) return; events++; const x = rows[t], k = x.s + ' ' + x.r.fcId; if (seen[k]) bad.push(p.name + ': ' + k + ' twice'); seen[k] = 1; const mine = ph(c._idpPhases);
                        const want = ph(T.groupOf(acFhaData.find((q) => q.internalId === p.linkedFhaId)).worst.map((q) => q.phases).join(',')); if (want.some((y) => P.indexOf(y) < 0)) bad.push(p.name + ': its exposure leaves out ' + want.filter((y) => P.indexOf(y) < 0)); if (P.length && mine.some((y) => P.indexOf(y) < 0)) bad.push(p.name + ': ' + k + ' outside ' + P); if (new Set(mine).size !== mine.length) bad.push(p.name + ': a phase twice');
                        const same = Object.keys(rows).filter((q) => rows[q].s === x.s && rows[q].r.fcId === x.r.fcId && rows[q].r.acTrace != null && c._idpRows.map(String).indexOf(String(rows[q].r.internalId)) >= 0); if (same.some((q) => R[rows[q].r.severity] > R[x.r.severity])) bad.push(p.name + ': ' + k + ' not linked to its most conservative row'); }); });
                const eps = (window.SLPssaAuto && systemsData.find((s) => s.id === 'sys-eps')) ? ftaPages.find((p) => p.id === 'pg-eps-total') : null; return { trees, events, left, bad: bad.slice(0, 6), eps: eps && eps.targetBasis && eps.targetBasis.aircraft && eps.targetBasis.aircraft.rate, stale: ftaPages.filter((p) => p._idpStale).map((p) => p.name) }; });
            check('D ' + name + ': ' + r.trees + ' trees, ' + r.events + ' events, ' + r.left + ' left out: none twice, all in their tree\'s phases, linked to the most conservative row', r.bad.length === 0 && r.stale.length === 0, r);
            if (name === 'Aeolus') { check('D Aeolus: the electrical tree\'s target is 2.5 x 10^-10 per flight hour', r.eps && Math.abs(r.eps - 2.5e-10) / 2.5e-10 < 0.01 && r.trees > 10, r.eps);
                const n = await pg.evaluate(async () => { const p = ftaPages.find((x) => /^idp-pg-/.test(x.id) && (x._idpLeftOut || []).length) || ftaPages.find((x) => /^idp-pg-/.test(x.id)); p._idpNote = { at: '2026-12-25', was: 8, now: 4 }; activeFTAPageId = p.id; switchTab('fta'); if (typeof updateD3 === 'function') updateD3(); await new Promise((q) => setTimeout(q, 1500)); const b = document.getElementById('sl-idp-note'), t = b && b.textContent; if (b) b.querySelector('button').click(); return { t, after: !!p._idpNote }; }); check('D the tree says on screen that it was rebuilt, until it is told that is known', /8 events became 4/.test(n.t || '') && !n.after, n); }
            await ctx.close(); }
        await br.close(); srv.close();
    }
    check('S1 pin, header and no em dash in what the person reads', fs.readFileSync(path.join(SITE, 'index.html'), 'utf8').indexOf('idp_seed_trees.js?v=1.7') > 0 && /^\/\/ =+\n\/\/ idp_seed_trees\.js, v1\.7/.test(SRC) && !/[\u2014\u2013]/.test(SRC.slice(SRC.indexOf('    function note(p) {'), SRC.indexOf('    function afterRender() {'))));
    console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
