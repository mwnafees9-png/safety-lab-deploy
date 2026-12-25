/* regression_plans_together_20261225.test.js: two people filling in the same plan, gate review or RAM Autopilot at the same
 * moment both keep their work (crdt_sync.js 3.3, PC_DEEP). Each of these is one project setting, and settings used to be
 * replaced whole: the second person's save took the first person's answer with it.
 * The real crdt_sync.js with the real bundled Yjs, in tabs wired through a fake channel (the harness of
 * regression_settings_field_sync_20261003).
 * MUTATION PROOFS (SL_PTM_MUTATE): nowrite (writes replace), norebase (crossed writes are not put back), overrule (a
 * deliberate later change is undone).
 * Run: node tests/regression_plans_together_20261225.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' — ' + d : '')); } };
const SITE = process.env.SLAB_SITE || path.join(__dirname, '..', 'site');
const MUT = process.env.SL_PTM_MUTATE || '';
const MS = { nowrite: ["if (PC_DEEP[k] && posture !== 'full' && cur !== undefined) next =", "if (false) next ="], norebase: ["    try { _pcRebase(); }", "    try { }"], overrule: ["if (_sawOurs(it, p.id) || !map.has(k)) return;", "if (!map.has(k)) return;"] };
let SRC = fs.readFileSync(path.join(SITE, 'crdt_sync.js'), 'utf8');
if (MUT) { if (SRC.indexOf(MS[MUT][0]) < 0) { console.log('mutation text not found'); process.exit(2); } SRC = SRC.replace(MS[MUT][0], MS[MUT][1]); }
const YJS = fs.readFileSync(path.join(SITE, 'vendor', 'yjs.min.js'), 'utf8');
const IDX = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');

function realY() {
  const ctx = { console, setTimeout, clearTimeout, Uint8Array, Map, Set, Promise, TextEncoder, TextDecoder, crypto: require('crypto').webcrypto };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(YJS + ';globalThis.Y = Y;', ctx);
  return ctx.Y;
}
const Yfull = realY();
const Y = Object.assign({}, Yfull, { IndexeddbPersistence: undefined });
let rooms = {};
// Delivery is never re-entrant: a message sent while another is being handled waits until that
// handler returns (a real socket delivers asynchronously; it never runs a peer's handler inside
// the sender's own Yjs transaction).
let _q = [], _delivering = false;
let HOLD = false;   // while true, messages wait (two tabs act at the same moment, then hear each other)
function _deliver() { if (_delivering || HOLD) return; _delivering = true; try { while (_q.length) _q.shift()(); } finally { _delivering = false; } }
function release() { HOLD = false; _deliver(); }
function fakeClient() {
  return {
    channel(name) {
      const ch = { name, handlers: {}, on(type, filter, cb) { ch.handlers[filter.event] = cb; return ch; },
        subscribe(cb) { (rooms[name] = rooms[name] || []).push(ch); try { cb('SUBSCRIBED'); } catch (_) {} return ch; },
        send(m) { MSGS++; if (++SENT > 4000) { STORM = true; return; } if (DROP > 0 && m.event === 'yupdate') { DROP--; return; } (rooms[name] || []).forEach(o => { if (o !== ch && o.handlers[m.event]) _q.push(() => o.handlers[m.event](m)); }); _deliver(); },
        unsubscribe() { rooms[name] = (rooms[name] || []).filter(o => o !== ch); } };
      return ch;
    },
    from() { return { select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }), upsert: () => Promise.resolve({}) }; }
  };
}
const COLS = { acFunctionsData: [], acFhaData: [], acReqData: [], acAssumptionsData: [], praData: [], zsaData: [], cmaData: [], fmeaData: [], acFcimData: [], routingData: [], resourcesData: [], itemsData: [], flightPhasesData: [], systemsData: [], ftaPages: [], mlData: {}, stpaData: {}, typeCounters: {} };
const clone = o => JSON.parse(JSON.stringify(o));
// The app applies pulled settings IN PLACE (helpers_modules _assignDeepInPlace), which keeps this
// tab's key order: the real function is loaded, so a copy that differs only in key order is
// exercised exactly as in the browser.
const HELPERS = fs.readFileSync(path.join(SITE, 'helpers_modules.js'), 'utf8');
const _inPlace = (function () {
  const i = HELPERS.indexOf('function _isPlainObj('), j = HELPERS.indexOf('\n}', i) + 2;
  const k = HELPERS.indexOf('function _assignDeepInPlace('), l = HELPERS.indexOf('\n// Keyed rows', k);
  const ctx = {}; vm.createContext(ctx); vm.runInContext(HELPERS.slice(i, j) + '\n' + HELPERS.slice(k, l) + '\nglobalThis.__f = _assignDeepInPlace;', ctx);
  return ctx.__f;
})();
let MSGS = 0, SENT = 0, STORM = false, DROP = 0;   // SENT/STORM: a runaway exchange is cut off and reported instead of hanging the suite; DROP: lose the next N updates (a real socket can)
const BASE_PC = { regulation: 'Part 25', missionDuration: 3, isITARControlled: false, aiSettings: { topK: 5, projectAiOff: false }, aiAuditLog: [], aiDraftLog: [], aiDraftCounter: 0 };

function tab(name, pc, src) {
  const env = { name, timers: [], model: Object.assign(clone(COLS), { projectConfig: clone(pc) }) };
  const win = {
    Y, navigator: { onLine: true },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    console: { info() {}, warn() {}, error() {}, log() {} },
    getActiveCloudProjectId: () => 'proj-s', getActiveWorkspaceId: () => 'ws-1', isSupabaseSignedIn: () => true,
    getSupabaseClient: fakeClient,
    SLConfig: { mode: 'self-hosted', ownServer: true, fatal: null },
    __crdtCapture: () => clone(env.model),
    __crdtApply: (p) => { Object.keys(p).forEach(k => {
      if (k === 'projectConfig' && p[k] && typeof p[k] === 'object') { env.model.projectConfig = _inPlace(env.model.projectConfig, clone(p[k])); return; }
      if (Array.isArray(p[k]) || (p[k] && typeof p[k] === 'object' && !/^__/.test(k))) env.model[k] = clone(p[k]); }); },
    addEventListener() {}, projectConfig: {}, SL_CRDT_AUTHORITATIVE: true, _activeCloudDocVersion: 3
  };
  win.window = win;
  const doc = { getElementById: () => null, createElement: () => ({ style: {}, set src(v) {}, appendChild() {} }), head: { appendChild() {} }, documentElement: { appendChild() {} }, body: { appendChild() {} }, visibilityState: 'visible' };
  const ctx = Object.assign(win, { document: doc,
    setTimeout: (f, ms) => { env.timers.push({ f, ms }); return env.timers.length; }, clearTimeout: (id) => { if (env.timers[id - 1]) env.timers[id - 1].f = null; }, setInterval: () => 0,
    btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: b => Buffer.from(b, 'base64').toString('binary'),
    Date, JSON, Math, Uint8Array, Promise, Array, Object, String, Map, Set,
    crypto: require('crypto').webcrypto });   // a real per-tab token (without it two tabs made in the same millisecond share one and ignore each other)
  vm.createContext(ctx); vm.runInContext(src || SRC, ctx);
  env.api = ctx.SafetyLabCRDT;
  env.flush = () => { let n = 0; env.timers.forEach(t => { if (t.f) { const f = t.f; t.f = null; f(); n++; } }); return n; };
  env.pc = () => env.model.projectConfig;
  env.edit = (mut) => { mut(env.model.projectConfig); env.api.onLocalChange(); env.flush(); const m = env.api._undoMgr && env.api._undoMgr(); if (m) m.stopCapturing(); };
  env.silent = (mut) => { mut(env.model.projectConfig); };   // a change this tab has made but not yet sent
  env.advance = (ms) => { const base = Date.now() + ms; class D extends Date { static now() { return base; } } ctx.Date = D; };
  env.api.refresh();
  return env;
}
const settle = () => new Promise(r => setImmediate(r));
async function pair(srcA, srcB, pcA, pcB) {
  rooms = {};
  const A = tab('A', pcA || BASE_PC, srcA);
  await settle(); await settle(); A.flush();
  const B = tab('B', pcB || BASE_PC, srcB);
  await settle(); await settle(); B.flush(); A.flush();
  A.advance(20000); B.advance(20000);
  return { A, B };
}
const T0 = Date.now();


const PC0 = Object.assign(clone(BASE_PC), { planAuto: { answers: { 'sspp.kind': 'new' }, who: {} }, programSchedule: { actions: {}, reviews: {} } });
const both = (A, B) => { for (let i = 0; i < 4; i++) { A.flush(); B.flush(); } };
const J = x => JSON.stringify(x);
(async () => {
  console.log('regression_plans_together_20261225' + (MUT ? ' [mutation ' + MUT + ']' : ''));
  { const { A, B } = await pair(SRC, SRC, PC0, PC0);
    B.silent(pc => { pc.planAuto.answers['hfp.need'] = 'full'; }); A.edit(pc => { pc.planAuto.answers['ramp.ops'] = 'home'; }); both(A, B); B.edit(pc => { pc.regulation = 'Part 23'; }); both(A, B);
    const ok = e => e.pc().planAuto.answers['hfp.need'] === 'full' && e.pc().planAuto.answers['ramp.ops'] === 'home' && e.pc().planAuto.answers['sspp.kind'] === 'new';
    check('T1 two people answer different questions of the plans: both answers stay, on both screens', ok(A) && ok(B), 'A ' + J(A.pc().planAuto) + ' B ' + J(B.pc().planAuto)); }
  for (const first of ['A', 'B']) { const { A, B } = await pair(SRC, SRC, PC0, PC0);
    HOLD = true;   // the two saves cross: neither has seen the other
    const a = () => A.edit(pc => { pc.programSchedule.actions['GA-001-AA'] = { text: 'a' }; pc.planAuto.answers['ramp.ops'] = 'home'; }), b = () => B.edit(pc => { pc.programSchedule.actions['GA-001-BB'] = { text: 'b' }; pc.planAuto.answers['hfp.need'] = 'full'; });
    if (first === 'A') { a(); b(); } else { b(); a(); } release(); both(A, B);
    const ok = e => Object.keys(e.pc().programSchedule.actions).sort().join() === 'GA-001-AA,GA-001-BB' && e.pc().planAuto.answers['ramp.ops'] === 'home' && e.pc().planAuto.answers['hfp.need'] === 'full';
    check('T2 two saves that cross (' + first + ' first): both people\'s actions and answers stay, on both screens, and it settles', ok(A) && ok(B) && !STORM, 'A ' + J(A.pc().programSchedule) + ' B ' + J(B.pc().programSchedule)); }
  { const { A, B } = await pair(SRC, SRC, PC0, PC0);
    A.edit(pc => { pc.planAuto.answers['ramp.ops'] = 'home'; }); both(A, B);
    B.edit(pc => { delete pc.planAuto.answers['ramp.ops']; }); both(A, B); A.edit(pc => { pc.regulation = 'Part 27'; }); both(A, B);
    check('T3 a teammate who has seen an answer and clears it is not overruled', !A.pc().planAuto.answers['ramp.ops'] && !B.pc().planAuto.answers['ramp.ops'], J(A.pc().planAuto) + J(B.pc().planAuto)); }
  { const { A, B } = await pair(SRC, SRC, PC0, PC0);
    A.edit(pc => { pc.planAuto.answers['ramp.ops'] = 'home'; }); both(A, B); A.edit(pc => { pc.planAuto.answers['ramp.sup'] = 'rep'; }); both(A, B);
    B.edit(pc => { pc.planAuto.answers['ramp.ops'] = 'kits'; delete pc.planAuto.answers['ramp.sup']; }); both(A, B);
    check('T4 the later change to the same answer stands', A.pc().planAuto.answers['ramp.ops'] === 'kits' && B.pc().planAuto.answers['ramp.ops'] === 'kits' && !A.pc().planAuto.answers['ramp.sup']); }
  { const { A, B } = await pair(SRC, SRC, PC0, PC0); HOLD = true;
    A.edit(pc => { pc.planAuto.answers['ramp.ops'] = 'home'; }); B.edit(pc => { pc.planAuto.answers['ramp.ops'] = 'kits'; }); release(); both(A, B);
    check('T5 the same question answered twice at once: one answer, the same on both screens, no endless exchange', A.pc().planAuto.answers['ramp.ops'] === B.pc().planAuto.answers['ramp.ops'] && !STORM); }
  { const { A, B } = await pair(SRC, SRC, PC0, PC0); HOLD = true;
    A.edit(pc => { pc.programSchedule.reviews.pdr = [{ by: 'a' }]; }); B.edit(pc => { pc.programSchedule.reviews.pdr = [{ by: 'b' }]; }); release(); both(A, B);
    const who = e => (e.pc().programSchedule.reviews.pdr || []).map(x => x.by).sort().join(); check('T6 two records added to one list at once are both kept', who(A) === 'a,b' && who(B) === 'a,b', who(A) + ' ' + who(B)); }
  { const { A, B } = await pair(SRC, SRC, PC0, PC0); const C = tab('C', PC0, SRC); await settle(); await settle(); C.flush(); A.flush(); B.flush(); C.advance(20000); HOLD = true;
    [[A, 'x'], [B, 'y'], [C, 'z']].forEach(([t, n]) => t.edit(pc => { pc.planAuto.answers[n] = '1'; })); release(); for (let i = 0; i < 5; i++) { A.flush(); B.flush(); C.flush(); }
    const all = e => ['x', 'y', 'z'].every(n => e.pc().planAuto.answers[n] === '1'); check('T7 three people at once: all three answers on all three screens', all(A) && all(B) && all(C) && !STORM, [A, B, C].map(e => J(e.pc().planAuto.answers)).join(' ')); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
