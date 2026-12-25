#!/usr/bin/env node
/*
 * Regression, 25 Dec 2026: the live shared copy is saved as a log of changes (site/crdt_store.js, table project_crdt_log).
 *
 * THE FAULT. Every save sent the whole copy (16 MB for the Aeolus). The database needed seconds just to read it, saves were
 * cancelled at 8 seconds and on 24 Dec 2026 the server restarted under them.
 *
 * Real Yjs (site/vendor/yjs.min.js), the real store, a server in memory with the table's own rules: a batch part once,
 * rows added or removed and never changed, the size limit.
 *   [A] a small edit is a small row; the first save after an old one-row copy does not send that copy again
 *   [B] several people at once: nobody's work is lost, whatever fails, whatever answer is lost, whoever folds meanwhile
 *   [C] folding: what is removed is covered; a fold cut short harms nothing; the list stays short
 *   [D] older builds: their copy is read when it is new, kept fresh while small, never written over unread
 *   [E] work done offline goes out at the next load, removals included; nothing is sent when there is nothing to send
 *   [F] a server without the table keeps working the old way; a failure says why; one save at a time
 *   [G] wiring: crdt_sync.js, index.html, the migration, the customer install
 * MUTATION PROOFS: SL_CS_MUTATE=dropfail | foldblind | nohalf | oldlost | noremove | order. Each turns this red.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..'), MUT = process.env.SL_CS_MUTATE || '';
let pass = 0, fail = 0; const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d !== undefined ? '  -- ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : '')); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let SRC = read('site/crdt_store.js');
const M = { dropfail: ["S.moving = []; return (S.inflight = {", "S.moving = []; return ({"],                         // a batch that fails is forgotten
    foldblind: ["gone = Object.keys(S.have).concat(S.half);", "gone = Object.keys(S.have).concat(S.half, client.__all ? client.__all() : []);"],   // removes batches it never read
    nohalf: ["return by[k].n === by[k].parts; }), want", "return true; }), want"],                                     // a batch still arriving is taken as whole
    oldlost: [".eq('updated_at', S.oldRaw).select", ".select"],                                                         // writes over an older build's copy it has not read
    noremove: ["|| !same(Y.encodeStateAsUpdate(doc, mine), Y.encodeStateAsUpdate(srv, sv))", ""],                      // offline removals never leave the computer
    order: ["if (tries >= 4) throw", "return { by: by, tx: tx, want: want.filter(function (k) { return tx[k] != null; }) }; if (tries >= 4) throw"] };   // a fold during the read goes unnoticed
if (MUT) { if (!M[MUT] || SRC.split(M[MUT][0]).length !== 2) { console.log('  FAIL  mutation anchor ' + MUT); process.exit(1); } SRC = SRC.replace(M[MUT][0], M[MUT][1]); }

function world(over) {
    const w = Object.assign({ setTimeout, clearTimeout, Date, Math, Promise, Error, Uint8Array, JSON, Object, console, crypto: require('crypto').webcrypto, btoa, atob, Blob, Response, CompressionStream, DecompressionStream, TextEncoder, TextDecoder }, over || {});
    w.window = w; w.self = w; w.globalThis = w; vm.createContext(w); return w;
}
const YW = world(); vm.runInContext(read('site/vendor/yjs.min.js'), YW); const Y = YW.Y || YW.window.Y;
const mk = (over) => { const w = world(over); vm.runInContext(SRC, w); return w.SLCrdtStore; };

let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
// a server in memory. S.fail(op) says what happens to a request: '' | 'refuse' | 'lost' (done, answer lost)
function server(o) {
    const S = Object.assign({ log: [], old: null, id: 0, sent: [], calls: [], fail: () => '', slow: () => 0, table: true }, o || {});
    let clock = Date.parse('2026-12-25T10:00:00Z'); S.stamp = () => new Date(clock += 1000).toISOString();
    S.client = () => ({ __all: () => S.log.map((r) => r.batch), from: (t) => {
        const q = { t, op: 'select', f: [], lim: 1e9 };
        const api = { select(c) { if (q.op === 'select') q.cols = c.split(','); return api; }, insert(r) { q.op = 'insert'; q.row = r; return api; }, update(r) { q.op = 'update'; q.row = r; return api; }, upsert(r) { q.op = 'upsert'; q.row = r; return api; }, delete() { q.op = 'delete'; return api; },
            eq(k, v) { q.f.push((r) => r[k] === v); return api; }, gt(k, v) { q.f.push((r) => r[k] > v); return api; }, in(k, v) { q.f.push((r) => v.includes(r[k])); return api; }, order() { return api; }, limit(n) { q.lim = n; return api; }, maybeSingle() { q.one = true; return api; },
            then(a, b) { return run(q).then(a, b); } };
        return api; } });
    async function run(q) {
        S.calls.push(q.t + ' ' + q.op); await new Promise((r) => setTimeout(r, S.slow(q)));
        const err = (code, message) => ({ data: null, error: { code, message } }), f = S.fail(q); if (f === 'refuse') return err('57014', 'canceling statement due to statement timeout');
        const out = act(q, err); return f === 'lost' ? err('', 'Failed to fetch') : out;
    }
    function act(q, err) {
        const hit = (r) => q.f.every((x) => x(r));
        if (q.t === 'project_crdt_log') {
            if (!S.table) return err('PGRST205', "Could not find the table 'public.project_crdt_log' in the schema cache");
            if (q.op === 'insert') { const r = q.row; if (r.data.length > 700000 || r.part >= r.parts) return err('23514', 'check'); if (S.log.some((x) => x.batch === r.batch && x.part === r.part)) return err('23505', 'duplicate key'); S.log.push(Object.assign({ id: ++S.id, folded_at: null, created_at: new Date().toISOString() }, r)); S.sent.push(r.data.length); return { data: null, error: null }; }
            if (q.op === 'delete') { S.log = S.log.filter((r) => !hit(r)); return { data: null, error: null }; }
            if (q.op === 'select') return { data: S.log.filter(hit).slice(0, q.lim).map((r) => { const o = {}; q.cols.forEach((c) => { o[c] = r[c]; }); return o; }), error: null };
            return err('42501', 'permission denied');
        }
        const row = S.old && hit(S.old) ? S.old : null;
        if (q.op === 'select') return { data: row ? Object.assign({}, row) : null, error: null };
        if (q.op === 'update') { if (!row) return { data: [], error: null }; Object.assign(S.old, q.row); S.sent.push(q.row.state.length); return { data: [S.old], error: null }; }
        if (q.op === 'insert') { if (S.old) return err('23505', 'duplicate'); S.old = Object.assign({}, q.row); S.sent.push(q.row.state.length); return { data: [S.old], error: null }; }
        if (q.op === 'upsert') { S.old = Object.assign(S.old || {}, q.row); S.sent.push(q.row.state.length); return { data: null, error: null }; }
    }
    return S;
}
// one browser: a document and its store, wired as crdt_sync.js wires them
function browser(S, K, doc) { const d = doc || new Y.Doc(), st = K.open(S.client(), 'p1', d, Y); d.on('update', (u, o) => { if (o !== 'persist' && o !== 'idb') st.note(u); }); return { d, st, set: (k, v) => d.transact(() => d.getMap('m').set(k, v), 'local'), del: (k) => d.transact(() => d.getMap('m').delete(k), 'local'), get: () => { const o = {}; d.getMap('m').forEach((v, k) => { o[k] = v; }); return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])); } }; }
const all = async (S, K) => { const b = browser(S, K); await b.st.load(); return b.get(); };
const until = async (f, n) => { for (let i = 0; i < (n || 60); i++) { try { await f(); return true; } catch (e) { until.last = e; } } return false; };
const b64 = (u) => Buffer.from(u).toString('base64');

(async () => {
    const K = mk();
    console.log('\n[A] size');
    { const S = server(), big = new Y.Doc(); big.transact(() => { for (let i = 0; i < 6000; i++) big.getMap('m').set('row' + i, 'A failure condition with a long text and an effect on the aircraft, number ' + i + ' ' + 'x'.repeat(200)); });
      S.old = { project_id: 'p1', state: b64(Y.encodeStateAsUpdate(big)), updated_at: S.stamp() };
      const a = browser(S, K); check('A1 the old one-row copy is read', await a.st.load() === true && a.d.getMap('m').size === 6000);
      check('A2 with nothing changed nothing is sent', (await a.st.save()) === false && S.sent.length === 0, S.sent);
      a.set('row1', 'changed'); await a.st.save();
      check('A3 one edit is one row under 1,000 characters (the whole copy is ' + S.old.state.length + ')', S.sent.length === 1 && S.sent[0] < 1000, S.sent);
      check('A4 another browser sees the edit and the rest', JSON.parse(await all(S, K)).length === 6000 && /changed/.test(await all(S, K)));
      const S2 = server(), c = browser(S2, K, undefined); c.d.transact(() => { for (let i = 0; i < 60000; i++) c.d.getMap('m').set('k' + i, String(rnd()) + String(rnd())); }, 'local'); await c.st.save();
      check('A5 a very large first save goes in parts, each within the limit, and reads back whole', S2.log.length > 2 && S2.log.every((r) => r.data.length <= 480000) && (await all(S2, K)) === c.get(), S2.log.length); }

    console.log('\n[B] several people at once');
    let lost = 0, runs = 0, folds = 0, stuck = 0, why = '';
    for (let round = 0; round < 60; round++) {
        const KK = mk({ SL_CRDT_FOLD_COUNT: 3 }), S = server({ fail: () => { const r = rnd(); return r < 0.12 ? 'refuse' : r < 0.22 ? 'lost' : ''; }, slow: () => rnd() * 3 });
        const P = [0, 1, 2].map(() => browser(S, KK)); const done = {};
        await Promise.all(P.map(async (p, i) => {
            if (!await until(() => p.st.load())) stuck++;
            for (let k = 0; k < 8; k++) { const key = i + '.' + Math.floor(rnd() * 5); if (rnd() < 0.2) { p.del(key); delete done[key]; } else { const v = 'v' + round + '.' + i + '.' + k; p.set(key, v); done[key] = v; }
                if (!await until(() => p.st.save())) { stuck++; why = String(until.last); } if (p.st.due() && await p.st.fold()) folds++; if (rnd() < 0.3) await p.st.load().catch(() => {}); }
        }));
        S.fail = () => ''; runs++;
        const got = await all(S, KK), want = JSON.stringify(Object.keys(done).sort().map((k) => [k, done[k]]));
        if (got !== want) { lost++; if (!why) why = got.slice(0, 200) + ' WANT ' + want.slice(0, 200); }
        for (const p of P) { await p.st.load(); if (p.get() !== want) { lost++; if (!why) why = 'a browser differs'; } }
    }
    check('B1 60 rounds of three people, a fifth of all requests refused or their answer lost, folding all the while: every edit and every removal is there, for everyone', lost === 0 && stuck === 0 && folds > 60, { lost, stuck, folds, why });

    console.log('\n[C] folding');
    { const KK = mk({ SL_CRDT_FOLD_COUNT: 5 }), S = server(), a = browser(S, KK), b = browser(S, KK); await a.st.load(); await b.st.load();
      for (let i = 0; i < 7; i++) { a.set('a' + i, i); await a.st.save(); }
      b.set('early', 'saved by b'); await b.st.save(); check('C1 it is due after enough batches', a.st.due());
      // b saves again while a is writing the full copy: a has not read that one
      let once = true; S.slow = (q) => { if (once && q.op === 'insert' && q.row.kind === 'full') { once = false; b.set('late', 'unread by a'); b.st.save(); return 60; } return 0; }; await a.st.fold(); S.slow = () => 0;
      check('C2 a fold covers what the others saved too, and leaves what it had not read', S.log.filter((r) => r.kind === 'full').length === 1 && S.log.filter((r) => r.kind === 'delta').length === 1, S.log.map((r) => r.kind));
      check('C3 nothing is missing after it', JSON.parse(await all(S, KK)).length === 9);
      for (let i = 0; i < 7; i++) { a.set('c' + i, i); await a.st.save(); } let n = 0; S.fail = (q) => (q.op === 'insert' && q.row.kind === 'full' && ++n) ? 'refuse' : ''; const before = S.log.length;
      check('C4 a fold that fails is not a failed save and removes nothing', (await a.st.fold()) === false && S.log.length === before && !a.st.waiting() && /timeout/.test(a.st.state().foldError), a.st.state()); S.fail = () => '';
      // a full copy still arriving
      S.log.push({ id: ++S.id, project_id: 'p1', batch: 'half', part: 0, parts: 2, kind: 'full', data: 'g:xxxx', folded_at: null, created_at: new Date().toISOString() });
      check('C5 a batch still arriving is left alone, not read as whole', JSON.parse(await all(S, KK).catch(() => '[]')).length === 16);
      S.log.find((r) => r.batch === 'half').created_at = '2026-12-01T00:00:00Z'; const d = browser(S, KK); await d.st.load(); await d.st.fold(); check('C6 one left behind for more than a day is cleared at the next fold', !S.log.some((r) => r.batch === 'half') && S.log.filter((r) => r.kind === 'full').length === 1, S.log.map((r) => r.batch.slice(0, 5) + r.kind)); }
    { // a fold between the list and the read
      const KK = mk({ SL_CRDT_FOLD_COUNT: 2, SL_CRDT_OLD_MAX: 10 }), S = server(), a = browser(S, KK); await a.st.load(); for (let i = 0; i < 5; i++) { a.set('k' + i, i); await a.st.save(); }
      let armed = true; const b = browser(S, KK), slow = S.slow; let gate; S.slow = (q) => 0; const orig = S.client; const cl = S.client(); const from = cl.from;
      const st = KK.open({ from: (t) => { const q = from(t); if (t === 'project_crdt_log') { const sel = q.select; q.select = (c) => { const z = sel(c); if (/data/.test(c) && armed) { armed = false; const then = z.then; z.then = (x, y) => a.st.fold().then(() => then(x, y)); } return z; }; } return q; } }, 'p1', b.d, Y);
      await st.load().catch(() => {}); check('C7 another browser folding between the list and the read is noticed: everything is there', JSON.parse(b.get()).length === 5 && !armed, b.get()); }

    console.log('\n[D] older builds');
    { const KK = mk({ SL_CRDT_FOLD_COUNT: 2 }), S = server(), a = browser(S, KK); await a.st.load(); for (let i = 0; i < 4; i++) { a.set('n' + i, i); await a.st.save(); } await a.st.fold();
      const o = new Y.Doc(); if (S.old) Y.applyUpdate(o, new Uint8Array(Buffer.from(S.old.state, 'base64'))); check('D1 at a fold the one-row copy is kept fresh while it is small', o.getMap('m').size === 4);
      const oldSave = () => { S.old = { project_id: 'p1', state: b64(Y.encodeStateAsUpdate(o)), updated_at: S.stamp() }; };
      o.getMap('m').set('old build', 'its work'); oldSave(); check('D2 what an older build saved is read', /its work/.test(await all(S, KK)));
      o.getMap('m').set('old build 2', 'more'); oldSave(); for (let i = 0; i < 4; i++) { a.set('z' + i, i); await a.st.save(); }
      // and once more in the very moment a is about to refresh the one-row copy
      const call = S.fail; S.fail = (q) => { if (q.t === 'project_crdt' && q.op === 'update') { S.fail = call; o.getMap('m').set('last moment', 'kept'); oldSave(); } return ''; }; await a.st.fold(); S.fail = call;
      check('D3 and never written over by a browser that has not read it', /more/.test(await all(S, KK)) && /last moment/.test(await all(S, KK)));
      const c = S.calls.length; const e = browser(S, KK); await e.st.load(); await e.st.fold(); const S3calls = S.calls.length; const g = browser(S, KK); await g.st.load();
      check('D4 a stamp in the past (a slow clock on the older computer) is still read', await (async () => { o.getMap('m').set('slow clock', 'yes'); S.old = { project_id: 'p1', state: b64(Y.encodeStateAsUpdate(o)), updated_at: '2020-01-01T00:00:00Z' }; return /slow clock/.test(await all(S, KK)); })());
      const KB = mk({ SL_CRDT_FOLD_COUNT: 2, SL_CRDT_OLD_MAX: 10 }), S4 = server(), h = browser(S4, KB); await h.st.load(); for (let i = 0; i < 4; i++) { h.set('n' + i, i); await h.st.save(); } await h.st.fold(); check('D5 a copy too large to save safely is not sent', S4.old === null && S4.log.length === 1); }

    console.log('\n[E] offline');
    { const S = server(), a = browser(S, K); await a.st.load(); a.set('x', 1); a.set('y', 2); a.set('z', 3); await a.st.save(); const kept = Y.encodeStateAsUpdate(a.d);
      const disk = () => { const d = new Y.Doc(); Y.applyUpdate(d, kept, 'idb'); return d; };
      const n = S.sent.length, b = browser(S, K, disk()); await b.st.load(); await b.st.save(); check('E1 the same content on this computer and the server: nothing is sent', S.sent.length === n && !b.st.waiting());
      const off = disk(); off.getMap('m').set('offline', 'work'); const c = browser(S, K, off); await c.st.load(); await c.st.save(); check('E2 work done offline goes out after the next load', /"offline","work"/.test(await all(S, K)));
      const off2 = disk(); off2.getMap('m').delete('y'); const d = browser(S, K, off2); await d.st.load(); await d.st.save(); check('E3 a removal done offline goes out too', !/"y"/.test(await all(S, K)), await all(S, K)); }

    console.log('\n[F] failures and older servers');
    { const S = server({ table: false }), a = browser(S, K); await a.st.load(); a.set('x', 1); await a.st.save(); check('F1 a server without the table: the whole copy, as before', a.st.state().mode === 'whole' && !!S.old && S.log.length === 0 && /"x",1/.test(await all(S, K)));
      const S2 = server({ fail: () => 'refuse' }), b = browser(S2, K); let e = null; b.set('x', 1); await b.st.save().catch((x) => { e = x; }); check('F2 a refused save says why and keeps the work', /statement timeout/.test(e && e.message) && b.st.waiting()); S2.fail = () => ''; await b.st.save(); check('F3 and goes through at the next try', !b.st.waiting() && /"x",1/.test(await all(S2, K)));
      const KT = mk({ SL_CRDT_SAVE_TIMEOUT_MS: 40 }), S3 = server({ slow: () => 100000 }), c = browser(S3, KT); c.set('x', 1); const t0 = Date.now(); await c.st.save().catch((x) => { e = x; }); check('F4 no answer is a failure after the time limit', /did not answer/.test(e.message) && Date.now() - t0 < 2000);
      const S4 = server({ slow: () => 5 }), d = browser(S4, K); await d.st.load(); d.set('x', 1); const p = d.st.save(), q = d.st.save(); await Promise.all([p, q]); check('F5 two saves asked at once are one', S4.sent.length === 1);
      const S5 = server(), f = browser(S5, K); await f.st.load(); f.set('x', 1); S5.fail = (q) => (q.op === 'insert' ? 'lost' : ''); await f.st.save().catch(() => {}); S5.fail = () => ''; await f.st.save(); check('F6 an answer that was lost does not make a second copy', S5.log.length === 1 && !f.st.waiting()); }

    console.log('\n[G] wiring');
    { const s = read('site/crdt_sync.js'), h = read('site/index.html'), m = read('supabase/migrations/20261225a_project_crdt_log.sql'), ci = fs.readdirSync(path.join(ROOT, 'customer-install/db')).filter((f) => /crdt_log/.test(f));
      const v = /VERSION = '([\d.]+)'/.exec(SRC)[1]; check('G1 the store loads right before crdt_sync.js, pinned to its version', h.indexOf('crdt_store.js?v=' + v) > 0 && h.indexOf('crdt_store.js?v=' + v) < h.indexOf('crdt_sync.js?v=') && !/<script/.test(h.slice(h.indexOf('crdt_store.js?v=') + 40, h.indexOf('crdt_sync.js?v=') - 14)));
      check('G2 what came from the server or from this computer\'s own copy is not sent back', /origin !== _idb && origin !== 'persist'\) _store\.note\(update\)/.test(s));
      check('G3 a change too big for a live message is read from the server by the others', /event: 'ylog'/.test(s) && /_broadcast\('ylog'/.test(s));
      check('G4 the table: members read, editors add and fold, nobody changes a row, nobody signed out sees it', /enable row level security/.test(m) && /for select to authenticated/.test(m) && /is_workspace_member/.test(m) && /for insert to authenticated/.test(m) && /can_edit_workspace/.test(m) && /revoke all on public\.project_crdt_log from anon, authenticated/.test(m) && /grant select, insert, delete on/.test(m) && !/for update/.test(m) && /on delete cascade/.test(m));
      check('G5 the same table goes to a customer\'s own server', ci.length === 1 && read('customer-install/db/' + ci[0]).replace(/\s+/g, ' ').indexOf(m.slice(m.indexOf('create table')).replace(/\s+/g, ' ').trim()) >= 0, ci);
      check('G6 no em dash in the new files', !/[\u2014\u2013]/.test(SRC) && !/[\u2014\u2013]/.test(m)); }
    console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
