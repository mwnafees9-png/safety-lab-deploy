#!/usr/bin/env node
/*
 * Regression: PASA and PSSA trees are top-down only (17 Dec 2026).
 *
 * Waqas, on the Petrel FC-01 tree showing 5.7E-8 per flight hour against its 1E-9 target: "why is the top level target here
 * not 1 e-9 on a top down tree?"; "it should be doing 1 type in the PASA and PSSA top down only and bottom up only in the SSA
 * and ASA"; "shouldn't it be 1.5 E-09 unless its inheriting their allocations from a more conservative tree"; "there should
 * be no spare in allocations"; "the budgets come from the fault trees period".
 *
 * What was wrong, and what this suite holds:
 *   [T] a transfer in a top-down tree stops at the budget the tree handed it. The pass that works out each gate's value
 *       walked into the linked tree and added up that tree's numbers (a bottom-up sum inside a top-down tree)
 *   [S] a node shared by several trees holds the strictest of its shares, worked out until it settles. One pass read the
 *       instances before the holds above them had moved, so the emergency bus of the Petrel was held at 1E-6 under an OR
 *       whose whole budget was 2.5E-9; and a number from a looser tree is never a hold
 *   [C] a branch whose inputs are all held is held at what they can take, so its siblings get the rest (no spare left on
 *       the table); and a number typed in the CoFFE holds nothing (the CoFFE takes no budgets any more)
 *   [A] in the real app, on the Petrel and Aeolus demos: FC-01 of each closes exactly on its target; no gate of any
 *       top-down tree shows more than its budget; every shared node holds one number in every tree; no hold is looser than
 *       the share its tree would give it
 *
 *   [R] 19 Dec 2026: the round SETTLES. It repeated a fixed twelve times and kept the last pass, and on the Petrel the shared
 *       numbers were still swinging (the strictest tree for a node swapped back and forth). Each tree is now asked what it
 *       would give a shared node with that node's group let go (the whole tree allocated again, not a split worked out at
 *       the node's gate), a group that overshoots is held halfway, and the round stops only when nothing moves by more than
 *       one part in ten million. It runs only when something it reads has changed.
 *
 * Mutations (SL_TD_MUTATE): walk (the transfer walk put back), oneround (the round stopped after one pass), selfread (a
 * tree's free answer read from the held number), nocap (no branch capacity), nodamp (no halving on an overshoot).
 * Each must turn this suite red.
 * Run: node tests/regression_topdown_one_type_20261217.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? ' : ' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900) : '')); } };
const SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_TD_MUTATE || '';
const S = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const finish = () => { console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  [mutation: ' + MUT + ']' : '')); process.exit(fail ? 1 : 0); };
function mutate(file, body) {
    if (!MUT) return body;
    const rep = (a, b) => { if (body.indexOf(a) < 0) throw new Error('mutation site missing: ' + a.slice(0, 80)); body = body.split(a).join(b); };
    if (MUT === 'walk' && file === 'helpers_modules.js') rep("        if (node.gateType === 'TRANSFER' || node.transferOutTo) {\n            return node.probability || 0;\n        }",
        "        if (node.gateType === 'TRANSFER' || node.transferOutTo) {\n            const lk = ftaPages.find(p => p.id === (node.transferOutTo || node.linkedPageId));\n            if (lk && lk.root) { const p = walk(lk.root, visited); node.probability = p; return p; }\n            return 0;\n        }");
    if (MUT === 'oneround' && file === 'fta_quant_modules.js') rep('const TOL = 1e-7, GUARD = 80;', 'const TOL = 1e-7, GUARD = 1;');
    if (MUT === 'selfread' && file === 'fta_quant_modules.js') rep("if (typeof n._slTreeFree !== 'number' || !isFinite(n._slTreeFree)) return n.probability;", 'return n.probability;');
    if (MUT === 'nodamp' && file === 'event_reuse.js') rep('if (d !== 0 && pd !== 0 && d !== pd) rate = Math.sqrt(f.last * best.rate);', '');
    if (MUT === 'nocap' && file === 'fta_quant_modules.js') { rep('if (natB !== null && capB < natB * 0.9999) return', 'if (false) return'); rep("ls.push(_slBranchCapacity(c, 0));", "ls.push(1);"); }
    return body;
}

// ---- static: what the source says --------------------------------------------------------------------------------------
console.log('\n[T][S][C] the source');
const M = f => mutate(f, S(f));
const H = M('helpers_modules.js'), Q = M('fta_quant_modules.js'), E = M('event_reuse.js'), C = M('apx_coffe.js'), IDX = S('index.html');
const rec = H.slice(H.indexOf('function _recomputeEffectiveWithExternalCaps'), H.indexOf('function _recomputeEffectiveWithExternalCaps') + 3000);
check('[T] the value pass stops at a transfer: it never reads the linked tree', /if \(node\.gateType === 'TRANSFER' \|\| node\.transferOutTo\) \{\s*return node\.probability \|\| 0;\s*\}/.test(rec) && !/walk\(linked\.root/.test(rec));
check('[R] the strictest round repeats until the numbers settle (one part in ten million), with a guard that reports, not passes', /const TOL = 1e-7, GUARD = 80;/.test(Q) && /if \(res\.settled\) break;/.test(Q) && /window\._slStrictestUnsettled = /.test(Q));
check('[R] a tree is asked what it would give a shared node with that node\'s group let go, the whole tree allocated again', /function _slAllocateTrees\(/.test(Q) && /window\._slSuspendLid = lid/.test(Q) && /window\._slSuspendLid != null && m\.lid === window\._slSuspendLid/.test(E) && /n\._slTreeFree/.test(Q));
check('[R] a group that overshoots is held halfway; one still closing in takes the whole step', /if \(d !== 0 && pd !== 0 && d !== pd\) rate = Math\.sqrt\(f\.last \* best\.rate\);/.test(E));
check('[R] a recalculation runs the round only when something it reads has changed', /function _slSharedStrictestRoundIfChanged\(/.test(Q) && /try \{ _slSharedStrictestRoundIfChanged\(\); \} catch/.test(Q));
check('[S] a node held earlier in the round stays held, naming its source tree', /function slSharedStrictestPass\(prevHeld, opts\)/.test(E) && /slSharedStrictestPass\(held, /.test(Q));
check('[C] a branch whose inputs are all held is held at what they can take', /function _slBranchCapacity\(/.test(Q) && /capB < natB \* 0\.9999/.test(Q));
check('[C] a number typed in the CoFFE holds nothing', /function slApxCap\(node\) \{ return null; \}/.test(Q));
check('[C] the CoFFE has four screens and no budget or independence input', /steps: \['Failure condition', 'Name what can happen', 'Answer the quick questions', 'Check and send'\]/.test(C) && !/function setBudget\(|function setIndep\(|function stepFeeds\(|data-apx-xc="bud\|/.test(C));
check('pins: fta_quant_modules 66.42, helpers_modules 3.84, event_reuse 1.7, apx_coffe 2.1', ['fta_quant_modules.js?v=66.42"', 'helpers_modules.js?v=3.84"', 'event_reuse.js?v=1.7"', 'apx_coffe.js?v=2.1"'].every(x => IDX.indexOf(x) > 0));
check('no em dash in this suite', fs.readFileSync(__filename, 'utf8').indexOf('\u2014') < 0);

// ---- in the real app ---------------------------------------------------------------------------------------------------
(async function main() {
    console.log('\n[A] in the real app');
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser check did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } if (/\.js$/.test(f)) b = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        for (const [demo, loader, fc01] of [['petrel', 'loadPetrelDemo', 'pg-ac-fc01'], ['hl1', 'loadHL1Demo', 'fc-auto-ac-FC-01']]) {
            const page = await browser.newPage({ viewport: { width: 1500, height: 950 } }), errs = [];
            page.on('dialog', d => d.dismiss().catch(() => {})); page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
            await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html?demo=' + demo);
            await page.waitForFunction(l => typeof window[l] === 'function' && typeof switchTab === 'function', loader, { timeout: 90000 });
            await page.evaluate(async l => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await window[l](); }, loader);
            await page.waitForTimeout(20000);
            const r = await page.evaluate(fc01 => {
                const o = { over: [], unclosed: [], roots: 0, top: null, shared: { groups: 0, split: [], loose: [] }, walk: null, fixed: null };
                const roots = _slRootAllocationPages().filter(p => (p.mode || 'top-down') !== 'bottom-up');
                // FC-01: its top closes on its target
                const p1 = ftaPages.find(p => p.id === fc01);
                activeFTAPageId = p1.id; syncFtaConfigFromActivePage(); refreshFTARequiredTarget(); calculateAllProbabilities();
                const t1 = _computeTopAllocatorContext().topProbAtExposure;
                o.top = { p: p1.root.probability, t: t1, mode: ftaConfig.mode, perFH: SLTopBasis.meets ? (SLTopBasis.meets(p1.root.probability, parseFloat(p1.targetP), p1) || {}).rate : null, targetFH: parseFloat(p1.targetP),
                    kids: (p1.root.children || []).map(c => ({ p: c.probability, held: !!(c._sharedStrictest && !c._sharedStrictest.own), from: c._sharedStrictest && c._sharedStrictest.fromPageName, free: c._slFreeShare })) };
                // every root page: no gate shows more than its budget
                roots.forEach(pg => {
                    activeFTAPageId = pg.id; syncFtaConfigFromActivePage(); refreshFTARequiredTarget(); if (ftaConfig.mode !== 'top-down') return; calculateAllProbabilities(); o.roots++;
                    const seen = new Set();
                    (function w(n, own) {
                        if (!n || seen.has(n)) return; seen.add(n);
                        if (n._budgetMismatch && n._budgetMismatch.ratio > 1.0001 && o.over.length < 10) o.over.push(pg.name + ' / ' + n.name + ' x' + n._budgetMismatch.ratio.toPrecision(4));
                        // a gate the tool rebalanced closes on its budget, unless a free input is already at 1 (it cannot take more)
                        if (own && n._budgetMargin && n._budgetMargin.state === 'rebalanced' && n._budgetMismatch && n._budgetMismatch.ratio < 0.999 && !(n.children || []).some(c => c.probability >= 0.999999) && o.unclosed.length < 10) o.unclosed.push(pg.name + ' / ' + n.name + ' x' + n._budgetMismatch.ratio.toPrecision(4));
                        const to = n.transferOutTo || (n.gateType === 'TRANSFER' ? n.linkedPageId : null);
                        if (to) { const lp = ftaPages.find(x => String(x.id) === String(to)); if (lp && lp.root) w(lp.root, false); }
                        (n.children || n._children || []).forEach(c => w(c, own));
                    })(pg.root, true);
                });
                // a transfer stops at its budget: change the linked tree's numbers and the stub does not move
                activeFTAPageId = p1.id; syncFtaConfigFromActivePage(); refreshFTARequiredTarget(); calculateAllProbabilities();
                let tp = p1, stub = (p1.root.children || []).find(c => c.gateType === 'TRANSFER' || c.transferOutTo);
                if (!stub) roots.some(pg => { const st = (function f(n) { if (!n) return null; if (n.gateType === 'TRANSFER' || n.transferOutTo) return n; for (const c of (n.children || [])) { const x = f(c); if (x) return x; } return null; })(pg.root); if (st) { tp = pg; stub = st; return true; } return false; });
                if (tp !== p1) { activeFTAPageId = tp.id; syncFtaConfigFromActivePage(); refreshFTARequiredTarget(); calculateAllProbabilities(); }
                if (stub) { const lp = ftaPages.find(x => String(x.id) === String(stub.transferOutTo || stub.linkedPageId)), leaves = []; (function w(n) { if (!n) return; if (n.type !== 'gate') leaves.push(n); (n.children || []).forEach(w); })(lp && lp.root);
                    const before = stub.probability, keep = leaves.map(l => l.probability); leaves.forEach(l => { l.probability = 0.5; });
                    _recomputeEffectiveWithExternalCaps(tp.root); o.walk = { before, after: stub.probability }; leaves.forEach((l, i) => { l.probability = keep[i]; }); }
                // after one project-wide round: every shared node one number, no hold looser than its share, and settled
                const _t0 = performance.now(); const rr = _slSharedStrictestRound(); o.round = { ms: Math.round(performance.now() - _t0), settled: rr && rr.settled, passes: rr && rr.passes, flag: window._slStrictestUnsettled };
                const holds = () => { const m = new Map(); ftaPages.forEach(pg => { if (!pg.root) return; (function w(n) { if (!n) return; if (n._sharedStrictest) m.set(n, n._sharedStrictest.rate); (n.children || n._children || []).forEach(w); })(pg.root); }); return m; };
                const h1 = holds(); _slSharedStrictestRound(); const h2 = holds(); let worst = 0; h1.forEach((v, n) => { const w = h2.get(n); if (w != null) worst = Math.max(worst, Math.abs(Math.log(w / v))); }); o.round.again = worst;
                // a recalculation with nothing changed keeps the holds: the round does not run again
                activeFTAPageId = p1.id; syncFtaConfigFromActivePage(); refreshFTARequiredTarget(); calculateAllProbabilities();
                const _t1 = performance.now(); calculateAllProbabilities(); calculateAllProbabilities(); o.round.cachedMs = Math.round((performance.now() - _t1) / 2);
                const held = new Set(); ftaPages.forEach(pg => { if (!pg.root) return; (function w(n) { if (!n) return; if (n._sharedStrictest && !n._sharedStrictest.own) held.add(n); (n.children || n._children || []).forEach(w); })(pg.root); });
                const sig = () => { const m = []; ftaPages.forEach(pg => { if (!pg.root) return; (function w(n) { if (!n) return; if (n._sharedStrictest) m.push(n.id + ':' + Number(n._sharedStrictest.rate).toPrecision(5)); (n.children || n._children || []).forEach(w); })(pg.root); }); return m.sort().join('|'); };
                const s0 = sig(); slClearSharedStrictest(); slSharedStrictestPass(held); o.fixed = s0 === sig();
                const byLid = new Map();
                ftaPages.forEach(pg => { if (!pg.root || pg.verifies) return; (function w(n, par) { if (!n) return; if (n._sharedStrictest) { const k = (window.SLFcTrees && SLFcTrees.keyOf && SLFcTrees.keyOf(n)) || (n.type === 'gate' ? 'x:' + (n.transferOutTo || n.linkedPageId) : 'l:' + n.logicalId); if (!byLid.has(k)) byLid.set(k, []); byLid.get(k).push({ n, pg, par }); } (n.children || n._children || []).forEach(c => w(c, n)); })(pg.root, null); });
                byLid.forEach((arr, k) => {
                    if (new Set(arr.map(e => e.pg.id)).size < 2) return; o.shared.groups++;
                    const rates = arr.map(e => e.n._sharedStrictest.rate), lo = Math.min.apply(null, rates), hi = Math.max.apply(null, rates);
                    if (hi > lo * 1.000001 && o.shared.split.length < 5) o.shared.split.push(k);
                    arr.forEach(e => { const m = e.n._sharedStrictest; if (!m.own && m.prob > m.naturalProb * 1.0001 && o.shared.loose.length < 5) o.shared.loose.push(k + ' in ' + e.pg.name); });
                });
                return o;
            }, fc01);
            const close = (a, b) => Math.abs(a - b) / b < 1e-6;
            // FC-01 closes on its target, unless every input is held to a stricter tree's number (Waqas: "unless its inheriting
            // their allocations from a more conservative tree"); then the top is exactly what those inputs add up to
            const heldAll = r.top.kids.length > 0 && r.top.kids.every(k => k.held);
            const sumKids = 1 - r.top.kids.reduce((a, k) => a * (1 - k.p), 1);
            check('[A] ' + demo + ': FC-01 is top-down and its top closes on its target over the flight (' + (r.top.t || 0).toExponential(3) + '), or every input is held by a stricter tree and the top is what they add up to', r.top.mode === 'top-down' && (close(r.top.p, r.top.t) || (heldAll && r.top.p < r.top.t && close(r.top.p, sumKids))), r.top);
            check('[A] ' + demo + ': ...and per flight hour it is never over the objective (' + r.top.targetFH.toExponential(1) + ')', r.top.perFH != null && r.top.perFH <= r.top.targetFH * (1 + 1e-6), r.top);
            if (demo === 'hl1') check('[A] hl1: FC-01 closes exactly on 1.0E-9 per flight hour', close(r.top.perFH, r.top.targetFH), r.top);
            check('[A] ' + demo + ': no gate of any of the ' + r.roots + ' top-down trees shows more than its budget', r.roots > 100 && r.over.length === 0, r.over);
            check('[A] ' + demo + ': a gate the tool rebalanced closes on its budget (a branch whose inputs are all held is held, so its free siblings take the rest)', r.unclosed.length === 0, r.unclosed);
            check('[A] ' + demo + ': a transfer stops at its budget: changing the linked tree\'s numbers does not move it', r.walk && r.walk.after === r.walk.before, r.walk);
            check('[A] ' + demo + ': the strictest holds are settled: one more pass moves none of them', r.fixed === true, r.fixed);
            check('[R] ' + demo + ': the round reports settled, inside its guard (' + (r.round && r.round.passes) + ' passes, ' + (r.round && r.round.ms) + ' ms)', r.round && r.round.settled === true && r.round.flag === false && r.round.passes < 80, r.round);
            check('[R] ' + demo + ': running the whole round again moves no shared number by more than one part in a million', r.round && r.round.again < 1e-6, r.round);
            check('[R] ' + demo + ': a recalculation with nothing changed does not run the round again (' + (r.round && r.round.cachedMs) + ' ms against ' + (r.round && r.round.ms) + ' ms)', r.round && r.round.cachedMs < Math.max(40, r.round.ms / 3), r.round);
            check('[A] ' + demo + ': every node shared by several trees holds one number in all of them (' + r.shared.groups + ' groups)', r.shared.groups > 0 && r.shared.split.length === 0, r.shared.split);
            check('[A] ' + demo + ': no hold is looser than the share its own tree would give it', r.shared.loose.length === 0, r.shared.loose);
            check('[A] ' + demo + ': no page error', errs.length === 0, errs.slice(0, 3).join(' | '));
            await page.close();
        }
    } catch (e) { check('[A] the browser check ran', false, String(e && e.stack || e).slice(0, 400)); }
    finally { await browser.close(); srv.close(); }
    finish();
})();
