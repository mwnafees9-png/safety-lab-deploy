#!/usr/bin/env node
/*
 * Regression, 25 Dec 2026 (night): the tool's own numbers are not an engineer's edit (site/idp_seed_trees.js 1.8).
 *
 * THE FAULT, found on the live site right after v1.7 shipped. A tree nobody had touched was to be rebuilt, an edited one only flagged.
 * "Edited" was judged on the whole tree, probabilities included, and the app writes those itself. All 17 Aeolus trees were flagged and
 * none was rebuilt. And each sweep made a whole new tree per flagged tree to compare with: 78 ids used up, which is a change, which
 * saves the project and starts the next sweep, for ever, with nobody at the keyboard. v1.7's own test built its trees and never
 * calculated them.
 *   [U] what counts as edited, field by field     [K] ids kept, baselines and teammates' locks respected, nothing used up
 *   [A] in the app: the Aeolus as an older build saved it, calculated, then opened: rebuilt, its verification trees with it, then quiet
 * MUTATION PROOFS: SL_IU_MUTATE=numbers | mint | newids | nolock | blind. Each turns this red.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_IU_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + JSON.stringify(d).slice(0, 700) : '')); } };
let SRC = fs.readFileSync(path.join(SITE, 'idp_seed_trees.js'), 'utf8');
const M = { numbers: ["if (!_edited(pg)) {", "if (_rootFp(pg.root) === pg._idpRootFp) {"], mint: ["var fresh = _seedPage(fc, contribs), was", "var fresh = _seedPage(fc, contribs); _mint(fresh.root); var was"], newids: ["if (!o) return _mint(k);", "return _mint(k);"],
    nolock: ["if (_locked()) { kept++; return; }", ""], blind: ["if (Object.keys(n).some(function (k) { return _entered(n, k); })) { hit = true; return; }", ""] };
if (MUT) { if (!M[MUT] || SRC.split(M[MUT][0]).length !== 2) { console.log('  FAIL  mutation anchor ' + MUT); process.exit(1); } SRC = SRC.replace(M[MUT][0], M[MUT][1]); }

function world(extra) {
    const rows = [{ internalId: 1, fcId: 'FC-1', fcDesc: 'Aircraft thing', severity: 'Catastrophic', phases: 'Cruise' }, { internalId: 2, fcId: 'FC-1', fcDesc: 'Aircraft thing', severity: 'Major', phases: 'Taxi' }];
    const sys = [{ id: 'a', name: 'A', fha: [{ internalId: 11, fcId: 'S1', fcDesc: 'loss', severity: 'Catastrophic', phases: 'Cruise', acTrace: 1 }, { internalId: 12, fcId: 'S1', fcDesc: 'loss', severity: 'Major', phases: 'Taxi', acTrace: 2 }] },
        { id: 'b', name: 'B (two of them)', fha: [{ internalId: 21, fcId: 'S2', fcDesc: 'wrong', severity: 'Major', phases: 'Cruise', acTrace: 1 }] }, { id: 'c', name: 'C', fha: [] }];
    const w = Object.assign({ console, internalIdCounter: 1000, acFhaData: rows, systemsData: sys, ftaPages: [], module: { exports: {} }, journal: [] }, extra || {});
    w.window = w; w.document = { readyState: 'loading', addEventListener() {} }; w.setInterval = () => 0; w.setTimeout = () => 0;
    w.jrnl = (k, m) => w.journal.push(k + ': ' + m); w.idpContributors = () => sys.map((s) => s.id);
    w.getPhaseExposureRatio = (p) => ({ exposedHours: String(p || '').split(',').filter((x) => x.trim()).length });
    w.SLFcTrees = { groupOf: () => ({ gov: rows[0], rows, worst: [rows[0]] }) };
    // the page as a build before v1.7 made it, then calculated by the app
    const KEYS = ['type', 'gateType', 'name', 'children', 'externalSource', 'kind', 'targetId', 'probability', 'lambda']; let i = 500;
    const e = (name, t) => ({ id: i++, logicalId: i, name, type: t ? 'basic' : 'undeveloped', probability: 0, children: [], _idpProvenance: 'seeded', ...(t ? { lambda: 0, externalSource: { kind: 'fha', targetId: t } } : {}) });
    const root = { id: i++, logicalId: i, displayId: 'IDP-TOP', name: 'FC-1 — Aircraft thing', type: 'gate', gateType: 'OR', probability: 0, _idpProvenance: 'seeded', children: [e('A — loss', 'SYS_11'), e('A — loss', 'SYS_12'), e('B (two of them) — wrong', 'SYS_21'), e('Contribution — C (no system FC traced to this condition yet)')] };
    const p = { id: 'idp-pg-1', name: 'MF&MS · FC-1 — seeded', mode: 'top-down', treeLevel: 'aircraft', root, linkedFhaId: 1, linkedFhaIds: [1, 2], targetP: 1e-9, review: 'mine', _idpFp: 'a:11.12|b:21|c:', _idpRootFp: JSON.stringify(root, KEYS) };
    root.probability = 3e-9; root.children.forEach((c) => { delete c.lambda; c.probability = 7.5e-10; c.weight = 25; c.allocatedDAL = 'A'; c.isDALCarrier = false; c._dalDerivation = { basis: 'inherit' }; c._externalAllocation = { effective: 1 }; });
    root.children = root.children.map((c) => { const o = {}; Object.keys(c).reverse().forEach((k) => { o[k] = c[k]; }); return o; });   // the shared copy hands fields back in another order
    w.ftaPages.push(p); vm.createContext(w); vm.runInContext(SRC, w); w.IDP = w.module.exports; w.p = p; return w;
}
(async () => {
    console.log('\n[U] what counts as edited');
    { const w = world(), r = w.IDP.run(), p = w.ftaPages[0]; check('U1 a tree the app calculated is still nobody\'s edit: rebuilt, says so once, in the change log', r.regenerated === 1 && r.stale === 0 && p.root.children.length === 3 && !p._idpStale && w.IDP.note(p).kind === 'rebuilt' && w.journal.length === 1, [r, p._idpStale]); }
    const touch = { 'a failure rate': (r) => { r.children[0].lambda = 1e-6; }, 'a prescribed value': (r) => { r.children[1].prescribedRate = true; }, 'its own exposure': (r) => { r.children[0].exposureMode = 'latent'; }, 'an uneven weight': (r) => { r.children[0].weight = 40; }, 'a note': (r) => { r.children[2].notes = 'see the ICD'; },
        'a new name': (r) => { r.children[2].name = 'B, as built'; }, 'an event added': (r) => { r.children.push({ id: 9, type: 'basic', name: 'Mine', probability: 0 }); }, 'an event developed': (r) => { r.children[0].type = 'gate'; r.children[0].gateType = 'AND'; }, 'a pasted event': (r) => { r.children[0]._pasteOrigin = { pageId: 'x' }; }, 'a link to an item': (r) => { r.children[0].realizedByItemId = 'LRU-1'; }, 'a field this file has never heard of': (r) => { r.children[0].somethingNew = 'x'; } };
    const wrong = Object.keys(touch).filter((k) => { const w = world(); touch[k](w.p.root); const b = JSON.stringify(w.p.root), r = w.IDP.run(); return !(r.stale === 1 && r.regenerated === 0 && w.p._idpStale && JSON.stringify(w.p.root) === b); });
    check('U2 ' + Object.keys(touch).length + ' kinds of engineer\'s work each keep the tree as it is, flagged: ' + Object.keys(touch).join(', '), wrong.length === 0, wrong);
    { const w = world(); w.p.root.children[0].exposureMode = 'continuous'; w.p.root.children[0].inputMode = 'lambda'; w.p.root.children[0].inputValue = 0; w.p.root.children[0].mtbf = null; check('U3 a default some build wrote out is not work', w.IDP.run().regenerated === 1); }

    console.log('\n[K] what a rebuild keeps, and what it leaves alone');
    { const w = world(), ids = w.p.root.children.map((c) => c.logicalId), top = w.p.root.id; w.IDP.run(); const p = w.ftaPages[0];
      check('K1 same page, same top gate, the events that stay keep their ids; the page\'s own fields stay', p === w.p && p.root.id === top && p.root.children.map((c) => c.logicalId).join() === [ids[0], ids[2], ids[3]].join() && p.review === 'mine' && p.targetP === 1e-9 && w.internalIdCounter === 1000, [p.root.children.map((c) => c.logicalId), ids, w.internalIdCounter]);
      const r2 = w.IDP.run(); check('K2 the next sweep finds nothing to do', r2.kept === 1 && r2.regenerated === 0 && w.journal.length === 1, r2); }
    { const w = world(); w.p.root.children[0].lambda = 1e-6; for (let i = 0; i < 5; i++) w.IDP.run(); check('K3 looking at a flagged tree uses up no ids (78 a sweep on the live site)', w.internalIdCounter === 1000, w.internalIdCounter); }
    for (const [n, st] of [['baselined', { editable: false, kind: 'baseline', gate: 'PASA' }], ['held by a teammate', { editable: false, kind: 'user' }]]) { const w = world({ slLockState: (s) => s === 'ac' ? st : { editable: true } }), b = JSON.stringify(w.p); w.IDP.run(); check('K4 aircraft area ' + n + ': the tree and its page are not written', JSON.stringify(w.p) === b && !w.journal.length); }
    { const w = world(); w.ftaPages.length = 0; const r = w.IDP.run(), all = []; (function f(n) { all.push(n.id, n.logicalId); n.children.forEach(f); })(w.ftaPages[0].root); check('K5 a new tree gets real ids, each node its own', r.seeded === 1 && all.every((x) => typeof x === 'number') && new Set(all.filter((_, i) => i % 2 === 0)).size === all.length / 2, all); }

    console.log('\n[A] the Aeolus, in the app');
    let pw = null; for (const m of ['playwright', 'playwright-core', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw) console.log('  SKIP  Playwright is not installed here');
    else {
        const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
        const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let b; try { b = p.endsWith('idp_seed_trees.js') ? SRC : fs.readFileSync(path.join(SITE, p)); } catch (_) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
        await new Promise((r) => srv.listen(0, r)); const br = await pw.chromium.launch(), pg = await br.newPage(), tick = (ms) => new Promise((r) => setTimeout(r, ms)); pg.on('dialog', (d) => d.dismiss().catch(() => {}));
        await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await tick(3500); await pg.evaluate(() => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); loadHL1Demo(); }); await tick(14000);
        const a = await pg.evaluate(() => {
            window.SL_IDP_SEED_OFF = true; const KEYS = ['type', 'gateType', 'name', 'children', 'externalSource', 'kind', 'targetId', 'probability', 'lambda']; let n = 0; const out = {};
            ftaPages.filter((p) => /^idp-pg-/.test(p.id) && p.root).forEach((p) => {   // back to one event per traced row, as before v1.7
                const fc = acFhaData.find((x) => x.internalId === p.linkedFhaId), rows = SLFcTrees.groupOf(fc).rows, ids = rows.map((r) => String(r.internalId)), con = {}; rows.forEach((r) => idpContributors(r).forEach((s) => { con[s] = 1; })); const kids = [], fp = [];
                Object.keys(con).sort().forEach((sid) => { const s = systemsData.find((x) => x.id === sid), tr = []; rows.forEach((r) => (s.fha || []).forEach((x) => { if (String(x.acTrace) === String(r.internalId) && tr.indexOf(x) < 0) tr.push(x); })); fp.push(sid + ':' + tr.map((x) => x.internalId).sort().join('.'));
                    if (tr.length) tr.forEach((x) => { const id = internalIdCounter++; kids.push({ id, logicalId: internalIdCounter, displayId: '', name: s.name + ' — ' + x.fcDesc, type: 'basic', probability: 0, lambda: 0, children: [], externalSource: { kind: 'fha', targetId: 'SYS_' + x.internalId }, _idpProvenance: 'seeded' }); }); else { const id = internalIdCounter++; kids.push({ id, logicalId: internalIdCounter, displayId: '', name: 'Contribution — ' + s.name + ' (no system FC traced to this condition yet)', type: 'undeveloped', probability: 0, children: [], _idpProvenance: 'seeded' }); } });
                p.root.children = kids; p.root.probability = 0; p._idpRootFp = JSON.stringify(p.root, KEYS); p._idpFp = fp.join('|'); p.linkedFhaIds = [p.linkedFhaId]; delete p._idpNote; delete p._idpLeftOut; if (kids.length > 0) n++;
            }); SLVerifySync.sweep({ quiet: true, noAsk: true }); bakeAllAllocations(); SLVerifySync.sweep({ quiet: true, noAsk: true });
            const p26 = ftaPages.find((p) => /^idp-pg-/.test(p.id) && /FC-26/.test(p.name)); out.trees = n; out.calculated = p26.root.children.every((c) => c.probability > 0); out.fc26 = p26.root.children.length; out.top = p26.root.logicalId; window.SL_IDP_SEED_OFF = false; SL_IDP.markDirty(); scheduleAutosave(); return out; });
        await tick(26000);
        const b = await pg.evaluate(() => { const T = ftaPages.filter((p) => /^idp-pg-/.test(p.id)), p26 = T.find((p) => /FC-26/.test(p.name)), v = ftaPages.find((p) => p.verifies === p26.id), eps = ftaPages.find((p) => p.id === 'pg-eps-total'), L = (r) => (r.children || []).map((c) => String(c.logicalId)).sort().join(); const J = JSON.stringify(projectConfig.journal || []);
            return { stale: T.filter((p) => p._idpStale).map((p) => p.name), rebuilt: T.filter((p) => p._idpNote).length, fc26: p26.root.children.length, top: p26.root.logicalId, ver: L(v.root) === L(p26.root), eps: eps.targetP, sum: p26.root.children.reduce((s, c) => s + c.probability, 0) / p26.root.probability, dup: ftaPages.filter((p) => p.verifies === p26.id).length, count: internalIdCounter }; });
        check('A1 ' + a.trees + ' trees as an older build left them, calculated: none taken for edited, ' + b.rebuilt + ' rebuilt', a.calculated && b.stale.length === 0 && b.rebuilt >= 10, [a, b]);
        check('A2 FC-26: ' + a.fc26 + ' events to ' + b.fc26 + ', same top gate, its budget shared out in full, the electrical tree at 2.5 x 10^-10', a.fc26 === 8 && b.fc26 === 4 && a.top === b.top && Math.abs(b.sum - 1) < 1e-3 && Math.abs(b.eps / 2.5e-10 - 1) < 0.01, [a, b]);
        check('A3 its verification tree followed: the same events, still one tree', b.ver && b.dup === 1, b);
        await tick(20000); const c = await pg.evaluate(() => { const p = ftaPages.find((x) => /^idp-pg-/.test(x.id)); p.root.children[0].notes = 'an engineer'; p._idpFp = 'older'; SL_IDP.markDirty(); return internalIdCounter; }); await tick(20000); const d = await pg.evaluate(() => [internalIdCounter, ftaPages.filter((x) => x._idpStale).length]);
        check('A4 left alone it is quiet: no ids used in 20 s, nor in 20 s more with a flagged tree', b.count === c && d[0] === c && d[1] === 1, [b.count, c, d]);
        await br.close(); srv.close();
    }
    console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
