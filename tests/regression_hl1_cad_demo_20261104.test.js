#!/usr/bin/env node
/*
 * Regression (4 Nov 2026; rewritten 23 Dec 2026): Aeolus HL-1 copies saved with the November CAD model keep working.
 * The demo itself has a new solid model since 23 Dec 2026 (tests/regression_demo_cad_20261223.test.js proves it for every demo);
 * the November model stays in the site for the copies people saved with it.
 *   [S]  site/demo/aeolus_hl1.step is what tools/demo/hl1_cad/make_step.js writes, and demo/hl1_cad_step.js carries its text.
 *   [B]  the real app: a saved copy with that model draws it from the bundled STEP file with no file to pick (checked against the
 *        fingerprint); the real shapes stream in and the complete model is cached; the next visit draws from the cache without
 *        reading the STEP file again; the model in the project is not replaced.
 *   [O]  a project with no CAD model that is not a demo is offered the import buttons; with a model, "Import a newer CAD model"
 *        is still there (Waqas: "the button should still be there").
 * MUTATION PROOFS: SL_CD_MUTATE=bundle | stream | buttons. Each turns this red.
 * Run: node tests/regression_hl1_cad_demo_20261104.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), http = require('http'), { execFileSync } = require('child_process');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? '  -- ' + String(d).slice(0, 500) : '')); } };
const REPO = path.join(__dirname, '..'), SITE = path.join(REPO, 'site'), TOOLS = path.join(REPO, 'tools', 'demo'), MUT = process.env.SL_CD_MUTATE || '';
const MUTS = {
  bundle:  ['cad_viewer.js', "if (B && typeof B.text === 'function' && !this._bundledTried) {", 'if (false) {'],
  stream:  ['cad_import.js', '            if (r.stream) {\n                _takeDetail(r);', '            if (r.stream && false) {\n                _takeDetail(r);'],
  buttons: ['autopilot_ui.js', "            '<div class=\"slap-nav\">' + importButtons(false) + '</div></div>';", "            '</div>';"]
};
if (MUT && !MUTS[MUT]) { console.error('unknown mutation ' + MUT); process.exit(3); }
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 0)), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

(async function main() {
  console.log('\n[S] the files');
  const file = path.join(SITE, 'demo', 'aeolus_hl1.step'), bytes = fs.readFileSync(file), SHA = sha(bytes), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-cd-'));
  execFileSync(process.execPath, [path.join(TOOLS, 'hl1_cad', 'make_step.js'), path.join(TMP, 'a.step')]);
  check('the November STEP file is exactly what its make_step.js writes', sha(fs.readFileSync(path.join(TMP, 'a.step'))) === SHA); fs.rmSync(TMP, { recursive: true, force: true });
  const w = {}; new Function('window', fs.readFileSync(path.join(SITE, 'demo', 'hl1_cad_step.js'), 'utf8'))(w);
  check('its text for the viewer carries the same fingerprint, the one hl1_showcase.js looks for', w.SL_HL1_STEP.sha256 === SHA && sha(Buffer.from(w.SL_HL1_STEP.text, 'latin1')) === SHA && fs.readFileSync(path.join(SITE, 'hl1_showcase.js'), 'utf8').includes("OLD_SHA = '" + SHA + "'"));
  let pw = null; try { pw = require('playwright'); } catch (_) {}
  if (!pw) { console.log('  SKIP  Playwright is not installed here; [S] above proves the files'); }
  else {
    const R = await require(path.join(TOOLS, 'cad_common', 'bundle.js')).read(file), P = require(path.join(SITE, 'demo_showcase_hl1.js')).build();
    P.projectConfig.cadModels = [{ id: 'cad-1', fileName: 'aeolus_hl1.step', sha256: SHA, revision: 'A', importedAt: '2026-10-15T09:00:00.000Z', units: 'mm', parts: R.parts }]; P.projectConfig.cadSeq = 1;
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' }; let stepServed = 0;
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; if (p === '/__p.json') { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify(P)); }
      const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(404); return r.end(); } let b; try { b = fs.readFileSync(f); } catch (_) { r.writeHead(404); return r.end(); }
      const name = path.relative(SITE, f).split(path.sep).join('/'), M = MUTS[MUT]; if (name === 'demo/hl1_cad_step.js') stepServed++;
      if (M && M[0] === name) { const s = b.toString('utf8'); if (s.indexOf(M[1]) < 0) throw new Error('mutation site missing: ' + M[1]); b = Buffer.from(s.replace(M[1], M[2])); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const URL = 'http://127.0.0.1:' + srv.address().port + '/index.html', b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), errs = [];
    try {
      const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } });
      const open = async (load) => { const pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); pg.on('dialog', (d) => d.dismiss().catch(() => {})); await pg.goto(URL); await tick(5000);
        await pg.evaluate(() => { document.documentElement.classList.remove('sl-auth-gate-blocked'); const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); if (window.__slDismissBootSplash) window.__slDismissBootSplash(); });
        await pg.addStyleTag({ content: '#signup-modal,#sl-hl1-update{display:none!important} .modal-overlay{display:none!important}' }); if (load) { await pg.evaluate(async () => { window._applyProjectData(await (await fetch('/__p.json')).json()); }); await tick(3000); } return pg; };
      console.log('\n[B] a saved copy with the November model');
      let pg = await open(true); await pg.evaluate(() => switchTab('cad')); let shown = false, asked = false;
      for (let i = 0; i < 90 && !shown; i++) { await tick(1000); const s = await pg.evaluate(() => { const v = SLCadPage.state.viewer; return { has: !!(v && v.scene3), ov: v && v.$ && v.$.overlay ? v.$.overlay.textContent : '' }; }); if (/not on this computer/.test(s.ov)) asked = true; shown = s.has; }
      check('its model is drawn from the bundled STEP file, no file asked for', shown && !asked && stepServed === 1, JSON.stringify({ shown, asked, stepServed }));
      let full = null; for (let i = 0; i < 120; i++) { full = await pg.evaluate(async (s) => { const c = await SLCadImport.cacheGet(s).catch(() => null); if (!c) return null; const M = c.meshes || [], K = c.packed; return { parts: (c.parts || []).length || (K && K.n) || M.length, keys: Object.keys(c).slice(0, 12) }; }, SHA); if (full) break; await tick(1000); }
      check('the complete model is kept in this browser', !!full, JSON.stringify(full));
      check('the project keeps the model it was saved with', (await pg.evaluate(() => projectConfig.cadModels.map((m) => m.sha256).join())) === SHA);
      await pg.close(); const before = stepServed; pg = await open(true); await pg.evaluate(() => switchTab('cad')); let again = false; for (let i = 0; i < 40 && !again; i++) { await tick(500); again = await pg.evaluate(() => { const v = SLCadPage.state.viewer; return !!(v && v.scene3); }); }
      check('the next visit draws from this browser, without reading the STEP file again', again && stepServed === before, stepServed + ' ' + before);
      const withModel = await pg.evaluate(() => { switchTab('zsa'); return new Promise((r) => setTimeout(() => r([...document.querySelectorAll('#zsa-auto-host [data-slap-import]')].map((b) => b.textContent)), 1200)); });
      check('with a model the Autopilot still offers "Import a newer CAD model" and a zone list', withModel[0] === 'Import a newer CAD model' && withModel.length === 3, JSON.stringify(withModel)); await pg.close();
      console.log('\n[O] a project that is not a demo'); pg = await open(false);
      await pg.evaluate(() => { window._applyProjectData({ projectName: 'Another aircraft', systemsData: [], acFhaData: [], projectConfig: {} }); }); await tick(3000);
      const other = await pg.evaluate(() => { switchTab('zsa'); return new Promise((r) => setTimeout(() => r({ models: (projectConfig.cadModels || []).length, empty: !!document.querySelector('#zsa-auto-host [data-slap-empty]'), btns: [...document.querySelectorAll('#zsa-auto-host [data-slap-import]')].map((x) => x.getAttribute('data-slap-import')) }), 1200)); });
      check('it is left alone, and its Autopilot offers Import a CAD model, Import a zone list, Open the CAD Model page', other.models === 0 && other.empty && JSON.stringify(other.btns) === JSON.stringify(['cad', 'zones', 'page']), JSON.stringify(other));
      check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally { await b.close(); srv.close(); }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : '')); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  test crashed: ' + (e && e.stack || e)); process.exit(1); });
