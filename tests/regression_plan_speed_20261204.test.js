#!/usr/bin/env node
/*
 * Regression (browser): the planning pages are quick. 4 Dec 2026.
 *
 * WAQAS: "switching to the planning pages is very slow"; "even when you answer the questions its very slow";
 * "8 seconds from answering a question to the app responding".
 * Measured on the HL1 demo: about 90% of every plan redraw (the cards, opening a plan, every answer) was the
 * objectives matrix reading where all 28 objectives stand on the evidence, which the plan never shows, and that read
 * asked where each assessment stands six times over.
 *   [P1] plan_autopilot.js 3.3 and objectives_matrix.js 1.5 are pinned
 *   [P2] the plan cards, opening each plan and answering a question never read the objectives' evidence
 *   [P3] the status report still reads it, and shows where each objective stands
 *   [P4] one pass over the objectives asks where each assessment stands once (it asked six times)
 *   [P5] the objective list the plans read has the same ids, areas and wording as the matrix
 *   [P6] answering a question on HL1 redraws in under 0.6 s (it took about 1.1 s on the same machine)
 * MUTATION PROOFS: SL_PSP_MUTATE=states (the plans read the evidence again) must turn P2 red;
 *   =sixfold (the assessment states asked for by every objective again) must turn P4 red.
 * Run: node tests/regression_plan_speed_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_PSP_MUTATE || '';
const mutate = (file, body) => {
    if (MUT === 'states' && file === 'plan_autopilot.js') return body.replace("return root.appAObjectiveList ? root.appAObjectiveList() : root.appAMatrixRows();", "return root.appAMatrixRows();");
    if (MUT === 'sixfold' && file === 'objectives_matrix.js') return body.replace('if (outer) _phSnap = _phases();', 'if (outer) _phSnap = null;');
    return body;
};
const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
check('P1 plan_autopilot.js 3.3 and objectives_matrix.js 1.5 are pinned', HTML.indexOf('plan_autopilot.js?v=3.3"') > 0 && HTML.indexOf('objectives_matrix.js?v=1.5"') > 0);

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const f = MUT === 'states' ? 'plan_autopilot.js' : 'objectives_matrix.js'; const src = fs.readFileSync(path.join(SITE, f), 'utf8'); if (mutate(f, src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && window.SLPlanAuto && window.appAMatrixRows, null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(6000);
        const R = await page.evaluate(async () => {
            const wait = ms => new Promise(f => setTimeout(f, ms));
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            const P = SLPlanAuto, out = {};
            // count the evidence reads (the matrix) and the assessment-state reads (the phases)
            let reads = 0, phaseReads = 0;
            const realRows = window.appAMatrixRows; window.appAMatrixRows = function () { reads++; return realRows.apply(this, arguments); };
            const realPh = window.computePhaseStatus; window.computePhaseStatus = function () { phaseReads++; return realPh.apply(this, arguments); };
            switchTab('plan-auto'); await wait(800);
            out.cards = reads;
            reads = 0; ['sspp', 'hfp', 'ramp'].forEach(k => P.ui.open(k)); out.open = reads;
            P.ui.open('sspp'); await wait(300);
            const q = P.questions('sspp').filter(q => q.type !== 'checks' && q.opts && q.opts.length > 2)[3];
            const val = o => o.v !== undefined ? o.v : o.k;
            P.ui.pick(q.k, val(q.opts[1])); await wait(300);   // warm
            reads = 0; const t0 = performance.now(); P.ui.pick(q.k, val(q.opts[2])); out.pickMs = Math.round(performance.now() - t0); out.pick = reads;
            reads = 0; P.ui.view('status'); await wait(300);
            out.status = reads; out.statusShows = !!document.querySelector('[data-pladoc]') && /Where each objective stands/.test(document.querySelector('[data-pladoc]').textContent);
            P.ui.view('plan');
            phaseReads = 0; const rows = realRows(); out.phaseReads = phaseReads; out.rows = rows.length;
            const list = window.appAObjectiveList ? window.appAObjectiveList() : [];
            out.listSame = list.length === rows.length && list.every((o, i) => o.id === rows[i].id && o.grp === rows[i].grp && o.text === rows[i].text && o.kind === rows[i].kind);
            window.appAMatrixRows = realRows; window.computePhaseStatus = realPh;
            return out;
        });
        check('P2 the plan cards never read the objectives\' evidence', R.cards === 0, R.cards + ' reads');
        check('P2 opening each of the three plans never reads it', R.open === 0, R.open + ' reads');
        check('P2 answering a question never reads it', R.pick === 0, R.pick + ' reads');
        check('P3 the status report still reads it, and shows where each objective stands', R.status >= 1 && R.statusShows, JSON.stringify({ reads: R.status, shows: R.statusShows }));
        check('P4 one pass over the ' + R.rows + ' objectives asks where each assessment stands once', R.phaseReads === 1, R.phaseReads + ' times');
        check('P5 the objective list the plans read matches the matrix (ids, areas, wording)', R.listSame === true);
        check('P6 answering a question on HL1 redraws in under 0.6 s', R.pickMs < 600, R.pickMs + ' ms');
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
