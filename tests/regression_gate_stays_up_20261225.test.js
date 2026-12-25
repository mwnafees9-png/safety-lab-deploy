#!/usr/bin/env node
/*
 * Regression, 25 Dec 2026: a refused login leaves the sign-in page up (site/auth_gate.js 62.82).
 *
 * THE FAULT, seen on the live site: back after 30 minutes, the browser's saved login was refused (20 minute limit) and signed out, as
 * ruled. But supabase-js also announces a saved login as SIGNED_IN, and that way in was still waiting for the license row. It finished
 * after the sign-in page went up and took it down: the whole project on the screen, readable, nobody signed in.
 *   the real auth_gate.js in the real app, with a sign-in service that answers in the order seen live, and in others.
 * MUTATION PROOFS: SL_GS_MUTATE=turn | late. Each turns this red (and so does 62.81: SL_GS_MUTATE=old SL_GS_OLD=<file>).
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_GS_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + JSON.stringify(d).slice(0, 400) : '')); } };
let SRC = fs.readFileSync(path.join(SITE, 'auth_gate.js'), 'utf8');
const M = { turn: ["function _newTurn() { _turn++; }", "function _newTurn() { }"], late: ["          renderGate();   // at once: signing out can take seconds, and the project must not be readable meanwhile\n", ""] };
if (MUT === 'old') SRC = fs.readFileSync(process.env.SL_GS_OLD, 'utf8'); else if (MUT) { if (!M[MUT] || SRC.split(M[MUT][0]).length !== 2) { console.log('  FAIL  mutation anchor ' + MUT); process.exit(1); } SRC = SRC.replace(M[MUT][0], M[MUT][1]); }
let pw = null; for (const m of ['playwright', 'playwright-core', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
if (!pw) { console.log('  SKIP  Playwright is not installed here'); process.exit(0); }
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' }, tick = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let b; try { b = p.endsWith('auth_gate.js') ? SRC : fs.readFileSync(path.join(SITE, path.normalize(p))); } catch (_) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const br = await pw.chromium.launch();
    // awayMin: minutes since this browser was last used; the times are how long the service takes for each answer
    const open = async (o) => {
        const ctx = await br.newContext(), pg = await ctx.newPage(); pg.on('dialog', (d) => d.dismiss().catch(() => {}));
        await pg.addInitScript((o) => {
            if (o.awayMin != null) localStorage.setItem('safetyLab.idle.lastActivity', String(Date.now() - o.awayMin * 60000));
            const user = { id: 'u1', email: 'person@example.com', user_metadata: {}, app_metadata: {} }; let ses = o.saved === false ? null : { user, access_token: 't' }; const subs = [], wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms)), say = (e) => subs.forEach((f) => f(e, ses));
            window.__signIn = () => { ses = { user, access_token: 't2' }; say('SIGNED_IN'); };
            const q = {}; ['select', 'limit', 'eq', 'order', 'in', 'gt', 'is', 'single', 'insert', 'upsert', 'update', 'delete', 'neq'].forEach((m) => { q[m] = () => q; }); q.maybeSingle = () => q; q.then = (a, b) => wait(o.license, { data: null, error: null }).then(a, b);
            const C = { from: () => q, rpc: () => q, channel: () => ({ on() { return this; }, subscribe() { return this; }, unsubscribe() {}, send() {}, track() {} }), removeChannel() {}, functions: { invoke: () => wait(5, { data: null, error: null }) }, auth: {
                onAuthStateChange: (f) => { subs.push(f); if (ses) setTimeout(() => f('SIGNED_IN', ses), o.said); return { data: { subscription: { unsubscribe() {} } } }; }, getSession: () => wait(o.session, null).then(() => ({ data: { session: ses }, error: null })), getUser: () => wait(5, { data: { user: ses && user }, error: null }),
                signOut: () => wait(o.out).then(() => { window.__outAt = Date.now() - window.__t0; ses = null; say('SIGNED_OUT'); return { error: null }; }), mfa: { listFactors: () => wait(5, { data: { all: [], totp: [] }, error: null }), getAuthenticatorAssuranceLevel: () => wait(5, { data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null }) }, updateUser: () => wait(5, { data: { user }, error: null }) } };
            Object.defineProperty(window, 'getSupabaseClient', { get: () => () => C, set() {}, configurable: true });
            window.__log = []; const t0 = window.__t0 = Date.now(); setInterval(() => { window.__log.push([Date.now() - t0, !!document.getElementById('sl-auth-gate')]); }, 50);
        }, o);
        await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); return { pg, ctx, up: () => pg.evaluate(() => !!document.getElementById('sl-auth-gate')) };
    };
    // the service's answers in the order seen live, then said first, then said last
    for (const [n, o] of [['the order seen live', { said: 5, session: 30, out: 2500, license: 3500 }], ['the saved login announced first and answered fast', { said: 0, session: 12000, out: 100, license: 20 }], ['announced last', { said: 700, session: 20, out: 300, license: 200 }]]) {
        const w = await open(Object.assign({ awayMin: 30 }, o)); await tick(1); await w.pg.waitForFunction(() => !!document.getElementById('sl-auth-gate'), null, { timeout: 22000 }).catch(() => {}); await tick(9000);
        const log = await w.pg.evaluate(() => window.__log), first = log.find((x) => x[1]), down = first && log.filter((x) => x[0] > first[0] && !x[1]).length, txt = await w.pg.evaluate(() => ((document.getElementById('sl-auth-gate') || {}).innerText || ''));
        check('1 away 30 minutes, ' + n + ': the sign-in page goes up, stays up and says why', !!first && down === 0 && await w.up() && /You were away for 30 minutes/.test(txt), { first, down, txt: txt.slice(-160) });
        if (o.out === 2500) { const out = await w.pg.evaluate(() => window.__outAt); check('2 it is up before the sign-out has finished', first && out && first[0] < out - 1500, { first, out }); await w.pg.evaluate(() => window.__signIn()); await tick(6500); check('3 then the person signs in, and the app opens', !(await w.up())); }
        await w.ctx.close();
    }
    { const w = await open({ awayMin: 5, said: 5, session: 30, out: 300, license: 300 }); await tick(9000); check('4 away 5 minutes: straight in, as before', !(await w.up())); await w.ctx.close(); }
    { const w = await open({ said: 5, session: 30, out: 300, license: 300 }); await tick(9000); check('5 a browser with no record of its last use: in, never a loop', !(await w.up())); await w.ctx.close(); }
    { const w = await open({ awayMin: 600, saved: false, said: 5, session: 30, out: 300, license: 300 }); await tick(7000); const was = await w.up(); await w.pg.evaluate(() => window.__signIn()); await tick(6500); check('6 no saved login, last used 10 hours ago: the sign-in page, and signing in works', was && !(await w.up()), was); await w.ctx.close(); }
    { const w = await open({ awayMin: 5, said: 5, session: 30, out: 20, license: 4500 }); await w.pg.waitForFunction(() => window.SafetyLab && window.SafetyLab._authShowGate, null, { timeout: 9000 }); await tick(1500); await w.pg.evaluate(() => getSupabaseClient().auth.signOut()); await tick(7000); check('8 signed out (here or in another tab) while a sign-in is still finishing: the sign-in page stays', await w.up()); await w.ctx.close(); }
    check('7 pin', /auth_gate\.js\?v=62\.82/.test(fs.readFileSync(path.join(SITE, 'index.html'), 'utf8')));
    await br.close(); srv.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
