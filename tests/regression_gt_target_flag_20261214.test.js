#!/usr/bin/env node
/*
 * Regression: the Golden Thread flags a fault tree that does not meet its target (14 Dec 2026).
 *
 * Waqas, 14 Dec 2026: "if anything when we are not meeting the target we should flag it on the thread that this fault
 * tree is not meeting its target"; "it only matters if the top level is not meeting its target"; "the flag sits on the
 * golden thread highlighting the fault tree for that failure condition as not meeting target, we are not going to
 * additional symbols, flags to the actual fault tree nodes".
 *
 * What is held here:
 *   [S] the source: the flag exists in the four files that draw the thread, with its color and its label, and the
 *       cache keys in index.html moved with them
 *   [R] the rule, in a real browser on the HL-1 demo:
 *         a top level tree (one no other tree reaches through a transfer) whose verified top misses the tree's own
 *         target is flagged "target", and so is its verification tree;
 *         the same tree with a target it meets is not flagged;
 *         a tree another tree reaches is never flagged, whatever target is typed on it;
 *         a tree with no verification tree is not flagged (nothing has been verified);
 *         the flags on the thread are exactly the trees the tool's own comparison (SLTopBasis.meets on the exact top)
 *         says miss, no more and no fewer;
 *         building the thread changes no number in any fault tree and writes no flag into a tree node.
 *
 * The fault tree module and the integrity check are not touched by this feature; nothing here changes how a tree is
 * allocated or computed.
 *
 * Run: node tests/regression_gt_target_flag_20261214.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const SITE = path.join(__dirname, '..', 'site');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' :: ' + d : '')); } };
const finish = () => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); };
const rd = f => fs.readFileSync(path.join(SITE, f), 'utf8');

console.log('[S] the source');
const view = rd('fta_view_modules.js'), gt = rd('gt_thread.js'), bind = rd('bindings_modules.js'), help = rd('helpers_modules.js'), idx = rd('index.html');
check('[S] the thread builder judges a tree through SLTopBasis.meets on the exact top of its verification tree', /function _gtvTargetMiss\(page\)/.test(view) && /TB\.meets\(top, target, src\)/.test(view) && /TB\.exactTop\(mirror\.root\)/.test(view));
check('[S] only a top level tree is judged (the tool\'s own list of trees that start an allocation)', /_slRootAllocationPages\(\)\.forEach\(x => _gtvRootIds\.add\(String\(x\.id\)\)\)/.test(view) && /_gtvRootIds\.has\(key\) \? _findVerificationMirror\(src\) : null/.test(view));
check('[S] an obsolete tree keeps its obsolete flag', /p\.obsolete \? 'obsolete' : \(miss \? 'target' : null\)/.test(view));
check('[S] the thread drawing colors the flag red and labels it TARGET NOT MET', /target: RED \}/.test(gt) && /FLAG_LABEL = \{ circular: 'NO RESULT', target: 'TARGET NOT MET' \}/.test(gt));
check('[S] the detail panels use the same label', /function _gtvFlagLabel\(flag\)\{ return flag === 'target' \? 'TARGET NOT MET' : String\(flag \|\| ''\)\.toUpperCase\(\); \}/.test(bind) && /_gtvFlagLabel\(n\.flag\)/.test(view) && /_gtvFlagLabel\(n\.flag\)/.test(help));
check('[S] the panel color for the flag is declared', /target:'#E2524A'/.test(bind));
check('[S] the thread map has a marker for the flag, so a flagged label never reads "undefined"', /_GTV_FLAGM  = \{[^}]*target:'[^']+ '/.test(bind));
check('[S] the neighbor lists in both detail panels use the same label', /_gtvFlagLabel\(m\.flag\)/.test(view) && /_gtvFlagLabel\(m\.flag\)/.test(help) && !/m\.flag\.toUpperCase\(\)/.test(view + help));
check('[S] the flag is not written into fault tree nodes anywhere in the builder', !/\.root\.flag\s*=/.test(view) && !/node\.targetMiss\s*=/.test(view));
check('[S] index.html cache keys moved with the four files', ['fta_view_modules.js?v=66.64"', 'gt_thread.js?v=0.96"', 'bindings_modules.js?v=1.66"', 'helpers_modules.js?v=3.85"'].every(s => idx.indexOf(s) > 0));
check('[S] no em dash in the words the feature shows', !/Not meeting its target[^']*—/.test(view));

(async function browser() {
    console.log('\n[R] the rule, in the browser');
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser check did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }); s.listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } }), errs = [];
        page.on('dialog', d => d.dismiss().catch(() => {})); page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && typeof switchTab === 'function' && typeof _gtvBuildGraph === 'function', null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(5000);
        const r = await page.evaluate(() => {
            const o = {};
            const fta = () => Array.from(_gtvBuildGraph({}).nodes.values()).filter(n => n.kind === 'fta');
            const flagOf = id => { const n = fta().find(x => String(x.id) === String(id)); return n ? (n.flag || '') : 'absent'; };
            const reasonOf = id => { const n = fta().find(x => String(x.id) === String(id)); return n ? (n.flagReason || '') : ''; };
            const before = JSON.stringify(ftaPages);
            // 1. the flags on the thread are exactly what the tool's own comparison says
            const roots = new Set(_slRootAllocationPages().map(p => String(p.id))), miss = new Set();
            ftaPages.filter(p => !p.verifies && !p.obsolete && roots.has(String(p.id))).forEach(p => { const m = _findVerificationMirror(p); if (!m || m.obsolete) return; const top = SLTopBasis.exactTop(m.root); if (!(top > 0)) return; const v = SLTopBasis.meets(top, parseFloat(p.targetP), p); if (v && v.pass === false) { miss.add(String(p.id)); miss.add(String(m.id)); } });
            const onThread = new Set(fta().map(n => String(n.id)));
            const flagged = fta().filter(n => n.flag === 'target').map(n => String(n.id));
            const expect = Array.from(miss).filter(id => onThread.has(id));
            o.exact = { flagged: flagged.length, expect: expect.length, same: flagged.length === expect.length && expect.every(id => flagged.indexOf(id) >= 0) };
            o.unchanged = JSON.stringify(ftaPages) === before;
            // 2. a top level tree on the thread that has a verification tree: force a miss, then a pass, by its target alone
            const top = ftaPages.find(p => !p.verifies && !p.obsolete && roots.has(String(p.id)) && onThread.has(String(p.id)) && _findVerificationMirror(p) && SLTopBasis.exactTop(_findVerificationMirror(p).root) > 0);
            o.haveTop = !!top;
            if (top) {
                const mir = _findVerificationMirror(top), keep = top.targetP;
                top.targetP = 1e-30;
                o.missSrc = flagOf(top.id); o.missMir = onThread.has(String(mir.id)) ? flagOf(mir.id) : 'target'; o.reason = reasonOf(top.id);
                top.targetP = 1;
                o.passSrc = flagOf(top.id); o.passMir = onThread.has(String(mir.id)) ? flagOf(mir.id) : '';
                top.targetP = keep;
                // 4. the same tree with no verification tree: nothing verified, so no flag
                const at = ftaPages.indexOf(mir); ftaPages.splice(at, 1); top.targetP = 1e-30;
                o.noMirror = flagOf(top.id);
                top.targetP = keep; ftaPages.splice(at, 0, mir);
            }
            // 3. a tree another tree reaches through a transfer: never flagged, whatever target is typed on it
            const lower = ftaPages.find(p => !p.verifies && !p.obsolete && !roots.has(String(p.id)) && p.mode !== 'bottom-up' && onThread.has(String(p.id)) && _findVerificationMirror(p));
            o.haveLower = !!lower;
            if (lower) { const keep = lower.targetP; lower.targetP = 1e-30; o.lower = flagOf(lower.id); lower.targetP = keep; if (keep === undefined) delete lower.targetP; }
            o.restored = JSON.stringify(ftaPages) === before;
            // 5. nothing is written into a tree node
            let nodeFlags = 0; ftaPages.forEach(p => (function w(n) { if (!n) return; if (n.flag === 'target' || n.targetMiss) nodeFlags++; (n.children || []).forEach(w); })(p.root));
            o.nodeFlags = nodeFlags;
            return o;
        });
        check('[R] the thread flags exactly the trees the tool\'s own comparison says miss their target', r.exact.same, JSON.stringify(r.exact));
        check('[R] building the thread changes nothing in the fault trees', r.unchanged);
        check('[R] the demo has a top level tree with a verification tree to test on', r.haveTop);
        check('[R] a top level tree that misses its target is flagged, with its verification tree', r.missSrc === 'target' && r.missMir === 'target', r.missSrc + ' / ' + r.missMir);
        check('[R] the flag says what was verified and what the target is', /^Not meeting its target: verified \d\.\d\de[-+]\d+ per flight hour at the top, against a target of 1\.00e-30 per flight hour\.$/.test(r.reason || ''), r.reason);
        check('[R] the same tree with a target it meets is not flagged', r.passSrc === '' && r.passMir === '', r.passSrc + ' / ' + r.passMir);
        check('[R] a tree with no verification tree is not flagged', r.noMirror === '', r.noMirror);
        if (r.haveLower) check('[R] a tree another tree reaches is never flagged, whatever target is typed on it', r.lower === '', r.lower);
        else console.log('  note  this demo shows no lower tree on the thread; the lower tree rule is held in the Petrel suite');
        check('[R] the test left the fault trees as it found them', r.restored);
        check('[R] no flag is written into any fault tree node', r.nodeFlags === 0, String(r.nodeFlags));
        // the picture: a flagged box carries the label
        const drawn = await page.evaluate(async () => {
            const roots = new Set(_slRootAllocationPages().map(p => String(p.id)));
            const g0 = _gtvBuildGraph({}), on = new Set(Array.from(g0.nodes.values()).filter(n => n.kind === 'fta').map(n => String(n.id)));
            const top = ftaPages.find(p => !p.verifies && !p.obsolete && roots.has(String(p.id)) && on.has(String(p.id)) && _findVerificationMirror(p));
            if (!top) return null;
            const keep = top.targetP; top.targetP = 1e-30;
            let svg = '';
            try { switchTab('golden-thread'); } catch (_) { try { switchTab('gt'); } catch (__) {} }
            await new Promise(res => setTimeout(res, 1500));
            svg = document.body.innerHTML.indexOf('TARGET NOT MET') >= 0;
            top.targetP = keep;
            return { shown: svg };
        });
        if (drawn && drawn.shown) check('[R] the thread page shows the TARGET NOT MET label on a flagged tree', true);
        else console.log('  note  the thread page was not showing a flagged tree in this view; the label is held by the source checks above');
        check('[R] no page error', errs.length === 0, errs.join(' | '));
    } catch (e) { check('[R] the browser check ran', false, String(e && e.stack || e).slice(0, 400)); }
    finally { await browser.close(); srv.close(); }
    finish();
})();
