#!/usr/bin/env node
/*
 * Regression: the Petrel BW-250 demo (a blended wing body airliner, 14 Dec 2026).
 *
 * The Petrel is an invented aircraft. It must never name a real program, and it must stay the most complete demo in the
 * tool: every analysis filled, a CAD model with the systems inside, and the Autopilots answered. This suite pins:
 *   [N] no real aircraft, company or program is named anywhere in the demo
 *   [W] the wiring: picker entry, loader, index.html tags; the demo is listed for every account
 *   [B] the project that the builder makes: its size, its links, and that nothing points at something that is not there
 *   [C] the CAD model: made by tools/demo/petrel_cad, the same bytes every time, every unit inside its zone and linked
 *   [A] in the real app: the demo loads with no page error, the three plans are ready, the Interdependence, MAC and CoFFE
 *       Autopilots are sent for every failure condition, the ten human factors steps are signed, and the Golden Thread
 *       flags exactly the top level fault trees that do not meet their target
 *
 * THE RULE ON NUMBERS (Waqas, 14 Dec 2026: "we cant fabricate reliability numbers to meet the budgets"). A part's failure
 * rate is what it is. Nothing in the demo is tuned to make a tree pass, and this suite holds no count of trees that must
 * pass or fail. A tree that misses its target is a finding, shown on the Golden Thread.
 *
 * Run: node tests/regression_petrel_demo.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), crypto = require('crypto'), os = require('os');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' : ' + d : '')); } };
const REPO = path.join(__dirname, '..'), SITE = path.join(REPO, 'site'), TOOL = path.join(REPO, 'tools', 'demo', 'petrel_cad');
const S = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const finish = () => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); };

const FILES = ['demo_showcase_petrel.js', 'petrel_showcase.js', 'demo/petrel_plans.js', 'demo/petrel_apx.js', 'demo/petrel_hf.js', 'demo/petrel_cad_data.js'];
const src = {}; FILES.forEach(f => { src[f] = S(f); });
const picker = S('demo_picker.js'), index = S('index.html');

// ---- [N] an invented aircraft ---------------------------------------------------------------------------------------
console.log('\n[N] no real program is named');
const FORBIDDEN = ['jetzero', 'jet zero', 'jet1', 'pathfinder', 'natilus', 'x-48', 'boeing', 'airbus', 'maveric', 'windrunner', 'northrop'];
const tools = fs.readdirSync(TOOL).filter(f => /\.js$/.test(f)).map(f => ['tools/demo/petrel_cad/' + f, fs.readFileSync(path.join(TOOL, f), 'utf8')]);
const everything = FILES.map(f => [f, src[f]]).concat(tools);
FORBIDDEN.forEach(w => { const hit = everything.filter(([, s]) => s.toLowerCase().indexOf(w) >= 0).map(([f]) => f); check('[N] no reference to "' + w + '"', hit.length === 0, 'found in ' + hit.join(', ')); });
check('[N] no Z4 designation', everything.every(([, s]) => !/\bZ4\b/.test(s)));
check('[N] the picker entry names only the Petrel', /Petrel BW-250/.test(picker) && FORBIDDEN.every(w => picker.toLowerCase().indexOf(w) < 0));

// ---- [W] wiring -----------------------------------------------------------------------------------------------------
console.log('\n[W] wiring');
check('[W] the picker has the Petrel entry with its loader and its gate', /loader:\s*'loadPetrelDemo'/.test(picker) && /gate:\s*'slPetrelVisible'/.test(picker));
check('[W] the loader lists the demo for every account', /var PETREL_PUBLIC = true;/.test(src['petrel_showcase.js']));
check('[W] index.html loads the loader and pins the demo source', /petrel_showcase\.js\?v=\d+/.test(index) && /SL_SHOWCASE_PETREL_SRC\s*=\s*'demo_showcase_petrel\.js\?v=\d+'/.test(index));
check('[W] the loader exposes loadPetrelDemo and slPetrelVisible', /window\.loadPetrelDemo\s*=/.test(src['petrel_showcase.js']) && /window\.slPetrelVisible\s*=/.test(src['petrel_showcase.js']));
check('[W] the loader names the CAD files and the three Autopilot answer files', ['demo/petrel_cad_step.js', 'demo/petrel_plans.js', 'demo/petrel_apx.js', 'demo/petrel_hf.js'].every(f => src['petrel_showcase.js'].indexOf(f) >= 0 && fs.existsSync(path.join(SITE, f))));
check('[W] the loader signs the zones again after the Autopilots', /signZones\(\)/.test(src['petrel_showcase.js']));

// ---- [B] the project ------------------------------------------------------------------------------------------------
console.log('\n[B] the project the builder makes');
function sandbox() {
    const sb = { console: { log() {}, warn() {}, error() {}, info() {} }, Math, JSON, Object, Array, String, Number, Date, Map, Set, RegExp, Error, Promise, isFinite, parseFloat, parseInt, Symbol, setTimeout: () => 0 };
    sb.window = sb; sb.globalThis = sb; sb.self = sb; vm.createContext(sb); return sb;
}
const sb = sandbox();
['demo_kit.js', 'demo_showcase_petrel.js'].forEach(f => vm.runInContext(S(f), sb, { filename: f }));
const P = JSON.parse(JSON.stringify(sb.SL_SHOWCASE_PETREL.build())), T = sb.SL_SHOWCASE_PETREL.tables;
const P2 = JSON.parse(JSON.stringify(sb.SL_SHOWCASE_PETREL.build()));
check('[B] the builder gives the same project every time', JSON.stringify(P) === JSON.stringify(P2));
const fcCodes = new Set(P.acFhaData.map(r => r.fcId)), sysFc = P.systemsData.reduce((n, s) => n + s.fha.length, 0);
check('[B] 42 aircraft functions and 84 aircraft failure conditions', P.acFunctionsData.length === 42 && fcCodes.size === 84, P.acFunctionsData.length + ' / ' + fcCodes.size);
check('[B] at least 36 systems, 115 system failure conditions, 270 parts and 150 allocation trees', P.systemsData.length >= 36 && sysFc >= 115 && P.itemsData.length >= 270 && P.ftaPages.filter(p => !p.verifies).length >= 150,
    [P.systemsData.length, sysFc, P.itemsData.length, P.ftaPages.filter(p => !p.verifies).length].join(' / '));
check('[B] 64 zones, 22 particular risks, at least 50 common mode rows, FMEA rows for every used part', P.zsaData.length === 64 && P.praData.length === 22 && P.cmaData.length >= 50 && P.fmeaData.length >= 340, [P.zsaData.length, P.praData.length, P.cmaData.length, P.fmeaData.length].join(' / '));
// node ids unique, transfers resolve, every allocation tree has its verification mirror
const ids = new Set(), dup = [], pageIds = new Set(P.ftaPages.map(p => p.id)), badT = [];
const walk = (n, f) => { if (!n) return; f(n); (n.children || []).forEach(c => walk(c, f)); };
P.ftaPages.forEach(p => walk(p.root, n => { if (ids.has(n.id)) dup.push(n.id); ids.add(n.id); if (n.gateType === 'TRANSFER' && !pageIds.has(n.linkedPageId)) badT.push(p.id + ' -> ' + n.linkedPageId); }));
check('[B] no node id is used twice and every transfer points at a page that exists', dup.length === 0 && badT.length === 0, dup.slice(0, 3).join(',') + ' ' + badT.slice(0, 3).join(','));
check('[B] every allocation tree has a verification tree', P.ftaPages.filter(p => !p.verifies).every(p => P.ftaPages.some(q => q.verifies === p.id)));
// every Catastrophic and Hazardous aircraft failure condition has an aircraft level tree
const worst = {}; P.acFhaData.forEach(r => { const k = { Catastrophic: 4, Hazardous: 3, Major: 2, Minor: 1 }[r.severity] || 0; worst[r.fcId] = Math.max(worst[r.fcId] || 0, k); });
const acTree = new Set(); P.ftaPages.filter(p => p.treeLevel === 'aircraft' && !p.verifies).forEach(p => (p.linkedFhaIds || []).forEach(id => { const r = P.acFhaData.find(x => x.internalId === id); if (r) acTree.add(r.fcId); }));
const noTree = Object.keys(worst).filter(c => worst[c] >= 3 && !acTree.has(c));
check('[B] every Catastrophic and Hazardous aircraft failure condition has an aircraft level fault tree', noTree.length === 0, noTree.join(', '));
// system rows trace to an aircraft row, system matrix rows to a live function, every cell assessed
const acIds = new Set(P.acFhaData.map(r => r.internalId)); let badTrace = 0, badFn = 0, blank = 0;
P.systemsData.forEach(s => { const live = new Set(s.functions.map(f => f.funcId)); s.fha.forEach(r => { if (!acIds.has(r.acTrace)) badTrace++; }); s.fcim.forEach(r => { if (!live.has(r.subId)) badFn++; ['tl', 'pl', 'm'].forEach(k => { if (!r[k + 'Id'] && !r[k + 'Desc'] && !String(r[k + 'Na'] || '').trim()) blank++; }); }); });
check('[B] every system failure condition traces to an aircraft failure condition', badTrace === 0, String(badTrace));
check('[B] every system matrix row names a live system function and no cell is left blank', badFn === 0 && blank === 0, badFn + ' / ' + blank);
// items: every tree event is realized by a part that exists; every part belongs to a system
const itemIds = new Set(P.itemsData.map(i => i.internalId)), sysIds = new Set(P.systemsData.map(s => s.id)); let noItem = 0;
P.ftaPages.forEach(p => walk(p.root, n => { if (n.type === 'basic' && n.realizedByItemId != null && !itemIds.has(n.realizedByItemId)) noItem++; }));
check('[B] every basic event is realized by a part in the project, and every part has its system', noItem === 0 && P.itemsData.every(i => sysIds.has(i.owningSystemId)), String(noItem));
// zones, routes, particular risks
const zoneIds = new Set(P.zsaData.map(z => z.zoneId)), subIds = new Set(P.acFunctionsData.map(f => f.subId));
check('[B] every zone has its record (assessor, method, date, status) and houses only live functions', P.zsaData.every(z => z.assessedBy && /^(drawing-review|mockup|aircraft|analysis|other)$/.test(z.assessMethod) && /^\d{4}-\d{2}-\d{2}$/.test(z.assessedOn) && /^(open|closed)$/.test(z.findingStatus) && (z.housedFunctions || []).every(f => subIds.has(f))));
check('[B] every route passes only through zones that exist and carries parts that exist', P.routingData.length === 10 && P.routingData.every(r => r.routesThroughZones.every(z => zoneIds.has(z)) && r.carriesItems.every(i => P.itemsData.some(x => x.itemId === i))));
check('[B] every particular risk reaches zones that exist and has a scenario with its classification', P.praData.every(r => r.affectedZones.every(z => zoneIds.has(z)) && Array.isArray(r.scenarios) && r.scenarios.length >= 1 && r.scenarios.every(s => s.scnId && (s.fcIds.length || String(s.rationale).trim()) && /^(yes|no|open)$/.test(s.acceptable))));
// FMEA rows link to a failure condition code that exists; event trees and bow ties link to pages that exist
check('[B] every functional FMEA row links to an aircraft failure condition code that exists', P.fmeaData.filter(r => r.fmeaType === 'functional').every(r => fcCodes.has(r.linkedFcId)));
const pc = P.projectConfig;
check('[B] event trees and bow ties link to fault trees and failure conditions that exist', (pc.eventTrees || []).length === 3 && pc.eventTrees.every(e => e.barriers.every(b => !b.linkedPageId || pageIds.has(b.linkedPageId)) && Object.keys(e.consequences).every(k => !e.consequences[k].linkedFcId || fcCodes.has(e.consequences[k].linkedFcId))) && (pc.bowties || []).every(b => pageIds.has(b.ftaPageId)));
check('[B] the mission is 10 hours under Part 25, with two Markov models and six problem reports', pc.regulation === 'part-25' && pc.missionDuration === 10 && (pc.markovModels || []).length === 2 && (pc.problemReports || []).length === 6);
// words: no em dash typed into the data (the CMA status vocabulary is the tool's own)
const txt = JSON.stringify(P).replace(/Closed — Accepted/g, '');
check('[B] no em dash in the demo text', txt.indexOf('—') < 0);
check('[B] the Autopilot answer files and the loader have no em dash', ['petrel_showcase.js', 'demo/petrel_plans.js', 'demo/petrel_apx.js', 'demo/petrel_hf.js'].every(f => src[f].indexOf('—') < 0));

// ---- [C] the CAD model ----------------------------------------------------------------------------------------------
console.log('\n[C] the CAD model');
const GEO = require(path.join(TOOL, 'geometry.js')), ITEMS = require(path.join(TOOL, 'placed.js')), ROUTES = require(path.join(TOOL, 'runs.js')), OLD_SHA = 'e4a2ddc136a5b17949968d1eb65e6d72c177ce5ae3943ad9c1991fecf0cb4eac';
const cadSb = sandbox(); vm.runInContext(src['demo/petrel_cad_data.js'], cadSb); const CAD = cadSb.SL_PETREL_CAD;
check('[C] the geometry has the 64 zones of the zonal analysis, none overlapping', GEO.ZONES.length === 64 && GEO.ZONES.every(z => zoneIds.has(z[0])) && (() => { const Z = GEO.ZONES; for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) { const a = Z[i][1], b = Z[j][1]; if (a[0] < b[1] - 1e-9 && b[0] < a[1] - 1e-9 && a[2] < b[3] - 1e-9 && b[2] < a[3] - 1e-9 && a[4] < b[5] - 1e-9 && b[4] < a[5] - 1e-9) return false; } return true; })());
const outside = ITEMS.filter(i => { const b = GEO.ZONE[i.zone]; return !b || i.pos[0] < b[0] || i.pos[0] > b[1] || i.pos[1] < b[2] || i.pos[1] > b[3] || i.pos[2] < b[4] || i.pos[2] > b[5]; });
check('[C] at least 340 installed units, each inside its zone box, and every zone holds at least one', ITEMS.length >= 340 && outside.length === 0 && GEO.ZONES.every(z => ITEMS.some(i => i.zone === z[0])), ITEMS.length + ' units, outside: ' + outside.slice(0, 3).map(i => i.id).join(','));
{
    const B0 = {}; require(path.join(TOOL, 'items.js')).forEach(i => { B0[i.id] = i; }); const mv = ITEMS.filter(i => JSON.stringify(i.pos) !== JSON.stringify(B0[i.id].pos));
    check('[C] 23 Dec 2026: the 126 units moved into the true body stay in their own zones, and nothing else about a unit changes', ITEMS.length === Object.keys(B0).length && mv.length <= 126 && mv.length > 100 && ITEMS.every(i => ['ident', 'name', 'sys', 'zone', 'pn'].every(k => i[k] === B0[i.id][k])), String(mv.length));
    const R0 = require(path.join(TOOL, 'routes.js')); check('[C] the runs brought inside the body keep their number, kind, size and routing table line', ROUTES.length === R0.length && ROUTES.every((q, k) => ['id', 'kind', 'd', 'rt', 'name'].every(f => q[f] === R0[k][f])));
}
const projItems = new Set(P.itemsData.map(i => i.itemId));
check('[C] every installed unit is a part of the project (same ident)', ITEMS.every(i => projItems.has(i.ident)), ITEMS.filter(i => !projItems.has(i.ident)).slice(0, 3).map(i => i.ident).join(','));
check('[C] the runs the routing table lists are in the CAD model', ['RT-001', 'RT-002', 'RT-003', 'RT-004', 'RT-005', 'RT-006', 'RT-007', 'RT-008', 'RT-009', 'RT-010'].every(rt => ROUTES.some(r => r.rt === rt)) && ROUTES.length >= 36);
const m0 = CAD && CAD.projectConfig && CAD.projectConfig.cadModels && CAD.projectConfig.cadModels[0];
check('[C] the CAD data has one model with at least 1,100 parts, 64 zones with boxes and 14 risk volumes', !!m0 && m0.parts.length >= 1100 && CAD.projectConfig.zones.length === 64 && CAD.projectConfig.zones.every(z => z.volume && z.volume.kind === 'box') && CAD.projectConfig.praVolumes.length === 14, m0 ? String(m0.parts.length) : 'no model');
const links = CAD ? Object.keys(CAD.projectConfig.cadLinks || {}).map(k => CAD.projectConfig.cadLinks[k]) : [];
check('[C] every installed unit is linked to a system that exists in the project', links.length === ITEMS.length && links.every(l => sysIds.has(l.sysId)), links.length + ' links for ' + ITEMS.length + ' units');
const praIds = new Set(P.praData.map(r => r.praId));
check('[C] every risk volume is tied to a particular risk row that exists', !!CAD && CAD.projectConfig.praVolumes.every(v => praIds.has(v.praId)));
{
    const out = path.join(os.tmpdir(), 'petrel_cad_test_' + process.pid + '.step');
    try {
        require(path.join(TOOL, 'make_step.js')).generate(out);
        const sha = crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex');
        check('[C] the December 14 model, kept for the copies saved with it, is still what its STEP writer gives, and the loader knows its fingerprint', sha === OLD_SHA && src['petrel_showcase.js'].indexOf(OLD_SHA) > 0, sha.slice(0, 12));
        check('[C] the demo carries the new solid model', m0.sha256 === CAD.sha256 && CAD.sha256 !== OLD_SHA);
        const stepJs = path.join(SITE, 'demo', 'petrel_cad_step.js');
        const sSb = sandbox(); vm.runInContext(fs.readFileSync(stepJs, 'utf8'), sSb);
        check('[C] the kept STEP text carries that fingerprint', sSb.SL_PETREL_STEP.sha256 === OLD_SHA && crypto.createHash('sha256').update(Buffer.from(sSb.SL_PETREL_STEP.text, 'latin1')).digest('hex') === OLD_SHA);
    } catch (e) { check('[C] the STEP writer runs', false, String(e && e.message || e)); }
    try { fs.unlinkSync(out); } catch (_) {}
}

// ---- [A] in the real app --------------------------------------------------------------------------------------------
(async function main() {
    console.log('\n[A] in the real app');
    let pw = null;
    for (const p of ['playwright', '/home/claude/.npm-global/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
    if (!pw) { console.log('  note  Playwright is not installed on this machine: the browser check did not run'); return finish(); }
    const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
    const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, path.normalize(p)); if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }); s.listen(0, '127.0.0.1', () => res(s)); });
    const browser = await pw.chromium.launch();
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 950 } }), errs = [];
        page.on('dialog', d => d.dismiss().catch(() => {})); page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
        const base = 'http://127.0.0.1:' + srv.address().port;
        // without the address switch and with no account, the demo is not offered
        await page.goto(base + '/index.html');
        await page.waitForFunction(() => typeof window.slPetrelVisible === 'function', null, { timeout: 60000 });
        check('[A] the demo is listed for every account', await page.evaluate(() => window.slPetrelVisible() === true));
        await page.goto(base + '/index.html?demo=petrel');
        await page.waitForFunction(() => typeof loadPetrelDemo === 'function' && typeof switchTab === 'function', null, { timeout: 60000 });
        await page.evaluate(async () => { const g = document.getElementById('sl-auth-gate'); if (g) g.remove(); document.documentElement.classList.remove('sl-auth-gate-blocked'); window.SL_VERIFY_SYNC_OFF = true; await loadPetrelDemo(); });
        await page.waitForTimeout(9000);
        const r = await page.evaluate(async () => {
            const o = {}, pc = projectConfig;
            o.name = projectName; o.fills = ['__slPetrelPlansFill', '__slPetrelApxFill', '__slPetrelHfFill'].map(k => { const x = window[k]; return x ? (x.ok ? 'ok' : (x.problems || []).slice(0, 3).join(' | ')) : 'none'; });
            o.sent = (window.__slPetrelApxFill || {}).sent;
            o.plans = window.SLPlanAuto ? SLPlanAuto.PLANS.map(p => SLPlanAuto.status(p.key).state) : [];
            o.hf = window.SLHfAuto ? SLHfAuto.coverage().map(c => c.answered === c.questions && c.questions > 0) : [];
            o.cad = { models: (pc.cadModels || []).length, zones: (pc.zones || []).length, vols: (pc.praVolumes || []).length, bundled: Object.keys(window.SLCadBundled || {}).length, mats: Object.keys(pc.cadMaterials || {}).length };
            o.zonal = Object.keys(pc.zonalAccepted || {}).length;
            const inv = await invRun(); o.hard = {}; inv.results.filter(x => x.failCount && x.sev === 'hard').forEach(x => { o.hard[x.id] = x.failCount; });
            o.gaps = window.SLPhaseCover ? SLPhaseCover.gaps(acFhaData).length : -1;
            // the Golden Thread flag, against the same figures worked out here: a top level tree (one no other tree reaches) whose verified top misses its own target
            const roots = new Set(_slRootAllocationPages().map(p => String(p.id))), miss = new Set();
            ftaPages.filter(p => !p.verifies && roots.has(String(p.id))).forEach(p => { const m = _findVerificationMirror(p); if (!m) return; const r = SLTopBasis.meets(SLTopBasis.exactTop(m.root), parseFloat(p.targetP), p); if (r && r.pass === false) { miss.add(String(p.id)); miss.add(String(m.id)); } });
            const g = _gtvBuildGraph({}), ns = Array.from(g.nodes.values()).filter(n => n.kind === 'fta');
            const flagged = new Set(ns.filter(n => n.flag === 'target').map(n => String(n.id)));
            o.gt = { expect: miss.size, flagged: flagged.size, same: miss.size === flagged.size && Array.from(miss).every(x => flagged.has(x)), lower: ns.filter(n => n.flag === 'target' && !miss.has(String(n.id))).length, reason: (ns.find(n => n.flag === 'target') || {}).flagReason || '' };
            o.apportion = ftaConfig.apportion;
            return o;
        });
        check('[A] the demo loads under its own name with no page error', /^Petrel BW-250/.test(r.name) && errs.length === 0, errs.slice(0, 3).join(' | '));
        check('[A] the three plans are answered with no problem and each is ready to issue', r.fills[0] === 'ok' && r.plans.length === 3 && r.plans.every(s => s === 'ready'), r.fills[0] + ' ' + r.plans.join(','));
        check('[A] Interdependence, MAC and CoFFE are sent for all 84 failure conditions with no problem', r.fills[1] === 'ok' && r.sent === 84, r.fills[1] + ' sent ' + r.sent);
        check('[A] all ten human factors steps are fully answered with no problem', r.fills[2] === 'ok' && r.hf.length === 10 && r.hf.every(Boolean), r.fills[2] + ' ' + JSON.stringify(r.hf));
        check('[A] the CAD model, its 64 zones, its risk volumes, its materials and the bundled geometry are in the project', r.cad.models === 1 && r.cad.zones === 64 && r.cad.vols === 14 && r.cad.bundled >= 1 && r.cad.mats === 1, JSON.stringify(r.cad));
        check('[A] no flight phase is left out of any aircraft failure condition', r.gaps === 0, String(r.gaps));
        // no count of trees over target is pinned here (see THE RULE ON NUMBERS above); only the kinds of hard finding
        const KNOWN = ['INV-03', 'INV-06', 'MC-01', 'MC-04', 'INV-16'];
        const other = Object.keys(r.hard).filter(k => KNOWN.indexOf(k) < 0);
        check('[A] no new kind of hard integrity finding', other.length === 0, JSON.stringify(r.hard));
        check('[A] the demo uses weighted apportionment (budgets follow what each branch can deliver)', r.apportion === 'weighted', String(r.apportion));
        check('[A] the Golden Thread flags exactly the top level fault trees that miss their target, and their verification trees', r.gt.same && r.gt.flagged > 0, JSON.stringify(r.gt));
        check('[A] no lower level tree is flagged', r.gt.lower === 0, String(r.gt.lower));
        check('[A] the flag says what was verified and what the target is', /^Not meeting its target: verified \d\.\d\de-\d+ per flight hour at the top, against a target of \d\.\d\de-\d+ per flight hour\.$/.test(r.gt.reason), r.gt.reason);
        check('[A] zone findings with a separation argument are signed against the final model', r.zonal >= 100, String(r.zonal));
        // the CAD page opens and draws the model
        await page.evaluate(() => switchTab('cad')); await page.waitForTimeout(6000);
        const cad = await page.evaluate(() => ({ canvas: !!document.querySelector('canvas'), row: /petrel_bw250\.step/.test(document.body.innerText) }));
        check('[A] the CAD page lists the model and draws it', cad.canvas && cad.row && errs.length === 0, JSON.stringify(cad) + ' ' + errs.slice(0, 2).join(' | '));
    } catch (e) { check('[A] the browser check ran', false, String(e && e.stack || e).slice(0, 400)); }
    finally { await browser.close(); srv.close(); }
    finish();
})();
