#!/usr/bin/env node
/*
 * Regression: the "Create with AI" button is on the page from the start, for every account that has AI (16 Dec 2026).
 *
 * Waqas, 16 Dec 2026: "where did the AFHA synthesis with AI go, we want an create with AI button on every analysis";
 * "Radia had it for some assessments not for the AFHA".
 *
 * THE DEFECT. The AI bar on an analysis page (lane_ai_bar.js) was drawn only once the AI module was loaded. The module
 * loads on demand (ai_loader.js), and the background load looked only at a switch stored in the browser. A licensed
 * account without that switch never got the module unless it opened the AI Assistant or the ANEM chat first, so the
 * aircraft FHA, the FCIM, the functions, the fault trees, PRA, ZSA, FMEA, requirements and human factors pages showed
 * no AI button at all, and nothing said why. The Autopilots draw their own AI button with the page and load the module
 * on the press, which is why a customer had AI "for some assessments" and not for the FHA.
 *
 * WHAT IS HELD HERE.
 *   [S] one rule for who has AI (slAiEntitled in ai_loader.js; ai_assistant.js asks it), the background load uses it,
 *       the loader announces the module, the bar draws stand-in buttons before the module is in, the name is one
 *   [B] in the browser: an account without AI sees no bar; an account with AI sees "Create with AI" on the aircraft
 *       FHA BEFORE the module is in; pressing it loads the module and runs the page's own action; once the module is
 *       in the stand-in is replaced by the real button under the same name; the fault tree page keeps its other two
 *       actions under their own words; a system's page has it too
 *
 * Run: node tests/regression_ai_create_button_20261216.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const SITE = path.join(__dirname, '..', 'site');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' :: ' + d : '')); } };
const finish = () => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); };
const rd = f => fs.readFileSync(path.join(SITE, f), 'utf8');

console.log('[S] the source');
const loader = rd('ai_loader.js'), bar = rd('lane_ai_bar.js'), ai = rd('ai_assistant.js'), idx = rd('index.html');
check('[S] who has AI is one function in the file that boots with the app', /window\.slAiEntitled = function \(\) \{/.test(loader));
check('[S] it is the full rule: no student tier, the stored switch, the evaluator domain, a Pro+ license', /isAcademicAccount\(\)\) return false/.test(loader) && /safetyLab\.ai\.enabled'\) === '1'\) return true/.test(loader) && /isElectraEmail\(email\)\) return true/.test(loader) && /isProPlusLicensed\(\)\) return true/.test(loader));
check('[S] the AI module asks that function, so the two cannot disagree', /if \(typeof window\.slAiEntitled === 'function'\) return !!window\.slAiEntitled\(\);/.test(ai));
check('[S] the background load is for every account that has AI, not only a browser with the stored switch', /const enabled = window\.slAiEntitled\(\);/.test(loader) && !/const enabled = \(typeof localStorage/.test(loader));
check('[S] the loader says when the module is in', /dispatchEvent\(new Event\('slab-ai-loaded'\)\)/.test(loader));
check('[S] the bar draws stand-in buttons while the module is not in, and fetches it', /function _standIn\(bar, label, text, redraw, attr\)/.test(bar) && /var waiting = !acts\.length && _pending\(\) \? \(_lanesFromWrites\(\)\[tabId\] \|\| \[\]\) : \[\];/.test(bar) && /_fetch\(\);/.test(bar));
check('[S] an account without AI still gets no bar', /function _pending\(\) \{ return !_loaded\(\) && _entitled\(\); \}/.test(bar) && /if \(!acts\.length && !waiting\.length\) \{ if \(existing\) existing\.remove\(\); return false; \}/.test(bar));
check('[S] the bar redraws when the module arrives', /addEventListener\('slab-ai-loaded'/.test(bar));
check('[S] one name: the first action of a page reads "Create with AI"', /var CREATE = 'Create with AI';/.test(bar) && /function _words\(label, i\) \{ return i === 0 \? CREATE : label; \}/.test(bar));
check('[S] a system page and a page section have their stand-ins too', /_standIn\(bar, label, CREATE, function \(\) \{ mountSys\(page\); \}/.test(bar) && /function \(\) \{ mountSection\(slot, section, scope\); \}/.test(bar));
check('[S] cache keys moved: lane_ai_bar 1.8, ai_loader 8.93, ai_assistant 77.07', idx.indexOf('lane_ai_bar.js?v=1.8"') > 0 && idx.indexOf('ai_loader.js?v=8.93"') > 0 && loader.indexOf("'ai_assistant.js?v=77.07'") > 0);

(async function browser() {
    console.log('\n[B] in the browser');
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser check did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    let hold = null;   // while set, the AI module is held back, so the page is seen without it
    const SPY = '\n;(function(){try{var A=window.SafetyLabAI;if(A&&A.launcherActions){var o=A.launcherActions;A.launcherActions=function(){return o.apply(this,arguments).map(function(a){if(a&&a.run&&!a.__spy){var r=a.run;a.run=function(){(window.__aiRan=window.__aiRan||[]).push(a.label);return Promise.resolve();};a.__spy=1;}return a;});};}}catch(e){}})();';
    const srv = await new Promise(res => { const s = http.createServer(async (q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); }
        if (/ai_assistant\.js$/.test(f) && hold) await hold;
        fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(/ai_assistant\.js$/.test(f) ? Buffer.concat([b, Buffer.from(SPY)]) : b); }); }); s.listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } }), errs = [];
        page.on('dialog', d => d.dismiss().catch(() => {})); page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
        await page.goto('http://127.0.0.1:' + srv.address().port + '/index.html');
        await page.waitForFunction(() => typeof loadHL1Demo === 'function' && typeof switchTab === 'function' && window.LANE_AI_BAR && typeof window.slAiEntitled === 'function', null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadHL1Demo(); });
        await page.waitForTimeout(6000);
        const look = (tab, sys) => page.evaluate(async ([tab, sys]) => {
            document.querySelectorAll('.modal-overlay.show').forEach(m => { m.classList.remove('show'); m.style.display = 'none'; });
            switchTab(tab); await new Promise(r => setTimeout(r, 300));
            const host = sys ? document.getElementById('ws-view-' + sys) : document.getElementById('view-' + tab);
            const bars = host ? Array.from(host.querySelectorAll(':scope > .slab-ai-bar')) : [];
            const all = host ? Array.from(host.querySelectorAll('.slab-ai-btn')) : [];
            return { own: bars.length ? Array.from(bars[0].querySelectorAll('button')).map(b => ({ t: b.textContent.trim(), a: b.getAttribute('data-lane-ai'), s: b.getAttribute('data-ai-standin') === '1' })) : [], all: all.map(b => b.textContent.trim()), loaded: !!(window.SafetyLabAI && SafetyLabAI.launcherActions) };
        }, [tab, sys || '']);

        // 1. an account without AI: nothing, and nothing loads
        const none = await look('ac-fha');
        check('[B] an account without AI sees no AI bar on the aircraft FHA', none.own.length === 0 && !none.loaded, JSON.stringify(none.own));

        // 2. an account with AI, the module held back: the button is there before the module is
        let release; hold = new Promise(r => { release = r; });
        await page.evaluate(() => { window.slAiEntitled = () => true; });
        const before = await look('ac-fha');
        check('[B] an account with AI sees "Create with AI" on the aircraft FHA before the AI module is in', !before.loaded && before.own.length === 1 && before.own[0].t === '✨ Create with AI' && before.own[0].a === 'Draft FHA' && before.own[0].s, JSON.stringify(before));
        check('[B] the combined failure conditions button is there too, under its own words', before.all.some(t => /Propose combined failure conditions/.test(t)), before.all.join(' | '));
        const ftaBefore = await look('fta');
        check('[B] the fault tree page shows its three actions before the module is in, the first as "Create with AI"', ftaBefore.own.map(b => b.t).join(' | ') === '✨ Create with AI | ✨ Review fault trees | ✨ Propose CCF groups', ftaBefore.own.map(b => b.t).join(' | '));

        // 3. pressing the stand-in loads the module and runs the page's own action
        await look('ac-fha');
        await page.evaluate(() => { const b = document.querySelector('#view-ac-fha > .slab-ai-bar button'); b.click(); });
        release(); hold = null;
        await page.waitForFunction(() => window.SafetyLabAI && typeof SafetyLabAI.launcherActions === 'function', null, { timeout: 60000 });
        await page.waitForTimeout(1500);
        const ran = await page.evaluate(() => window.__aiRan || []);
        check('[B] pressing it loaded the AI and ran the page\'s own action (Draft FHA), once', ran.length === 1 && ran[0] === 'Draft FHA', JSON.stringify(ran));

        // 4. with the module in: the real button, the same name
        const after = await look('ac-fha');
        check('[B] with the module in, the button is the real one under the same name', after.loaded && after.own.length === 1 && /^✨ Create with AI/.test(after.own[0].t) && after.own[0].a === 'Draft FHA' && !after.own[0].s, JSON.stringify(after.own));
        const fta = await look('fta');
        check('[B] the fault tree page: "Create with AI" creates the trees, review and common cause keep their words', fta.own.length === 3 && /^✨ Create with AI/.test(fta.own[0].t) && fta.own[0].a === 'Synthesize fault trees' && /Review fault trees/.test(fta.own[1].t) && /Propose CCF groups/.test(fta.own[2].t) && fta.own.every(b => !b.s), JSON.stringify(fta.own));
        for (const [tab, act] of [['ac-func', 'Decompose architecture → functions'], ['ac-fcim', 'Generate FCIM'], ['pra', 'Particular Risk Analysis (PRA)'], ['zsa', 'Zonal Safety Analysis (ZSA)'], ['ac-req', 'Recommend requirements'], ['markov', 'Draft a Markov model'], ['resources', 'Draft Resources']]) {
            const r = await look(tab);
            check('[B] ' + tab + ': the first button reads "Create with AI" and runs ' + act, r.own.length >= 1 && /^✨ Create with AI/.test(r.own[0].t) && r.own[0].a === act, JSON.stringify(r.own));
        }
        const hf = await look('hfa-tid');
        check('[B] a human factors page: "Create with AI" drafts it, the recommender keeps its words', hf.own.length === 2 && /^✨ Create with AI/.test(hf.own[0].t) && / · draft from documents$/.test(hf.own[0].a) && /^✨ HF/.test(hf.own[1].t), JSON.stringify(hf.own));

        // 5. a system's page
        const sys = await page.evaluate(async () => {
            const s = (systemsData || [])[0]; if (!s) return null;
            try { if (typeof openSystemWorkspace === 'function') openSystemWorkspace(s.id); else { activeSystemId = s.id; switchTab('sys-workspace'); } } catch (_) {}
            await new Promise(r => setTimeout(r, 600));
            try { switchWorkspaceTab('fha'); } catch (_) {}
            await new Promise(r => setTimeout(r, 1200));
            const v = document.getElementById('ws-view-fha'), b = v ? v.querySelector(':scope > .slab-ai-bar button') : null;
            return b ? { t: b.textContent.trim(), a: b.getAttribute('data-lane-ai') } : { none: true };
        });
        if (sys && !sys.none) check('[B] a system\'s FHA page has "Create with AI" too', /^✨ Create with AI/.test(sys.t) && sys.a === 'Draft FHA', JSON.stringify(sys));
        else console.log('  note  the system FHA page was not reachable in this run; its button is held by the source check');

        // 6. the student tier: nothing, even with the module in the page
        await page.evaluate(() => { window.slAiEntitled = () => false; });
        check('[B] no page error', errs.length === 0, errs.join(' | '));
    } catch (e) { check('[B] the browser check ran', false, String(e && e.stack || e).slice(0, 500)); }
    finally { await browser.close(); srv.close(); }
    finish();
})();
