#!/usr/bin/env node
/*
 * Regression (28 Nov 2026): two of Waqas's "lets get 1 thru 4 done".
 *
 * [U] "Update this demo". An Aeolus HL-1 copy saved before the Autopilot answers were part of the demo (his 4 Nov copy
 *     showed the human factors workload as "Not answered yet") is offered them when it opens (hl1_showcase.js 13):
 *       U1  a copy without the answers is told what is missing; a copy with them is told nothing;
 *       U2  "Add them" puts in the program plans, the Interdependence, MAC and CoFFE answers and the ten human factors
 *           steps through the Autopilots' own actions, signed by the demo's engineers on the demo's date; the workload
 *           table then has a figure for both pilots in every phase, all under 80%;
 *       U3  a set of answers someone started in the copy is left exactly as it is, named as kept, never filled on top;
 *       U4  "Not now" is remembered for that copy; nothing happens without a click; a fresh load of the demo is never
 *           asked (its own fill is running).
 * [F] No list on the Connections page is cut with "and N more" (his 13 Nov rule): warnings, a History entry's items,
 *     the not-sent list, the Jama change lines and links fold behind their count and page inside (paginate.js 1.5
 *     SLPaginate.inline); the engine's and the Jama messages name every item.
 * MUTATE=<name> reverts one guard; each must turn the test red. The mutation runs use only the sandbox parts ([F] and [V],
 * NO_APP=1), so the proof needs no browser and holds on every machine the wall runs on.
 *
 * Run: node tests/regression_demo_update_and_folds_20261128.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process'), vm = require('vm');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 600) + ')' : '')); } };
const REPO = path.join(__dirname, '..'), SITE = path.join(REPO, 'site');
const read = p => fs.readFileSync(path.join(REPO, p), 'utf8');
const MUTATIONS = {
  kept:    ['hl1_showcase.js', "FILLS.forEach(function (f) { if (_has(pc, f)) return; (f.started(pc) ? out.kept : out.add).push(f); });", "FILLS.forEach(function (f) { if (_has(pc, f)) return; out.add.push(f); });"],
  recheck: ['hl1_showcase.js', "if (!pcNow || f.started(pcNow) || _has(pcNow, f)) continue;", "if (!pcNow) continue;"],
  has:     ['hl1_showcase.js', "try { return JSON.stringify(st).indexOf(f.signer) >= 0; } catch (_) { return false; }", "return false;"],
  notnow:  ['hl1_showcase.js', "var sig = _copySig(); if (!force && _notNow(sig)) return false;", "var sig = _copySig();"],
  loading: ['hl1_showcase.js', "if (_loading || typeof document === 'undefined' || !document.body) return false;", "if (typeof document === 'undefined' || !document.body) return false;"],
  fold:    ['connections.js', "(warn.length ? _fold(warn.length + ' warning' + (warn.length === 1 ? '' : 's') + ' from ' + t.label, warn.map(function (w) { return '<div>' + _esc(w) + '</div>'; }), 'cx-warn') : '')", "(warn.length ? '<div class=\"cx-warn\">' + warn.slice(0, 4).map(_esc).join('<br>') + (warn.length > 4 ? '<br>and ' + (warn.length - 4) + ' more' : '') + '</div>' : '')"],
  pager:   ['paginate.js', "return String(h).replace(/^\\s*<(div|li|tr)\\b/i, m => m + ' data-slpi=\"' + id + '\" data-slpi-pg=\"' + pg + '\"' + (pg > 1 ? ' hidden' : ''));", "return pg > 1 ? '' : String(h).replace(/^\\s*<(div|li|tr)\\b/i, m => m + ' data-slpi=\"' + id + '\" data-slpi-pg=\"' + pg + '\"');"],
};
const MUT = process.env.MUTATE || '';
function mutate(base, src) {
  if (!MUT) return src; const m = MUTATIONS[MUT]; if (!m) { console.error('unknown mutation ' + MUT); process.exit(3); }
  if (m[0] !== base) return src; if (src.indexOf(m[1]) < 0) { console.error('mutation ' + MUT + ' anchor not found'); process.exit(4); }
  return src.split(m[1]).join(m[2]);
}
const src = f => mutate(path.basename(f), read(f));

(async function main() {
  console.log('\n[F] no list cut with "and N more" on the Connections page');
  const files = ['site/connections.js', 'site/alm_engine.js', 'site/live_bridge.js', 'site/jama_bridge.js', 'site/func_tree.js', 'site/api_connect.js'];
  const cut = files.filter(f => /and ' \+ \([^)]*\) \+ ' more|' more of this kind|and more'|\+' \+ \([^)]*\) \+ ' more/.test(src(f)));
  check('none of the Connections files cuts a list with "and N more"', cut.length === 0, cut.join(', '));
  // the pager itself, in a plain sandbox
  const ctx = { console, window: {} }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src('site/paginate.js'), ctx);
  const P = ctx.SLPaginate;
  const items = Array.from({ length: 23 }, (_, i) => '<div>W' + (i + 1) + '</div>');
  const h = P.inline(items, { size: 10 });
  check('inline(): every item is in the page, 10 shown and the rest hidden, with a "1–10 of 23" bar', (h.match(/<div data-slpi=/g) || []).length === 23 && (h.match(/ hidden>/g) || []).length === 13 && /1–10 of 23/.test(h) && /Next/.test(h), h.slice(0, 300));
  check('inline(): a list that fits on one page gets no bar', !/slp-inline-bar/.test(P.inline(items.slice(0, 4), { size: 10 })) && (P.inline(items.slice(0, 4)).match(/W\d/g) || []).length === 4);
  const tr = P.inline(Array.from({ length: 45 }, (_, i) => '<tr><td>' + i + '</td></tr>'), { size: 40, tag: 'tr', cols: 3 });
  check('inline(): table rows page as rows, with the bar in a row of its own across the columns', (tr.match(/<tr data-slpi=/g) || []).length === 45 && /<tr class="slp-inline-row"><td colspan="3"/.test(tr));

  // [V] the demo update's guards, in a plain sandbox with a small stand-in page (no browser needed, so the wall proves them everywhere)
  console.log('\n[V] the demo update, in a plain sandbox');
  await (async () => {
    const tick = ms => new Promise(r => setTimeout(r, ms));
    function mk() {
      let pc = null, journal = [], delay = {}, onLoad = {}, store = {};
      const els = [];
      const el = tag => { const e = { tagName: tag, id: '', attrs: {}, style: {}, _html: '', kids: {}, handlers: {},
        setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; },
        addEventListener(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); },
        remove() { const i = els.indexOf(this); if (i >= 0) els.splice(i, 1); }, focus() {},
        set innerHTML(h) { this._html = h; }, get innerHTML() { return this._html; },
        querySelector(sel) { let m = /^\[data-u="(\w+)"\]$/.exec(sel), key = m ? m[1] : null;
          if (sel === 'button') { const b = /<button[^>]*data-u="(\w+)"/.exec(this._html); key = b && b[1]; }
          if (!key || this._html.indexOf('data-u="' + key + '"') < 0) return null;
          return this.kids[key] = this.kids[key] || Object.assign(el('button'), { click() { (this.handlers.click || []).forEach(f => f()); } }); } }; return e; };
      const document = { body: { appendChild(e) { els.push(e); } }, head: { appendChild(s) { els.push(s); const id = s.id;
          setTimeout(() => { (onLoad[id] || (() => {}))(); s.setAttribute('data-ok', '1'); s.onload && s.onload(); }, delay[id] || 5); } },
        createElement: el, getElementById: id => els.find(e => e.id === id) || null };
      const signerFill = (key, who, field) => ({ fill() { pc[key] = Object.assign({}, pc[key] || {}, { answers: { a1: { by: who } } }); return { ok: true, problems: [] }; } });
      const ctx = { console, document, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Promise, JSON, Date,
        localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
        SLEnv: { get: k => (k === 'projectConfig' ? pc : k === 'projectName' ? name : null) },
        SL_SHOWCASE_HL1: { build: () => ({}), postLoad() {} }, showToast() {}, jrnl: (a, b) => journal.push(b), scheduleAutosave() {},
        _applyProjectData: () => { pc = { createdAt: '2026-11-28T00:00:00Z' }; } };
      ctx.window = ctx; vm.createContext(ctx);
      onLoad['sl-hl1-plans'] = () => { ctx.SLHl1Plans = signerFill('planAuto', 'J. Okafor'); };
      onLoad['sl-hl1-apx'] = () => { ctx.SLHl1Apx = { fill() { pc.apx = { idp: { x: { by: 'M. Chen' } } }; return { ok: true, problems: [] }; } }; };
      onLoad['sl-hl1-hf'] = () => { ctx.SLHl1Hf = signerFill('hfAuto', 'R. Váldez'); };
      vm.runInContext(src('site/hl1_showcase.js'), ctx);
      return { ctx, U: ctx.SLHl1Update, setPc: p => { pc = p; }, pc: () => pc, journal, delay, els, dialog: () => els.find(e => e.id === 'sl-hl1-update') };
    }
    var name = 'Aeolus HL-1 (old copy)';
    const old = () => ({ createdAt: '2026-11-04T17:04:27Z', hfAuto: { answers: { 'alloc:7002': { pick: 'crew', by: 'Waqas Nafees' } } } });
    let S = mk(); S.setPc(old());
    let st = S.U.state();
    check('V1 an old copy: the plans and the Interdependence, MAC and CoFFE answers are offered; the human factors steps someone started are kept', st.add.map(f => f.id).join() === 'plans,apx' && st.kept.map(f => f.id).join() === 'hf', JSON.stringify({ add: st.add.map(f => f.id), kept: st.kept.map(f => f.id) }));
    S.setPc(Object.assign(old(), { planAuto: { answers: { q: { by: 'J. Okafor' } } } }));
    st = S.U.state();
    check('V2 a set already in the copy (its engineer\'s name is on it) is neither offered nor named as kept', !st.add.some(f => f.id === 'plans') && !st.kept.some(f => f.id === 'plans'), JSON.stringify({ add: st.add.map(f => f.id), kept: st.kept.map(f => f.id) }));
    S = mk(); S.setPc(old());
    const shown = S.U.offer();
    check('V3 the notice opens, with Add, a new copy, and Not now', shown === true && !!S.dialog() && /data-u="add"/.test(S.dialog().innerHTML) && /data-u="later"/.test(S.dialog().innerHTML));
    S.dialog().querySelector('[data-u="later"]').click();
    check('V3 "Not now" closes it, it is not asked again for that copy, and it still opens when asked for', !S.dialog() && S.U.offer() === false && S.U.offer(true) === true);
    S = mk(); S.delay['sl-hl1-plans'] = 60; S.delay['sl-hl1-apx'] = 60;
    const run = S.ctx.loadHL1Demo(); const during = [];
    for (let i = 0; i < 6; i++) { await tick(25); during.push(S.U.offer(true)); }
    await run;
    check('V4 while the demo itself is loading, it is never asked, even when asked to', during.every(x => x === false) && !S.dialog(), JSON.stringify(during));
    S = mk(); S.setPc({ createdAt: '2026-11-04T17:04:27Z' }); S.delay['sl-hl1-hf'] = 120;
    const ap = S.U.apply(); await tick(60);
    S.pc().hfAuto = { answers: { 'alloc:7002': { pick: 'crew', by: 'Waqas Nafees' } } };
    const r = await ap;
    check('V5 human factors steps someone starts while the update runs are looked at again just before, and left exactly as they are', r.added.length === 2 && Object.keys(S.pc().hfAuto.answers).join() === 'alloc:7002' && !JSON.stringify(S.pc().hfAuto).includes('R. Váldez'), JSON.stringify({ added: r.added, hf: S.pc().hfAuto }));
    check('V6 what was added is written in the journal', S.journal.length === 1 && /brought up to date/.test(S.journal[0]), JSON.stringify(S.journal));
  })();
  if (process.env.NO_APP) return done();
  console.log('\n[U] the demo update, and [F] in the real app');
  let pw = null; try { pw = require('playwright'); } catch (_) {}
  if (!pw) { console.log('  SKIP  Playwright is not installed here'); return done(); }
  const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, path.normalize(p)); let b;
    try { if (fs.statSync(f).isDirectory()) throw 0; b = fs.readFileSync(f); } catch (_) { r.writeHead(404); return r.end(); }
    const base = path.basename(f); if (/\.js$/.test(base)) b = Buffer.from(mutate(base, b.toString('utf8')));
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const brw = await pw.chromium.launch(), errs = [], tick = ms => new Promise(r => setTimeout(r, ms));
  const fresh = async () => {
    const pg = await (await brw.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
    pg.on('pageerror', e => errs.push(String(e).slice(0, 300))); pg.on('dialog', d => d.dismiss().catch(() => {}));
    await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await tick(5000);
    await pg.evaluate(() => { document.documentElement.classList.remove('sl-auth-gate-blocked'); const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); if (window.__slDismissBootSplash) window.__slDismissBootSplash(); });
    await pg.addStyleTag({ content: '#signup-modal{display:none!important} .modal-overlay{display:none!important}' });
    return pg;
  };
  try {
    let pg = await fresh();
    // U4: a fresh load of the demo is never asked
    const during = await pg.evaluate(async () => { const run = loadHL1Demo(); const seen = []; for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 150)); seen.push(SLHl1Update.offer(true) || !!document.getElementById('sl-hl1-update')); } await run; return seen; });
    check('U4 while the demo is loading it is never asked, even when asked to (its own fill is still running)', during.every(x => x === false), JSON.stringify(during));
    await tick(7000);
    check('U4 a fresh load of the demo is never asked (its own fill runs), and it has every set of answers', await pg.evaluate(() => !document.getElementById('sl-hl1-update') && SLHl1Update.state().add.length === 0 && SLHl1Update.state().kept.length === 0), JSON.stringify(await pg.evaluate(() => { const s = SLHl1Update.state(); return { add: s.add.map(f => f.id), kept: s.kept.map(f => f.id) }; })));
    // an old copy: the demo as it was before the Autopilot answers, with one human factors answer typed by someone
    pg = await fresh();
    await pg.evaluate(async () => { window.SL_HL1_APX_OFF = true; await loadHL1Demo(); }); await tick(4000);
    await pg.evaluate(() => {
      window.SL_HL1_APX_OFF = false;
      const pc = SLEnv.get('projectConfig');
      pc.hfAuto = { v: 1, answers: { 'alloc:7002': { pick: 'crew', by: 'Waqas Nafees', at: '2026-11-04T17:10:00Z' } }, signed: {}, interfaces: [] };
      pc.createdAt = pc.createdAt || '2026-11-04T17:04:27Z';
    });
    const st = await pg.evaluate(() => { const s = SLHl1Update.state(); return { add: s.add.map(f => f.id), kept: s.kept.map(f => f.id) }; });
    check('U1 an old copy is told what it lacks: the plans and the Interdependence, MAC and CoFFE answers to add', st.add.join(',') === 'plans,apx', JSON.stringify(st));
    check('U3 the human factors steps someone started in the copy are named as kept, not offered', st.kept.join(',') === 'hf', JSON.stringify(st));
    await pg.evaluate(() => { try { localStorage.removeItem('safetyLab.hl1Update.notNow'); } catch (_) {} SLHl1Update.offer(); }); await tick(400);
    const dlg = await pg.evaluate(() => { const d = document.getElementById('sl-hl1-update'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    check('U1 the notice lists what can be added, says the started steps are left as they are, and offers the three choices', /older than the current demo/.test(dlg) && /three program plans/.test(dlg) && /Interdependence, MAC and CoFFE/.test(dlg) && /ten human factors steps.*started in this copy, so it is left exactly as it is/.test(dlg) && /Add them to this copy/.test(dlg) && /Open the current demo as a new copy/.test(dlg) && /Not now/.test(dlg), dlg);
    check('U4 nothing was added before a click', await pg.evaluate(() => !JSON.stringify(SLEnv.get('projectConfig').planAuto || {}).includes('J. Okafor')));
    await pg.click('#sl-hl1-update [data-u="add"]'); await tick(9000);
    const after = await pg.evaluate(() => {
      const pc = SLEnv.get('projectConfig'), s = SLHl1Update.state();
      return { closed: !document.getElementById('sl-hl1-update'), add: s.add.map(f => f.id), kept: s.kept.map(f => f.id), plans: JSON.stringify(pc.planAuto || {}).includes('J. Okafor'), apx: JSON.stringify(pc.apx || {}).includes('M. Chen'),
        hfKeys: Object.keys((pc.hfAuto && pc.hfAuto.answers) || {}), hfMine: pc.hfAuto && pc.hfAuto.answers['alloc:7002'] };
    });
    check('U2 "Add them" put in the plans (J. Okafor) and the Interdependence, MAC and CoFFE answers (M. Chen), and the notice closed', after.closed && after.plans && after.apx && after.add.length === 0, JSON.stringify(after).slice(0, 400));
    check('U3 the human factors answers someone started are exactly as they were: one answer, theirs, unchanged', after.hfKeys.length === 1 && after.hfMine && after.hfMine.by === 'Waqas Nafees' && after.hfMine.pick === 'crew', JSON.stringify(after.hfKeys) + JSON.stringify(after.hfMine));
    // U4: "Not now" is remembered for that copy
    await pg.evaluate(() => { const pc = SLEnv.get('projectConfig'); delete pc.planAuto; SLHl1Update.offer(); }); await tick(300);
    await pg.click('#sl-hl1-update [data-u="later"]'); await tick(200);
    check('U4 "Not now" closes it and it is not asked again for that copy', await pg.evaluate(() => !document.getElementById('sl-hl1-update') && SLHl1Update.offer() === false && SLHl1Update.offer(true) === true));
    await pg.evaluate(() => { const d = document.getElementById('sl-hl1-update'); if (d) d.remove(); });
    // U2: a copy with nothing started gets the human factors steps, and the workload table fills
    pg = await fresh();
    await pg.evaluate(async () => { window.SL_HL1_APX_OFF = true; await loadHL1Demo(); }); await tick(4000);
    await pg.evaluate(() => { window.SL_HL1_APX_OFF = false; });
    const r2 = await pg.evaluate(async () => { const r = await SLHl1Update.apply(); const H = window.SLHfAuto, pc = SLEnv.get('projectConfig');
      return { added: r.added.length, problems: r.problems, hf: JSON.stringify(pc.hfAuto || {}).includes('R. Váldez'), wl: H.workload().map(w => [w.phase, w.PF.normal, w.PF.worst ? w.PF.worst.total : null, w.PM.normal, w.PM.worst ? w.PM.worst.total : null]) }; });
    check('U2 a copy with nothing started gets all three sets, the human factors steps signed by R. Váldez', r2.added === 3 && r2.hf, JSON.stringify({ added: r2.added, problems: r2.problems.slice(0, 3) }));
    check('U2 the workload table then has a figure for both pilots in all 8 phases, all under 80%', r2.wl.length === 8 && r2.wl.every(w => w.slice(1).every(v => v != null && v <= 80)), JSON.stringify(r2.wl));
    // U3: someone starts the human factors steps AFTER the notice was worked out but before that set goes in: looked at again, left alone
    { const pg5 = await fresh();
      await pg5.evaluate(async () => { window.SL_HL1_APX_OFF = true; await loadHL1Demo(); }); await tick(4000);
      await pg5.route(/hl1_hf\.js/, async rt => { await tick(3000); await rt.continue(); });
      await pg5.evaluate(() => { window.SL_HL1_APX_OFF = false; window.__u5 = SLHl1Update.apply(); });
      await tick(800);
      await pg5.evaluate(() => { const pc = SLEnv.get('projectConfig'); pc.hfAuto = { v: 1, answers: { 'alloc:7002': { pick: 'crew', by: 'Waqas Nafees', at: '2026-11-28T10:00:00Z' } }, signed: {}, interfaces: [] }; });
      const r5 = await pg5.evaluate(async () => { const r = await window.__u5; const pc = SLEnv.get('projectConfig'); return { added: r.added, keys: Object.keys(pc.hfAuto.answers), mine: pc.hfAuto.answers['alloc:7002'], val: JSON.stringify(pc.hfAuto).includes('R. Váldez') }; });
      check('U3 human factors steps started while the update was running are looked at again just before and left alone', r5.added.length === 2 && r5.keys.length === 1 && r5.mine && r5.mine.by === 'Waqas Nafees' && !r5.val, JSON.stringify(r5).slice(0, 400));
    }
    // [F] in the real app: a connected tool with 23 warnings
    await pg.evaluate(() => {
      const pc = SLEnv.get('projectConfig'); pc.almTools = pc.almTools || {}; pc.almTools.polarion = { baseUrl: 'https://polarion.example.com', project: 'FCS', picks: [] };
      const T = SLAlm.tool('polarion'); T.state().warnings = Array.from({ length: 23 }, (_, i) => 'Warning number ' + (i + 1));
      SLConnections.show('main');
    }); await tick(600);
    const card = await pg.evaluate(() => { const c = Array.from(document.querySelectorAll('#conn-host .cx-card')).find(x => /Polarion/.test(x.innerText) && /Connected/.test(x.innerText)); if (!c) return null;
      const d = c.querySelector('details.cx-fold'); return { text: c.innerText, sum: d && d.querySelector('summary').innerText, open: d && d.open, items: c.querySelectorAll('[data-slpi]').length, shown: c.querySelectorAll('[data-slpi]:not([hidden])').length }; });
    check('[F] the 23 warnings fold shut behind "23 warnings from Polarion", every one in the page, 10 to a page', card && card.sum === '23 warnings from Polarion' && card.open === false && card.items === 23 && card.shown === 10 && !/ and \d+ more/.test(card.text), JSON.stringify(card && { sum: card.sum, open: card.open, items: card.items, shown: card.shown }));
    await pg.evaluate(() => { const d = document.querySelector('#conn-host details.cx-fold'); d.open = true; d.querySelector('button[aria-label="Next page"]').click(); });
    const p2 = await pg.evaluate(() => { const vis = Array.from(document.querySelectorAll('#conn-host details.cx-fold [data-slpi]:not([hidden])')).map(e => e.innerText); return { vis, label: document.querySelector('#conn-host details.cx-fold [data-slpi-label]').innerText }; });
    check('[F] Next turns the page: warnings 11 to 20, "11–20 of 23"', p2.vis.length === 10 && p2.vis[0] === 'Warning number 11' && p2.label === '11–20 of 23', JSON.stringify(p2));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await brw.close(); srv.close(); }
  done();
})().catch(e => { console.error(e); process.exit(2); });

function done() {
  if (!MUT && !process.env.NO_MUT) {
    console.log('\n[mutation] each guard, reverted, turns the test red');
    for (const k of Object.keys(MUTATIONS)) {
      const x = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { MUTATE: k, NO_APP: '1' }), encoding: 'utf8', timeout: 120000 });
      const fails = (x.stdout.match(/^  FAIL  .*$/mg) || []);
      check('MUTATE=' + k + ' turns the test red', x.status !== 0 && fails.length > 0, 'exit ' + x.status + ', ' + fails.length + ' failing ' + (x.stderr || '').slice(0, 200));
    }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}
