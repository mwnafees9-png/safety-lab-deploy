#!/usr/bin/env node
/*
 * Regression: every built-in demo evaluates every failure condition in every flight phase. 4 Dec 2026.
 *
 * WAQAS (screenshot of the HL-1 FHA with a red box listing 273 phases "not assessed"): "why is this there?"; "we should be
 * evaluating for every phase not highlighting what we didnt assess"; "for hand written rows they worry about them
 * themselves"; "update the demos then". The 273 came from our own HL-1 demo: its rows named only the phases where each
 * condition matters. Every demo had the same gap (about 1,280 phases in all).
 *   [D1] in every demo, every failure condition (aircraft FHA and each system FHA) has every phase of the mission
 *        profile on one of its rows or recorded as not applying
 *   [D2] no phase is assessed twice for one condition (one row, or one not-applying record, per phase)
 *   [D3] every not-applying record carries a reason in words (at least 30 characters), who made the call and when;
 *        no em dash in any reason
 *   [D4] every row has a classification the FHA knows
 *   [D5] the real app: the HL-1 FHA shows no "not assessed" box or note, and shows the phases that do not apply, with
 *        their reasons, at the top of the Comments cell
 * MUTATION PROOF: SL_DEP_MUTATE=noeval (the HL-1 demo built without its phase evaluation) must turn D1 and D5 red.
 * Run: node tests/regression_demo_every_phase_20261204.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), Module = require('module');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_DEP_MUTATE || '';
const mutate = (file, body) => (MUT === 'noeval' && file === 'demo_showcase_hl1.js') ? body.replace('function evaluateEveryPhase(P, T, by, at) {', 'function evaluateEveryPhase(P, T, by, at) { return P;') : body;
if (MUT) { const src = fs.readFileSync(path.join(SITE, 'demo_showcase_hl1.js'), 'utf8'); if (mutate('demo_showcase_hl1.js', src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
// the headless builder requires demo_showcase_hl1.js: serve it the mutated source when a mutation is on
if (MUT) { const real = Module._extensions['.js']; Module._extensions['.js'] = function (m, f) { if (path.basename(f) === 'demo_showcase_hl1.js') return m._compile(mutate('demo_showcase_hl1.js', fs.readFileSync(f, 'utf8')), f); return real(m, f); }; }
const L = require('./lib/demo_projects_all.js');
const SEVS = new Set(['Catastrophic', 'Hazardous', 'Major', 'Minor', 'Negligible']);
const keyP = x => String(x == null ? '' : x).toLowerCase().replace(/[^a-z0-9]+/g, '');
const demos = L.all();
const gapsAll = [], twiceAll = [], badNA = [], badRows = [];
check('the eight built-in demos build', demos.length === 8 && demos.every(d => !d.error), demos.filter(d => d.error).map(d => d.key + ': ' + d.error).join(' | '));
for (const d of demos) {
    if (d.error) continue;
    const D = d.data, prof = (D.flightPhasesData || []).map(p => String((p && p.phase) || '').trim()).filter(x => x && !/^all phases$/i.test(x));
    const groups = [['aircraft', D.acFhaData || []]].concat((D.systemsData || []).map(s => [s.name || s.id, s.fha || []]));
    for (const [where, rows] of groups) {
        const by = new Map();
        rows.forEach(r => {
            if (!r || r.obsolete) return;
            const c = String(r.sourceCondId || r.srcCondId || r.fcId || '').trim(); if (!by.has(c)) by.set(c, {});
            const g = by.get(c), ps = String(r.phases || '').split(',').map(x => x.trim()).filter(Boolean);
            (ps.some(p => /^all phases$/i.test(p)) ? prof : ps).forEach(p => { g[keyP(p)] = (g[keyP(p)] || 0) + 1; });
            (r.phaseNA || []).forEach(x => {
                g[keyP(x.phase)] = (g[keyP(x.phase)] || 0) + 1;
                if (!x.reason || String(x.reason).trim().length < 30 || !x.by || !x.at || /—/.test(x.reason)) badNA.push(d.key + ' ' + c + ' ' + x.phase + ': ' + JSON.stringify(x));
            });
            if (!SEVS.has(r.severity)) badRows.push(d.key + ' ' + c + ' ' + r.phases + ' ' + r.severity);
        });
        by.forEach((g, c) => {
            const miss = prof.filter(p => !g[keyP(p)]); if (miss.length) gapsAll.push(d.key + ' ' + where + ' ' + c + ': ' + miss.join(', '));
            Object.keys(g).forEach(k => { if (g[k] > 1) twiceAll.push(d.key + ' ' + where + ' ' + c + ': ' + k); });
        });
    }
}
check('D1 every failure condition in every demo has every phase on a row or recorded as not applying', gapsAll.length === 0, gapsAll.length + ' left: ' + gapsAll.slice(0, 8).join(' | '));
check('D2 no phase is assessed twice for one condition', twiceAll.length === 0, twiceAll.slice(0, 8).join(' | '));
check('D3 every not-applying record has a reason in words, who and when, and no em dash', badNA.length === 0, badNA.slice(0, 4).join(' | '));
check('D4 every row has a classification the FHA knows', badRows.length === 0, badRows.slice(0, 8).join(' | '));

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser check did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && window.SLPhaseCover, null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(6000);
        const R = await page.evaluate(async () => {
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            switchTab('ac-fha'); await new Promise(r => setTimeout(r, 1200));
            const notes = [...document.querySelectorAll('#ac-fha-body .fha-phase-na')];
            return { box: !!document.querySelector('.fha-phase-bar'), gapNotes: document.querySelectorAll('#ac-fha-body .fha-phase-gap').length, gaps: SLPhaseCover.gaps(acFhaData).length, notes: notes.length, first: notes[0] ? notes[0].innerText : '', reason: notes[0] && notes[0].querySelector('span') ? notes[0].querySelector('span').getAttribute('title') : '' };
        });
        check('D5 the HL-1 FHA shows no "not assessed" box or note, and every condition is evaluated', R.box === false && R.gapNotes === 0 && R.gaps === 0, JSON.stringify(R));
        check('D5 the phases that do not apply show at the top of Comments, each with its reason', R.notes > 10 && /Phases that do not apply:/.test(R.first) && R.reason.length > 30, JSON.stringify({ notes: R.notes, first: R.first, reason: R.reason }));
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
