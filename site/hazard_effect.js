// hazard_effect.js (SLHazardEffect v1.0, 25 Dec 2026): what a particular risk or a zonal hazard takes away, in the FHA's own words.
//
// Waqas, 24 Dec 2026: "we should be identifying the functions that will be impacted by the particular risk or zonal hazards
// or asking questions where the information is not there"; "have pre-fed phrases associated with loss of functionality being
// borrowed from the FHAs and their respective severities"; "identifying which zones are being impacted".
//
// The chain, every step read from the project and nothing guessed:
//   part hit (CAD) -> the job it does (a member of a group on the Interdependence and MAC pages, "LH elevator" of "Elevator
//   surfaces") -> the state of the group (all lost, or partly lost, by the pattern the group is built to) -> the FHA line that
//   state is linked to (its words, its severity) -> the aircraft failure condition a MAC rule says the lost states cause.
//   A fault tree whose basic events are tied to items (realizedByItemId) is read as well: the top events those items alone reach.
//
// THE ONE LINK THE PROJECT MAY NOT HOLD is which part does which job. It is kept in projectConfig.hazardJobs:
//   { byUnit: { <designator | 'run:' + run>: { jobs: ['ASM-1.1', 'ASM-9.1@2'], by, at, src } } }
//   'ASM-9.1@2': the job is done by separate channels, any one of them enough, and this part is in channel 2. No '@': channel 1.
//   A job is lost when every one of its channels has lost a part (any part of a channel lost takes the channel: cautious).
//   jobs: [] means a person said it does no job the FHA names. No record: matched by its exact name, or it is asked, once.
//
// WHAT IS NOT KNOWN STAYS NOT KNOWN: a hit part with no link goes to `unknown`. A caller that gives a verdict (within the AC
// 20-128A limit) must refuse a pass while `unknown` is not empty; a fail stands, because more parts can only add to it.
(function (root) {
    'use strict';
    var VERSION = '1.0';
    // a tree is named by its page, and a tree and its verification copy are one
    function _treeName(id) { var L = typeof ftaPages !== 'undefined' && Array.isArray(ftaPages) ? ftaPages : [], p = L.filter(function (x) { return x && x.id === id; })[0]; return (p ? String(p.name || 'without a name') : String(id)).replace(/\s*\(Verification\)\s*$/, '').replace(/\s*[\u2014\u2013]\s*/g, ', '); }
    function _g(n) { try { if (root.SLEnv && root.SLEnv.get) { var v = root.SLEnv.get(n); if (v !== undefined) return v; } } catch (_) {} return root[n]; }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function _s(x) { return String(x == null ? '' : x).trim(); }
    function _pc() { return _g('projectConfig') || {}; }
    var SEV = ['No Safety Effect', 'Negligible', 'Minor', 'Major', 'Hazardous', 'Catastrophic'];
    function sevRank(s) { return SEV.indexOf(_s(s)); }
    // units lost -> state of the group, for the patterns of apx_mac.js (O: works, D: partly lost, F: all lost)
    var MAP = { single: ['O', 'F'], backup: ['O', 'O', 'F'], shared: ['O', 'D', 'F'], lr: ['O', 'D', 'F'], pairs: ['O', 'D', 'F'], triple: ['O', 'O', 'D', 'F'] };

    // ---- the groups and their members, with the FHA lines they are linked to -------------------------------------------
    var _memo = null;
    function _sig() {
        var p = _pc(), a = p.apx || {}, S = _arr(_g('systemsData')), dk = ''; try { dk = root.SLDemoCad && root.SLDemoCad.which ? String(root.SLDemoCad.which()) : ''; } catch (_) {}
        return [dk, _treeSig(), Object.keys(a.build || {}).map(function (k) { return k + _arr(a.build[k] && a.build[k].groups).map(function (g) { return g.id + g.name + g.pattern + _arr(g.units).map(function (u) { return u.id + u.name; }).join(); }).join(); }).join('|'),
            S.map(function (s) { return s.id + _arr(s.fha).map(function (f) { return f.fcId + f.severity + f.fcDesc; }).join(); }).join('|'),
            JSON.stringify(p.hazardJobs || null), _arr(p.macModels).map(function (m) { return m && m.id + JSON.stringify(m.apx && m.apx.sets); }).join('|'),
            _arr(_g('acFhaData')).map(function (f) { return f && f.fcId + f.severity + f.fcDesc; }).join('|'), Object.keys(a.mac || {}).map(function (k) { return JSON.stringify((a.mac[k] || {}).links || null); }).join('|')].join('#');
    }
    // the trees as they stand: their number, their events' items and their links (a changed tree is read again)
    function _treeSig() { var h = 0, n = 0; _arr(_g('ftaPages')).forEach(function (pg) { (function w(x) { if (!x || n > 200000) return; n++; var s = String(x.id) + (x.gateType || '') + (x.realizedByItemId == null ? '' : x.realizedByItemId) + (x.transferOutTo || x.linkedPageId || '') + (x.k || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; _arr(x.children).forEach(w); })(pg && pg.root); h = (h * 31 + JSON.stringify((pg && pg.linkedFhaIds) || '').length) | 0; }); return n + ':' + h; }
    function model() {
        if (_memo && _memo.now) return _memo;   // already checked in this pass of the page
        var sig = _sig(); if (_memo && _memo.sig === sig) return _fresh(_memo);
        var p = _pc(), a = p.apx || {}, S = _arr(_g('systemsData')), groups = [], jobs = {}, links = {};
        Object.keys(a.mac || {}).forEach(function (k) { var L = (a.mac[k] || {}).links || {}; Object.keys(L).forEach(function (x) { if (L[x] && L[x].fcId && !links[x]) links[x] = L[x]; }); });
        Object.keys(a.build || {}).forEach(function (col) {
            var fnId = col.replace(/^fn:/, ''), sys = S.filter(function (s) { return _arr(s.functions).some(function (f) { return _s(f.funcId) === fnId; }); })[0] || null;
            var fn = sys ? _arr(sys.functions).filter(function (f) { return _s(f.funcId) === fnId; })[0] : null;
            _arr(a.build[col] && a.build[col].groups).forEach(function (g) {
                if (!g || !g.id || !MAP[g.pattern]) return;
                var G = { id: g.id, name: _s(g.name), pattern: g.pattern, map: MAP[g.pattern], col: col, fnId: fnId, fnName: fn ? _s(fn.funcName) : fnId, traces: fn ? _arr(fn.traceIds).map(String) : [], sysId: sys ? String(sys.id) : null, sysName: sys ? _s(sys.name) : '', units: [], fc: {} };
                ['F', 'D'].forEach(function (st) { var l = links[col + '#' + g.id + '|' + st]; if (l) G.fc[st] = _sysFc(l.sysId || G.sysId, l.fcId); });
                _arr(g.units).forEach(function (u, i) { var J = { id: String(u.id || g.id + '.' + (i + 1)), name: _s(u.name), side: u.side || '', i: i, group: G }; G.units.push(J); jobs[J.id] = J; });
                groups.push(G);
            });
        });
        // every channel of every job, from the links on record
        // (a demo's own links come with the app, demo_jobs.js; a person's answer on record goes before them)
        var byUnit = Object.assign(_demo(groups), (p.hazardJobs && p.hazardJobs.byUnit) || {}), channels = {}, linked = {};
        Object.keys(byUnit).forEach(function (k) { _arr(byUnit[k] && byUnit[k].jobs).forEach(function (t) { var j = _split(t); (channels[j.id] = channels[j.id] || {})[j.ch] = 1; linked[j.id] = 1; }); });
        // the MAC rules, their combinations read back to group states
        var rules = [];
        _arr(p.macModels).forEach(function (m) {
            if (!m || !m.apx || !_arr(m.apx.sets).length) return;
            var row = _acFc(m.apx.fcId); if (!row) return;
            rules.push({ id: m.id, fc: row, phase: m.phase || '', sets: m.apx.sets.map(function (set) { return _arr(set).map(function (tok) { return _token(tok, groups); }); }) });
        });
        _memo = { sig: sig, groups: groups, jobs: jobs, channels: channels, linked: linked, trees: {}, rules: rules, byUnit: byUnit };
        return _fresh(_memo);
    }
    // the project is compared once per pass: a rotor sweep asks thousands of times and nothing can change in between
    function _fresh(m) { m.now = true; if (typeof setTimeout === 'function') setTimeout(function () { m.now = false; }, 0); return m; }
    function _split(t) { var m = /^(.*?)(?:@(.+))?$/.exec(String(t)); return { id: m[1], ch: m[2] || '1' }; }
    function _worst(rows) { return rows.slice().sort(function (a, b) { return sevRank(b.severity) - sevRank(a.severity); })[0] || null; }
    function _phases(rows, sev) { var o = {}; rows.forEach(function (r) { if (r.severity === sev) _s(r.phases).split(/\s*,\s*/).forEach(function (x) { if (x) o[x] = 1; }); }); return Object.keys(o).join(', '); }
    function _rowOf(rows, extra) { var w = _worst(rows); return w ? Object.assign({ fcId: _s(w.fcId), desc: _s(w.fcDesc || w.desc), severity: w.severity || null, phases: _phases(rows, w.severity), internalId: w.internalId }, extra) : null; }
    function _sysFc(sysId, fcId) { var s = _arr(_g('systemsData')).filter(function (x) { return x && String(x.id) === String(sysId); })[0]; return s ? _rowOf(_arr(s.fha).filter(function (f) { return f && _s(f.fcId) === _s(fcId); }), { level: 'system', sysId: String(s.id), sysName: _s(s.name) }) : null; }
    function _acFc(fcId) { return _rowOf(_arr(_g('acFhaData')).filter(function (f) { return f && _s(f.fcId) === _s(fcId); }), { level: 'aircraft' }); }
    // 'deg:sys-fcs:Elevator surfaces: all lost' -> { group, state }; a token this cannot read makes its combination unread, never met
    function _token(tok, groups) {
        var m = /^deg:([^:]+):(.*)$/.exec(String(tok)); if (!m) return { unread: String(tok) };
        var G = groups.filter(function (g) { return g.sysId === m[1] && m[2].indexOf(g.name + ':') === 0; }).sort(function (a, b) { return b.name.length - a.name.length; })[0];
        if (!G) return { unread: String(tok) };
        var rest = m[2].slice(G.name.length + 1).trim();
        if (/^all lost\b/i.test(rest)) return { g: G.id, st: 'F' };
        if (/^(either|any)\b.*\blost$/i.test(rest)) return { g: G.id, st: 'D' };
        var one = G.units.filter(function (u) { return rest === u.name + ' lost'; })[0];
        return one ? { g: G.id, unit: one.id } : { unread: String(tok) };
    }

    // ---- which part does which job ------------------------------------------------------------------------------------------
    var SYN = [[/\blh\b|\bleft[- ]hand\b/g, 'left'], [/\brh\b|\bright[- ]hand\b/g, 'right'], [/\bpfd\b/g, 'primary flight display'], [/\bcenter\b/g, 'centre']];
    var _nm = {};
    function _norm(n) { n = _s(n); return _nm[n] !== undefined ? _nm[n] : (_nm[n] = _norm1(n)); }
    function _norm1(n) { var t = n.toLowerCase(); SYN.forEach(function (x) { t = t.replace(x[0], x[1]); }); return t.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean).map(function (w) { return w.length > 3 ? w.replace(/s$/, '') : w; }).sort().join(' '); }
    function keyOf(x) { return x.run ? 'run:' + x.run : (_s(x.designator) || _s(x.pid)); }   // every stretch of one line is that line
    function jobsOf(x) {
        var M = model(), k = keyOf(x), r = M.byUnit[k];
        if (r) return { jobs: _arr(r.jobs).filter(function (t) { return M.jobs[_split(t).id]; }), src: r.src || 'engineer', by: r.by || '', known: _arr(r.jobs).every(function (t) { return M.jobs[_split(t).id]; }) };
        // the same words as one member, and only one: the same thing under the same name
        var n = _norm(x.name || ''), hit = n ? Object.keys(M.jobs).filter(function (id) { return _norm(M.jobs[id].name) === n && (!x.sysId || !M.jobs[id].group.sysId || M.jobs[id].group.sysId === x.sysId); }) : [];
        return hit.length === 1 ? { jobs: hit, src: 'name', by: 'the tool (the same name)', known: true } : { jobs: [], src: null, by: '', known: false };
    }
    function setJobs(key, jobs, by, opts) {
        var p = _pc(), M = model(); if (!_s(by)) return { ok: false, err: 'This link needs the name of the engineer.' };
        if (jobs !== null && _arr(jobs).some(function (t) { return !M.jobs[_split(t).id]; })) return { ok: false, err: 'A job on the list is not on the MAC page.' };
        if (!p.hazardJobs || typeof p.hazardJobs !== 'object') p.hazardJobs = { byUnit: {} }; if (!p.hazardJobs.byUnit) p.hazardJobs.byUnit = {};
        if (jobs === null) delete p.hazardJobs.byUnit[key]; else p.hazardJobs.byUnit[key] = { jobs: _arr(jobs).slice(), by: _s(by), at: (opts && opts.at) || new Date().toISOString(), src: (opts && opts.src) || 'engineer' };
        _memo = null; return { ok: true };
    }
    // the jobs a person would pick from for this part: its own system's first, the closest names on top
    function candidates(x) {
        var M = model(), w = _norm(x.name || '').split(' ').filter(Boolean);
        return Object.keys(M.jobs).map(function (id) { var J = M.jobs[id], n = _norm(J.name + ' ' + J.group.name).split(' '), c = w.filter(function (t) { return n.indexOf(t) >= 0; }).length; return { id: id, label: J.group.name + ': ' + J.name, sysName: J.group.sysName, fnName: J.group.fnName, own: J.group.sysId === (x.sysId || null), score: (J.group.sysId === (x.sysId || null) ? 100 : 0) + c }; })
            .sort(function (a, b) { return b.score - a.score || a.label.localeCompare(b.label, undefined, { numeric: true }); });
    }

    // ---- what losing these parts does -------------------------------------------------------------------------------------------
    // tokens(parts): the short form of a hit set, everything the result depends on: channels lost, items, and '?' for a part
    // nobody linked. Two hit sets with the same tokens have the same effect (rotor sweeps rely on it).
    function tokensOf(x) {
        var J = jobsOf(x), out = J.jobs.map(function (t) { var j = _split(t); return j.id + '@' + j.ch; }), it = _itemOf(x);
        if (it) out.push('item:' + it.internalId);
        if (!J.known && !(it && _itemInTree(it))) out.push('?' + keyOf(x));
        return out;
    }
    function tokens(parts) { var o = {}; _arr(parts).forEach(function (x) { tokensOf(x).forEach(function (t) { o[t] = 1; }); }); return Object.keys(o).sort(); }
    function _itemOf(x) { var d = x.run ? '' : _s(x.designator); return d ? _arr(_g('itemsData')).filter(function (i) { return i && _s(i.itemId) === d; })[0] || null : null; }
    var _it = null;
    function _itemInTree(it) {
        var P = _arr(_g('ftaPages')); if (!_it || _it.P !== P || _it.n !== P.length) { _it = { P: P, n: P.length, m: {} }; P.forEach(function (pg) { (function w(n, seen) { if (!n || seen[n.id]) return; seen[n.id] = 1; if (n.type !== 'gate') { if (n.realizedByItemId != null) _it.m[n.realizedByItemId] = 1; return; } _arr(n.children).forEach(function (c) { w(c, seen); }); })(pg && pg.root, {}); }); }
        return !!_it.m[it.internalId];
    }
    function effect(parts) { return effectOfTokens(tokens(parts)); }
    function effectOfTokens(toks) {
        var M = model(), lostCh = {}, unknown = [], items = [], groups = [], conditions = [], seen = {}, reduced = [], unread = [];
        _arr(toks).forEach(function (t) { if (t[0] === '?') { unknown.push(t.slice(1)); return; } if (/^item:/.test(t)) { items.push(t); return; } var j = _split(t); (lostCh[j.id] = lostCh[j.id] || {})[j.ch] = 1; });
        var jobLost = {}, jobHurt = {};
        Object.keys(lostCh).forEach(function (id) { var all = Object.keys(M.channels[id] || { 1: 1 }); if (all.every(function (c) { return lostCh[id][c]; })) jobLost[id] = 1; else jobHurt[id] = { lost: Object.keys(lostCh[id]).length, of: all.length }; });
        var st = {};
        M.groups.forEach(function (g) { var lost = g.units.filter(function (u) { return jobLost[u.id]; }), hurt = g.units.filter(function (u) { return jobHurt[u.id]; }); if (!lost.length && !hurt.length) return; st[g.id] = g.map[Math.min(lost.length, g.map.length - 1)]; groups.push({ group: g, state: st[g.id], lost: lost, hurt: hurt, left: g.units.filter(function (u) { return !jobLost[u.id]; }) }); });
        var add = function (fc, how, gids) { if (!fc) return; var k = fc.level + ':' + (fc.sysId || '') + ':' + fc.fcId, x = seen[k]; if (!x) conditions.push(x = seen[k] = Object.assign({}, fc, { key: k, how: [], groups: [] })); if (how && x.how.indexOf(how) < 0) x.how.push(how); _arr(gids).forEach(function (g) { if (x.groups.indexOf(g) < 0) x.groups.push(g); }); };
        // the aircraft failure conditions the MAC rules tie to these states
        M.rules.forEach(function (r) { r.sets.forEach(function (set) {
            if (set.some(function (t) { return t.unread; })) { set.forEach(function (t) { if (t.unread && unread.indexOf(t.unread) < 0) unread.push(t.unread); }); return; }
            if (set.length && set.every(function (t) { return t.unit ? jobLost[t.unit] : (st[t.g] === 'F' || (t.st === 'D' && st[t.g] === 'D')); })) add(r.fc, 'the MAC rule: ' + set.map(function (t) { var G = M.groups.filter(function (g) { return g.id === t.g; })[0]; return G.name + (t.st === 'F' ? ' all lost' : ' partly lost'); }).join(' and '), set.map(function (t) { return t.g; }));
        }); });
        // the system FHA lines of the groups
        groups.forEach(function (x) {
            var names = x.lost.map(function (u) { return u.name; });
            if (x.state !== 'O') { var fc = x.group.fc[x.state]; if (fc) add(fc, names.join(' and ') + ' lost', [x.group.id]); else reduced.push(Object.assign({ noLine: true }, x)); }
            else reduced.push(x);   // something is gone and the job is still done: what is at stake is the line for losing the rest
        });
        // the fault trees whose events are tied to these items
        var C = root.SLCadZonal, treeErr = null;
        if (items.length && C && C.impactOfEquipment) { try { var ik = items.slice().sort().join(), im = M.trees[ik] = M.trees[ik] || C.impactOfEquipment(items); if (im.notEvaluated) treeErr = im.notEvaluated; _arr(im.conditions).forEach(function (c) { add({ level: c.domain === 'AC' ? 'aircraft' : 'system', fcId: _s(c.fcId || c.id), desc: c.desc, severity: c.severity, phases: '', sysId: c.systemId || null }, 'fault tree ' + _arr(c.trees).map(_treeName).filter(function (n, i, L) { return n && L.indexOf(n) === i; }).join(', ')); }); } catch (e) { treeErr = String(e && e.message || e); } }
        conditions.sort(function (a, b) { return sevRank(b.severity) - sevRank(a.severity) || (a.level === b.level ? 0 : a.level === 'aircraft' ? -1 : 1) || a.fcId.localeCompare(b.fcId, undefined, { numeric: true }); });
        return { conditions: conditions, worst: conditions.length ? conditions[0].severity : null, groups: groups, reduced: reduced, unknown: unknown.sort(), unread: unread, treesNotEvaluated: treeErr };
    }
    // functionsOf(parts): the functions these parts serve, whether the hit takes them or not: one row per group
    function functionsOf(parts) {
        var M = model(), o = {};
        _arr(parts).forEach(function (x) { jobsOf(x).jobs.forEach(function (t) { var J = M.jobs[_split(t).id], g = J.group; var r = o[g.id] = o[g.id] || { group: g, fnId: g.fnId, fnName: g.fnName, sysId: g.sysId, sysName: g.sysName, traces: g.traces, jobs: [], parts: [] }; if (r.jobs.indexOf(J.name) < 0) r.jobs.push(J.name); if (r.parts.indexOf(x) < 0) r.parts.push(x); }); });
        return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }).map(function (k) { return o[k]; });
    }
    // on: the project has the groups this reads (the Interdependence and MAC pages were filled in)
    function on() { return model().groups.length > 0; }
    function reset() { _memo = null; _it = null; }

    // ---- links that come with a demo (demo_jobs.js), read and never written into the project ------------------------------------
    var demoMissing = [];
    function _demo(groups) {
        var out = {}, D = root.SLDemoJobs, k = null; try { k = D && root.SLDemoCad && root.SLDemoCad.which ? root.SLDemoCad.which() : null; } catch (_) {}
        var spec = k && D[k]; demoMissing = []; if (!spec) return out;
        var put = function (d, tok) { var r = out[d] = out[d] || { jobs: [], by: 'Demo data', at: null, src: 'demo' }; if (tok && r.jobs.indexOf(tok) < 0) r.jobs.push(tok); };
        Object.keys(spec.jobs || {}).forEach(function (gk) { var g = groups.filter(function (x) { return x.name === gk; })[0]; if (!g) { demoMissing.push(gk); return; }
            Object.keys(spec.jobs[gk]).forEach(function (uk) { var u = g.units.filter(function (x) { return x.name === uk; })[0]; if (!u) { demoMissing.push(gk + ': ' + uk); return; }
                spec.jobs[gk][uk].forEach(function (d) { put(Array.isArray(d) ? d[0] : d, u.id + (Array.isArray(d) ? '@' + d[1] : '')); }); }); });
        _arr(spec.none).forEach(function (d) { put(d, null); });
        return out;
    }
    var api = { VERSION: VERSION, on: on, model: model, jobsOf: jobsOf, setJobs: setJobs, candidates: candidates, keyOf: keyOf, tokens: tokens, tokensOf: tokensOf, effect: effect, effectOfTokens: effectOfTokens, functionsOf: functionsOf, demoMissing: function () { model(); return demoMissing.slice(); }, reset: reset, sevRank: sevRank };
    root.SLHazardEffect = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
