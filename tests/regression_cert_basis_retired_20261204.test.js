#!/usr/bin/env node
/*
 * Regression: the certification basis page is retired into the System Safety Program Plan, and every link from the basis
 * to the analyses still holds. 4 Dec 2026.
 *
 * WAQAS: "I think we can get rid of the cert basis page too and embed that into our planing page"; "make sure we maintain
 * the linkages coz they impact the FHAs, AutoReq and FTA top down allocations".
 *   [B1] no certification basis page and no menu item for it; nothing the person sees still sends them to it
 *   [B2] an old link to it ('defs', the command palette) opens the SSPP with its Certification basis panel open
 *   [B3] the panel shows the basis in force, the classification definitions and the target for each classification
 *   [B4] the DO-178C / DO-254 credit by DAL and the two DAL allocation options are on the DAL credit reference
 *   [L1] a basis applied from the plan (Part 25 to Part 23 level 1, one piston engine) moves, with no page open:
 *        the targets, the FHA's "drives DAL", AutoReq's DAL requirements, the FTA required target and the top-down
 *        allocation readout of the open fault tree, and the budget ledger objectives
 *   [L2] an edit in the custom basis editor (in the panel) moves the FTA required target, the top-down allocation and
 *        AutoReq's DALs the same way, once typing pauses
 *   [L3] a custom basis without Pro is refused, and the basis stays as it was
 *   [L4] a legacy basis shows its warning under the plan's basis questions and in the panel
 * MUTATION PROOFS: SL_CBR_MUTATE=norefresh (the plan's apply no longer refreshes what follows the basis) must turn L1 red;
 *   =nocustom (a custom basis edit no longer refreshes them) must turn L2 red.
 * Run: node tests/regression_cert_basis_retired_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_CBR_MUTATE || '';
const mutate = (file, body) => {
    if (MUT === 'norefresh' && file === 'plan_autopilot.js') return body.replace("safe(function () { if (typeof root.refreshBasisConsumers === 'function') root.refreshBasisConsumers(); }, null);", '');
    if (MUT === 'nocustom' && file === 'support_modules.js') return body.replace("if (typeof refreshBasisConsumers === 'function') refreshBasisConsumers(); }, 350);", "}, 350);");
    return body;
};

// ---- static: B1 ----
const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
const live = HTML.replace(/<!--[\s\S]*?-->/g, '');
check('B1 no certification basis page and no menu item for it', !/id="view-defs"/.test(live) && !/id="tab-defs"/.test(live) && !/id="snav-defs"/.test(live) && !/switchTab\('defs'\)/.test(live));
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.replace(/(^|[^:'"\\])\/\/.*$/, '$1')).join('\n');
const pointing = fs.readdirSync(SITE).filter(f => f.endsWith('.js')).filter(f => /['"`][^'"`\n]*(certification basis page|Certification Basis &amp; AC 1309|Aircraft 1309 \/ DAL)[^'"`\n]*['"`]/i.test(strip(fs.readFileSync(path.join(SITE, f), 'utf8'))));
check('B1 no message, button or prompt still sends anyone to the certification basis page', pointing.length === 0, pointing.join(', '));

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const f = MUT === 'norefresh' ? 'plan_autopilot.js' : 'support_modules.js'; const src = fs.readFileSync(path.join(SITE, f), 'utf8'); if (mutate(f, src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        const errs = []; page.on('pageerror', e => errs.push(String(e && e.message || e)));
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && window.SLPlanAuto && typeof AutoReq !== 'undefined', null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(6000);
        const R = await page.evaluate(async () => {
            const wait = ms => new Promise(f => setTimeout(f, ms)), o = {}, P = SLPlanAuto;
            const shut = () => document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            const shown = id => { const v = document.getElementById(id); return !!v && v.style.display !== 'none'; };
            const txt = id => ((document.getElementById(id) || {}).innerText || '');
            shut();
            // what follows the basis, read the way each consumer reads it
            const dalReqs = () => { const m = AutoReq.generate({ fha: true }, 'ac'); const c = m.isNew.concat(m.isUpdated.map(u => u.next), m.unchanged); return [...new Set(c.filter(r => (r.reqSource || {}).generator === 'fha-dal').map(r => ((r.text || '').match(/DAL ([A-E])/) || [])[1]).filter(Boolean))].sort().join(''); };
            const snap = () => ({ cat: getSafetyTarget('Catastrophic'), targetP: ftaConfig.targetP, req: txt('fta-required-target-detail'), alloc: txt('fta-top-alloc-readout'), dals: dalReqs(), ledger: [...new Set((budgetLedgerRows() || []).filter(r => r.severity === 'Catastrophic').map(r => r.objective))] });
            // B2: an old link
            switchTab('defs'); await wait(1200); shut();
            o.oldLink = shown('view-plan-auto') && P.state.open === 'sspp' && !!(document.querySelector('[data-plapp="basis"]') || {}).open;
            o.panel = txt('pla-basis-host');
            // B4
            switchTab('dal-ref'); await wait(900); shut();
            o.dalRef = txt('dal-ref-host');
            // L1: the basis applied from the plan, with the fault tree open (it is linked to FC-23, top-down)
            switchTab('fta'); await wait(1500); shut();
            o.before = snap();
            switchTab('ac-fha'); await wait(900); o.fhaBefore = (document.getElementById('view-ac-fha').innerText.match(/drives DAL [A-E]/g) || []).join(',');
            switchTab('fta'); await wait(900);
            P.answer('basis.reg', 'Part 23'); P.answer('basis.p23level', '1'); P.answer('basis.p23prop', 'recip-1'); P.answer('basis.p23dal', 'f3061');
            const res = P.apply('sspp'); o.applyErrs = res.errs; await wait(300);
            o.after = snap();   // nothing redrawn by hand: the fault tree page stayed open
            switchTab('ac-fha'); await wait(900); o.fhaAfter = (document.getElementById('view-ac-fha').innerText.match(/drives DAL [A-E]/g) || []).join(',');
            // L4: a legacy Part 27 project (no class) warns under the questions and in the panel
            projectConfig.regulation = 'Part 27'; delete projectConfig.part27Class; P.answer('basis.reg', 'Part 27');
            switchTab('plan-auto'); await wait(300); P.ui.open('sspp'); P.ui.basis(); await wait(500);
            o.warnQ = ((document.querySelector('[data-plabasiswarn]') || {}).innerText || '');
            o.warnPanel = txt('pla-basis-host');
            // L3: Custom without Pro is refused
            const realPro = window.isProLicensed; window.isProLicensed = () => false;
            P.answer('basis.reg', 'Custom'); const r3 = P.apply('sspp'); o.noPro = { reg: projectConfig.regulation, errs: r3.errs };
            // L2: Custom with Pro, edited in the panel
            window.isProLicensed = () => true;
            projectConfig.customCertBasis = { name: 'SC-TEST', probabilities: { Catastrophic: 1e-9, Hazardous: 1e-7, Major: 1e-5, Minor: 1e-3 }, dals: { Catastrophic: 'A', Hazardous: 'B', Major: 'C', Minor: 'D' }, notes: '' };
            P.answer('basis.reg', 'Custom'); P.apply('sspp'); await wait(300);
            switchTab('fta'); await wait(1200); shut();
            o.cBefore = snap();
            switchTab('plan-auto'); await wait(300); P.ui.open('sspp'); P.ui.basis(); await wait(500);
            const ed = document.querySelector('[data-plabasis-custom]');
            o.editor = !!ed;
            if (ed) {
                const rows = [...ed.querySelectorAll('tbody tr')], cat = rows.find(tr => /Catastrophic/.test(tr.innerText));
                const inp = cat.querySelector('input[type="number"]'), sel = cat.querySelector('select');
                inp.value = '1e-8'; inp.dispatchEvent(new Event('input', { bubbles: true }));
                sel.value = 'B'; sel.dispatchEvent(new Event('change', { bubbles: true }));
                o.tableNow = txt('prob-table-container');
            }
            await wait(800);
            o.cAfter = snap();   // the fault tree page is not open now; its target is held in ftaConfig and the panel
            window.isProLicensed = realPro;
            return o;
        });
        check('B2 an old link to the certification basis page opens the SSPP with its Certification basis panel open', R.oldLink === true);
        check('B3 the panel shows the basis in force, the classification definitions and the target for each classification', /Active basis:/.test(R.panel) && /CATASTROPHIC/i.test(R.panel) && /Extremely improbable/i.test(R.panel) && /1e-9 \/fh/.test(R.panel) && /DAL A/.test(R.panel), R.panel.slice(0, 300));
        check('B4 the DO-178C / DO-254 credit by DAL and the two DAL allocation options are on the DAL credit reference', /Certification Credit by DAL/.test(R.dalRef) && /Two DAL allocation options/.test(R.dalRef), R.dalRef.slice(-400));
        const b = R.before, a = R.after;
        check('L1 the basis applied from the plan (Part 25 to Part 23 level 1) changes the targets', R.applyErrs.length === 0 && b.cat.prob === 1e-9 && b.cat.dal === 'A' && a.cat.prob === 1e-6 && a.cat.dal === 'C', JSON.stringify({ errs: R.applyErrs, b: b.cat, a: a.cat }));
        check('L1 the FHA\'s "drives DAL" follows (A before, C after, no A left)', /drives DAL A/.test(R.fhaBefore) && /drives DAL C/.test(R.fhaAfter) && !/drives DAL A/.test(R.fhaAfter), R.fhaBefore.slice(0, 80) + ' | ' + R.fhaAfter.slice(0, 80));
        check('L1 AutoReq\'s DAL requirements follow (A before, no A after)', /A/.test(b.dals) && !/A/.test(a.dals) && /C/.test(a.dals), b.dals + ' -> ' + a.dals);
        check('L1 the open fault tree\'s required target follows, with no page redrawn by hand', b.targetP === 1e-9 && a.targetP === 1e-6 && /1e-9/.test(b.req) && /1e-6/.test(a.req) && /Required DAL C/.test(a.req), JSON.stringify({ b: [b.targetP, b.req], a: [a.targetP, a.req] }));
        check('L1 the top-down allocation readout follows', /1\.00e-9/.test(b.alloc) && /1\.00e-6/.test(a.alloc), b.alloc.slice(0, 160) + ' | ' + a.alloc.slice(0, 160));
        check('L1 the budget ledger objectives follow', b.ledger.join() === '1e-9' && a.ledger.join() === '0.000001', b.ledger + ' -> ' + a.ledger);
        check('L4 a legacy basis warns under the plan\'s basis questions and in the panel', /Part 27 needs a class/.test(R.warnQ) && /Part 27 needs a class/.test(R.warnPanel), R.warnQ.slice(0, 120));
        check('L3 a custom basis without Pro is refused and the basis stays as it was', R.noPro.reg === 'Part 27' && R.noPro.errs.some(e => /Pro feature/.test(e)), JSON.stringify(R.noPro));
        const cb = R.cBefore, ca = R.cAfter;
        check('L2 the custom basis editor is in the panel, and its table follows an edit at once', R.editor && /1e-8/.test(R.tableNow) && /DAL B/.test(R.tableNow), R.tableNow);
        check('L2 a custom basis edit moves the target, the FTA required target and AutoReq\'s DALs', cb.cat.prob === 1e-9 && ca.cat.prob === 1e-8 && ca.cat.dal === 'B' && cb.targetP === 1e-9 && ca.targetP === 1e-8 && /A/.test(cb.dals) && !/A/.test(ca.dals) && /B/.test(ca.dals), JSON.stringify({ b: [cb.cat, cb.targetP, cb.dals], a: [ca.cat, ca.targetP, ca.dals] }));
        check('L2 the top-down allocation follows a custom basis edit too', /1\.00e-9/.test(cb.alloc) && /1\.00e-8/.test(ca.alloc), cb.alloc.slice(0, 120) + ' | ' + ca.alloc.slice(0, 120));
        check('no script errors on the way', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
