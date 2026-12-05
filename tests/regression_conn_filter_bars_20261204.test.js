#!/usr/bin/env node
/*
 * Regression (browser): the filter bars on the Connections pages are one row. 4 Dec 2026.
 *
 * WAQAS (screenshots of History with Search, Tool and What stacked down the middle of a tall empty box, and of Incoming
 * changes with its Show checkboxes stacked and a stray "|" on a line of its own): "why does this look like this?";
 * "fix it please". Each bar was a card and a row at once; the card's top-to-bottom stacking won over the row.
 *   [R1] connections.js 1.5 is pinned
 *   [R2] History: Search, Tool and What sit side by side on one line, with Search the widest, and the bar is no taller
 *        than its controls need
 *   [R3] Incoming changes: Show, the divider and Added, Changed or moved and Removed sit side by side on one line
 *   [R4] across the app's pages, no element styled as a row of things lays them out top to bottom (the same clash
 *        anywhere else)
 * MUTATION PROOF: SL_CFB_MUTATE=column (the row style without its direction, as before) must turn R2 and R3 red.
 * Run: node tests/regression_conn_filter_bars_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_CFB_MUTATE || '';
const mutate = (file, body) => (MUT === 'column' && file === 'connections.js') ? body.replace('.cx-row{display:flex;flex-direction:row;', '.cx-row{display:flex;') : body;
const HTML = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
check('R1 connections.js 1.5 is pinned', HTML.indexOf('connections.js?v=1.5"') > 0);

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const src = fs.readFileSync(path.join(SITE, 'connections.js'), 'utf8'); if (mutate('connections.js', src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadSampleProject === 'function' && window.SLConnections, null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadSampleProject(); });
        await page.waitForTimeout(2500);
        const R = await page.evaluate(async () => {
            const wait = ms => new Promise(f => setTimeout(f, ms)), o = {};
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            switchTab('conn'); await wait(600);
            SLConnections.show('hist'); await wait(400);
            const bar = [...document.querySelectorAll('#conn-host .cx-card.cx-row')].find(b => /Search/.test(b.innerText));
            if (bar) {
                const parts = [...bar.querySelectorAll(':scope > .cx-lab')].map(l => l.getBoundingClientRect());
                const ctl = bar.querySelector('input').getBoundingClientRect();
                o.hist = { n: parts.length, tops: parts.map(r => Math.round(r.top)), widths: parts.map(r => Math.round(r.width)), barH: Math.round(bar.getBoundingClientRect().height), labH: Math.round(parts[0].height), inputH: Math.round(ctl.height) };
            }
            SLConnections.show('in'); await wait(400);
            const show = [...document.querySelectorAll('#conn-host .cx-card.cx-row')].find(b => /Show/.test(b.innerText));
            if (show) {
                const kids = [...show.children].filter(k => /Show|\||Added|Changed|Removed/.test(k.innerText || k.textContent)).map(k => Math.round(k.getBoundingClientRect().top + k.getBoundingClientRect().height / 2));
                o.show = { n: kids.length, mids: kids, h: Math.round(show.getBoundingClientRect().height) };
            }
            // R4: the same clash anywhere: an element named as a row or bar that lays its children out top to bottom
            const bad = new Set();
            const scan = () => document.querySelectorAll('[class]').forEach(el => {
                const c = typeof el.className === 'string' ? el.className : ''; if (!/(^|[\s-])(row|bar|toolbar|chips|filters)(\s|$)/.test(c)) return;
                const cs = getComputedStyle(el); if (cs.display !== 'flex' || cs.flexDirection !== 'column' || !el.offsetParent) return;
                if (el.children.length < 2) return;
                bad.add(el.tagName.toLowerCase() + '.' + c.trim().split(/\s+/).join('.'));
            });
            const tabs = ['dashboard', 'conn', 'plan-auto', 'ac-fha', 'ac-req', 'fta', 'sys-dir', 'pasa', 'zsa', 'cma', 'moc', 'reqs-repo', 'dal-ref', 'golden-thread', 'admin-ws'];
            for (const t of tabs) { try { switchTab(t); await wait(500); document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; }); scan(); } catch (_) {} }
            for (const t of ['main', 'in', 'out', 'map', 'hist']) { try { switchTab('conn'); SLConnections.show(t); await wait(300); scan(); } catch (_) {} }
            o.bad = [...bad];
            return o;
        });
        const h = R.hist || {};
        check('R2 History: Search, Tool and What sit side by side on one line, Search the widest', h.n === 3 && Math.max(...h.tops) - Math.min(...h.tops) <= 2 && h.widths[0] > h.widths[1] && h.widths[0] > h.widths[2], JSON.stringify(h));
        check('R2 History: the bar is no taller than its controls need', h.barH && h.barH <= h.labH + 40, JSON.stringify(h));
        const s = R.show || {};
        check('R3 Incoming changes: Show, the divider and the three kinds sit on one line', s.n >= 5 && Math.max(...s.mids) - Math.min(...s.mids) <= 4, JSON.stringify(s));
        check('R4 across the app, nothing styled as a row or bar lays its children out top to bottom', R.bad.length === 0, R.bad.join(' | '));
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
