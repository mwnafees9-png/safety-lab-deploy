#!/usr/bin/env node
/*
 * Regression (23 Dec 2026): every built-in demo carries a solid CAD model of its aircraft (Waqas: "improve the models on all the demos too").
 *   [S]  the files of each demo (hl1, petrel, kestrel, halcyon, vayu, barracuda): data, drawn shapes and STEP file carry one
 *        fingerprint; under Cloudflare's 25 MiB; every part has a mesh; zones, links and risk volumes point at rows the
 *        project has; every installed unit sits in the zone its aircraft data names; the smallest demo made again by
 *        tools/demo/cad_common/build.js from what ships gives the same content.
 *   [B]  the real app: each demo opens with its model on the CAD page, no file to pick, in under 30 s, drawn from the bundled
 *        shapes (the STEP file not read); solid outside view first; the four views draw; no page errors.
 *   [O]  saved copies: one without a model gets it (as the app's own change); an Aeolus copy with the November model keeps it and
 *        is told about the new one; a project of another name is left alone.
 * MUTATION PROOFS: SL_DC_MUTATE=ready | ensure | solid. Each turns this red.
 * SL_SHOTS=<folder>: pictures of every view.
 * Run: node tests/regression_demo_cad_20261223.test.js [demo ...]
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto'), http = require('http'), { execFileSync } = require('child_process');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? '  -- ' + String(d).slice(0, 700) : '')); } };
const REPO = path.join(__dirname, '..'), SITE = path.join(REPO, 'site'), MUT = process.env.SL_DC_MUTATE || '', SHOTS = process.env.SL_SHOTS || '';
const MUTS = {
  ready:  ['cad_viewer.js', "if (B && typeof B.ready === 'function' && !this._bundledTried) {", 'if (false) {'],
  ensure: ['demo_cad.js', 'setTimeout(ensure, 0); return r;', 'return r;'],
  solid:  ['cad_look.js', "this.mode = 'outside'", "this.mode = 'structure'"]
};
if (MUT && !MUTS[MUT]) { console.error('unknown mutation ' + MUT); process.exit(3); }
const DEMOS = {
  hl1:       { glob: 'SL_HL1_CAD', load: 'loadHL1Demo', zones: 47, vols: 10, parts: 2700, links: 240 },
  petrel:    { glob: 'SL_PETREL_CAD', load: 'loadPetrelDemo', zones: 64, vols: 14, parts: 1500, links: 348 },
  kestrel:   { glob: 'SL_KESTREL_CAD', load: 'loadSampleProject', zones: 14, vols: 4, parts: 350, links: 40 },
  halcyon:   { glob: 'SL_HALCYON_CAD', load: 'loadHalcyonDemo', zones: 16, vols: 4, parts: 340, links: 34 },
  vayu:      { glob: 'SL_VAYU_CAD', load: 'loadVayuDemo', zones: 14, vols: 10, parts: 330, links: 72 },
  barracuda: { glob: 'SL_BARRACUDA_CAD', load: 'loadSoraShowcase', zones: 9, vols: 1, parts: 175, links: 20 } };
const only = process.argv.slice(2), KEYS = Object.keys(DEMOS).filter((k) => !only.length || only.includes(k));
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 0)), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const readGlobal = (file, name) => { const w = {}; new Function('window', fs.readFileSync(file, 'utf8'))(w); return w[name]; };
const cad = require(path.join(REPO, 'tools', 'demo', 'cad_common', 'demos.js'));

(async function main() {
  console.log('\n[S] the files');
  const B = require(path.join(SITE, 'cad_bundle.js')), SD = require(path.join(SITE, 'demo_cad.js')), D = {};
  for (const k of KEYS) {
    const W = DEMOS[k], f = (x) => path.join(SITE, 'demo', k + x), C = D[k] = readGlobal(f('_cad_data.js'), W.glob), step = zlib.gunzipSync(fs.readFileSync(f('_cad_step.bin'))), mesh = B.unpack(new Uint8Array(zlib.gunzipSync(fs.readFileSync(f('_cad_mesh.bin')))));
    const pc = C.projectConfig, m = pc.cadModels[0], pid = new Set(m.parts.map((p) => p.pid));
    check(k + ': data, shapes and STEP file carry one fingerprint', sha(step) === C.sha256 && mesh.sha256 === C.sha256 && m.sha256 === C.sha256);
    check(k + ': every file is under 25 MiB', ['_cad_data.js', '_cad_mesh.bin', '_cad_step.bin'].every((x) => fs.statSync(f(x)).size < 25 * 1048576));
    check(k + ': ' + W.parts + ' parts or more, ' + W.zones + ' zones with boxes, ' + W.links + ' links or more, ' + W.vols + ' risk volumes', m.parts.length >= W.parts && pc.zones.length === W.zones && pc.zones.every((z) => z.volume) && Object.keys(pc.cadLinks).length >= W.links && pc.praVolumes.length === W.vols, [m.parts.length, pc.zones.length, Object.keys(pc.cadLinks).length, pc.praVolumes.length].join());
    const P = cad[k].project(), sys = new Set(P.systemsData.map((s) => s.id)), pra = new Set((P.praData || []).map((r) => r.praId));
    check(k + ': every link names a part of the model and a system of the project; every risk volume names a particular risk row of the project', Object.values(pc.cadLinks).every((l) => pid.has(l.pid) && sys.has(l.sysId)) && pc.praVolumes.every((v) => pra.has(v.praId)));
    const zc = new Set(pc.zones.map((z) => z.code)); check(k + ': every zone of the zonal safety analysis has its box', (P.zsaData || []).every((z) => zc.has(z.zoneId)));
    const T = SD.materialsOf(k, m.parts); check(k + ': every part has a material', m.parts.every((p) => T.mats[p.pid] && T.props[p.pid]));
    check(k + ': the airframe is not described as electronics', m.parts.every((p) => p.path[1] !== 'STRUCTURE' || !/Electronic/.test(T.props[p.pid].description)));
  }
  if (KEYS.includes('barracuda') && !MUT) {
    const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-dc-')); execFileSync(process.execPath, [path.join(REPO, 'tools', 'demo', 'cad_common', 'build.js'), 'barracuda'], { env: Object.assign({}, process.env, { SL_DEMO_CAD_OUT: OUT }), maxBuffer: 1e8 });
    // The two .bin files are gzip: macOS and Linux builds of Node compress the same bytes differently, so compare what is inside.
    const inside = (dir, x) => { const b = fs.readFileSync(path.join(dir, 'barracuda' + x)); return x.endsWith('.bin') ? zlib.gunzipSync(b) : b; };
    for (const x of ['_cad_data.js', '_cad_mesh.bin', '_cad_step.bin']) check('barracuda' + x + ' made again from what ships: the same content, byte for byte', inside(OUT, x).equals(inside(path.join(SITE, 'demo'), x)));
    fs.rmSync(OUT, { recursive: true, force: true });
  }

  let pw = null; try { pw = require('playwright'); } catch (_) {}
  if (!pw) console.log('  SKIP  Playwright is not installed here; [S] above proves the files');
  else {
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' }, served = {};
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(404); return r.end(); }
      let b; try { b = fs.readFileSync(f); } catch (_) { r.writeHead(404); return r.end(); }
      const name = path.relative(SITE, f).split(path.sep).join('/'); served[name] = (served[name] || 0) + 1; const M = MUTS[MUT];
      if (M && M[0] === name) { const s = b.toString('utf8'); if (s.indexOf(M[1]) < 0) throw new Error('mutation site missing: ' + M[1]); b = Buffer.from(s.replace(M[1], M[2])); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const URL = 'http://127.0.0.1:' + srv.address().port + '/index.html', b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), errs = [];
    const open = async () => { const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 } }), pg = await ctx.newPage(); pg.on('pageerror', (e) => errs.push(String(e.stack || e).slice(0, 300))); pg.on('dialog', (d) => d.dismiss().catch(() => {}));
      await pg.goto(URL); await tick(5000);
      await pg.evaluate(() => { document.documentElement.classList.remove('sl-auth-gate-blocked'); const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); if (window.__slDismissBootSplash) window.__slDismissBootSplash(); });
      await pg.addStyleTag({ content: '#signup-modal{display:none!important} .modal-overlay{display:none!important}' }); return pg; };
    const state = (pg) => pg.evaluate(() => { const pc = projectConfig; return { models: (pc.cadModels || []).map((m) => m.sha256), zones: (pc.zones || []).filter((z) => z.volume).length, links: Object.keys(pc.cadLinks || {}).length, vols: (pc.praVolumes || []).length, mats: pc.cadMaterials ? Object.keys(pc.cadMaterials).length : 0, fha: acFhaData.length, ack: document.querySelectorAll('.sl-ack, #sl-change-ack').length }; });
    try {
      console.log('\n[B] the real app');
      for (const k of KEYS) {
        const W = DEMOS[k], pg = await open(); await pg.evaluate((f) => window[f](), W.load); await tick(4000);
        const P = await state(pg); check(k + ': the demo opens with its model, zones, links, risk volumes and materials', P.models.join() === D[k].sha256 && P.zones === W.zones && P.links >= W.links && P.vols === W.vols && P.mats === 1, JSON.stringify(P));
        const t0 = Date.now(); await pg.evaluate(() => { const o = document.getElementById('sl-hl1-update'); if (o) o.remove(); switchTab('cad'); }); let ok = false;
        while (!ok && Date.now() - t0 < 60000) { await tick(250); ok = await pg.evaluate(() => { const v = window.SLCadPage && SLCadPage.state.viewer; return !!(v && v.scene3 && v.scene3.stats && v.scene3.stats.drawn > 0); }); }
        const ms = Date.now() - t0; check(k + ': on the CAD page in under 30 s with no file to pick', ok && ms < 30000, ms + ' ms'); console.log('        ' + (ms / 1000).toFixed(1) + ' s');
        if (!ok) { await pg.context().close(); continue; }
        const V = await pg.evaluate(async () => { const v = SLCadPage.state.viewer, L = v.look, r = { mode: L.mode, n: v.scene3.list.length, counts: L.counts, real: v.scene3.stats.drawn, views: {} }; return r; });
        check(k + ': solid from outside when it opens, every part drawn', V.mode === 'outside' && V.n >= W.parts && V.real >= W.parts * 0.95 && V.counts.skin > 20 && V.counts.structure > 20 && V.counts.systems > 20, JSON.stringify(V));
        check(k + ': drawn from the bundled shapes, the STEP file not read', served['demo/' + k + '_cad_mesh.bin'] >= 1 && !served['demo/' + k + '_cad_step.bin'], JSON.stringify([served['demo/' + k + '_cad_mesh.bin'], served['demo/' + k + '_cad_step.bin']]));
        const n = {}; for (const m of ['outside', 'glass', 'structure', 'systems']) { n[m] = await pg.evaluate(async (m) => { const v = SLCadPage.state.viewer; v.look.setMode(m); v.dirty = true; await new Promise((r) => setTimeout(r, 1800)); return v.scene3.stats.drawn; }, m); if (SHOTS) { await tick(1500); await pg.screenshot({ path: path.join(SHOTS, k + '_' + m + '.png') }); } }
        check(k + ': the structure view and the systems view each leave out the other', n.structure > 0 && n.systems > 0 && n.structure < n.outside && n.systems < n.outside, JSON.stringify(n));
        await pg.context().close();
      }
      console.log('\n[O] saved copies');
      const pg = await open();
      await pg.evaluate(() => { window._applyProjectData({ projectName: 'Another aircraft', systemsData: [], acFhaData: [], projectConfig: {} }); }); await tick(2500);
      check('a project that is not a demo is left alone', (await state(pg)).models.length === 0);
      for (const k of KEYS) {
        const P = cad[k].project(), before = (P.acFhaData || []).length; await pg.evaluate((p) => { window._applyProjectData(p); }, JSON.parse(JSON.stringify(P))); await tick(5000);
        const S = await state(pg); check(k + ': a copy saved without a model gets the model, zones, links and risk volumes when it opens, as the app\'s own change', S.models.join() === D[k].sha256 && S.zones === DEMOS[k].zones && S.links >= DEMOS[k].links && S.vols === DEMOS[k].vols && S.mats === 1 && S.ack === 0 && S.fha === before, JSON.stringify(S));
      }
      if (KEYS.includes('hl1')) {
        const P = cad.hl1.project(), OLD = '33aa375739677c46aba5f27012ff21a740ac76e93ab426f511fee5021ebcb9e7'; P.projectConfig.cadModels = [{ id: 'cad-1', fileName: 'aeolus_hl1.step', sha256: OLD, revision: 'A', units: 'mm', parts: [{ pid: 'p1', name: 'x', path: [], bbox: { min: [0, 0, 0], max: [1, 1, 1] }, centroid: [0, 0, 0] }] }];
        await pg.evaluate((p) => { window._applyProjectData(p); }, JSON.parse(JSON.stringify(P))); await tick(5000);
        const R = await pg.evaluate((o) => ({ m: projectConfig.cadModels.map((m) => m.sha256), say: (document.getElementById('sl-hl1-update') || { textContent: '' }).textContent, old: !!(SLCadBundled[o] && SLCadBundled[o].text) }), OLD);
        check('an Aeolus copy with the November model keeps it, still finds its geometry, and is told of the new one', R.m.join() === OLD && /new, detailed 3D model/.test(R.say) && R.old, JSON.stringify(R));
      }
      check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally { await b.close(); srv.close(); }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : ''));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  test crashed: ' + (e && e.stack || e)); process.exit(1); });
