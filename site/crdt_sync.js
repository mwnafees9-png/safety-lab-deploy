/* 13 Oct 2026 (late, AutoSave, save_state.js v2.0): holdsSync() now means only "something waits for an acknowledgement". pushAccepted(snapshot) sends an acknowledged change made while moves or undos are still collected ON ITS OWN, through the hold: the accepted project (the collected moves left out) is written three-way, so teammates see it live; the moves follow on release() once acknowledged (they are then the only difference from the baseline), and Cancel on them sends nothing.
 */
/* 13 Oct 2026 (Office-style saving, fix2-J): while the person has UNSAVED work (save_state.js SLSaveState.holdsSync()) this module sends nothing and applies no pull: a teammate's update is merged into the doc and handed to SLSaveState.remoteArrived(), which rebases (pull({load,rebase}) + the person's unsaved records on top). release() lets held work go on Save; baseLive()/docHasContent()/pull() are exposed for that.
 */
/* 13 Oct 2026 (fix 6): projectConfig.cmaDecisionLog (the common cause decision log, cma_live.js) merges append-only, as the AI logs do (PC_LOGS).
 * crdt_sync.js — Phase 1: real-time co-authoring foundation (Yjs CRDT over Supabase Realtime).
 *
 * FLAG-GATED, and DEFAULT ON — see flagOn() below. Until 5 Sep 2026 this header described the
 * module as dormant until switched on, which had been false since the flag was inverted: flagOn()
 * returns true
 * unless something explicitly turns it OFF (window.SafetyLabAI.crdt=false, ?crdt=0, or
 * localStorage SLA_CRDT='0'). Corrected 5 Sep 2026. Which posture is INTENDED is still Waqas's
 * call (register O-7, open since 31 Aug); this comment now describes what the code does rather
 * than what someone once meant it to do, because a file that argues with itself is how the ITAR
 * fence below went unnoticed for weeks.
 *
 * Does not run for ITAR-controlled projects on our cloud — and as of 5 Sep 2026 that is actually
 * true; see _itar() and _fenced() (3 Oct 2026: the customer's own server is the one exception).
 *
 * 3 Oct 2026 (batch 5) — PROJECT SETTINGS SYNC FIELD BY FIELD. projectConfig used to travel as ONE
 * last-writer-wins value, so any change (even one new AI log line) resent the whole bundle and a
 * stale copy could flip "export-controlled" or "AI off" back off. Now: each top-level setting is
 * its own entry (map 'pc'), the two safety switches can only go from on to off when an engineer
 * unticks them (a newer deliberate-off stamp in controlStamps), and the AI logs (aiAuditLog,
 * aiDraftLog) are append-only maps that merge everyone's entries. The old single value stays
 * written as a MIRROR so older builds (the 0.18 desktop) keep working; a write from an older build
 * is detected and folded in under the same rules. See _pcPush / _pcPull below. Requires a Supabase session + an active cloud project. Loads Yjs (window.Y) lazily from vendor/yjs.min.js — if the
 * bundle is missing or the flag is off, this module does nothing and the app is unaffected.
 *
 * v1 scope: item-level merge for the aircraft-level flat tables (functions / FHA / requirements),
 * proving the loop. As of 11 Sep 2026 fault trees also merge at NODE level: each page is
 * decomposed into a shell + one record per node (keyed pageId:nodeId), so two people editing
 * different nodes of the same tree no longer overwrite each other (see _ftaDecompose below).
 *
 * Model coupling lives in safety_lab.js via window.__crdtCapture() / window.__crdtApply(partial);
 * this module is model-agnostic (Y.Doc + transport + per-item diff/merge only).
 */
(function () {
  'use strict';

  // Collections synced in v1 + their stable key field. MUST match __crdtCapture/__crdtApply.
  var COLLECTIONS = [
    { name: 'acFunctionsData',   key: 'subId' },
    { name: 'acFhaData',         key: 'internalId' },
    { name: 'acReqData',         key: 'internalId' },
    { name: 'acAssumptionsData', key: 'asmId' },
    { name: 'praData',           key: 'internalId' },
    { name: 'zsaData',           key: 'internalId' },
    { name: 'cmaData',           key: 'internalId' },
    { name: 'fmeaData',          key: 'internalId' },
    { name: 'acFcimData',        key: 'internalId' },
    { name: 'routingData',       key: 'internalId' },
    { name: 'resourcesData',     key: 'internalId' },
    { name: 'itemsData',         key: 'internalId' },
    { name: 'flightPhasesData',  key: 'phase' },
    { name: 'systemsData',       key: 'id' }
    // ftaPages is NOT in this generic list: fault trees get node-level merge below
    // (decomposed into a page shell + one record per node), so two people editing
    // different nodes of the SAME tree no longer overwrite each other.
  ];

  // WHOLE-VALUE stores (7 Sep 2026 COL rebuild): single objects/strings, not row lists.
  // Merged last-write-wins via one Y.Map ('whole'), keyed by store name. Safe for settings
  // that a field lock guards while actively edited. Only stores with a clean repaint are
  // listed here; murkier ones (stpaData, ftaConfig, mirror objects) stay on the snapshot
  // backup until they get proper repaint handling. __crdtApply renders each on arrival.
  // 3 Oct 2026 (batch 5): projectConfig left this list. It syncs field by field (PC below); the
  // 'whole' map still carries a MIRROR of it under the same name for older builds.
  var WHOLE = ['mlData', 'projectName', 'stpaData'];  // stpaData added 9 Sep — repaint via window.STPA_PANEL.render()

  // COUNTERS (7 Sep 2026): id-minting counters (next ASM-N, FMEA-N, review, internalId).
  // Merged MAX (never backward) via one 'counters' Y.Map — two people adding at once must
  // not reissue the same number. Monotonic: pushLocal only ever raises the map value, and
  // __crdtApply takes max(local, incoming), so the loop converges to the true high-water mark.
  var COUNTERS = ['acAsmCounter', 'fmeaCounter', 'reviewCounter', 'internalIdCounter'];

  // --- fault-tree NODE-LEVEL merge -------------------------------------------
  // A fault-tree PAGE carries a nested node tree under .root. Storing the whole
  // page as one value made two people editing the SAME tree last-write-wins — one
  // editor's node change silently lost the other's. We DECOMPOSE each page into a
  // flat "shell" (page fields minus .root) plus one record per node, keyed
  // pageId:nodeId. Node ids come from internalIdCounter (already MAX-merged), so
  // the key is stable and collision-free. Editing DIFFERENT nodes now touches
  // DIFFERENT keys and both survive; the SAME node is last-write-wins (guard it
  // with a node lock). The whole-page snapshot backup is untouched — this changes
  // only the live representation. Pure (no model/DOM), so it unit-tests hard.
  var FTA_SHELL = 'ftaPages';   // col: page shells,  keyed by page id
  var FTA_NODE  = 'ftaNodes';   // col: flat nodes,   keyed by 'pageId:nodeId'

  function _ftaStrip(n) {
    var o = {};
    for (var k in n) { if (k === 'children' || k === '_children') continue; if (Object.prototype.hasOwnProperty.call(n, k)) o[k] = n[k]; }
    return o;
  }
  // nested pages  ->  { shells:[page-without-root...], nodes:[flat node record...] }
  function _ftaDecompose(pages) {
    var shells = [], nodes = [];
    (pages || []).forEach(function (pg) {
      if (!pg || pg.id == null || pg.id === '') return;   // keyless page: snapshot carries it
      var shell = {};
      for (var k in pg) { if (k === 'root') continue; if (Object.prototype.hasOwnProperty.call(pg, k)) shell[k] = pg[k]; }
      shell.__hasTree = (pg.root != null);
      shells.push(shell);
      if (pg.root == null) return;
      (function walk(n, parentId, order) {
        if (!n || n.id == null || n.id === '') return;    // keyless node can't be merged (rare/legacy) — dropped from live, snapshot keeps it
        var kids = Array.isArray(n.children) ? n.children : null;
        var collapsed = false;
        if (!kids && Array.isArray(n._children)) { kids = n._children; collapsed = true; }
        nodes.push({
          nodeKey: String(pg.id) + ':' + String(n.id),
          pageId: pg.id, nodeId: n.id,
          parentId: (parentId == null ? null : parentId),
          order: order, kidsCollapsed: collapsed,
          node: _ftaStrip(n)
        });
        (kids || []).forEach(function (c, i) { walk(c, n.id, i); });
      })(pg.root, null, 0);
    });
    return { shells: shells, nodes: nodes };
  }
  // rebuild ONE page's nested root from its flat node records
  function _ftaRebuildTree(recs) {
    var byId = {}, ids = [];
    (recs || []).forEach(function (r) {
      if (!r || r.nodeId == null) return;
      var id = String(r.nodeId);
      if (byId[id]) return;                              // dedupe (defensive)
      var n = {}, src = r.node || {};
      for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) n[k] = src[k];
      byId[id] = { id: id, node: n, parentId: (r.parentId == null ? null : String(r.parentId)),
                   order: (typeof r.order === 'number' ? r.order : 0), kidsCollapsed: !!r.kidsCollapsed, kids: [] };
      ids.push(id);
    });
    if (ids.length === 0) return null;
    var cmp = function (a, b) {
      if (a.order !== b.order) return a.order - b.order;
      var na = Number(a.id), nb = Number(b.id);
      if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    };
    // attach each node to its parent; a null/missing parent makes it a root candidate
    var roots = [];
    ids.forEach(function (id) {
      var e = byId[id], pid = e.parentId;
      if (pid != null && byId[pid]) byId[pid].kids.push(e);
      else roots.push(e);
    });
    // the true root is an explicit null-parent node; extra candidates are orphans
    // (parent concurrently deleted, or a 2nd top event) — reattach them UNDER the
    // root so they stay VISIBLE and are never silently lost.
    var explicit = roots.filter(function (e) { return e.parentId == null; });
    var pool = (explicit.length ? explicit : roots).slice().sort(cmp);
    var root = pool[0];
    roots.forEach(function (e) { if (e !== root) { e.node._orphanReattached = true; root.kids.push(e); } });
    var seen = {};
    function assemble(e) {
      if (seen[e.id]) return null;                       // cycle / double-parent guard
      seen[e.id] = 1;
      var out = e.node, built = [];
      e.kids.slice().sort(cmp).forEach(function (c) { var b = assemble(c); if (b) built.push(b); });
      if (built.length === 0) out.children = [];
      else if (e.kidsCollapsed) { out._children = built; out.children = null; }
      else out.children = built;
      return out;
    }
    var tree = assemble(root);
    // any node never reached (pure cycle island) -> surface under root, never drop
    ids.forEach(function (id) {
      if (seen[id]) return;
      var b = assemble(byId[id]); if (!b) return;
      b._orphanReattached = true;
      if (!Array.isArray(tree.children)) {
        if (Array.isArray(tree._children)) { tree.children = tree._children; tree._children = null; }
        else tree.children = [];
      }
      tree.children.push(b);
    });
    return tree;
  }
  // { shells, nodes }  ->  nested pages  (legacy shells that still carry .root pass through)
  function _ftaRecompose(shells, nodes) {
    var byPage = {};
    (nodes || []).forEach(function (r) { if (!r || r.pageId == null) return; var pid = String(r.pageId); (byPage[pid] = byPage[pid] || []).push(r); });
    return (shells || []).map(function (sh) {
      var pg = {};
      for (var k in sh) { if (k === '__hasTree') continue; if (Object.prototype.hasOwnProperty.call(sh, k)) pg[k] = sh[k]; }
      var recs = byPage[String(sh.id)] || [];
      if (recs.length === 0) { pg.root = (sh.root != null ? sh.root : null); return pg; }   // legacy/skew: keep embedded root
      pg.root = _ftaRebuildTree(recs);
      return pg;
    });
  }
  // write a keyed array into col:/ord: maps (same posture as the generic loop)
  // Write a keyed array into col:/ord: maps. `full` = the seed posture (the model is
  // authoritative: the doc is made to mirror it, doc-only keys deleted). Otherwise the
  // three-way posture against the baseline (see _base above). Both leave the baseline
  // equal to what was written. Shared by the generic collections and the FTA shells/nodes.
  function _writeKeyed(name, arr, keyField, full, noDel) {
    var map = ydoc.getMap('col:' + name), ord = ydoc.getMap('ord:' + name), live = {};
    var bcol = _baseCol(name), bord = _baseOrd(name);
    (arr || []).forEach(function (item, i) {
      // NEVER collapse keyless rows (7 Sep 2026): a missing key would stringify to
      // "undefined" and every such row would overwrite the last. Skip from live-merge;
      // the snapshot backup still carries them.
      var kv = item ? item[keyField] : null;
      if (kv == null || kv === '') return;
      var k = String(kv); live[k] = 1;
      var next = JSON.stringify(item);
      if (full ? (map.get(k) !== next) : (bcol.get(k) !== next)) map.set(k, next);
      if (full ? (ord.get(k) !== i) : (bord.get(k) !== i)) ord.set(k, i);
      bcol.set(k, next); bord.set(k, i);
    });
    if (noDel) {
      // 12 Nov 2026: a large removal held back (pushLocal): nothing leaves the shared copy here; the keys drop out of
      // this tab's baseline below, so the next pull brings them back onto this screen.
    } else if (full) {
      Array.from(map.keys()).forEach(function (k) { if (!live[k]) map.delete(k); });
      Array.from(ord.keys()).forEach(function (k) { if (!live[k]) ord.delete(k); });
    } else {
      Array.from(bcol.keys()).forEach(function (k) { if (!live[k]) { if (map.has(k)) map.delete(k); if (ord.has(k)) ord.delete(k); } });
    }
    Array.from(bcol.keys()).forEach(function (k) { if (!live[k]) { bcol.delete(k); bord.delete(k); } });
  }
  function _ftaWriteKeyed(name, arr, keyField, full) { _writeKeyed(name, arr, keyField, full); }
  function _ftaReadKeyed(name) {
    var map = ydoc.getMap('col:' + name), ord = ydoc.getMap('ord:' + name);
    var keys = Array.from(map.keys()).sort(function (a, b) { var oa = ord.get(a), ob = ord.get(b); return (oa != null ? oa : 1e9) - (ob != null ? ob : 1e9); });
    var arr = [], bcol = _baseCol(name), bord = _baseOrd(name);
    bcol.clear(); bord.clear();
    keys.forEach(function (k, i) { var v = map.get(k); if (v != null) { try { arr.push(JSON.parse(v)); bcol.set(k, v); bord.set(k, i); } catch (_) {} } });
    return arr;
  }

  var Y = null, ydoc = null, chan = null, _client = null, _idb = null;
  var _started = false, _applying = false, _wsId = null, _projId = null;
  // 12 Nov 2026 (live team data): CAUGHT UP = this tab has merged the server's live copy since it started or came back,
  // and its live channel is joined. Only then does it hold every teammate's work. save_state.js used "online" alone
  // to decide that a moved cloud copy could be written over ('merged'): a tab with an old copy did exactly that.
  var _srvLoaded = false, _subOk = false, _hiddenAt = 0, _store = null;   // _store: crdt_store.js, the log of changes on the server
  function _caughtUp() { return !!(_started && ydoc && _online() && _srvLoaded && _subOk); }
  // 12 Nov 2026: a large removal held back by pushLocal, waiting for the person (three-way) or simply kept (seed).
  var _heldDel = null, _askingDel = false;
  // 12 Nov 2026 (v3.1): a removal Safety Lab itself prepared and approved (project_recovery.js taking a recovery back)
  // names its fault tree events here first, so the large-removal check does not hold it or ask the person about it.
  // Only a push whose deletions are ALL on this list, for this project, within ten minutes, passes; anything more asks.
  var _okDel = null;
  function allowRemoval(projectId, nodeKeys) {
    var m = {}; (nodeKeys || []).forEach(function (k) { m[String(k)] = 1; });
    _okDel = { project: String(projectId || ''), nodes: m, until: Date.now() + 10 * 60 * 1000 };
  }
  function _announced(keys) {
    if (!_okDel || _okDel.project !== String(_projId || '') || Date.now() > _okDel.until) return false;
    var names = Object.keys(keys || {});
    if (names.length !== 1 || names[0] !== FTA_NODE) return false;
    return keys[FTA_NODE].every(function (k) { return _okDel.nodes[String(k)] === 1; });
  }
  var _saveTimer = null, _pushTimer = null;
  // 13 Sep 2026 — THE SYNCED BASELINE (R18 rebuild). What every keyed row and every
  // whole-value store looked like the last time this tab and the doc agreed (after a
  // push of our own edit, or after a pull). pushLocal is a THREE-WAY comparison:
  //   local != baseline            -> a LOCAL edit   -> write it to the doc
  //   in baseline, gone locally    -> a LOCAL delete -> delete it from the doc
  //   local == baseline, doc lacks -> a REMOTE delete already merged into the doc ->
  //                                   leave it; the pull that follows removes it here
  // The old two-way push ("write whatever the doc lacks") could not tell the last two
  // apart and resurrected a teammate's delete whenever it ran after the delete had
  // merged. With the baseline, pushing BEFORE a pull is always safe, so a pull can
  // never discard an edit made here, however it was made.
  var _base = null;
  function _baseReset() { _base = { col: {}, ord: {}, whole: {}, pc: {}, logs: {}, raw: {}, rawList: {}, ctl: {}, pend: {} }; _pcDirty = true; _pcSeen = null; _pcPullDirty = true; _baseLive = false; }
  // 13 Oct 2026 (Office-style saving) — the baseline is LIVE once this tab and the doc have
  // agreed at least once (a pull, or a push of our own). Until then a three-way push would read
  // every local row as an edit; save_state.js rebases first.
  var _baseLive = false;
  // While the person has unsaved work, nothing goes out and nothing is pulled onto the screen:
  // teammates must never see a half-made change, and the doc must never carry unsaved work.
  // A teammate's update still merges into the doc (and its idb/server copies); SLSaveState is
  // told, and lays the person's unsaved records back on top of it (rebase).
  var _heldPush = false, _heldRemote = false;
  function _holding() { try { return !!(window.SLSaveState && typeof window.SLSaveState.holdsSync === 'function' && window.SLSaveState.holdsSync()); } catch (_) { return false; } }
  // 13 Sep 2026 — PER-USER UNDO (Waqas: "if I hit undo I want it to restore mine but not
  // impact teammates' work ... exactly how it is in Microsoft documents"). The snapshot undo
  // in helpers_modules restores the WHOLE project as this tab last saw it, which rolls a
  // teammate's newer rows back. While co-editing is live, undo/redo go here instead: a Yjs
  // UndoManager scoped to the synced tables, tracking only this tab's own transactions
  // ('local'). Undo removes this tab's change from the shared history and leaves everything
  // a teammate wrote standing — including a later edit of the same row, which wins, as in
  // Word/Excel co-authoring (a step a co-author has since overwritten cannot be taken back;
  // the manager walks on to this tab's previous own step, exactly as Word does). Seeds carry origin 'seed' and the stamp lives in the meta map,
  // so neither is ever an undo step. The undone state reaches the screen through the same
  // pull a teammate's edit would.
  var _undoMgr = null;
  var UNDO_CAPTURE_MS = 500;      // edits landing within this window form one undo step (the push debounce is 350 ms)
  function _undoScopes() {
    var scopes = [];
    COLLECTIONS.forEach(function (c) { scopes.push(ydoc.getMap('col:' + c.name), ydoc.getMap('ord:' + c.name)); });
    scopes.push(ydoc.getMap('col:' + FTA_SHELL), ydoc.getMap('ord:' + FTA_SHELL), ydoc.getMap('col:' + FTA_NODE), ydoc.getMap('ord:' + FTA_NODE), ydoc.getMap('whole'));
    scopes.push(ydoc.getMap(PC_MAP), ydoc.getMap(CTL_MAP));   // 3 Oct 2026: settings field by field, and this tab's views of the two safety switches (undo of a tick/untick works). The AI logs are append-only and never an undo step.
    return scopes;
  }
  function _makeUndo() {
    try { if (Y && Y.UndoManager) return new Y.UndoManager(_undoScopes(), { trackedOrigins: new Set(['local']), captureTimeout: UNDO_CAPTURE_MS }); } catch (_) {}
    return null;
  }
  function liveUndo() { return !!(_started && ydoc && _undoMgr); }
  // stopCapturing after each undo/redo: the manager groups changes within UNDO_CAPTURE_MS
  // into one step, and an edit typed right after a redo must never be glued to it (the
  // next undo would take both back).
  function undo() { if (!liveUndo() || !_undoMgr.canUndo()) return false; _undoMgr.undo(); _undoMgr.stopCapturing(); return true; }
  function redo() { if (!liveUndo() || !_undoMgr.canRedo()) return false; _undoMgr.redo(); _undoMgr.stopCapturing(); return true; }
  function canUndo() { return liveUndo() && _undoMgr.canUndo(); }
  function canRedo() { return liveUndo() && _undoMgr.canRedo(); }
  function _baseCol(name) { return _base.col[name] || (_base.col[name] = new Map()); }
  function _baseOrd(name) { return _base.ord[name] || (_base.ord[name] = new Map()); }
  _baseReset();
  // 31 Aug 2026 — adopt-model posture. An AUTHORITATIVE load (open-from-cloud,
  // server version restore) replaces the model wholesale; the CRDT doc must
  // MIRROR that model, not union stale local/server rows back into it. Without
  // this, the per-project IndexedDB doc resurrected a previous session's FHA
  // rows ~6s after a cloud load (reproduced live, 31 Aug: 0 -> 193 rows).
  // _adoptProj arms the NEXT start()-reconcile for that project (start is
  // async: Yjs load + idb whenSynced + server state); _adoptUntil turns any
  // pullToModel inside the window into a pushLocal, so the server-state merge
  // cannot undo the adoption (nor could early peer broadcasts, until 25 Dec 2026: see _adoptHard). Yjs tombstones the
  // deletes, so later merges of the same stale items stay deleted; items a
  // live peer creates AFTER the window merge normally.
  var ADOPT_WINDOW_MS = 15000;
  // 25 Dec 2026: the window protects a seed from an OLD copy of the project (the server's, this computer's). It also ran on a
  // teammate's live edit: for 15 s after a person opened a project their browser wrote its whole copy over what the others were
  // typing, without a word. A live edit is now taken in as at any other time; only a deliberate restore still overrides it.
  var _adoptProj = null, _adoptUntil = 0, _adoptHard = false, _heldOld = false;   // _heldOld: among what waited for a save was something other than a live edit

  // ---- Stage 2 (authoritative-CRDT) state ----------------------------------
  // FLAG-GATED, DEFAULT OFF (window.SL_CRDT_AUTHORITATIVE !== true). When OFF this
  // whole block is inert and adoptModel/start behave exactly as they did in Stage 1
  // (snapshot authoritative on open, CRDT mirrors). When ON, the live CRDT doc is
  // the source of truth on open and the whole-doc snapshot is a periodic BACKUP —
  // reconciled by a self-healing version STAMP so a stale CRDT copy can never win
  // over a newer snapshot. See safety-lab-sync design note (8 Sep 2026).
  var _reconcileProj = null;    // project awaiting a stamp-compare reconcile on the next start()
  var _reconcileVer = null;     // the snapshot version (_activeCloudDocVersion) captured at the open
  var _forceSeedProj = null;    // project that must snapshot-WIN regardless of stamp (a deliberate restore/rollback)
  var _tok = (function () { try { return (crypto.randomUUID ? crypto.randomUUID() : 'c' + Math.random().toString(36).slice(2)).slice(0, 8); } catch (_) { return 'c' + Date.now().toString(36).slice(-6); } })();

  // Default ON (further gated by _ready: signed-in + active cloud project + not ITAR). Kill-switch:
  // window.SafetyLabAI.crdt=false, ?crdt=0, or localStorage SLA_CRDT='0'.
  function flagOn() {
    try {
      if (window.SafetyLabAI && window.SafetyLabAI.crdt === false) return false;
      if (/[?&]crdt=0/.test(location.search)) return false;
      if (localStorage.getItem('SLA_CRDT') === '0') return false;
      return true;
    } catch (_) { return true; }
  }

  // ---- Stage 2 helpers (all no-ops / inert while the flag is OFF) -----------
  // The authority flag. DEFAULT OFF — absent flag = false = Stage 1 behavior.
  function authOn() {
    try { return (typeof window !== 'undefined') && window.SL_CRDT_AUTHORITATIVE === true; } catch (_) { return false; }
  }
  // The snapshot version the model was just loaded at. _activeCloudDocVersion is a
  // top-level `let` in bindings_modules.js (shared global lexical scope, like
  // projectConfig in _itar), so a typeof-guarded bare read reaches it without eval.
  function _docVer() {
    try {
      var E = (typeof SLEnv !== 'undefined') ? SLEnv : (typeof window !== 'undefined' ? window.SLEnv : null);
      if (E && typeof E.get === 'function') { var v = E.get('_activeCloudDocVersion'); if (v !== undefined) return (v == null ? null : v); }
    } catch (_) {}
    try { return (typeof _activeCloudDocVersion !== 'undefined' && _activeCloudDocVersion != null) ? _activeCloudDocVersion : null; } catch (_) { return null; }
  }
  // The self-healing STAMP: the project_documents.version this CRDT doc was last
  // reconciled against. Lives INSIDE the Yjs doc (meta Y.Map) so it travels with the
  // doc through idb + server persistence and merges LWW like any Y.Map value.
  function _stampGet() { try { return ydoc ? ydoc.getMap('meta').get('docVersion') : null; } catch (_) { return null; } }
  // 13 Sep 2026 — WRITTEN AS OUR OWN CHANGE. This set used to run outside any
  // transaction, so Yjs fired 'update' with a null origin; the handler below reads
  // null as "not ours" and ran a full pullToModel — every 12 s, on the cloud
  // autosave's clock, replacing every synced table on screen with the doc's copy.
  // A local edit still inside the 350 ms push debounce was wiped by that pull
  // (184 accepted FHA rows, R18). The stamp is ours: it broadcasts and saves like
  // any local write and never triggers a pull.
  function _stampSet(v) { try { if (ydoc && typeof v === 'number') ydoc.transact(function () { ydoc.getMap('meta').set('docVersion', v); }, 'local'); } catch (_) {} }

  // The reconcile decision, run on open when the flag is ON. The model already holds
  // the snapshot at version V. SEED (snapshot -> CRDT, protected by the adopt window)
  // when the snapshot is newer-or-unstamped (legacy project, a non-CRDT writer, or a
  // deliberate restore) — worst case this is exactly Stage 1's snapshot-wins. PULL
  // (CRDT -> model) only when the stamp PROVES the CRDT doc is at least as fresh as
  // snapshot V, so a live teammate's merged edit wins instead of being tombstoned.
  function _reconcileAuth(force, V) {
    if (V == null) V = _docVer();
    var stamp = _stampGet();
    var seed = force || stamp == null || (V != null && V > stamp);
    if (seed) {
      _adoptUntil = Date.now() + ADOPT_WINDOW_MS; _adoptHard = !!force;     // protect the seed from a stale server-union pull
      try { pushLocal({ full: true, force: !!force }); } catch (_) {}   // a deliberate restore may remove; a plain seed never removes a large part
      if (V != null) _stampSet(V);
    } else {
      _adoptUntil = 0;
      try { pullToModel({ load: true }); } catch (_) {}
    }
  }

  // Called by the ONE snapshot writer (cloud_writer) and the silent autosave
  // (cloud_sync) after a CONFIRMED write at version N. Advances the stamp so the
  // CRDT doc stays in lockstep with the backup: after this, CRDT is known to be at
  // least as fresh as snapshot N. MAX-merge (never regress). Inert while flag OFF.
  function noteSnapshotVersion(projId, version) {
    try {
      if (!authOn() || !ydoc || _projId !== projId || typeof version !== 'number') return;
      var cur = _stampGet();
      if (cur == null || version > cur) _stampSet(version);
    } catch (_) {}
  }
  // 5 Sep 2026 — THIS FENCE HAD NEVER FIRED ONCE.
  // `projectConfig` is a top-level `let` in a classic script (bindings_modules.js),
  // so it lives in the global LEXICAL environment and `window.projectConfig` is
  // permanently undefined — the same trap sl_env.js was written for. This
  // function therefore returned false for every project, including ITAR ones,
  // while the file header promised it "NEVER runs for ITAR-controlled projects".
  // Read through SLEnv, which is the one supported way to reach app state, and
  // do NOT use eval to reach it (the production CSP blocks eval — that is what
  // hollowed out lock_seal.js).
  //
  // AND IT FAILS CLOSED. If the accessor is unavailable the answer is "treat it
  // as controlled" and collaboration stays off. Fail-open is defensible for an
  // outage and indefensible for a controlled-data fence; a missing SLEnv means
  // the build is broken anyway, and a broken build must not start syncing an
  // ITAR project.
  function _itar() {
    try {
      // Order matters. SLEnv is the supported accessor and the only one that
      // works in every build. The BARE IDENTIFIER is the real variable — these
      // are classic scripts sharing one global lexical scope, which is exactly
      // why `window.projectConfig` was always undefined — and `typeof` guards it
      // without eval (the production CSP blocks eval; that is what hollowed out
      // lock_seal.js). If NEITHER is reachable we treat the project as
      // controlled and stay out: fail-open is defensible for an outage and
      // indefensible for a controlled-data fence.
      var E = (typeof SLEnv !== 'undefined') ? SLEnv : (typeof window !== 'undefined' ? window.SLEnv : null);
      if (E && typeof E.get === 'function') {
        var pc = E.get('projectConfig');
        if (pc !== undefined) return !!(pc && pc.isITARControlled);
      }
      if (typeof projectConfig !== 'undefined') {
        return !!(projectConfig && projectConfig.isITARControlled);
      }
      return true;                                              // fail CLOSED
    } catch (_) { return true; }                                // fail CLOSED
  }
  function _signedIn()  { try { return typeof window.isSupabaseSignedIn === 'function' && window.isSupabaseSignedIn(); } catch (_) { return false; } }
  function _proj()      { try { return (typeof window.getActiveCloudProjectId === 'function' && window.getActiveCloudProjectId()) || null; } catch (_) { return null; } }
  function _ws()        { try { return (typeof window.getActiveWorkspaceId === 'function' && window.getActiveWorkspaceId()) || null; } catch (_) { return null; } }
  // 3 Oct 2026 — on the customer's own server (SLConfig.ownServer, set by slab_config only after proving nothing points at Safety Lab) a controlled project syncs like any other: the server IS theirs. On our cloud: unchanged.
  function _ownServer() { try { var C = window.SLConfig; return !!(C && C.ownServer === true && !C.fatal); } catch (_) { return false; } }
  function _fenced()    { return _itar() && !_ownServer(); }
  function _ready()     { return flagOn() && !_fenced() && _signedIn() && !!_proj() && !!_ws(); }

  // H-5 (31 Aug 2026) — THE PROJECT-SWITCH WINDOW. refresh() polls every 6s, so
  // between the moment the app adopts a different project and the next tick,
  // _started is still true and ydoc is still bound to the PREVIOUS project's
  // IndexedDB store (slab-crdt-<oldId>) and Realtime channel. Anything that
  // fires in that window crosses the streams: a debounced pushLocal writes the
  // NEW project's rows into the OLD project's doc — and broadcasts them to
  // whoever is editing that project — while a pullToModel applies the OLD
  // project's rows onto the NEW model. adoptModel() now collapses the window to
  // zero for the paths that cause it, but the invariant is cheap and belongs at
  // the two functions that move data, because any future caller can re-open it.
  // Reads as stale when the doc's project is not the app's current project,
  // INCLUDING when the app has no cloud project at all (closing a project must
  // not flush the local model into the doc it just left).
  function _docStale()  { return _projId != null && _proj() !== _projId; }

  // base64 <-> Uint8Array (chunked so big updates don't blow the call stack)
  function b64enc(u8) { var s = '', C = 0x8000; for (var i = 0; i < u8.length; i += C) s += String.fromCharCode.apply(null, u8.subarray(i, i + C)); return btoa(s); }
  function b64dec(b)  { var s = atob(b), u8 = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); return u8; }

  function loadYjs(cb) {
    if (window.Y) { Y = window.Y; return cb(true); }
    var s = document.createElement('script');
    s.src = 'vendor/yjs.min.js'; s.async = true;
    s.onload  = function () { Y = window.Y || null; cb(!!Y); };
    s.onerror = function () { try { console.warn('[CRDT] Yjs bundle missing — run build-yjs.sh.'); } catch (_) {} cb(false); };
    (document.head || document.documentElement).appendChild(s);
  }


  // ---- projectConfig, FIELD BY FIELD (batch 5, 3 Oct 2026) -------------------------------
  // Waqas: settings sync field by field, not as one bundle; ITAR and AI-off can only be turned
  // off deliberately, never by a stale save; the AI log is append-only.
  //   PC_MAP        one entry per top-level setting (JSON), three-way pushed like a keyed row.
  //   PC_LOGS       the AI logs, each its own map keyed by entry: entries are only ever ADDED
  //                 (or updated in place, e.g. a trimmed output); the existing size caps are the
  //                 only thing that drops the oldest, exactly as before.
  //   PC_MAX        counters inside the settings, MAX-merged (never backward).
  //   CTL_MAP       the two safety switches. Every tab writes its OWN view under its own key
  //                 (so two views never overwrite each other, even when they meet only at the
  //                 handshake), and the answer is read from all of them: ON if any view says on,
  //                 unless a DELIBERATE off (projectConfig.controlStamps[name] = {on:false, at},
  //                 written only by the toggles in AI Settings) is newer than the newest on. A
  //                 stale copy, an older build or a seed from an old snapshot can say "off" as
  //                 often as it likes: without a newer deliberate stamp it changes nothing.
  //   MIRROR        whole['projectConfig'] = the merged settings as one value, plus
  //                 whole['__pcMirror'] = its fingerprint, for older builds. A mirror whose
  //                 fingerprint does not match was written by an older build: its changes are
  //                 folded in field by field under the same rules (_pcMigrateAndImport).
  var PC_MAP = 'pc', CTL_MAP = 'ctl';
  var PC_LOGS = {
    aiAuditLog: {
      cap: 500,
      key: function (e) { return String(typeof e.ts === 'number' ? e.ts : 0) + '|' + _fnv(_canon(e)); },   // key-order-free: a re-ordered copy is the same entry
      at: function (e) { return (e && typeof e.ts === 'number') ? e.ts : 0; }
    },
    aiDraftLog: {
      cap: 5000,
      key: function (e) { return String(e.id) + '|' + String(e.at || '') + '|' + String(e.inputHash || ''); },   // stable: survives the output being trimmed
      at: function (e) { var t = Date.parse((e && e.at) || ''); return isFinite(t) ? t : 0; }
    },
    // 13 Oct 2026 (fix 6): the common cause decision log (cma_live.js). Append-only like the AI
    // logs, so two teammates deciding at the same time both keep their entries. It is an audit
    // record, so the cap is far above any real project and only bounds a runaway writer.
    cmaDecisionLog: {
      cap: 100000,
      sparse: true,          // not written into the settings until it has an entry (an empty list would change every project's settings and set older builds answering it)
      key: function (e) { return String(e.id); },
      at: function (e) { var t = Date.parse((e && e.at) || ''); return isFinite(t) ? t : 0; }
    }
  };
  function _isAic(e) { return !!e && /^AIC-\d+$/.test(String(e.id || '')); }
  function _logSkip(name, e) { return !e || typeof e !== 'object' || ((name === 'aiDraftLog' || name === 'cmaDecisionLog') && !e.id); }
  var PC_MAX = { aiDraftCounter: 1 };
  var PC_CONTROLS = {
    isITARControlled: { get: function (pc) { return !!(pc && pc.isITARControlled); },
                        set: function (pc, on) { pc.isITARControlled = !!on; } },
    projectAiOff:     { get: function (pc) { return !!(pc && pc.aiSettings && pc.aiSettings.projectAiOff === true); },
                        set: function (pc, on) { if (!pc.aiSettings || typeof pc.aiSettings !== 'object') { if (!on) return; pc.aiSettings = {}; } pc.aiSettings.projectAiOff = !!on; } }
  };
  var PC_KEEP = { isITARControlled: 1, aiSettings: 1, controlStamps: 1 };   // never deleted by a sync
  function _fnv(s) {
    var h = 0x811c9dc5; s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  function _parse(v) { try { return v == null ? undefined : JSON.parse(v); } catch (_) { return undefined; } }
  // Key-order-free JSON: two copies of the same settings compare equal whatever order their keys
  // were written in (an older build re-serializes its own object, in its own key order).
  function _canon(v) {
    if (Array.isArray(v)) return '[' + v.map(function (x) { return (x === undefined || typeof x === 'function') ? 'null' : _canon(x); }).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined && typeof v[k] !== 'function'; })
        .map(function (k) { return JSON.stringify(k) + ':' + _canon(v[k]); }).join(',') + '}';
    }
    var j = JSON.stringify(v); return j === undefined ? 'null' : j;
  }
  function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  // 25 Dec 2026: SETTINGS SEVERAL PEOPLE FILL IN AT ONCE. The program plans, the milestones and gate reviews, and the RAM
  // Autopilot are each one setting, so two people answering different questions at the same moment had one of the two
  // answers replaced. These settings are merged entry by entry instead:
  //   on writing   what changed here is put onto what the doc holds now, not over it
  //   on crossing  two writes made without seeing each other: Yjs keeps one. The tab whose write lost puts its own changes
  //                onto the winner, once. Whether the winner had seen ours is read from Yjs itself (each write names the
  //                one it replaced), so a teammate who later clears an answer on purpose is never overruled.
  // Nothing about what is stored or sent changed, so older builds in the same project work as before.
  var PC_DEEP = { planAuto: 1, programSchedule: 1, ramAuto: 1, teamRules: 1 };
  // what `mine` changed since `base`, put onto `theirs`. Both changed the same entry: `win` ('mine' or 'theirs') keeps it.
  function _merge3(base, mine, theirs, win) {
    var cb = _canon(base), cm = _canon(mine), ct = _canon(theirs);
    if (cm === cb || cm === ct) return theirs;
    if (ct === cb) return mine;
    if (_isObj(mine) && _isObj(theirs)) {
      var b = _isObj(base) ? base : {}, out = {}, has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
      Object.keys(theirs).concat(Object.keys(mine).filter(function (k) { return !has(theirs, k); })).forEach(function (k) {
        var hm = has(mine, k), ht = has(theirs, k), hb = has(b, k);
        if (hm && ht) { out[k] = _merge3(hb ? b[k] : undefined, mine[k], theirs[k], win); return; }
        if (hm) { if (!hb || _canon(b[k]) !== _canon(mine[k])) out[k] = mine[k]; return; }        // theirs removed it: gone, unless changed here
        if (!hb || _canon(b[k]) !== _canon(theirs[k])) out[k] = theirs[k];                       // removed here: gone, unless they changed it
      });
      return out;
    }
    if (Array.isArray(mine) && Array.isArray(theirs)) {   // a list both added to: everyone's additions
      var bl = Array.isArray(base) ? base : [], pre = function (a) { return a.length >= bl.length && bl.every(function (x, i) { return _canon(x) === _canon(a[i]); }); };
      if (pre(mine) && pre(theirs)) { var add = theirs.slice(bl.length), seen = {}; add.forEach(function (x) { seen[_canon(x)] = 1; }); return theirs.concat(mine.slice(bl.length).filter(function (x) { return !seen[_canon(x)]; })); }
    }
    return win === 'mine' ? mine : theirs;
  }
  function _topItem(map, k) { try { return map._map.get(k) || null; } catch (_) { return null; } }
  // did the write now on top come from someone who had ours? Each write names the one it replaced.
  function _sawOurs(item, id) {
    var by = {}, x = item; try { var l = item; while (l) { by[l.id.client + ':' + l.id.clock] = l; l = l.left; } } catch (_) { return true; }
    for (var n = 0; x && n < 100000; n++) { if (x.id.client === id.client && x.id.clock === id.clock) return true; var o = x.origin; if (!o) return false; if (o.client === id.client && o.clock === id.clock) return true; x = by[o.client + ':' + o.clock]; }
    return true;   // the history cannot be read: leave what is there alone
  }
  function _pcNote(map, k, before) { var it = _topItem(map, k), p = _base.pend[k]; if (it) _base.pend[k] = { id: { client: it.id.client, clock: it.id.clock }, b: p ? p.b : before, m: map.get(k) }; }
  function _pcRebase() {
    var map = ydoc.getMap(PC_MAP), todo = [];
    Object.keys(_base.pend).forEach(function (k) {
      var p = _base.pend[k], it = _topItem(map, k);
      if (!it) { delete _base.pend[k]; return; }
      if (it.id.client === p.id.client && it.id.clock === p.id.clock) return;   // still ours on top
      delete _base.pend[k];
      if (_sawOurs(it, p.id) || !map.has(k)) return;
      var cur = _parse(map.get(k)), next = _merge3(_parse(p.b), _parse(p.m), cur, 'theirs');
      if (_canon(next) !== _canon(cur)) todo.push([k, JSON.stringify(next), map.get(k)]);
    });
    if (todo.length) ydoc.transact(function () { todo.forEach(function (t) { map.set(t[0], t[1]); _pcTouch(); _pcNote(map, t[0], t[2]); }); }, 'seed');
  }
  function _stamp(pc, c) { var s = pc && pc.controlStamps && pc.controlStamps[c]; return (s && typeof s === 'object' && typeof s.at === 'number') ? s : null; }
  // controlStamps merge: per switch, the newest stamp wins.
  function _mergeStamps(a, b) {
    var out = {}, k;
    a = _isObj(a) ? a : {}; b = _isObj(b) ? b : {};
    for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k];
    for (k in b) if (Object.prototype.hasOwnProperty.call(b, k)) {
      var sa = out[k], sb = b[k];
      if (!sa || typeof sa.at !== 'number' || (sb && typeof sb.at === 'number' && sb.at > sa.at)) out[k] = sb;
    }
    return out;
  }
  // This tab's view of one switch, as it goes into CTL_MAP.
  function _ctlEntry(pc, c) {
    var on = PC_CONTROLS[c].get(pc), st = _stamp(pc, c);
    if (on) return { on: true, at: (st && st.on === true) ? st.at : 0 };
    var d = !!(st && st.on === false);
    return { on: false, at: d ? st.at : 0, d: d };
  }
  // The answer for one switch from every view: undefined when nobody has written one yet.
  function _ctlEffective(c) {
    var cm = ydoc.getMap(CTL_MAP), suffix = ':' + c, hasOn = false, onAt = -1, offAt = -1, any = false;
    Array.from(cm.keys()).forEach(function (k) {
      if (k.slice(-suffix.length) !== suffix) return;
      var e = _parse(cm.get(k)); if (!e || typeof e !== 'object') return;
      any = true;
      var at = (typeof e.at === 'number') ? e.at : 0;
      if (e.on === true) { hasOn = true; if (at > onAt) onAt = at; }
      else if (e.d === true && at > offAt) offAt = at;
    });
    if (!any) return undefined;
    return hasOn && !(offAt > onAt);
  }
  // The newest time any view of switch c carries (0 when none): a deliberate change is stamped
  // after it, so it wins whatever the clocks of the machines involved say.
  function _ctlFloor(c) {
    if (!ydoc) return 0;
    var cm = ydoc.getMap(CTL_MAP), suffix = ':' + c, top = 0;
    Array.from(cm.keys()).forEach(function (k) { if (k.slice(-suffix.length) !== suffix) return; var e = _parse(cm.get(k)); if (e && typeof e.at === 'number' && e.at > top) top = e.at; });
    return top;
  }
  function _ctlWrite(key, entry) {
    var cm = ydoc.getMap(CTL_MAP), next = JSON.stringify(entry);
    if (cm.get(key) !== next) { cm.set(key, next); _pcTouch(); }
  }
  // Views that cannot change the answer (not the newest on, not the newest deliberate off) are
  // dropped once there are many, so the map stays small. "Newest" is a TOTAL order (time, then
  // key), so every tab picks the same keeper from the same views; and the overall newest view is
  // never dropped by anyone (no tab knows a newer one), so tabs pruning at the same moment can
  // never delete every "on" between them (review finding, 3 Oct 2026).
  function _ctlNewer(a, b) { return !b || a.at > b.at || (a.at === b.at && a.k > b.k); }
  function _ctlPrune() {
    var cm = ydoc.getMap(CTL_MAP);
    if (cm.size <= 40) return;
    Object.keys(PC_CONTROLS).forEach(function (c) {
      var suffix = ':' + c, bestOn = null, bestOff = null, all = [];
      Array.from(cm.keys()).forEach(function (k) {
        if (k.slice(-suffix.length) !== suffix) return;
        var e = _parse(cm.get(k)) || {}, at = (typeof e.at === 'number') ? e.at : 0, me = { k: k, at: at };
        all.push(k);
        if (e.on === true && _ctlNewer(me, bestOn)) bestOn = me;
        if (e.on !== true && e.d === true && _ctlNewer(me, bestOff)) bestOff = me;
      });
      all.forEach(function (k) { if ((!bestOn || k !== bestOn.k) && (!bestOff || k !== bestOff.k)) { cm.delete(k); _pcTouch(); } });
    });
  }
  // The settings as the doc holds them now (field map + logs + switches). With no field map yet
  // (a doc written only by older builds) the mirror is the answer.
  function _pcRead() {
    var map = ydoc.getMap(PC_MAP), out = {};
    if (map.size === 0) {
      var legacy = _parse(ydoc.getMap('whole').get('projectConfig'));
      if (_isObj(legacy)) { for (var lk in legacy) if (Object.prototype.hasOwnProperty.call(legacy, lk)) out[lk] = legacy[lk]; }
    } else {
      Array.from(map.keys()).sort().forEach(function (k) { var v = _parse(map.get(k)); if (v !== undefined) out[k] = v; });   // sorted: every tab builds the same mirror
    }
    var lists = {};
    Object.keys(PC_LOGS).forEach(function (name) {
      var L = PC_LOGS[name], lm = ydoc.getMap('log:' + name), arr = [];
      if (lm.size === 0 && (map.size === 0 || L.sparse)) { lists[name] = null; return; }   // mirror-only doc: the mirror's list stands (a sparse log with no entries is simply absent)
      Array.from(lm.keys()).forEach(function (k) { var v = _parse(lm.get(k)); if (v && typeof v === 'object') arr.push({ k: k, v: v }); });
      arr.sort(function (x, y) { var d = L.at(x.v) - L.at(y.v); return d !== 0 ? d : (x.k < y.k ? -1 : (x.k > y.k ? 1 : 0)); });
      lists[name] = arr;
    });
    // The 23 Sep move, done by the merge: AIC- entries found in the cost log belong to the draft
    // log (ai_audit.js v1.1). Kept in the cost-log map so nothing is ever lost, shown in the draft log.
    if (lists.aiAuditLog && lists.aiDraftLog) {
      var have = {};
      lists.aiDraftLog.forEach(function (x) { have[String(x.v.id)] = 1; });
      lists.aiAuditLog.forEach(function (x) { if (_isAic(x.v) && !have[String(x.v.id)]) { lists.aiDraftLog.push({ k: 'm|' + x.k, v: x.v }); have[String(x.v.id)] = 1; } });
      lists.aiDraftLog.sort(function (x, y) { var d = PC_LOGS.aiDraftLog.at(x.v) - PC_LOGS.aiDraftLog.at(y.v); return d !== 0 ? d : (x.k < y.k ? -1 : (x.k > y.k ? 1 : 0)); });
      lists.aiAuditLog = lists.aiAuditLog.filter(function (x) { return !_isAic(x.v); });
    }
    Object.keys(PC_LOGS).forEach(function (name) {
      if (!lists[name]) return;
      var list = lists[name].map(function (x) { return x.v; });
      if (list.length > PC_LOGS[name].cap) list = list.slice(list.length - PC_LOGS[name].cap);
      out[name] = list;
    });
    if (out.controlStamps !== undefined) out.controlStamps = _mergeStamps({}, out.controlStamps);
    Object.keys(PC_CONTROLS).forEach(function (c) {
      var eff = _ctlEffective(c);
      if (eff !== undefined) PC_CONTROLS[c].set(out, eff);
    });
    return out;
  }
  // Add this tab's log entries to the log maps. Never deletes an entry another tab added; the
  // size cap drops the oldest, as the single-copy log always did.
  function _logPush(name, list, full, onlyNew) {
    var L = PC_LOGS[name], lm = ydoc.getMap('log:' + name);
    var b = _base.logs[name] || (_base.logs[name] = new Map());
    if (!onlyNew) {                                   // the whole list unchanged since this tab last pushed it: nothing to do
      var whole = JSON.stringify(Array.isArray(list) ? list : []);
      if (!full && _base.rawList[name] === whole) return;
      _base.rawList[name] = whole;
    }
    (Array.isArray(list) ? list : []).forEach(function (e) {
      if (_logSkip(name, e)) return;
      var k = L.key(e);
      if (onlyNew) { if (!lm.has(k)) { lm.set(k, JSON.stringify(e)); _pcTouch(); } return; }   // an older build's copy: add what is missing, nothing else
      // Compared key-order-free: pulling an entry into this tab's model can reorder its keys (the
      // model is updated in place), which must not count as an edit and bounce back.
      var raw = JSON.stringify(e), r = _base.raw[name] || (_base.raw[name] = new Map());
      if (!full && r.get(k) === raw) return;                    // unchanged since this tab last looked (fast path)
      r.set(k, raw);
      var bd = b.get(k);
      if (!full && bd !== undefined && (bd === raw || _canon(_parse(bd)) === _canon(e))) return;   // no edit here
      var cur = lm.get(k);
      if (cur === undefined || (cur !== raw && _canon(_parse(cur)) !== _canon(e))) { lm.set(k, raw); _pcTouch(); }
      b.set(k, raw);
    });
    if (lm.size > L.cap + 50) {                     // prune in a batch, oldest first, down to the cap
      var arr = [];
      Array.from(lm.keys()).forEach(function (k) { arr.push({ k: k, t: L.at(_parse(lm.get(k)) || {}) }); });
      arr.sort(function (x, y) { return (x.t - y.t) || (x.k < y.k ? -1 : (x.k > y.k ? 1 : 0)); });
      arr.slice(0, arr.length - L.cap).forEach(function (x) { lm.delete(x.k); b.delete(x.k); });
      _pcTouch();
    }
  }
  // Write one settings object into the doc. `posture`: 'three-way' (only what changed here since
  // the baseline), 'full' (the model is authoritative: seed/adopt), 'legacy' (an older build's
  // whole-bundle write: only the fields that differ from the previous mirror).
  function _pcWrite(local, posture, prevLegacy) {
    if (!_isObj(local)) return;
    var map = ydoc.getMap(PC_MAP), b = _base.pc;
    var keys = {};
    Object.keys(local).forEach(function (k) { if (!PC_LOGS[k]) keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      // Compared key-order-free (see _canon): the same setting re-serialized in another key order
      // is not a change, so it is never re-sent and never bounces between tabs or builds.
      var v = local[k] === undefined ? null : local[k];
      var raw = JSON.stringify(v), cur = map.get(k);
      var same = function (str) { return str !== undefined && (str === raw || _canon(_parse(str)) === _canon(v)); };
      var changed;
      if (posture === 'full') changed = !same(cur);
      else if (posture === 'legacy') changed = !(prevLegacy && (k in prevLegacy) && same(JSON.stringify(prevLegacy[k]))) && !same(cur);
      else changed = !same(b[k]);
      var b0 = b[k];
      if (posture !== 'legacy') b[k] = raw;
      if (!changed) return;
      if (PC_MAX[k] && typeof v === 'number') { var cv = _parse(cur); if (typeof cv === 'number' && cv >= v) return; }
      var next = (k === 'controlStamps') ? JSON.stringify(_mergeStamps(_parse(cur), v)) : raw;
      if (PC_DEEP[k] && posture !== 'full' && cur !== undefined) next = JSON.stringify(_merge3(posture === 'legacy' ? (prevLegacy || {})[k] : _parse(b0), v, _parse(cur), 'mine'));
      if (cur === undefined || (cur !== next && _canon(_parse(cur)) !== _canon(_parse(next)))) { map.set(k, next); _pcTouch(); if (PC_DEEP[k] && posture === 'three-way') _pcNote(map, k, cur); }
    });
    // deletions: a field this tab removed (three-way), every field the model lacks (full), or a
    // field the older build removed (legacy). The safety switches and their stamps never go.
    var gone = [];
    if (posture === 'full') Array.from(map.keys()).forEach(function (k) { if (!keys[k]) gone.push(k); });
    else if (posture === 'legacy') Object.keys(prevLegacy || {}).forEach(function (k) { if (!keys[k] && !PC_LOGS[k]) gone.push(k); });
    else Object.keys(b).forEach(function (k) { if (!keys[k]) gone.push(k); });
    gone.forEach(function (k) {
      if (posture !== 'legacy') delete b[k];
      if (PC_KEEP[k]) return;
      if (map.has(k)) { map.delete(k); _pcTouch(); }
    });
    // the switches: this tab's view under this tab's key. An older build cannot stamp, so its
    // view is only ever an ON, recorded under the shared 'legacy:' key as newer than every view
    // known (no machine's clock involved). An off from it is never written at all: it could not
    // change the answer, and writing it would overwrite an older build's earlier ON.
    Object.keys(PC_CONTROLS).forEach(function (c) {
      if (posture === 'legacy') {
        var was = PC_CONTROLS[c].get(prevLegacy || {}), now = PC_CONTROLS[c].get(local);
        if (!now || (prevLegacy && was === now)) return;
        _ctlWrite('legacy:' + c, { on: true, at: _ctlFloor(c) + 1 });
        return;
      }
      var entry = JSON.stringify(_ctlEntry(local, c)), ev = JSON.parse(entry);
      // A view that is OFF without a deliberate stamp never changes the answer, so it is never
      // written. In particular it never replaces this tab's own ON view: restoring or opening an
      // older version in the tab that ticked a switch cannot turn it off for everyone.
      if ((posture === 'full' || _base.ctl[c] !== entry) && (ev.on === true || ev.d === true)) _ctlWrite(String(ydoc.clientID) + ':' + c, ev);
      _base.ctl[c] = entry;
    });
    _ctlPrune();
    Object.keys(PC_LOGS).forEach(function (name) { if (name in local) _logPush(name, local[name], posture === 'full', posture === 'legacy'); });
  }
  // Keep the single-value mirror current for older builds, fingerprinted as ours. Always run
  // inside a 'seed' transaction (shared with peers, never an undo step).
  // Rebuilt only when a settings map changed since the last mirror (the maps are watched), so an
  // edit to a table row costs nothing here even with a long AI log.
  var _pcDirty = true, _pcSeen = null, _pcPullDirty = true;
  // Every write of ours marks the settings changed directly: when a write happens inside another
  // transaction's cleanup, Yjs runs its observers later, too late for the decisions below.
  function _pcTouch() { _pcDirty = true; _pcPullDirty = true; }
  function _pcWatch() {
    if (!ydoc || ydoc.__pcWatched) return;
    ydoc.__pcWatched = true;
    var mark = function () { _pcTouch(); };   // a teammate's change (observers run before the update event)
    [PC_MAP, CTL_MAP].concat(Object.keys(PC_LOGS).map(function (n) { return 'log:' + n; })).forEach(function (n) { ydoc.getMap(n).observe(mark); });
  }
  function _orderLike(v, ref) {
    if (Array.isArray(v)) return v.map(function (x, i) { return _orderLike(x, Array.isArray(ref) ? ref[i] : undefined); });
    if (!v || typeof v !== 'object') return v;
    var out = {}, r = (ref && typeof ref === 'object' && !Array.isArray(ref)) ? ref : {};
    Object.keys(r).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(v, k)) out[k] = _orderLike(v[k], r[k]); });
    Object.keys(v).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(out, k)) out[k] = _orderLike(v[k], r[k]); });
    return out;
  }
  function _pcMirror(read, force) {
    var wmap = ydoc.getMap('whole');
    // Only when OUR view of the settings changed since we last wrote or accepted a mirror. A mirror
    // that changed or vanished on its own (an older build's write, or a write still waiting for a
    // lost message to arrive) is never "answered" here: answering is how two tabs ping-pong.
    if (!force && !_pcDirty && _pcSeen != null) return;
    // Written in the key order of the mirror already there (nested objects too), new keys after.
    // An older build applies the mirror IN PLACE, which keeps its own key order; if ours matched
    // a different order, its baseline would never equal its own copy and it would keep re-sending
    // a stale copy over a teammate's change (review finding, two older builds + one new tab).
    var m = JSON.stringify(_orderLike(read || _pcRead(), _parse(wmap.get('projectConfig') || _base.whole.projectConfig))), h = _fnv(m);
    if (wmap.get('projectConfig') !== m) wmap.set('projectConfig', m);
    if (wmap.get('__pcMirror') !== h) wmap.set('__pcMirror', h);
    _base.whole.projectConfig = m;
    _pcSeen = wmap.get('projectConfig');
    _pcDirty = false;
  }
  // A doc written only by older builds has no field map: fill it from the mirror once (origin
  // 'seed', so it is never an undo step); its switches become a shared 'mirror:' view, not
  // deliberate. Then fold in any whole-bundle write an older build made since (its fingerprint
  // does not match), field by field, under the same rules.
  function _pcMigrateAndImport() {
    var wmap = ydoc.getMap('whole'), map = ydoc.getMap(PC_MAP);
    _pcWatch();
    var wv = wmap.get('projectConfig');
    if (wv == null) return;
    if (map.size > 0 && wv === _pcSeen) return;                 // the mirror we last wrote or checked
    var ours = (wmap.get('__pcMirror') === _fnv(wv));
    if (map.size > 0 && ours) { _pcSeen = wv; return; }
    ydoc.transact(function () {
      var legacy = _parse(wv);
      if (!_isObj(legacy)) return;
      if (map.size === 0) {
        Object.keys(legacy).forEach(function (k) { if (!PC_LOGS[k]) map.set(k, JSON.stringify(legacy[k] === undefined ? null : legacy[k])); });
        _pcTouch();
        Object.keys(PC_LOGS).forEach(function (name) { if (name in legacy) _logPush(name, legacy[name], true); });
        Object.keys(PC_CONTROLS).forEach(function (c) { if (PC_CONTROLS[c].get(legacy)) _ctlWrite('mirror:' + c, { on: true, at: 0 }); });   // an on carried over; an off needs no view
      } else {
        _pcWrite(legacy, 'legacy', _parse(_base.whole.projectConfig) || null);
        // An older build often only re-sends what it was given, in its own key order. If its copy
        // says the same as the doc, accept it as the mirror rather than answering it: an answer
        // would bounce straight back to it, and back again, for as long as both are open.
        var now = _pcRead();
        if (_canon(now) === _canon(legacy)) { _pcSeen = wv; _base.whole.projectConfig = wv; _pcDirty = false; return; }
        _pcMirror(now, true);                 // its copy says something else (a stale off, a removed field): tell it what the doc holds
        return;
      }
      _pcMirror();
    }, 'seed');
  }
  // When this tab's view of a switch is not the doc's answer (its off was not deliberate),
  // bring its model back in line with the doc.
  function _pcCorrectIfHeld(local) {
    try {
      var held = false;
      Object.keys(PC_CONTROLS).forEach(function (c) { var eff = _ctlEffective(c); if (eff !== undefined && PC_CONTROLS[c].get(local) !== eff) held = true; });
      if (!held) return;
      var cur = _pcRead();
      _pcBaseFromDoc(cur);
      _applying = true;
      try { if (window.__crdtApply) window.__crdtApply({ projectConfig: cur }); } finally { _applying = false; }
      try { console.info('[CRDT] export control / AI off follows the team: only unticking it in AI Settings turns it off.'); } catch (_) {}
    } catch (_) {}
  }
  // The baseline after a pull: what the doc holds, and this tab's switch views as the pulled
  // settings express them (so the next push writes a view only when an engineer changes it).
  function _pcBaseFromDoc(pulled) {
    var map = ydoc.getMap(PC_MAP), b = {};
    if (pulled) Object.keys(pulled).forEach(function (k) { if (!PC_LOGS[k]) b[k] = JSON.stringify(pulled[k] === undefined ? null : pulled[k]); });   // what the model was given
    else Array.from(map.keys()).forEach(function (k) { b[k] = map.get(k); });
    _base.pc = b;
    Object.keys(PC_LOGS).forEach(function (name) {
      var lm = ydoc.getMap('log:' + name), bl = new Map();
      Array.from(lm.keys()).forEach(function (k) { bl.set(k, lm.get(k)); });
      _base.logs[name] = bl;
    });
    var ctl = {};
    if (pulled) Object.keys(PC_CONTROLS).forEach(function (c) { ctl[c] = JSON.stringify(_ctlEntry(pulled, c)); });
    _base.ctl = ctl;
  }

  // ---- model <-> Y.Doc -------------------------------------------------------
  // pushLocal(opts): opts.full = seed posture (model wins, doc mirrors it) — used by
  // the reconcile/adopt paths that have just replaced the model wholesale. The default
  // is the three-way posture: only what changed HERE since the baseline goes out.
  // What a push would delete from the shared copy, per kind, with the keys (so a confirmed removal deletes exactly those).
  function _planDeletes(cap, fta, full) {
    var out = { rows: 0, pages: 0, nodes: 0, keys: {}, before: { rows: 0, pages: 0, nodes: 0 }, large: false, text: '' };
    function one(name, arr, keyField) {
      var map = ydoc.getMap('col:' + name), live = {}, ks = [];
      (arr || []).forEach(function (it) { var kv = it ? it[keyField] : null; if (kv != null && kv !== '') live[String(kv)] = 1; });
      var src = full ? Array.from(map.keys()) : Array.from(_baseCol(name).keys());
      src.forEach(function (k) { if (!live[k] && map.get(k) !== undefined) ks.push(k); });
      if (ks.length) out.keys[name] = ks;
      return { del: ks.length, size: map.size };
    }
    COLLECTIONS.forEach(function (c) { var r = one(c.name, cap[c.name] || [], c.key); out.rows += r.del; out.before.rows += r.size; });
    var sp = one(FTA_SHELL, fta.shells, 'id'); out.pages = sp.del; out.before.pages = sp.size;
    var sn = one(FTA_NODE, fta.nodes, 'nodeKey'); out.nodes = sn.del; out.before.nodes = sn.size;
    var CG = window.SLContentGuard;
    // a duplicate tree moved to the project's retired copies is kept whole there, not lost: it goes out without asking
    if (CG && CG.retired && (out.pages || out.nodes)) {
      var rt = {}; CG.retired(cap).forEach(function (p) { rt[String(p.id)] = 1; });
      out.pages = (out.keys[FTA_SHELL] || []).filter(function (k) { return !rt[k]; }).length;
      out.nodes = (out.keys[FTA_NODE] || []).filter(function (k) { return !Object.keys(rt).some(function (id) { return k.indexOf(id + ':') === 0; }); }).length;
    }
    if (CG && (out.rows || out.pages || out.nodes)) {
      var L = CG.isLarge({ rows: out.rows, pages: out.pages, nodes: out.nodes }, out.before);
      out.large = !!L.big && !_announced(out.keys); out.text = L.text;
    }
    return out;
  }
  function _holdDeletes(plan, full) {
    var pid = _projId;
    _heldDel = { at: Date.now(), text: plan.text, keys: plan.keys, full: !!full, project: pid };
    try { console.warn('[CRDT] a push would have removed ' + plan.text + ' from the shared copy: held back (' + (full ? 'seed' : 'this tab\'s edit') + ')'); } catch (_) {}
    try { if (typeof window.jrnl === 'function') window.jrnl('removal-held', (full ? 'This tab opened with an older copy that is missing ' : 'A change in this tab would remove ') + plan.text + ' from the shared project. Nothing was removed.'); } catch (_) {}
    // once the team's work is back on this screen nothing is held any more (the cloud save waits for that: cloud_writer.js)
    var bringBack = function () { try { if (_projId === pid && !_holding()) { pullToModel(); if (_heldDel && _heldDel.project === pid && !_askingDel) _heldDel = null; } } catch (_) {} };
    if (full) {
      try { if (typeof window.showToast === 'function') window.showToast('This tab had an older copy of the project, missing ' + plan.text + ' that your team has. Nothing was removed: the team\'s work stays and appears here in a moment.', 'warning', 12000); } catch (_) {}
      setTimeout(bringBack, Math.max(0, (_adoptUntil || 0) - Date.now()) + 300);
      return;
    }
    if (_askingDel) return;
    var c = window.slConfirm;
    if (typeof c !== 'function') { setTimeout(bringBack, 0); return; }
    _askingDel = true;
    Promise.resolve(c('This would remove ' + plan.text + ' from the shared project, for everyone on the team.\n\nIf you did not just delete this yourself, choose Cancel: this tab may have an older copy of the project.', { title: 'Remove ' + plan.text + '?', danger: true, okText: 'Remove for everyone', cancelText: 'Cancel' }))
      .then(function (yes) {
        _askingDel = false;
        if (_projId !== pid || !ydoc) return;
        if (yes) {
          ydoc.transact(function () {
            Object.keys(plan.keys).forEach(function (name) {
              var map = ydoc.getMap('col:' + name), ord = ydoc.getMap('ord:' + name);
              plan.keys[name].forEach(function (k) { if (map.has(k)) map.delete(k); if (ord.has(k)) ord.delete(k); });
            });
          }, 'local');
          try { if (typeof window.jrnl === 'function') window.jrnl('removal-confirmed', 'Removed ' + plan.text + ' from the shared project (confirmed).'); } catch (_) {}
          _heldDel = null;
        } else {
          try { if (typeof window.jrnl === 'function') window.jrnl('removal-cancelled', 'Kept ' + plan.text + ' in the shared project.'); } catch (_) {}
          _heldDel = null;
        }
        bringBack();
      }, function () { _askingDel = false; bringBack(); });
  }
  function pushLocal(opts) {
    if (!ydoc || _applying) return;
    if (_docStale()) return;                          // H-5: never write this model into another project's doc
    var through = !!(opts && opts.through);           // AutoSave: pushAccepted, the accepted state only
    if (_holding() && !through) { _heldPush = true; return; }     // 13 Oct 2026: what waits for an acknowledgement stays on this device
    var full = !!(opts && opts.full);
    var cap; try { cap = (opts && opts.capture) ? opts.capture : (window.__crdtCapture ? window.__crdtCapture() : null); } catch (_) { cap = null; }
    if (!cap) return;
    try { _pcMigrateAndImport(); } catch (_) {}
    var _fta = _ftaDecompose(cap.ftaPages || []);
    // 12 Nov 2026 (live team data, 10 and 11 Nov): ONE PUSH NEVER SILENTLY REMOVES A LARGE PART OF THE SHARED PROJECT.
    // A student's browser held an old copy and its writes took 250 fault tree events down to 135 for the whole team.
    // Measure what this push would delete first (SLContentGuard, the one rule for every writer). Large and not a
    // deliberate restore (opts.force): nothing is deleted. A seed or adopt (full) keeps the teammates' work and says
    // so; this tab's own edit (three-way) asks the person before anything leaves the shared copy.
    var _plan = _planDeletes(cap, _fta, full);
    var _noDel = false;
    if (_plan.large && !(opts && opts.force)) {
      _noDel = true;
      _holdDeletes(_plan, full);
    }
    ydoc.transact(function () {
      COLLECTIONS.forEach(function (c) { _writeKeyed(c.name, cap[c.name] || [], c.key, full, _noDel); });
      // fault trees: node-level merge — decompose page trees into shells + flat nodes
      _writeKeyed(FTA_SHELL, _fta.shells, 'id', full, _noDel);
      _writeKeyed(FTA_NODE, _fta.nodes, 'nodeKey', full, _noDel);
      var wmap = ydoc.getMap('whole');
      WHOLE.forEach(function (name) {
        if (!(name in cap)) return;
        var next = JSON.stringify(cap[name] === undefined ? null : cap[name]);
        if (full ? (wmap.get(name) !== next) : (_base.whole[name] !== next)) wmap.set(name, next);
        _base.whole[name] = next;
      });
      // 3 Oct 2026 (batch 5): settings field by field (the mirror for older builds follows,
      // in its own transaction, so it is never an undo step of this tab)
      if ('projectConfig' in cap) _pcWrite(cap.projectConfig, full ? 'full' : 'three-way');
      var cmap = ydoc.getMap('counters');
      COUNTERS.forEach(function (name) {
        var v = cap[name];
        if (typeof v === 'number') { var cur = cmap.get(name); if (cur === undefined || v > cur) cmap.set(name, v); }
      });
      // typeCounters (object of per-node-type counts) — each key MAX-merged under 'tc:<type>'
      // in the same counters map, so two users adding different node types never collide.
      var tc = cap.typeCounters;
      if (tc && typeof tc === 'object') {
        Object.keys(tc).forEach(function (t) {
          var tv = tc[t];
          if (typeof tv === 'number') { var tk = 'tc:' + t; var tcur = cmap.get(tk); if (tcur === undefined || tv > tcur) cmap.set(tk, tv); }
        });
      }
    }, full ? 'seed' : 'local');
    if ('projectConfig' in cap) { try { if (ydoc.getMap(PC_MAP).size > 0) ydoc.transact(function () { _pcMirror(); }, 'seed'); } catch (_) {} }
    if ('projectConfig' in cap) _pcCorrectIfHeld(cap.projectConfig);
    _baseLive = true; _heldPush = through ? _holding() : false;   // after pushAccepted the collected moves still wait
  }
  // 13 Oct 2026 (AutoSave): an acknowledged change made while moves or undos are collected goes
  // out on its own: the stores of the accepted snapshot (save_state.js, SLChangeAck.acceptedSnapshot)
  // replace the live ones in the capture, and the write is three-way, so only what was accepted since
  // the baseline is sent (never the moves, never a teammate's row taken back). Needs a live baseline:
  // without one (the sync just started) release() measures everything later, as before.
  function pushAccepted(snap) {
    if (!_started || !ydoc || _applying || !snap || typeof snap !== 'object') return false;
    if (_docStale() || !_baseLive) return false;
    var live; try { live = window.__crdtCapture ? window.__crdtCapture() : null; } catch (_) { live = null; }
    if (!live) return false;
    var cap = {};
    Object.keys(live).forEach(function (k) { cap[k] = Object.prototype.hasOwnProperty.call(snap, k) ? JSON.parse(JSON.stringify(snap[k] === undefined ? null : snap[k])) : live[k]; });
    try { pushLocal({ capture: cap, through: true }); } catch (e) { try { console.warn('[CRDT] pushAccepted failed', e); } catch (_) {} return false; }
    return true;
  }

  // pullToModel(opts): opts.load = the doc is being adopted onto a model that was just
  // LOADED (open-from-cloud reconcile, start): the model holds a snapshot, not local
  // edits, so nothing is pushed first. Default (a live update from a teammate): push
  // first, then pull.
  function pullToModel(opts) {
    if (!ydoc) return;
    if (_docStale()) return;                          // H-5: never apply another project's rows onto this model
    // 13 Oct 2026: unsaved work on screen: the update waits in the doc; SLSaveState rebases.
    if (_holding() && !(opts && opts.rebase)) { _heldOld = _heldOld || !(opts && opts.live); _heldRemote = true; try { window.SLSaveState.remoteArrived(opts || {}); } catch (_) {} return; }
    if (_adoptUntil && Date.now() < _adoptUntil && !(opts && (opts.rebase || (opts.live && !_adoptHard)))) { try { pushLocal({ full: true }); } catch (_) {} return; }   // adopt window: model is authoritative
    // 13 Sep 2026 — A PULL NEVER DISCARDS A LOCAL CHANGE (R18). Push FIRST, always: the
    // three-way push writes exactly the edits made here since the baseline (and only
    // those — it cannot resurrect a delete that has already merged into the doc), so
    // the doc carries our rows before we read it back. The debounce timer, if armed,
    // is consumed here rather than firing a second, redundant push later.
    if (_pushTimer) { try { clearTimeout(_pushTimer); } catch (_) {} _pushTimer = null; }
    if (!(opts && opts.load)) { try { pushLocal(); } catch (_) {} }
    // 12 Nov 2026: what this tab showed before the pull (its baseline), to say plainly when a teammate's change removes a lot.
    var _before = null;
    if (!(opts && opts.load) && _baseLive) {
      try { _before = { rows: 0, pages: _baseCol(FTA_SHELL).size, nodes: _baseCol(FTA_NODE).size }; COLLECTIONS.forEach(function (c) { _before.rows += _baseCol(c.name).size; }); } catch (_) { _before = null; }
    }
    var partial = {};
    COLLECTIONS.forEach(function (c) {
      var map = ydoc.getMap('col:' + c.name);
      var ord = ydoc.getMap('ord:' + c.name);
      // map keys are unique (dedupe is automatic); order by the keyed index map.
      var keys = Array.from(map.keys()).sort(function (a, b) {
        var oa = ord.get(a), ob = ord.get(b);
        return (oa != null ? oa : 1e9) - (ob != null ? ob : 1e9);
      });
      var arr = [], bcol = _baseCol(c.name), bord = _baseOrd(c.name);
      bcol.clear(); bord.clear();
      keys.forEach(function (k, i) { var v = map.get(k); if (v != null) { try { arr.push(JSON.parse(v)); bcol.set(k, v); bord.set(k, i); } catch (_) {} } });
      partial[c.name] = arr;
    });
    // fault trees: recompose shells + flat nodes back into nested pages
    partial.ftaPages = _ftaRecompose(_ftaReadKeyed(FTA_SHELL), _ftaReadKeyed(FTA_NODE));
    if (_before && window.SLContentGuard) {
      try {
        var _after = { rows: 0, pages: _baseCol(FTA_SHELL).size, nodes: _baseCol(FTA_NODE).size };
        COLLECTIONS.forEach(function (c) { _after.rows += (partial[c.name] || []).length; });
        var _L = window.SLContentGuard.loss(_before, _after);
        if (_L.big) {
          try { if (typeof window.showToast === 'function') window.showToast('A teammate\'s change just removed ' + _L.text + ' from the shared project. If that was a mistake, it can be brought back from the project history.', 'warning', 12000); } catch (_) {}
          try { if (typeof window.jrnl === 'function') window.jrnl('removal-arrived', 'A teammate\'s change removed ' + _L.text + ' from the shared project.'); } catch (_) {}
          try { console.warn('[CRDT] a teammate\'s change removed ' + _L.text); } catch (_) {}
        }
      } catch (_) {}
    }
    var wmap = ydoc.getMap('whole');
    WHOLE.forEach(function (name) {
      if (wmap.has(name)) { try { partial[name] = JSON.parse(wmap.get(name)); _base.whole[name] = wmap.get(name); } catch (_) {} }
    });
    // 3 Oct 2026 (batch 5): settings field by field (an older build's write folded in first)
    try { _pcMigrateAndImport(); } catch (_) {}
    try { _pcRebase(); } catch (e) { try { console.warn('[CRDT] a settings merge was skipped', e); } catch (_) {} }
    // only when a settings map changed since the last pull (a table edit leaves the settings alone)
    if ((ydoc.getMap(PC_MAP).size > 0 || wmap.has('projectConfig')) && (_pcPullDirty || (opts && opts.load))) {
      _pcPullDirty = false;
      var _pcNow = _pcRead();
      // keep the mirror current (two tabs' mirrors can cross; an undo reverts fields, not the mirror)
      try { if (ydoc.getMap(PC_MAP).size > 0) ydoc.transact(function () { _pcMirror(_pcNow); }, 'seed'); } catch (_) {}
      partial.projectConfig = _pcNow;
      _pcBaseFromDoc(partial.projectConfig);
      if (wmap.has('projectConfig')) _base.whole.projectConfig = wmap.get('projectConfig');
    }
    var cmap = ydoc.getMap('counters');
    var counters = {};
    COUNTERS.forEach(function (name) { var v = cmap.get(name); if (typeof v === 'number') counters[name] = v; });
    partial.__counters = counters;
    var tcOut = {};
    Array.from(cmap.keys()).forEach(function (key) { if (key.indexOf('tc:') === 0) { var tv = cmap.get(key); if (typeof tv === 'number') tcOut[key.slice(3)] = tv; } });
    partial.__typeCounters = tcOut;
    _applying = true;
    try { if (window.__crdtApply) window.__crdtApply(partial); } finally { _applying = false; }
    _baseLive = true;
    // 11 Nov 2026 (live team data): this pull has just replaced every tree page with the live shared copy's, so the
    // load clean-ups (duplicate trees, false obsolete flags: load_repair.js) run again here. Without this they ran on
    // the saved copy only and the pull put the copies and flags straight back. What they change is this tab's own
    // edit: the three-way push that follows writes it into the live shared copy, so it stays cleaned for everyone.
    try {
      var LR = window.SLLoadRepair;
      if (LR) { if (opts && opts.load) LR.run('live-copy'); else if (typeof LR.soon === 'function') LR.soon('live-update'); }
    } catch (_) {}
  }

  // ---- transport (Supabase Realtime broadcast) -------------------------------
  function _broadcast(event, payload) { try { if (chan) chan.send({ type: 'broadcast', event: event, payload: payload }); } catch (_) {} }
  // 25 Dec 2026: a live message has a size limit (3 MB on our plan) and a bigger one is dropped without a word: the whole
  // Aeolus was sent on every join and nobody got it. A change too big to send live is saved first and the others are told
  // to read it from the server ('ylog', crdt_store.js); builds before this one ignore that message and catch up on reload.
  var LIVE_MAX = 2000000, _tellAfterSave = false;
  function _broadcastUpdate(u8) {
    var s = b64enc(u8);
    if (_store && s.length > _ms('SL_CRDT_LIVE_MAX', LIVE_MAX)) { _tellAfterSave = true; _scheduleSave(); return; }
    _broadcast('yupdate', { u: s, t: _tok });
  }
  function _applyRemote(b64) { try { Y.applyUpdate(ydoc, b64dec(b64), 'remote'); } catch (e) { try { console.warn('[CRDT] applyUpdate failed', e); } catch (_) {} } }

  function start() {
    if (_started || !_ready()) return;
    loadYjs(function (ok) {
      if (!ok || !_ready() || _started) return;
      try { _client = window.getSupabaseClient && window.getSupabaseClient(); } catch (_) { _client = null; }
      if (!_client) return;
      _wsId = _ws(); _projId = _proj();
      _baseReset();
      _srvLoaded = false; _subOk = false; _heldDel = null;
      ydoc = new Y.Doc();
      _store = window.SLCrdtStore ? window.SLCrdtStore.open(_client, _projId, ydoc, Y) : null; _tellAfterSave = false;
      _undoMgr = _makeUndo();
      ydoc.on('update', function (update, origin) {
        // ours: an edit ('local'), a seed ('seed'), or our own undo/redo (the UndoManager is
        // the origin) — all broadcast to peers. An undo/redo ALSO pulls: its result reaches
        // the model the way a teammate's change would.
        var ours = (origin === 'local' || origin === 'seed' || (_undoMgr && origin === _undoMgr));
        if (ours) _broadcastUpdate(update);
        if (_store && origin !== _idb && origin !== 'persist') _store.note(update);
        if (origin !== 'local' && origin !== 'seed' && origin !== _idb) pullToModel(origin === 'remote' || (origin === 'persist' && _store && _store.state().mode === 'log' && _store.state().loaded) ? { live: true } : undefined);   // changes read from the log after the first reading are teammates' edits too
          // idb-origin updates reconciled once after load
        if (origin !== _idb) _scheduleSave();       // don't re-save what we just read back from idb
        // H-1 (31 Aug 2026) — the GC ledger. `t` is the last time this project's
        // local doc changed; crdt_gc will not retire a doc unless the server is
        // confirmed to have caught up with this mark. Cheap, and it is the only
        // evidence that distinguishes "synced and idle" from "holds offline work".
        try { if (window.SafetyLabCRDTGC) window.SafetyLabCRDTGC.note(_projId, 't'); } catch (_) {}
      });
      _started = true;

      // Phase 2 — durable LOCAL persistence first (IndexedDB). Works with no network and survives a
      // reload/restart, so edits made offline are never lost; they merge on reconnect.
      _idb = null;
      try { if (Y.IndexeddbPersistence) _idb = new Y.IndexeddbPersistence('slab-crdt-' + _projId, ydoc); } catch (_) { _idb = null; }

      var afterLocal = function () {
        // ---- Stage 2 (flag ON): stamp-based reconcile. The MODEL already holds the
        // snapshot at version V; SEED when the snapshot is newer-or-unstamped (safe,
        // = Stage 1), PULL only when the stamp proves the CRDT doc is at least as fresh.
        if (authOn()) {
          var isTarget = (_reconcileProj != null && _reconcileProj === _projId);
          var force = isTarget && (_forceSeedProj === _projId);
          var V = isTarget ? _reconcileVer : null;
          _reconcileProj = null; _reconcileVer = null; _forceSeedProj = null;
          var seedFresh = function () {
            _adoptUntil = Date.now() + ADOPT_WINDOW_MS; _adoptHard = false; try { pushLocal({ full: true }); } catch (_) {}
            var vv = (V != null) ? V : _docVer(); if (vv != null) _stampSet(vv);
          };
          if (_docHasContent()) {
            _reconcileAuth(force, V);
            if (_online()) _goOnline();
          } else if (_online()) {
            _loadState(function (had) {
              if (!had) seedFresh(); else _reconcileAuth(force, V);
              if (!chan) _openChannel();
            });
          } else {
            seedFresh();
          }
          _renderOfflineBadge();
          try { console.info('[CRDT] (auth) active on slab-crdt:' + _wsId + ':' + _projId + ' stamp=' + _stampGet() + (_online() ? '' : ' (OFFLINE)')); } catch (_) {}
          return;
        }
        // ---- Stage 1 (flag OFF, DEFAULT): adopt-model posture, unchanged. -------
        // adopt-model: this start follows an authoritative load of _projId — the
        // MODEL is the working copy; the idb/server docs get mirrored to it.
        var adopt = (_adoptProj != null && _adoptProj === _projId);
        if (adopt) { _adoptProj = null; _adoptUntil = Date.now() + ADOPT_WINDOW_MS; _adoptHard = true; }
        if (_docHasContent()) {
          // we have a local offline copy → it's the working doc; merge the server on top if online
          if (adopt) pushLocal({ full: true }); else pullToModel({ load: true });
          if (_online()) _goOnline();
        } else if (_online()) {
          // nothing local yet, online → let the server doc be authoritative (don't seed stale local)
          _loadState(function (had) {
            if (adopt || !had) pushLocal({ full: true }); else pullToModel({ load: true });
            if (!chan) _openChannel();
          });
        } else {
          // nothing local, offline → seed from whatever model is on this device
          pushLocal({ full: true });
        }
        _renderOfflineBadge();
        try { console.info('[CRDT] active on slab-crdt:' + _wsId + ':' + _projId + (_online() ? '' : ' (OFFLINE — local only, will sync on reconnect)')); } catch (_) {}
      };
      if (_idb && _idb.whenSynced) _idb.whenSynced.then(afterLocal).catch(afterLocal);
      else afterLocal();
    });
  }

  // Bring a started session online: merge the latest server doc, ensure the live channel is up, and
  // re-handshake so edits made while offline propagate to peers. Idempotent (CRDT union, no overwrite).
  function _goOnline() {
    if (!_started || !_client || !_online()) return;
    _loadState(function () {});
    if (!chan) { _openChannel(); }
    else {
      try { _broadcast('ysync1', { sv: b64enc(Y.encodeStateVector(ydoc)), t: _tok }); } catch (_) {}
      setTimeout(_sayAll, 400);
    }
    _renderOfflineBadge();
  }

  // our whole state to the peers, as far as a live message carries it; with the log everything else reaches them from there
  function _sayAll() { try { if (ydoc) _broadcastUpdate(Y.encodeStateAsUpdate(ydoc)); } catch (_) {} }
  function _online() { try { return navigator.onLine !== false; } catch (_) { return true; } }
  function _docHasContent() { try { if (COLLECTIONS.some(function (c) { return ydoc.getMap('col:' + c.name).size > 0; })) return true; return ydoc.getMap('col:' + FTA_SHELL).size > 0 || ydoc.getMap('col:' + FTA_NODE).size > 0; } catch (_) { return false; } }
  function _renderOfflineBadge() {
    var show = _started && !_online();
    var el = document.getElementById('crdt-offline');
    if (!show) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'crdt-offline';
      el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483600;background:#fff4e5;color:#7a4b00;border:1px solid #f0c878;border-radius:10px;padding:8px 12px;font-size:12.5px;box-shadow:0 6px 20px rgba(0,0,0,.15);';
      el.textContent = '⚡ Offline — changes save on this device and sync when you reconnect.';
      document.body.appendChild(el);
    }
  }

  function _openChannel() {
    // 3 Oct 2026 — private: Realtime authorizes join and send against realtime.messages policies
    // (migration 20261003a): members receive, editors send. A public channel checked nothing.
    chan = _client.channel('slab-crdt:' + _wsId + ':' + _projId, { config: { private: true, broadcast: { self: false } } });
    chan.on('broadcast', { event: 'yupdate' }, function (m) { if (m && m.payload && m.payload.u) _applyRemote(m.payload.u); });
    chan.on('broadcast', { event: 'ysync1' }, function (m) {
      if (!m || !m.payload || !m.payload.sv) return;
      try { _broadcastUpdate(Y.encodeStateAsUpdate(ydoc, b64dec(m.payload.sv))); } catch (_) {}
    });
    chan.on('broadcast', { event: 'ylog' }, function () { if (_store && _started) _loadState(function () {}); });
    chan.subscribe(function (status) {
      if (status !== 'SUBSCRIBED') { _subOk = false; return; }
      _subOk = true;
      // ask peers for what we're missing, then push our full state so peers get our unique data
      try { _broadcast('ysync1', { sv: b64enc(Y.encodeStateVector(ydoc)), t: _tok }); } catch (_) {}
      setTimeout(_sayAll, 800);
    });
  }

  // ---- persistence (project_crdt) -------------------------------------------
  function _loadState(cb) {
    if (_store) {
      var st0 = _store, tries = 0;
      var go = function () { return st0.load().catch(function (e) { if (st0 !== _store || ++tries > 2 || !_online()) throw e; return new Promise(function (y) { setTimeout(y, tries * 2000); }).then(go); }); };
      go().then(function (had) { if (st0 !== _store) return; _srvLoaded = true; cb(had); if (st0.waiting()) _scheduleSave(); },
        function (e) { if (st0 !== _store) return; try { console.warn('[CRDT] the live shared copy could not be read: ' + (e && e.message || e)); } catch (_) {} cb(false); });
      return;
    }
    try {
      _client.from('project_crdt').select('state').eq('project_id', _projId).maybeSingle()
        .then(function (res) {
          if (res && res.error) return cb(false);        // 12 Nov 2026: a failed read is not "caught up"
          var st = res && res.data && res.data.state;
          if (st) { try { Y.applyUpdate(ydoc, b64dec(st), 'persist'); _srvLoaded = true; return cb(true); } catch (_) { return cb(false); } }
          _srvLoaded = true;                              // the server has no live copy yet: nothing to catch up on
          cb(false);
        })
        .catch(function () { cb(false); });
    } catch (_) { cb(false); }
  }
  // 11 Nov 2026 (live team data, 9 Nov): A SAVE OF THE LIVE SHARED COPY NEVER FAILS SILENTLY. This write used to
  // return on res.error and swallow a thrown error, with no retry until the next edit: one user's browser stopped
  // saving for about half an hour and nothing said so. Now every outcome is acted on:
  //   ok      -> the failure state (if any) is cleared;
  //   failed  -> (a REST error, a thrown error, or no answer within SAVE_TIMEOUT_MS) the person sees "Not saved for
  //              your team" in the save indicator (save_state.js teamSync), it is tried again on a growing wait
  //              (SAVE_RETRY_MS, and at once when the network comes back or the person clicks Retry), and it is
  //              written to the project's change log (jrnl 'save-failed', then 'save-recovered') and the console.
  var SAVE_WAIT_MS = 5000, SAVE_TIMEOUT_MS = 45000, SAVE_RETRY_MS = [5000, 10000, 20000, 40000, 60000];
  var _saveFails = 0, _saveBusy = false, _saveAgain = false, _saveFailSince = 0, _saveLastErr = '', _saveOffline = false;
  function _ms(name, d) { try { var v = window[name]; return (typeof v === 'number') ? v : d; } catch (_) { return d; } }
  function _saveTell(ok, why) {
    try { if (window.SLSaveState && typeof window.SLSaveState.teamSync === 'function') window.SLSaveState.teamSync(ok, why); } catch (_) {}
  }
  function _saveJournal(kind, msg) { try { if (typeof window.jrnl === 'function') window.jrnl(kind, msg); } catch (_) {} }
  function _saveFailed(pid, why) {
    if (pid !== _projId) return;                       // the project was switched while the request ran
    _saveFails++; _saveLastErr = why;
    if (_saveFails === 1) _saveFailSince = Date.now();
    try { console.warn('[CRDT] the live shared copy was NOT saved (attempt ' + _saveFails + '): ' + why); } catch (_) {}
    _saveTell(false, why);
    // logged on the first failure and then every fifth, so a long outage does not flood the change log
    if (_saveFails === 1 || _saveFails % 5 === 0) _saveJournal('save-failed', 'The live shared copy could not be saved (attempt ' + _saveFails + '): ' + why + '. The changes are kept on this device and tried again automatically.');
    if (!_online()) { _saveOffline = true; return; }   // the network went away mid-request: the 'online' event retries
    var wait = SAVE_RETRY_MS[Math.min(_saveFails - 1, SAVE_RETRY_MS.length - 1)];
    _scheduleSave(_ms('SL_CRDT_SAVE_RETRY_MS', wait));
  }
  function _saveOk(pid) {
    try { if (window.SafetyLabCRDTGC) window.SafetyLabCRDTGC.note(pid, 's'); } catch (_) {}
    if (pid !== _projId) return;
    if (_saveFails) {
      var mins = Math.max(1, Math.round((Date.now() - _saveFailSince) / 60000));
      _saveJournal('save-recovered', 'The live shared copy is saved again after ' + _saveFails + ' failed attempt' + (_saveFails === 1 ? '' : 's') + ' over about ' + mins + ' minute' + (mins === 1 ? '' : 's') + '.');
      _saveFails = 0; _saveFailSince = 0; _saveLastErr = '';
    }
    _saveTell(true);
  }
  function _saveNow() {
    if (!_client || !ydoc || !_projId) return;
    // Offline is its own, already visible state (the offline badge, "Not saved: offline"): no request is made and no
    // timer burns retries; the 'online' event saves what waited.
    if (!_online()) { _saveOffline = true; return; }
    _saveOffline = false;
    if (_saveBusy) { _saveAgain = true; return; }      // one request at a time; what changed meanwhile goes next
    var pid = _projId, done = false, timer = null;
    var finish = function (ok, why) {
      if (done) return; done = true;
      if (timer) { clearTimeout(timer); timer = null; }
      if (pid !== _projId) return;                     // the project was left while this ran: the next one has its own save
      _saveBusy = false;
      if (ok) _saveOk(pid); else _saveFailed(pid, why);
      if (_saveAgain) { _saveAgain = false; if (ok) _scheduleSave(); }
    };
    _saveBusy = true;
    if (_store) {
      var st1 = _store;
      st1.save().then(function () {
        finish(true); if (st1 !== _store) return;
        if (_tellAfterSave) { _tellAfterSave = false; _broadcast('ylog', { t: _tok }); }
        // the log is folded by one browser at a time as far as chance allows; two at once does no harm
        if (st1.due()) setTimeout(function () { if (st1 === _store && !_saveBusy) st1.fold(); }, _ms('SL_CRDT_FOLD_WAIT_MS', 1000 + Math.random() * 20000));
      }, function (e) { finish(false, String((e && e.message) || e || 'no connection to the cloud')); });
      return;
    }
    try {
      var state = b64enc(Y.encodeStateAsUpdate(ydoc));
      var limit = _ms('SL_CRDT_SAVE_TIMEOUT_MS', SAVE_TIMEOUT_MS);
      timer = setTimeout(function () { finish(false, 'the cloud did not answer within ' + Math.round(limit / 1000) + ' seconds'); }, limit);
      Promise.resolve(_client.from('project_crdt')
        .upsert({ project_id: pid, state: state, updated_at: new Date().toISOString() }, { onConflict: 'project_id' }))
        .then(function (res) {
          // supabase-js resolves on a REST error too, so `res.error` is the check.
          if (res && res.error) finish(false, String(res.error.message || res.error.code || 'the cloud refused the write'));
          else finish(true);
        }, function (e) { finish(false, String((e && e.message) || e || 'no connection to the cloud')); });
    } catch (e) { finish(false, String((e && e.message) || e)); }
  }
  function _scheduleSave(ms) {
    if (_saveTimer) return;   // coalesce — at most one upsert per window
    _saveTimer = setTimeout(function () { _saveTimer = null; _saveNow(); }, (typeof ms === 'number') ? ms : _ms('SL_CRDT_SAVE_WAIT_MS', SAVE_WAIT_MS));
  }
  // Retry now (the save indicator's Retry, and the network coming back).
  function retrySave() {
    if (!_started || !ydoc) return false;
    if (_saveTimer) { try { clearTimeout(_saveTimer); } catch (_) {} _saveTimer = null; }
    _saveNow();
    return true;
  }

  function stop() {
    try { clearTimeout(_pushTimer); } catch (_) {} _pushTimer = null;
    try { clearTimeout(_saveTimer); } catch (_) {} _saveTimer = null;
    if (_saveFails) { _saveFails = 0; _saveFailSince = 0; _saveLastErr = ''; _saveTell(true); }   // the failure belonged to the project being left
    // the last changes still go out for the project being left; what does not arrive is on this computer and goes next time
    try { if (_store) { if (_store.state().loaded && _store.waiting() && _online()) _store.save().catch(function () {}); _store.close(); } } catch (_) {} _store = null; _saveBusy = false; _saveAgain = false;
    try { if (chan) chan.unsubscribe(); } catch (_) {}
    chan = null;
    try { if (_idb && _idb.destroy) _idb.destroy(); } catch (_) {} _idb = null;
    try { if (_undoMgr && _undoMgr.destroy) _undoMgr.destroy(); } catch (_) {} _undoMgr = null;
    try { if (ydoc) ydoc.destroy(); } catch (_) {}
    ydoc = null; _started = false; _baseReset();
    _srvLoaded = false; _subOk = false; _heldDel = null;
    try { var b = document.getElementById('crdt-offline'); if (b) b.remove(); } catch (_) {}
  }

  // called from safety_lab.js scheduleAutosave() — debounced so rapid edits coalesce into one push
  function onLocalChange() {
    if (!_started || _applying) return;
    if (_holding()) { _heldPush = true; return; }     // 13 Oct 2026: sent on Save (release)
    clearTimeout(_pushTimer);
    _pushTimer = setTimeout(function () { try { pushLocal(); } catch (_) {} }, 350);
  }

  // (re)start when workspace/project/eligibility changes
  function refresh() {
    var w = _ws(), p = _proj();
    if (_started && (w !== _wsId || p !== _projId || !_ready())) stop();
    if (!_started && _ready()) start();
  }

  // Called by _loadCloudProject / _applyServerRestore the moment they have
  // replaced the model: if CRDT is already live on that project, mirror NOW;
  // otherwise arm the next start()-reconcile. Either way the adopt window
  // covers the merges that follow.
  function adoptModel(opts) {
    var p = _proj();
    if (!p) return;
    var force = !!(opts && opts.force);   // a deliberate restore/rollback: snapshot must WIN even under the flag
    if (authOn()) {
      // Stage 2: reconcile the live CRDT doc against the just-loaded snapshot by STAMP.
      // Capture V now (= _activeCloudDocVersion, set by the caller just before this).
      _reconcileVer = _docVer();
      if (force) _forceSeedProj = p;
      if (_started && ydoc && _projId === p) {
        try { _reconcileAuth(force, _reconcileVer); } catch (_) {}
        _reconcileVer = null; _forceSeedProj = null;
      } else {
        _reconcileProj = p;                 // afterLocal reconciles (reads _reconcileVer/_forceSeedProj)
        if (_started && _projId !== p) { try { refresh(); } catch (_) {} }
      }
      return;
    }
    // Stage 1 (flag OFF, DEFAULT): adopt-window posture, unchanged.
    _adoptUntil = Date.now() + ADOPT_WINDOW_MS; _adoptHard = true;
    if (_started && ydoc && _projId === p) { try { pushLocal({ full: true }); } catch (_) {} _adoptProj = null; }
    else {
      _adoptProj = p;
      // H-5 — armed BEFORE refresh(), because refresh() stops the stale doc and
      // starts the new one, and start()'s reconcile reads _adoptProj to decide
      // mirror-vs-merge. Synchronous so the switch costs 0ms instead of up to
      // one 6s poll; refresh() is idempotent and no-ops when nothing changed.
      if (_started && _projId !== p) { try { refresh(); } catch (_) {} }
    }
  }

  // 13 Oct 2026 (Office-style saving) — let held work go. Called by save_state.js on Save (the
  // person's acknowledged work goes out in one transaction, then teammates' updates come in), on
  // Don't Save (opts.discard: take the doc as it is, push nothing) and when an acknowledgement
  // window closes with nothing unsaved. opts.seed: the doc was empty, so the model seeds it.
  function release(opts) {
    if (!_started || !ydoc || _holding()) return false;
    var o = opts || {};
    try {
      if (o.seed) { pushLocal({ full: true }); }
      else if (o.discard || !_baseLive) {
        if (_docHasContent()) pullToModel({ load: true }); else pushLocal({ full: true });
      }
      else if (_heldRemote) { pullToModel(_heldOld ? undefined : { live: true }); }           // pushes first (three-way), then pulls
      else { pushLocal(); }
    } catch (e) { try { console.warn('[CRDT] release failed', e); } catch (_) {} }
    _heldRemote = false; _heldPush = false; _heldOld = false;
    return true;
  }

  window.SafetyLabCRDT = {
    start: start, stop: stop, refresh: refresh, onLocalChange: onLocalChange, enabled: flagOn, adoptModel: adoptModel,
    noteSnapshotVersion: noteSnapshotVersion, authoritative: authOn,
    status: function () { return { flag: flagOn(), authoritative: authOn(), stamp: _stampGet(), ready: _ready(), started: _started, yjs: !!window.Y, idb: !!_idb, online: _online(), ws: _wsId, project: _projId, caughtUp: _caughtUp(), heldRemoval: _heldDel ? _heldDel.text : null }; },
    _doc: function () { return ydoc; },
    keys: function () { var o = {}; COLLECTIONS.forEach(function (c) { o[c.name] = c.key; }); return o; },
    undo: undo, redo: redo, canUndo: canUndo, canRedo: canRedo, liveUndo: liveUndo, _undoMgr: function () { return _undoMgr; },
    _base: function () { return _base; },
    retrySave: retrySave, saveState: function () { return { fails: _saveFails, since: _saveFailSince, error: _saveLastErr, busy: _saveBusy, waiting: !!_saveTimer, offline: _saveOffline, store: _store ? _store.state() : null }; },
    release: release, pushAccepted: pushAccepted, allowRemoval: allowRemoval, baseLive: function () { return _baseLive; }, docHasContent: function () { return !!ydoc && _docHasContent(); },
    pull: function (opts) { return pullToModel(opts); }, held: function () { return { push: _heldPush, remote: _heldRemote }; },
    controlFloor: function (c) { try { return _ctlFloor(String(c)); } catch (_) { return 0; } },   // bindings_modules stamps a deliberate change after this
    _fta: { decompose: _ftaDecompose, recompose: _ftaRecompose, rebuildTree: _ftaRebuildTree }
  };

  // Boot: if enabled, start once the app + session settle, and poll cheaply for ws/project changes.
  try {
    // Phase 2 — react to connectivity changes: merge + re-handshake on reconnect; badge on drop.
    window.addEventListener('online',  function () { try { if (_started) { _goOnline(); if (_saveFails || _saveOffline) retrySave(); } else refresh(); } catch (_) {} });
    window.addEventListener('offline', function () { try { _srvLoaded = false; _renderOfflineBadge(); } catch (_) {} });
    // 12 Nov 2026: a tab left in the background (a laptop asleep overnight) is not caught up when it comes back: it
    // merges the server's live copy again before it may write a moved cloud copy over ('merged').
    try {
      document.addEventListener('visibilitychange', function () {
        try {
          if (document.hidden) { _hiddenAt = Date.now(); return; }
          if (_hiddenAt && Date.now() - _hiddenAt > 120000 && _started) { _srvLoaded = false; _goOnline(); }
          _hiddenAt = 0;
        } catch (_) {}
      });
    } catch (_) {}
    window.addEventListener('load', function () {
      if (!flagOn()) return;
      setTimeout(refresh, 3500);
      setInterval(refresh, 6000);
    });
  } catch (_) {}
})();
