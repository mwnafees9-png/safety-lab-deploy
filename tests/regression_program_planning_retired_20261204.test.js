#!/usr/bin/env node
/*
 * Regression: the Program Planning page is retired; its plan content lives in the Plan Autopilot and the rest has a home. 4 Dec 2026.
 *
 * WAQAS: "when we have the plan autopilot in safety lab do we need the program planning page?"; "why cant we plug in the
 * gaps in the plan auto pilot and get rid of program planing page all together?"; "for the plan specific content in
 * program planing and find a home for things that dont belong there"; "lets get it done please".
 *   [M1] no Program Planning menu item and no page; an old link to it ('spp') opens the System Safety Program Plan
 *   [M2] the SSPP's box 5 has six panels (analyses, systems, tools and interfaces, depth of analysis, tailored checklist
 *        items, ID numbering), each folded behind its title and count, and each draws its content when opened
 *   [M3] the plan document carries the depth of analysis and the systems the program assesses
 *   [M4] What's next is on the Dashboard; the AI activity record on the AI Assistant page; export control on System
 *        workspaces; the plan's systems panel carries the assessment scope and not export control, and the other way round
 *   [M5] a page whose analysis is not in the plan opens the SSPP with "Analyses in the program" open
 *   [M6] method choices are set in one place only: nothing on screen still offers the old method selects
 *   [M7] no message, button or prompt the person sees still points at Program Planning
 * MUTATION PROOFS: SL_PPR_MUTATE=nopanel (box 5 left out of the SSPP) must turn M2 red; =nodash (What's next no longer
 *   drawn on the Dashboard) must turn M4 red.
 * Run: node tests/regression_program_planning_retired_20261204.test.js   (Playwright + Chromium)
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 900) + ')' : '')); } };
const SITE = path.join(__dirname, '..', 'site');
const MUT = process.env.SL_PPR_MUTATE || '';
const mutate = (file, body) => {
    if (MUT === 'nopanel' && file === 'plan_autopilot.js') return body.replace("        if (key === 'sspp') h += _progBox();   // 3.2\n", '');
    if (MUT === 'nodash' && file === 'program_plan.js') return body.replace("if (routed === 'dashboard') setTimeout(", "if (false) setTimeout(");
    return body;
};

// ---- static: M7 ----
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.replace(/(^|[^:'"\\])\/\/.*$/, '$1')).join('\n');
const jsFiles = fs.readdirSync(SITE).filter(f => f.endsWith('.js'));
const pointing = jsFiles.filter(f => /['"`][^'"`\n]*Program Planning[^'"`\n]*['"`]/.test(strip(fs.readFileSync(path.join(SITE, f), 'utf8'))));
const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
check('M7 no message, button or prompt still points at Program Planning', pointing.length === 0 && !/Program Planning/.test(html), pointing.join(', '));

(async function main() {
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser checks did not run'); return finish(); }
    if (MUT) { const f = MUT === 'nopanel' ? 'plan_autopilot.js' : 'program_plan.js'; const src = fs.readFileSync(path.join(SITE, f), 'utf8'); if (mutate(f, src) === src) { console.log('  FAIL  the mutation ' + MUT + ' found nothing to change'); process.exit(1); } }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } let body = b; if (MUT && /\.js$/.test(f)) body = Buffer.from(mutate(path.basename(f), b.toString('utf8'))); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(body); }); }).listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && window.SLPlanAuto && window.PROGRAM_PLAN, null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(6000);
        const R = await page.evaluate(async () => {
            const wait = ms => new Promise(f => setTimeout(f, ms)), o = {};
            const shut = () => document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            const shown = id => { const v = document.getElementById(id); return !!v && v.style.display !== 'none'; };
            shut();
            o.navItem = !!document.getElementById('snav-spp'); o.view = !!document.getElementById('view-spp');
            switchTab('spp'); await wait(1200);
            o.oldLink = shown('view-plan-auto') && SLPlanAuto.state.open === 'sspp';
            const box = document.querySelector('[data-pla-prog]');
            o.panels = {};
            if (box) for (const d of box.querySelectorAll('details[data-plapp]')) {
                const k = d.getAttribute('data-plapp'), before = d.querySelector('.pla-pp-body').innerText.trim().length;
                d.open = true; await wait(450);
                o.panels[k] = { title: d.querySelector('summary').innerText.trim(), before, after: d.querySelector('.pla-pp-body').innerText.trim().length };
            }
            o.sysPanelHasScope = !!document.querySelector('#spp-sysscope select[onchange*="\'scope\'"]');
            o.sysPanelHasEc = !!document.querySelector('#spp-sysscope select[onchange*="\'ec\'"]');
            o.slotSelects = document.querySelectorAll('[onchange*="sppSetSlot"]').length;
            const doc = (document.querySelector('[data-pladoc]') || {}).innerText || '';
            o.docDepth = /Depth of analysis by classification/.test(doc); o.docSystems = /The systems and what this program assesses/.test(doc);
            for (const k of Object.keys(o.panels)) SLPlanAuto.ui.pp(k, false);
            switchTab('dashboard'); await wait(900); shut();
            o.dash = ((document.getElementById('next-step-host') || {}).innerText || '').slice(0, 40);
            switchTab('ai'); await wait(900); shut();
            o.ai = ((document.getElementById('ai-activity-host') || {}).innerText || '').slice(0, 40);
            switchTab('sys-dir'); await wait(900); shut();
            o.ecHasEc = !!document.querySelector('#sys-ec-host select[onchange*="\'ec\'"]');
            o.ecHasScope = !!document.querySelector('#sys-ec-host select[onchange*="\'scope\'"]');
            const off = PROGRAM_PLAN.CATALOGUE.find(l => !PROGRAM_PLAN.laneOn(l.id) && l.tabs && l.tabs.length);
            o.offLane = off ? off.id : null;
            if (off) { SLPlanAuto.state.open = null; switchTab(off.tabs[0]); await wait(900); o.offRoute = shown('view-plan-auto') && SLPlanAuto.state.open === 'sspp' && !!(document.querySelector('[data-plapp="lanes"]') || {}).open; }
            return o;
        });
        check('M1 no Program Planning menu item and no page', R.navItem === false && R.view === false, JSON.stringify({ nav: R.navItem, view: R.view }));
        check('M1 an old link to Program Planning opens the System Safety Program Plan', R.oldLink === true);
        const want = ['lanes', 'systems', 'tools', 'depth', 'tailor', 'ids'], P = R.panels || {};
        check('M2 the SSPP has the six panels: analyses, systems, tools and interfaces, depth, tailored items, ID numbering', want.every(k => P[k]), JSON.stringify(Object.keys(P)));
        check('M2 each panel is folded until opened, and draws its content when opened', want.every(k => P[k] && P[k].before === 0 && P[k].after > 80), JSON.stringify(P));
        check('M3 the plan document carries the depth of analysis and the systems the program assesses', R.docDepth && R.docSystems, JSON.stringify({ depth: R.docDepth, systems: R.docSystems }));
        check('M4 What\'s next is on the Dashboard', /What.s next/.test(R.dash), R.dash);
        check('M4 the AI activity record is on the AI Assistant page', /AI activity record/.test(R.ai), R.ai);
        check('M4 export control is on System workspaces, without the assessment scope', R.ecHasEc && !R.ecHasScope, JSON.stringify({ ec: R.ecHasEc, scope: R.ecHasScope }));
        check('M4 the plan\'s systems panel carries the assessment scope, without export control', R.sysPanelHasScope && !R.sysPanelHasEc, JSON.stringify({ scope: R.sysPanelHasScope, ec: R.sysPanelHasEc }));
        check('M5 a page whose analysis is not in the plan opens the SSPP with Analyses in the program open', !R.offLane || R.offRoute === true, R.offLane + ' ' + R.offRoute);
        check('M6 method choices are set in one place: no old method selects on screen', R.slotSelects === 0, R.slotSelects);
    } finally { await browser.close(); srv.close(); }
    finish();
})().catch(e => { console.log('  FAIL  ' + (e && e.stack || e)); process.exit(1); });

function finish() { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); }
