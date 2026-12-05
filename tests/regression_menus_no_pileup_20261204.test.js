#!/usr/bin/env node
/*
 * Regression (browser): the drop-down menus made from rows of buttons do not pile up. 4 Dec 2026.
 *
 * WAQAS (screenshot of the Fault Tree Analysis page with a dozen "Fault trees" and "MF&MS" drop-downs stacked down it):
 * "why are there so many of these dropdowns". The bar above the fault trees (Fault trees, MAC Autopilot, MF&MS, Cascading
 * effects, Shared resources) is drawn again on every visit and fold.js turns it into a drop-down. The drop-down sits
 * beside the row, so when the page threw the row away the old drop-down stayed: one more per visit.
 *   [N1] fold.js 1.1 is pinned
 *   [N2] after going between Fault trees and MF&MS five times, each page has exactly one drop-down for that bar
 *   [N3] every drop-down on the page sits beside the row it was made from (none left over from a row that is gone)
 *   [N4] the drop-down still works: picking MF&MS in it opens the MF&MS page
 * MUTATION PROOF: SL_MNP_MUTATE=keep (a row thrown away leaves its drop-down behind, as before) must turn N2 and N3 red.
 * Run: node tests/regression_menus_no_pileup_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_MNP_MUTATE || '';
const mutate = (file, body) => (MUT === 'keep' && file === 'fold.js') ? body.replace('Array.prototype.forEach.call(m.removedNodes, _drop);', '') : body;
const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
check('N1 fold.js 1.1 is pinned', HTML.indexOf('fold.js?v=1.1"') > 0);

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const src = fs.readFileSync(path.join(SITE, 'fold.js'), 'utf8'); if (mutate('fold.js', src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && window.SLMenus && window.SLPasaAuto, null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(6000);
        const R = await page.evaluate(async () => {
            const wait = ms => new Promise(f => setTimeout(f, ms)), o = {};
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            const besideMenus = v => [...document.querySelectorAll('#view-' + v + ' .sl-pm')].filter(b => /MAC Autopilot/.test(b.innerText) && /Shared resources/.test(b.innerText)).length;
            const orphans = () => [...document.querySelectorAll('.sl-pm')].filter(b => { const r = b.previousElementSibling; return !r || !r.classList.contains('sl-pm-src') || r.__slPm !== b; }).length;
            o.seen = [];
            for (let k = 0; k < 5; k++) { switchTab('fta'); await wait(600); o.seen.push('fta:' + besideMenus('fta')); switchTab('mfms'); await wait(600); o.seen.push('mfms:' + besideMenus('mfms')); }
            o.mfms = besideMenus('mfms'); switchTab('fta'); await wait(600); o.fta = besideMenus('fta');
            o.orphans = orphans();
            // N4: the menu still drives the page
            const menu = [...document.querySelectorAll('#view-fta .sl-pm')].find(b => /MAC Autopilot/.test(b.innerText));
            const sel = menu && menu.querySelector('select'), opt = sel && [...sel.options].find(x => /MF&MS/.test(x.textContent));
            if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await wait(700); }
            o.went = (document.getElementById('view-mfms') || {}).style && document.getElementById('view-mfms').style.display !== 'none';
            return o;
        });
        check('N2 after five round trips, each page has exactly one drop-down for the bar above the fault trees', R.fta === 1 && R.mfms === 1 && R.seen.every(s => /:1$/.test(s)), R.seen.join(' '));
        check('N3 every drop-down sits beside the row it was made from (none left over)', R.orphans === 0, R.orphans + ' left over');
        check('N4 picking MF&MS in the drop-down opens the MF&MS page', R.went === true);
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
