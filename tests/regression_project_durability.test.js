#!/usr/bin/env node
/*
 * Regression — 20 Aug 2026. Four defects found by building ONE aircraft function end to end
 * on a blank production project, plus the derived invariants that would have caught three of
 * them years earlier.
 *
 *   1. page.linkedFhaId was never written by the human path — the FHA→tree link died on the
 *      next page switch, and everything that resolves "which FC does this tree analyse?"
 *      silently answered "none" on every non-active page.
 *   2. _wrapForUndoAndAutosave's list was short — the aircraft function register, both FCIMs
 *      and EVERY system-level artifact neither pushed undo nor triggered an autosave.
 *   3. initNewProjectState left four stores behind — a blank project came up carrying 16
 *      itemsData rows from the Aeolus demo.
 *   4. The FHA forms let the sub-function and the failure condition disagree, and saved it.
 *
 * WHERE THIS SUITE EARNS ITS KEEP: 2 and 3 are the SAME bug — a hand-typed registry that new
 * artifacts silently fall out of. Asserting "itemsData is now reset" fixes one instance and
 * teaches nobody. So sections [2] and [3] DERIVE their expectations from the source of truth
 * (_snapshotProject for what a project contains; the set of submit / delete globals actually
 * present in site/) and fail when the lists drift. A new artifact now breaks the wall instead
 * of silently not saving. Same reasoning as the flightPhasesData note in initNewProjectState:
 * that one took a year of wrong exposure denominators to notice by eye.
 *
 * Behaviour is EXECUTED in a VM against fixtures wherever the function is pure enough to
 * lift out. Source-text assertions are used only for wiring, which execution cannot see.
 *
 * Run: node tests/regression_project_durability.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const PIN = require('./lib/pinfloor.js');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' — ' + d : '')); } };

const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'site');
const read = f => fs.readFileSync(path.join(SITE, f), 'utf8');
const helpers = read('helpers_modules.js');
const misc    = read('misc_fn_modules.js');
const dataOps = read('data_ops_modules.js');
const support = read('support_modules.js');
const html    = read('index.html');

const X = (src, re, label) => { const m = src.match(re); if (!m) throw new Error('extraction failed: ' + (label || re)); return m[0]; };

/* ============================================================================
 * [1] The FHA → fault-tree link is written to the PAGE, in the form readers expect
 * ==========================================================================*/
console.log('\n[1] page.linkedFhaId — the link survives a page switch');
{
  const srcResolve = X(helpers, /function _resolveLinkedFha\(linkedFhaId\) \{[\s\S]*?\n\}/, '_resolveLinkedFha');

  // Fixtures deliberately mix id TYPES: string internalIds (what the app mints today) and
  // numeric ones (older projects and demos — the #51 note). Both must resolve.
  function ctx(acFha, sysFha) {
    const sb = { console, JSON, String, Array, Object };
    vm.createContext(sb);
    vm.runInContext(
      `let acFhaData = ${JSON.stringify(acFha)};\n` +
      `const _sys = ${JSON.stringify(sysFha)};\n` +
      `function getAllSysFha(){ return _sys; }\n` + srcResolve, sb);
    return sb;
  }
  const AC  = [{ internalId: '1787abc', fcId: 'SF-001-TL', severity: 'Catastrophic' },
               { internalId: 4242,      fcId: 'SF-001-PL', severity: 'Major' }];
  const SYS = [{ internalId: 'sys9zz',  fcId: 'SF-005-M2', severity: 'Catastrophic' }];
  const w = ctx(AC, SYS);
  const R = id => vm.runInContext('_resolveLinkedFha(' + JSON.stringify(id) + ')', w);

  check('prefixed AC_ id still resolves in the aircraft pool', R('AC_1787abc') && R('AC_1787abc').fcId === 'SF-001-TL');
  check('prefixed SYS_ id still resolves in the system pool',  R('SYS_sys9zz') && R('SYS_sys9zz').fcId === 'SF-005-M2');
  // THE FIX. A page stores the RAW internalId. Before today an unprefixed id fell to the
  // `else` and was searched ONLY in the system pool, so an aircraft page link resolved to
  // nothing and propagateDalFromTrueRoot returned having allocated zero DALs, silently.
  check('BARE aircraft internalId resolves (was: searched system pool only, found nothing)',
        R('1787abc') && R('1787abc').fcId === 'SF-001-TL');
  check('BARE system internalId resolves too', R('sys9zz') && R('sys9zz').fcId === 'SF-005-M2');
  check('BARE NUMERIC internalId resolves (#51 — older projects mint numbers)',
        R(4242) && R(4242).fcId === 'SF-001-PL');
  check('an id that matches nothing resolves to null, not undefined-shaped junk', R('nope') === null);
  check('empty / null / undefined resolve to null', R('') === null && R(null) === null && R(undefined) === null);
  // The old strip was .replace('AC_','') — unanchored, so it would eat that substring
  // anywhere in an id. Anchored now.
  const w2 = ctx([{ internalId: 'xAC_9', fcId: 'FC-ODD' }], []);
  check('prefix strip is ANCHORED (an id containing "AC_" is not mangled)',
        vm.runInContext('_resolveLinkedFha("xAC_9")', w2) !== null);

  // --- wiring: the write side exists at all, which is the whole defect -----------------
  const srcOnChange = X(helpers, /function onFtaFhaLinkChange\(\) \{[\s\S]*?\n\}/, 'onFtaFhaLinkChange');
  // Both branches, counted. Asserting merely "the string page.linkedFhaId = appears" was
  // VACUOUS — proved by mutation M1: deleting the link write entirely left the `= null` in the
  // clear branch and the check stayed green.
  check('onFtaFhaLinkChange writes page.linkedFhaId on BOTH the link and clear paths',
        (srcOnChange.match(/page\.linkedFhaId\s*=/g) || []).length >= 2,
        'assignments found: ' + (srcOnChange.match(/page\.linkedFhaId\s*=/g) || []).length);
  check('it stores fha.internalId itself, not a stringified strip (assurance compares with ===)',
        /page\.linkedFhaId\s*=\s*fha\.internalId/.test(srcOnChange));
  check('clearing the dropdown UNLINKS the page (it used to return before touching it)',
        /page\.linkedFhaId\s*=\s*null/.test(srcOnChange));
  // syncFtaConfigFromActivePage reads `Array.isArray(page.linkedFhaIds) ? ... : scalar` — an
  // EMPTY array (what ANEM's unlink leaves) beats the scalar and would swallow a fresh link.
  check('it keeps linkedFhaIds[] in step so an empty array cannot swallow the link',
        /linkedFhaIds\s*=\s*\[fha\.internalId\]/.test(srcOnChange));
  check('linking marks the project dirty', /scheduleAutosave/.test(srcOnChange));
  check('the page lookup happens BEFORE the no-link early return',
        srcOnChange.indexOf('ftaPages || []).find') < srcOnChange.indexOf('page.linkedFhaId = null'));

  // A5 supersession (22 Aug 2026): the seed-resolution logic this check guards moved
  // from propagateDalFromTrueRoot (now a thin wrapper) into propagateDalAllRoots —
  // the all-families sweep. Same guard, new home: the resolver rule must hold where
  // the seed is actually resolved.
  const srcProp = X(misc, /function propagateDalAllRoots\(\) \{[\s\S]*?if \(!fha\) return;/, 'propagateDalAllRoots');
  // Strip comments first. The explanation of the fix necessarily QUOTES the thing it removed,
  // and matching prose reported the bug as still present — the same self-inflicted failure as
  // the smoke-gate suite tripping on its own "why not Playwright" comment.
  const propCode = srcProp.replace(/\/\/[^\n]*/g, '');
  check('propagateDalFromTrueRoot no longer picks the pool by startsWith("AC_")',
        !/startsWith\('AC_'\)/.test(propCode));
  check('…it goes through the one resolver instead', /_resolveLinkedFha\(linkedFhaId\)/.test(propCode));
}

/* ============================================================================
 * [2] Undo/autosave coverage — DERIVED, so a new artifact breaks the wall
 * ==========================================================================*/
console.log('\n[2] Every project-mutating submit/delete is accounted for');
{
  const targets = JSON.parse('[' + X(dataOps, /const _UNDO_TARGETS = \[[\s\S]*?\n\];/, '_UNDO_TARGETS')
      .replace(/^const _UNDO_TARGETS = \[/, '').replace(/\n\];$/, '')
      .replace(/\/\/[^\n]*/g, '').replace(/'/g, '"').replace(/,\s*$/, '').trim().replace(/,\s*$/, '') + ']');
  const exemptSrc = X(dataOps, /const _UNDO_EXEMPT = \{[\s\S]*?\n\};/, '_UNDO_EXEMPT');
  const exempt = Object.keys(vm.runInNewContext('(' + exemptSrc.replace(/^const _UNDO_EXEMPT = /, '') .replace(/;$/, '') + ')'));

  // The four measured-broken ones. Production, live autosave timestamp, 4s settle.
  ['submitACFunction', 'submitACFCIM', 'submitSysFunction', 'submitSysFHA'].forEach(n =>
    check('measured-broken action is now wrapped: ' + n, targets.indexOf(n) !== -1));
  ['submitSysFCIM', 'submitSysReq', 'deleteACFunction', 'deleteACFCIM',
   'deleteSysFunction', 'deleteSysFCIM', 'deleteSysFHA', 'deleteSysReq'].forEach(n =>
    check('sibling of a measured-broken action is wrapped: ' + n, targets.indexOf(n) !== -1));
  check('deletePhaseRow is wrapped (t_mission is the denominator of every apportionment)',
        targets.indexOf('deletePhaseRow') !== -1);

  check('the two lists do not overlap', targets.filter(t => exempt.indexOf(t) !== -1).length === 0,
        targets.filter(t => exempt.indexOf(t) !== -1).join(','));
  check('auth is NOT wrapped — never snapshot around a credential flow',
        exempt.indexOf('submitSignup') !== -1 && targets.indexOf('submitSignup') === -1);

  // ---- the derived check: discover every submit*/delete* the app actually defines -------
  const all = new Set();
  fs.readdirSync(SITE).filter(f => f.endsWith('.js')).forEach(f => {
    let s; try { s = fs.readFileSync(path.join(SITE, f), 'utf8'); } catch (_) { return; }
    (s.match(/window\.(submit|delete)[A-Za-z0-9_]*\s*=/g) || [])
      .forEach(m => all.add(m.replace(/^window\./, '').replace(/\s*=$/, '')));
    (s.match(/^(?:async )?function (submit|delete)[A-Za-z0-9_]*/gm) || [])
      .forEach(m => all.add(m.replace(/^(?:async )?function /, '')));
  });
  const unaccounted = [...all].filter(n => targets.indexOf(n) === -1 && exempt.indexOf(n) === -1).sort();
  check('EVERY submit*/delete* global is in _UNDO_TARGETS or _UNDO_EXEMPT — no silent gap',
        unaccounted.length === 0,
        'unaccounted: ' + unaccounted.join(', ') + ' — wrap it, or add it to _UNDO_EXEMPT with a reason');

  // A name in the list that resolves to nothing is skipped by the wrapper, which looks
  // exactly like an action nobody meant to cover. Catch typos statically…
  const allSrc = fs.readdirSync(SITE).filter(f => f.endsWith('.js'))
    .map(f => { try { return fs.readFileSync(path.join(SITE, f), 'utf8'); } catch (_) { return ''; } }).join('\n');
  const ghosts = targets.filter(n =>
    !(new RegExp('window\\.' + n + '\\s*=').test(allSrc) ||
      new RegExp('^(?:async )?function ' + n + '\\b', 'm').test(allSrc)));
  check('every _UNDO_TARGETS name is actually defined somewhere (no ghost entries)',
        ghosts.length === 0, 'ghosts: ' + ghosts.join(', '));
  // …and loudly at runtime, so a load-order change is not silent either.
  check('unresolved names are recorded at runtime, not silently dropped',
        /unresolved\.push\(name\)/.test(dataOps) && /_UNDO_UNRESOLVED/.test(dataOps));
}

/* ============================================================================
 * [3] New-project reset — DERIVED from the project_stores.js declaration
 * ==========================================================================*/
console.log('\n[3] initNewProjectState clears every declared store');
{
  // Was derived from _snapshotProject's object literal; that literal is now generated
  // from project_stores.js, so the declaration is the thing to read.
  const storesSrc = read('project_stores.js');
  const keys = [...new Set([...storesSrc.matchAll(/\{ key: '([A-Za-z_$][\w$]*)'/g)].map(m => m[1]))];
  // COMMENTS STRIPPED. Proved necessary by mutation: commenting out `itemsData = [];` left
  // the suite green, because the explanatory comment two lines above says "16 itemsData rows"
  // and the assertion matched the prose. A check that reads its own documentation is not a
  // check. Third time this exact trap has bitten in this codebase — hence the helper.
  const decomment = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  // The reset now DERIVES from the declaration; the legacy body is the load-failure
  // fallback and must still cover every store, or a failed load would quietly clear a
  // different set than the declaration promises.
  check('initNewProjectState derives from the declaration', /window\.SLStores\.reset\(\)/.test(misc));
  const init = decomment(X(misc, /function initNewProjectStateLegacy\(\) \{[\s\S]*?\n\}/, 'initNewProjectStateLegacy'));

  check('the store declaration was read', keys.length > 25, 'got ' + keys.length);
  const notReset = keys.filter(k => !new RegExp('(^|[\\s;{])' + k + '\\s*=', 'm').test(init));
  check('the legacy reset fallback still clears EVERY declared store',
        notReset.length === 0,
        'leaks into the next project: ' + notReset.join(', '));

  // The four found on 20 Aug, named so a future refactor cannot quietly drop one.
  ['itemsData', 'projectBaselines', 'autoReqTemplateOverrides', 'projectReportEdits'].forEach(k =>
    check('reset on new project: ' + k, new RegExp('(^|[\\s;{])' + k + '\\s*=', 'm').test(init)));
  // Consumers read these two off window, so the mirror has to be reset with the binding.
  check('autoReqTemplateOverrides is mirrored to window on reset (consumers read window.*)',
        /window\.autoReqTemplateOverrides\s*=/.test(init));
  check('projectReportEdits is mirrored to window on reset', /window\.projectReportEdits\s*=/.test(init));
  check('projectTemplates is still reset too (a DIFFERENT store despite the name)',
        /projectTemplates\s*=/.test(init));
}

/* ============================================================================
 * [3b] The snapshot builders must agree — 20 Aug 2026
 *
 * There are THREE places that answer "what is in a project": the local autosave
 * (_snapshotProject), the cloud push (_buildProjectSnapshot) and the .slab file export
 * (_slabBuildProjectExport). They were maintained by eye and they diverged:
 * projectReportEdits and autoReqTemplateOverrides were in the local one and NOT in the
 * cloud one, so every save-to-cloud-and-reopen silently discarded every word of
 * per-section report prose the user had written. Confirmed against production —
 * 0 of 411 stored documents contained either key. projectTemplates had the mirror
 * hole, missing from the local autosave.
 *
 * The comment in _buildProjectSnapshot records that stpaData had已 the SAME bug before
 * (the whole STPA lane dropped from both the cloud push and the local autosave). That
 * is twice. So the invariant is asserted here rather than trusted: any key one builder
 * captures, the others must capture too.
 * ==========================================================================*/
console.log('\n[3b] Local autosave, cloud push and .slab export capture the same stores');
{
  const decomment = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  // Read the returned object literal of a builder and list its keys.
  function builderKeys(fnName) {
    const m = helpers.match(new RegExp('function ' + fnName + '\\([^)]*\\) \\{[\\s\\S]*?return \\{([\\s\\S]*?)\\n    \\};'));
    if (!m) throw new Error('could not read ' + fnName);
    const body = decomment(m[1]);
    const out = new Set();
    // `foo,`  `foo: expr,`  and the final `foo` before the closing brace
    body.split(/\n/).forEach(line => {
      line.split(',').forEach(part => {
        const t = part.trim();
        const k = t.match(/^([A-Za-z_$][\w$]*)\s*(?::|$)/);
        if (k) out.add(k[1]);
      });
    });
    return out;
  }
  // 20 Aug 2026 — both builders now DERIVE from project_stores.js, so the source of
  // truth for "what is in a project" is that list, not either function's literal. The
  // literals survive only as `*Legacy` fallbacks for the case where project_stores.js
  // fails to load, and those are checked separately below.
  const stores = read('project_stores.js');
  const STORE_KEYS = [...stores.matchAll(/\{ key: '([A-Za-z_$][\w$]*)'/g)].map(m => m[1]);
  const local = new Set(STORE_KEYS);
  const cloud = new Set(STORE_KEYS.concat(['_betaBuild']));
  check('project_stores.js is the single declaration', STORE_KEYS.length > 25, STORE_KEYS.length + ' stores');
  check('_snapshotProject derives from it', /return window\.SLStores\.snapshot\(\)/.test(helpers));
  check('_buildProjectSnapshot derives from it', /window\.SLStores\.snapshot\(\)[\s\S]{0,200}_betaBuild/.test(helpers));
  check('the legacy literals are kept as a load-failure fallback, not as the source',
        /function _snapshotProjectLegacy\(\)/.test(helpers) && /function _buildProjectSnapshotLegacy\(\)/.test(helpers));
  // The fallbacks must still agree with the list, or a project_stores.js load failure
  // would quietly go back to saving a DIFFERENT set of stores.
  const legacyLocal = builderKeys('_snapshotProjectLegacy');
  const legacyCloud = builderKeys('_buildProjectSnapshotLegacy');
  const legacyGapL = STORE_KEYS.filter(k => !legacyLocal.has(k));
  const legacyGapC = STORE_KEYS.filter(k => !legacyCloud.has(k));
  check('the local fallback still covers every declared store', legacyGapL.length === 0, legacyGapL.join(', '));
  check('the cloud fallback still covers every declared store', legacyGapC.length === 0, legacyGapC.join(', '));
  // AND THE OTHER DIRECTION. Without this, DELETING a store from the declaration would
  // silently stop it being saved and no check would object — the declaration would simply
  // agree with itself. The legacy literals are the independent second opinion, so any
  // store they still name must remain declared.
  const CLOUD_ONLY = new Set(['_betaBuild', 'BETA_BUILD_ID']);
  const droppedL = [...legacyLocal].filter(k => !CLOUD_ONLY.has(k) && !local.has(k));
  const droppedC = [...legacyCloud].filter(k => !CLOUD_ONLY.has(k) && !cloud.has(k));
  check('no store was dropped FROM the declaration (local fallback names it, list does not)',
        droppedL.length === 0, 'declared nowhere but still in the fallback: ' + droppedL.join(', '));
  check('no store was dropped FROM the declaration (cloud fallback names it, list does not)',
        droppedC.length === 0, 'declared nowhere but still in the fallback: ' + droppedC.join(', '));


  // _betaBuild is legitimately cloud-only — a build stamp, not project content.
  const CLOUD_ONLY_OK = new Set(['_betaBuild', 'BETA_BUILD_ID']);
  const missingFromCloud = [...local].filter(k => !cloud.has(k));
  const missingFromLocal = [...cloud].filter(k => !local.has(k) && !CLOUD_ONLY_OK.has(k));

  check('every store the local autosave keeps is also pushed to the cloud',
        missingFromCloud.length === 0,
        'DROPPED ON EVERY CLOUD SAVE: ' + missingFromCloud.join(', '));
  check('every store the cloud push keeps is also in the local autosave',
        missingFromLocal.length === 0,
        'DROPPED ON EVERY REFRESH/UNDO: ' + missingFromLocal.join(', '));

  // The three specific keys this cost us, named so a refactor cannot quietly drop one.
  ['projectReportEdits', 'autoReqTemplateOverrides', 'projectTemplates', 'stpaData'].forEach(k => {
    check('cloud push carries ' + k, cloud.has(k));
    check('local autosave carries ' + k, local.has(k));
  });

  // And the load path has to be able to put them back.
  const apply = decomment(X(dataOps, /function _applyProjectData\(data\) \{[\s\S]*?\n\}/, '_applyProjectData'));
  // projectSourceDocs is re-hydrated through _slabSerializeSourceDocs's inverse, and
  // activeSystemId is a UI cursor deliberately reset to null on load — neither is content.
  const APPLY_EXEMPT = new Set(['projectSourceDocs', 'activeSystemId']);

  // EXECUTED, not text-matched. A source assertion here was VACUOUS and mutation proved
  // it: breaking the projectTemplates restore left `data.projectTemplates` present on the
  // ternary's true-branch, so `/data\.projectTemplates/` still matched and the check stayed
  // green while the restore was dead. The only honest question is whether a value put into
  // the payload comes back out, so run the assignment prologue and look.
  function restoresWhat(src, startRe) {
    const whole = X(src, startRe, 'apply-fn');
    // Run the WHOLE body, not a slice — slicing at the first migrate*() call cut inside a
    // try block and the harness died on unbalanced braces. Instead every helper the body
    // reaches for resolves to a no-op through a proxied global, so the assignments run and
    // nothing else has to exist.
    const prologue = whole.replace(/^function [A-Za-z_$][\w$]*\(data\) \{/, '').replace(/\n\}$/, '');
    const names = [...local].filter(k => !APPLY_EXEMPT.has(k));
    // A stub that is callable AND whose properties are callable, so `SLIdle.schedule(...)`
    // and friends resolve without every collaborator having to be modelled.
    const stub = () => new Proxy(function () {}, {
      get: (t, k) => (k === Symbol.toPrimitive || k === 'then') ? undefined : stub(),
      apply: () => undefined
    });
    const real = { console, JSON, Date, Array, Object, String, Number, isFinite, Math, Set, Map,
                   // MUST NOT contain __marker. It is the FALLBACK the restore uses when the
                   // payload has no templates; if the stub carried a marker then a dead
                   // restore would produce one anyway and the check would pass vacuously —
                   // which is exactly what mutation N2 exposed.
                   window: {}, emptyTemplateOverrides: () => ({ __fallback: true }) };
    const sb = new Proxy(real, {
      has: () => true,                                   // every bare identifier "exists"
      get: (t, k) => (k in t ? t[k] : stub()),           // …and unknown ones are inert
      set: (t, k, v) => { t[k] = v; return true; }
    });
    vm.createContext(sb);
    // A payload where every store carries a recognisable marker.
    const payload = {};
    names.forEach(k => { payload[k] = [{ __marker: k }]; });
    ['ftaConfig','projectConfig','typeCounters','autoReqTemplateOverrides','projectReportEdits',
     'projectTemplates','mlData','stpaData'].forEach(k => { payload[k] = { __marker: k }; });
    payload.mlData  = { __marker: 'mlData',  constituents: [] };
    payload.stpaData = { __marker: 'stpaData', cs: {} };
    payload.ftaPages = [{ id: 'p1', root: null, __marker: 'ftaPages' }];
    // Scalars can't carry an object marker, and several are TYPE-CHECKED on the way in
    // (reviewCounter only accepts a number, so an array fixture fell to the fallback and
    // read as "dropped" when it restores perfectly). Give them distinctive scalar values.
    var SCALARS = { projectName: '__marker projectName', acAsmCounter: 987651,
                      fmeaCounter: 987652, internalIdCounter: 987653, reviewCounter: 987654 };
    Object.keys(SCALARS).forEach(k => { if (names.indexOf(k) !== -1) payload[k] = SCALARS[k]; });
    try {
      vm.runInContext('let ' + names.join(', ') + ';\nlet _autosaveSuspended;\n'
        + 'const data = ' + JSON.stringify(payload) + ';\n'
        + prologue + '\n'
        // Built as a literal, not via eval(): `eval` is not on the sandbox, so the proxy
        // handed back a stub for it and every capture read undefined — which looked exactly
        // like "every store was dropped".
        + '__seen = {' + names.map(n => JSON.stringify(n) + ':' + n).join(',') + '};', sb);
    } catch (e) { return { error: e.message }; }
    const seen = vm.runInContext('__seen', sb);
    const lost = names.filter(k => {
      const v = seen[k];
      if (v == null) return true;
      if (Object.prototype.hasOwnProperty.call(SCALARS, k)) return v !== SCALARS[k];
      let s;
      try { s = JSON.stringify(v); } catch (_) { s = undefined; }
      // undefined here means the binding holds something unserialisable (a stub, a function) —
      // i.e. it was never assigned from the payload. Treat as lost.
      return !s || s.indexOf('__marker') === -1;
    });
    return { lost };
  }

  // EXECUTED against the legacy fallback: SLStores.restore() cannot be lifted out of
  // its file (it closes over the lexical bindings), so what is executable here is the
  // fallback — and it is precisely the thing that must not rot, since it is what runs
  // if project_stores.js ever fails to load.
  check('_applyProjectData derives from the declaration', /window\.SLStores\.restore\(data\)/.test(dataOps));
  // Lifting the assignments out took a UI side effect with them: the project-name
  // repaint. Caught on PRODUCTION, not here — state said "Aeolus HL-1" while the
  // browser tab still read "Untitled Project". Restoring a binding and repainting what
  // depends on it are two jobs; the declaration owns the first, this path owns the second.
  {
    const applyFn = X(dataOps, /function _applyProjectData\(data\) \{[\s\S]*?\n\}/, '_applyProjectData');
    check('_applyProjectData still repaints the project name after restoring',
          /_refreshProjectNameUI\(\)/.test(applyFn),
          'the tab title keeps the previous project name while the state is correct');
    check('…and it repaints AFTER the restore, not before',
          applyFn.indexOf('SLStores.restore(data)') < applyFn.indexOf('_refreshProjectNameUI()'));
  }
  const r1 = restoresWhat(dataOps, /function _applyProjectDataLegacyAssign\(data\) \{[\s\S]*?\n\}/);
  check('the legacy load fallback still restores every declared store',
        !r1.error && r1.lost.length === 0,
        r1.error ? ('harness: ' + r1.error) : ('silently dropped on load: ' + r1.lost.join(', ')));

  // The other load path — open-from-cloud — must be just as complete.
  const restore = decomment(X(helpers, /function _restoreProjectSnapshot\(data\) \{[\s\S]*?\n\}/, '_restoreProjectSnapshot'));
  const notRestored2 = [...local].filter(k =>
      !APPLY_EXEMPT.has(k) && !new RegExp('data\\.' + k + '\\b').test(restore));
  check('_restoreProjectSnapshot reads back every store the autosave writes',
        notRestored2.length === 0, 'never restored: ' + notRestored2.join(', '));
}

/* ============================================================================
 * [3c] The cloud pusher cannot overwrite a project with an empty one
 * ==========================================================================*/
console.log('\n[3c] cloud_sync shrink guard + history on the automatic path');
{
  const cs = read('cloud_sync.js');
  const decomment = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const code = decomment(cs);

  check('a content counter exists', /function _contentItems\(/.test(code));
  check('it EXCLUDES projectSourceDocs (2.26MB of uploaded PDFs is not authored work)',
        !/_CONTENT_KEYS[\s\S]{0,400}projectSourceDocs/.test(code));
  check('a lone rootless fault-tree page scores zero — that is the exact wipe shape',
        /ftaPages\.length === 1 && !s\.ftaPages\[0\]\.root/.test(code));
  check('the guard exists', /function _wouldGut\(/.test(code));
  // 3 Sep 2026 — the write moved to cloud_writer.js; the guard now sits inside
  // cloud_sync's prepare(), BEFORE prepare hands the writer anything to write.
  const cw = decomment(read('cloud_writer.js'));
  check('the guard is applied inside prepare(), before the snapshot is handed to the writer',
        code.indexOf('_wouldGut(snap)') > 0 &&
        code.indexOf('return { client: client, projectId: pid, userId: uid, snapshot: snap }') > 0 &&
        code.indexOf('_wouldGut(snap)') < code.indexOf('return { client: client, projectId: pid, userId: uid, snapshot: snap }'));
  check('a gutting push RETURNS null instead of writing (13 Sep 2026: either guard, total or per-table)', /if \(_wouldGut\(snap\) \|\| gutTable\) \{[\s\S]*?return null;\s*\}/.test(code));
  check('the automatic path records version history — through the writer, after a landed write',
        /W\.write\(\{ mode: \(opts\.mode === 'merged' \|\| opts\.mode === 'manual'\) \? opts\.mode : 'silent'/.test(code) && /_recordSaveHistory[\s\S]{0,80}\(projectId, nextVersion, snapshot, userId\)/.test(cw) &&
        cw.indexOf('_setToken(nextVersion)') < cw.indexOf('_recordSaveHistory'));
  check('the shrink baseline is updated only after a successful push',
        /if \(r && r\.ok\) \{[\s\S]{0,120}_lastPushedItems = snapItems/.test(code));
  check('the baseline is dropped when the cloud identity is detached (sample/demo loads)',
        /_detachCloudIdentity[\s\S]{0,400}_lastPushedItems = null/.test(code));
  // The client counter and the database function must agree or the two guards disagree
  // about what "empty" means. Named here so a change to one flags the other.
  check('client counter mirrors the DB function name in a comment for traceability',
        /sl_doc_items/.test(cs));
}

/* ============================================================================
 * [3d] Monkey-patch markers must accumulate, not replace each other
 *
 * ~90 sites in this app wrap a global by name. Each builds a BRAND NEW function
 * carrying only its own idempotence flag, so whoever wraps last silently erases
 * everyone else's — and several of these modules deliberately re-install on timers.
 *
 * Measured on production 20 Aug 2026: window._writeAutosave, wrapped by the recovery
 * ring, the cloud push AND tab_guard, carried ONLY _tgWrapped. Both other modules'
 * guards read false, so a re-install would have double-captured and DOUBLE-PUSHED —
 * in the subsystem that destroyed four customer projects. window.switchTab carried
 * zero markers across ~70 wrappers.
 *
 * Scope note, deliberately recorded: the DATA-touching sites are converted; the ~70
 * switchTab render wrappers are not, because double-rendering is a perf bug and
 * touching 70 unrelated files in one pass is how regressions get made.
 * ==========================================================================*/
console.log('\n[3d] Wrap markers accumulate across modules');
{
  const wrapSrc = read('fn_wrap.js');
  check('fn_wrap.js exists and exports preserve', /window\.SLWrap\s*=/.test(wrapSrc) && /function preserve\(/.test(wrapSrc));
  check('it only copies MARKERS, not arbitrary own properties',
        /Wrapped\$/.test(wrapSrc),
        'hoovering every own property would drag along things the new wrapper must define itself');
  check('it never clobbers a marker the new wrapper already set',
        /hasOwnProperty\.call\(wrapped, k\)/.test(wrapSrc));
  check('index.html loads fn_wrap.js', /fn_wrap\.js\?v=/.test(html));
  // It must load before anything that wraps, since every wrap site calls into it.
  check('…and loads before the modules that wrap',
        html.indexOf('fn_wrap.js?v=') < html.indexOf('data_ops_modules.js?v='));

  // The three that share _writeAutosave — the reason this matters at all.
  ['session_resume.js', 'cloud_sync.js', 'tab_guard.js'].forEach(f => {
    const src = read(f);
    const at = src.indexOf('window._writeAutosave = wrapped;');
    check(f + ' preserves prior markers when wrapping _writeAutosave',
          at > 0 && /SLWrap\.preserve\(orig, wrapped\)/.test(src.slice(Math.max(0, at - 500), at)),
          'this is how _ringWrapped and _cloudWrapped were being erased');
  });

  // Every generic window[<var>] = wrapped site must preserve. Found by scanning, so a
  // TENTH module cannot quietly reintroduce the problem.
  const offenders = [];
  fs.readdirSync(SITE).filter(f => f.endsWith('.js') && f !== 'fn_wrap.js').forEach(f => {
    let src; try { src = fs.readFileSync(path.join(SITE, f), 'utf8'); } catch (_) { return; }
    const re = /window\[(?:name|fnName|k)\]\s*=\s*wrapped;/g;
    let m;
    while ((m = re.exec(src))) {
      // 21 Aug 2026 — this used to demand the literal 'preserve(orig, wrapped)'.
      // Three modules matched it with an `orig` that did not exist in scope, so the
      // call was a swallowed ReferenceError and the check was green while the
      // preservation never ran. The rule now: the preserved variable must be THE
      // SAME variable the wrapper calls through (nearest `X.apply(this` above the
      // site) — that identifier is provably in scope, or the wrapper itself would
      // crash when invoked. A declaration check alone can't do this: the declaring
      // line sits arbitrarily far above (delete_guard's wrapper body is ~40 lines),
      // while a fixed window happily finds a DIFFERENT function's `orig` (which is
      // exactly how the cloud_sync bug arose).
      const seg = src.slice(Math.max(0, m.index - 4000), m.index);
      const pms = Array.from(seg.matchAll(/SLWrap\.preserve\((\w+), wrapped\)/g));
      const pm = pms.length ? pms[pms.length - 1] : null;
      const apps = Array.from(seg.matchAll(/\b(\w+)\.apply\(this/g));
      const applyVar = apps.length ? apps[apps.length - 1][1] : null;
      const ok = pm && (applyVar ? pm[1] === applyVar
                                 : new RegExp('(?:var|let|const)\\s+' + pm[1] + '\\s*=').test(seg));
      if (!ok) offenders.push(f + ':' + m.index + (pm ? ' (preserves `' + pm[1] + '` but calls through `' + applyVar + '`)' : ' (no preserve)'));
    }
  });
  check('every generic window[name] = wrapped site preserves prior markers',
        offenders.length === 0, 'not preserving: ' + offenders.join(', '));
}

/* ============================================================================
 * [4] FHA sub-function ↔ failure-condition agreement
 * ==========================================================================*/
console.log('\n[4] An FHA row cannot claim another sub-function’s failure condition');
{
  const srcPush  = X(misc, /function _pushExtractedFCs\(fcimArr, out\) \{[\s\S]*?\n\}/, '_pushExtractedFCs');
  const srcOwner = X(helpers, /function _fcOwnerSubId\(scope, fcId, sysId\) \{[\s\S]*?\n\}/, '_fcOwnerSubId');
  const srcPair  = X(helpers, /function _fhaPairCheck\(scope, subId, fcId, sysId\) \{[\s\S]*?\n\}/, '_fhaPairCheck');

  // --- the FC record now carries its owning sub-function ------------------------------
  const sbA = { console, JSON, Array, Object, String }; vm.createContext(sbA);
  vm.runInContext(srcPush + '\nconst out = []; _pushExtractedFCs([' + JSON.stringify({
      subId: 'SF-001', tlId: 'SF-001-TL', tlDesc: 'total', plId: 'SF-001-PL', plDesc: 'partial',
      mId: 'SF-001-M', mDesc: 'malf',
      combined: [{ cbId: 'CB-1', cbDesc: 'combined' }],
      plExtra: [{ id: 'SF-001-PL-b', desc: 'extra' }]
  }) + '], out);', sbA);
  const outA = vm.runInContext('out', sbA);
  check('_pushExtractedFCs stamps subId on the total-loss condition',
        (outA.find(x => x.id === 'SF-001-TL') || {}).subId === 'SF-001');
  check('…on partial loss and malfunction too',
        (outA.find(x => x.id === 'SF-001-PL') || {}).subId === 'SF-001' &&
        (outA.find(x => x.id === 'SF-001-M') || {}).subId === 'SF-001');
  check('…on Table A3 extra conditions', (outA.find(x => x.id === 'SF-001-PL-b') || {}).subId === 'SF-001');
  check('combined conditions are MARKED combined (they span sub-functions by design)',
        (outA.find(x => x.id === 'CB-1') || {}).combined === true);
  check('desc is still carried — existing consumers read it', (outA.find(x => x.id === 'SF-001-TL') || {}).desc === 'total');

  // --- the guard -----------------------------------------------------------------------
  const FCS = [
    { id: 'SF-001-TL', desc: 'pitch total loss', subId: 'SF-001' },
    { id: 'SF-002-TL', desc: 'roll total loss',  subId: 'SF-002' },
    { id: 'CB-1',      desc: 'combined',         subId: 'SF-001', combined: true },
    { id: 'LEGACY-1',  desc: 'imported, no owner recorded' }
  ];
  const sbB = { console, JSON, Array, Object, String }; vm.createContext(sbB);
  vm.runInContext(
    'let acExtractedFCs = ' + JSON.stringify(FCS) + ';\n' +
    'let systemsData = ' + JSON.stringify([{ id: 'sys-1', extractedFCs: FCS }]) + ';\n' +
    srcOwner + '\n' + srcPair, sbB);
  const P = (scope, sub, fc, sys) =>
    vm.runInContext('_fhaPairCheck(' + [scope, sub, fc, sys].map(v => JSON.stringify(v)).join(',') + ')', sbB);

  check('matching pair saves', P('ac', 'SF-001', 'SF-001-TL', null).ok === true);
  // THE DEFECT, exactly as measured on production.
  check('MISMATCH is refused (SF-002 cannot own SF-001-TL)', P('ac', 'SF-002', 'SF-001-TL', null).ok === false);
  check('…and the refusal says which sub-function actually owns it',
        /belongs to SF-001/.test(P('ac', 'SF-002', 'SF-001-TL', null).reason || ''));
  check('combined conditions are permitted cross-sub-function (Table A3)',
        P('ac', 'SF-002', 'CB-1', null).ok === true);
  check('a legacy FC with no recorded owner is not judged (would strand existing projects)',
        P('ac', 'SF-002', 'LEGACY-1', null).ok === true);
  check('an FC that is not in the matrix at all is not this guard’s business',
        P('ac', 'SF-002', 'NOT-IN-FCIM', null).ok === true);
  check('no FC chosen → other validation owns it', P('ac', 'SF-002', '', null).ok === true);
  check('no sub-function chosen → other validation owns it', P('ac', '', 'SF-001-TL', null).ok === true);
  check('the same guard works at system level', P('sys', 'SF-002', 'SF-001-TL', 'sys-1').ok === false);
  check('…and passes a matching system pair', P('sys', 'SF-001', 'SF-001-TL', 'sys-1').ok === true);

  // --- wiring: the guard is at the DATA boundary, not just on the dropdown --------------
  const srcSubmitAc  = X(helpers, /function submitACFHA\(\) \{[\s\S]*?\n\}/, 'submitACFHA');
  const srcSubmitSys = X(helpers, /function submitSysFHA\(\) \{[\s\S]*?\n\}/, 'submitSysFHA');
  check('submitACFHA calls the guard', /_fhaPairCheck\('ac'/.test(srcSubmitAc));
  check('submitACFHA RETURNS on a bad pair (a warning that still saves is not a guard)',
        /if \(!_chk\.ok\) \{[\s\S]*?return;\s*\}/.test(srcSubmitAc));
  check('the guard runs BEFORE the row is pushed', srcSubmitAc.indexOf('_fhaPairCheck') < srcSubmitAc.indexOf('acFhaData.push'));
  check('…and before the assumption auto-create, so a refusal leaves no stray assumption',
        srcSubmitAc.indexOf('_fhaPairCheck') < srcSubmitAc.indexOf("createNewAssumption('ac')"));
  check('submitSysFHA calls the guard and returns', /_fhaPairCheck\('sys'/.test(srcSubmitSys) &&
        /if \(!_chk\.ok\) \{[\s\S]*?return;\s*\}/.test(srcSubmitSys));

  // --- wiring: the dropdown filter is hooked to elements that actually exist ------------
  check('the AC sub-function select fires the filter (live selector)',
        /id="ac-fha-subfunc" onchange="onACFHASubFuncChange\(\)"/.test(html));
  check('the system function select fires the filter (live selector)',
        /id="sys-fha-subfunc" onchange="onSysFHASubFuncChange\(\)"/.test(html));
  check('both handlers exist', /function onACFHASubFuncChange\(\)/.test(helpers) &&
        /function onSysFHASubFuncChange\(\)/.test(helpers));
  check('the filter targets the ids the markup actually uses',
        /'ac-fha-fcid'/.test(helpers) && /'sys-fha-fcid'/.test(helpers));
  check('opening a row for edit re-filters, keeping that row’s own FC visible',
        /_refreshFhaFcOptions\('ac'\)/.test(helpers) && /_refreshFhaFcOptions\('sys'\)/.test(helpers));
  check('entering the AC FHA tab filters too', /_refreshFhaFcOptions\('ac'\)/.test(support));
}

/* ============================================================================
 * [5] Load order + pins
 * ==========================================================================*/
console.log('\n[5] The build is still assemblable');
{
  const tags = (html.match(/<script src=/g) || []).length;
  // 23 Aug 2026 (Waqas: "absolutely needs to change" → "it is its own lane") —
// HFA / Task Analysis / Ergonomics sat in an aircraft-nested category LABELED
// "R&M". Human Factors is neither R&M nor an aircraft sub-lane: it is its OWN
// top-level lane (id asb-grp-hf, sibling of Systems and RAM). Never regress.
// 30 Aug 2026 — three -> SIX entries: hf_analyses.js added Function Allocation,
// Human Error Analysis and Crew Alerting between HFA and Task Analysis
// (Waqas: "human factors is not just about assumptions"). Same lane, same
// never-regress rule — the check now names all six in order.
// 6 Nov 2026 (Waqas: "can we scrap existing tables its hard to explain their purposes"): the lane holds the HF Autopilot
// and the HF results; the six table pages left the menu (their views and data stay).
check('Human Factors is its own lane (asb-grp-hf), holding the HF Autopilot and the HF results in order',
  /id="asb-grp-hf"[\s\S]{0,200}Human Factors<\/span>[\s\S]{0,800}id="snav-hfa-auto"[\s\S]{0,300}id="snav-hfa-results"/.test(html));
check('…and no nav category is labeled R&M any more (the reliability lane is RAM)',
  !/asb-cat-lbl">R&amp;M</.test(html));
check('…and the HF entries are OUT of the Aircraft group entirely',
  !/id="snav-hfa"/.test(html.slice(html.indexOf('asb-grp-aircraft'), html.indexOf('asb-grp-systems'))));
// 23 Aug 2026 — the OTHER half of the unfinished Rev C category migration.
// "System lane" was a pre-Rev-C category name holding one item (AI/ML learning
// assurance) INSIDE the aircraft group. Retired; the lane lives in Systems,
// still opt-in/default-off (program_plan CATALOGUE, unchanged).
check('no "System lane" category survives anywhere in the rail',
  !/asb-cat-lbl">System lane</.test(html));
// 25 Aug 2026 — 213 -> 214: nav_return.js, the way back from a golden-thread
// jump (reviewer, nav_feedback_1.pptx: "to go back you have to click on the
// golden thread"). A signed supersession, not a drift: the floor moves only
// with a named module and a reason.
// 29 Aug 2026 — 214 -> 215: ai_skills.js, the Skills V1 registry (versioned
// drafting instructions), loaded eagerly before ai_loader.
// 30 Aug 2026 — 217 -> 218: ram_hub.js, the R&M lane's Start Here overview
// (Waqas: "we need to make the RAM and HF interface far more intuitive").
// 30 Aug 2026 — 218 -> 219: hf_analyses.js, HF's own analyses (Waqas: "human
// factors is not just about assumptions") — allocation, HEA, crew alerting.
// 31 Aug 2026 — 219 -> 220: crdt_gc.js (H-1). One IndexedDB database per project
// ever opened, never pruned — ~360 on Waqas's machine. Loaded BEFORE crdt_sync,
// because crdt_sync's first ydoc update calls into its ledger; the H-1 suite
// pins that ordering. Survey-only until SLA_CRDT_GC is set: every one of those
// databases is an offline copy of somebody's work.
// 31 Aug 2026 (later): severity_rubrics.js added right after safety_targets.js — the
// cert-basis severity definitions ANEM classifies against. 220 -> 221.
// 222 -> 223 (2 Sep 2026): mel_fha_crosscheck.js — HF-2, the MEL <-> FHA cross-check, born
// modular beside mmel_module.js. Superseded in place, dated.
// 223 -> 224 (3 Sep 2026): cloud_writer.js — the ONE writer of project_documents, born modular after helpers_modules.
// 224 -> 225 (3 Sep 2026): field_defs.js — hover definitions + About strips for every HF and R&M page.
// 225 -> 226 (3 Sep 2026): continue_session.js — "Continue where you left off" on sign-in.
// 226 -> 227 (3 Sep 2026): severity_axes.js — severity derived from the three effect axes.
// 227 -> 226 (4 Sep 2026): perf_bench.js no longer loaded — Waqas: the Scale & Performance page "can be taken out".
// 226 -> 227 (5 Sep 2026): fha_derive.js — escapes per phase; aircraft / crew levels derived from the MAC and the Task Analysis (levers 2 + 3).
// 227 -> 228 (6 Sep 2026): slab_config.js — the ONE backend-config surface + hard-stop egress guard (customer-hosted build; loads first).
// 228 -> 229 (6 Sep 2026): slab_license.js — offline signed-license verification (ES256; loads right after slab_config).
// 233 -> 233 (13 Sep 2026, R19): error_watch.js — the ONE global error catcher, loaded right after fn_wrap.js.
// 234 -> 235 (23 Sep 2026): lazy_render.js — render only what is on screen; the pending render runs on arrival.
// 246 -> 247 (23 Sep 2026): qual_arg.js — the qualitative argument behind a qualitative-only call, ASTM F3230 X2 (proposal P1).
// 245 -> 246 (23 Sep 2026): ub_stimuli.js — integration stimuli for unintended behavior, ARP4754B 4.6.4 (gap G6).
// 244 -> 245 (23 Sep 2026): pa_audit.js — process assurance audits, ARP4754B 5.7 / E.7 (gap G7).
// 243 -> 244 (23 Sep 2026): usoc.js — unsafe system operating conditions, F3061 X2 (gap G5).
// 242 -> 243 (23 Sep 2026): pra_scenarios.js — particular-risk scenarios and the requirement cascade (gap G3).
// 241 -> 242 (23 Sep 2026): ai_audit.js — the audit trail behind every AI draft (gap G10).
// 240 -> 241 (23 Sep 2026): f3061_dal.js — Part 23 SW/AEH DALs per ASTM F3061 Table 1 or ARP4754 (gap G4).
// 239 -> 240 (23 Sep 2026): zsa_record.js — the record behind each zonal finding (gap G9).
// 238 -> 239 (23 Sep 2026): p23_assessment_level.js — Part 23 Assessment Level from F3230 Table 3 (gap G1).
// 237 -> 238 (23 Sep 2026): render_pass.js — one read-only pass per dashboard render / project check.
// 236 -> 237 (23 Sep 2026): tree_warm.js — per-tree facts computed in the worker, off the UI thread.
// 235 -> 236 (23 Sep 2026): data_change.js — the one shared "has the project data changed" detector for background sweeps.
// 248 -> 249 (27 Sep 2026): req_basis.js — assumption → requirement, rationale required, source-analysis tag (Q1–Q3), loads right after critical_gates.js.
// 249 -> 250 (27 Sep 2026): crew_credit.js — Q4 alert independence, Q5 crew response credit, Q6 engine/propeller anchors, loads right after req_basis.js.
// 250 -> 251 (27 Sep 2026): req_lint.js — Q8 requirement wording check + EARS templates, loads right after crew_credit.js.
// 251 -> 252 (27 Sep 2026): pra_framing.js — Q11 PRA survivability framing, nature groups, minimization argument, loads right after req_lint.js.
// 252 -> 253 (27 Sep 2026): zonal_threats.js — Q10 per-item zonal threats (emits / susceptible, co-location, carry-over), loads right after pra_framing.js.
// 255 -> 256 (3 Oct 2026): account_password.js — Change password in the account panel (a customer server with no mail server hands out temporary passwords); loads right after mfa.js.
// 257 -> 258 (6 Oct 2026): slab_seats.js — floating seats on a customer's own server; loads right after account_password.js.
// 256 -> 257 (3 Oct 2026): severity_tables.js — the severity definitions table per certification basis (page + Definitions exports); loads right after severity_rubrics.js.
// 254 -> 255 (29 Sep 2026): license_token.js — SEC-1, the licence bearer in memory not localStorage; loads right after slab_config.js, before slab_license.js and auth_gate.js.
// 253 -> 254 (27 Sep 2026): design_baseline.js — Q9 design baseline stamp (current baseline, per-page stamps, re-check), loads right after zonal_threats.js.
// 247 -> 248 (27 Sep 2026): critical_gates.js — the critical AND-gate test that scopes the CMA (Q7), loads right after qual_arg.js.
// 258 -> 260 (13 Oct 2026): top_basis.js, SLTopBasis, the one exact top-event number and the one per-flight-hour time basis for every pass/fail screen (math audit F1/F8); loads right after fta_engine.js.
// 260 -> 266 (13 Oct 2026, the hand-build round, merged): diagram_editor.js (editor core), fta_canvas_edit.js (fault tree by hand), sysml_model.js (SysML v2 model/exchange), model_links.js (analysis rows to model), change_ack.js and save_state.js (acknowledgement and Office-style saving).
// 260 -> 261 (13 Oct 2026, diagram editor core): diagram_editor.js, SLDiagramEditor, the one editor every diagram except the fault tree is built on; loads right after msg3_module.js, before rbd_module.js.
// 260 -> 261 (13 Oct 2026, fix G): fta_canvas_edit.js, SLFtaEdit, the fault tree built by hand on the canvas and the one change path.
// 260 -> 261 (13 Oct 2026, fix2-H): sysml_model.js, SLSysML, the SysML v2 model index, export / import with the open SafetyLab library and the Model element link field; loads right after xmi_import.js.
// 260 -> 261 (13 Oct 2026): model_links.js, SLModelLinks, every analysis row linked to the model elements it is about; loads right after data_change.js.
// 260 -> 262 (13 Oct 2026, fix2-J): change_ack.js (every change asks for acknowledgement) and save_state.js (Office-style Save / Don't Save / Cancel); both load right after render_pass.js.
// 266 -> 268 (13 Oct 2026, fix3-M): rbd_net.js (the network reliability block diagram engine, right before rbd_module.js) and markov_diagram.js (the Markov state diagram, right after markov_ctmc.js).
// 291 -> 293 (21 Oct 2026, live Jama functions, full tree): func_tree.js (SLFuncTree, aircraft functions to any depth; loads right before data_ops_modules.js) and jama_tree.js (SLJamaTree, the Jama function tree as Safety Lab rows; loads right before live_bridge.js).
// 293 -> 294 (21 Oct 2026, server AI key): server_ai_key.js (SLServerAiKey, the administrator sets a customer server's AI key from AI settings; loads right after slab_seats.js).
// 294 -> 296 (21 Oct 2026, customer AFHA template layout): afha_template.js (SLAfhaTpl, a customer's AFHA columns on the Aircraft FHA page, license feature afha-customer-template) and afha_template_export.js (SLAfhaTplExport, the AFHA written into their own template); both right after server_ai_key.js.
// 296 -> 297 (22 Oct 2026, live Jama on every page): jama_kinds.js (SLJamaKinds: assumptions, failure conditions, system functions, which system an item belongs to), right before live_bridge.js.
// 297 -> 299 (24 Oct 2026): req_thread.js (SLReqThread: every safety-generated requirement on its Golden Thread), after
// fta_view_modules.js, and nav_areas.js (SLNavAreas: the left menu laid out like Sys Lab's), after prove_tabs.js.
check('script tag count unchanged (378: 25 Dec team_rules.js (after admin_page.js); 377: 25 Dec plan_questions.js and plan_schedule.js (before plan_autopilot.js), ram_engine.js and ram_autopilot.js (after it); 373: 25 Dec crdt_store.js (the live shared copy saved as a log of changes), right before crdt_sync.js; demo_jobs.js, hazard_effect.js and hazard_path.js (what a hazard takes away, in the FHA\'s words), right before autopilot_ui.js. 369: 23 Dec cad_bundle.js and cad_look.js (a demo model\'s drawn shapes, and how the 3D view looks), right before cad_import.js\'s group, and demo_cad.js (every demo aircraft\'s CAD model), right before the HL-1 loader. 366: 14 Dec petrel_showcase.js (the loader of the Petrel BW-250 demo), right after the HL-1 loader. 365: 3 Dec plan_policy.js (the program plan\'s decisions, read by the tools they drive), right before support_modules.js. 364: 30 Nov cover_page.js (the program\'s own cover page on every Word file), right before fta_print.js. 363: 27 Nov api_connect.js (the Safety Lab API in the app: keys, and an API client as a connected tool), right after alm_engine.js. 362: 26 Nov apx_trees.js (the PASA tree layers built from the CoFFE and MAC), right after pasa_autopilot.js. 361: 15 Nov apx_mac.js, apx_coffe.js and apx_bridge.js (the MAC and CoFFE Autopilots and what they send to the PASA), right after apx_autopilots.js. 358: 15 Nov apx_autopilots.js (SLApxAuto: the Interdependence Autopilot, behind a switch only our team sees), right after apx_engine.js. 357: 15 Nov apx_engine.js (SLApx: the math under the Interdependence, MAC and CoFFE Autopilots), right before pasa_autopilot.js. 356: 14 Nov fold.js (SLFold and SLMenus: every list folds behind its title and count, every row of tabs or filter chips inside a page is one drop-down), right after paginate.js. 355: 14 Nov cad_trueshape.js (SLCadTrueShape: zones and risk volumes on the parts\' real surfaces, accepted by an engineer before they stand), right after cad_shots.js. 354: 12 Nov content_guard.js (SLContentGuard: the one rule every writer asks before a save, would this remove a large part of the project), right before helpers_modules.js, and project_recovery.js (SLProjectRecovery: what a saved version had and the project lost is put back on top of the project as it is now), right after stale_revive.js. 352: 11 Nov load_repair.js (SLLoadRepair: the load clean-ups run after every way a project arrives, the live shared copy included), right before fta_dedupe.js. 351: 10 Nov ssa_autopilot.js and asa_autopilot.js (the SSA and ASA Autopilots, locked until their PSSA, and the PASA and every SSA, are baselined) right after pssa_autopilot.js. 349: 10 Nov req_trace.js (SLReqTrace: requirement IDs, levels per type, where each requirement is driven from) after req_lint.js; pasa_autopilot.js and pssa_autopilot.js (the PASA and PSSA Autopilots) after cma_autopilot.js. 346: 10 Nov report_comments.js (SLReportComments: Office style live comments on every report and plan, with Fix with AI), right before autopilot_ui.js. 345: 10 Nov zsa_type_hazards.js (SLZsaTypeHazards: what each kind of equipment and material in a zone brings, in the ZSA report), right before zsa_autopilot.js. 344: 10 Nov local_store.js (SLLocalStore: browser storage that cannot fill up and stop a sign-in; projects, backups and drafts in IndexedDB), right after slab_config.js. 343: 10 Nov signin_options.js (SLSignInOptions: what the sign-in screen offers, with no trial wording and Microsoft sign-in only when a customer server has it), right before local_start.js. 342: 10 Nov local_start.js (SLLocalStart: a Files only install opens with no sign-in, on a valid license and the accepted agreement, and asks once for a name for the audit trail), right before auth_gate.js. 341: 10 Nov cma_claims.js (SLCmaClaims: the independence claims worked out from the project data for the CMA report), right before cma_autopilot.js. 340: 9 Nov cad_shots.js (SLCadShots: screenshots of the 3D model for the reports), right after cad_page.js; and 8 Nov fta_dedupe.js (SLFtaDedupe) and stale_revive.js (SLStaleRevive), right after fc_link.js. 337: 8 Nov cma_autopilot.js (SLCmaAuto: the CMA Autopilot, the questions per independence claim and the CMA report content), right after iface_reqs.js. 336: 8 Nov cca_report.js (SLCcaReport: the shared report frame of the PRA, ZSA and CMA Autopilots), after autopilot_ui.js. 335: 6 Nov plan_autopilot.js (SLPlanAuto: the SSPP, HF plan and RAM plan from questions). 334: 6 Nov hf_autopilot.js (SLHfAuto: the human factors work through the design cycle), after the ZSA and PRA Autopilots. 333: 6 Nov report_ai.js (SLReportAI: the AI drafts a section\'s words, the tables and figures are put back) and markov_ai.js (SLMarkovAI: the AI drafts a Markov model, rates from the project), right before reports.js. 331: 5 Nov table_find.js (SLFind: Ctrl+F finds every row of the tables in view, every page included), right before paginate.js, and fha_phase_cover.js (SLPhaseCover: every flight phase accounted for on the FHA), right after fc_variants.js; 329: 4 Nov autopilot_ui.js (SLAutopilotUI: the look shared by the ZSA and PRA Autopilots), zsa_autopilot.js (SLZsaAuto) and pra_autopilot.js (SLPraAuto), right after zsa_engine_ui.js; 326: 2 Nov fmes_merge.js (SLFmesMerge: FMES effects that say the same thing, item 50) and type_codes.js (SLTypeCodes: your own part types, item 29), right after fmea_modes.js; 324: 2 Nov library_byol.js (SLLibraryByol: NPRD, EPRD and FMD loaded by the customer, item 46) and fmea_modes.js (SLFmeaModes: failure modes and rates from the library split, item 48), right after fta_conditions.js; 322: 1 Nov fta_conditions.js (SLFtaConditions: event tree conditions and dispatch cases, items 37/43), right after fta_exchange.js; 321: 1 Nov fta_exchange.js (SLFtaExchange: fault trees in and out, Open-PSA MEF and spreadsheets, item 26), right after fta_latent.js; 320: 1 Nov fta_paste.js (SLFtaPaste: every paste asks, same event or copy, item 32) and fta_latent.js (SLFtaLatent: latent plus one, item 41), right after fta_integrated.js; 318: 1 Nov fta_integrated.js (SLFtaIntegrated: integrated trees, customer checklist item 42), right after fta_loops.js; 317: 1 Nov fta_loops.js (SLFtaLoops: circular transfers, customer checklist item 45), right before fta_quant_modules.js; 316: 31 Oct fta_print.js (SLFtaPrint: fault trees drawn for reports) and report_writer.js (SLReportWriter: the one Word and PDF writer); both right before reports.js; 314: 31 Oct iface_reqs.js (SLIfaceReqs: requirements on interfacing systems; right after rate_sources.js); 313: 31 Oct rate_sources.js (SLRateSources: every failure rate names its source; right after cma_flow.js); 312: 31 Oct cma_flow.js (SLCmaFlow: the Common Mode Analysis in four steps; right after comment_kinds.js); 311: 31 Oct comment_kinds.js (SLCommentKinds: review comments on every assessment and the rows ANEM may change; right after fc_link.js); 310: 30 Oct fc_link.js (SLFcLink: a tree links to exactly one failure condition, picking another asks first; right after fc_auto_trees.js); 309: 30 Oct no_dupes.js (SLNoDupes: one rule for duplicates, asked by every writer) and system_admin.js (SLSystemAdmin: rename, edit and remove a system); both right after func_tree.js; 307: 28 Oct admin_page.js (SLAdminPage: the Admin page, Workspaces and locks and Seats and license; right after alm_engine.js); 306: 28 Oct alm_engine.js (Polarion and Codebeamer on the Connections framework; right after live_bridge.js); 305: 28 Oct connections.js (Safety Lab Connections: owners, Incoming changes, Ready to send, Mapping, History); 304: 27 Oct fta_warn_pill.js (SLFtaWarn: the warning pill on the fault tree canvas and the properties box warnings; right after fta_canvas_edit.js); 303: 26 Oct fcim_na.js (SLFcimNa: an FCIM cell that does not apply is N/A with its reason, stopped at the FCIM; right before fcim_combined.js); 302: 25 Oct ml_assurance.js removed (the AI/ML assurance lane is out of the product for now); 303: 25 Oct level_view.js (SLLevelView: CMA, R&M and HF at the aircraft or a system), right before nav_areas.js; 302: 25 Oct tree homes: tree_homes.js and verify_sync.js, right before prove_tabs.js, and fc_auto_trees.js, right after fc_tree_flow.js; 299: 24 Oct req_thread.js and nav_areas.js; 297: 22 Oct live Jama on every page: jama_kinds.js, right before live_bridge.js; 296: 21 Oct customer AFHA template layout: afha_template.js and afha_template_export.js, right after server_ai_key.js; 294: 21 Oct server AI key: server_ai_key.js (SLServerAiKey, right after slab_seats.js); 293: 21 Oct live Jama functions: func_tree.js (SLFuncTree, aircraft functions to any depth, right before data_ops_modules.js) and jama_tree.js (SLJamaTree, the Jama function tree as rows, right before live_bridge.js); 291: 19 Oct build 7: zsa_engine.js (SLZsaEngine, the zonal safety analysis computed zone by zone) and zsa_engine_ui.js (SLZsaPage, the analysis on the ZSA page), both right after zonal_exchange.js; 289: 18 Oct SEC-4: erasure.js (SLErasure: self-serve project erasure, certificates kept and saved, this device\'s copies cleared; loads right after account_password.js); 288: 18 Oct sys-lab build 1: requirement_states.js (SLReqStates, the live state of every generated requirement, written beside the project as requirement-states.json for Sys Lab; loads right after zonal_exchange.js); 287: 16 Oct p3-ai: ai_inputs_exchange.js (the shared AI inputs file, "safetylab-ai-inputs" v1, the same in Safety Lab, Sys Lab and Cert Lab; loads right before misc_fn_modules.js) and ai_inputs_page.js (the AI Assistant page: AI inputs, every AI analysis and the chat; loads right after ai_loader.js); 285: 15 Oct p3-zones: zonal_exchange.js (the exchange with Sys Lab: zones, CAD containment and risk results out, the physical architecture in; loads right after pra_panel.js); 284: 15 Oct: tab_project.js (a reload reopens the project this tab was showing; loads right after cloud_sync.js); 283: 15 Oct: ai_request.js (the Claude model list, defaults switch and request rules; loads right before core_modules.js); 282: 14 Oct p3-ai: spacemouse.js (SpaceMouse over WebHID, shared by the CAD viewer and the exported report viewer; loads right before zonal_ui.js, ahead of the CAD scripts); 281: 14 Oct p3-ai: pra_report.js (the report page and offline 3D viewer shared by every particular risk; loads right after pra_panel.js); 280: 14 Oct p3-ai: zonal_ai.js (grounded AI drafts for zonal and particular risk work; loads right after pra_models.js); 279: 14 Oct p3-pra: pra_refs_data.js (verbatim AC 20-128A, 14 CFR and EASA AMC 25.734 quotes the particular risk models cite; loads right before pra_models.js); 278: 14 Oct p3-pra: pra_panel.js (the Particular risks panel on the CAD page; loads right after cad_page.js); 277: 14 Oct p3-pra: pra_models.js (particular risk models, AC 20-128A rotor sweep and bird strike cases; loads right after cad_zonal.js); 276: 13 Oct cad-C: cad_render.js (instanced, batched drawing of large assemblies), cad_exact.js (the page side of the exact B-rep session), cad_review.js (saved views, notes, color by, compare: the shared records), cad_viewer_panels.js (the review panels); all four load between cad_import.js and cad_page.js; 272: 13 Oct cad-A + cad-B: cad_zonal.js (the CAD / zonal / PRA engine, loads right after zonal_model.js), cad_import.js, cad_viewer.js, cad_page.js (the CAD Model tab; load right after zonal_ui.js); 268: 13 Oct fix3-M: rbd_net.js, markov_diagram.js; 266: 13 Oct build: diagram_editor.js, fta_canvas_edit.js, sysml_model.js, model_links.js, change_ack.js, save_state.js; diagram_editor.js added 13 Oct (SLDiagramEditor, the one diagram editor core every diagram except the fault tree is built on; loads right after msg3_module.js, before rbd_module.js and every other diagram); cma_live.js added 13 Oct (live common cause detection and the forced Accept/Ignore decision, fix 6; loads right after cma_walkthrough.js); top_basis.js added 13 Oct (one exact P(top) and one per-flight-hour basis for every pass/fail screen; loads right after fta_engine.js); slab_seats.js added 6 Oct (floating seats on a customer\'s own server; loads right after account_password.js); severity_tables.js added 3 Oct (severity definitions per certification basis; loads right after severity_rubrics.js); account_password.js added 3 Oct (Change password; loads right after mfa.js); license_token.js added 29 Sep (SEC-1: the licence bearer lives in memory, not localStorage; loads right after slab_config.js); design_baseline.js added 27 Sep (design baseline stamp; loads right after zonal_threats.js); zonal_threats.js added 27 Sep (per-item zonal threats; loads right after pra_framing.js); pra_framing.js added 27 Sep (PRA survivability framing; loads right after req_lint.js); req_lint.js added 27 Sep (requirement wording check + EARS; loads right after crew_credit.js); crew_credit.js added 27 Sep (alert independence, crew response credit, engine/propeller anchors; loads right after req_basis.js); req_basis.js added 27 Sep (assumption → requirement, rationale required, source-analysis tag; loads right after critical_gates.js); critical_gates.js added 27 Sep (critical AND-gate test for CMA scoping; loads right after qual_arg.js); qual_arg.js added 23 Sep (qualitative argument per F3230 X2; loads right after ub_stimuli.js); ub_stimuli.js added 23 Sep (integration stimuli for unintended behavior; loads right after pa_audit.js); pa_audit.js added 23 Sep (process assurance audits; loads right after usoc.js); usoc.js added 23 Sep (unsafe system operating conditions; loads right after pra_scenarios.js); pra_scenarios.js added 23 Sep (PRA scenarios + traced requirements; loads right after ai_audit.js); ai_audit.js added 23 Sep (AI call log + per-draft original and edits; loads right after zsa_record.js); f3061_dal.js added 23 Sep (Part 23 DALs per F3061 Table 1; loads right after severity_rubrics.js); zsa_record.js added 23 Sep (who/how/when/status per zonal finding; loads right after p23_assessment_level.js); p23_assessment_level.js added 23 Sep (Part 23 Assessment Level from F3230 Table 3; loads right after render_pass.js); render_pass.js added 23 Sep (one read-only pass per render; loads right after data_change.js); tree_warm.js added 23 Sep (worker warm-up of per-tree facts; loads right after model_checks.js); data_change.js added 23 Sep (shared change detector; loads right after save_watch.js); lazy_render.js added 23 Sep (render only what is on screen; loads right after error_watch.js); secret_store.js added 20 Sep (S8: the one place the page puts a secret); license_modal.js removed 15 Sep when SL-LICENSE-0001 was folded into SL-EULA-0004; …change_journal_sync.js 9 Sep; save_watch.js 13 Sep; error_watch.js 13 Sep)', tags === 378, 'got ' + tags);   // 13 Oct 2026: 260 -> 261, diagram_editor.js (the diagram editor core) is a new module. Earlier 13 Oct: 258 -> 260, top_basis.js (fixes 1/8) and cma_live.js (fix 6) are new modules, not a regression
  check('HTML comments balanced', (html.match(/<!--/g) || []).length === (html.match(/-->/g) || []).length);
  // Floors, not equality — a later build must not silently serve a stale cached file.
  // COMPONENT-WISE, not parseFloat: `>= 2.40` read as a float is `>= 2.4`, which a stale 2.9
  // satisfies. That is a silent false-pass in the one check standing between us and a stale
  // cached file. It also makes a correct 66.9 → 66.10 bump look like a regression, which is
  // how it was found. See tests/lib/pinfloor.js.
  const pin = f => PIN.pinOf(html, f);
  check('helpers_modules pin ≥ 2.42',   PIN.pinAtLeast(pin('helpers_modules.js'), '2.42'),  'got ' + pin('helpers_modules.js'));
  check('misc_fn_modules pin ≥ 66.33',  PIN.pinAtLeast(pin('misc_fn_modules.js'), '66.33'), 'got ' + pin('misc_fn_modules.js'));
  check('data_ops_modules pin ≥ 66.14', PIN.pinAtLeast(pin('data_ops_modules.js'), '66.14'),'got ' + pin('data_ops_modules.js'));
  check('support_modules pin ≥ 66.22',  PIN.pinAtLeast(pin('support_modules.js'), '66.22'), 'got ' + pin('support_modules.js'));
  // Prove the comparator itself, here, where a reader can see it: these are the two cases the
  // old parseFloat form got wrong.
  check('pin comparator: 66.10 is PAST 66.9 (float said otherwise)', PIN.pinAtLeast('66.10', '66.9'));
  check('pin comparator: a stale 2.9 does NOT satisfy a 2.40 floor', !PIN.pinAtLeast('2.9', '2.40'));
  check('pin comparator: a missing pin fails rather than defaulting open', !PIN.pinAtLeast(null, '1.0'));
  // _fhaPairCheck lives in helpers and is called from helpers; _refreshFhaFcOptions is called
  // from support with a typeof guard. Assert both files are still in the manifest at all —
  // a dropped tag is invisible in production (the SPA shell answers 200 for a missing file).
  ['helpers_modules.js', 'misc_fn_modules.js', 'data_ops_modules.js', 'support_modules.js']
    .forEach(f => check('still in the script manifest: ' + f, html.indexOf(f + '?v=') !== -1));
}

console.log('\n' + (fail ? 'FAIL' : 'PASS') + ' — ' + pass + ' passed, ' + fail + ' failed\n');
process.exit(fail ? 1 : 0);
