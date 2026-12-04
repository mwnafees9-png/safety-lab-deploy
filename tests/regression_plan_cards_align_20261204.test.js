#!/usr/bin/env node
/*
 * Regression (browser): the three plan cards keep their chips and Open button lined up at the bottom. 4 Dec 2026.
 *
 * WAQAS (screenshot of the SSPP, HF plan and RAM plan cards): "these should be lined up to the bottom of the card".
 *   [C1] plan_autopilot.js 2.8 is pinned
 *   [C2] the three cards are the same height
 *   [C3] the three Open buttons end at the same height, at the bottom of each card (within 1px)
 *   [C4] the chip rows sit at the same height on all three cards, right above the Open button
 *   [C5] the same holds on a narrow window where the descriptions wrap to more lines
 * MUTATION PROOF: SL_PCA_MUTATE=top (the chips and button left under the description) must turn C3 and C4 red.
 * Run: node tests/regression_plan_cards_align_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_PCA_MUTATE || '';
const mutate = (file, body) => {
    if (file !== 'plan_autopilot.js') return body;
    if (MUT === 'top') return body.replace('.pla-card>.pla-meta{margin-top:auto}', '');
    return body;
};
const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
check('C1 plan_autopilot.js 2.8 is pinned', HTML.indexOf('plan_autopilot.js?v=2.8"') > 0);

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const src = fs.readFileSync(path.join(SITE, 'plan_autopilot.js'), 'utf8'); if (mutate('plan_autopilot.js', src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadSampleProject === 'function' && window.SLPlanAuto && typeof switchTab === 'function', null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadSampleProject(); });
        await page.waitForTimeout(2500);
        const measure = () => page.evaluate(async () => {
            const wait = ms => new Promise(f => setTimeout(f, ms));
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            switchTab('plan-auto'); await wait(700);
            const cards = [...document.querySelectorAll('#view-plan-auto .pla-card')];
            return cards.map(c => {
                const r = c.getBoundingClientRect(), b = c.querySelector('.slap-btn').getBoundingClientRect(), m = c.querySelector('.pla-meta').getBoundingClientRect();
                const pad = parseFloat(getComputedStyle(c).paddingBottom) + parseFloat(getComputedStyle(c).borderBottomWidth);
                return { key: c.dataset.placard, top: Math.round(r.top), h: Math.round(r.height), btnBottom: b.bottom, cardInner: r.bottom - pad, metaTop: m.top, metaBottom: m.bottom, btnTop: b.top };
            });
        });
        const judge = (C, tag) => {
            const row = C.filter(c => Math.abs(c.top - C[0].top) < 2);   // the cards on the first row of the grid
            check(tag + 'C2 three plan cards share a row and have the same height', row.length === 3 && row.every(c => Math.abs(c.h - row[0].h) <= 1), JSON.stringify(row.map(c => [c.key, c.h])));
            check(tag + 'C3 the Open buttons end at the same height, at the bottom of each card', row.length === 3 && row.every(c => Math.abs(c.btnBottom - row[0].btnBottom) <= 1) && row.every(c => c.cardInner - c.btnBottom <= 2), JSON.stringify(row.map(c => [c.key, Math.round(c.btnBottom), Math.round(c.cardInner)])));
            check(tag + 'C4 the chip rows line up across the cards, right above the Open button', row.length === 3 && row.every(c => Math.abs(c.metaTop - row[0].metaTop) <= 1) && row.every(c => c.btnTop - c.metaBottom < 16), JSON.stringify(row.map(c => [c.key, Math.round(c.metaTop), Math.round(c.btnTop - c.metaBottom)])));
        };
        judge(await measure(), '');
        await page.setViewportSize({ width: 1180, height: 950 });
        await page.waitForTimeout(400);
        const N = await measure();
        const row = N.filter(c => Math.abs(c.top - N[0].top) < 2);
        if (row.length === 3) judge(N, 'C5 narrow window: ');
        else check('C5 narrow window: the cards on a shared row keep their buttons at the bottom', row.every(c => c.cardInner - c.btnBottom <= 2), JSON.stringify(N));
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
