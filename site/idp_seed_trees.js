// ============================================================================
// idp_seed_trees.js, v1.9 (25 Dec 2026): note() also speaks for the other trees when their exposure counts more than the linked row (SLFcTrees.exposureNote).
// idp_seed_trees.js, v1.8 (25 Dec 2026, night): THE TOOL'S OWN NUMBERS ARE NOT AN ENGINEER'S EDIT.
// Found on the live site after v1.7 shipped. "Has anyone edited this tree" compared the whole tree with its birth, its
// probabilities included, and the app works out the budgets of every tree the first time it is calculated. So every tree
// anyone had opened counted as edited: the 17 Aeolus trees were flagged "this tree was edited" and not one was rebuilt.
//   edited           (_edited) the names, links, gates and shape differ from birth, or an event carries something only an
//                    engineer enters (a rate, a prescribed value, an exposure of its own, an uneven weight, a note...). The
//                    fields the app writes itself (TOOL) never count. An unknown field counts as the engineer's.
//   rebuilt in place (_adopt) the page, the top gate and every event that stays keep their ids, so the verification tree,
//                    comments and budget decisions stay attached. Before, the page was swapped for a new one.
//   baselined        a tree in an area that is baselined, or held by a teammate, is not written at all.
//   no idle writes   a plan of the tree takes no ids. v1.7 made a whole new tree to compare with, on every sweep, for every
//                    flagged tree: 78 ids a sweep on the Aeolus, which is a change, which starts a save and the next sweep.
// idp_seed_trees.js, v1.7 (25 Dec 2026): EACH SYSTEM FAILURE CONDITION ONCE, FOR THE PHASES THE TREE IS ABOUT.
// Waqas: "why are we building two fault trees, rather than building one for the most conservative phase/s of a failure
// condition?"; "only relevant flight phase failures should be there and their exposure times accumulated". The 26 Oct ruling
// (most conservative classification only) was built for the top event; below it every SFHA row still became an event, so a
// condition written once for flight and once for taxi stood in the tree twice and each copy took a share of the budget.
//   relevant phases  every phase of the aircraft failure condition's worst rows (what SLFcTrees gives the tree as exposure)
//   events           one per system failure condition with a row in those phases, linked to its most conservative row there
//                    (ties: the longest exposure); its phases there are added together, each once (_idpPhases). The tree's own
//                    exposure is the time all those phases take, so an event never has less than its own.
//   exposure         the page is linked to every row of the aircraft condition (linkedFhaIds), so SLFcTrees adds up the phases of
//                    all its worst rows. It was linked to one row: FC-08 counted the landing and not the takeoff, half the time.
//                    A page of an older build is linked anew, edited or not (its events are not touched), and says so.
//   left out         a condition with no row in those phases: not in the tree, listed on it (_idpLeftOut, note()).
// A tree nobody has edited is rebuilt and says so once (_idpNote); an edited one is flagged with the events that go (_idpStale).
// idp_seed_trees.js, v1.6 (8 Nov 2026): a seed page whose nodes have not arrived yet is left alone (never regenerated or flagged).
// idp_seed_trees.js — v1.0 — MF&MS tree seeds from the Interdependence table
// (23 Aug 2026, Waqas's ruling: "Deterministic seed" for aircraft-level
// skeletons — new pages only, nothing existing touched).
//
// THE GAP THIS CLOSES: pass 1 of the ASA triage classifies every aircraft FC
// with ≥2 contributing systems (per the Interdependence table) as
// 'aircraft-level' — it needs an MF&MS tree. The MAC compiler builds those
// trees for FCs that have a MAC rule; an aircraft-level FC with NO rule and
// NO tree was a gap someone had to notice. Now the skeleton appears the
// moment the table says the FC is multi-system — same "computed seed"
// doctrine as the CRA's total-loss rows: it cannot be forgotten, only
// developed or superseded.
//
// WHAT A SEED IS:
//   · a top-down aircraft-level page, id 'idp-pg-<fcInternalId>' (stable),
//     top event = the FC, OR gate over the contributing systems;
//   · each contributing system with SFHA rows TRACED to this FC (acTrace)
//     contributes one basic event per system failure condition (v1.7), carrying
//     externalSource {kind:'fha', targetId:'SYS_<rowId>'} — the same link
//     ASA pass 2 substitutes with the system's verified mirror value, so a
//     seed participates in the measured re-run from birth;
//   · a contributing system with no traced row yet gets an UNDEVELOPED
//     event naming the gap — honest, counted uncovered, never guessed.
//   · numbers are the user's: every probability seeds at 0.
//
// LIFECYCLE (deterministic, regeneration-stable, never destructive of work):
//   · fingerprint of the source facts (_idpFp: contributors + traced rows)
//     — unchanged facts → untouched page, re-runs are no-ops;
//   · facts changed + seed UNDEVELOPED by the user (root still matches its
//     birth shape, _idpRootFp) → regenerated in place;
//   · facts changed + user has BUILT on the seed → the work is never
//     rewritten: the page is flagged _idpStale with the reason;
//   · FC no longer multi-system: an untouched seed removes itself; a
//     developed one is kept and flagged — deleting work is not ours to do.
//   · an FC that already has an MF&MS page (MAC-compiled or hand-built,
//     per the same match the ASA triage uses) is never seeded.
//
// Sweeps are change-driven (see tick() below), not a blind timer.
// BORN MODULAR: new file, zero monolith edits. Kill switch:
// window.SL_IDP_SEED_OFF = true disables the sweep entirely.
// ============================================================================
(function () {
    'use strict';

    function _fcs() { return (typeof acFhaData !== 'undefined' && acFhaData) || []; }
    function _sys() { return (typeof systemsData !== 'undefined' && systemsData) || []; }
    function _pages() { return (typeof ftaPages !== 'undefined' && Array.isArray(ftaPages)) ? ftaPages : null; }
    // ---- per-sweep context (23 Sep 2026, perf round 2) ------------------------
    // A sweep used to re-derive every FC's contributing systems from scratch and
    // scan the page list, the system list and each system's SFHA rows once per
    // FC. On a large project that was seconds per sweep, after EVERY edit. Now:
    //   · lookups are maps built once per sweep (_ctx);
    //   · the sweep runs inside one idpIndexBatch, where idpContributors
    //     remembers each FC's answer across sweeps (helpers_modules.js), so an
    //     edit to one FHA row re-derives that row only.
    // See tests/regression_perf_idp_sweep.test.js.
    var _ctx = null;
    // ---- one seed per FAILURE CONDITION (26 Oct 2026) ------------------------------------------------------------
    // Waqas: "fault trees should be generated for the most conservative severity classification only". An aircraft
    // failure condition written as several AFHA rows (one per phase, same FC ID) gets ONE seed, on its governing row
    // (worst severity, ties the longest exposure: SLFcTrees in fc_auto_trees.js), built from what ALL its rows say:
    // the contributors of any of its rows, the SFHA rows traced to any of them, an MF&MS page on any of them. A
    // project already holding a seed on a phase copy keeps it: that page IS the condition's seed (no second one is
    // made beside it), and seeds an older build made on the other copies are left exactly as they are (never deleted,
    // never regenerated). Without SLFcTrees (it loads late): one seed per row, as before.
    function _fcT() {
        var T = (typeof SLFcTrees !== 'undefined' && SLFcTrees) ? SLFcTrees : ((typeof window !== 'undefined' && window.SLFcTrees) || null);
        return (T && typeof T.groupOf === 'function') ? T : null;
    }
    // the rows of fc's failure condition (fc first); [fc] when nothing groups them
    function _rowsOf(fc) {
        if (_ctx && _ctx.rows && _ctx.rows.has(fc)) return _ctx.rows.get(fc);
        var T = _fcT(), out = [fc];
        if (T) { try { var g = T.groupOf(fc); if (g && Array.isArray(g.rows)) g.rows.forEach(function (r) { if (r && out.indexOf(r) < 0) out.push(r); }); } catch (_) {} }
        return out;
    }
    // the failure conditions of the AFHA, each { gov, rows } in the order they first appear
    function _units() {
        var T = _fcT(), out = [], byGov = new Map();
        _fcs().forEach(function (r) {
            if (!r || r.internalId == null) return;
            var gov = r, rows = [r];
            if (T) { try { var g = T.groupOf(r); if (g && g.gov && Array.isArray(g.rows)) { gov = g.gov; rows = g.rows.filter(function (x) { return x && x.internalId != null; }); } } catch (_) {} }
            if (byGov.has(gov)) return;
            var u = { gov: gov, rows: [gov].concat(rows.filter(function (x) { return x !== gov; })) };
            byGov.set(gov, u); out.push(u);
        });
        return out;
    }
    function _contribs1(fc) {
        try { return (typeof idpContributors === 'function') ? (idpContributors(fc) || []) : []; } catch (_) { return []; }
    }
    function _contribs(fc) {
        var rows = _rowsOf(fc);
        if (rows.length === 1) return _contribs1(fc);
        var out = [];
        rows.forEach(function (r) { _contribs1(r).forEach(function (s) { if (out.indexOf(s) < 0) out.push(s); }); });
        return out;
    }
    // 27 Oct 2026: a verification tree (verify_sync.js: verifies = the tree it checks, id "ver-...") is never an
    // MF&MS page of its own. Its name carries "MF&MS" and it links the same condition, so it was taken for a real
    // MF&MS page covering the condition, and every untouched seed was removed once its own verification copy existed.
    function _isVerification(p) { return !!p && (p.verifies != null || String(p.id).indexOf('ver-') === 0); }
    function _beginSweep() {
        var sys = _sys();
        var sysById = new Map();
        sys.forEach(function (x) { if (x && !sysById.has(x.id)) sysById.set(x.id, x); });
        var foreign = new Set();
        (_pages() || []).forEach(function (p) {
            if (!p || !p.root || String(p.id).indexOf('idp-pg-') === 0 || _isVerification(p)) return;
            if (!(String(p.id).indexOf('mac-pg-') === 0 || /MF&MS/.test(p.name || ''))) return;
            var lids = Array.isArray(p.linkedFhaIds) ? p.linkedFhaIds : (p.linkedFhaId != null ? [p.linkedFhaId] : []);
            lids.forEach(function (l) { foreign.add(String(l)); });
        });
        _ctx = { sysById: sysById, traced: new Map(), foreign: foreign, pageIdx: null, rows: new Map() };
    }
    function _endSweep() { _ctx = null; }
    function _sysGet(id) {
        if (_ctx) return _ctx.sysById.get(id);
        return _sys().find(function (x) { return x && x.id === id; });
    }
    function _sysName(id) {
        var s = _sysGet(id);
        return s ? (s.name || String(id)) : String(id);
    }
    // the SFHA rows of a system traced to ANY row of fc's failure condition (each once)
    function _tracedRows(sysId, fc) {
        var rows = _rowsOf(fc);
        if (rows.length === 1) return _tracedRows1(sysId, fc);
        var out = [];
        rows.forEach(function (r) { _tracedRows1(sysId, r).forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); }); });
        return out;
    }
    function _tracedRows1(sysId, fc) {
        if (_ctx) {
            var byTrace = _ctx.traced.get(sysId);
            if (!byTrace) {
                byTrace = new Map();
                var s0 = _sysGet(sysId);
                ((s0 && s0.fha) || []).forEach(function (r) {
                    if (!(r && r.acTrace != null)) return;
                    var t = String(r.acTrace); var a = byTrace.get(t); if (!a) { a = []; byTrace.set(t, a); } a.push(r);
                });
                _ctx.traced.set(sysId, byTrace);
            }
            return (byTrace.get(String(fc.internalId)) || []).slice();
        }
        var s = _sysGet(sysId);
        return ((s && s.fha) || []).filter(function (r) {
            return r && r.acTrace != null && String(r.acTrace) === String(fc.internalId);
        });
    }
    function _pageIndex(pages, pid) {
        if (!_ctx) return pages.findIndex(function (p) { return p && p.id === pid; });
        if (!_ctx.pageIdx) {
            var m = new Map();
            pages.forEach(function (p, i) { if (p && !m.has(p.id)) m.set(p.id, i); });
            _ctx.pageIdx = m;
        }
        var i = _ctx.pageIdx.get(pid);
        return i == null ? -1 : i;
    }

    // ---- the phases the tree is about, and what belongs in it (v1.7) ----------------------------------------------
    // the app's own ranking (fc_auto_trees.js reads the same table)
    function _rank(s) { var R = (typeof SEVERITY_RANK !== 'undefined' && SEVERITY_RANK) || { Catastrophic: 5, Hazardous: 4, Major: 3, Minor: 2, Negligible: 1 }; return R[s] || 0; }
    function _phases(x) { var o = {}, out = []; String(x || '').split(/[,;\/|\n]+/).forEach(function (p) { p = p.trim(); if (p && !o[p.toLowerCase()]) { o[p.toLowerCase()] = 1; out.push(p); } }); return out; }
    function _hours(list) { try { var e = (typeof getPhaseExposureRatio === 'function') ? getPhaseExposureRatio(list.join(', ')) : null; return (e && e.exposedHours) || 0; } catch (_) { return 0; } }
    // every phase of the worst rows; [] when one of them names no phase (it then holds in every phase)
    function _treePhases(fc) {
        var rows = _rowsOf(fc), w = -2, out = [], all = false;
        rows.forEach(function (r) { w = Math.max(w, _rank(r.severity)); });
        rows.forEach(function (r) { if (_rank(r.severity) !== w) return; var p = _phases(r.phases); if (!p.length) all = true; out = out.concat(p); });
        return all ? [] : _phases(out.join(','));
    }
    // one entry per system failure condition: { row (the link), ids (its rows in these phases), phases, all: every row }
    function _events(sid, fc) {
        var P = _treePhases(fc), L = {}, order = []; P.forEach(function (p) { L[p.toLowerCase()] = 1; });
        _tracedRows(sid, fc).forEach(function (r) { var k = r.fcId ? 'fc:' + String(r.fcId).trim() : 'row:' + r.internalId; if (!order.some(function (g) { return g.k === k; })) order.push({ k: k, all: [] }); order.filter(function (g) { return g.k === k; })[0].all.push(r); });
        var out = { events: [], left: [] };
        order.forEach(function (g) {
            var here = g.all.map(function (r) { var p = _phases(r.phases); return { r: r, p: !P.length ? p : !p.length ? P : p.filter(function (x) { return L[x.toLowerCase()]; }), any: !P.length || !p.length }; }).filter(function (x) { return x.any || x.p.length; });
            if (!here.length) { out.left.push({ sys: sid, fcId: g.all[0].fcId || '', desc: g.all[0].fcDesc || '', phases: _phases(g.all.map(function (r) { return r.phases; }).join(',')).join(', ') }); return; }
            var top = here[0]; here.forEach(function (x) { var a = _rank(x.r.severity), b = _rank(top.r.severity); if (a > b || (a === b && _hours(x.p) > _hours(top.p))) top = x; });
            out.events.push({ row: top.r, ids: here.map(function (x) { return x.r.internalId; }), phases: _phases([].concat.apply([], here.map(function (x) { return x.p; })).join(',')).join(', '), all: g.all });
        });
        return out;
    }

    // Fingerprint of the SOURCE FACTS a seed is built from.
    function _idpFp(fc, contribs) {
        return 'v2|' + _treePhases(fc).join(',').toLowerCase() + '|' + contribs.slice().sort().map(function (sid) {
            var E = _events(sid, fc); return sid + ':' + E.events.map(function (e) { return e.row.internalId + '(' + e.phases.toLowerCase() + ')'; }).sort().join('.') + (E.left.length ? '-' + E.left.map(function (x) { return x.fcId || x.desc; }).sort().join('.') : '');
        }).join('|');
    }
    // the fingerprint of builds before v1.7: one event per traced row
    function _idpFp1(fc, contribs) {
        return contribs.slice().sort().map(function (sid) {
            return sid + ':' + _tracedRows(sid, fc).map(function (r) { return r.internalId; }).sort().join('.');
        }).join('|');
    }
    // Fingerprint of the STRUCTURE (ids excluded — they differ per generation;
    // names/links/λ included — touching any of them is development).
    var _SHAPE_KEYS = ['type', 'gateType', 'name', 'children', 'externalSource', 'kind', 'targetId', 'probability', 'lambda'];
    function _rootFp(root) {
        try { return JSON.stringify(root, _SHAPE_KEYS); } catch (_) { return ''; }
    }
    // ---- has an engineer worked on this tree? (v1.8) -----------------------------------------------------------------
    function _kidsOf(n) { return n.children || n._children || []; }
    function _shape(n) { var x = n.externalSource; return [n.type || '', n.gateType || '', n.name || '', x ? (x.kind || '') + ':' + (x.targetId || '') : '', _kidsOf(n).map(_shape)]; }
    // what the app writes on a node by itself; in a top-down tree the probability is the budget it works out
    var TOOL = {}; ['id', 'logicalId', 'displayId', 'name', 'type', 'gateType', 'children', 'externalSource', 'probability', 'weight', 'allocatedDAL', 'isDALCarrier', 'descBoxHeight', 'x', 'y', 'depth'].forEach(function (k) { TOOL[k] = 1; });
    var BLANK = { inputMode: 'lambda', exposureMode: 'continuous', repairModel: 'unmaintained' };   // the defaults some builds write out
    function _entered(n, k) {
        var v = n[k];
        if (k === '_pasteOrigin') return !!v;
        if (TOOL[k] || k.charAt(0) === '_') return false;
        if (v == null || v === '' || v === false || v === 0 || v === BLANK[k]) return false;
        return !(typeof v === 'object' && !Object.keys(v).length);
    }
    function _edited(pg) {
        var born = null; try { born = JSON.parse(pg._idpRootFp); } catch (_) {}
        if (!born || JSON.stringify(_shape(born)) !== JSON.stringify(_shape(pg.root))) return true;
        if ((pg.mode || 'top-down') !== 'top-down') return true;   // worked bottom-up: its numbers are entered
        var hit = false;
        (function w(n) {
            if (hit || !n) return;
            if (Object.keys(n).some(function (k) { return _entered(n, k); })) { hit = true; return; }
            var ws = _kidsOf(n).map(function (c) { return c.weight; }).filter(function (v) { return v != null; });
            if (ws.some(function (v) { return Math.abs(v - ws[0]) > 1e-6 * Math.abs(ws[0]); })) { hit = true; return; }
            _kidsOf(n).forEach(w);
        })(pg.root);
        return hit;
    }
    // an aircraft tree is part of the aircraft area: baselined, or held by a teammate, it is not written
    function _locked() { try { var s = (typeof window !== 'undefined' && typeof window.slLockState === 'function') ? window.slLockState('ac', '') : null; return !!(s && s.editable === false); } catch (_) { return false; } }
    // the page takes the planned tree in place: whatever stands for the same thing keeps its node and its ids
    function _adopt(pg, plan, fc, contribs) {
        var old = _kidsOf(pg.root).slice(), used = [], same = {};
        // the rows of one system failure condition are one event, whichever of them the old event was linked to
        contribs.forEach(function (sid) { _tracedRows(sid, fc).forEach(function (r) { same['SYS_' + r.internalId] = r.fcId ? sid + '|' + String(r.fcId).trim() : 'row:' + r.internalId; }); });
        function key(n) { var t = n.externalSource && n.externalSource.targetId; return t ? (same[t] || t) : 'name:' + String(n.name || '').split(' (')[0]; }
        function take(k) {
            var l = old.filter(function (o) { return used.indexOf(o) < 0 && key(o) === key(k); }), t = k.externalSource && k.externalSource.targetId;
            return l.filter(function (o) { return t && o.externalSource && o.externalSource.targetId === t; })[0] || l[0] || null;
        }
        var kids = plan.root.children.map(function (k) {
            var o = take(k); if (!o) return _mint(k);
            used.push(o); ['name', 'type', 'externalSource', '_idpPhases', '_idpRows'].forEach(function (f) { if (k[f] === undefined) delete o[f]; else o[f] = k[f]; });
            delete o.weight; return o;
        });
        pg.root.name = plan.root.name; pg.root.children = kids; delete pg.root._children;
        if (/^MF&MS · .* — seeded$/.test(pg.name || '')) pg.name = plan.name;   // a name the engineer gave the page stays
        ['linkedFhaIds', '_idpFp', '_idpRootFp', '_idpLeftOut'].forEach(function (f) { pg[f] = plan[f]; });
        delete pg._idpStale; delete pg._idpNote;
    }

    // The same MF&MS-page match the ASA triage uses — plus our own seeds.
    // any row of fc's failure condition covered by a real MF&MS page
    function _hasForeignMfms(fc) {
        return _rowsOf(fc).some(_hasForeignMfms1);
    }
    function _hasForeignMfms1(fc) {
        if (_ctx) return _ctx.foreign.has(String(fc.internalId));
        return (_pages() || []).some(function (p) {
            if (!p || !p.root) return false;
            if (String(p.id).indexOf('idp-pg-') === 0 || _isVerification(p)) return false;
            var lids = Array.isArray(p.linkedFhaIds) ? p.linkedFhaIds : (p.linkedFhaId != null ? [p.linkedFhaId] : []);
            if (lids.map(String).indexOf(String(fc.internalId)) === -1) return false;
            return String(p.id).indexOf('mac-pg-') === 0 || /MF&MS/.test(p.name || '');
        });
    }

    // a plan has no ids (nothing is used up by looking); _mint gives them out when the tree is really made
    function _mint(n) { n.id = internalIdCounter++; n.logicalId = internalIdCounter; (n.children || []).forEach(_mint); return n; }
    function _buildRoot(fc, contribs) {
        var kids = [];
        contribs.slice().sort().forEach(function (sid) {
            var E = _events(sid, fc);
            if (E.events.length) {
                E.events.forEach(function (e) {
                    var r = e.row;
                    kids.push({
                        id: null, logicalId: null,
                        displayId: '', name: _sysName(sid) + ' — ' + (r.fcDesc || r.fcId || ('SFHA #' + r.internalId)),
                        type: 'basic', probability: 0, lambda: 0, children: [],
                        externalSource: { kind: 'fha', targetId: 'SYS_' + r.internalId },
                        _idpPhases: e.phases, _idpRows: e.ids,
                        _idpProvenance: 'seeded'
                    });
                });
            } else {
                kids.push({
                    id: null, logicalId: null,
                    displayId: '', name: 'Contribution — ' + _sysName(sid) + ' ' + (E.left.length ? '(its failure conditions traced here are all in other flight phases)' : '(no system FC traced to this condition yet)'),
                    type: 'undeveloped', probability: 0, children: [],
                    _idpProvenance: 'seeded'
                });
            }
        });
        return {
            id: null, logicalId: null,
            displayId: 'IDP-TOP',
            name: (fc.fcId ? fc.fcId + ' — ' : '') + (fc.fcDesc || fc.condition || fc.failureCondition || 'aircraft-level condition'),
            type: 'gate', gateType: 'OR', probability: 0, children: kids,
            _idpProvenance: 'seeded'
        };
    }

    // every row of the aircraft condition, the page's own first
    function _links(fc) { return [fc].concat(_rowsOf(fc).filter(function (r) { return r !== fc; })).map(function (r) { return r.internalId; }); }
    function _seedPage(fc, contribs) {
        var root = _buildRoot(fc, contribs);
        return {
            id: 'idp-pg-' + fc.internalId,
            name: 'MF&MS · ' + (fc.fcId || ('#' + fc.internalId)) + ' — seeded',
            root: root, treeLevel: 'aircraft', mode: 'top-down',
            linkedFhaId: fc.internalId, linkedFhaIds: _links(fc),
            generatedFrom: 'interdep',
            _idpFp: _idpFp(fc, contribs),
            _idpRootFp: _rootFp(root),
            _idpLeftOut: [].concat.apply([], contribs.slice().sort().map(function (sid) { return _events(sid, fc).left; })),
            missionProfileId: (typeof ftaConfig === 'object' && ftaConfig && ftaConfig.missionProfileId) || ''
        };
    }

    // One deterministic sweep. Returns a summary (also what the suite drives).
    function run() {
        if (typeof window !== 'undefined' && window.SL_IDP_SEED_OFF) return { off: true };
        var pages = _pages();
        if (!pages) return { noStore: true };
        var seeded = 0, regenerated = 0, removed = 0, stale = 0, kept = 0, rebuilt = [], relinked = [];
        var live = {};
        _beginSweep();
        try {
        // one pass per failure condition (26 Oct 2026). Its seed sits on the governing row, unless one of its rows
        // already carries a seed from an older build: then that page is the condition's seed and stays where it is.
        _units().forEach(function (u) {
            var fc = u.gov;
            for (var i = 0; i < u.rows.length; i++) { if (_pageIndex(pages, 'idp-pg-' + u.rows[i].internalId) !== -1) { fc = u.rows[i]; break; } }
            if (_ctx) _ctx.rows.set(fc, [fc].concat(u.rows.filter(function (x) { return x !== fc; })));
            var contribs = _contribs(fc);
            var pid = 'idp-pg-' + fc.internalId;
            var idx = _pageIndex(pages, pid);
            var multi = contribs.length >= 2;
            if (multi) live[pid] = 1;
            if (multi && !_hasForeignMfms(fc)) {
                if (idx === -1) { var made = _seedPage(fc, contribs); _mint(made.root); pages.push(made); if (_ctx && _ctx.pageIdx) _ctx.pageIdx.set(pid, pages.length - 1); seeded++; return; }
                var pg = pages[idx];
                if (_locked()) { kept++; return; }
                if (!pg.root) { kept++; return; }   // 8 Nov 2026: its nodes have not arrived yet (shared session): wait, judge nothing
                var links = _links(fc), had = Array.isArray(pg.linkedFhaIds) ? pg.linkedFhaIds : [pg.linkedFhaId];
                if (links.map(String).sort().join() !== had.map(String).sort().join()) {
                    var before = _timeOf(pg), one = links.length < 2; pg.linkedFhaIds = links; var after = _timeOf(pg);
                    if (!one && after.hours > before.hours + 1e-9) { relinked.push(pg.name + ' (' + before.phases + ' to ' + after.phases + ')'); pg._idpTime = { at: new Date().toISOString(), was: before.phases, now: after.phases }; }
                }
                var fpNow = _idpFp(fc, contribs), byRule = pg._idpFp === _idpFp1(fc, contribs);   // byRule: the facts are the same, only the v1.7 rule is new
                if (pg._idpFp === fpNow) { delete pg._idpStale; kept++; return; }
                var fresh = _seedPage(fc, contribs), was = _leaves(pg.root), now = _leaves(fresh.root);
                if (!_edited(pg)) {
                    _adopt(pg, fresh, fc, contribs);
                    if (byRule && was !== now) { pg._idpNote = { at: new Date().toISOString(), was: was, now: now }; rebuilt.push(pg.name + ' (' + was + ' events to ' + now + ')'); }
                    regenerated++; return;
                }
                if (byRule) {
                    // an edited tree: say which of its events the rule takes out, and change nothing
                    var keep = {}, extra = []; contribs.forEach(function (sid) { _events(sid, fc).events.forEach(function (e) { keep['SYS_' + e.row.internalId] = 1; }); });
                    var known = {}; contribs.forEach(function (sid) { _tracedRows(sid, fc).forEach(function (r) { known['SYS_' + r.internalId] = r; }); });
                    (function walk(n) { if (!n) return; var t = n.externalSource && n.externalSource.targetId; if (t && known[t] && !keep[t]) extra.push((n.name || t) + ' (' + (known[t].phases || 'no phase') + ')'); (n.children || n._children || []).forEach(walk); })(pg.root);
                    if (!extra.length) { pg._idpFp = fpNow; pg._idpLeftOut = fresh._idpLeftOut; delete pg._idpStale; kept++; return; }
                    pg._idpStale = 'each system failure condition belongs in this tree once, for ' + (_treePhases(fc).join(', ') || 'every phase') + '. These events repeat one or are about other phases, and each takes a share of the budget: ' + extra.join('; '); stale++; return;
                }
                pg._idpStale = 'interdependence facts changed after this seed was developed — reconcile by hand';
                stale++;
                return;
            }
            // Not multi-system any more (or covered by a real MF&MS page).
            if (idx !== -1) {
                var p2 = pages[idx];
                if (!p2.root || _locked()) return;   // 8 Nov 2026: nodes pending: wait
                if (!_edited(p2)) { pages.splice(idx, 1); if (_ctx) _ctx.pageIdx = null; removed++; }
                else if (!multi) { p2._idpStale = 'condition is no longer multi-system per the interdependence table'; stale++; }
                else { p2._idpStale = 'a real MF&MS page now covers this condition'; stale++; }
            }
        });
        } finally { _endSweep(); }
        if (relinked.length) { try { if (typeof jrnl === 'function') jrnl('tree-exposure', 'Fault trees built from the Interdependence table count every flight phase in which their aircraft failure condition is at its worst now; one row of the condition was counted before, so their probabilities came out too low. Corrected: ' + relinked.join('; ') + '.'); } catch (_) {} }
        if (rebuilt.length) { try { if (typeof jrnl === 'function') jrnl('tree-rebuilt', 'Fault trees built from the Interdependence table list each system failure condition once now, for the flight phases the tree is about. Rebuilt, with a larger share of the budget for each event: ' + rebuilt.join('; ') + '.'); } catch (_) {} }
        if (seeded || regenerated || removed || relinked.length) {
            // 18 Oct 2026: the sweep's save is the app's own work, never a change the person made
            // (change_ack.js names "the seed sweep" as a system change). It runs on a timer, so
            // unmarked it was taken for the person's edit whenever it landed just after a click,
            // and closing the window in that moment asked again about nothing. (change_ack.js wraps the public
            // SL_IDP.tick as system, but this file's own timer calls its internal tick, so that never covered it.)
            var sa = function () { try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (_) {} };
            var A = (typeof window !== 'undefined') ? window.SLChangeAck : null;
            if (A && typeof A.system === 'function') A.system(sa); else sa();
            try { if (typeof renderFTASidebar === 'function') renderFTASidebar(); } catch (_) {}
        }
        return { seeded: seeded, regenerated: regenerated, removed: removed, stale: stale, kept: kept };
    }

    function _leaves(n) { if (!n) return 0; var k = n.children || n._children || []; return k.length ? k.reduce(function (a, c) { return a + _leaves(c); }, 0) : (n.type === 'gate' ? 0 : 1); }

    // the phases and hours this page's exposure is worked out from
    function _timeOf(p) { var T = _fcT(), s = ''; try { s = T && typeof T.governingPhases === 'function' ? T.governingPhases(p) : ''; } catch (_) {} return { phases: s, hours: _hours(_phases(s)) }; }

    // ---- what the tree on screen has to say about itself: one line above the canvas --------------------------------
    function note(p) {
        if (p && String(p.id).indexOf('idp-pg-') !== 0) { var T0 = _fcT(); try { if (typeof ftaConfig !== 'undefined' && ftaConfig && ftaConfig.exposureSource === 'manual') return null; return T0 && T0.exposureNote ? T0.exposureNote(p) : null; } catch (_) { return null; } }   // any other tree: only what its exposure counts (typed in by hand: that is the engineer's)
        if (!p) return null;
        var tm = p._idpTime ? 'Its exposure now counts ' + p._idpTime.now + '; before 25 Dec 2026 it counted ' + (p._idpTime.was || 'less') + ' only, so the probability came out too low. ' : '';
        if (p._idpStale) return { kind: 'stale', text: tm + 'This tree was edited, so its events were not changed: ' + p._idpStale + '.' };
        var L = Array.isArray(p._idpLeftOut) ? p._idpLeftOut : [], out = [];
        if (tm) out.push(tm.trim());
        if (p._idpNote) out.push('Rebuilt on ' + String(p._idpNote.at || '').slice(0, 10) + ': each system failure condition is in this tree once now, for the flight phases the tree is about. ' + p._idpNote.was + ' events became ' + p._idpNote.now + ', so each has a larger share of the budget than before.');
        if (L.length) out.push('Left out, because this tree is about other flight phases: ' + L.map(function (x) { return (x.fcId ? x.fcId + ' ' : '') + x.desc + ' (' + _sysName(x.sys) + ', ' + x.phases + ')'; }).join('; ') + '.');
        return out.length ? { kind: p._idpNote ? 'rebuilt' : tm ? 'time' : 'left', text: out.join(' ') } : null;
    }
    function afterRender() {
        if (typeof document === 'undefined') return;
        var id = (typeof activeFTAPageId !== 'undefined') ? activeFTAPageId : null, p = (_pages() || []).filter(function (x) { return x && x.id === id; })[0], N = note(p), bar = document.getElementById('sl-idp-note'), tb = document.querySelector('.fta-toolbar');
        if (!N || !tb || !tb.parentNode) { if (bar) bar.remove(); return; }
        if (!bar) { bar = document.createElement('div'); bar.id = 'sl-idp-note'; bar.className = 'sl-int-banner'; tb.parentNode.insertBefore(bar, tb); }
        bar.textContent = ''; var pill = document.createElement('span'); pill.className = 'sl-int-pill'; pill.textContent = N.kind === 'stale' ? 'Needs your decision' : N.kind === 'rebuilt' ? 'Rebuilt' : N.kind === 'time' ? 'Exposure corrected' : 'Phases'; var tx = document.createElement('span'); tx.textContent = N.text; bar.appendChild(pill); bar.appendChild(tx);
        if (N.kind === 'rebuilt' || N.kind === 'time') { var b = document.createElement('button'); b.type = 'button'; b.className = 'action-btn'; b.textContent = 'OK, hide this'; b.onclick = function () { delete p._idpNote; delete p._idpTime; if (N.phases) p._fcTimeSeen = N.phases; try { if (typeof scheduleAutosave === 'function') scheduleAutosave(); } catch (_) {} afterRender(); }; bar.appendChild(b); }
    }
    function status() {
        var pages = _pages() || [];
        var seeds = pages.filter(function (p) { return p && String(p.id).indexOf('idp-pg-') === 0; });
        return {
            seeds: seeds.length,
            stale: seeds.filter(function (p) { return p._idpStale; }).map(function (p) { return { id: p.id, reason: p._idpStale }; })
        };
    }

    // 23 Sep 2026 (perf) — CHANGE-DRIVEN SWEEP. The sweep used to run every 8 s
    // whether or not anything moved, re-deriving every FC x system cell; on a
    // large project that was a multi-second stall every 8 s. It now runs only
    // when the project data changed, per the shared detector in data_change.js
    // (an edit via scheduleAutosave, or a replaced store: load, sync, undo).
    // The generation is read AFTER the sweep, so the sweep's own save does not
    // trigger a re-run. Boot always sweeps. Without data_change.js (a test
    // sandbox) every tick sweeps, as before.
    // See tests/regression_perf_idp_sweep.test.js, tests/regression_data_change.test.js.
    var _seenGen = 0, _forced = true;
    function _dc() { return (typeof window !== 'undefined' && window.SLDataChange) || null; }
    function markDirty() { _forced = true; }
    function tick() {
        var dc = _dc();
        if (dc && !_forced && dc.gen() === _seenGen) return { skipped: true };
        _forced = false;
        try { return (typeof idpIndexBatch === 'function') ? idpIndexBatch(run) : run(); }
        finally { if (dc) _seenGen = dc.gen(); }
    }

    if (typeof window !== 'undefined') {
        window.SL_IDP = { run: run, status: status, tick: tick, markDirty: markDirty, note: note, afterRender: afterRender };
        var _tick = function () { try { tick(); } catch (_) {} };
        if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(_tick, 2500);
        else document.addEventListener('DOMContentLoaded', function () { setTimeout(_tick, 2500); });
        setInterval(_tick, 8000);
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { run: run, status: status, tick: tick, markDirty: markDirty, note: note, afterRender: afterRender };
})();
