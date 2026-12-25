#!/usr/bin/env node
/*
 * Regression, 25 Dec 2026: one event has one allocation, whichever tree is open; and a tree's exposure counts every phase in which its
 * failure condition is at its worst.
 *
 * Waqas: "same event in multiple fault trees must have 1 allocation coming from their most conservative instance, that allocation cannot be
 * re normalized again to exposure time, leverage that to reduce the allocations for its siblings" (confirmed: it relaxes them).
 *
 * THE FAULT. The project round settled the shared budgets, and then opening a tree with a repeated event worked its budgets out again and
 * summed every other tree bottom up over the top of theirs. One event then had two numbers, depending on which tree had been opened last:
 * 12 of the 28 shared events of the Aeolus, 47 of the Petrel's 190. No test opened one tree after another.
 *   [1] every tree of the demos, opened one after another: no shared event with two numbers, no budget moved, no target moved
 *   [2] made-up cases on a real tree: settings of their own, twice in one tree, an exact total over the target, an edit not yet saved
 *   [3] exposure: linked by hand or by the MAC compiler to one row of several; to a milder row on purpose; baselined
 * MUTATION PROOFS: SL_OA_MUTATE=reopen | onetree | stale | noclose | onerow | baseline. Each turns this red.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_OA_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + JSON.stringify(d).slice(0, 600) : '')); } };
const M = { reopen: ['fta_quant_modules.js', "const inRound = !!(_slRoundMemo && _slRoundMemo.ids && _slRoundMemo.ids.has(rootPage.id));", "const inRound = false;"],
    onetree: ['event_reuse.js', "if (arr.length < 2 && !cap) return;", "if ((arr.length < 2 || new Set(arr.map(function (e) { return e.page.id; })).size < 2) && !cap) return;"], stale: ['fta_quant_modules.js', "return dc.gen() + '|' + _slAllocFp() + '|'", "return dc.gen() + '|'"],
    noclose: ['fta_quant_modules.js', "const more = _slCloseCaps(pages, caps);", "const more = false;"], onerow: ['fc_auto_trees.js', "_baselined(page) ? _worstLinked(page) : _worstAll(page)", "_worstLinked(page)"], baseline: ['fc_auto_trees.js', "_baselined(page) ? _worstLinked(page) : _worstAll(page)", "_worstAll(page)"] };
const SRC = {}; if (MUT) { const m = M[MUT]; const s = m && fs.readFileSync(path.join(SITE, m[0]), 'utf8'); if (!m || s.split(m[1]).length !== 2) { console.log('  FAIL  mutation anchor ' + MUT); process.exit(1); } SRC[m[0]] = s.replace(m[1], m[2]); }
let pw = null; for (const m of ['playwright', 'playwright-core', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
if (!pw) { console.log('  SKIP  Playwright is not installed here'); process.exit(0); }
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' }, tick = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let b; try { b = SRC[path.basename(p)] || fs.readFileSync(path.join(SITE, path.normalize(p))); } catch (_) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const br = await pw.chromium.launch();
    const open = async (load) => {
        const pg = await (await br.newContext()).newPage(); pg.on('dialog', (d) => d.dismiss().catch(() => {})); await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await tick(3500); await pg.evaluate((f) => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); window[f](); }, load);
        // settled: the app's own sweeps (trees made, targets handed down, verification trees) have nothing left to do. A big demo takes a while.
        for (let i = 0, n = '', same = 0; i < 40 && same < 3; i++) { await tick(2500); const m = await pg.evaluate(() => { SL_IDP.run(); SLFcTrees.sweep({ quiet: true, noAsk: true }); SLVerifySync.sweep({ quiet: true, noAsk: true }); return ftaPages.map((p) => p.id + ':' + p.targetP).join() + internalIdCounter; }); same = m === n ? same + 1 : 0; n = m; }
        await pg.evaluate(() => {
            window.T = () => ftaPages.filter((p) => p.root && !p.verifies && p.mode !== 'bottom-up'); window.KID = (n) => n.children || n._children || [];
            window.groups = () => { const m = new Map(); T().forEach((p) => (function w(n) { let k = SLFcTrees.keyOf(n); if (!k) { if (n.type === 'gate') { const t = n.transferOutTo || (n.gateType === 'TRANSFER' ? n.linkedPageId : null); if (t) k = 'x:' + t; } else if (!slIsSetEvent(n)) k = 'e:' + (n.logicalId != null ? n.logicalId : n.id); } if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(n); } KID(n).forEach(w); })(p.root)); return m; };
        }); return pg;
    };
    console.log('\n[1] every tree of the demos, opened one after another');
    for (const [name, load] of [['Aeolus', 'loadHL1Demo'], ['Petrel', 'loadPetrelDemo'], ['K350', 'loadSampleProject'], ['Vayu', 'loadVayuDemo']].slice(0, MUT ? 1 : 4)) {
        const pg = await open(load), r = await pg.evaluate(() => {
            calculateAllProbabilities(); _slSharedStrictestRoundIfChanged(); const G = [...groups()], base = new Map(G.map(([k, a]) => [k, a[0].probability])), out = { trees: 0, shared: G.filter((g) => g[1].length > 1).length, two: [], moved: [], targets: [], over: [] };
            T().forEach((p) => { const t = p.targetP; openFTAPageById(p.id); out.trees++; if (t && Math.abs(p.targetP / t - 1) > 1e-6) out.targets.push(p.name);
                for (const [k, a] of G) { const P = a.map((n) => n.probability), hi = Math.max(...P), lo = Math.min(...P); if (hi > lo * 1.0001 && out.two.length < 4) out.two.push([p.name.slice(0, 40), k, lo, hi]); if (Math.abs(lo / base.get(k) - 1) > 1e-6 && out.moved.length < 4) out.moved.push([p.name.slice(0, 40), k, base.get(k), lo]); } });
            _slRootAllocationPages().forEach((p) => { const plan = _allocCcfPlan(p.root), b = SLTopBasis.perFlightBudget(parseFloat(p.targetP), p).pFlight, x = _withAllocCcfView(p.root, () => _slExactTopOrNull(p.root), plan); if (x != null && x > b * 1.0001 && !(p.root._budgetMargin && p.root._budgetMargin.state === 'over-committed')) out.over.push([p.name.slice(0, 40), x / b]); });
            return out; });
        check(name + ': ' + r.trees + ' trees opened, ' + r.shared + ' shared events: none with two numbers, no budget or target moved', !r.two.length && !r.moved.length && !r.targets.length, [r.two, r.moved, r.targets]);
        check(name + ': no tree over its target, its exact total counted', !r.over.length, r.over);
        if (name !== 'Aeolus') { await pg.close(); continue; }

        console.log('\n[2] made-up cases on two trees of the Aeolus');
        const q = await pg.evaluate(() => {
            const free = _slRootAllocationPages().filter((p) => p.treeLevel === 'system' && !/^idp/.test(p.id) && !KID(p.root).some((c) => c.type === 'gate' && (c.transferOutTo || c.gateType === 'TRANSFER'))), A = free[0], B = free[1]; let id = 7e6; const out = {};
            const e = (lid, x) => Object.assign({ id: ++id, logicalId: lid, name: 'event ' + lid, type: 'basic', children: [] }, x || {}), g = (t, k, x) => Object.assign({ id: ++id, name: t, type: 'gate', gateType: t, children: k }, x || {});
            const put = (a, b) => { A.root.gateType = 'OR'; A.root.children = a; B.root.gateType = 'OR'; B.root.children = b; activeFTAPageId = B.id; openFTAPageById(B.id); calculateAllProbabilities(); };   // nothing is saved in between
            const all = (lid) => { const v = []; [A, B].forEach((p) => (function w(n) { if (n.logicalId === lid) v.push(n.probability); KID(n).forEach(w); })(p.root)); return v; }, one = (lid) => { const v = all(lid); return v.length > 1 && v.every((x) => x > 0 && Math.abs(x / v[0] - 1) < 1e-6); };
            const ratio = (p) => computeExactProbability(p.root).prob / SLTopBasis.perFlightBudget(parseFloat(p.targetP), p).pFlight;
            put([e(8001, { exposureMode: 'manual', exposureTime: 0.05 }), e(8002)], [g('AND', [e(8001, { exposureMode: 'manual', exposureTime: 3 }), e(8003)]), e(8004)]); out.time = [one(8001), all(8001), all(8003)];
            const loose = all(8003)[0]; put([e(8001, { exposureMode: 'latent', dormancyInterval: 500 }), e(8002)], [g('AND', [e(8001, { repairModel: 'periodic' }), e(8003)]), e(8004)]); out.mode = [one(8001), all(8001)];
            put([e(8011), e(8012)], [g('AND', [e(8013), e(8003)]), e(8004)]); out.sibling = [loose, all(8003)[0], all(8013)[0]];   // the same gate with nothing shared
            put([e(8021), e(8022)], [g('AND', [e(8023), e(8024)]), g('AND', [e(8023), e(8025), e(8026)])]); out.twice = [one(8023), all(8023), ratio(B)];
            put([e(8031), e(8032)], [g('AND', [g('OR', [e(8033), e(8034)]), g('OR', [e(8033), e(8035)])])]); out.exact = [one(8033), ratio(B), all(8033)[0], all(8034)[0]];
            put([g('AND', [e(8033), e(8036)]), e(8032)], [g('AND', [g('OR', [e(8033), e(8034)]), g('OR', [e(8033), e(8035)])])]); out.both = [one(8033), ratio(A), ratio(B)];
            B.root.children = [e(8041), e(8042), e(8043)]; calculateAllProbabilities(); out.edit = B.root.children.every((c) => c.probability > 0);   // an edit, the budgets asked for before it is saved
            return out; });
        check('an exposure time of its own in each tree: one allocation', q.time[0], q.time); check('different exposure and repair settings: one allocation', q.mode[0], q.mode);
        check('its sibling is relaxed: ' + q.sibling.map((x) => x.toExponential(1)).join(', '), q.sibling[0] > q.sibling[1] * 10, q.sibling);
        check('twice in one tree: one allocation, the tree at or under its target', q.twice[0] && q.twice[2] <= 1 + 1e-6, q.twice);
        check('a repeated event under an AND: the exact total is at the target, not over; what cannot do it alone is relaxed', q.exact[0] && q.exact[1] <= 1 + 1e-6 && q.exact[1] > 0.99 && q.exact[3] > q.exact[2] * 100, q.exact);
        check('and the limit from that tree holds the same event in the other one', q.both[0] && q.both[1] <= 1 + 1e-6 && q.both[2] <= 1 + 1e-6, q.both); check('an edit that is not saved yet is worked out at once', q.edit, q);

        console.log('\n[3] the phases a tree is about');
        const x = await pg.evaluate(() => {
            const T8 = T().filter((p) => (p.linkedFhaIds || []).length === 1 || (!p.linkedFhaIds && p.linkedFhaId)), out = { one: [], note: 0 };
            const row = (id) => acFhaData.find((r) => r.fcId === id), g = SLFcTrees.groupOf(row('FC-08')), w = g.worst, mild = g.rows.find((r) => w.indexOf(r) < 0), ph = (l) => { const s = []; l.forEach((r) => String(r.phases).split(',').forEach((t) => { t = t.trim(); if (t && s.indexOf(t) < 0) s.push(t); })); return s.sort().join(); }, srt = (s) => String(s).split(',').map((t) => t.trim()).sort().join();
            const P = (ids, x) => Object.assign({ id: 'made-by-hand', name: 'By hand', root: { type: 'gate', gateType: 'OR', children: [] }, treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: ids }, x || {});
            out.rows = [g.rows.length, w.length]; out.hand = [srt(slGoverningPhases(P([w[1].internalId]))), ph(w), ph([w[1]])]; out.said = SLFcTrees.exposureNote(P([w[1].internalId])); out.full = SLFcTrees.exposureNote(P(w.map((r) => r.internalId)));
            out.mild = mild ? [srt(slGoverningPhases(P([mild.internalId]))), ph([mild])] : null; const L = window.slLockState; window.slLockState = () => ({ editable: false, kind: 'baseline', gate: 'PASA' }); out.base = [srt(slGoverningPhases(P([w[1].internalId]))), SLFcTrees.exposureNote(P([w[1].internalId]))]; window.slLockState = L;
            // on screen, on a tree of the demo linked to one row of several, and it can be put away
            const real = T().find((p) => p.root && !/^idp/.test(p.id) && SLFcTrees.exposureNote(p)); if (real) { openFTAPageById(real.id); ftaConfig.exposureSource = 'manual'; SL_IDP.afterRender(); out.typed = !document.getElementById('sl-idp-note'); ftaConfig.exposureSource = 'auto'; syncFTAExposureFromFHA(); calculateAllProbabilities(); SL_IDP.afterRender(); const b = document.getElementById('sl-idp-note'); out.bar = b && b.textContent; const btn = b && b.querySelector('button'); if (btn) btn.click(); out.gone = !document.getElementById('sl-idp-note'); out.t = [ftaConfig.exposureTime, getPhaseExposureRatio(slGoverningPhases(real)).exposedHours]; }
            return out; });
        check('linked by hand to one of the ' + x.rows[1] + ' worst rows: every worst phase counts, each once', x.rows[1] > 1 && x.hand[0] === x.hand[1] && x.hand[1] !== x.hand[2], x);
        check('it says so, and a tree linked to all of them has nothing to say', x.said && x.said.kind === 'time' && /came out too low/.test(x.said.text) && /Budgets do not change/.test(x.said.text) && !x.full, x.said);
        check('linked to a milder row on purpose: that row alone', !x.mild || x.mild[0] === x.mild[1], x.mild);
        check('a baselined tree keeps the time it was baselined with, and says what waits', x.base[0] === x.hand[2] && x.base[1] && /baselined/.test(x.base[1].text) && /problem report/.test(x.base[1].text), x.base);
        check('on screen above the tree (not when the time is typed in by hand), and "OK, hide this" puts it away', /at its worst/.test(x.bar || '') && x.gone && x.typed && Math.abs(x.t[0] - x.t[1]) < 1e-9, x); check('no em dash in what the person reads', ![x.said.text, x.base[1].text, x.bar].join().includes('\u2014'));
        await pg.close();
    }
    await br.close(); srv.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
