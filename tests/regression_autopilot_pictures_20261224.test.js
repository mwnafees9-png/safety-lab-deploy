#!/usr/bin/env node
/*
 * Regression (24 Dec 2026): the pictures beside the zonal and particular risk Autopilots' questions are the real 3D model.
 *   Waqas, on the disc screen of the PRA Autopilot: "why are these still appearing as boxy geometry rather than actual CAD files?"
 *   [S] every mark names its parts; every unit asked about is in the picture and the legend (no slice); the pins.
 *   [B] the real app: Aeolus and Barracuda. The overview, the engine discs, a risk's question and each kind of zone question
 *       draw the model (no sketch); the picture is not blank, the danger red, the zone navy and each asked part's color are in
 *       it; the right wing is at the top seen from above; going back is instant; the reports' pictures still come out;
 *       with no geometry on the computer the sketch says it is one, and why; no page errors.
 * MUTATION PROOFS: SL_AP_MUTATE=sketch (always the sketch) | nopids (the marks lose their parts) | mirror (seen from below). Each turns this red.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? '  -- ' + String(d).slice(0, 500) : '')); } };
const SITE = path.join(__dirname, '..', 'site'), MUT = process.env.SL_AP_MUTATE || '';
const MUTS = { sketch: ['autopilot_ui.js', "if (S && S.scene && S.hasModel())", 'if (false)'], nopids: ['cad_shots.js', '_arr(m.pids).forEach(', '_arr([]).forEach('], mirror: ['cad_shots.js', 'side ? SIDE : PLAN;', 'side ? SIDE : [0, 0, -1];'] };
if (MUT && !MUTS[MUT]) { console.error('unknown mutation ' + MUT); process.exit(3); }
const read = (n) => { let s = fs.readFileSync(path.join(SITE, n), 'utf8'); const M = MUTS[MUT]; if (M && M[0] === n) { if (s.indexOf(M[1]) < 0) { console.error('mutation anchor missing'); process.exit(3); } s = s.replace(M[1], M[2]); } return s; };
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  console.log('regression_autopilot_pictures_20261224' + (MUT ? ' [mutation ' + MUT + ']' : ''));
  console.log('\n[S] static');
  const P = read('pra_autopilot.js'), Z = read('zsa_autopilot.js'), I = read('index.html');
  for (const [n, s] of [['PRA', P], ['ZSA', Z]]) {
    const marks = s.split('\n').filter((l) => /\bmarks: /.test(l) && !/\.figure\(/.test(l) && !/marks: q\.marks/.test(l));
    check('S1 ' + n + ': every mark beside a question names its parts or its disc', marks.length > 1 && marks.every((l) => /pids: |disc: |marks: s[sf]\.marks/.test(l)), marks.filter((l) => !/pids: |disc: |marks: s[sf]\.marks/.test(l)).join(' '));
    check('S2 ' + n + ': no picture or legend leaves out a unit that is asked about', marks.concat(s.split('\n').filter((l) => /\blegend: /.test(l))).every((l) => !/\.slice\(0, \d\)/.test(l)));
  }
  check('S3 pins: cad_shots 1.4, autopilot_ui 1.11, zsa_autopilot 1.14, pra_autopilot 2.15', ['cad_shots.js?v=1.4"', 'autopilot_ui.js?v=1.11"', 'zsa_autopilot.js?v=1.14"', 'pra_autopilot.js?v=2.15"'].every((x) => I.indexOf(x) > 0));
  let pw = null; try { pw = require('playwright'); } catch (_) {}
  if (!pw) console.log('  SKIP  Playwright is not installed here; [B] needs the real app');
  else {
    console.log('\n[B] the real app');
    const T = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
    const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); let b; try { b = MUTS[MUT] && MUTS[MUT][0] === path.basename(f) ? Buffer.from(read(path.basename(f))) : fs.readFileSync(f); } catch (_) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), errs = [];
    try {
      const open = async (load) => { const pg = await (await b.newContext({ viewport: { width: 1700, height: 1200 } })).newPage(); pg.on('pageerror', (e) => errs.push(String(e.stack || e).slice(0, 300))); await pg.goto('http://127.0.0.1:' + srv.address().port + '/index.html'); await tick(5000);
        await pg.evaluate(() => { document.documentElement.classList.remove('sl-auth-gate-blocked'); const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); if (window.__slDismissBootSplash) window.__slDismissBootSplash(); }); await pg.addStyleTag({ content: '#signup-modal,.modal-overlay{display:none!important}' });
        await pg.evaluate((f) => window[f](), load); await tick(5000); await pg.evaluate(() => { const o = document.getElementById('sl-hl1-update'); if (o) o.remove(); }); return pg; };
      // waits for the picture on screen, then measures each view's colors: near(color) = share of pixels close to it
      const look = (pg, cols) => pg.evaluate(async (cols) => {
        const t0 = Date.now(), vis = () => [...document.querySelectorAll('[data-slap-3d], .slap-pic')].find((x) => x.offsetParent); let h;
        for (;;) { h = vis(); if (h && h.matches('[data-slap-3d]')) { const v = [...h.querySelectorAll('[data-slap-view]')]; if (h.querySelector('[data-slap-sketch]')) return { kind: 'sketch', note: h.querySelector('[data-slap-sketch]').textContent }; if (v.length && v.every((x) => x.querySelector('img'))) break; } else if (h && h.querySelector('svg')) return { kind: 'sketch', note: '' }; if (Date.now() - t0 > 90000) return { kind: 'timeout' }; await new Promise((r) => setTimeout(r, 100)); }
        const out = { kind: 'model', ms: Date.now() - t0, legend: h.querySelector('.slap-legend') ? h.querySelector('.slap-legend').textContent : '', views: [] };
        for (const im of h.querySelectorAll('img')) { await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, N = d.length / 4, r = { ink: 0, w: c.width, h: c.height, near: cols.map(() => 0), redTop: 0, redBottom: 0 };
          for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2]; if (R + G + B < 740) r.ink++; cols.forEach((k, j) => { const H = (x, y, z) => { const m = Math.max(x, y, z), n = Math.min(x, y, z); if (m - n < 40) return null; const f = m - n; return ((m === x ? (y - z) / f + 6 : m === y ? (z - x) / f + 2 : (x - y) / f + 4) * 60) % 360; }, a = H(R, G, B), q = H(k[0], k[1], k[2]); if (a != null) { let e = Math.abs(a - q); if (e > 180) e = 360 - e; if (e < 12) r.near[j]++; } }); if (R > 150 && G < 0.8 * R && B < 0.8 * R) { if ((i / 4 / c.width | 0) < c.height / 2) r.redTop++; else r.redBottom++; } }
          r.ink /= N; r.near = r.near.map((x) => x / N); out.views.push(r); }
        return out; }, cols);
      const RED = [224, 49, 49], NAVY = [22, 36, 92], hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      const pg = await open('loadHL1Demo');
      await pg.evaluate(() => switchTab('pra')); await tick(1000);
      const O = await look(pg, [RED]); check('B1 the PRA overview is the aircraft with every danger area on it', O.kind === 'model' && O.views.length === 2 && O.views[0].ink > 0.05 && O.views[0].near[0] > 0.02, JSON.stringify(O));
      const R = await pg.evaluate(() => SLPraAuto.compute().risks.map((r) => ({ k: r.key, kind: r.kind, side: r.discs ? r.discs[0].center[1] : 0, q: r.questions.map((q) => ({ rule: q.rule, colors: [...new Set((q.marks || []).map((m) => m.color))], n: q.marks.length, lg: q.legend.length })) })));
      const left = R.find((r) => r.kind === 'ROTOR' && r.side < 0), right = R.find((r) => r.kind === 'ROTOR' && r.side > 0);
      const disc = async (k) => { await pg.evaluate((k) => { SLPraAuto.ui.risk(k); SLPraAuto.ui.editInputs(k); }, k); await tick(300); return look(pg, [RED]); };
      const L = await disc(left.k), Rt = await disc(right.k);
      check('B2 the screen he asked about: the discs in an engine, on the real aircraft', L.kind === 'model' && L.views[0].ink > 0.05 && L.views[0].near[0] > 0.005 && L.views[1].near[0] > 0.005 && /the discs/.test(L.legend) && /danger area/.test(L.legend), JSON.stringify(L));
      check('B3 seen from above the nose is left and the right wing is at the top; the band widens to the far side: up from a left engine, down from a right one', L.kind === 'model' && Rt.kind === 'model' && L.views[0].redTop > 2 * L.views[0].redBottom && Rt.views[0].redBottom > 2 * Rt.views[0].redTop, JSON.stringify([L.views, Rt.views]));
      const back = await disc(left.k); check('B4 going back to a picture already drawn shows it at once', back.kind === 'model' && back.ms < 1500, back.ms + ' ms');
      const wq = R.find((r) => r.q.length && r.kind !== 'ROTOR'); await pg.evaluate((k) => { SLPraAuto.ui.risk(k); SLPraAuto.ui.step(1); }, wq.k); await tick(300);
      const Q = await look(pg, wq.q[0].colors.map(hex)); check('B5 a particular risk question: each unit asked about in its own color', Q.kind === 'model' && Q.views[0].near.every((x) => x > 0.0002) && wq.q[0].colors.length === wq.q[0].lg, JSON.stringify([wq.q[0], Q]));
      await pg.evaluate(() => { switchTab('zsa'); SLZsaAuto.ui.zone(null); }); await tick(1000);
      const zo = await look(pg, [RED]); check('B6 the ZSA overview is the whole aircraft', zo.kind === 'model' && zo.views.length === 2 && zo.views[0].ink > 0.05, JSON.stringify(zo));
      const Zs = await pg.evaluate(() => SLZsaAuto.compute().zones.map((z) => ({ c: z.code, q: z.questions.map((q) => ({ rule: q.rule, colors: [...new Set((q.marks || []).map((m) => m.color))] })) })));
      for (const rule of ['HOT', 'TOGETHER', 'DRAIN']) {
        const z = Zs.find((z) => z.q.some((q) => q.rule === rule)); if (!z) { check('B7 ' + rule + ': the demo has one', false); continue; } const i = z.q.findIndex((q) => q.rule === rule);
        await pg.evaluate(([c, i]) => { SLZsaAuto.ui.zone(c); SLZsaAuto.ui.step(i); }, [z.c, i + 1]); await tick(300);
        const v = await look(pg, z.q[i].colors.map(hex)); check('B7 ' + rule + ' in ' + z.c + ': where the zone is, then close up twice, the parts in their colors, the zone named', v.kind === 'model' && v.views.length === 3 && z.q[i].colors.every((_, j) => v.views[1].near[j] > 0.0002 && v.views[2].near[j] > 0.0002) && /the zone/.test(v.legend), JSON.stringify([z.q[i], v]));
      }
      const cap = await pg.evaluate(async () => { const r = SLPraAuto.compute().risks[0], v = SLCadShots.views({ kind: 'pra', riskKey: r.key })[0], c = await SLCadShots.capture({ kind: 'pra', riskKey: r.key }, v.id, { w: 400, h: 250 }); return c.png.length; }); check('B8 the reports\' own pictures still come out after these', cap > 5000, cap);
      // faint is the default; the skin on is a choice, in the questions and in the reports
      const px = (sub, id) => pg.evaluate(async ([sub, id]) => { const c = await SLCadShots.capture(sub, id, { w: 800, h: 500 }), im = new Image(); im.src = c.png; await im.decode(); const k = document.createElement('canvas'); k.width = 800; k.height = 500; const g = k.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 800, 500).data; let ink = 0, sat = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); if (lo < 246) ink++; if (hi - lo > 60) sat++; } return { ink: ink / 4e5, sat: sat / 4e5, png: c.png.length, label: c.label }; }, [sub, id]);
      const FS = await pg.evaluate(() => { const r = SLPraAuto.compute().risks.find((x) => x.kind === 'ROTOR'), sub = { kind: 'pra', riskKey: r.key }, V = SLCadShots.views(sub); return { sub, id: V[0].id, all: V.every((v) => v.lit.skin !== 'on'), on: V.map(SLCadShots.skinOn).every((v) => v.default === false && v.lit.skin === 'on' && /, skin on$/.test(v.label)) }; });
      const F1 = await px(FS.sub, FS.id), F2 = await px(FS.sub, FS.id + '@skin');
      check('B8a report pictures: faint by default, and the same view with the skin on is another picture', FS.all && FS.on && F1.png !== F2.png && F1.ink > 0.1 && F2.ink > 0.1 && /skin on/.test(F2.label), JSON.stringify([FS, F1, F2]));
      const SW = await pg.evaluate(async () => { switchTab('pra'); const w = (ms) => new Promise((r) => setTimeout(r, ms)), h = () => [...document.querySelectorAll('[data-slap-3d]')].find((x) => x.offsetParent), full = async () => { for (let i = 0; i < 120; i++) { await w(250); const x = h(); if (x && [...x.querySelectorAll('[data-slap-view]')].every((v) => v.querySelector('img'))) return x.querySelector('img').src; } return null; };
        await w(800); const p = () => [...h().querySelectorAll('[data-slap-skin]')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent).join(); const a = await full(), pa = p(); h().querySelector('[data-slap-skin="on"]').click(); const b = await full(), pb = p(); h().querySelector('[data-slap-skin="faint"]').click(); const c = await full(); return { pa, pb, differ: !!a && !!b && a !== b, back: a === c }; });
      check('B8b the switch beside a question picture: Faint first, Skin on redraws it, and back again', SW.pa === 'Faint' && SW.pb === 'Skin on' && SW.differ && SW.back, JSON.stringify(SW));
      const vp = pg.viewportSize(); const WI = []; for (const w of [1280, 1500]) { await pg.setViewportSize({ width: w, height: 900 }); await tick(400); WI.push(await pg.evaluate(() => { const h = [...document.querySelectorAll('[data-slap-3d]')].find((x) => x.offsetParent), c = h.closest('.slap-card').getBoundingClientRect(); return [...h.querySelectorAll('figure')].every((f) => f.getBoundingClientRect().right <= c.right) && h.closest('.slap-grid').getBoundingClientRect().width <= c.width; })); } await pg.setViewportSize(vp); await tick(300);
      check('B8c on a laptop screen the picture and its text stay inside their card', WI.every(Boolean), JSON.stringify(WI));
      const RG = await pg.evaluate(() => { const r = SLPraAuto.compute().byKey['rotor-1'], far = Math.max(...r.hits.map((u) => Math.min(...r.discs.map((d) => Math.min(...[u.bbox.min[1], u.bbox.max[1]].map((y) => Math.abs(y - d.center[1]))))))); const V = SLCadShots.views({ kind: 'pra', riskKey: 'rotor-1' })[0], S = SLCadShots.scene({ volumes: r.shapes }, {})[0]; const reach = (L) => Math.max(...L.filter((v) => v.fans).flatMap((v) => v.fans.map((P) => Math.max(...P.map((q) => q[1]))))); return { far, drawn: Math.min(...V.lit.volumes.map((v) => v.range)), y0: r.discs[0].center[1], top: reach(S.lit.volumes) }; });
      check('B10a the drawn burst bands reach every unit the list counts: none lies past the end of the band', RG.far > 30000 && RG.drawn >= RG.far && RG.top - RG.y0 >= RG.far, JSON.stringify(RG));
      // the itemized lists in the reports
      const IT = await pg.evaluate(() => { const rs = SLPraAuto.compute().risks, T = {}; SLPraAuto.sections({ C: {}, dark: false }).forEach((s) => s.blocks.forEach((b) => { if (b.k === 'table') T[b.name] = b.rows; }));
        const bad = []; let n = 0; rs.forEach((r) => (r.kind === 'ROTOR' ? [[ 'items-' + r.key, r.hits.map((u) => u.pid), r.runs ]] : r.sources.map((s) => ['items-' + r.key + '-' + s.id, s.hits, s.runs])).forEach(([k, h, runs]) => { if (!r.praId || !(h.length + runs.length)) return; n++; const t = T[k]; if (!t || t.length !== h.length + runs.length || t.some((x, i) => x['#'] !== String(i + 1) || !x.Equipment || !x.System || !x.Zone || !x['Worst outcome if its system is lost'])) bad.push(k); }));
        return { n, bad, band: (T['items-rotor-1'] || []).every((x) => /^±\d+° /.test(x['Narrowest band'])), gone: !Object.keys(T).some((k) => /^(bandunits|srcunits)-/.test(k)) }; });
      check('B11 every particular risk\'s report lists what it can hit item by item: one numbered row per unit and run, with system, zone and worst outcome', IT.n > 8 && !IT.bad.length && IT.band && IT.gone, JSON.stringify(IT));
      const ZI = await pg.evaluate(() => { const z = SLZsaAuto.compute().zones.find((z) => z.units.length > 4), o = SLZsaTypeHazards.section(z, SLZsaAuto.compute().cadId), t = o.blocks.filter((b) => b.type === 'table' && /-items-/.test(b.id)); return { n: t.length, ok: t.every((x) => x.rows.length && x.rows.every((r, i) => r[0] === String(i + 1) && r.every(Boolean))) }; });
      check('B12 a zone\'s report lists what each kind of equipment\'s hazards can reach, item by item', ZI.n > 0 && ZI.ok, JSON.stringify(ZI));
      // a copy with our earlier model is offered the new one, and gets it on a click, keeping what the person added
      const cadD = require(path.join(__dirname, '..', 'tools', 'demo', 'cad_common', 'demos.js')), old = cadD.hl1.project();
      old.projectConfig.cadModels = [{ id: 'cad-1', fileName: 'aeolus_hl1.step', sha256: '33aa375739677c46aba5f27012ff21a740ac76e93ab426f511fee5021ebcb9e7', revision: 'A', units: 'mm', parts: [{ pid: 'p1', name: 'x', path: [], bbox: { min: [0, 0, 0], max: [1, 1, 1] }, centroid: [0, 0, 0] }] }];
      old.projectConfig.zones = [{ id: 'z-901', code: 'Z-AFTE', name: 'Aft', parentId: null, equipment: [], volume: null }, { id: 'z-902', code: 'Z-MINE', name: 'My zone', parentId: null, equipment: [], volume: null }];
      const UP = await pg.evaluate(async (p) => { window._applyProjectData(p); const w = (ms) => new Promise((r) => setTimeout(r, ms)); await w(3000); const d0 = SLDemoCad.outdated(); let o = null; for (let i = 0; i < 30 && !o; i++) { await w(500); const h = document.getElementById('sl-hl1-update'); if (h) h.remove(); o = document.getElementById('sl-demo-model'); } if (!o) return { d0, offer: false };
        o.querySelector('[data-m="yes"]').click(); await w(4000); const z = projectConfig.zones; return { d0, offer: true, sha: projectConfig.cadModels.map((m) => m.sha256.slice(0, 8)).join(), n: z.length, mine: z.some((x) => x.code === 'Z-MINE'), kept: (z.find((x) => x.code === 'Z-AFTE') || {}).id, dup: z.length - new Set(z.map((x) => x.id)).size, links: Object.keys(projectConfig.cadLinks).length, after: SLDemoCad.outdated() }; }, JSON.parse(JSON.stringify(old)));
      check('B13 a saved copy with the November model is offered the new one and gets it on a click; an added zone stays, a shared zone keeps its id', UP.offer && UP.d0 === 'hl1' && UP.sha === 'c4502f0c' && UP.n === 48 && UP.mine && UP.kept === 'z-901' && UP.dup === 0 && UP.links >= 240 && UP.after === null, JSON.stringify(UP));
      // the same copy under a name of the person's own, with the corner box turned away: the pictures say it, and the button does it
      const NB = await pg.evaluate(async (p) => { p.projectName = 'My freighter study'; const cur = JSON.parse(JSON.stringify((await SLDemoCad.load('hl1')).projectConfig)); Object.assign(p.projectConfig, cur); p.projectConfig.cadModels[0].sha256 = '33aa375739677c46aba5f27012ff21a740ac76e93ab426f511fee5021ebcb9e7'; window._applyProjectData(p); const w = (ms) => new Promise((r) => setTimeout(r, ms)); await w(2500); switchTab('pra'); SLPraAuto.reset(); SLPraAuto.render(); SLCcaReport.get('pra').render(); await w(2500); const box = document.getElementById('sl-demo-model'); if (box) box.querySelector('[data-m="no"]').click(); const n = [...document.querySelectorAll('[data-demo-model]')].filter((x) => x.offsetParent); if (!n.length) return { n: 0, out: SLDemoCad.outdated(), name: projectName }; n[0].querySelector('button').click(); await w(5000); return { n: n.length, sha: projectConfig.cadModels.map((m) => m.sha256.slice(0, 8)).join(), left: [...document.querySelectorAll('[data-demo-model]')].filter((x) => x.offsetParent).length }; }, JSON.parse(JSON.stringify(old)));
      check('B14 a renamed copy with the earlier model says so beside its pictures, and one button puts the new one in', NB.n > 0 && NB.sha === 'c4502f0c' && NB.left === 0, JSON.stringify(NB));
      // no geometry on this computer: the sketch, saying so
      const sk = await pg.evaluate(async () => { const e = SLCadZonal.model(SLCadZonal.latestCadId()); SLCadShots.dispose(); e.sha256 = 'f'.repeat(64); switchTab('zsa'); SLZsaAuto.ui.zone(null); await new Promise((r) => setTimeout(r, 7000)); const h = [...document.querySelectorAll('[data-slap-3d]')].find((x) => x.offsetParent), n = h && h.querySelector('[data-slap-sketch]'); return { svg: !!(h && h.querySelector('svg')), note: n ? n.textContent : '' }; });
      check('B9 with no geometry on this computer no zone boxes are drawn: it says why and what to do', !sk.svg && /not on this computer/.test(sk.note) && /Import it/.test(sk.note), JSON.stringify(sk));
      await pg.context().close();
      const p2 = await open('loadSoraShowcase'); await p2.evaluate(() => switchTab('zsa')); await tick(1000); const B = await look(p2, [RED]); check('B10 another demo aircraft (Barracuda) draws too', B.kind === 'model' && B.views[0].ink > 0.03, JSON.stringify(B));
      check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
    } finally { await b.close(); srv.close(); }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed' + (MUT ? '  (mutation: ' + MUT + ')' : ''));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('  FAIL  test crashed: ' + (e && e.stack || e)); process.exit(1); });
