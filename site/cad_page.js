// ============================================================================
// cad_page.js, v1.3: the CAD Model page (13 Oct 2026; 1.3 cad-C: exact session handed from the import, the review panels of the viewer). A tab in the ZSA area,
// right after Zonal Model (prove_tabs.js), mounted the born-modular way of
// zonal_ui.js: its own view ('view-cad'), a switchTab wrap, no monolith edits.
//
// On the page: Import STEP, Import zone list, the list of imported revisions,
// the 3D viewer (cad_viewer.js), and the panels that read the CAD / zonal / PRA
// engine (window.SLCadZonal, cad_zonal.js): Equipment links (a link is to one
// installed copy: designator matches to accept, part number / ATA / name
// suggestions to confirm or reject; nothing links unconfirmed),
// Containment (and the equipment placement it implies, applied on a click),
// Independence (the AND-gate findings; a click shows them in 3D), Impact (a
// zone or PRA volume through the fault trees) and Revision review (what a new
// revision changed). A ZSA table row whose zone has a volume gets a "3D" button
// that opens this page on that zone. Without the engine the panels say so.
//
// Export control: the STEP file is read in a worker on this computer
// (cad_import.js); the geometry stays in this browser's local cache and only
// the parts list goes into the project. This module never touches file bytes
// or meshes beyond handing them from the importer to the viewer.
// ============================================================================
(function () {
    'use strict';
    var VERSION = '1.7';   // 1.7 (14 Nov 2026): the true-shape section in Containment (review list, accept with a name); every list paged, never cut.  1.6 (17 Oct 2026): parts whose size is still being read are named and left out of containment and placement
    var state = { cadId: null, viewer: null, job: null, unsub: null, lastSel: null };
    function _esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
    function _pc() {
        try { if (window.SLEnv && typeof window.SLEnv.get === 'function') { var v = window.SLEnv.get('projectConfig'); if (v) return v; } } catch (_) {}
        try { if (typeof projectConfig !== 'undefined' && projectConfig) return projectConfig; } catch (_) {}   // eslint-disable-line no-undef
        return window.projectConfig || {};
    }
    function _models() { var m = _pc().cadModels; return Array.isArray(m) ? m : []; }
    function _toast(msg, kind) { try { if (typeof window.showToast === 'function') window.showToast(msg, kind || 'info'); } catch (_) {} }
    function _msg(html, kind) {
        var b = document.getElementById('cad-msg'); if (!b) return;
        b.style.display = html ? 'block' : 'none';
        b.style.color = kind === 'error' ? 'var(--color-danger,#8E2A2A)' : 'var(--color-text-primary)';
        b.innerHTML = html || '';
    }
    function _engine() { var E = window.SLCadZonal; return (E && typeof E === 'object') ? E : null; }

    // ---------------------------------------------------------------- import
    // Retry a body or part that could not be meshed: the worker that read the structure reads it again
    window.cadRetryMesh = function (i) { var r = state.lastImport, q = r && r.model.notMeshed && r.model.notMeshed[i]; if (!q || !r.stream || !r.stream.worker) return false; q.retrying = true; var w = r.stream.worker; var fn = function (ev) { var e = ev.data || {}; if (e.type === 'detail' && e.retry) { w.removeEventListener('message', fn); r.model.notMeshed = (r.model.notMeshed || []).filter(function (x) { return x !== q; }); r.stream._emit(e); _msg('Read <b>' + _esc(q.name) + '</b> on retry.'); } else if (e.type === 'detail-failed' && e.protos && e.protos[0] === q.protos[0]) { w.removeEventListener('message', fn); q.reason = e.reason; q.retrying = false; _msg('Still not meshed: <b>' + _esc(q.name) + '</b>: ' + _esc(e.reason), 'error'); } }; w.addEventListener('message', fn); w.postMessage({ type: 'retry', protos: q.protos }); _msg('Reading <b>' + _esc(q.name) + '</b> again...'); return true; };
    window.cadImportStep = function () {
        var I = window.SLCadImport; if (!I) { _msg('The CAD importer is not loaded.', 'error'); return; }
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = I.ACCEPT || '.stp,.step,.p21,.igs,.iges';
        inp.onchange = function () { var f = inp.files && inp.files[0]; if (f) cadImportFile(f); };
        inp.click();
    };
    function _progress(on, label, frac) {
        var row = document.getElementById('cad-progress'); if (!row) return;
        row.style.display = on ? 'flex' : 'none';
        if (!on) return;
        row.querySelector('[data-lbl]').textContent = label || '';
        var bar = row.querySelector('[data-bar]');
        bar.style.width = frac == null ? '100%' : Math.round(frac * 100) + '%';
        bar.style.opacity = frac == null ? '0.35' : '1';
    }
    var PHASE = { hash: 'Fingerprinting the file', load: 'Loading the CAD reader', scan: 'Reading the product structure', parse: 'Reading the CAD file', transfer: 'Building the shapes (one OpenCascade step, no fraction)', mesh: 'Meshing parts (each repeated part once)', fallback: 'The full reader could not run here: using the smaller one', done: 'Saving to this computer' };
    function cadImportFile(file) {
        var I = window.SLCadImport;
        if (state.job) { _msg('An import is already running.', 'error'); return null; }
        _msg('');
        _progress(true, PHASE.hash + '...', 0);
        // the 3D library loads while the file is read, not after
        try { if (state.viewer && state.viewer._ensure3d) state.viewer._ensure3d(); } catch (_) {}
        var job = state.job = I.importStep(file, { by: _who(), keepSession: true, onProgress: function (ph, f) { _progress(true, (PHASE[ph] || ph) + (f != null && ph !== 'transfer' ? ' ' + Math.round(f * 100) + '%' : '') + '...', ph === 'transfer' ? null : f); } });
        return job.promise.then(function (r) {
            state.job = null; _progress(false);
            state.cadId = r.entry.id; state.matchOn = false;
            state.lastImport = r;
            // the worker that read the file keeps its exact geometry open for measurement and PMI
            if (r.worker && window.SLCadExact) window.SLCadExact.attach(r.worker, r.entry);
            var TR = I._trace || function () {};
            TR('page: result'); _renderRevisions(); TR('page: revisions drawn');
            var rv = r.revision, rvTxt = '';
            if (rv && rv.diff) rvTxt = ' Compared with revision ' + _esc(rv.diff.fromRevision || rv.from) + ': ' + rv.diff.added.length + ' added, ' + rv.diff.removed.length + ' removed, ' + rv.diff.moved.length + ' moved' + (rv.carried ? '; ' + rv.carried.carried.length + ' equipment links carried over' + (rv.carried.dropped.length ? ', ' + rv.carried.dropped.length + ' dropped' : '') : '') + '. ' + (rv.review ? rv.review.items.length + ' item' + (rv.review.items.length === 1 ? '' : 's') + ' to review below.' : '');
            var st = r.model.stats || {};
            _msg('Imported <b>' + _esc(r.entry.fileName) + '</b> as revision ' + _esc(r.entry.revision) + ': ' + _partCount(r.entry) + ' parts' + (st.prototypes && st.prototypes < _partCount(r.entry) ? ' (' + st.prototypes + ' distinct shapes)' : '') + (st.decimatedParts ? ', ' + st.decimatedParts + ' simplified for display' : '') + '. Geometry and the STEP file kept on this computer only' + ((r.model.reader === 'opencascade.js' || r.model.reader === 'occt-fast') ? '; exact geometry open for measurement and PMI' : r.model.fallbackReason ? '; read with the smaller reader (' + _esc(r.model.fallbackReason) + '), exact geometry loads on demand' : '') + '.' + rvTxt);
            // a large model: on screen first, the panels below it right after
            if (!r.stream) { _renderPanels(); TR('page: panels drawn'); }
            _toast('CAD model imported', 'success');
            if (r.stream) {
                _msg('Opened <b>' + _esc(r.entry.fileName) + '</b>: ' + _partCount(r.entry) + ' parts shown as boxes; the real shapes stream in behind (largest first).');
                r.stream.onEnd(function (e) { if (r.stream.worker && window.SLCadExact) window.SLCadExact.attach(r.stream.worker, r.entry); });
                r.stream.onEnd(function (e) { var NM = (r.model.notMeshed || []); if (e.type === 'detail-done') _msg('Opened <b>' + _esc(r.entry.fileName) + '</b>: ' + _partCount(r.entry) + ' parts, ' + (NM.length ? (e.total - NM.length) + ' of ' + e.total : 'all ' + e.total) + ' distinct shapes read' + (e.workers ? ' by ' + e.workers + ' parallel readers' : '') + '. Geometry and the STEP file kept on this computer only.' + (NM.length ? '<div data-not-meshed="1" style="margin-top:4px;color:var(--color-danger,#8E2A2A)">' + NM.map(function (q, i) { return 'Not meshed: <b>' + _esc(q.name) + '</b>: ' + _esc(q.reason) + ' (shown as a box) <button data-retry-mesh="' + i + '" onclick="cadRetryMesh(' + i + ')" style="font-size:11.5px">Retry</button>'; }).join('<br>') + '</div>' : '')); else if (e.message !== 'canceled') _msg('Some shapes could not be read: ' + _esc(e.message || ''), 'error'); });
            }
            if (!state.viewer && r.stream) _renderPanels();
            return state.viewer ? state.viewer.showModel(r.entry, r.model).then(function () { TR('page: model shown'); if (r.stream) setTimeout(function () { _renderPanels(); TR('page: panels drawn'); }, 0); if (r.stream) r.stream.on(function (b) { state.viewer.applyDetail(b.protos); }); return r.entry; }) : r.entry;
        }, function (e) {
            state.job = null; _progress(false);
            _msg(e && e.code === 'canceled' ? 'Import canceled.' : 'Import failed: ' + _esc(e && e.message || e), e && e.code === 'canceled' ? null : 'error');
            return null;
        });
    }
    window.cadImportFile = cadImportFile;
    window.cadCancelImport = function () { if (state.job) state.job.cancel(); };
    window.cadImportZones = function () {
        var I = window.SLCadImport; if (!I) return;
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.xlsx,.xls';
        inp.onchange = function () { var f = inp.files && inp.files[0]; if (f) cadImportZoneFile(f); };
        inp.click();
    };
    function cadImportZoneFile(file) {
        var I = window.SLCadImport;
        return I.readZoneFile(file).then(function (res) {
            var errs = res.errors.length ? '<div style="margin-top:4px;font-size:12px;color:var(--color-danger,#8E2A2A)">' + res.errors.slice(0, 8).map(_esc).join('<br>') + (res.errors.length > 8 ? '<br>and ' + (res.errors.length - 8) + ' more' : '') + '</div>' : '';
            if (!res.rows.length) { _msg('No zones read from ' + _esc(file.name) + '.' + errs, 'error'); return res; }
            var h = I.handZones(res.rows);
            if (!h.ok) { _msg('Read ' + res.rows.length + ' zones from ' + _esc(file.name) + ', but the zone engine is not available in this build, so they were not added to the project.' + errs); return res; }
            if (h.result && h.result.ok === false) { _msg('The zone list was not imported: ' + (h.result.issues || []).map(_esc).join(' ') + errs, 'error'); return res; }
            var out = h.result || {};
            var issues = (out.issues || []).length ? '<div style="margin-top:4px;font-size:12px;color:var(--color-danger,#8E2A2A)">' + out.issues.slice(0, 8).map(_esc).join('<br>') + '</div>' : '';
            _msg('Zone list ' + _esc(file.name) + ': ' + (out.created || []).length + ' zones added, ' + (out.updated || []).length + ' updated, ' + (out.unchanged || []).length + ' unchanged' + ((out.notInList || []).length ? '; ' + out.notInList.length + ' listed zones are no longer in the file (kept, not deleted)' : '') + '.' + errs + issues);
            _renderPanels();
            try { if (typeof window.scheduleAutosave === 'function') window.scheduleAutosave(); } catch (_) {}
            if (state.viewer) state.viewer.refreshOverlays();
            return res;
        }, function (e) { _msg('Could not read the zone list: ' + _esc(e && e.message || e), 'error'); return null; });
    }
    window.cadImportZoneFile = cadImportZoneFile;
    window.cadViewRevision = function (id) {
        state.cadId = id; state.focus = null; _renderRevisions(); _renderPanels();
        if (state.viewer) state.viewer.loadModel(id);
    };

    // ---------------------------------------------------------------- panels
    // Everything below reads the engine (SLCadZonal, cad_zonal.js) and writes only through it:
    // confirmLink / rejectLink / applyExactLinks / unlink, applyContainment({apply:true}),
    // closeReviewItem. Nothing is linked or placed without an engineer's click and name.
    var BTN = 'font-size:11.5px;padding:2px 9px;border:1px solid #007AFF;border-radius:5px;background:transparent;color:#007AFF;cursor:pointer;';
    var BTN_BAD = 'font-size:11.5px;padding:2px 9px;border:1px solid var(--color-danger,#8E2A2A);border-radius:5px;background:transparent;color:var(--color-danger,#8E2A2A);cursor:pointer;';
    var MUTED = 'font-size:12px;color:var(--color-text-tertiary,#7a828f);';
    function _who() {
        var el = document.getElementById('cad-by');
        var v = el ? String(el.value || '').trim() : '';
        if (v) return v;
        try { if (typeof window._signoffReviewerName === 'function') return window._signoffReviewerName() || ''; } catch (_) {}
        return '';
    }
    function _needWho() {
        var n = _who();
        if (!n) { _msg('Enter your name under Equipment links first: every link and placement is recorded with who made it.', 'error'); var el = document.getElementById('cad-by'); if (el) el.focus(); }
        return n;
    }
    function _model() { var E = _engine(); return E && state.cadId ? E.model(state.cadId) : null; }
    function _partCount(m) { return m ? (m.partStore === 'local' ? m.partCount : (m.parts || []).length) : 0; }
    var _metaCache = { list: null, map: null };
    function _partMeta(pid) {
        var m = _model(), E = window.SLCadZonal; var list = m ? (E && E.partsOf ? E.partsOf(m) : (m.parts || [])) : [];
        if (_metaCache.list !== list || _metaCache.n !== list.length) { var map = {}; list.forEach(function (x) { map[x.pid] = x; }); _metaCache = { list: list, n: list.length, map: map }; }
        return _metaCache.map[pid] || null;
    }
    // Every list in a panel is paged, never cut (14 Nov 2026, Waqas's standing rule: no "and N more"):
    // a page of PAGE rows with Previous and Next. A 200,000 part model is still never 200,000 rows of
    // HTML at once. Turning a page redraws only that list, so an open section stays open.
    var PAGE = 50;
    state.pagers = {};
    function _cap(list, row, key, cols) {
        var old = state.pagers[key];
        state.pagers[key] = { list: list, row: row, cols: cols || 0, page: old && old.n === list.length ? old.page : 0, n: list.length };
        var inner = _pageHtml(key);
        return cols ? '<tbody data-cad-pager="' + _esc(key) + '">' + inner + '</tbody>' : '<div data-cad-pager="' + _esc(key) + '">' + inner + '</div>';
    }
    function _pageHtml(key) {
        var P = state.pagers[key]; if (!P) return '';
        var pages = Math.max(1, Math.ceil(P.list.length / PAGE));
        if (P.page >= pages) P.page = pages - 1; if (P.page < 0) P.page = 0;
        var a = P.page * PAGE, rows = P.list.slice(a, a + PAGE).map(function (x) { return P.row(x); }).join('');
        if (pages <= 1) return rows;
        var nav = '<span style="font-size:12px;">' + (a + 1).toLocaleString('en-US') + ' to ' + Math.min(a + PAGE, P.list.length).toLocaleString('en-US') + ' of ' + P.list.length.toLocaleString('en-US') + '</span>' +
            '<button data-cad-act="page" data-key="' + _esc(key) + '" data-dir="-1" style="' + BTN + '"' + (P.page === 0 ? ' disabled' : '') + '>Previous</button>' +
            '<button data-cad-act="page" data-key="' + _esc(key) + '" data-dir="1" style="' + BTN + '"' + (P.page >= pages - 1 ? ' disabled' : '') + '>Next</button>';
        return rows + (P.cols ? '<tr data-cad-pagenav><td colspan="' + P.cols + '" style="padding:4px 6px;"><span style="display:inline-flex;gap:6px;align-items:center;">' + nav + '</span></td></tr>'
            : '<div data-cad-pagenav style="display:flex;gap:6px;align-items:center;padding:4px 0;">' + nav + '</div>');
    }
    function _turnPage(key, dir) {
        var P = state.pagers[key]; if (!P) return;
        P.page += dir;
        var el = document.querySelector('[data-cad-pager="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
        if (el) el.innerHTML = _pageHtml(key);
    }
    function _partName(pid) { var p = _partMeta(pid); return p ? p.name + (p.designator ? ' ' + p.designator : '') + (p.partNumber ? ' (' + p.partNumber + ')' : '') : pid; }
    function _sysName(id) {
        var s = null; try { var list = (window.SLEnv && SLEnv.get('systemsData')) || (typeof systemsData !== 'undefined' ? systemsData : []); s = (list || []).find(function (x) { return x && String(x.id) === String(id); }); } catch (_) {}   // eslint-disable-line no-undef
        return s ? (s.name || String(id)) : String(id);
    }
    function _systems() { try { return ((window.SLEnv && SLEnv.get('systemsData')) || (typeof systemsData !== 'undefined' ? systemsData : []) || []).filter(function (s) { return s && s.id != null; }); } catch (_) { return []; } }   // eslint-disable-line no-undef
    function _zone(id) { var Z = window.ZONES; return Z && Z.get ? Z.get(id) : ((_pc().zones || []).find(function (x) { return x && x.id === id; }) || null); }
    function _zoneLabel(id) { var z = _zone(id); return z ? ((z.code ? z.code + ' ' : '') + (z.name || '')).trim() : String(id); }
    function _sev(s) { try { if (typeof window.sevPillHtml === 'function') return window.sevPillHtml(s); } catch (_) {} return _esc(s || ''); }
    function _panel(id, title, body, rule) {
        var el = document.getElementById(id); if (!el) return;
        el.innerHTML = '<div style="display:flex;align-items:baseline;gap:8px;margin-bottom:6px;"><b style="font-size:13px;">' + _esc(title) + '</b>' +
            (rule ? '<span style="' + MUTED + 'cursor:help;" title="' + _esc(rule) + '">how this is decided</span>' : '') + '</div>' + body;
    }
    function _noEngine() { return '<div style="' + MUTED + '">The zonal engine is not available in this build.</div>'; }
    function _noModel() { return '<div style="' + MUTED + '">Import or open a CAD model first.</div>'; }
    function _pidLink(pid) { return '<a href="#" data-cad-pid="' + _esc(pid) + '" style="font-size:12px;">' + _esc(_partName(pid)) + '</a>'; }
    function _zoneLink(id) { return '<a href="#" data-cad-zone="' + _esc(id) + '" style="font-size:12px;">' + _esc(_zoneLabel(id)) + '</a>'; }
    function _rule(k) { var E = _engine(); return E && E.RULES ? E.RULES[k] : ''; }

    // ---- Equipment links: exact matches to accept, candidates to confirm or reject, nothing unconfirmed
    function _renderMatching() {
        var E = _engine(); if (!E) { _panel('cad-match', 'Equipment links', _noEngine()); return; }
        if (!_model()) { _panel('cad-match', 'Equipment links', _noModel()); return; }
        // a very large model: matching runs when asked, not on every redraw (it reads every part)
        var mdl = _model();
        if (mdl && mdl.partStore === 'local' && !state.matchOn) {
            _panel('cad-match', 'Equipment links', '<div style="font-size:12px;">' + (E.confirmed ? Object.keys(E.confirmed(state.cadId)).length : 0) + ' linked parts. <button data-cad-act="match-now" style="' + BTN + 'margin-left:6px;">Find equipment matches in ' + _partCount(mdl) + ' parts</button></div>', _rule('identity'));
            return;
        }
        var m = E.matchEquipment(state.cadId);
        var sys = _systems();
        var nameBox = '<label style="font-size:12px;display:inline-flex;gap:6px;align-items:center;margin-bottom:6px;">Your name (recorded on every link) <input id="cad-by" value="' + _esc(state.by || _who()) + '" style="font-size:12px;padding:2px 6px;border:1px solid var(--color-border-hair);border-radius:5px;width:180px;"></label>';
        var head = '<div style="font-size:12px;margin-bottom:6px;" data-cad-match-summary>' + m.linked.length + ' linked · ' + m.exact.length + ' designator matches to accept · ' + m.candidates.length + ' suggestions to confirm · ' + m.unmatched.length + ' with no match.</div>' +
            '<div style="' + MUTED + 'margin-bottom:6px;">A link is to one installed copy, never to a part number: the same part can be fitted several times doing different jobs. Only a reference designator found on exactly one CAD part and one equipment item is offered as a match; a shared part number, an ATA code or a similar name is only a suggestion. Nothing links until you accept or confirm it.</div>';
        var ex = m.exact.length ? '<div style="margin-top:6px;"><b style="font-size:12px;">Designator matches</b> <button data-cad-act="accept-all" style="' + BTN + 'margin-left:6px;">Accept all ' + m.exact.length + '</button>' +
            '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:4px;">' + _cap(m.exact, function (x) {
                return '<tr data-cad-exact="' + _esc(x.pid) + '" style="border-top:1px solid var(--color-border-hair);"><td style="padding:3px 6px;">' + _pidLink(x.pid) + '</td><td style="padding:3px 6px;">' + _esc(_sysName(x.sysId)) + '</td><td style="padding:3px 6px;' + MUTED + '">same reference designator ' + _esc((_partMeta(x.pid) || {}).designator || (_partMeta(x.pid) || {}).name || '') + '</td>' +
                    '<td style="padding:3px 6px;text-align:right;white-space:nowrap;"><button data-cad-act="confirm" data-pid="' + _esc(x.pid) + '" data-sys="' + _esc(x.sysId) + '" data-on="' + _esc(x.on) + '" style="' + BTN + '">Accept</button> <button data-cad-act="reject" data-pid="' + _esc(x.pid) + '" data-sys="' + _esc(x.sysId) + '" style="' + BTN_BAD + '">Reject</button></td></tr>';
            }, 'exact', 4) + '</table></div>' : '';
        var ca = m.candidates.length ? '<div style="margin-top:8px;"><b style="font-size:12px;">Suggestions to confirm</b> <span style="' + MUTED + '">(shared part number, ATA code or a similar name)</span><table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:4px;">' + _cap(m.candidates, function (c) {
                return c.sysIds.map(function (sid, i) {
                    return '<tr data-cad-cand="' + _esc(c.pid) + '" style="border-top:1px solid var(--color-border-hair);"><td style="padding:3px 6px;">' + (i === 0 ? _pidLink(c.pid) : '') + '</td><td style="padding:3px 6px;">' + _esc(_sysName(sid)) + '</td>' +
                        '<td style="padding:3px 6px;text-align:right;white-space:nowrap;"><button data-cad-act="confirm" data-pid="' + _esc(c.pid) + '" data-sys="' + _esc(sid) + '" style="' + BTN + '">Confirm</button> <button data-cad-act="reject" data-pid="' + _esc(c.pid) + '" data-sys="' + _esc(sid) + '" style="' + BTN_BAD + '">Reject</button></td></tr>';
                }).join('');
            }, 'candidates', 3) + '</table></div>' : '';
        var opts = sys.map(function (s) { return '<option value="' + _esc(s.id) + '">' + _esc(s.name || s.id) + '</option>'; }).join('');
        var un = m.unmatched.length ? '<details style="margin-top:8px;"><summary style="font-size:12px;cursor:pointer;">' + m.unmatched.length + ' parts with no match (link one by hand)</summary>' + _cap(m.unmatched, function (pid) {
                return '<div style="display:flex;gap:6px;align-items:center;padding:2px 0;">' + _pidLink(pid) + (opts ? '<select data-cad-manual="' + _esc(pid) + '" style="font-size:11.5px;padding:1px;"><option value="">equipment...</option>' + opts + '</select><button data-cad-act="manual" data-pid="' + _esc(pid) + '" style="' + BTN + '">Confirm link</button>' : '') + '</div>';
            }, 'unmatched') + '</details>' : '';
        var li = m.linked.length ? '<details style="margin-top:8px;"><summary style="font-size:12px;cursor:pointer;">' + m.linked.length + ' linked parts</summary>' + _cap(m.linked, function (l) {
                return '<div style="display:flex;gap:6px;align-items:center;padding:2px 0;font-size:12px;" data-cad-linked="' + _esc(l.pid) + '">' + _pidLink(l.pid) + ' <span>to ' + _esc(_sysName(l.sysId)) + '</span><button data-cad-act="unlink" data-pid="' + _esc(l.pid) + '" style="' + BTN_BAD + 'margin-left:auto;">Unlink</button></div>';
            }, 'linked') + '</details>' : '';
        _panel('cad-match', 'Equipment links', nameBox + head + ex + ca + un + li, _rule('identity'));
    }
    function _linkAction(btn) {
        var E = _engine(); if (!E || !state.cadId) return;
        var act = btn.getAttribute('data-cad-act'), pid = btn.getAttribute('data-pid'), sid = btn.getAttribute('data-sys');
        if (act === 'match-now') { state.matchOn = true; _renderMatching(); return; }
        if (act === 'unlink') { E.unlink(state.cadId, pid); _afterLinks(); return; }
        var by = _needWho(); if (!by) return;
        state.by = by;
        var r;
        if (act === 'accept-all') r = E.applyExactLinks(state.cadId, by);
        else if (act === 'confirm') r = E.confirmLink(state.cadId, pid, sid, by, btn.getAttribute('data-on') ? { on: btn.getAttribute('data-on') } : {});
        else if (act === 'reject') r = E.rejectLink(state.cadId, pid, sid, by);
        else if (act === 'manual') { var sel = document.querySelector('[data-cad-manual="' + (window.CSS && CSS.escape ? CSS.escape(pid) : pid) + '"]'); if (!sel || !sel.value) return; r = E.confirmLink(state.cadId, pid, sel.value, by); }
        if (r && r.ok === false) { _msg(_esc(r.err || 'Not done.'), 'error'); return; }
        _afterLinks();
    }
    function _afterLinks() { _renderMatching(); _renderContainment(); _renderIndependence(); }

    // ---- True shapes (14 Nov 2026): zones and risk volumes against each part's real surface
    // Until the engineer accepts them, zones and risk volumes stay on boxes and this section lists
    // exactly what the real surfaces would change; nothing changes without a click and a name.
    function _mm(t) { return t == null ? '' : (t < 1 ? t.toFixed(2) : t < 10 ? t.toFixed(1) : String(Math.round(t))); }
    function _zoneOrNone(id) { return id ? _zoneLink(id) : 'no zone'; }
    function _volName(id) { var E = _engine(), v = E && E.riskVolume ? E.riskVolume(id) : null; return _esc(v ? (v.label || v.name || id) : id); }
    function _tsReview() {
        var E = _engine(), m = _model(); if (!E || !m || !E.trueShapeReview) return null;
        var t = m.trueShape || {}, key = state.cadId + '|' + (t.at || '') + '|' + JSON.stringify(E.trueShapeNeeds(state.cadId)) + '|' + (m.trueShapeAccepted ? m.trueShapeAccepted.at : '');
        if (!state.tsReview || state.tsReview.key !== key) state.tsReview = { key: key, r: E.trueShapeReview(state.cadId) };
        return state.tsReview.r;
    }
    function _tsList(title, list, row, key) {
        if (!list.length) return '';
        return '<details style="margin-top:4px;" data-cad-ts-list="' + key + '"><summary style="font-size:12px;cursor:pointer;">' + title + ' (' + list.length + ')</summary>' + _cap(list, function (x) { return '<div style="font-size:12px;padding:1px 0;">' + row(x) + '</div>'; }, 'ts-' + key) + '</details>';
    }
    function _trueShapeHtml(c) {
        var E = _engine(), m = _model(); if (!E || !m || !E.trueShapeReview) return '';
        var S = window.SLCadTrueShape, st = S && S.state ? S.state() : {}, mine = st && st.cadId === state.cadId ? st : {};
        var head = '<b style="font-size:12px;">True shapes</b>';
        var status = '';
        if (mine.phase === 'reading' || mine.phase === 'working') status = 'Checking each part\'s real surface against the zones and risk volumes: ' + Math.floor((mine.frac || 0) * 100) + '% done.';
        else if (mine.phase === 'no-shapes') status = _esc(mine.why || 'The shapes of this model are not on this computer.');
        var out = '<div style="margin-bottom:8px;border-bottom:1px solid var(--color-border-hair);padding-bottom:6px;" data-cad-trueshape>' + head +
            '<div style="font-size:12px;" data-cad-ts-status>' + status + '</div>';
        var acc = m.trueShapeAccepted, r = c.trueShape || {};
        if (r.accepted) {
            var tol = (m.trueShape && m.trueShape.tol != null) ? m.trueShape.tol : null;
            out += '<div style="font-size:12px;" data-cad-ts-accepted>Zones and risk volumes use the parts\' real surfaces, accepted by ' + _esc(acc.by) + ' on ' + _esc(String(acc.at || '').slice(0, 10)) + '.' +
                (tol != null ? ' A part closer to an edge than ' + _mm(tol) + ' mm (the accuracy of the display shapes) is counted as inside it, the safe side.' : '') + '</div>';
            if (c.zonesOnBox && c.zonesOnBox.length) out += '<div style="font-size:12px;" data-cad-ts-onbox>Still worked out from boxes: ' + c.zonesOnBox.map(_zoneLink).join(', ') + '. A zone is checked again after it is edited; one made from parts without an exact shape on this computer stays on boxes.</div>';
            out += _tsList('Parts at a zone edge', c.boundary || [], function (b) { return _pidLink(b.pid) + ' is at the edge of ' + b.zoneIds.map(_zoneLink).join(', '); }, 'edge');
            return out + '</div>';
        }
        if (!r.ready) {
            if (!status) status = 'Not checked yet. The real surfaces are read when the model is open on this computer.';
            return out.replace('data-cad-ts-status></div>', 'data-cad-ts-status>' + status + '</div>') + '</div>';
        }
        var v = _tsReview(); if (!v) return out + '</div>';
        var pend = v.needs.zones.length + v.needs.risks.length;
        out += '<div style="font-size:12px;">Zones and risk volumes on this page are still worked out from boxes. Checking the real surfaces' + (v.tol != null ? ' (to within ' + _mm(v.tol) + ' mm)' : '') + ' changes ' + (v.changes ? v.changes + ' answer' + (v.changes === 1 ? '' : 's') + ', listed below' : 'no answer') + '. Nothing changes until you accept.</div>' +
            (pend ? '<div style="font-size:12px;">Still to check: ' + v.needs.zones.length + ' zone' + (v.needs.zones.length === 1 ? '' : 's') + ' and ' + v.needs.risks.length + ' risk volume' + (v.needs.risks.length === 1 ? '' : 's') + '.</div>' : '');
        out += _tsList('Parts that change zone', v.zoneMoves, function (x) { return _pidLink(x.pid) + ': from ' + _zoneOrNone(x.from) + ' to ' + _zoneOrNone(x.to); }, 'moves') +
            _tsList('Parts that also reach another zone', v.newCrossings, function (x) { return _pidLink(x.pid) + ': in ' + _zoneOrNone(x.zoneId) + ', also reaches ' + x.also.map(_zoneLink).join(', '); }, 'cross') +
            _tsList('Parts that no longer cross into another zone', v.crossingsGone, function (x) { return _pidLink(x.pid) + ': in ' + _zoneOrNone(x.zoneId) + ', does not reach ' + x.gone.map(_zoneLink).join(', ') + ' (only its box did)'; }, 'gone') +
            _tsList('Parts newly inside a risk volume', v.riskAdded, function (x) { return _pidLink(x.pid) + ' in ' + _volName(x.volumeId); }, 'radd') +
            _tsList('Parts no longer inside a risk volume', v.riskRemoved, function (x) { return _pidLink(x.pid) + ' out of ' + _volName(x.volumeId) + ': its box reaches in, its surface does not'; }, 'rrem') +
            _tsList('Parts at a zone edge (counted as inside)', v.boundary, function (b) { return _pidLink(b.pid) + ' at the edge of ' + b.zoneIds.map(_zoneLink).join(', '); }, 'edge') +
            _tsList('Parts at a risk volume edge (counted as inside)', v.riskBoundary, function (x) { return _pidLink(x.pid) + ' at the edge of ' + _volName(x.volumeId); }, 'redge');
        var onBox = (v.zonesOnBox || []).filter(function (id) { return v.needs.zones.indexOf(id) < 0; }), rOnBox = (v.risksOnBox || []).filter(function (id) { return v.needs.risks.indexOf(id) < 0; });
        if (onBox.length || rOnBox.length) out += '<div style="font-size:12px;margin-top:4px;" data-cad-ts-onbox>Stay on boxes (made from parts with no exact shape on this computer): ' + onBox.map(_zoneLink).concat(rOnBox.map(_volName)).join(', ') + '.</div>';
        out += '<button data-cad-act="ts-accept" style="' + BTN + 'margin-top:6px;"' + (pend ? ' disabled' : '') + '>' + (v.changes ? 'Accept the true shapes (' + v.changes + ' change' + (v.changes === 1 ? '' : 's') + ')' : 'Accept the true shapes') + '</button>' +
            (pend ? '<div style="font-size:12px;">You can accept once every zone and risk volume is checked.</div>' : '');
        return out + '</div>';
    }
    function _acceptTrueShape() {
        var E = _engine(); if (!E || !E.acceptTrueShape) return;
        var by = _needWho(); if (!by) return;
        var r = E.acceptTrueShape(state.cadId, by);
        if (!r.ok) { _msg(_esc(r.err), 'error'); return; }
        _msg('True shapes accepted by ' + _esc(by) + ': zones and risk volumes now use the parts\' real surfaces.');
        state.tsReview = null; _renderPanels();
    }
    var _tsTick = 0;
    function _onTrueShape(s) {
        if (!s || s.cadId !== state.cadId || !document.getElementById('cad-contain')) return;
        if (s.phase === 'working' || s.phase === 'reading') {
            var el = document.querySelector('[data-cad-ts-status]'), now = Date.now();
            if (el && now - _tsTick > 250) { _tsTick = now; el.textContent = 'Checking each part\'s real surface against the zones and risk volumes: ' + Math.floor((s.frac || 0) * 100) + '% done.'; }
            return;
        }
        state.tsReview = null;
        if (s.phase === 'done' && s.updated && _engine() && _engine().trueShapeAccepted && _engine().trueShapeAccepted(state.cadId)) _renderPanels();
        else _renderContainment();
    }

    // ---- Containment: which zone holds each part, and the equipment placement it implies
    function _renderContainment() {
        var E = _engine(); if (!E) { _panel('cad-contain', 'Containment', _noEngine()); return; }
        if (!_model()) { _panel('cad-contain', 'Containment', _noModel()); return; }
        var c = E.containment(state.cadId);
        var zones = Object.keys(c.byZone).sort(function (a, b) { return String(_zoneLabel(a)).localeCompare(String(_zoneLabel(b)), 'en', { numeric: true }); });
        var sel = state.lastSel && state.lastSel.pids && state.lastSel.pids[0];
        var selLine = '';
        if (sel) {
            var rec = null; for (var ri = 0; ri < c.parts.length; ri++) if (c.parts[ri].pid === sel) { rec = c.parts[ri]; break; }
            selLine = '<div style="font-size:12px;margin-bottom:6px;" data-cad-sel-zone>Selected: ' + _pidLink(sel) + ' is ' + (rec && rec.zoneId ? 'in ' + _zoneLink(rec.zoneId) + (rec.ambiguousWith ? ' (also inside ' + rec.ambiguousWith.map(_zoneLink).join(', ') + ' at the same depth)' : '') : (c.envelopes.indexOf(sel) >= 0 ? 'part of a zone envelope' : 'outside every zone')) + (c.straddling.some(function (s) { return s.pid === sel; }) ? ', and crosses a zone boundary' : '') + (rec && rec.boundary ? ', and is at the edge of ' + rec.boundary.map(_zoneLink).join(', ') : '') + (rec && rec.how === 'box' && c.how !== 'box' ? ' (worked out from boxes)' : '') + '.</div>';
        }
        var body = _trueShapeHtml(c) + selLine + '<div style="font-size:12px;margin-bottom:4px;">' + c.parts.filter(function (r) { return r.zoneId; }).length + ' parts in zones · ' + c.outside.length + ' outside every zone · ' + c.straddling.length + ' crossing a boundary · ' + c.ambiguous.length + ' ambiguous' + (c.estimated.length ? ' · ' + c.estimated.length + ' still being read' : '') + '</div>' +
            (c.estimated.length ? '<div style="font-size:12px;margin-bottom:4px;" data-cad-estimated>' + c.estimated.length + ' part' + (c.estimated.length === 1 ? '\'s size is' : 's\' sizes are') + ' still being read from the CAD file. They are left out of zones, risk volumes and placement until their true size is known.</div>' : '') +
            (zones.length ? zones.map(function (zid) { return '<div style="font-size:12px;">' + _zoneLink(zid) + ': ' + c.byZone[zid].length + ' part' + (c.byZone[zid].length === 1 ? '' : 's') + '</div>'; }).join('') : '<div style="' + MUTED + '">No zone with a volume holds any part. Import a zone list with boxes, or define zones from parts.</div>') +
            (c.straddling.length ? '<details style="margin-top:4px;"><summary style="font-size:12px;cursor:pointer;">Crossing a boundary</summary>' + _cap(c.straddling, function (s) { return '<div>' + _pidLink(s.pid) + '</div>'; }, 'straddling') + '</details>' : '') +
            (c.outside.length ? '<details style="margin-top:4px;"><summary style="font-size:12px;cursor:pointer;">Outside every zone</summary>' + _cap(c.outside, function (p) { return '<div>' + _pidLink(p) + '</div>'; }, 'outside') + '</details>' : '') +
            (c.zoneIssues.length ? '<div style="font-size:12px;color:var(--color-danger,#8E2A2A);margin-top:4px;">' + c.zoneIssues.map(function (i) { return _esc(i.text); }).join('<br>') + '</div>' : '');
        var plan = E.applyContainment(state.cadId);
        body += '<div style="margin-top:8px;border-top:1px solid var(--color-border-hair);padding-top:6px;" data-cad-placement><b style="font-size:12px;">Equipment placement from CAD</b>' +
            (plan.assign.length ? plan.assign.map(function (a) { return '<div style="font-size:12px;">' + _esc(_sysName(a.sysId)) + ': ' + (a.fromZoneId ? _esc(_zoneLabel(a.fromZoneId)) + ' to ' : 'into ') + _zoneLink(a.toZoneId) + '</div>'; }).join('') +
                '<button data-cad-act="place" style="' + BTN + 'margin-top:4px;">Place ' + plan.assign.length + ' item' + (plan.assign.length === 1 ? '' : 's') + ' in zones</button>' : '<div style="' + MUTED + '">' + (plan.unchanged.length ? 'Every linked item is already in its zone.' : 'Nothing to place: link parts to equipment first.') + '</div>') +
            (plan.conflicts.length ? '<div style="font-size:12px;color:var(--color-danger,#8E2A2A);">' + plan.conflicts.map(function (x) { return _esc(_sysName(x.sysId)) + ' has parts in ' + x.zoneIds.map(_zoneLabel).map(_esc).join(' and ') + ': not placed.'; }).join('<br>') + '</div>' : '') +
            (plan.waiting.length ? '<div style="font-size:12px;">' + plan.waiting.map(function (x) { return _esc(_sysName(x.sysId)); }).join(', ') + ': waiting for the size of ' + (plan.waiting.length === 1 ? 'its' : 'their') + ' linked parts to be read.</div>' : '') +
            (plan.notContained.length ? '<div style="' + MUTED + '">' + plan.notContained.map(function (x) { return _esc(_sysName(x.sysId)); }).join(', ') + ': linked, but no part is inside a zone.</div>' : '') + '</div>';
        _panel('cad-contain', 'Containment', body, _rule('containment'));
    }
    function _place() {
        var E = _engine(); if (!E) return;
        var by = _needWho(); if (!by) return;
        var r = E.applyContainment(state.cadId, { apply: true, by: by });
        _msg('Placed ' + r.assign.length + ' equipment item' + (r.assign.length === 1 ? '' : 's') + ' in zones from the CAD model.');
        _renderContainment(); _renderIndependence();
    }

    // ---- Independence: Waqas's AND-gate rule against zones and risk volumes
    function _renderIndependence() {
        var E = _engine(); if (!E) { _panel('cad-indep', 'Independence', _noEngine()); return; }
        var flags = E.independenceFlags({ cadId: state.cadId });
        state.flags = flags;
        var v = flags.filter(function (f) { return f.severity === 'violation'; }).length;
        var body = '<div style="font-size:12px;margin-bottom:4px;" data-cad-indep-summary>' + v + ' violation' + (v === 1 ? '' : 's') + ' · ' + (flags.length - v) + ' to check</div>' +
            (flags.length ? flags.map(function (f, i) {
                var col = f.severity === 'violation' ? 'var(--color-danger,#8E2A2A)' : 'var(--color-warning,#9a6700)';
                return '<div data-cad-flag="' + i + '" style="font-size:12px;padding:4px 6px;margin:3px 0;border-left:3px solid ' + col + ';cursor:pointer;background:var(--color-surface-2,#f5f6f8);border-radius:4px;" title="Show in 3D">' +
                    '<b style="color:' + col + ';">' + (f.severity === 'violation' ? 'Violation' : 'To check') + '</b> ' + _esc(f.text) + '</div>';
            }).join('') : '<div style="' + MUTED + '">No finding. Findings need equipment placed in zones (or linked parts inside a risk volume) under the inputs of an AND gate.</div>');
        _panel('cad-indep', 'Independence', body, _rule('independence'));
    }
    function _showFlag(i) {
        var f = (state.flags || [])[i]; if (!f || !state.viewer) return;
        if (f.volumeId) state.viewer.highlightVolume(f.volumeId);
        else if (f.zoneId) state.viewer.highlightZone(f.zoneId);
        var pids = f.parts.map(function (p) { return p.pid; });
        if (pids.length) state.viewer.highlightParts(pids);
        if (f.zoneId) _onZone(f.zoneId, true); else if (f.volumeId) _onVolume(f.volumeId, true);
    }

    // ---- Impact: what a compromised zone or a particular risk reaches through the fault trees
    function _impactHtml(im, head) {
        if (!im) return '<div style="' + MUTED + '">Not found.</div>';
        var errs = (im.errors || []).map(function (e) { return '<div style="font-size:12px;color:var(--color-danger,#8E2A2A);">' + _esc(e.text) + '</div>'; }).join('');
        var reached = im.trees.filter(function (t) { return t.reached; });
        var conds = im.conditions.length ? '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:4px;"><tr style="text-align:left;' + MUTED + '"><th style="padding:2px 6px;">Failure condition</th><th style="padding:2px 6px;">Severity</th><th style="padding:2px 6px;">Trees</th></tr>' + im.conditions.map(function (c) {
                return '<tr style="border-top:1px solid var(--color-border-hair);"><td style="padding:3px 6px;"><b>' + _esc(c.fcId || c.id) + '</b> ' + _esc(c.desc) + '</td><td style="padding:3px 6px;">' + _sev(c.severity) + '</td><td style="padding:3px 6px;">' + c.trees.length + '</td></tr>';
            }).join('') + '</table>' : '<div style="' + MUTED + '">No failure condition is reached by this event alone.</div>';
        // timebox 48: a refused or unevaluated result never reads as "no effect"
        if (im.notEvaluated) { var CZ = window.SLCadZonal; return head + (CZ && CZ.notEvaluatedHtml ? CZ.notEvaluatedHtml(im.notEvaluated) : '<div data-not-evaluated>Not evaluated: ' + _esc(im.notEvaluated) + '</div>'); }
        var nmNote = im.nonMonotone ? '<div data-cad-nonmono style="font-size:12px;font-weight:600;">Fault tree logic: non-monotone tree: worst case over subsets used</div>' : '';
        return head + errs + nmNote +
            '<div style="font-size:12px;margin:4px 0;" data-cad-impact-summary>Worst: ' + (im.worst ? _sev(im.worst) : 'none') + ' · ' + im.equipment.length + ' equipment item' + (im.equipment.length === 1 ? '' : 's') + ' · ' + reached.length + ' of ' + im.trees.length + ' fault trees reached</div>' +
            (im.equipment.length ? '<div style="font-size:12px;">Equipment: ' + im.equipment.map(function (e) { return _esc(e.name); }).join(', ') + '</div>' : '') +
            conds +
            (reached.length ? '<div style="font-size:12px;margin-top:4px;">Fault trees reached: ' + reached.map(function (t) { return _esc(t.name); }).join(', ') + '</div>' : '') +
            (im.systems.length ? '<div style="font-size:12px;margin-top:2px;">Systems: ' + im.systems.map(function (s) { return _esc(s.name); }).join(', ') + '</div>' : '') +
            (im.functions.length ? '<div style="font-size:12px;margin-top:2px;">Functions: ' + im.functions.map(function (f) { return _esc(f.name); }).join(', ') + '</div>' : '') +
            (im.coverage && im.coverage.equipmentWithoutEvents.length ? '<div style="' + MUTED + 'margin-top:2px;">' + im.coverage.equipmentWithoutEvents.map(_sysName).map(_esc).join(', ') + ': no basic event declares this equipment, so its fault tree effect is not counted.</div>' : '');
    }
    // 15 Oct 2026 (p3-zones): the Sys Lab exchange (zonal_exchange.js): its panel, and the Sys Lab functions a zone or a risk reaches
    function _sysLab() { if (window.SLZonalExchange) { try { window.SLZonalExchange.renderPanel(); } catch (e) { try { console.warn('Sys Lab exchange panel', e); } catch (_) {} } } }
    function _sysLabReach(o) { try { return window.SLZonalExchange ? window.SLZonalExchange.reachHtml(o, state.cadId) : ''; } catch (_) { return ''; } }
    function _onZone(zoneId, quiet) {
        var E = _engine(); if (!E) { _panel('cad-impact', 'Impact', _noEngine()); return; }
        state.focus = { zoneId: zoneId };
        var im = E.zoneImpact(zoneId);
        _panel('cad-impact', 'Impact: zone ' + _zoneLabel(zoneId), _impactHtml(im, '<div style="' + MUTED + '">Everything placed in this zone and its sub-zones fails together.</div>') + _sysLabReach({ zoneId: zoneId }), _rule('impact'));
        if (!quiet && state.viewer) { try { var c = E.containment(state.cadId); var pids = c.byZone[zoneId] || []; if (pids.length) state.viewer.select(pids); } catch (_) {} }
    }
    function _onVolume(volId, quiet) {
        var E = _engine(); if (!E) { _panel('cad-impact', 'Impact', _noEngine()); return; }
        state.focus = { volumeId: volId };
        var inside = E.partsInVolume(volId, state.cadId);
        var im = E.riskImpact(volId, { cadId: state.cadId });
        var v = E.riskVolume(volId);
        var head = '<div style="font-size:12px;">' + inside.length + ' part' + (inside.length === 1 ? '' : 's') + ' inside: ' + inside.slice(0, 40).map(function (p) { return _pidLink(p.pid) + (p.how === 'box' ? ' <span style="' + MUTED + '">(partly)</span>' : ''); }).join(', ') + (inside.length > 40 ? ' and ' + (inside.length - 40) + ' more' : '') + '</div>' +
            (im && im.unlinkedParts && im.unlinkedParts.length ? '<div style="' + MUTED + '">' + im.unlinkedParts.length + ' of them are not linked to equipment, so they are not in the fault tree result.</div>' : '');
        if (!quiet && state.viewer && inside.length) state.viewer.select(inside.map(function (p) { return p.pid; }));
        _panel('cad-impact', 'Impact: ' + ((v && v.label) || volId), _impactHtml(im, head) + _sysLabReach({ volumeId: volId }), _rule('riskVolume'));
    }

    // ---- Revision reviews: what a new CAD revision changed, for the engineer to sign off
    function _renderReviews() {
        var E = _engine(); var el = document.getElementById('cad-reviews'); if (!el) return;
        var list = E && typeof E.openReviews === 'function' ? E.openReviews() : [];
        el.style.display = list.length ? 'block' : 'none';
        if (!list.length) { el.innerHTML = ''; return; }
        _panel('cad-reviews', 'Revision review', list.map(function (r) {
            return '<div style="font-size:12px;margin:4px 0;"><b>Revision ' + _esc(r.toRevision || r.toCadId) + ' replaces ' + _esc(r.fromRevision || r.fromCadId) + '</b>: ' + r.counts.added + ' added, ' + r.counts.removed + ' removed, ' + r.counts.moved + ' moved, ' + r.counts.resized + ' resized, ' + r.counts.renamed + ' renamed (imported by ' + _esc(r.by) + ')</div>' +
                r.items.map(function (it) {
                    return '<div style="display:flex;gap:8px;align-items:center;font-size:12px;padding:2px 0;' + (it.status === 'reviewed' ? 'opacity:.55;' : '') + '"><span style="min-width:80px;' + MUTED + '">' + _esc(it.kind) + '</span><span style="flex:1;">' + _esc(it.label) + ': ' + _esc(it.reason) + '</span>' +
                        (it.status === 'reviewed' ? '<span>reviewed by ' + _esc(it.by) + '</span>' : '<button data-cad-act="reviewed" data-rev="' + _esc(r.id) + '" data-kind="' + _esc(it.kind) + '" data-ref="' + _esc(it.ref) + '" style="' + BTN + '">Mark reviewed</button>') + '</div>';
                }).join('');
        }).join(''));
    }
    function _onSelect(ev) { state.lastSel = ev; _renderContainment(); }
    // The panels below the viewer. For a very large model (its part list kept on this computer)
    // each panel reads every part, so each is drawn in a task of its own when the page is idle:
    // the view answers the mouse in between instead of waiting for all of them at once. A newer
    // call supersedes panels an older one has not drawn yet.
    var _panelGen = 0;
    function _idle(fn) { if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 250 }); else setTimeout(fn, 0); }
    function _renderPanels() {
        var TR = (window.SLCadImport && SLCadImport._trace) || function () {};
        var steps = [
            function () { _renderMatching(); TR('panel matching'); },
            function () { _renderContainment(); TR('panel containment'); },
            function () { _renderIndependence(); TR('panel independence'); },
            function () { _renderReviews(); TR('panel reviews'); },
            function () { if (window.SLPraPanel) { try { window.SLPraPanel.render(); } catch (e) { try { console.warn('particular risks panel', e); } catch (_) {} } } },
            function () { _sysLab(); TR('panel sys lab exchange'); },
            function () { if (state.focus && state.focus.zoneId) _onZone(state.focus.zoneId, true); else if (state.focus && state.focus.volumeId) _onVolume(state.focus.volumeId, true); else _panel('cad-impact', 'Impact', _engine() ? '<div style="font-size:12px;">Click a zone or a PRA volume (in the viewer\'s lists, or a zone link here) to see what it reaches through the fault trees.</div>' : _noEngine()); TR('page: panels drawn (all)'); }
        ];
        var gen = ++_panelGen, mdl = _model();
        if (!(mdl && mdl.partStore === 'local')) { steps.forEach(function (s) { s(); }); return; }
        (function next(i) { if (gen !== _panelGen || i >= steps.length) return; steps[i](); _idle(function () { next(i + 1); }); })(0);
    }

    // ---- a ZSA row's zone, from the Zonal Safety table: show it in 3D
    function _zoneFromText(t) {
        t = String(t || '').trim().toLowerCase(); if (!t) return null;
        var Z = window.ZONES; var all = Z && Z.all ? Z.all() : (_pc().zones || []);
        return (all || []).find(function (z) { return z && (String(z.id).toLowerCase() === t || (z.code && String(z.code).toLowerCase() === t) || (z.name && String(z.name).toLowerCase() === t) || (((z.code ? z.code + ' ' : '') + (z.name || '')).trim().toLowerCase() === t)); }) || null;
    }
    function _decorateZsa() {
        var body = document.getElementById('zsa-body'); if (!body || !_models().length) return;
        Array.prototype.forEach.call(body.querySelectorAll('tr'), function (tr) {
            var td = tr.children[1]; if (!td || td.querySelector('.cad-zsa-3d')) return;
            var z = _zoneFromText(td.textContent); if (!z || !z.volume) return;
            var b = document.createElement('button'); b.type = 'button'; b.className = 'cad-zsa-3d'; b.setAttribute('data-cad-show-zone', z.id);
            b.title = 'Show zone ' + (z.code || z.name || z.id) + ' in the CAD model'; b.textContent = '3D';
            b.style.cssText = 'margin-left:6px;font-size:10.5px;padding:0 6px;height:18px;border:1px solid #007AFF;border-radius:4px;background:transparent;background-image:none;color:#007AFF;cursor:pointer;box-shadow:none;transform:none;';
            td.appendChild(b);
        });
    }
    function showZone(zoneId) {
        state.pendingZone = zoneId;
        try { if (typeof window.switchTab === 'function') window.switchTab('cad'); } catch (_) {}
        _applyPending();
    }
    function _applyPending() {
        var v = state.viewer; if (!v || !state.pendingZone) return;
        if (v.entry && v.order && v.order.length) { var z = state.pendingZone; state.pendingZone = null; v.highlightZone(z); _onZone(z, true); }
    }
    document.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('[data-cad-show-zone]') : null;
        if (b) { e.preventDefault(); e.stopPropagation(); showZone(b.getAttribute('data-cad-show-zone')); }
    }, true);
    (function watchZsa() {
        var tries = 0, t = setInterval(function () {
            var body = document.getElementById('zsa-body');
            if (body && typeof MutationObserver === 'function') { clearInterval(t); new MutationObserver(function () { _decorateZsa(); }).observe(body, { childList: true }); _decorateZsa(); }
            else if (++tries > 60) clearInterval(t);
        }, 500);
    })();

    // ---------------------------------------------------------------- render
    function _renderRevisions() {
        var host = document.getElementById('cad-revs'); if (!host) return;
        var ms = _models();
        if (!ms.length) { host.innerHTML = '<div style="padding:12px;font-size:12.5px;color:var(--color-text-primary);">No CAD model yet. Import a STEP file (AP203, AP214 or AP242) exported from any CAD tool, or an IGES file.</div>'; return; }
        var cache = {};
        host.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr style="text-align:left;color:var(--color-text-tertiary,#7a828f);">' +
            '<th style="padding:4px 8px;">File</th><th style="padding:4px 8px;">Revision</th><th style="padding:4px 8px;">Imported</th><th style="padding:4px 8px;">Parts</th><th style="padding:4px 8px;">Fingerprint</th><th style="padding:4px 8px;">On this computer</th><th></th></tr></thead><tbody>' +
            ms.slice().reverse().map(function (m) {
                var cur = m.id === state.cadId;
                return '<tr style="border-top:1px solid var(--color-border-hair);' + (cur ? 'background:rgba(26,110,242,.08);' : '') + '">' +
                    '<td style="padding:4px 8px;">' + _esc(m.fileName) + '</td><td style="padding:4px 8px;">' + _esc(m.revision) + '</td>' +
                    '<td style="padding:4px 8px;">' + _esc(String(m.importedAt || '').slice(0, 16).replace('T', ' ')) + '</td><td style="padding:4px 8px;">' + (m.parts ? _partCount(m) : 0) + '</td>' +
                    '<td style="padding:4px 8px;font-family:var(--font-mono,monospace);font-size:11px;" title="sha256 ' + _esc(m.sha256) + '">' + _esc(String(m.sha256 || '').slice(0, 12)) + '</td>' +
                    '<td style="padding:4px 8px;" data-cad-cached="' + _esc(m.sha256) + '">...</td>' +
                    '<td style="padding:4px 8px;text-align:right;"><button onclick="cadViewRevision(\'' + _esc(m.id) + '\')" style="font-size:11.5px;padding:2px 9px;border:1px solid #007AFF;border-radius:5px;background:' + (cur ? '#007AFF;color:#fff' : 'transparent;color:#007AFF') + ';cursor:pointer;">' + (cur ? 'Viewing' : 'View') + '</button></td></tr>';
            }).join('') + '</tbody></table>';
        var I = window.SLCadImport;
        ms.forEach(function (m) {
            if (cache[m.sha256]) return; cache[m.sha256] = 1;
            I.cacheHas(m.sha256).catch(function () { return false; }).then(function (yes) {
                Array.prototype.forEach.call(host.querySelectorAll('[data-cad-cached="' + m.sha256 + '"]'), function (td) { td.textContent = yes ? 'Yes' : (window.SLCadBundled && window.SLCadBundled[m.sha256]) ? 'Yes, it comes with the demo' : 'No, re-open the file to view'; });
            });
        });
    }
    function _render() {
        var host = document.getElementById('view-cad'); if (!host) return;
        if (!document.getElementById('cad-page')) {
            var wrap = document.createElement('div'); wrap.id = 'cad-page'; wrap.style.cssText = 'margin:0 auto;padding:16px 8px;';
            wrap.innerHTML =
                '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
                  '<h2 style="font-size:20px;font-weight:700;color:var(--color-text-primary);margin:0;">CAD Model</h2>' +
                  '<span style="font-size:12px;color:#55555C;">view only · move through the aircraft, link parts to zones</span>' +
                  '<span style="margin-left:auto;display:flex;gap:8px;">' +
                    '<button id="cad-btn-step" onclick="cadImportStep()" style="font-size:12px;padding:5px 12px;border:1px solid #007AFF;border-radius:6px;background:#007AFF;color:#fff;cursor:pointer;" title="A STEP file from any CAD tool (AP203, AP214, AP242), or IGES">Import CAD (STEP, IGES)</button>' +
                    '<button id="cad-btn-zones" onclick="cadImportZones()" style="font-size:12px;padding:5px 12px;border:1px solid #007AFF;border-radius:6px;background:transparent;color:#007AFF;cursor:pointer;" title="A CSV or Excel list: code, name, parent code and the box xMin yMin zMin xMax yMax zMax (mm, or a unit column)">Import zone list</button>' +
                  '</span>' +
                '</div>' +
                '<div style="font-size:12px;color:#55555C;margin:6px 0 8px;">STEP and IGES files are read on this computer. The geometry and the file stay in this browser on this computer and are never uploaded; the project keeps only the part names, part numbers and positions, and what the team shares about them (saved views, notes).</div>' +
                '<div style="color:#55555C;">' + ((window.SLCadImport && window.SLCadImport.exportGuideHtml) ? window.SLCadImport.exportGuideHtml() : '') + '</div>' +
                '<div id="cad-progress" style="display:none;align-items:center;gap:10px;margin:6px 0;font-size:12px;"><span data-lbl style="min-width:260px;"></span><div style="flex:1;height:6px;border-radius:3px;background:var(--color-surface-2,#eef1f6);overflow:hidden;"><div data-bar style="height:100%;width:0;background:#007AFF;transition:width .2s;"></div></div><button onclick="cadCancelImport()" style="font-size:11.5px;padding:2px 9px;border:1px solid var(--color-border-hair);border-radius:5px;background:transparent;cursor:pointer;color:var(--color-text-primary);">Cancel</button></div>' +
                '<div id="cad-msg" style="display:none;font-size:12.5px;margin:6px 0;padding:8px 10px;border:1px solid var(--color-border-hair);border-radius:8px;"></div>' +
                '<div id="cad-revs" style="border:1px solid var(--color-border-hair);border-radius:8px;overflow:auto;max-height:180px;margin-bottom:10px;"></div>' +
                '<div id="cad-viewer-host"></div>' +
                '<div id="cad-reviews" style="display:none;margin-top:10px;border:1px solid var(--color-border-hair);border-radius:8px;padding:10px;max-height:260px;overflow:auto;"></div>' +
                '<div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap;align-items:flex-start;">' +
                  '<div id="cad-match" style="flex:1 1 420px;min-width:300px;border:1px solid var(--color-border-hair);border-radius:8px;padding:10px;max-height:420px;overflow:auto;"></div>' +
                  '<div id="cad-contain" style="flex:1 1 300px;min-width:260px;border:1px solid var(--color-border-hair);border-radius:8px;padding:10px;max-height:420px;overflow:auto;"></div>' +
                '</div>' +
                '<div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap;align-items:flex-start;">' +
                  '<div id="cad-indep" style="flex:1 1 420px;min-width:300px;border:1px solid var(--color-border-hair);border-radius:8px;padding:10px;max-height:420px;overflow:auto;"></div>' +
                  '<div id="cad-impact" style="flex:1 1 420px;min-width:300px;border:1px solid var(--color-border-hair);border-radius:8px;padding:10px;max-height:420px;overflow:auto;"></div>' +
                '</div>' +
                '<div id="cad-pra" style="margin-top:10px;border:1px solid var(--color-border-hair);border-radius:8px;padding:10px;max-height:560px;overflow:auto;"></div>';
            host.appendChild(wrap);
            wrap.addEventListener('click', function (e) {
                var z = e.target.closest('[data-cad-zone]'); if (z) { e.preventDefault(); if (state.viewer) state.viewer.highlightZone(z.getAttribute('data-cad-zone')); _onZone(z.getAttribute('data-cad-zone'), true); return; }
                var p = e.target.closest('[data-cad-pid]'); if (p) { e.preventDefault(); if (state.viewer) state.viewer.highlightParts([p.getAttribute('data-cad-pid')]); return; }
                var f = e.target.closest('[data-cad-flag]'); if (f) { _showFlag(+f.getAttribute('data-cad-flag')); return; }
                var a = e.target.closest('[data-cad-act]'); if (!a) return;
                var act = a.getAttribute('data-cad-act');
                if (act === 'page') _turnPage(a.getAttribute('data-key'), +a.getAttribute('data-dir'));
                else if (act === 'ts-accept') _acceptTrueShape();
                else if (act === 'place') _place();
                else if (act === 'reviewed') { var by = _needWho(); if (!by) return; var E = _engine(); var r = E.closeReviewItem(a.getAttribute('data-rev'), a.getAttribute('data-kind'), a.getAttribute('data-ref'), by); if (r && r.ok === false) _msg(_esc(r.err), 'error'); _renderReviews(); }
                else _linkAction(a);
            });
            wrap.addEventListener('input', function (e) { if (e.target && e.target.id === 'cad-by') state.by = e.target.value; });
        }
        _renderRevisions();
        if (window.SLCadTrueShape && !state.tsUnsub) state.tsUnsub = window.SLCadTrueShape.onState(_onTrueShape);
        if (!state.viewer && window.SLCadViewer) {
            // 15 Oct 2026: the viewer takes the shared canvas height (--sl-canvas-h in safety_lab.css, 680px on a 900px window) like every diagram.
            state.viewer = window.SLCadViewer.mount(document.getElementById('cad-viewer-host'), { height: 'var(--sl-canvas-h)', onZone: _onZone, onVolume: _onVolume, who: _who, onReview: function () { _renderReviews(); }, onShared: function () { try { if (typeof window.scheduleAutosave === 'function') window.scheduleAutosave(); } catch (_) {} } });
            state.unsub = state.viewer.onSelect(_onSelect);
        }
        var ms = _models();
        if (!state.cadId || !ms.some(function (m) { return m.id === state.cadId; })) state.cadId = ms.length ? ms[ms.length - 1].id : null;
        _renderPanels();
        if (state.viewer) {
            if (state.cadId && (!state.viewer.entry || state.viewer.entry.id !== state.cadId)) state.viewer.loadModel(state.cadId).then(_applyPending, function (e) { _msg('Could not open the CAD model: ' + _esc(e && e.message || e), 'error'); });
            else { state.viewer.refreshOverlays(); _applyPending(); }
        }
    }
    window._renderCadPage = _render;

    // ---------------------------------------------------------------- page registration
    function _anchorView() { return document.getElementById('view-zonal') || document.getElementById('view-zsa') || document.querySelector('[id^="view-"]'); }
    function _ensurePage() {
        if (document.getElementById('view-cad')) return true;
        var av = _anchorView(); if (!av || !av.parentNode) return false;
        var v = document.createElement('div'); v.id = 'view-cad'; v.style.display = 'none';
        av.parentNode.insertBefore(v, av.nextSibling);
        return true;
    }
    (function wrapNav() {
        if (typeof window.switchTab !== 'function' || window.switchTab._cadWrapped) return;
        var orig = window.switchTab;
        var wrapped = function (tabId) {
            if (tabId === 'cad') _ensurePage();
            var r = orig.apply(this, arguments);
            try {
                var v = document.getElementById('view-cad'); if (v) v.style.display = (tabId === 'cad') ? 'block' : 'none';
                if (tabId === 'cad') _render();
            } catch (e) { try { console.warn('CAD page:', e); } catch (_) {} }
            return r;
        };
        Object.keys(orig).forEach(function (k) { try { wrapped[k] = orig[k]; } catch (_) {} });
        wrapped._cadWrapped = true; window.switchTab = wrapped;
    })();
    function _ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
    _ready(function () { var tries = 40; var t = setInterval(function () { if (_ensurePage() || --tries <= 0) clearInterval(t); }, 250); });

    window.SLCadPage = { VERSION: VERSION, render: _render, state: state, importFile: cadImportFile, importZoneFile: cadImportZoneFile, showZone: showZone, renderPanels: _renderPanels, zoneFromText: _zoneFromText };
})();
