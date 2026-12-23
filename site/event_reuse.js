// ============================================================================
// event_reuse.js — Phase 66.17
// ----------------------------------------------------------------------------
// "How do I know this event is being used elsewhere, and how do I become aware
//  an event already exists in the tool?"  — Franksley Paganini (Mannarino),
//  demo 18 Aug 2026, relayed by Waqas.
//
// WHAT EXISTED BEFORE THIS FILE
//   repeatedEventGroups() walks getActiveFTARoot() ONLY. So an event repeated
//   inside ONE tree got an amber ID, a hover tooltip and "common-mode ×N" in the
//   panel — but the same physical event used in ANOTHER system's tree produced
//   no signal of any kind. And addSelectedEvent() minted a fresh logicalId with
//   no lookup at all, so nothing ever told you the event you were about to type
//   already existed two trees over.
//
// WHAT THIS ADDS — three things, all read-only until the user chooses to act:
//   1. slEventIndex()      project-wide index: logicalId → every page it appears
//                          on, plus a normalised-name index for lookalikes.
//   2. slEventUsage(node)  "used in N other trees", with the list, for the badge
//                          and the panel line.
//   3. slConsumableHere()  the SCOPED menu (Waqas's ruling, 18 Aug: "we also need
//                          to provide a menu based off interdependence and that
//                          systems trees what can possibly be consumed here").
//                          Candidates are not "every event in the project" — they
//                          are the events belonging to the systems the
//                          INTERDEPENDENCE TABLE says contribute to this tree's
//                          failure condition, plus this system's own other trees.
//                          That is the set that can legitimately be consumed
//                          here; anything else is a different physical item.
//
// REUSE SEMANTICS — the important part, and it is deliberately narrow.
//   Adopting an existing event copies its IDENTITY (logicalId) and name, and
//   NOTHING ELSE. It does not copy the probability. Two instances of one physical
//   event must not carry two different numbers, and the engine already has the
//   rule for that: _propagateStrictestAcrossSharedEvents() takes the STRICTEST
//   (smallest) probability across every instance of a logicalId and applies it to
//   all of them, so the conservative tree wins by construction. Copying a number
//   here would fight that, and would be a number born in the UI.
// ============================================================================
(function () {
    'use strict';

    function _pages() { return ((typeof ftaPages !== 'undefined' && Array.isArray(ftaPages)) ? ftaPages : []).filter(function (p) { return !(p && p.integrated && p.integrated.sourcePageId != null); }); }   // 1 Nov 2026 (item 42): an integrated tree is a view of its sources, never counted again (fta_integrated.js)
    function _lid(n) { return (n && n.logicalId != null) ? n.logicalId : (n ? n.id : null); }
    function _walk(node, fn) {
        (function rec(n, depth) {
            if (!n || depth > 400) return;
            fn(n);
            const kids = n.children || n._children;
            if (kids && kids.length) kids.forEach(function (k) { rec(k, depth + 1); });
        })(node, 0);
    }
    // Names are compared with punctuation, case and filler stripped, so
    // "EPS pump fails" and "EPS  pump  FAILS." are the same question.
    function slNormName(s) {
        return String(s == null ? '' : s).toLowerCase()
            .replace(/[^a-z0-9 ]+/g, ' ')
            .replace(/\b(the|a|an|of|to|in|on|for|is|are)\b/g, ' ')
            .replace(/\s+/g, ' ').trim();
    }

    // ---- 1 · the index ------------------------------------------------------
    function slEventIndex() {
        const byLid = new Map(), byName = new Map();
        _pages().forEach(function (page) {
            if (!page || !page.root) return;
            _walk(page.root, function (n) {
                if (!n || n.type === 'gate') return;          // events only; gates are structure
                const lid = _lid(n);
                if (lid == null) return;
                const entry = {
                    lid: lid, node: n, nodeId: n.id, name: n.name || '',
                    displayId: n.displayId || '', pageId: page.id, pageName: page.name || page.id,
                    treeLevel: page.treeLevel || '', systemId: page.systemId || '',
                    verifies: page.verifies || null
                };
                if (!byLid.has(lid)) byLid.set(lid, []);
                byLid.get(lid).push(entry);
                const nn = slNormName(n.name);
                if (nn) {
                    if (!byName.has(nn)) byName.set(nn, []);
                    byName.get(nn).push(entry);
                }
            });
        });
        return { byLid: byLid, byName: byName };
    }

    // ---- 2 · where else is THIS event used? ---------------------------------
    // Returns { count, here, elsewhere[] } where `elsewhere` lists the OTHER
    // pages carrying the same logicalId. A verification twin is reported
    // separately: it is the same event by design, not a common-mode finding.
    function slEventUsage(node, activePageId) {
        const out = { count: 0, here: 0, elsewhere: [], mirrors: [] };
        if (!node) return out;
        const lid = _lid(node);
        if (lid == null) return out;
        const idx = slEventIndex();
        const all = idx.byLid.get(lid) || [];
        out.count = all.length;
        const activeId = activePageId != null ? activePageId
            : (typeof activeFTAPageId !== 'undefined' ? activeFTAPageId : null);
        const activePage = _pages().find(function (p) { return p.id === activeId; }) || null;
        const twinOf = function (p) {
            if (!p || !activePage) return false;
            return (p.verifies && p.verifies === activePage.id) || (activePage.verifies && activePage.verifies === p.id);
        };
        all.forEach(function (e) {
            if (e.pageId === activeId) { out.here++; return; }
            const p = _pages().find(function (x) { return x.id === e.pageId; });
            if (twinOf(p)) out.mirrors.push(e); else out.elsewhere.push(e);
        });
        return out;
    }

    // ---- 3 · what can legitimately be consumed HERE? ------------------------
    // Scope, in priority order:
    //   1. this system's OTHER trees (same systemId)
    //   2. trees of the systems the interdependence table says contribute to the
    //      aircraft failure condition this tree is linked to
    //   3. the aircraft-level trees for those same failure conditions
    // Events already present in the active tree are excluded — you cannot consume
    // what you already have.
    function slConsumableHere(activePageId) {
        const pages = _pages();
        const activeId = activePageId != null ? activePageId
            : (typeof activeFTAPageId !== 'undefined' ? activeFTAPageId : null);
        const page = pages.find(function (p) { return p.id === activeId; });
        if (!page) return [];

        // systems that may contribute here
        const sysIds = new Set();
        if (page.systemId) sysIds.add(page.systemId);
        const fcIds = (page.linkedFhaIds || []).map(String);
        try {
            if (typeof idpContributors === 'function' && typeof acFhaData !== 'undefined') {
                (acFhaData || []).forEach(function (fc) {
                    const key = String(fc.internalId != null ? fc.internalId : fc.id);
                    if (!fcIds.length || fcIds.indexOf(key) >= 0) {
                        (idpContributors(fc) || []).forEach(function (sid) { sysIds.add(sid); });
                    }
                });
            }
        } catch (_) {}

        // logicalIds already in this tree
        const have = new Set();
        if (page.root) _walk(page.root, function (n) { const l = _lid(n); if (l != null) have.add(l); });

        const seen = new Set(), out = [];
        // 11 Nov 2026 (fc_auto_trees.js v2.0): the system failure conditions that may be linked into this aircraft tree come
        // first: each is ONE shared node, the same in every tree, so the strictest allocation holds for it everywhere
        try {
            const FT = (typeof window !== 'undefined') ? window.SLFcTrees : null;
            if (FT && typeof FT.candidates === 'function') FT.candidates(page).forEach(function (c) {
                const e = FT.nodeKey(c, true); if (!e || have.has(e.lid) || have.has(String(e.lid)) || seen.has(e.lid)) return;
                seen.add(e.lid);
                out.push({ lid: e.lid, name: c.name, displayId: '', pageId: '', pageName: c.matched ? 'System failure condition' : 'System function (no SFHA failure condition matched yet)', systemId: c.sysId,
                    reason: c.matched ? 'a system failure condition traced to this one' : 'feeds it per the interdependence table', sysNode: true });
            });
        } catch (_) {}
        pages.forEach(function (p) {
            if (!p || !p.root || p.id === activeId) return;
            if (p.verifies && p.verifies === activeId) return;          // the twin is not a source
            const sameSystem = !!(page.systemId && p.systemId === page.systemId);
            const contributor = !!(p.systemId && sysIds.has(p.systemId));
            const aircraft = (p.treeLevel === 'aircraft');
            if (!sameSystem && !contributor && !aircraft) return;
            _walk(p.root, function (n) {
                if (!n || n.type === 'gate') return;
                const lid = _lid(n);
                if (lid == null || have.has(lid) || seen.has(lid)) return;
                seen.add(lid);
                out.push({
                    lid: lid, name: n.name || '(unnamed)', displayId: n.displayId || '',
                    pageId: p.id, pageName: p.name || p.id, systemId: p.systemId || '',
                    reason: sameSystem ? 'same system' : (contributor ? 'contributes per the interdependence table' : 'aircraft level')
                });
            });
        });
        // same system first, then interdependence contributors, then aircraft level
        const rank = { 'same system': 0, 'contributes per the interdependence table': 1, 'aircraft level': 2 };
        out.sort(function (a, b) {
            const r = rank[a.reason] - rank[b.reason];
            return r !== 0 ? r : String(a.name).localeCompare(String(b.name));
        });
        return out;
    }

    // ---- 4 · name lookalikes across every tree ------------------------------
    // Used for the inline suggestion under the name field. Exact normalised hit
    // first, then containment either way — deliberately conservative, because a
    // false "you already have this" is worse than silence.
    function slNameMatches(text, activePageId, limit) {
        const nn = slNormName(text);
        if (nn.length < 4) return [];
        const idx = slEventIndex();
        const activeId = activePageId != null ? activePageId
            : (typeof activeFTAPageId !== 'undefined' ? activeFTAPageId : null);
        const hits = [], seen = new Set();
        idx.byName.forEach(function (entries, key) {
            let score = 0;
            if (key === nn) score = 3;
            else if (key.indexOf(nn) >= 0 || nn.indexOf(key) >= 0) score = 2;
            if (!score) return;
            entries.forEach(function (e) {
                if (e.pageId === activeId) return;
                if (seen.has(e.lid)) return;
                seen.add(e.lid);
                hits.push({ score: score, lid: e.lid, name: e.name, displayId: e.displayId, pageId: e.pageId, pageName: e.pageName });
            });
        });
        hits.sort(function (a, b) { return b.score - a.score || String(a.name).localeCompare(String(b.name)); });
        return hits.slice(0, limit || 6);
    }

    // ---- 5 · adopt an existing event ---------------------------------------
    // IDENTITY ONLY. See the header: the probability is left to
    // _propagateStrictestAcrossSharedEvents, which already makes the strictest
    // instance win across every tree the event appears in.
    function slAdoptEvent(target, lid, name) {
        if (!target || lid == null) return false;
        target.logicalId = lid;
        if (name) target.name = name;
        // 11 Nov 2026: a system failure condition's shared node carries what it stands for (fc_auto_trees.js v2.0)
        try { if (typeof window !== 'undefined' && window.SLFcTrees && window.SLFcTrees.adoptInto) window.SLFcTrees.adoptInto(target, lid); } catch (_) {}
        return true;
    }

    // ========================================================================
    // 6 · STRICTEST-ACROSS-TREES ALLOCATION  (Phase 66.19)
    // ------------------------------------------------------------------------
    // Waqas's ruling, 19 Aug 2026, agreed line by line:
    //   "if a node is carrying a 1e-09 budget in one tree, but under an equal
    //    distribution model will get a 1e-06 for a less stricter tree, [it] should
    //    maintain its 1e-09 budget and loosen it for the other nodes."
    //
    // WHY THIS IS SOUND ENGINEERING, not just convenience: a shared event is ONE
    // physical item. It will be built to the most demanding requirement placed on it
    // anywhere on the aircraft. A tree that books a looser budget for that same item
    // is booking a budget the hardware will never use — and then over-constraining
    // its siblings to pay for it. Removing that double-conservatism is safe by
    // construction: the cap can only REDUCE a child below its natural apportionment,
    // so every top target still closes exactly as before.
    //
    // THE CURRENCY IS A RATE, NOT A PROBABILITY. What is invariant about a shared
    // event is its rate; P depends on the window it is exposed over. Verification
    // already works this way — one λ, re-derived into P per context. Allocation now
    // mirrors it: compare instances on their window-normalised rate equivalent
    // (-ln(1-P)/t, the "≈1.0E-9/FH" figure the canvas already prints), take the
    // strictest, then render each destination tree's own P from it. Transporting a
    // raw P instead would apply one tree's window to another tree's budget — for a
    // takeoff-phase FC at 0.05 h against a 3 h mission tree that is a 60x error.
    //
    // MIXED EXPOSURE MODES ARE FLAGGED, NEVER RESOLVED. If one instance is
    // continuous and another is latent on a test interval, their rate equivalents are
    // not like-for-like. The pass records a conflict for the engineer instead of
    // silently picking a winner — the same rule as an unreviewed interdependence cell.
    //
    // LIVE, NOT A RATCHET. Marks are cleared and recomputed on every pass, so
    // relaxing the strict tree lifts the cap and the loose trees re-tighten.
    //
    // KNOWN LIMIT, stated rather than hidden: exposure is read via
    // _nodeExposureTime(node, ftaConfig.exposureTime), so per-NODE modes (latent
    // dormancy, manual, active-phase) are honoured exactly, but a per-PAGE mission
    // profile is not re-resolved for pages other than the active one. Every Aeolus
    // tree is 3 h today, so this is future work, not a live defect.
    // ========================================================================
    function _instExposure(node) {
        try {
            if (typeof _nodeExposureTime === 'function') {
                const t = _nodeExposureTime(node, (typeof ftaConfig !== 'undefined' && ftaConfig && ftaConfig.exposureTime) || 1);
                if (isFinite(t) && t > 0) return t;
            }
        } catch (_) {}
        return (typeof ftaConfig !== 'undefined' && ftaConfig && ftaConfig.exposureTime) || 1;
    }
    function _rateOf(p, t) {
        if (!(p > 0) || !(p < 1) || !(t > 0)) return null;
        return -Math.log1p(-p) / t;
    }
    function _probOf(rate, t) {
        if (!(rate > 0) || !(t > 0)) return null;
        return -Math.expm1(-rate * t);
    }
    function _modeKey(n) {
        return (n && n.exposureMode ? n.exposureMode : 'continuous') + '/' + (n && n.repairModel ? n.repairModel : 'unmaintained');
    }

    // Clear every mark. Called at the start of a round so the pass can never ratchet.
    function slClearSharedStrictest() {
        _pages().forEach(function (page) {
            if (!page || !page.root) return;
            _walk(page.root, function (n) {
                if (n && n._sharedStrictest) delete n._sharedStrictest;
                if (n && n._sharedStrictestConflict) delete n._sharedStrictestConflict;
            });
        });
    }

    // Read the natural (uncapped) allocations and stamp caps on the looser instances.
    // Returns { capped, conflicts, groups } — `capped` is how many nodes were marked,
    // so the caller knows whether a re-allocation is worth running.
    // 17 Dec 2026: the round now repeats (fta_quant_modules.js _slSharedStrictestRound). prevHeld is the set of nodes that an
    // earlier pass of the same round held to another tree's number: once they sit at that number they are still HELD (the
    // panel names the tree it came from), not the strictest instance themselves.
    // 19 Dec 2026: the round that calls this repeats it until the shared numbers settle (fta_quant_modules.js,
    // _slSharedStrictestRound). Holding one shared node tighter gives its siblings more, which can loosen another shared
    // node, so the strictest tree for a node can swap back and forth between passes and the numbers swing around the
    // answer instead of landing on it (the Petrel's two powerplant transfers moved by about 0.1% a pass after twelve).
    // opts.prev (the rate each group was held at in the last pass) and opts.tol turn that swing into a landing: each group
    // is held halfway (in log terms) between its last hold and the strictest its trees now give it, which settles on the same
    // answer, and once no group moves by more than opts.tol the exact strictest is held, with no averaging left in it.
    // out.used (lid to the rate held), out.maxDelta (largest change, as |ln(new/last)|) and out.settled report the pass.
    function slSharedStrictestPass(prevHeld, opts) {
        opts = opts || {};
        const prev = (opts.prev && opts.prev.get) ? opts.prev : null;
        const tol = (typeof opts.tol === 'number' && opts.tol > 0) ? opts.tol : 0;
        const out = { capped: 0, conflicts: 0, groups: [], used: new Map(), dir: new Map(), maxDelta: 0, settled: true };
        const wasHeld = function (n) { return !!(prevHeld && prevHeld.has && prevHeld.has(n)); };
        // the groups: the trees do not change shape during a round, so the round hands back the map the first pass built
        const byLid = (opts.byLid && opts.byLid.forEach) ? opts.byLid : new Map();
        out.byLid = byLid;
        if (!opts.byLid) _pages().forEach(function (page) {
            if (!page || !page.root || page.verifies) return;      // allocation pages only
            _walk(page.root, function (n) {
                if (!n || n.type === 'house' || n.type === 'conditioning') return;   // 2 Nov 2026: a house or conditioning event keeps the value set on it (slIsSetEvent)
                // 11 Nov 2026: a TRANSFER to another tree is one node too: every tree that hands its budget to the same
                // tree hands it the strictest, so that tree's top is one number whichever tree is open (before, its top
                // took the value of whichever parent was allocated last)
                // And everything that stands for the same SYSTEM FAILURE CONDITION is one node: its shared node, a transfer to
                // its own tree, an FHA link to one of its rows (SLFcTrees.keyOf)
                let lid = null;
                const FTk = (typeof window !== 'undefined' && window.SLFcTrees && window.SLFcTrees.keyOf) ? window.SLFcTrees.keyOf(n) : null;
                if (FTk) lid = FTk;
                else if (n.type === 'gate') {
                    const to = n.transferOutTo || (n.gateType === 'TRANSFER' ? n.linkedPageId : null);
                    if (!to) return;
                    lid = 'xfer:' + String(to);
                } else lid = _lid(n);
                if (lid == null) return;
                if (!byLid.has(lid)) byLid.set(lid, []);
                byLid.get(lid).push({ node: n, page: page });
            });
        });
        const valOf = function (n) { return (typeof window !== 'undefined' && typeof window.slFreeValue === 'function') ? window.slFreeValue(n) : n.probability; };
        // first: the strictest each shared group's trees give it now
        const found = [];
        byLid.forEach(function (arr, lid) {
            if (arr.length < 2) return;
            const distinctPages = new Set(arr.map(function (e) { return e.page.id; }));
            if (distinctPages.size < 2) return;                    // repeats inside ONE tree are the existing common-mode case

            // mixed exposure models are not comparable — flag, do not resolve
            const modes = new Set(arr.map(function (e) { return _modeKey(e.node); }));
            if (modes.size > 1) {
                const detail = {
                    lid: lid, modes: Array.from(modes),
                    pages: arr.map(function (e) { return e.page.name || e.page.id; })
                };
                arr.forEach(function (e) { e.node._sharedStrictestConflict = detail; });
                out.conflicts++;
                return;
            }

            let best = null;
            arr.forEach(function (e) {
                const t = _instExposure(e.node);
                const r = _rateOf(valOf(e.node), t);
                if (r == null) return;
                // ties: an instance that is there on its own merit is the source, not one held there earlier in the round
                if (!best || r < best.rate * (1 - 1e-9) || (r <= best.rate * (1 + 1e-9) && wasHeld(best.node) && !wasHeld(e.node))) best = { rate: r, from: e.page, node: e.node };
            });
            if (!best || !(best.rate > 0)) return;
            const last = prev ? prev.get(lid) : undefined;
            if (typeof last === 'number' && last > 0) { const _d = Math.abs(Math.log(best.rate / last)); if (_d > out.maxDelta) { out.maxDelta = _d; out.maxLid = lid; } }
            else if (prev) out.maxDelta = Infinity;               // a group the last pass did not hold
            found.push({ lid: lid, arr: arr, best: best, last: last });
        });
        // then: hold them. Settled (or no last pass to settle against): the exact strictest. Still moving: halfway, in log
        // terms, between the last hold and the strictest now.
        // A group still moving the same way as last pass takes the whole step (it is closing in from one side); one that
        // turned round (it overshot) takes half. That keeps a swing from lasting without slowing a group that is only catching up.
        out.settled = !prev || out.maxDelta <= tol;
        const prevDir = (opts.dir && opts.dir.get) ? opts.dir : null;
        found.forEach(function (f) {
            const arr = f.arr, best = f.best;
            let rate = best.rate;
            if (!out.settled && typeof f.last === 'number' && f.last > 0) {
                const d = best.rate > f.last ? 1 : (best.rate < f.last ? -1 : 0), pd = prevDir ? (prevDir.get(f.lid) || 0) : 0;
                out.dir.set(f.lid, d);
                if (d !== 0 && pd !== 0 && d !== pd) rate = Math.sqrt(f.last * best.rate);
            }
            out.used.set(f.lid, rate);
            out.shared = (out.shared || 0) + 1;
            const group = { lid: f.lid, rate: rate, fromPageId: best.from ? best.from.id : null, marked: 0 };
            arr.forEach(function (e) {
                const t = _instExposure(e.node);
                const own = _rateOf(valOf(e.node), t);
                // 11 Nov 2026: an instance already AT the strictest is held there too (own: true). The gates now rebalance by
                // themselves (allocateTopDown), and without this the strictest instance could be loosened in its own tree
                // by a sibling held there, leaving one node with two numbers. It is not counted as capped or shown as held.
                if (e.node === best.node || own == null || (!(own > rate * 1.0001) && !wasHeld(e.node))) {
                    const p0 = _probOf(rate, t);
                    if (p0 != null && p0 > 0) e.node._sharedStrictest = { lid: f.lid, rate: rate, prob: p0, naturalProb: valOf(e.node), fromPageId: best.from.id, fromPageName: best.from.name || best.from.id, instances: arr.length, exposure: t, own: true };
                    return;
                }
                const p = _probOf(rate, t);
                if (p == null || !(p > 0)) return;
                e.node._sharedStrictest = {
                    lid: f.lid,
                    rate: rate,
                    prob: p,
                    naturalProb: valOf(e.node),
                    fromPageId: best.from.id,
                    fromPageName: best.from.name || best.from.id,
                    instances: arr.length,
                    exposure: t
                };
                out.capped++; group.marked++;
            });
            if (group.marked) out.groups.push(group);
        });
        return out;
    }

    // What the allocator reads. Returns the capped probability for THIS instance,
    // in THIS tree's window, or null.
    function slSharedStrictestTarget(node, heldOnly) {
        const m = node && node._sharedStrictest;
        if (!m) return null;
        // 19 Dec 2026: while the round asks a tree what it would give one shared node with nothing holding it, that node's
        // group is let go (fta_quant_modules.js, _slAllocateTreesFree): none of its instances in the tree is held
        try { if (typeof window !== 'undefined' && window._slSuspendLid != null && m.lid === window._slSuspendLid) return null; } catch (_) {}
        if (heldOnly && m.own) return null;   // the strictest instance itself: nothing to show or to cap from elsewhere
        const p = (typeof m.prob === 'number' && isFinite(m.prob) && m.prob > 0) ? m.prob : null;
        return p;
    }

    // What the UI reads, for provenance.
    function slSharedStrictestInfo(node) {
        if (!node) return null;
        if (node._sharedStrictestConflict) return { conflict: node._sharedStrictestConflict };
        if (node._sharedStrictest && !node._sharedStrictest.own) return { held: node._sharedStrictest };
        return null;
    }

    try {
        window.SLEventReuse = {
            index: slEventIndex,
            usage: slEventUsage,
            consumableHere: slConsumableHere,
            nameMatches: slNameMatches,
            adopt: slAdoptEvent,
            normName: slNormName,
            strictestPass: slSharedStrictestPass,
            clearStrictest: slClearSharedStrictest,
            strictestTarget: slSharedStrictestTarget,
            strictestInfo: slSharedStrictestInfo
        };
        window.slSharedStrictestPass = slSharedStrictestPass;
        window.slClearSharedStrictest = slClearSharedStrictest;
        window.slSharedStrictestTarget = slSharedStrictestTarget;
        window.slSharedStrictestInfo = slSharedStrictestInfo;
        window.slEventUsage = slEventUsage;
        window.slConsumableHere = slConsumableHere;
        window.slNameMatches = slNameMatches;
    } catch (_) {}
})();
