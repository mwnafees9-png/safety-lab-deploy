// plan_schedule.js (SLPlanSchedule v1.0, 25 Dec 2026): the program's milestones, the Gantt chart of every plan's
// deliverables, and the gate review at each milestone.
//
// Waqas, 25 Dec 2026: "I want a ghantt chart of safety deliverables in the safety plan and a ghantt chart in all the
// respective plan for their deliverables tied to specific milestones, this will come in handy on the syslab side for gating
// reviews ... as long as those deliverables are provide you can proceed with the review, you can still proceed with the
// review with explanations provided for how they are moving forward and those explanations will need to be tied to
// specific action items".
//
// THE RULES
//   One set of milestones for the program; every plan's deliverables hang on them. Move a milestone's date and everything due
//   at it moves. A milestone with no date is drawn in order, evenly spaced, and says it has no date: a date is never made up.
//   A deliverable due at more than one milestone is preliminary at each but the last, and final at the last.
//   The plan carries dates only. What was provided, the explanations and the actions are in the gate review (Waqas, 6 Nov
//   2026: counts and status do not belong in a plan).
//   A gate review can be recorded when everything due has been provided. It can also be recorded with something missing, if
//   each missing deliverable has a written explanation AND at least one open action with an owner and a due date.
//   Something due at an earlier milestone and never provided is carried into the next review and answered for there.
//   A deliverable accepted and then changed is missing again until it is accepted again. A recorded review is never edited.
//
// HOST NEUTRAL: nothing here knows Safety Lab. A tool calls init({ config, save, who, now }) and register(plan, fn), where fn
// gives that plan's deliverables. Sys Lab uses the same file with its own plans.
//   deliverable: { out, group, what, dir: 'out'|'in', who, accept, role, tab, due: 'pdr|cdr', decided, start, fp(), final: { state(), provide(), undo() } }
// Kept in config().programSchedule. crdt_sync.js (PC_DEEP) merges it entry by entry, so two people adding actions at once
// both keep theirs.
(function (root) {
    'use strict';
    var VERSION = '1.0';
    var H = { config: function () { return null; }, save: function () {}, who: function () { return 'Engineer'; }, now: function () { return new Date().toISOString(); }, changed: function () {}, open: null };
    var PROV = {}, ORDER = [];
    function init(h) { Object.keys(h || {}).forEach(function (k) { H[k] = h[k]; }); }
    function register(key, name, fn) { if (!PROV[key]) ORDER.push(key); PROV[key] = { name: name, fn: fn }; }
    function fail(m) { var e = new Error(m); e.userFacing = true; return e; }
    function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function T(s) { return String(s == null ? '' : s).trim(); }
    function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

    // ---- the store: read without creating it, so looking at a plan never changes the project -------------------------
    function peek() { var c = H.config(); return (c && c.programSchedule && typeof c.programSchedule === 'object') ? c.programSchedule : {}; }
    function store() { var c = H.config(); if (!c) throw fail('No project is open.'); if (!c.programSchedule || typeof c.programSchedule !== 'object') c.programSchedule = {}; return c.programSchedule; }
    function sub(k) { var s = store(); if (!s[k] || typeof s[k] !== 'object') s[k] = {}; return s[k]; }
    function look(k) { var v = peek()[k]; return v && typeof v === 'object' ? v : {}; }
    function stamp() { return { by: H.who(), at: H.now() }; }
    function done() { H.save(); H.changed(); }

    // ---- milestones ---------------------------------------------------------------------------------------------------
    var DEFAULTS = [['start', 'Start', 'Program start'], ['srr', 'SRR', 'System requirements review'], ['pdr', 'PDR', 'Preliminary design review'], ['cdr', 'CDR', 'Critical design review'], ['ff', 'FF', 'First flight'], ['tc', 'TC', 'Type certification'], ['eis', 'EIS', 'Entry into service']];
    function isoOk(d) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false; var t = new Date(d + 'T00:00:00Z'); return !isNaN(t) && t.toISOString().slice(0, 10) === d; }
    function allMs() {
        var m = look('ms'), out = DEFAULTS.map(function (d, i) { var o = m[d[0]] || {}; return { id: d[0], code: o.code || d[1], name: o.name || d[2], date: o.date || '', ord: typeof o.ord === 'number' ? o.ord : (i + 1) * 10, off: !!o.off, std: true }; });
        Object.keys(m).forEach(function (k) { if (DEFAULTS.some(function (d) { return d[0] === k; }) || !m[k] || m[k].gone) return; out.push({ id: k, code: m[k].code || k, name: m[k].name || k, date: m[k].date || '', ord: typeof m[k].ord === 'number' ? m[k].ord : 999, off: !!m[k].off, std: false }); });
        return out.sort(function (a, b) { return a.ord - b.ord || (a.id < b.id ? -1 : 1); });
    }
    function milestones() { return allMs().filter(function (x) { return !x.off; }); }
    function msOf(id) { return allMs().filter(function (x) { return x.id === id; })[0] || null; }
    // a milestone the program does not hold: what was due at it is due at the next one it does hold
    function eff(id) { var L = allMs(), i = L.map(function (x) { return x.id; }).indexOf(id); if (i < 0) return null; for (var j = i; j < L.length; j++) if (!L[j].off) return L[j]; for (j = i; j >= 0; j--) if (!L[j].off) return L[j]; return null; }
    function idx(id) { return milestones().map(function (x) { return x.id; }).indexOf(id); }
    function setMs(id, f, v) {
        var cur = msOf(id); if (!cur) throw fail('No such milestone.');
        v = T(v);
        if (f === 'date') { if (v && !isoOk(v)) throw fail('That is not a date.'); }
        else if (f === 'code' || f === 'name') { if (!v) throw fail('A milestone needs a name.'); v = v.slice(0, f === 'code' ? 12 : 80); if (f === 'code' && allMs().some(function (x) { return x.id !== id && x.code.toLowerCase() === v.toLowerCase(); })) throw fail('Another milestone is already called ' + v + '.'); }
        else throw fail('Not a milestone field: ' + f);
        var m = sub('ms'); m[id] = Object.assign({}, m[id], {}); m[id][f] = v; done();
    }
    function holdMs(id, on) { if (!msOf(id)) throw fail('No such milestone.'); if (!on && milestones().length <= 2) throw fail('A program needs at least two milestones.'); var m = sub('ms'); m[id] = Object.assign({}, m[id], { off: !on }); done(); }
    function addMs(code, name, afterId) {
        code = T(code).slice(0, 12); name = T(name).slice(0, 80) || code; if (!code) throw fail('Give the milestone a short name, such as TRR.');
        var L = allMs(); if (L.some(function (x) { return x.code.toLowerCase() === code.toLowerCase(); })) throw fail('There is already a milestone called ' + code + '.');
        var i = L.map(function (x) { return x.id; }).indexOf(afterId); if (i < 0) i = L.length - 1;
        var ord = L[i + 1] ? (L[i].ord + L[i + 1].ord) / 2 : L[i].ord + 10, id = 'm-' + code.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), n = 2, base = id;
        while (look('ms')[id]) id = base + '-' + (n++);
        sub('ms')[id] = { code: code, name: name, date: '', ord: ord }; done(); return id;
    }
    function dropMs(id) { var x = msOf(id); if (!x || x.std) throw fail('Only a milestone you added can be removed. Turn this one off instead.'); if ((look('reviews')[id] || []).length) throw fail('A review was recorded at ' + x.code + ', so it stays. Turn it off instead.'); sub('ms')[id] = { gone: true }; done(); }
    // dates that go backward
    function dateProblems() { var L = milestones().filter(function (x) { return x.date; }), out = []; for (var i = 1; i < L.length; i++) if (L[i].date < L[i - 1].date) out.push(L[i].code + ' (' + L[i].date + ') is dated before ' + L[i - 1].code + ' (' + L[i - 1].date + ').'); return out; }
    function msWords(due) { var L = stages(due); return L.map(function (x) { return x.m.code + (x.m.date ? ' (' + x.m.date + ')' : '') + (L.length > 1 ? (x.last ? ', final' : ', preliminary') : ''); }).join('; '); }
    // 'pdr|cdr' as the milestones the program holds, in order, each once
    function stages(due) {
        var got = {}, L = []; String(due || '').split('|').forEach(function (d) { var m = d && eff(d); if (m && !got[m.id]) { got[m.id] = 1; L.push(m); } });
        L.sort(function (a, b) { return idx(a.id) - idx(b.id); });
        return L.map(function (m, i) { return { m: m, last: i === L.length - 1, stage: L.length === 1 ? '' : i === L.length - 1 ? 'Final' : 'Preliminary' }; });
    }
    // ---- what follows what ---------------------------------------------------------------------------------------------
    // A deliverable's group (an analysis) can name the groups it rests on: links [{ from: gid, type }]
    //   'after'   one after the other: it starts when the other's final issue is out
    //   'prelim'  it starts when the other's first (preliminary) issue is out
    //   'side'    in parallel: both run at once, and it is not final before the other is
    function groups() {
        var by = {}; raw().forEach(function (d) { if (d.dir === 'in' || !d.gid) return; var g = by[d.gid] || (by[d.gid] = { gid: d.gid, name: d.group, plan: d.plan, code: d.code || '', links: d.links || [], due: '', start: d.start, D: [] }); g.D.push(d); g.due = g.due ? g.due + '|' + d.due : d.due; });
        Object.keys(by).forEach(function (k) { var g = by[k], st = stages(g.due); if (!st.length) { delete by[k]; return; } g.first = idx(st[0].m.id); g.final = idx(st[st.length - 1].m.id); });
        return by;
    }
    // the milestone its work starts at, from what it follows
    function begin(gid, by, seen) {
        var g = by[gid]; if (!g) return 0; if (g.at != null) return g.at; seen = seen || {}; if (seen[gid]) return 0; seen[gid] = 1;
        var L = g.links.filter(function (l) { return by[l.from]; }), hard = L.filter(function (l) { return l.type !== 'side'; }), m = g.start && eff(g.start), guess = m && idx(m.id) < Math.max(1, g.first) ? idx(m.id) : Math.max(0, g.first - 1);
        var n = hard.length ? 0 : guess; hard.forEach(function (l) { n = Math.max(n, by[l.from][l.type === 'prelim' ? 'first' : 'final']); }); L.forEach(function (l) { if (l.type === 'side') n = Math.max(n, Math.min(begin(l.from, by, seen), Math.max(0, g.first - 1))); });   // in parallel never pushes it past its own first issue
        g.at = n; return n;
    }
    // an order the milestones do not allow, in words
    function linkProblems(gid) {
        var by = groups(), g = by[gid], M = milestones(), out = []; if (!g) return out;
        g.links.forEach(function (l) {
            var p = by[l.from]; if (!p) return; var at = l.type === 'prelim' ? p.first : p.final;
            if (l.type !== 'side' && at >= g.first) out.push('The first issue is due at ' + M[g.first].code + ', but the work waits for the ' + (l.type === 'prelim' ? 'preliminary' : 'final') + ' issue of the ' + p.name + ', due at ' + M[at].code + '. Let them run in parallel, or change one of the milestones.');
            else if (g.final < p.final) out.push('The final issue is due at ' + M[g.final].code + ', but it rests on the ' + p.name + ', final at ' + M[p.final].code + '. Change one of the milestones.');
        });
        return out;
    }
    // the order that fits the milestones two groups have: { first, final } as milestone ids 'a|b'
    function suggestLink(dueFrom, due) { var p = stages(dueFrom), g = stages(due); if (!p.length || !g.length) return 'side'; var f = idx(g[0].m.id); return idx(p[p.length - 1].m.id) < f ? 'after' : p.length > 1 && idx(p[0].m.id) < f ? 'prelim' : 'side'; }
    function startOf(d) { if (d.gid && d.dir !== 'in' && (d.links || []).length) { var by = groups(); return milestones()[begin(d.gid, by)] || null; }
        var v = look('start')[d.gid] || d.start, L = milestones(), first = stages(d.due)[0], m = v && eff(v), i = first ? idx(first.m.id) : 0; if (m && idx(m.id) <= i && !(idx(m.id) === i && i > 0)) return m; return L[Math.max(0, i - 1)] || null; }

    // ---- the deliverables -----------------------------------------------------------------------------------------------
    function raw(plan) {
        var keys = plan ? [plan] : ORDER, out = [], mv = look('move');
        keys.forEach(function (k) { if (!PROV[k]) return; (PROV[k].fn() || []).forEach(function (d) { out.push(Object.assign({}, d, { plan: k, planName: PROV[k].name, due: mv[d.out] || d.due, decided: d.decided || !!mv[d.out], moved: !!mv[d.out] })); }); });
        return out;
    }
    function move(out, due) { var ids = String(due || '').split('|').filter(Boolean); ids.forEach(function (x) { if (!msOf(x)) throw fail('No such milestone.'); }); var m = sub('move'); if (ids.length) m[out] = ids.join('|'); else delete m[out]; done(); }
    function fpOf(d) { try { return d.fp ? String(d.fp()) : ''; } catch (_) { return ''; } }
    function stateOf(d, st) {
        if (d.final && st.last) { var s = d.final.state() || {}; return { state: s.state === 'accepted' ? 'provided' : s.state === 'reopened' ? 'changed' : 'open', by: s.by || '', at: s.at || '' }; }
        var r = look('provided')[d.out + '@' + st.m.id]; if (!r) return { state: 'open', by: '', at: '' };
        return { state: d.dir !== 'in' && r.fp !== fpOf(d) && !st.superseded ? 'changed' : 'provided', by: r.by, at: r.at };
    }
    // one entry per deliverable per milestone it is due at
    function items(plan) {
        var out = [];
        raw(plan).forEach(function (d) { stages(d.due).forEach(function (st) { var s = stateOf(d, st); out.push(Object.assign({}, d, { id: d.out + '@' + st.m.id, ms: st.m.id, stage: st.stage, last: st.last, state: s.state, by: s.by, at: s.at })); }); });
        return out;
    }
    function itemOf(id) { var x = items().filter(function (i) { return i.id === id; })[0]; if (!x) throw fail('That deliverable is no longer in the plans.'); return x; }
    function provide(id) { var x = itemOf(id); if (x.final && x.last) x.final.provide(); else sub('provided')[id] = Object.assign(stamp(), { fp: fpOf(x) }); done(); }
    function unprovide(id) { var x = itemOf(id); if (x.final && x.last) x.final.undo(); else delete sub('provided')[id]; done(); }

    // ---- actions and explanations -----------------------------------------------------------------------------------------
    function actions(f) { var a = look('actions'); return Object.keys(a).map(function (k) { return Object.assign({ id: k }, a[k]); }).filter(function (x) { return x.text && (!f || f(x)); }).sort(function (p, q) { return p.id < q.id ? -1 : 1; }); }
    function actionsFor(out) { return actions(function (a) { return (a.outs || []).indexOf(out) >= 0; }); }
    function whyKey(g, out) { return g + '|' + out; }
    function whyOf(g, out) { var w = look('why')[whyKey(g, out)]; return w && w.text ? w : null; }
    function setWhy(g, out, text) { text = T(text); var w = sub('why'), k = whyKey(g, out); if (!text) delete w[k]; else w[k] = Object.assign(stamp(), { text: text }); done(); }
    // the explanation given at the last review before this one
    function lastWhy(g, out) { var i = idx(g), L = milestones(); for (var j = i - 1; j >= 0; j--) { var w = whyOf(L[j].id, out); if (w) return Object.assign({ gate: L[j] }, w); } return null; }
    function addAction(g, out, o) {
        o = o || {}; var text = T(o.text), owner = T(o.owner), due = T(o.due);
        if (!text) throw fail('Say what will be done.'); if (!owner) throw fail('An action needs an owner.'); if (!due) throw fail('An action needs a due date.'); if (!isoOk(due)) throw fail('That is not a date.');
        if (due < H.now().slice(0, 10)) throw fail('The due date is in the past.');
        var a = sub('actions'), n = Object.keys(a).reduce(function (m, k) { var v = /^GA-(\d+)/.exec(k); return v ? Math.max(m, +v[1]) : m; }, 0) + 1, AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r2 = function () { return AB.charAt(Math.floor(Math.random() * AB.length)); }, id = 'GA-' + String(n).padStart(3, '0') + '-' + r2() + r2();   // two people adding an action at once never get the same number
        while (a[id]) id = 'GA-' + String(n).padStart(3, '0') + '-' + r2() + r2() + r2();
        a[id] = { text: text, owner: owner, due: due, state: 'open', gate: g, outs: [out], made: stamp() }; done(); return id;
    }
    // one action can answer for several missing deliverables
    function linkAction(id, out) { var a = sub('actions')[id]; if (!a) throw fail('No such action.'); if (a.state === 'done') throw fail(id + ' is closed. Reopen it, or add a new action.'); if ((a.outs || []).indexOf(out) < 0) a.outs = (a.outs || []).concat([out]); done(); }
    function editAction(id, f, v) { var a = sub('actions')[id]; if (!a) throw fail('No such action.'); if (a.state === 'done') throw fail(id + ' is closed. Reopen it to change it.'); v = T(v); if (['text', 'owner', 'due'].indexOf(f) < 0) throw fail('Not a field of an action.'); if (!v) throw fail('An action needs ' + (f === 'text' ? 'words' : f === 'owner' ? 'an owner' : 'a due date') + '.'); if (f === 'due' && !isoOk(v)) throw fail('That is not a date.'); a.log = (a.log || []).concat([Object.assign(stamp(), { f: f, from: a[f] })]); a[f] = v; done(); }
    function closeAction(id, how) { var a = sub('actions')[id]; if (!a) throw fail('No such action.'); how = T(how); if (!how) throw fail('Say how it was closed.'); a.state = 'done'; a.closed = Object.assign(stamp(), { how: how }); done(); }
    function reopenAction(id) { var a = sub('actions')[id]; if (!a) throw fail('No such action.'); a.log = (a.log || []).concat([Object.assign(stamp(), { f: 'state', from: 'done', how: a.closed && a.closed.how })]); a.state = 'open'; delete a.closed; done(); }
    function overdue(a) { return a.state === 'open' && a.due < H.now().slice(0, 10); }

    // ---- the gate review ----------------------------------------------------------------------------------------------------
    // what is due at this milestone, and what an earlier one is still owed
    function gate(g) {
        var m = msOf(g); if (!m || m.off) throw fail('No such milestone.');
        var gi = idx(g), all = items(), undecided = [], due = [];
        raw().forEach(function (d) { if (!d.decided && undecided.indexOf(d.group) < 0) undecided.push(d.group); });
        var byOut = {}; all.forEach(function (x) { if (!x.decided || x.mirror) return; (byOut[x.out] = byOut[x.out] || []).push(x); });
        Object.keys(byOut).forEach(function (o) {
            var L = byOut[o].filter(function (x) { return idx(x.ms) <= gi; }); if (!L.length) return;
            var x = L[L.length - 1], here = x.ms === g;   // the latest issue due by now answers for the earlier ones
            var later = byOut[o].filter(function (y) { return idx(y.ms) > gi && y.state === 'provided'; })[0];   // a later issue already in
            if (!here && (x.state === 'provided' || later)) return;
            due.push(Object.assign({}, x, { what: x.what.replace(/^This plan\b/, x.planName), carried: here ? null : x.ms, state: later && x.state !== 'provided' ? 'provided' : x.state, by: later && x.state !== 'provided' ? later.by : x.by, at: later && x.state !== 'provided' ? later.at : x.at }));
        });
        due.forEach(function (x) {
            var acts = actionsFor(x.out); x.actions = acts; x.why = whyOf(g, x.out); x.before = x.why ? null : lastWhy(g, x.out);
            x.missing = x.state !== 'provided'; var open = acts.filter(function (a) { return a.state === 'open'; });
            x.needs = !x.missing ? [] : [].concat(x.why ? [] : ['an explanation'], open.length ? [] : [acts.length ? 'an open action (the earlier ones are closed)' : 'an action']);
        });
        due.sort(function (a, b) { return ORDER.indexOf(a.plan) - ORDER.indexOf(b.plan); });
        var missing = due.filter(function (x) { return x.missing; }), blocked = missing.filter(function (x) { return x.needs.length; });
        var v = !due.length ? 'none' : !missing.length ? 'ready' : blocked.length ? 'blocked' : 'actions';
        return { m: m, due: due, provided: due.filter(function (x) { return !x.missing; }), missing: missing, blocked: blocked, verdict: v, undecided: undecided, reviews: reviews(g) };
    }
    var VERDICT = { none: 'Nothing is due at this milestone', ready: 'Ready: everything due has been provided', actions: 'Can go ahead: every missing deliverable has an explanation and an action', blocked: 'Not ready' };
    function reviews(g) { var r = look('reviews')[g]; return Array.isArray(r) ? r : []; }
    function record(g, note) {
        var G = gate(g); if (G.verdict === 'none') throw fail('Nothing is due at ' + G.m.code + ', so there is nothing to review.');
        if (G.verdict === 'blocked') throw fail('The ' + G.m.code + ' review cannot be recorded yet. Still needed: ' + G.blocked.map(function (x) { return x.what + ' (' + x.needs.join(' and ') + ')'; }).join('; ') + '.');
        var r = Object.assign(stamp(), { n: reviews(g).length + 1, outcome: G.verdict === 'ready' ? 'Went ahead with everything provided' : 'Went ahead with actions', note: T(note), date: G.m.date || '',
            items: G.due.map(function (x) { return { id: x.id, plan: x.planName, group: x.group, what: x.what, stage: x.stage, dir: x.dir, who: x.who, state: x.state, by: x.by, at: x.at, carried: x.carried ? msOf(x.carried).code : '', why: x.missing ? x.why.text : '', actions: x.missing ? x.actions.filter(function (a) { return a.state === 'open'; }).map(function (a) { return { id: a.id, text: a.text, owner: a.owner, due: a.due }; }) : [] }; }) });
        var all = sub('reviews'); all[g] = reviews(g).concat([r]); done(); return r;
    }

    // ---- the Gantt chart: a plain svg, the same on screen, in print and in Word -------------------------------------------
    var LIGHT = { ink: '#101216', sub: '#5b6270', line: '#6b7280', on: '#1A6EF2', onF: '#EAF2FE', ok: '#1F7A33', off: '#9aa1ad', paper: '#ffffff', panel: '#F8FAFC', panelS: '#e3e5e8', tbd: '#9A3412' };
    function wrapW(t, n) { var out = [], cur = ''; String(t || '').split(/\s+/).forEach(function (w) { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); if (cur) out.push(cur); return out; }
    function scale(x0, x1) {
        var L = milestones(), dated = L.length > 1 && L.every(function (m) { return m.date; }) && !dateProblems().length && L[0].date < L[L.length - 1].date, a = dated ? Date.parse(L[0].date) : 0, b = dated ? Date.parse(L[L.length - 1].date) : 1, pos = {};
        L.forEach(function (m, i) { pos[m.id] = dated ? x0 + (Date.parse(m.date) - a) / (b - a) * (x1 - x0) : x0 + i * (x1 - x0) / Math.max(1, L.length - 1); });
        return { L: L, pos: pos, dated: dated };
    }
    // one or more figures (a long chart is carried over at a group boundary, never cut)
    // one row for each analysis, numbered in the order the work runs; then what other disciplines owe the plan
    function ganttRows(plan) {
        var D = raw(plan).filter(function (d) { return stages(d.due).length; }), by = groups(), rows = [], at = {};
        D.forEach(function (d) {
            var k = d.dir === 'in' ? 'in|' + d.who : 'out|' + d.gid, r = at[k]; if (!r) { r = at[k] = { id: k, gid: d.dir === 'in' ? '' : d.gid, dir: d.dir || 'out', name: d.dir === 'in' ? 'Needed from ' + d.who : d.group, D: [], ord: rows.length, decided: true, links: d.dir === 'in' ? [] : (d.links || []).filter(function (l) { return by[l.from]; }) }; rows.push(r); }
            r.D.push(d); if (!d.decided || d.linked === false) r.decided = false;
        });
        rows.forEach(function (r) {
            var m = {}; r.D.forEach(function (d) { stages(d.due).forEach(function (t) { var x = m[t.m.id] || (m[t.m.id] = { m: t.m, last: false, D: [] }); if (t.last) x.last = true; x.D.push(d); }); });
            r.st = Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return idx(a.m.id) - idx(b.m.id); });
            r.at = r.gid && by[r.gid] ? begin(r.gid, by) : r.D.reduce(function (n, d) { var a = startOf(d); return Math.min(n, a ? idx(a.id) : 0); }, 99);
            r.end = idx(r.st[r.st.length - 1].m.id); r.first = idx(r.st[0].m.id);
        });
        rows.sort(function (a, b) { return (a.dir === 'in' ? 1 : 0) - (b.dir === 'in' ? 1 : 0) || a.at - b.at || a.first - b.first || a.end - b.end || a.ord - b.ord; });
        // nothing is listed above what it rests on
        var out = [], left = rows.slice(); while (left.length) { var i = 0; for (; i < left.length; i++) if (!left[i].links.some(function (l) { return left.some(function (x, j) { return j !== i && x.gid === l.from; }); })) break; out.push(left.splice(i < left.length ? i : 0, 1)[0]); }
        out.forEach(function (r, n) { r.n = n + 1; }); return out;
    }
    function gantt(plan, o) {
        o = o || {}; var C = o.C || LIGHT, R = ganttRows(plan), W = 900, X0 = 372, X1 = 868, S = scale(X0, X1), top = 100; if (!R.length) return [];
        var rh = Math.max(15, Math.min(27, ((o.maxH || 940) - top - 62) / R.length)), H0 = top + R.length * rh + 58, s = '', und = false, num = {}, BY = groups(), M = milestones(), other = {};
        R.forEach(function (r) { if (r.gid) num[r.gid] = r.n; });
        var ref = function (l) { if (num[l.from]) return String(num[l.from]); var g = BY[l.from]; if (!other[g.plan]) { other[g.plan] = {}; ganttRows(g.plan).forEach(function (r) { if (r.gid) other[g.plan][r.gid] = r.n; }); } return (g.code || '') + ' ' + other[g.plan][l.from]; };
        s += '<text x="16" y="24" font-size="14" font-weight="700" fill="' + C.ink + '">' + E(o.title || 'Deliverables and milestones') + '</text>';
        s += '<text x="16" y="41" font-size="10.5" fill="' + C.sub + '">' + (S.dated ? 'Drawn to scale from the milestone dates.' : 'Not to scale: ' + (dateProblems().length ? 'the milestone dates are out of order.' : 'every milestone needs a date first.')) + '</text>';
        s += '<text x="40" y="91" font-size="10.5" font-weight="700" fill="' + C.ink + '">Analysis</text><text x="236" y="91" font-size="10.5" font-weight="700" fill="' + C.ink + '">Follows</text>';
        R.forEach(function (r, i) { if (i % 2 === 0) s += '<rect x="12" y="' + (top + i * rh) + '" width="' + (W - 24) + '" height="' + rh + '" fill="' + C.panel + '"/>'; });
        var lastX = -99, lvl = 0; S.L.forEach(function (m) { var x = S.pos[m.id]; lvl = x - lastX < 62 ? 1 - lvl : 0; lastX = x; var ty = lvl ? 55 : 80, an = x > X1 - 20 ? 'end' : x < X0 + 20 ? 'start' : 'middle', tx = an === 'end' ? x + 14 : an === 'start' ? x - 14 : x;
            s += '<line x1="' + x + '" y1="' + (ty + 14) + '" x2="' + x + '" y2="' + (top + R.length * rh) + '" stroke="' + C.panelS + '" stroke-width="1.2" data-gantt-ms="' + E(m.id) + '"/><text x="' + tx + '" y="' + ty + '" font-size="10.5" font-weight="700" fill="' + C.ink + '" text-anchor="' + an + '">' + E(m.code) + '</text><text x="' + tx + '" y="' + (ty + 11) + '" font-size="9" fill="' + (m.date ? C.sub : C.tbd) + '" text-anchor="' + an + '">' + E(m.date || 'no date') + '</text>'; });
        var yOf = {}, lines = '', bars = '', lanes = {}; R.forEach(function (r, i) { r.y = top + i * rh + rh / 2; r.x1 = S.pos[M[r.at].id]; r.x2 = S.pos[r.st[r.st.length - 1].m.id]; if (r.gid) yOf[r.gid] = r; });
        R.forEach(function (r) {
            var col = r.dir === 'in' ? C.sub : C.on, W3 = { after: 'after ', prelim: 'prelim ', side: 'with ' }, by = { after: [], prelim: [], side: [] }; if (!r.decided) und = true;
            r.links.forEach(function (l) { by[l.type].push(ref(l)); }); var fw = ['after', 'prelim', 'side'].filter(function (t) { return by[t].length; }).map(function (t) { return W3[t] + by[t].sort(function (a, b) { var x = Number(a), y = Number(b); return isNaN(x) - isNaN(y) || (isNaN(x) ? (a < b ? -1 : 1) : x - y); }).join(', '); }).join('; ');
            var fs = fw.length > 25 ? 8 : 9.5; s += '<text x="30" y="' + (r.y + 3.5) + '" font-size="10" fill="' + C.sub + '" text-anchor="end">' + r.n + '</text><text x="40" y="' + (r.y + 3.5) + '" font-size="' + (r.name.length > 46 ? 7.5 : r.name.length > 37 ? 8.8 : 10.5) + '" fill="' + C.ink + '">' + E(r.name) + '</text><text x="236" y="' + (r.y + 3.5) + '" font-size="' + fs + '" fill="' + C.sub + '" data-gantt-follows="' + E(r.gid) + '">' + E(fw) + '</text>';
            var a = r.x1, b = r.x2; if (b - a < 6) a = Math.max(X0, b - 6);
            bars += '<rect x="' + a + '" y="' + (r.y - 4) + '" width="' + (b - a) + '" height="8" rx="3" fill="' + (r.decided ? col : C.paper) + '"' + (r.decided ? ' fill-opacity="0.32"' : ' stroke="' + col + '" stroke-dasharray="4 3"') + ' data-gantt-bar="' + E(r.gid || r.id) + '"/>';
            r.st.forEach(function (t) { var x = S.pos[t.m.id], q = 5.5; bars += '<path d="M' + x + ',' + (r.y - q) + ' L' + (x + q) + ',' + r.y + ' L' + x + ',' + (r.y + q) + ' L' + (x - q) + ',' + r.y + ' Z" fill="' + (t.last ? col : C.paper) + '" stroke="' + col + '" stroke-width="1.5" data-gantt-due="' + E((r.gid || r.id) + '@' + t.m.id) + '"><title>' + E(t.m.code + (t.m.date ? ', ' + t.m.date : '') + ': ' + t.D.map(function (d) { return d.what; }).join('; ')) + '</title></path>'; });
            // an arrow from the issue it waits for onto the start of its own bar; each source has its own lane
            r.links.forEach(function (l) {
                var p = yOf[l.from]; if (!p || l.type === 'side') return; var g = BY[l.from], mid = M[l.type === 'prelim' ? g.first : g.final].id, xs = S.pos[mid], ln = lanes[mid] || (lanes[mid] = []), k = ln.indexOf(l.from); if (k < 0) k = ln.push(l.from) - 1;
                var lx = xs + 9 + k * 5, dn = r.y > p.y, ye = dn ? r.y - 5 : r.y + 5, h = dn ? -4 : 4; if (r.x1 > lx) { lines += '<path d="M' + (xs + 6) + ',' + p.y + ' H' + lx + ' V' + r.y + ' H' + (r.x1 - 1) + '" fill="none" stroke="' + C.ink + '" stroke-opacity="0.55" stroke-width="1" data-gantt-link="' + E(l.from + '>' + r.gid) + '"/><path d="M' + r.x1 + ',' + r.y + ' l-5,-3 v6 Z" fill="' + C.ink + '"/>'; return; }
                lines += '<path d="M' + (xs + 6) + ',' + p.y + ' H' + lx + ' V' + ye + '" fill="none" stroke="' + C.ink + '" stroke-opacity="0.55" stroke-width="1" data-gantt-link="' + E(l.from + '>' + r.gid) + '"/><path d="M' + lx + ',' + ye + ' l-3,' + h + ' h6 Z" fill="' + C.ink + '"/>';
            });
        });
        s += bars + lines;
        var ly = H0 - 32, k = function (x, fill, stroke, t) { return '<path d="M' + x + ',' + (ly - 9) + ' l5.5,5.5 l-5.5,5.5 l-5.5,-5.5 Z" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.5"/><text x="' + (x + 11) + '" y="' + ly + '" font-size="10" fill="' + C.sub + '">' + t + '</text>'; };
        s += k(24, C.paper, C.on, 'Preliminary issue due') + k(166, C.on, C.on, 'Final issue due') + (R.some(function (r) { return r.dir === 'in'; }) ? k(280, C.sub, C.sub, 'Needed from another discipline') : '') + (und ? '<line x1="460" y1="' + (ly - 4) + '" x2="484" y2="' + (ly - 4) + '" stroke="' + C.on + '" stroke-dasharray="4 3" stroke-width="1.5"/><text x="490" y="' + ly + '" font-size="10" fill="' + C.sub + '">Suggested, not decided yet</text>' : '');
        s += '<text x="18" y="' + (ly + 17) + '" font-size="10" fill="' + C.sub + '">after 3: starts when 3 is finished. prelim 3: starts when the preliminary issue of 3 is out. with 3: in parallel, and final no earlier than 3.</text>';
        return [{ svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H0 + '" width="' + W + '" height="' + H0 + '" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="' + E(o.title || 'Gantt chart') + '"><rect width="100%" height="100%" fill="' + C.paper + '"/>' + s + '</svg>', w: W, h: H0, part: 1, parts: 1 }];
    }
    // the milestones, and what each plan owes at each: plan text, so dates only and no status
    function msRows() { return milestones().map(function (m) { return { Milestone: m.code, Name: m.name, Date: m.date || 'To be set' }; }); }
    function dueRows(plan) {
        var out = []; milestones().forEach(function (m) { items(plan).filter(function (x) { return x.ms === m.id; }).forEach(function (x) { out.push({ Milestone: m.code, Deliverable: x.what, Issue: x.stage || 'Single issue', From: x.dir === 'in' ? x.who : x.group, Decided: x.decided ? 'Yes' : 'Suggested' }); }); }); return out;
    }

    // ---- the screens ------------------------------------------------------------------------------------------------------------
    var ui0 = { gate: null, open: null, msg: null, drafts: {} };
    function J(v) { return E(JSON.stringify(v)); }
    function css() {
        if (typeof document === 'undefined' || document.getElementById('slps-style')) return; var st = document.createElement('style'); st.id = 'slps-style';
        st.textContent = '.slps-ms{width:100%;border-collapse:collapse;font-size:13px}.slps-ms td,.slps-ms th{padding:5px 8px 5px 0;text-align:left;vertical-align:middle}.slps-ms th{font-size:12px;font-weight:600;color:var(--color-text-secondary,#5b6270)}'
            + '.slps input,.slps select,.slps textarea,.slps-ms input{font:inherit;font-size:13px;padding:6px 8px;border-radius:7px;border:1px solid var(--color-border-strong,#c7cbd1);background-color:var(--color-surface-1,#fff);color:inherit;box-sizing:border-box;max-width:100%}.slps textarea{width:100%;min-height:58px}'
            + '.slps-v{border-radius:10px;padding:12px 14px;margin:12px 0;font-weight:600;font-size:15px}.slps-v.ready,.slps-v.actions{background:rgba(31,122,51,.12);color:#1F6B30}.slps-v.blocked{background:rgba(178,106,0,.13);color:#7A4800}.slps-v.none{background:var(--color-surface-2,#f4f5f6);color:var(--color-text-secondary,#5b6270)}body.theme-dark .slps-v.ready,body.theme-dark .slps-v.actions{color:#7EDB98}body.theme-dark .slps-v.blocked{color:#F2BE6E}'
            + '.slps-it{border:1px solid var(--color-border,#e3e5e8);border-radius:10px;margin:0 0 8px;background:var(--color-surface-1,#fff)}.slps-it>summary{cursor:pointer;padding:10px 12px;display:flex;gap:8px 12px;align-items:center;flex-wrap:wrap}.slps-it>summary b{flex:1 1 260px;font-size:13.5px}.slps-in{padding:0 12px 12px}.slps-s{font-size:12.5px;color:var(--color-text-secondary,#5b6270)}'
            + '.slps-lab{display:block;font-size:12.5px;font-weight:600;margin:8px 0 3px}.slps-row{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1.2fr) 150px auto;gap:8px;align-items:end}@media(max-width:800px){.slps-row{grid-template-columns:minmax(0,1fr)}}.slps-act{display:flex;gap:6px 10px;flex-wrap:wrap;align-items:center;padding:6px 0;border-top:1px solid var(--color-border,#e3e5e8);font-size:13px}.slps-act>span:first-child{flex:1 1 240px}.slps-msg{padding:9px 12px;border-radius:9px;margin:8px 0;background:rgba(26,110,242,.09)}.slps-msg.err{background:rgba(178,60,0,.12);color:#9A3412}body.theme-dark .slps-msg.err{color:#F2925F}';
        document.head.appendChild(st);
    }
    function pill(k, t) { return '<span class="slap-pill ' + k + '">' + E(t) + '</span>'; }
    function btn(call, t, p, dis) { return '<button type="button" class="slap-btn' + (p ? ' p' : '') + '"' + (dis ? ' disabled' : '') + ' onclick="SLPlanSchedule.ui.' + call + '">' + E(t) + '</button>'; }
    function msHtml() {
        css(); var P = dateProblems();
        return '<div class="slps" data-slps-ms="1"><table class="slps-ms"><thead><tr><th>Short name</th><th>Milestone</th><th>Date</th><th></th></tr></thead><tbody>' + allMs().map(function (m) {
            var f = function (k, w) { return '<input type="' + (k === 'date' ? 'date' : 'text') + '" aria-label="' + E(m.code + ' ' + k) + '" data-slps-f="' + E(m.id + '|' + k) + '" value="' + E(m[k]) + '" style="width:' + w + '"' + (m.off ? ' disabled' : '') + ' onchange="SLPlanSchedule.ui.ms(' + J(m.id) + ',' + J(k) + ',this.value)">'; };
            return '<tr' + (m.off ? ' style="opacity:.55"' : '') + '><td>' + f('code', '84px') + '</td><td>' + f('name', '100%') + '</td><td>' + f('date', '148px') + '</td><td>' + (m.off ? btn('hold(' + J(m.id) + ',true)', 'Turn on') : m.std ? btn('hold(' + J(m.id) + ',false)', 'Turn off') : btn('drop(' + J(m.id) + ')', 'Remove')) + '</td></tr>'; }).join('') + '</tbody></table>'
            + P.map(function (t) { return '<div class="slps-msg err">' + E(t) + '</div>'; }).join('')
            + '<div class="slps-row" style="grid-template-columns:110px minmax(0,1fr) 190px auto;margin-top:8px"><div><label class="slps-lab" for="slps-nc">New milestone</label><input id="slps-nc" type="text" placeholder="TRR" style="width:100%"></div><div><label class="slps-lab" for="slps-nn">Its full name</label><input id="slps-nn" type="text" placeholder="Test readiness review" style="width:100%"></div><div><label class="slps-lab" for="slps-na">After</label><select id="slps-na" style="width:100%">' + allMs().map(function (m) { return '<option value="' + E(m.id) + '">' + E(m.code) + '</option>'; }).join('') + '</select></div><div>' + btn('add()', 'Add') + '</div></div>'
            + '<div class="slps-s" style="margin-top:6px">The whole program shares these milestones: a date changed here moves the deliverables in every plan. What was due at a milestone that is turned off is due at the next one.</div></div>';
    }
    function itemHtml(G, x) {
        var g = G.m.id, st = x.missing ? (x.needs.length ? pill('open', 'Needs ' + x.needs.join(' and ')) : pill('ok', 'Explained, with an action')) : pill('ok', 'Provided'), dk = whyKey(g, x.out), d = ui0.drafts[dk] || {};
        var h = '<details class="slps-it" data-slps-item="' + E(x.id) + '"' + (ui0.open === x.id ? ' open' : '') + ' ontoggle="SLPlanSchedule.ui.tog(' + J(x.id) + ',this.open)"><summary><b>' + E(x.what) + '</b>' + (x.carried ? pill('open', 'Owed since ' + msOf(x.carried).code) : '') + (x.state === 'changed' ? pill('open', 'Changed since it was accepted') : '') + st + '</summary><div class="slps-in"><div class="slps-s">' + E([x.planName, x.dir === 'in' ? 'needed from ' + x.who : x.group].filter(function (t, i, L) { return L.indexOf(t) === i; }).join(' · ')) + (x.stage ? ' · ' + E(x.stage.toLowerCase()) + ' issue' : '') + (x.accept ? '<br>Accepted when: ' + E(x.accept) : '') + (x.by ? '<br>' + (x.state === 'changed' ? 'Was accepted by ' : 'Provided: ') + E(x.by) + ', ' + E(String(x.at).slice(0, 10)) : '') + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">'
            + (x.missing ? btn('give(' + J(x.id) + ')', x.dir === 'in' ? 'Mark as received' : 'Accept it', true) : x.state === 'provided' && x.ms === g ? btn('take(' + J(x.id) + ')', 'Undo') : '') + (x.tab && H.open ? btn('go(' + J(x.tab) + ')', 'Open its page') : '') + '</div>';
        if (x.missing) {
            h += '<label class="slps-lab">How will the program move forward without it?</label>' + (x.before ? '<div class="slps-s">At ' + E(x.before.gate.code) + ': ' + E(x.before.text) + ' ' + btn('same(' + J(g) + ',' + J(x.out) + ')', 'Still true') + '</div>' : '') + '<textarea data-slps-why="' + E(dk) + '" onchange="SLPlanSchedule.ui.why(' + J(g) + ',' + J(x.out) + ',this.value)">' + E(x.why ? x.why.text : '') + '</textarea>' + (x.why ? '<div class="slps-s">' + E(x.why.by) + ', ' + E(String(x.why.at).slice(0, 10)) + '</div>' : '')
                + '<div class="slps-lab">Actions</div>' + (x.actions.length ? x.actions.map(actHtml).join('') : '<div class="slps-s">None yet. At least one is needed to go ahead without this deliverable.</div>')
                + '<div class="slps-row" data-slps-new="' + E(dk) + '"><div><label class="slps-lab">What will be done</label><input type="text" data-f="text" value="' + E(d.text) + '" style="width:100%"></div><div><label class="slps-lab">Owner</label><input type="text" data-f="owner" list="slps-own" value="' + E(d.owner) + '" style="width:100%"></div><div><label class="slps-lab">Due</label><input type="date" data-f="due" value="' + E(d.due) + '" style="width:100%"></div><div>' + btn('act(' + J(g) + ',' + J(x.out) + ',this)', 'Add action') + '</div></div>';
            var free = actions(function (a) { return a.state === 'open' && (a.outs || []).indexOf(x.out) < 0; });
            if (free.length) h += '<label class="slps-lab">Or use an action that is already open</label><select data-slps-link="' + E(dk) + '" style="width:100%" onchange="SLPlanSchedule.ui.link(this.value,' + J(x.out) + ')"><option value="">Pick an action</option>' + free.map(function (a) { return '<option value="' + E(a.id) + '">' + E(a.id + ': ' + a.text + ' (' + a.owner + ', due ' + a.due + ')') + '</option>'; }).join('') + '</select>';
        }
        return h + '</div></details>';
    }
    function actHtml(a) { return '<div class="slps-act" data-slps-act="' + E(a.id) + '"><span><b>' + E(a.id) + '</b> ' + E(a.text) + '</span><span class="slps-s">' + E(a.owner) + ' · due ' + E(a.due) + '</span>' + (a.state === 'done' ? pill('ok', 'Closed') + '<span class="slps-s">' + E(a.closed && a.closed.how) + '</span>' + btn('reopen(' + J(a.id) + ')', 'Reopen') : (overdue(a) ? pill('open', 'Overdue') : pill('todo', 'Open')) + btn('close(' + J(a.id) + ')', 'Close')) + '</div>'; }
    function gateHtml(fold) {
        css(); var L = milestones().filter(function (m, i) { return i > 0; }), g = ui0.gate && idx(ui0.gate) > 0 ? ui0.gate : (L.filter(function (m) { return !reviews(m.id).length; })[0] || L[0]).id, G = gate(g), n = G.missing.length;
        var F = fold || function (k, t, items, row) { return items.map(row).join(''); };
        var h = '<div class="slps" data-slps-gate="' + E(g) + '"><datalist id="slps-own">' + owners().map(function (o) { return '<option value="' + E(o) + '">'; }).join('') + '</datalist><label class="slps-lab" for="slps-pick">Milestone</label><select id="slps-pick" onchange="SLPlanSchedule.ui.pick(this.value)">' + L.map(function (m) { return '<option value="' + E(m.id) + '"' + (m.id === g ? ' selected' : '') + '>' + E(m.code + ', ' + m.name + (m.date ? ', ' + m.date : ', no date yet')) + '</option>'; }).join('') + '</select>';
        h += (ui0.msg ? '<div class="slps-msg' + (ui0.msg.err ? ' err' : '') + '" role="status">' + E(ui0.msg.text) + '</div>' : '') + '<div class="slps-v ' + G.verdict + '" data-slps-verdict="' + G.verdict + '">' + E(VERDICT[G.verdict]) + (G.verdict === 'blocked' ? ': ' + G.blocked.length + ' of the ' + n + ' missing deliverable' + (n === 1 ? '' : 's') + ' still need' + (G.blocked.length === 1 ? 's' : '') + ' an explanation or an action' : '') + '</div>';
        if (G.undecided.length) h += '<div class="slps-s" data-slps-und="1" style="margin:0 0 10px">Not counted here, because the plan has not decided a milestone for them yet: ' + E(G.undecided.join(', ')) + '.</div>';
        if (n) h += F('gate-miss|' + g, 'Not provided', G.missing, function (x) { return itemHtml(G, x); }, { open: true });
        if (G.provided.length) h += F('gate-ok|' + g, 'Provided', G.provided, function (x) { return itemHtml(G, x); });
        if (G.verdict !== 'none') h += '<label class="slps-lab" for="slps-note">Notes for the record</label><textarea id="slps-note"></textarea><div style="margin:8px 0 16px">' + btn('record(' + J(g) + ')', 'Record the ' + G.m.code + ' review', true, G.verdict === 'blocked') + '</div>';
        if (G.reviews.length) h += F('gate-rec|' + g, 'Recorded reviews', G.reviews.slice().reverse(), function (r) { return '<div class="slps-act" data-slps-rec="' + r.n + '"><span><b>Review ' + r.n + '</b> ' + E(r.outcome) + (r.note ? '. ' + E(r.note) : '') + '</span><span class="slps-s">' + E(r.by) + ', ' + E(String(r.at).slice(0, 10)) + '</span>' + (H.recordDoc ? btn('doc(' + J(g) + ',' + r.n + ')', 'Word (.docx)') : '') + '</div>'; });
        var acts = actions(); if (acts.length) h += F('gate-act', 'All actions', acts, actHtml);
        return h + '</div>';
    }
    function owners() { var o = {}; actions().forEach(function (a) { o[a.owner] = 1; }); raw().forEach(function (d) { if (d.role) o[d.role] = 1; if (d.dir === 'in' && d.who) o[d.who] = 1; }); return Object.keys(o).sort(); }
    function doIt(f, ok) { try { var r = f(); ui0.msg = ok ? { text: ok(r) } : null; } catch (e) { ui0.msg = { text: e.message, err: true }; H.changed(); } if (ok) H.changed(); }
    var ui = {
        pick: function (g) { ui0.gate = g; ui0.msg = null; ui0.open = null; H.changed(); }, tog: function (id, on) { if (on) ui0.open = id; else if (ui0.open === id) ui0.open = null; },
        ms: function (id, f, v) { doIt(function () { setMs(id, f, v); }); }, hold: function (id, on) { doIt(function () { holdMs(id, on); }); }, drop: function (id) { doIt(function () { dropMs(id); }); },
        add: function () { var v = function (i) { var e = document.getElementById(i); return e ? e.value : ''; }, c = v('slps-nc'), n = v('slps-nn'), a = v('slps-na'); doIt(function () { addMs(c, n, a); }); },
        give: function (id) { doIt(function () { provide(id); }); }, take: function (id) { doIt(function () { unprovide(id); }); }, go: function (t) { if (H.open) H.open(t); },
        why: function (g, o, t) { doIt(function () { setWhy(g, o, t); }); }, same: function (g, o) { var w = lastWhy(g, o); if (w) doIt(function () { setWhy(g, o, w.text); }); },
        act: function (g, out, el) { var b = el.closest('[data-slps-new]'), o = {}; b.querySelectorAll('[data-f]').forEach(function (i) { o[i.getAttribute('data-f')] = i.value; }); ui0.drafts[whyKey(g, out)] = o; doIt(function () { addAction(g, out, o); delete ui0.drafts[whyKey(g, out)]; }); if (ui0.msg === null) H.changed(); },
        link: function (id, out) { if (id) doIt(function () { linkAction(id, out); }); },
        close: async function (id) { var how = H.ask ? await H.ask('How was ' + id + ' closed?') : ''; if (how == null || !T(how)) return; doIt(function () { closeAction(id, how); }); }, reopen: function (id) { doIt(function () { reopenAction(id); }); },
        record: function (g) { var n = document.getElementById('slps-note'), t = n ? n.value : ''; doIt(function () { return record(g, t); }, function (r) { return msOf(g).code + ' review ' + r.n + ' recorded. ' + r.outcome + '.'; }); },
        doc: function (g, n) { if (H.recordDoc) H.recordDoc(g, reviews(g)[n - 1]); }
    };
    root.SLPlanSchedule = { groups: groups, begin: begin, linkProblems: linkProblems, suggestLink: suggestLink, ganttRows: ganttRows, VERSION: VERSION, init: init, register: register, milestones: milestones, allMs: allMs, msOf: msOf, eff: eff, setMs: setMs, holdMs: holdMs, addMs: addMs, dropMs: dropMs, dateProblems: dateProblems, stages: stages, msWords: msWords, startOf: startOf, move: move,
        raw: raw, items: items, provide: provide, unprovide: unprovide, setWhy: setWhy, whyOf: whyOf, addAction: addAction, linkAction: linkAction, editAction: editAction, closeAction: closeAction, reopenAction: reopenAction, actions: actions, overdue: overdue, gate: gate, record: record, reviews: reviews, VERDICT: VERDICT,
        gantt: gantt, msRows: msRows, dueRows: dueRows, msHtml: msHtml, gateHtml: gateHtml, ui: ui, state: ui0 };
    if (typeof module !== 'undefined' && module.exports) module.exports = root.SLPlanSchedule;
})(typeof window !== 'undefined' ? window : globalThis);
