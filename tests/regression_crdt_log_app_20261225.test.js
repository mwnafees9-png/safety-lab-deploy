#!/usr/bin/env node
/*
 * Regression, 25 Dec 2026: two people in the real app, the live shared copy saved as a log of changes (site/crdt_store.js).
 * The real index.html in two browsers, a made-up cloud with the log table, and the live messages carried between them.
 * The page's client and the opening steps are those of regression_cloud_open_cleanup_20261111 (read from it, one copy).
 *   [1] the first save and every later one go to the log; the whole copy is never sent; an edit is a small row
 *   [2] a second person opening later sees it; each sees the other's edits
 *       (2b falls inside the first person's 15 seconds after opening, when their browser used to undo a teammate's edit)
 *   [3] a change too big for a live message arrives through the server
 *   [4] a refused save is said, kept and sent when the cloud is back
 *   [5] many edits are folded; a third person opening afterwards sees everything
 * MUTATION PROOFS: SL_LA_MUTATE=nonote | noylog | window. Each turns this red.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), REPO = path.join(__dirname, '..'), SITE = path.join(REPO, 'site'), MUT = process.env.SL_LA_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + JSON.stringify(d).slice(0, 700) : '')); } };
let pw = null; for (const m of ['playwright', 'playwright-core', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
if (!pw) { console.log('  SKIP  Playwright is not installed here'); process.exit(0); }
const base = fs.readFileSync(path.join(__dirname, 'regression_cloud_open_cleanup_20261111.test.js'), 'utf8');
const pageFake = eval('(' + base.slice(base.indexOf('function pageFake() {'), base.indexOf('\nconst TYPES = {')) + ')');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const tick = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms) => { const t = Date.now(); while (Date.now() - t < (ms || 15000)) { if (await f()) return true; await tick(200); } return false; };
const PID = '11111111-2222-4333-8444-555555555555';
const cloud = { t: { project_documents: [], project_crdt: [], projects: [{ id: PID, workspace_id: 'ws-test-1', name: 'Log test' }], project_crdt_log: [] }, id: 0, calls: [], fail: false };
cloud.call = (c) => {
    const L = cloud.t[c.table], key = c.op + ':' + c.table; cloud.calls.push([key, JSON.stringify(c.values || '').length]);
    if (cloud.fail && key === 'insert:project_crdt_log') return { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } };
    if (!L) return { data: c.op === 'select' ? (c.single ? null : []) : null, error: null };
    const hit = (r) => c.filters.every(([k, v, how]) => how === 'in' ? v.includes(r[k]) : how === 'gt' ? r[k] > v : String(r[k]) === String(v));
    if (c.op === 'select') { const h = L.filter(hit); return { data: c.single ? h[0] || null : h, error: null }; }
    if (c.op === 'insert') { if (c.table === 'project_crdt_log' && L.some((r) => r.batch === c.values.batch && r.part === c.values.part)) return { data: null, error: { code: '23505', message: 'duplicate' } }; L.push(Object.assign({ id: ++cloud.id, created_at: new Date().toISOString(), folded_at: null }, c.values)); return { data: [c.values], error: null }; }
    if (c.op === 'upsert') { const r = L.find((x) => String(x.project_id) === String(c.values.project_id)); if (r) Object.assign(r, c.values); else L.push(Object.assign({}, c.values)); return { data: null, error: null }; }
    if (c.op === 'update') { const h = L.filter(hit); h.forEach((r) => Object.assign(r, c.values)); return { data: h, error: null }; }
    if (c.op === 'delete') { cloud.t[c.table] = L.filter((r) => !hit(r)); return { data: null, error: null }; }
};
const count = (k) => cloud.calls.filter((c) => c[0] === k).length;
(async () => {
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let b; try { b = fs.readFileSync(path.join(SITE, path.normalize(p))); } catch (_) { r.writeHead(404); return r.end(); }
        if (MUT && p.endsWith('crdt_sync.js')) { let s = String(b); const [a, z] = MUT === 'window' ? ['(opts.live && !_adoptHard)', 'false'] : MUT === 'nonote' ? ["_store.note(update);", "void 0;"] : ["_broadcast('ylog', { t: _tok });", '']; if (s.split(a).length !== 2) { console.log('  FAIL  mutation anchor'); fail++; } b = s.replace(a, z); }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const br = await pw.chromium.launch(), pages = [], errs = [];
    // the live messages, page to page
    const say = (from, name, m) => { const s = JSON.stringify(m); pages.forEach((p) => { if (p !== from && !p.gone) p.evaluate(([n, x]) => { const f = window.__ch && window.__ch[n]; if (f) f(JSON.parse(x)); }, [name, s]).catch(() => {}); }); };
    const open = async (extra) => {
        const ctx = await br.newContext({ viewport: { width: 1500, height: 950 } }), pg = await ctx.newPage(); pg.ctx = ctx; pages.push(pg); pg.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 200))); pg.on('dialog', (d) => d.dismiss().catch(() => {}));
        await pg.exposeFunction('__cloudCall', (s) => JSON.stringify(cloud.call(JSON.parse(s)))); await pg.exposeFunction('__say', (n, m) => say(pg, n, JSON.parse(m)));
        await pg.addInitScript(pageFake);
        await pg.addInitScript(() => {
            // this client also carries .in and .gt, and live messages
            const C = window.__fakeClient, str = JSON.stringify; C.from = (t) => { const c = { table: t, op: 'select', values: null, filters: [], single: false }, b = {};
                ['order', 'limit', 'range', 'neq', 'is', 'gte', 'lt', 'lte', 'or', 'not', 'filter', 'match', 'contains', 'like', 'ilike', 'abortSignal', 'throwOnError', 'returns', 'select'].forEach((m) => { b[m] = () => b; });
                ['insert', 'upsert', 'update'].forEach((m) => { b[m] = (v) => { c.op = m; c.values = v; return b; }; }); b.delete = () => { c.op = 'delete'; return b; }; b.maybeSingle = b.single = () => { c.single = true; return b; };
                b.eq = (k, v) => { c.filters.push([k, v]); return b; }; ['in', 'gt'].forEach((m) => { b[m] = (k, v) => { c.filters.push([k, v, m]); return b; }; });
                b.then = (x, y) => window.__cloudCall(str(c)).then((s) => JSON.parse(s)).then(x, y); b.catch = (y) => b.then(undefined, y); return b; };
            window.__ch = {}; C.channel = (name) => { const H = {}; window.__ch[name] = (m) => { if (H[m.event]) H[m.event](m); }; const ch = { on: (t, o, f) => { if (o && o.event) H[o.event] = f; return ch; }, subscribe: (cb) => { setTimeout(() => cb && cb('SUBSCRIBED'), 10); return ch; }, send: (m) => { window.__say(name, str(m)); return Promise.resolve('ok'); }, unsubscribe: () => Promise.resolve('ok'), track: () => Promise.resolve('ok'), untrack: () => Promise.resolve('ok'), presenceState: () => ({}) }; return ch; };
            window.SL_VERIFY_SYNC_OFF = true; window.SL_IDP_SEED_OFF = true; window.SL_CRDT_SAVE_WAIT_MS = 300; window.SL_CRDT_SAVE_RETRY_MS = 500; window.SL_CRDT_FOLD_WAIT_MS = 200; });
        if (extra) await pg.addInitScript(extra);
        await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await pg.waitForFunction(() => typeof window._loadCloudProject === 'function' && !!window.SafetyLabCRDT && !!window.SLCrdtStore && typeof window.setActiveWorkspaceId === 'function', null, { timeout: 90000 }); await tick(2500);
        await pg.evaluate(() => { document.documentElement.classList.remove('sl-auth-gate-blocked'); const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); _supabaseClient = window.__fakeClient; _supabaseSession = window.__fakeSession; setActiveWorkspaceId('ws-test-1'); }); return pg;
    };
    const load = async (pg) => { await pg.evaluate((id) => _loadCloudProject(id), PID); await until(() => pg.evaluate(() => { const s = SafetyLabCRDT.status(); return s.started && SafetyLabCRDT.saveState().store && SafetyLabCRDT.saveState().store.loaded; }), 20000); await tick(1200); };
    const edit = (pg, id, text) => pg.evaluate(([i, x]) => { const r = acFhaData.find((q) => q.internalId === i); r.fcDesc = x; return commitSaveChanges({ explicit: true }); }, [id, text]);   // the edit, then Save
    const see = (pg, id) => pg.evaluate((i) => (acFhaData.find((q) => q.internalId === i) || {}).fcDesc, id);
    try {
        const a = await open(); const data = await a.evaluate(() => { const d = _snapshotProject(); d.acFhaData = []; for (let i = 1; i <= 300; i++) d.acFhaData.push({ internalId: 'r' + i, fcId: 'FC-' + i, fcDesc: 'Condition ' + i + ' ' + Math.random().toString(36).repeat(8), subId: 'AF-01', severity: 'Minor', phases: 'Cruise' }); d.acFunctionsData = [{ subId: 'AF-01', name: 'One' }]; d.projectName = 'Log test'; return d; });
        cloud.t.project_documents.push({ project_id: PID, data, version: 5, updated_at: new Date().toISOString() });
        console.log('\n[1] saving'); await load(a); await until(() => cloud.t.project_crdt_log.length > 0);
        await tick(1500); const L0 = cloud.t.project_crdt_log.length; check('1a the first save goes to the log, not as the whole copy', L0 > 0 && count('upsert:project_crdt') === 0, cloud.calls.slice(-8));
        cloud.calls.length = 0; await edit(a, 'r1', 'edited by A'); await until(() => count('insert:project_crdt_log') > 0); const sz = cloud.calls.filter((c) => c[0] === 'insert:project_crdt_log').map((c) => c[1]);
        check('1b an edit is one small row (' + sz + ' characters)', sz.length >= 1 && sz.every((n) => n < 4000) && count('upsert:project_crdt') === 0, sz);
        console.log('\n[2] two people'); const b = await open(); await load(b); check('2a the second person sees the first one\'s edit', await until(async () => (await see(b, 'r1')) === 'edited by A'), await see(b, 'r1'));
        await edit(b, 'r2', 'edited by B'); check('2b the first sees the second one\'s', await until(async () => (await see(a, 'r2')) === 'edited by B'), await see(a, 'r2')); await edit(a, 'r3', 'A again'); check('2c and back', await until(async () => (await see(b, 'r3')) === 'A again'));
        console.log('\n[3] a change too big to send live'); await b.evaluate(() => { window.SL_CRDT_LIVE_MAX = 3000; const pad = 'x'.repeat(6000); const r = acFhaData.find((q) => q.internalId === 'r4'); r.fcDesc = 'big ' + pad; return commitSaveChanges({ explicit: true }); });
        check('3 it arrives through the server', await until(async () => /^big x{100}/.test((await see(a, 'r4')) || ''))); await b.evaluate(() => { delete window.SL_CRDT_LIVE_MAX; });
        console.log('\n[4] the cloud refuses'); cloud.fail = true; await edit(a, 'r5', 'while it was down'); check('4a it is said, with the reason', await until(() => a.evaluate(() => /statement timeout/.test(SLSaveState.teamFail() || ''))), await a.evaluate(() => SLSaveState.teamFail())); cloud.fail = false; check('4b it goes through when the cloud is back, and the notice goes', await until(() => a.evaluate(() => SLSaveState.teamFail() === null && !SafetyLabCRDT.saveState().store.waiting), 20000), await a.evaluate(() => SafetyLabCRDT.saveState()));
        console.log('\n[5] many edits'); await a.evaluate(() => { window.SL_CRDT_FOLD_COUNT = 6; }); for (let i = 10; i < 18; i++) { const n = cloud.id; await edit(a, 'r' + i, 'many ' + i); await until(() => cloud.id > n, 5000); }
        check('5a the log is folded into one full copy and stays short', await until(() => cloud.t.project_crdt_log.some((r) => r.kind === 'full') && new Set(cloud.t.project_crdt_log.map((r) => r.batch)).size < 12), cloud.t.project_crdt_log.map((r) => r.kind));
        await tick(1000); for (const p of [a, b]) { p.gone = true; await p.ctx.close(); }
        cloud.t.project_documents[0].version = 5; const c = await open(); await load(c); await tick(1500); const got = await c.evaluate(() => ['r1', 'r2', 'r3', 'r4', 'r5', 'r17'].map((i) => (acFhaData.find((q) => q.internalId === i) || {}).fcDesc.slice(0, 20)));
        check('5b a third person opening afterwards sees everything', JSON.stringify(got) === JSON.stringify(['edited by A', 'edited by B', 'A again', 'big xxxxxxxxxxxxxxxx', 'while it was down', 'many 17']), got);
        const own = await c.evaluate(() => { const d = new Y.Doc(); return SafetyLabCRDT._doc().getMap('col:acFhaData').size; }); check('5c nothing is doubled: 300 conditions', own === 300, own);
        check('no page errors', errs.length === 0, errs);
    } catch (e) { fail++; console.log('  FAIL  crashed: ' + (e && e.stack || e)); }
    await br.close(); srv.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})();
