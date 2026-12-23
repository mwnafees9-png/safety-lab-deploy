#!/usr/bin/env node
/*
 * Regression: the Interdependence, MAC and CoFFE Autopilots show the question on the left and the tables it builds on
 * the right, and a system is picked from a list, not typed (16 Dec 2026).
 *
 * Waqas, 15 and 16 Dec 2026: "I think the Interdependence and CoFFE autopilots are more confusing than the traditional
 * layouts"; "if we are gonna stick with the questions then maybe have the table being developed to the right in the
 * preview screens like all other autopilots"; "why do I need to type the existing systems name rather than selecting it
 * from a down select menu"; "at the bottom for the down select menu we can say add a new system".
 *
 * WHAT IS HELD HERE.
 *   [S] the source: the two-column frame, the previews collected for the right-hand pane, the pickers, the whole
 *       aircraft view, the cache key
 *   [B] in the browser, on the HL-1 demo:
 *       the question is on the left and "What the PASA will show" is on the right, for all three Autopilots;
 *       the interdependence table is on the right at every step of the Interdependence Autopilot;
 *       the long list of every system is gone: what bears on the failure condition is shown, the rest is one pick away;
 *       a system is picked from a list whose last choice is "Add a new system", its function from a list whose last
 *       choice is "Add a new function"; no box to type a name shows until one of those two is chosen;
 *       adding a picked function adds its column on the right, and the new cells are lit;
 *       the provider of a shared resource is picked from the same kind of list;
 *       the whole aircraft view has a row for every failure condition, outlines the one being worked on, and changes
 *       nothing in the project.
 *
 * Run: node tests/regression_apx_layout_20261216.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const SITE = path.join(__dirname, '..', 'site');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' :: ' + d : '')); } };
const finish = () => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); };
const rd = f => fs.readFileSync(path.join(SITE, f), 'utf8');

console.log('[S] the source');
const au = rd('apx_autopilots.js'), idx = rd('index.html');
check('[S] the page is two columns: the question, and the pane of tables', /'<div class="apx-two"><div class="apx-left">' \+ left \+ '<\/div><div class="apx-pv"/.test(au));
check('[S] a step\'s preview is collected for the right-hand pane while the page is put together', /if \(PV\) \{ PV\.push\(h\); return ''; \}/.test(au) && /PV = \[\];/.test(au) && /finally \{ PV = null; \}/.test(au));
check('[S] the Interdependence pane holds the same three tables at every step', /function pvIdp\(fc, i\)/.test(au) && /box\(tableQ41\(fc\)\)/.test(au) && /box\(tableQ42\(fc, false\)\)/.test(au) && /box\(tableB3\(fc\)\)/.test(au));
check('[S] a system and its function are picked, with "Add a new system" and "Add a new function" as the last choice', /function pickSystem\(fc, stepRole\)/.test(au) && />Add a new system<\/option><\/select>'/.test(au) && />Add a new function<\/option><\/select>'/.test(au));
check('[S] the typed box with a list of suggestions for the system name is gone', !/list="apx-dl-sys"/.test(au) && !/function askSystem/.test(au));
check('[S] the whole aircraft view is read only (no button or field inside it)', /function tableAll\(fc\)/.test(au) && !/function tableAll\(fc\) \{[\s\S]{0,1800}<(button|input|select)/.test(au));
check('[S] the changed cells of the pane are lit after a draw, never while a demo is being filled', /function flashChanged\(\)/.test(au) && /if \(!was \|\| filling\(\)\) return;/.test(au));
check('[S] cache key: apx_autopilots 2.0', idx.indexOf('apx_autopilots.js?v=2.0"') > 0 && /var VERSION = '2\.0';/.test(au));
check('[S] no em dash in the new words', !/Add a new (system|function)[^']*—/.test(au) && !/Whole aircraft[^']*—/.test(au));

(async function browser() {
    console.log('\n[B] in the browser');
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser check did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }); s.listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const pg = await browser.newPage({ viewport: { width: 1600, height: 1000 } }), errs = [];
        pg.on('dialog', d => d.dismiss().catch(() => {})); pg.on('pageerror', e => errs.push(String(e).slice(0, 200)));
        const tick = ms => pg.waitForTimeout(ms);
        await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await pg.waitForFunction(() => typeof loadHL1Demo === 'function' && typeof switchTab === 'function' && window.SLApxAuto, null, { timeout: 60000 });
        await pg.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await tick(8000);
        await pg.evaluate(() => { document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; }); switchTab('interdep'); });
        await tick(1500);
        const frame = () => pg.evaluate(() => { const h = document.querySelector('#interdep-host'), L = h.querySelector('.apx-left'), P = h.querySelector('.apx-pv'); if (!L || !P) return null; const a = L.getBoundingClientRect(), b = P.getBoundingClientRect(); return { right: b.left >= a.right - 1, head: (P.querySelector('.apx-pvh b') || {}).innerText, tables: P.querySelectorAll('table.apx-arp').length, wait: P.querySelectorAll('.apx-wait').length, parts: P.children.length, q: (L.querySelector('.apx-q') || {}).innerText, navInLeft: !!L.querySelector('.apx-nav') }; });
        const jump = async i => { await pg.selectOption('[data-apx-jump]', String(i)); await tick(500); };

        // the frame, at every step of the Interdependence Autopilot
        const steps = [];
        for (let i = 0; i < 6; i++) { await jump(i); steps.push(await frame()); }
        check('[B] Interdependence: at every step the question is on the left and "What the PASA will show" is on the right', steps.every(s => s && s.right && /what the pasa will show/i.test(s.head) && s.q && s.navInLeft), JSON.stringify(steps.map(s => s && [s.right, s.head])));
        check('[B] Interdependence: the interdependence table is in the right-hand pane at every step', steps.every(s => s && s.tables >= 1), steps.map(s => s && s.tables).join(','));

        const idpNames = await pg.evaluate(() => Array.from(document.querySelectorAll('#interdep-host [data-apx-jump] option')).map(o => o.textContent.replace(/^Step \d+ of \d+: /, '')));
        check('[B] Interdependence is six screens: how a resource can fail is asked on the resource, not on a screen of its own', idpNames.length === 6 && idpNames[3] === 'Shared resources and how they fail' && idpNames[4] === 'What each failure does', idpNames.join(' | '));
        await jump(3);
        const chips = await pg.evaluate(() => { const h = document.querySelector('#interdep-host'), on = h.querySelectorAll('.apx-left .apx-tick.on'), withChips = Array.from(on).filter(x => x.querySelector('[data-apx-mode]')).length, off = Array.from(h.querySelectorAll('.apx-left .apx-tick:not(.on)')).filter(x => x.querySelector('[data-apx-mode]')).length; return { on: on.length, withChips, off }; });
        check('[B] every checked resource asks how it can fail, and an unchecked one does not', chips.on >= 1 && chips.withChips === chips.on && chips.off === 0, JSON.stringify(chips));
        // step 2: no wall of systems, a picker instead
        await jump(1);
        const p0 = await pg.evaluate(() => { const h = document.querySelector('#interdep-host'), sel = h.querySelector('[data-apx-pick$="|sys"]'); return { folds: h.querySelectorAll('details[data-apx-sys]').length, rows: h.querySelectorAll('.apx-left .apx-tick').length, last: sel ? sel.options[sel.options.length - 1].text : '', n: sel ? sel.options.length : 0, typed: h.querySelectorAll('.apx-left input[type=text]').length, systems: systemsData.length }; });
        check('[B] the list of every system is gone: only what bears on this failure condition is shown', p0.folds === 0 && p0.rows >= 1 && p0.rows < 12, JSON.stringify(p0));
        check('[B] the system is picked from a list whose last choice is "Add a new system"', p0.last === 'Add a new system' && p0.n > 3, JSON.stringify(p0));
        check('[B] no box to type a name shows until "Add a new ..." is chosen', p0.typed === 0, String(p0.typed));
        const pick = await pg.evaluate(() => { const A = window.SLApxAuto, f = A.kit.curFc(), c = A.model.allCols().find(x => !A.model.cellOf(f, x).on && !A.kit.isResSys(A.kit.systems().find(s => String(s.id) === x.sysId))); return { sys: c.sysId, col: c.colId, cols: A.model.picked(f).length, th: document.querySelectorAll('#interdep-host .apx-pv table.apx-arp')[0].querySelectorAll('td').length }; });
        await pg.selectOption('[data-apx-pick$="|sys"]', pick.sys); await tick(400);
        const p1 = await pg.evaluate(() => { const h = document.querySelector('#interdep-host'), sel = h.querySelector('[data-apx-pick$="|fn"]'); return { last: sel ? sel.options[sel.options.length - 1].text : '', typed: h.querySelectorAll('.apx-left input[type=text]').length, add: !!h.querySelector('[data-apx-pickadd]:disabled') }; });
        check('[B] its function is picked from a list whose last choice is "Add a new function"; still nothing to type', p1.last === 'Add a new function' && p1.typed === 0 && p1.add, JSON.stringify(p1));
        await pg.selectOption('[data-apx-pick$="|fn"]', pick.col); await tick(300);
        await pg.click('[data-apx-pickadd]'); await tick(600);
        const p2 = await pg.evaluate((col) => { const A = window.SLApxAuto, f = A.kit.curFc(), h = document.querySelector('#interdep-host'); return { cols: A.model.picked(f).length, on: A.model.cellOf(f, A.model.allCols().find(x => x.colId === col)).on, lit: h.querySelectorAll('.apx-pv .apx-flash').length, row: !!h.querySelector('.apx-left [data-apx-tick="' + col + '"]'), th: h.querySelectorAll('.apx-pv table.apx-arp')[0].querySelectorAll('td').length }; }, pick.col);
        check('[B] "Add and check" adds the picked function: one more column on the right, and it shows as a checked row on the left', p2.cols === pick.cols + 1 && p2.on && p2.row && p2.th === pick.th + 1, JSON.stringify(p2));
        check('[B] the cells the answer added are lit', p2.lit >= 1, String(p2.lit));
        await pg.selectOption('[data-apx-pick$="|sys"]', '__new'); await tick(400);
        const p3 = await pg.evaluate(() => { const h = document.querySelector('#interdep-host'); return { name: !!h.querySelector('[data-apx-newsys="name"]'), fn: !!h.querySelector('[data-apx-newsys="fn"]'), res: /Is it a resource system\?/.test(h.innerText) }; });
        check('[B] "Add a new system" opens the name, the function and the resource system question', p3.name && p3.fn && p3.res, JSON.stringify(p3));
        await pg.selectOption('[data-apx-pick$="|sys"]', ''); await tick(300);
        // put the demo back as it was
        await pg.evaluate((col) => { const A = window.SLApxAuto, f = A.kit.curFc(); const b = document.querySelector('#interdep-host [data-apx-tick="' + col + '"]'); if (b) b.click(); }, pick.col); await tick(400);

        // the shared resources step: the provider is a list
        await jump(3);
        const rsel = await pg.evaluate(() => { const s = document.querySelector('#interdep-host [data-apx-newres="sys"]'); return s ? { tag: s.tagName, last: s.options ? s.options[s.options.length - 1].text : '' } : null; });
        check('[B] the system that provides a shared resource is picked from a list, "Add a new system" last', rsel && rsel.tag === 'SELECT' && rsel.last === 'Add a new system', JSON.stringify(rsel));

        // whole aircraft: read only
        const before = await pg.evaluate(() => JSON.stringify(projectConfig.apx));
        await pg.click('[data-apx-rows="all"]'); await tick(600);
        const all = await pg.evaluate(() => { const h = document.querySelector('#interdep-host'), P = h.querySelector('.apx-pv'), t = P.querySelector('table.apx-arp'), A = window.SLApxAuto; return { rows: t ? t.querySelectorAll('tbody tr').length : 0, fcs: A.model.fcs().length, cur: t ? t.querySelectorAll('tr.apx-cur').length : 0, curId: t && t.querySelector('tr.apx-cur td') ? t.querySelector('tr.apx-cur td').textContent.trim() : '', fc: A.kit.curFc().fcId, controls: t ? t.querySelectorAll('button,input,select').length : -1 }; });
        check('[B] the whole aircraft view has one row for every failure condition and outlines the one being worked on', all.rows === all.fcs && all.rows > 5 && all.cur === 1 && all.curId === all.fc, JSON.stringify(all));
        check('[B] nothing can be edited in it, and opening it changes nothing in the project', all.controls === 0 && (await pg.evaluate(() => JSON.stringify(projectConfig.apx))) === before);
        await pg.click('[data-apx-rows="fc"]'); await tick(400);

        // MAC and CoFFE: the same frame
        for (const [ap, name, step] of [['mac', 'MAC', 2], ['cof', 'CoFFE', 2]]) {
            await pg.click('[data-apx-ap="' + ap + '"]'); await tick(600); await jump(step);
            const f = await frame();
            // the MAC step shows what the tool worked out in the pane; the CoFFE questions step has its table there
            check('[B] ' + name + ': the question is on the left and the pane of tables is on the right', f && f.right && (ap === 'mac' ? /what your answers build/i : /what the pasa will show/i).test(f.head) && (ap === 'cof' ? f.tables >= 1 : f.parts >= 2) && f.navInLeft, JSON.stringify(f));
        }
        // CoFFE is four screens (17 Dec 2026: the budgets and independence screen is gone, "the budgets come from the fault trees period"); the lines the tool keeps in each system FHA are a fold on the first
        const cof = await pg.evaluate(async () => { const A = window.SLApxAuto, h = document.querySelector('#interdep-host'), names = Array.from(h.querySelectorAll('[data-apx-jump] option')).map(o => o.textContent.replace(/^Step \d+ of \d+: /, '')); A._ui.step = 1; A.kit.draw(); const fold = h.querySelector('details[data-apx-sys="cof-links"]'); const o = { names, fold: !!fold, foldOpen: !!(fold && fold.open), q1: (h.querySelector('.apx-left .apx-q') || {}).innerText }; o.budget = false; for (let st = 0; st <= 3; st++) { A._ui.step = st; A.kit.draw(); if (h.querySelector('[data-apx-xc^="bud|"]')) o.budget = true; } A._ui.step = 3; A.kit.draw(); o.send = !!h.querySelector('.apx-left [data-apx-x="send"]') || /Sent to the PASA/.test(h.innerText); o.sendTables = h.querySelectorAll('.apx-pv table.apx-arp').length; return o; });
        check('[B] CoFFE is four screens: the failure condition, name what can happen, the questions, check and send', cof.names.join(' | ') === 'Failure condition | Name what can happen | Answer the quick questions | Check and send', cof.names.join(' | '));
        check('[B] CoFFE: the system FHA lines are a closed fold under the outcomes', cof.fold && !cof.foldOpen && /What can happen/.test(cof.q1 || ''), JSON.stringify(cof));
        check('[B] CoFFE: no screen asks for a budget, and the last screen sends with every table in the pane', !cof.budget && cof.send && cof.sendTables >= 3, JSON.stringify(cof));
        check('[B] no page error', errs.length === 0, errs.join(' | '));
    } catch (e) { check('[B] the browser check ran', false, String(e && e.stack || e).slice(0, 500)); }
    finally { await browser.close(); srv.close(); }
    finish();
})();
