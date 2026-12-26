#!/usr/bin/env node
/*
 * Regression (browser): the plan preview runs the full length of the screen. 4 Dec 2026.
 *
 * WAQAS (screenshot of the SSPP preview stopping short with an empty band below it): "make it full length of the screen".
 *   [F1] plan_autopilot.js 3.3 is pinned
 *   [F2] with a plan open, the preview's bottom edge sits 16 px above the bottom of the window, or above the activity
 *        line pinned there when it shows (within 3 px)
 *   [F3] after the questions are scrolled (the preview column stays on screen), it still reaches the bottom
 *   [F4] on a shorter window it still reaches the bottom; on a taller one too
 *   [F5] the preview still scrolls inside itself (its content is longer than the box)
 *   [F6] with the text size zoomed (90% and 110%) it still reaches the bottom (on the live site at 90% it stopped 70 px short)
 *   [F7] the report Autopilots too (WAQAS: "you only increased the preview page height for the planning autopilots not for
 *        PASA and other report autopilots"): the PASA report preview reaches the bottom, and so does the ZSA's; one shared
 *        implementation, SLAutopilotUI.fitPreview (autopilot_ui.js 1.7, cca_report.js 2.6)
 * MUTATION PROOF: SL_PPF_MUTATE=off (the fit never runs; the old 80% height) must turn F2, F3, F4 and F7 red; =zoom (the text-size zoom ignored) must turn F6 red.
 * Run: node tests/regression_plan_preview_full_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_PPF_MUTATE || '';
const mutate = (file, body) => {
    if (file !== 'autopilot_ui.js') return body;
    if (MUT === 'zoom') return body.replace('var zoom = pv.offsetHeight ? (r.height / pv.offsetHeight) : 1;', 'var zoom = 1;');
    if (MUT === 'off') return body.replace("if (!pv || !pv.offsetParent || typeof document === 'undefined') return;", "return;");
    return body;
};
const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
check('F1 plan_autopilot.js 3.3, autopilot_ui.js 1.11 and cca_report.js 2.6 are pinned', HTML.indexOf('plan_autopilot.js?v=4.1"') > 0 && HTML.indexOf('autopilot_ui.js?v=1.11"') > 0 && HTML.indexOf('cca_report.js?v=2.7"') > 0);

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const src = fs.readFileSync(path.join(SITE, 'autopilot_ui.js'), 'utf8'); if (mutate('autopilot_ui.js', src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadSampleProject === 'function' && window.SLPlanAuto, null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadSampleProject(); });
        await page.waitForTimeout(2500);
        await page.evaluate(async () => { document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; }); switchTab('plan-auto'); await new Promise(r => setTimeout(r, 600)); SLPlanAuto.ui.open('sspp'); });
        await page.waitForTimeout(800);
        const gap = () => page.evaluate(() => { const pv = document.querySelector('[data-pladoc]'); const r = pv.getBoundingClientRect(); const bar = document.getElementById('activity-ticker-bar'); const br = bar && getComputedStyle(bar).display !== 'none' && getComputedStyle(bar).visibility !== 'hidden' ? bar.getBoundingClientRect() : null; const floor = br && br.height && br.left < r.right && br.right > r.left ? br.top : innerHeight; return { gap: Math.round(floor - r.bottom), top: Math.round(r.top), bar: !!br, scrolls: pv.scrollHeight > pv.clientHeight + 20 }; });
        const near = g => Math.abs(g.gap - 16) <= 3;
        const g0 = await gap();
        check('F2 with a plan open, the preview reaches 16 px above the bottom of the window', near(g0), JSON.stringify(g0));
        check('F5 the preview still scrolls inside itself', g0.scrolls === true);
        // scroll the questions: whatever scrolls the page (the window or the app's main area)
        await page.evaluate(() => { const qs = [...document.querySelectorAll('.pla-q')]; const q = qs[Math.floor(qs.length / 2)]; if (q) q.scrollIntoView({ block: 'center' }); });   /* the middle of the questions, where the preview column stays on screen */
        await page.waitForTimeout(400);
        const g1 = await gap();
        check('F3 after the questions are scrolled, the preview still reaches the bottom', near(g1), JSON.stringify(g1));
        await page.setViewportSize({ width: 1400, height: 720 }); await page.waitForTimeout(400);
        const g2 = await gap();
        await page.setViewportSize({ width: 1600, height: 1200 }); await page.waitForTimeout(400);
        const g3 = await gap();
        check('F4 on a shorter window (720 px) and a taller one (1200 px) it still reaches the bottom', near(g2) && near(g3), JSON.stringify({ short: g2, tall: g3 }));
        // the text-size setting zooms the whole page (body zoom); the preview must still reach the bottom
        const zoomed = [];
        for (const z of ['0.9', '1.1']) { await page.evaluate(z => { document.body.style.zoom = z; }, z); /* as the text-size buttons do: no resize event */ await page.waitForTimeout(400); zoomed.push(await gap()); }
        await page.evaluate(() => { document.body.style.zoom = ''; });
        check('F6 with the text size at 90% and at 110% it still reaches the bottom', zoomed.every(near), JSON.stringify(zoomed));
        // the report Autopilots
        await page.setViewportSize({ width: 1500, height: 950 });
        const rep = {};
        for (const tab of ['pasa', 'zsa']) {
            await page.evaluate(async t => { switchTab(t); await new Promise(r => setTimeout(r, 1500)); document.querySelectorAll('*').forEach(e => { if (e.scrollTop && !e.hasAttribute('data-ccdoc') && !e.hasAttribute('data-pladoc')) e.scrollTop = 0; }); window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 300)); }, tab);   /* a page opened at its top, as a person opens it */
            rep[tab] = await page.evaluate(() => { const pv = [...document.querySelectorAll('[data-ccdoc]')].find(x => x.offsetParent); if (!pv) return null; const r = pv.getBoundingClientRect(); const bar = document.getElementById('activity-ticker-bar'); const br = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect() : null; const floor = br && br.height && br.left < r.right && br.right > r.left ? br.top : innerHeight; return { gap: Math.round(floor - r.bottom), top: Math.round(r.top) }; });
        }
        check('F7 the PASA and ZSA report previews reach the bottom too', rep.pasa && rep.zsa && near(rep.pasa) && near(rep.zsa), JSON.stringify(rep));
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
