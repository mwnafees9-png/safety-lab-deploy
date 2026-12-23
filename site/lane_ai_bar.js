// 13 Sep 2026 (R19 step 3): native alert/confirm/prompt replaced by the app's own dialogs (slAlert/slConfirm/slPrompt) and typed toasts; see tests/regression_native_dialogs.test.js
// ============================================================================
// lane_ai_bar.js — v1.6 — THE AI ACTION BAR, IN THE LANE ITSELF.
//
// v1.6, 16 Dec 2026 (Waqas: "we want an create with AI button on every analysis"; "Radia had it for some
// assessments not for the AFHA"): the bar is drawn with the page for every account that has AI, before the AI
// module is loaded (stand-in buttons that load it and then run), and the action that creates a page's analysis
// reads "Create with AI" on every page. See the block above _actionsFor.
//
// v1.5, 30 Oct 2026: a page SECTION can carry the bar too (SECTION_ACTION_WRITES, mountSection): the combined
// failure conditions panel under the aircraft and each system's FHA, whose one action proposes combinations.
//
// v1.4, 30 Oct 2026 (Waqas: "SFHAs, their respective FCIMs, and Functions do not have a human interface
// to run it on their respective pages or through the AI assistant page"): each system's Functions, FCIM
// and FHA pages get the bar too (SYS_ACTION_WRITES, mountSys), drafting that system and no other. The
// same three launcher actions serve both levels: a button passes its own scope ({ lane: 'aircraft' } on
// an aircraft page, { systemId, systemName } on a system's page); the AI Assistant page passes nothing,
// and the action asks for the scope (SafetyLabAI.laneScope).
//
// Waqas, 2 Sep 2026: "actually I prefer having a per lane button in the actual
// lane rather than just the AI assistant lets wire it up for all the analyses in
// the app."
//
// Before this, exactly one family had in-lane AI buttons — the nine HF lanes,
// hand-placed in index.html and in the HF register panel. Every other analysis
// (FHA, FCIM, functions, fault trees, FMEA, PRA, ZSA, CMA, requirements, STPA,
// resources) had its AI action reachable ONLY from the assistant launcher. You had
// to leave the lane you were working in to run the thing that works on it.
//
// SCOPE RULE: a lane's bar offers ONLY the actions that act on that lane. That is
// enforced by the shape of the registry (ACTION -> lane, inverted at read time), not
// by a comment asking the next person to be careful.
//
// ONE SOURCE OF TRUTH, TWO SURFACES. The bar does not define its own actions. It
// maps a tab id to LAUNCHER ACTION LABELS and resolves them against
// SafetyLabAI.launcherActions() at mount time, running the launcher's own `run`
// function. So an action added to the launcher lights up in its lane too, an
// action's behaviour is defined once, and the two surfaces cannot drift into
// disagreeing about what a lane can do. A label that stops resolving is a wiring
// break, and regression_lane_ai_bar catches it by resolving every label in the
// registry against the live launcher.
//
// WHY A REGISTRY AND NOT 20 HAND-PLACED DIVS. The hand-placed HF bars were the
// proof: seven in index.html, two more in a JS panel, each carrying its own copy
// of the same onclick, the same try/catch and the same title text. Nine copies of
// one idea is nine places to forget. Those are removed; this module serves them.
//
// MOUNT POINT. All 86 lane views open with a <div class="header-with-export">
// carrying the lane's <h3> and its Data Actions dropdown. The bar is inserted
// directly after it — above the lane's explanatory text, below its title — which
// is where the HF bars already sat, so the placement is not a new convention.
//
// GATED: a lane's button is disabled, and says what is missing, when the analysis does
// not yet have its inputs. The authority for that is SafetyLabAI.inputReady — the bar
// asks, it does not decide, so the launcher and the bar can never disagree about
// whether an analysis can run.
//
// BORN MODULAR: renders nothing until a tab is shown. Idempotent — mounting an
// already-mounted lane refreshes it rather than stacking a second bar.
// ============================================================================
(function () {
    'use strict';

    function _esc(s) {
        if (typeof esc === 'function') return esc(s);
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // ---------------------------------------------------------------- registry
    // THE RULE (Waqas, 2 Sep 2026): "it should only draft the lane it is mounted on."
    //
    // So this is deliberately NOT a lane -> actions map. It is ACTION -> the single lane
    // that action writes, and each lane's bar is DERIVED by inverting it. A button
    // therefore cannot appear on a lane it does not act on, because that arrangement is
    // not expressible in the data — the guarantee is structural, not a convention someone
    // has to remember while adding the next entry.
    //
    // Two placements this rule decided, against the obvious guess:
    //   · "Propose CCF groups" sits on FAULT TREES, not CMA. It reads the CMA's
    //     independence claims, but what it WRITES is β-couplings tagged onto fault-tree
    //     basic events. The lane it acts on is the tree.
    //   · "Recommend requirements" sits on REQUIREMENTS, not the FHA. It reads failure
    //     conditions and files its proposals as comments against them, but the artifact it
    //     is proposing is a requirement, and the requirements lane is where the engineer
    //     dispositions it.
    var ACTION_WRITES = {
        'Decompose architecture → functions': 'ac-func',
        'Generate FCIM':                      'ac-fcim',
        'Draft FHA':                          'ac-fha',
        'Synthesize fault trees':             'fta',
        'Review fault trees':                 'fta',
        'Propose CCF groups':                 'fta',
        'Draft a Markov model':               'markov',
        'FMEA — by system':                   'fmea',
        'Particular Risk Analysis (PRA)':     'pra',
        'Zonal Safety Analysis (ZSA)':        'zsa',
        'Common Mode Analysis (CMA)':         'cma',
        'Recommend requirements':             'ac-req',
        'Draft STPA':                         'stpa',
        'Draft Resources':                    'resources',
        'Human Factors — register crew credit': 'hfa'
    };

    // 30 Oct 2026 — a system's pages. Same rule: an action sits on the page it writes. The key is the
    // system page (switchWorkspaceTab's sub-tab), the value the button's words on that page.
    var SYS_ACTION_WRITES = {
        'Decompose architecture → functions': { page: 'func', text: 'Decompose → system functions' },
        'Generate FCIM':                      { page: 'fcim', text: 'Generate system FCIM' },
        'Draft FHA':                          { page: 'fha',  text: 'Draft SFHA' }
    };
    // 30 Oct 2026 (v1.5) — a SECTION of a page: an action that writes one panel inside a page sits in that panel's
    // heading, not at the top of the page. Waqas: "do it the same way we have for all other analyses". Same rule (an
    // action sits where it writes), same button, same gate, same review panel; the panel's owner calls
    // mountSection(slot, section, scope) when it draws, with its own scope (the aircraft, or one system).
    var SECTION_ACTION_WRITES = {
        'Propose combined failure conditions': { section: 'fcv', text: 'Propose combined failure conditions', need: 'combos' }
    };
    // The FHA action covers both levels on the AI Assistant page ('fha'); on the aircraft page it is the
    // aircraft FHA, so that button keeps the aircraft gate.
    var LANE_NEEDS = { 'ac-fha': 'afha' };

    // The nine HF sub-lanes are GENERATED, exactly as their launcher entries are: one
    // registry decides which HF lanes the recommender serves, and both surfaces read it.
    // Each recommender is already scoped to its own lane by the argument it is called
    // with, so it satisfies the rule above by construction.
    var _HF_TAB_BY_NAME = {
        'Task Identification':  'hfa-tid',
        'Function Allocation':  'hfa-alloc',
        'Task Analysis':        'hfa-task',
        'Human Error Analysis': 'hfa-hea',
        'Crew Alerting':        'hfa-alerts',
        'Ergonomics':           'hfa-ergo',
        'Controls & Displays':  'hfa-cd',
        'Situation Awareness':  'hfa-sa',
        'Minimum Flight Crew':  'hfa-mfc'
    };
    function _hfWrites() {
        var out = {};
        try {
            var API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
            if (!API || typeof API.launcherActions !== 'function') {
                // 16 Dec 2026: before the AI module is in, the nine lanes are known by name (the same two entries each)
                if (_pending()) Object.keys(_HF_TAB_BY_NAME).forEach(function (n) { out['HF — ' + n + ' · draft from documents'] = _HF_TAB_BY_NAME[n]; out['HF — ' + n] = _HF_TAB_BY_NAME[n]; });
                return out;
            }
            // EACH HF LANE NOW HAS TWO LAUNCHER ENTRIES — a drafter, labelled
            // '… · draft from documents', and a recommender. The suffix is stripped to
            // find the lane; both labels are kept as separate keys, so both render, in
            // launcher order (draft first, because that is the order of the work). A
            // non-greedy capture plus an optional suffix is what makes one regex serve
            // both, and it stays exact: anything that is not a known lane name still
            // resolves to no tab and is dropped rather than guessed at.
            API.launcherActions().forEach(function (a) {
                if (!a || a.group !== 'Human factors') return;
                var m = /^HF — (.+?)(?: · draft from documents)?$/.exec(String(a.label || ''));
                if (!m) return;
                var tab = _HF_TAB_BY_NAME[m[1]];
                if (tab) out[a.label] = tab;
            });
        } catch (_) {}
        return out;
    }
    // Invert: lane -> the actions that act on it, in registry order.
    function _lanesFromWrites() {
        var writes = {};
        Object.keys(ACTION_WRITES).forEach(function (k) { writes[k] = ACTION_WRITES[k]; });
        var hf = _hfWrites();
        Object.keys(hf).forEach(function (k) { writes[k] = hf[k]; });
        var byLane = {};
        Object.keys(writes).forEach(function (label) {
            var lane = writes[label];
            (byLane[lane] = byLane[lane] || []).push(label);
        });
        return byLane;
    }

    // ---- 16 Dec 2026: THE BUTTON IS THERE FROM THE FIRST PAGE, AND IT HAS ONE NAME ---------------------------------
    // Waqas: "where did the AFHA synthesis with AI go, we want an create with AI button on every analysis"; "Radia had
    // it for some assessments not for the AFHA". The bar used to be drawn only once the AI module was in the page, and
    // nothing loaded the module for a licensed account, so the bar never showed. Now: an account that has AI
    // (slAiEntitled, ai_loader.js) gets the bar with the page. Until the module is in, each button is a stand-in that
    // loads it, redraws the bar and presses the real button; the module is also fetched in the background the first
    // time such a page is opened. An account without AI gets no bar, as before (the student tier has no AI at all).
    // THE NAME: the first action of a page, the one that creates the analysis, reads "Create with AI" on every page.
    // A second action that does something else (review the trees, propose common cause groups, the human factors
    // recommender) keeps its own words, because it does not create the analysis.
    var CREATE = 'Create with AI';
    function _loaded() { var A = (typeof window !== 'undefined') ? window.SafetyLabAI : null; return !!(A && typeof A.launcherActions === 'function'); }
    function _entitled() { try { return typeof window !== 'undefined' && typeof window.slAiEntitled === 'function' && !!window.slAiEntitled(); } catch (_) { return false; } }
    function _pending() { return !_loaded() && _entitled(); }
    function _fetch() { try { if (typeof window.slLoadAI === 'function') { window._slAiIdleLoad = true; return Promise.resolve(window.slLoadAI()).then(function () { window._slAiIdleLoad = false; }, function () { window._slAiIdleLoad = false; }); } } catch (_) {} return Promise.resolve(); }
    // the words on a button: the page's first action is "Create with AI"; any other keeps its own
    function _words(label, i) { return i === 0 ? CREATE : label; }
    // a stand-in button: loads the module, lets the caller redraw, then presses the real button with the same label
    function _standIn(bar, label, text, redraw, attr) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn-cyan slab-ai-btn';
        b.textContent = '✨ ' + text;
        b.setAttribute('data-lane-ai', label); b.setAttribute('data-ai-standin', '1');
        if (attr) b.setAttribute(attr[0], attr[1]);
        b.title = text + ' — advisory; every result lands in a review gate you accept or dismiss.';
        b.onclick = function () {
            b.disabled = true; b.textContent = '✨ ' + text + ' …';
            _fetch().then(function () {
                var host = bar.parentNode; try { redraw(); } catch (_) {}
                if (!_loaded()) { try { if (typeof showToast === 'function') showToast('The AI could not be loaded. Check the connection and try again.', 'warning', 5000); } catch (_) {} b.disabled = false; b.textContent = '✨ ' + text; return; }
                var real = null;
                try { Array.prototype.forEach.call((host || document).querySelectorAll('.slab-ai-btn[data-lane-ai]'), function (x) { if (!real && x.getAttribute('data-lane-ai') === label && !x.getAttribute('data-ai-standin')) real = x; }); } catch (_) {}
                if (real && !real.disabled) real.click();
                else if (real && real.title) { try { if (typeof showToast === 'function') showToast(real.title, 'warning', 6000); } catch (_) {} }
            }).catch(function () { try { b.disabled = false; b.textContent = '\u2728 ' + text; } catch (_) {} });
        };
        bar.appendChild(b);
        return b;
    }
    function _actionsFor(tabId) {
        var labels = _lanesFromWrites()[tabId];
        if (!labels || !labels.length) return [];
        var API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
        if (!API || typeof API.launcherActions !== 'function') return [];
        var all;
        try { all = API.launcherActions(); } catch (_) { return []; }
        var byLabel = {};
        (all || []).forEach(function (a) { if (a && a.label) byLabel[a.label] = a; });
        // A label that no longer resolves is dropped, never rendered as a dead button.
        // Silent here on purpose — the wall is where that break gets caught, not a
        // toast in the engineer's face mid-analysis.
        return labels.map(function (l) { return byLabel[l]; }).filter(Boolean);
    }

    // ------------------------------------------------------------------ styles
    var _styled = false;
    function _ensureStyles() {
        if (_styled || typeof document === 'undefined') return;
        _styled = true;
        var st = document.createElement('style');
        st.id = 'lane-ai-bar-styles';
        st.textContent = [
            '.slab-ai-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px;}',
            '.slab-ai-bar .slab-ai-btn{font-size:11.5px;}',
            '.slab-ai-bar .slab-ai-note{font-size:10.5px;opacity:.55;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;}',
            '.slab-ai-bar .slab-ai-blocked{opacity:.5;cursor:not-allowed;}'
        ].join('\n');
        document.head.appendChild(st);
    }

    // ------------------------------------------------------------------- mount
    // the section bars inside a view, re-mounted with the lane's own (the AI module loads late, so a panel drawn
    // before it arrived has an empty slot until now)
    function _mountSections(view) {
        if (!view || !view.querySelectorAll) return;
        Array.prototype.forEach.call(view.querySelectorAll('.slab-ai-section[data-ai-section]'), function (slot) {
            var sc = slot.getAttribute('data-ai-scope') || 'ac', scope = { lane: 'aircraft' };
            if (sc && sc !== 'ac') {
                var list = _env('systemsData'), sy = null;
                if (Array.isArray(list)) for (var i = 0; i < list.length; i++) { if (list[i] && String(list[i].id) === String(sc)) { sy = list[i]; break; } }
                scope = { systemId: String(sc), systemName: String((sy && sy.name) || sc) };
            }
            try { mountSection(slot, slot.getAttribute('data-ai-section'), scope); } catch (_) {}
        });
    }
    function mount(tabId) {
        if (typeof document === 'undefined') return false;
        var acts = _actionsFor(tabId);
        var view = document.getElementById('view-' + tabId);
        if (!view) return false;
        _mountSections(view);
        var existing = view.querySelector(':scope > .slab-ai-bar');
        var waiting = !acts.length && _pending() ? (_lanesFromWrites()[tabId] || []) : [];
        if (!acts.length && !waiting.length) { if (existing) existing.remove(); return false; }
        _ensureStyles();

        var bar = existing || document.createElement('div');
        bar.className = 'slab-ai-bar';
        bar.innerHTML = '';
        if (waiting.length) { waiting.forEach(function (label, i) { _standIn(bar, label, _words(label, i), function () { mount(tabId); }); }); _fetch(); }
        acts.forEach(function (a, i) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-cyan slab-ai-btn';
            var words = _words(a.label, i);
            b.textContent = '✨ ' + words;
            b.setAttribute('data-lane-ai', a.label);
            // Show the gate rather than only enforcing it. SafetyLabAI gates the action
            // itself, so a click on an unready analysis is refused with the reason either
            // way — but a button that offers something it will then refuse is a worse
            // button than one that says up front what is missing.
            var rd = null;
            try {
                var _API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
                if (a.needs && _API && typeof _API.inputReady === 'function') rd = _API.inputReady(LANE_NEEDS[tabId] || a.needs.r);
            } catch (_) {}
            if (rd && !rd.ready) {
                b.disabled = true;
                b.classList.add('slab-ai-blocked');
                b.textContent = '✨ ' + words + ' — needs ' + rd.need;
                b.title = words + ' cannot run yet: it needs ' + rd.need + '. ' + (a.sub || '');
            } else {
                b.title = (i === 0 ? a.label + '. ' : '') + (a.sub || '') + ' — advisory; every result lands in a review gate you accept or dismiss.';
            }
            b.onclick = function () {
                // 30 Oct 2026: an aircraft page drafts the aircraft (the AI Assistant page asks for the scope)
                Promise.resolve().then(function () { return a.run({ lane: 'aircraft' }); }).catch(function (e) {
                    try {
                        if (typeof showToast === 'function') showToast((e && e.message) || String(e), 'warning', 4000);
                        else slAlert((e && e.message) || String(e));
                    } catch (_) {}
                });
            };
            bar.appendChild(b);
            _stopAware(b);   // 31 Oct 2026: while its run is going, this button is Stop
        });
        var note = document.createElement('span');
        note.className = 'slab-ai-note';
        note.textContent = 'advisory — you review and accept';
        bar.appendChild(note);

        if (!existing) {
            var anchor = view.querySelector(':scope > .header-with-export');
            if (anchor && anchor.parentNode === view) anchor.insertAdjacentElement('afterend', bar);
            else view.insertBefore(bar, view.firstChild);
        }
        return true;
    }

    // ------------------------------------------------------- a system's pages
    function _env(name) {
        try { if (typeof window !== 'undefined' && window.SLEnv && typeof window.SLEnv.get === 'function') return window.SLEnv.get(name); } catch (_) {}
        return undefined;
    }
    function _activeSystem() {
        var id = _env('activeSystemId'), list = _env('systemsData');
        if (id == null || !Array.isArray(list)) return null;
        for (var i = 0; i < list.length; i++) { if (list[i] && String(list[i].id) === String(id)) return list[i]; }
        return null;
    }
    function _sysActionsFor(page) {
        var API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
        if (!API || typeof API.launcherActions !== 'function') return [];
        var all; try { all = API.launcherActions() || []; } catch (_) { return []; }
        var out = [];
        Object.keys(SYS_ACTION_WRITES).forEach(function (label) {
            if (SYS_ACTION_WRITES[label].page !== page) return;
            for (var i = 0; i < all.length; i++) { if (all[i] && all[i].label === label) { out.push({ a: all[i], text: SYS_ACTION_WRITES[label].text }); return; } }
        });
        return out;
    }
    // What a system page's button needs, for THIS system: decomposing needs the architecture document;
    // the FCIM and the SFHA need this system's functions.
    function _sysGate(a, sy) {
        var API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
        if (a.label === 'Decompose architecture → functions') {
            try { if (API && typeof API.inputReady === 'function') { var rd = API.inputReady('decomp'); if (rd && !rd.ready) return rd.need; } } catch (_) {}
            return '';
        }
        var n = (sy && Array.isArray(sy.functions)) ? sy.functions.length : 0;
        return n ? '' : 'this system\'s functions: add them, or decompose them first';
    }
    function mountSys(page) {
        if (typeof document === 'undefined') return false;
        var view = document.getElementById('ws-view-' + page);
        if (!view) return false;
        _mountSections(view);
        var existing = view.querySelector(':scope > .slab-ai-bar');
        var sy = _activeSystem();
        var acts = sy ? _sysActionsFor(page) : [];
        var waiting = (sy && !acts.length && _pending()) ? Object.keys(SYS_ACTION_WRITES).filter(function (l) { return SYS_ACTION_WRITES[l].page === page; }) : [];
        if (!acts.length && !waiting.length) { if (existing) existing.remove(); return false; }
        _ensureStyles();
        var bar = existing || document.createElement('div');
        bar.className = 'slab-ai-bar';
        bar.setAttribute('data-sys-lane', String(sy.id));
        bar.innerHTML = '';
        var sysName = String(sy.name || sy.id);
        if (waiting.length) { waiting.forEach(function (label) { _standIn(bar, label, CREATE, function () { mountSys(page); }, ['data-sys-lane-ai', SYS_ACTION_WRITES[label].text]); }); _fetch(); }
        acts.forEach(function (x) {
            var a = x.a;
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-cyan slab-ai-btn';
            b.textContent = '✨ ' + CREATE;
            b.setAttribute('data-lane-ai', a.label);
            b.setAttribute('data-sys-lane-ai', x.text);
            var need = _sysGate(a, sy);
            if (need) {
                b.disabled = true;
                b.classList.add('slab-ai-blocked');
                b.textContent = '✨ ' + CREATE + ' — needs ' + need;
                b.title = CREATE + ' (' + x.text + ') cannot run yet: it needs ' + need + '.';
            } else {
                b.title = x.text + '. ' + (a.sub || '') + ' — for ' + sysName + ' only. Advisory; every result lands in a review gate you accept or dismiss.';
            }
            b.onclick = function () {
                var cur = _activeSystem();
                if (!cur) return;
                Promise.resolve().then(function () { return a.run({ systemId: String(cur.id), systemName: String(cur.name || cur.id) }); }).catch(function (e) {
                    try {
                        if (typeof showToast === 'function') showToast((e && e.message) || String(e), 'warning', 4000);
                        else slAlert((e && e.message) || String(e));
                    } catch (_) {}
                });
            };
            bar.appendChild(b);
            _stopAware(b);   // 31 Oct 2026: while its run is going, this button is Stop
        });
        var note = document.createElement('span');
        note.className = 'slab-ai-note';
        note.textContent = sysName + ' only — advisory, you review and accept';
        bar.appendChild(note);
        if (!existing) {
            var anchor = view.querySelector(':scope > .header-with-export');
            if (anchor && anchor.parentNode === view) anchor.insertAdjacentElement('afterend', bar);
            else view.insertBefore(bar, view.firstChild);
        }
        return true;
    }
    // ------------------------------------------------------------ a section
    function _sectionActionsFor(section) {
        var API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
        if (!API || typeof API.launcherActions !== 'function') return [];
        var all; try { all = API.launcherActions() || []; } catch (_) { return []; }
        var out = [];
        Object.keys(SECTION_ACTION_WRITES).forEach(function (label) {
            var w = SECTION_ACTION_WRITES[label];
            if (w.section !== section) return;
            for (var i = 0; i < all.length; i++) { if (all[i] && all[i].label === label) { out.push({ a: all[i], w: w }); return; } }
        });
        return out;
    }
    // what a section's button needs for ITS scope: the action's own gate (SafetyLabAI.inputReady) for the aircraft;
    // for a system, two or more of that system's failure conditions to combine
    function _sectionGate(x, scope) {
        if (scope && scope.systemId) {
            var list = _env('systemsData'), sy = null;
            if (Array.isArray(list)) for (var i = 0; i < list.length; i++) { if (list[i] && String(list[i].id) === String(scope.systemId)) { sy = list[i]; break; } }
            var ids = {}; ((sy && sy.fha) || []).forEach(function (r) { if (r && r.fcId && !(Array.isArray(r.combinedOf) && r.combinedOf.length)) ids[String(r.fcId)] = 1; });
            return Object.keys(ids).length >= 2 ? '' : 'two or more failure conditions in this system\'s FHA';
        }
        try {
            var API = (typeof window !== 'undefined') ? window.SafetyLabAI : null;
            if (API && typeof API.inputReady === 'function') { var rd = API.inputReady(x.w.need); if (rd && !rd.ready) return rd.need; }
        } catch (_) {}
        return '';
    }
    function mountSection(slot, section, scope) {
        if (typeof document === 'undefined' || !slot) return false;
        var acts = _sectionActionsFor(section);
        var waiting = (!acts.length && _pending()) ? Object.keys(SECTION_ACTION_WRITES).filter(function (l) { return SECTION_ACTION_WRITES[l].section === section; }) : [];
        if (!acts.length && !waiting.length) { slot.innerHTML = ''; return false; }
        _ensureStyles();
        var bar = slot.querySelector ? slot.querySelector('.slab-ai-bar') : null;
        if (!bar) { bar = document.createElement('div'); bar.className = 'slab-ai-bar'; bar.style.margin = '0'; slot.innerHTML = ''; slot.appendChild(bar); }
        bar.innerHTML = '';
        bar.setAttribute('data-ai-section', section);
        // 16 Dec 2026: a section's button is there before the AI module is; it keeps its own words (it proposes, it does not create the page)
        if (waiting.length) { waiting.forEach(function (label) { _standIn(bar, label, SECTION_ACTION_WRITES[label].text, function () { mountSection(slot, section, scope); }, ['data-section-ai', section]); }); return true; }
        var where = (scope && scope.systemId) ? String(scope.systemName || scope.systemId) + ' only' : 'aircraft level';
        acts.forEach(function (x) {
            var a = x.a;
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn-cyan slab-ai-btn';
            b.textContent = '✨ ' + x.w.text;
            b.setAttribute('data-lane-ai', a.label);
            b.setAttribute('data-section-ai', section);
            var need = _sectionGate(x, scope);
            if (need) {
                b.disabled = true;
                b.classList.add('slab-ai-blocked');
                b.textContent = '✨ ' + x.w.text + ' — needs ' + need;
                b.title = x.w.text + ' cannot run yet: it needs ' + need + '.';
            } else {
                b.title = (a.sub || '') + ' — ' + where + '. Runs only when you press it. Advisory; every result lands in a review gate you accept or dismiss.';
            }
            b.onclick = function () {
                Promise.resolve().then(function () { return a.run(scope && scope.systemId ? { systemId: String(scope.systemId), systemName: String(scope.systemName || scope.systemId) } : { lane: 'aircraft' }); }).catch(function (e) {
                    try {
                        if (typeof showToast === 'function') showToast((e && e.message) || String(e), 'warning', 4000);
                        else slAlert((e && e.message) || String(e));
                    } catch (_) {}
                });
            };
            bar.appendChild(b);
            _stopAware(b);   // 31 Oct 2026: while its run is going, this button is Stop
        });
        return true;
    }
    function _wireSys() {
        if (typeof window === 'undefined' || typeof window.switchWorkspaceTab !== 'function' || window.switchWorkspaceTab._laneAiWrapped) return !!(typeof window !== 'undefined' && window.switchWorkspaceTab && window.switchWorkspaceTab._laneAiWrapped);
        var orig = window.switchWorkspaceTab;
        var wrapped = function (subTab) {
            var r = orig.apply(this, arguments);
            try { mountSys(subTab); } catch (_) {}
            try { setTimeout(function () { mountSys(subTab); }, 900); } catch (_) {}
            return r;
        };
        wrapped._laneAiWrapped = true;
        Object.keys(orig).forEach(function (k) { try { wrapped[k] = orig[k]; } catch (_) {} });
        window.switchWorkspaceTab = wrapped;
        return true;
    }

    // Mount on every tab change. The AI module loads lazily (ai_loader), so a lane
    // shown before it arrives would render no bar and never retry — hence the short
    // re-mount after the loader's window, and the retry on the API appearing.
    function _wire() {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;
        try { _wireSys(); } catch (_) {}
        if (typeof window.switchTab === 'function' && !window.switchTab._laneAiWrapped) {
            var orig = window.switchTab;
            var wrapped = function (tabId) {
                var r = orig.apply(this, arguments);
                try { mount(tabId); } catch (_) {}
                try { setTimeout(function () { mount(tabId); }, 900); } catch (_) {}
                return r;
            };
            wrapped._laneAiWrapped = true;
            // Preserve anything an earlier wrapper hung on the function.
            Object.keys(orig).forEach(function (k) { try { wrapped[k] = orig[k]; } catch (_) {} });
            window.switchTab = wrapped;
            try {
                var cur = document.querySelector('[id^="view-"]:not([style*="display: none"])');
                if (cur) mount(cur.id.replace(/^view-/, ''));
            } catch (_) {}
        } else if (typeof window.addEventListener === 'function') {
            window.addEventListener('DOMContentLoaded', function () { setTimeout(_wire, 700); });
        }
    }
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { setTimeout(_wire, 800); });
        } else {
            setTimeout(_wire, 800);
        }
    }

    var API = { mount: mount, mountSys: mountSys, mountSection: mountSection, SECTION_ACTION_WRITES: SECTION_ACTION_WRITES, wireSys: _wireSys, SYS_ACTION_WRITES: SYS_ACTION_WRITES, LANE_NEEDS: LANE_NEEDS, ACTION_WRITES: ACTION_WRITES, lanesFromWrites: _lanesFromWrites, actionsFor: _actionsFor, hfWrites: _hfWrites, HF_TAB_BY_NAME: _HF_TAB_BY_NAME };
    // ---- 31 Oct 2026 (Waqas: "we need to give user an interface to be able to stop an AI run too") ----------------
    // The button pressed becomes "Stop" while the AI run it started is going (from the moment the "AI working"
    // indicator appears until every request has wound down); pressing it calls the one Stop (slabAiStop), the same as
    // the Stop on the indicator. A re-rendered bar finds its running button again by its label.
    var _armed = null, _running = null;
    function _key(b) { return String(b.getAttribute('data-lane-ai') || '') + '|' + String(b.getAttribute('data-sys-lane-ai') || b.getAttribute('data-section-ai') || ''); }
    function _paint(b) {
        var on = !!_running && _key(b) === _running;
        if (on && b.getAttribute('data-ai-running') !== '1') {
            b.setAttribute('data-ai-orig', b.textContent); b.setAttribute('data-ai-orig-title', b.title || '');
            b.setAttribute('data-ai-running', '1'); b.classList.add('slab-ai-stop');
            b.textContent = '\u25A0 Stop'; b.title = 'Stop this AI run: the requests still waiting are called off and nothing more is billed. What already came back stays for review.';
        } else if (!on && b.getAttribute('data-ai-running') === '1') {
            b.removeAttribute('data-ai-running'); b.classList.remove('slab-ai-stop');
            b.textContent = b.getAttribute('data-ai-orig') || b.textContent; b.title = b.getAttribute('data-ai-orig-title') || '';
        }
    }
    function _paintAll() { try { document.querySelectorAll('.slab-ai-btn[data-lane-ai]').forEach(_paint); } catch (_) {} }
    function _stopAware(b) {
        var run = b.onclick;
        b.onclick = function (ev) {
            if (b.getAttribute('data-ai-running') === '1') { try { if (typeof window.slabAiStop === 'function') window.slabAiStop(); } catch (_) {} return; }
            _armed = _key(b);
            return run ? run.call(b, ev) : undefined;
        };
        _paint(b);
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('slab-ai-busy', function () { if (_armed) { _running = _armed; _paintAll(); } });
        // a run with a short gap between its calls (a retry, a follow-up pass) keeps its Stop: idle only counts once it lasts
        window.addEventListener('slab-ai-idle', function () {
            setTimeout(function () {
                var busy = !!document.querySelector('.ai-busy-toast'), fl = (window.AiClient && typeof window.AiClient.inFlight === 'function') ? window.AiClient.inFlight() : 0;
                if (busy || fl > 0) return;
                _running = null; _armed = null; _paintAll();
            }, 900);
        });
        try {
            var st = document.createElement('style');
            st.textContent = '.slab-ai-btn.slab-ai-stop{background:#fff;color:#B3261E;border-color:#B3261E;font-weight:700}.slab-ai-btn.slab-ai-stop:hover{background:#B3261E;color:#fff}';
            (document.head || document.documentElement).appendChild(st);
        } catch (_) {}
    }
    // 16 Dec 2026: when the AI module arrives, the page on screen swaps its stand-in buttons for the real ones
    function _remountShown() {
        try {
            Array.prototype.forEach.call(document.querySelectorAll('[id^="view-"]'), function (v) { if (v.offsetParent !== null || v.style.display === 'block') { try { mount(v.id.replace(/^view-/, '')); } catch (_) {} } });
            Array.prototype.forEach.call(document.querySelectorAll('[id^="ws-view-"]'), function (v) { if (v.offsetParent !== null) { try { mountSys(v.id.replace(/^ws-view-/, '')); } catch (_) {} } });
        } catch (_) {}
    }
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('slab-ai-loaded', function () { setTimeout(_remountShown, 0); });
    API.CREATE = CREATE; API.pending = _pending; API.remountShown = _remountShown;
    if (typeof window !== 'undefined') window.LANE_AI_BAR = API;
    if (typeof module !== 'undefined') module.exports = API;
})();
