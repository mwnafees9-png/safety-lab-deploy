// ram_autopilot.js (SLRamAuto v1.0, 25 Dec 2026): the RAM Autopilot. Six steps on the left, the report on the right.
//
// Waqas, 25 Dec 2026: "we need a full RAM autopilot suite as well"; "make sure we create AI skills for these and proper
// simulation and human interface as we have for all the other analyses, make it simple and seamless"; "link every thing back
// to the RAM plan".
//
// THE RULES
//   The RAM plan decides what is asked. Dispatch not predicted: no dispatch or fleet step. One aircraft only: no fleet step.
//   Nothing is made up. An item with no failure rate or no repair time is named and left out of the number, never guessed.
//   One place for each fact: repair times are the maintainability ledger's (projectConfig.ram.tasks), what may be out at
//   departure is the dispatch list's (projectConfig.mmel), maintenance answers are the MSG-3 analysis's (projectConfig.msg3).
//   The fault trees decide whether an item may be out: an answer they refuse is not taken.
//   The number is worked out twice, by formula and by flying the fleet (ram_engine.js), and the two are compared.
//   AI finds, proposes and explains. It never sets a number: a repair time is read by code from the exact words of a document,
//   any other text with a number this page did not work out is refused, and a person accepts every draft.
// Kept in projectConfig.ramAuto = { rates, typeTimes, ops, rule, assumed, sim, notes } (merged entry by entry: crdt_sync.js).
(function (root) {
    'use strict';
    var VERSION = '1.0';
    var EN = root.SLRamEngine || (typeof require === 'function' ? require('./ram_engine.js') : null);
    function g(name) { try { if (root.SLEnv && root.SLEnv.get) { var v = root.SLEnv.get(name); if (v !== undefined) return v; } } catch (_) {} try { return root[name]; } catch (_) { return undefined; } }
    function pc() { var v = g('projectConfig'); return v && typeof v === 'object' ? v : null; }
    function arr(n) { var v = g(n); return Array.isArray(v) ? v : []; }
    function U() { return root.SLAutopilotUI || null; }
    function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function J(v) { return E(JSON.stringify(v)); }
    function T(s) { return String(s == null ? '' : s).trim(); }
    function safe(f, d) { try { var v = f(); return v === undefined ? d : v; } catch (_) { return d; } }
    function fail(m) { var e = new Error(m); e.userFacing = true; return e; }
    function who() { return U() && U().who ? U().who() : 'Engineer'; }
    function now() { return new Date().toISOString(); }
    function stamp() { return { by: who(), at: now() }; }
    function save() { memo = {}; if (U() && U().save) U().save(); else safe(function () { root.scheduleAutosave(); }); }
    function listJoin(a) { a = a.filter(Boolean); return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
    function look() { var c = pc(); return c && c.ramAuto && typeof c.ramAuto === 'object' ? c.ramAuto : {}; }
    function store() { var c = pc(); if (!c) throw fail('No project is open.'); if (!c.ramAuto || typeof c.ramAuto !== 'object') c.ramAuto = {}; return c.ramAuto; }
    function sub(k) { var s = store(); if (!s[k] || typeof s[k] !== 'object') s[k] = {}; return s[k]; }
    function A(k) { var c = pc(); return T(c && c.planAuto && c.planAuto.answers && c.planAuto.answers[k]); }
    function hash(o) { var s = JSON.stringify(o), h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + s.length.toString(36); }

    // ---- what the project holds: worked out once per change ---------------------------------------------------------------
    var memo = {};
    function gen() { return safe(function () { return root.SLDataChange.gen(); }, 0) + '|' + arr('itemsData').length + '|' + arr('ftaPages').length; }
    function M(k, f) { var n = gen(); if (memo._g !== n) memo = { _g: n }; return Object.prototype.hasOwnProperty.call(memo, k) ? memo[k] : (memo[k] = f()); }

    var KINDS = { supplier: 'Supplier guarantee', field: 'Field data', calculated: 'Calculated', library: 'Library entry', judgment: 'Assumed' };
    // the basic events that are this item failing: once per logical event
    function eventsByItem() { return M('ev', function () {
        var by = {}, seen = {}; arr('ftaPages').forEach(function (p) { (function w(n) { if (!n) return; var it = n.realizedByItemId; if (it != null && n.type !== 'gate') { var k = it + '|' + (n.logicalId != null ? n.logicalId : n.id); if (!seen[k]) { seen[k] = 1; (by[String(it)] = by[String(it)] || []).push(n); } } (n.children || n._children || []).forEach(w); })(p && p.root); });
        return by; }); }
    function eventsOf(i) { var b = eventsByItem(); return (b[String(i.internalId)] || []).concat(i.itemId ? b[String(i.itemId)] || [] : []); }
    // a failure rate for the dispatch prediction, and where it comes from. The first that holds one: an entry made here, the
    // item's own, then the fault tree events that are the item failing (when the plan keeps one rate for both).
    function rateOf(i) {
        var r = (look().rates || {})[i.itemId]; if (r && r.v > 0) return { v: r.v, kind: r.kind, ref: r.ref || '', here: true };
        if (Number(i.rate) > 0) { var s = i.rateSource || {}; return { v: Number(i.rate), kind: KINDS[s.kind] ? s.kind : 'judgment', ref: s.ref || '' }; }
        if (A('ramp.split') === 'two') return null;
        var ev = eventsOf(i).filter(function (n) { return n.inputMode !== 'probability' && Number(n.lambda) > 0; }); if (!ev.length) return null;
        var src = ev[0].rateSource || {}; return { v: ev.reduce(function (t, n) { return t + Number(n.lambda); }, 0), kind: KINDS[src.kind] ? src.kind : 'judgment', ref: 'Fault tree ' + (ev.length > 1 ? 'events ' : 'event ') + ev.map(function (n) { return n.displayId || n.id; }).join(', '), tree: true };
    }
    function treeRate(i) { return eventsOf(i).filter(function (n) { return n.inputMode !== 'probability' && Number(n.lambda) > 0; }).length > 0; }
    var POS = '(?:left|right|lh|rh|captain|first officer|copilot|pilot|inboard|outboard|forward|aft|center)', SIDE = new RegExp('\\s*\\((?:(?:engine|no\\.?|unit|side|' + POS + ')\\s*)*[A-D0-9]?\\)$|,?\\s+' + POS + '(?:\\s+(?:side|wing|tank|engine|' + POS + '))*$|,?\\s*\\b(?:channel|lane|system|set|no\\.?|side)\\s+[A-D0-9]$|,?\\s+(?:[A-D]|\\d{1,2})$', 'i');
    function alike(name) { var a = T(name), b = a, was; do { was = b; b = b.replace(SIDE, '').replace(/,\s*$/, '').trim(); } while (b !== was && b); return b || a; }
    // units on one aircraft that are the same part: same system, same kind, same rate, and names that differ only by position
    function groups() { return M('groups', function () {
        var by = {}, L = [], sys = {}, tasks = {}, mm = {}, ra = look(), split = ra.split || {}; arr('systemsData').forEach(function (s) { sys[s.id] = s.name || s.id; });
        ((pc() || {}).ram || {}).tasks && pc().ram.tasks.forEach(function (t) { if (t && t.itemId && taskHours(t) > 0 && isRepair(t) && !tasks[t.itemId]) tasks[t.itemId] = t; });
        ((pc() || {}).mmel || {}).items && pc().mmel.items.forEach(function (m) { if (!m) return; if (m.gk) mm[m.gk] = m; if (m.itemId) mm['#' + m.itemId] = m; });
        arr('itemsData').forEach(function (i) {
            if (!i || !i.itemId || /^(software|event)$/i.test(i.type || '')) return;   // software does not wear out or get replaced at the gate
            var r = rateOf(i), nm = alike(i.name), k0 = (i.owningSystemId || '') + '|' + nm + '|' + (i.type || '') + '|' + (r ? r.v : ''), k = split[k0] ? i.itemId : k0;
            var x = by[k]; if (!x) L.push(x = by[k] = { k: k, name: split[k0] ? i.name : nm, sys: sys[i.owningSystemId] || 'Aircraft', type: i.type || 'Other', ids: [], items: [], n: 0, rate: 0, src: null });
            x.ids.push(i.itemId); x.items.push(i); x.n++; if (r) { x.rate += r.v; x.src = x.src || r; }
        });
        L.forEach(function (x) {
            x.id = x.ids[0]; if (x.n === 1) x.name = x.items[0].name;
            var t = x.ids.map(function (i) { return tasks[i]; }).filter(Boolean)[0], tt = (ra.typeTimes || {})[x.type];
            if (t) { x.mttr = taskHours(t); x.tsrc = t.demonstrated > 0 ? 'Timed' + (t.by ? ' by ' + t.by : '') : t.timeSrc || 'Maintainability ledger, ' + t.id; } else if (tt && tt.v > 0) { x.mttr = tt.v; x.tsrc = 'Estimate for all ' + x.type.toLowerCase() + ' units'; x.byType = true; }
            var m = mm[x.k] || x.ids.map(function (i) { return mm['#' + i]; }).filter(Boolean)[0], r = (ra.rule || {})[x.k];
            x.mmel = m || null; x.rule = r && r.v || (m ? (+m.required > 0 ? 'one' : 'go') : ''); x.out = m && x.rule !== 'fix' ? (x.rule === 'go' ? x.n : Math.min(x.n, Math.max(0, (+m.installed || x.n) - (+m.required || 0)))) : 0;
            if (m && m.protection && m.protection.ok === false) x.out = 0;
            x.miss = [].concat(x.rate > 0 ? [] : ['failure rate'], x.mttr > 0 || x.out >= x.n ? [] : ['repair time']);
        });
        return L; }); }
    // the ledger holds inspections too: only a task that replaces or repairs the unit gives its repair time
    function isRepair(t) { var n = t.name || ''; return /replac|swap|change|repair|remov/i.test(n) || (!(+t.interval > 0) && !/inspect|check|test|rigging|overhaul|servic|lubric/i.test(n)); }
    function taskHours(t) { return Number(t.demonstrated) > 0 ? Number(t.demonstrated) : Number(t.activeRepair) || 0; }
    function used() { return groups().filter(function (x) { return !x.miss.length; }); }

    // ---- how the aircraft is flown -----------------------------------------------------------------------------------------
    var OPS = [['L', 'Average flight, in hours', 0.1, 24, 'From the flight phases or the route network.'], ['fh', 'Flight hours a year, for each aircraft', 50, 6500, ''], ['away', 'Stop at the far end, in hours', 0.1, 72, 'The planned time on the ground before it flies back.'], ['prep', 'Getting ready and closing up, in hours for each repair', 0, 48, 'Access, paperwork and the test after the repair.'], ['order', 'Bringing in a missing part or team, in hours', 0, 720, 'How long the aircraft waits when what it needs is not there.']];
    function opsVal(k) { var o = (look().ops || {})[k]; if (o && o.v != null) return o.v; var c = pc() || {}, s = c.ramSettings || {}; if (k === 'L') { var m = Number(c.missionDuration) || Number(s.flightH); return m > 0 ? m : null; } if (k === 'fh') return Number(s.annualFH) > 0 ? Number(s.annualFH) : null; return null; }
    function ops() { var o = { kit: A('ramp.ops') === 'kits' }; OPS.forEach(function (x) { o[x[0]] = opsVal(x[0]); }); return o; }
    function opsMissing() { return OPS.filter(function (x) { return opsVal(x[0]) == null; }).map(function (x) { return x[1]; }); }
    function opsProblem() { if (opsMissing().length) return ''; var o = ops(), t = EN.times(o); return t.ok ? '' : 'With ' + o.fh + ' flight hours a year and flights of ' + o.L + ' hours there is no time left on the ground at the main base. Check the three numbers.'; }
    function result() { return M('exact', function () { if (opsMissing().length || opsProblem() || !used().length) return null; return EN.exact(used(), ops()); }); }
    function target() { var v = parseFloat(A('ramp.target')); return v > 0 ? v / 100 : null; }
    function assumedOf() { return used().filter(function (x) { return x.src && x.src.kind === 'judgment'; }); }
    function mayState() { return !(assumedOf().length && (look().assumed || {}).v === 'hold'); }

    // ---- answers ------------------------------------------------------------------------------------------------------------
    function num(v, lo, hi) { var n = Number(String(v).replace(',', '.').trim()); if (T(v) === '' || !isFinite(n) || n < lo || n > hi) throw fail('That needs to be a number from ' + lo + ' to ' + hi + '.'); return n; }
    function by(k) { var x = groups().filter(function (y) { return y.k === k; })[0]; if (!x) throw fail('That item is no longer in the project.'); return x; }
    function setRate(k, v, kind, ref) {
        var x = by(k); if (!KINDS[kind]) throw fail('Say where the rate comes from.'); ref = T(ref); if (kind !== 'judgment' && !ref) throw fail('Name the document or data set the rate comes from.');
        v = Number(String(v).replace(',', '.')); if (!(v > 0 && v < 1)) throw fail('A failure rate is failures per flight hour, such as 2e-5.');
        var r = sub('rates'); x.ids.forEach(function (i) { r[i] = Object.assign(stamp(), { v: v, kind: kind, ref: ref }); }); save();
    }
    // a repair time belongs to the maintainability ledger: one line for the part, whatever number of units it has
    function setTime(k, v, src) {
        var x = by(k); v = num(v, 0.05, 2000); var c = pc(); if (!c.ram) c.ram = { tasks: [], field: [], dispatch: { targets: [], records: [] } }; if (!Array.isArray(c.ram.tasks)) c.ram.tasks = [];
        var t = c.ram.tasks.filter(function (q) { return q && x.ids.indexOf(q.itemId) >= 0 && isRepair(q); })[0];
        if (!t) { t = { id: 'RAM-' + Date.now().toString(36).toUpperCase() + '-' + (c.ram.tasks.length + 1), name: 'Replace ' + x.name, itemId: x.ids[0], beRef: '', activeRepair: 0, logistics: 0, admin: 0, interval: 0, demonstrated: null, by: '' }; safe(function () { root.SLLevelView.stamp('ramTask', t); }); c.ram.tasks.push(t); }
        t.activeRepair = v; t.demonstrated = null; t.timeSrc = T(src) || 'Estimated by ' + who(); t.timeAt = now(); save();
    }
    function setTypeTime(type, v) { var t = sub('typeTimes'); if (T(v) === '') delete t[type]; else t[type] = Object.assign(stamp(), { v: num(v, 0.05, 2000) }); save(); }
    function setOps(k, v) { var o = OPS.filter(function (x) { return x[0] === k; })[0]; if (!o) throw fail('No such setting.'); var s = sub('ops'); if (T(v) === '') delete s[k]; else s[k] = Object.assign(stamp(), { v: num(v, o[2], o[3]) }); save(); }
    function setAssumed(v) { if (['state', 'hold'].indexOf(v) < 0) throw fail('Pick one.'); store().assumed = Object.assign(stamp(), { v: v }); save(); }
    // what the fault trees say about leaving with units of this item out
    function treesSay(x, all) {
        var P = root.mmelProtection, refs = [], worst = null; x.items.forEach(function (i) { eventsOf(i).forEach(function (n) { refs.push(n.displayId || String(n.id)); }); });
        if (!refs.length || typeof P !== 'function') return { known: false, ok: true, refs: refs, text: 'No fault tree event is linked to it, so the fault trees could not check it.' };
        return M('prot|' + x.k + '|' + !!all, function () {
            refs.forEach(function (r) { var p = safe(function () { return P(r); }, null); if (!p) return; if (!worst || (p.ok === false && worst.ok !== false) || (p.ok === worst.ok && (p.minOrder || 99) < (worst.minOrder || 99))) worst = p; });
            if (!worst) return { known: false, ok: true, refs: refs, text: 'The fault trees could not be read for it.' };
            var bad = worst.ok === false || (all && x.n > 1 && worst.minOrder), sev = worst.sev || '';
            return { known: true, ok: !bad, refs: refs, order: worst.minOrder, sev: sev, text: !worst.minOrder ? 'It is in no Catastrophic or Hazardous combination of failures.' : worst.minOrder === 1 ? 'Alone, its failure is enough for a ' + sev + ' failure condition.' : all && x.n > 1 && worst.ok !== false ? 'With every unit out, a ' + sev + ' failure condition loses its protection.' : worst.minOrder === 2 ? 'With it out, one more failure is enough for a ' + sev + ' failure condition.' : 'With it out, ' + (worst.minOrder - 1) + ' more failures are still needed for a ' + sev + ' failure condition.' };
        });
    }
    function setRule(k, v) {
        var x = by(k); if (['fix', 'one', 'go'].indexOf(v) < 0 || (v === 'one' && x.n < 2)) throw fail('Pick one.');
        var c = pc(), m = x.mmel;
        if (m && ['proposed', 'approved'].indexOf(m.state) >= 0) throw fail(m.id + ' is ' + m.state + ' on the dispatch list. Change it there.');
        if (v !== 'fix') {
            var t = treesSay(x, v === 'go'); if (!t.ok) throw fail('The fault trees do not allow it. ' + t.text);
            if (!c.mmel) c.mmel = { items: [], budgetShare: 0.10 }; if (!Array.isArray(c.mmel.items)) c.mmel.items = [];
            if (!m) { c.mmelCounter = (c.mmelCounter || 0) + 1; m = { id: 'MMEL-' + String(c.mmelCounter).padStart(3, '0'), title: x.name, ata: '', itemId: x.ids[0], beRef: t.refs[0] || '', category: 'C', catDays: 10, mProc: '', oProc: '', state: 'draft', history: [], protection: null, quant: null, gk: k, made: 'RAM Autopilot' }; safe(function () { root.SLLevelView.stamp('mmel', m); }); c.mmel.items.push(m); }
            m.gk = k; m.installed = x.n; m.required = v === 'go' ? 0 : x.n - 1; m.protection = t.known ? { ok: true, minOrder: t.order || null, sev: t.sev, verdict: t.text } : null;
        } else if (m) { if (m.made !== 'RAM Autopilot') throw fail(m.id + ' on the dispatch list lets it be out. Change it there.'); c.mmel.items.splice(c.mmel.items.indexOf(m), 1); }
        sub('rule')[k] = Object.assign(stamp(), { v: v }); save();
    }
    function apart(k, on) { var s = sub('split'); if (on) s[k] = true; else delete s[k]; save(); }
    // the items whose answer still moves the number, worst first
    // Asked only where the answer matters (0.01 points or more) and the fault trees leave a choice. The rest must work.
    var SMALL = 0.0001;
    function choice(x) { return (x.n > 1 && treesSay(x, false).ok) || treesSay(x, true).ok; }
    function undecided() { return M('und', function () { var r = result(); if (!r) return []; return r.by.filter(function (b) { return b.p >= SMALL && !b.g.rule && choice(b.g); }).map(function (b) { return { worth: b.p, g: b.g }; }); }); }
    function restMust() { undecided().forEach(function (u) { sub('rule')[u.g.k] = Object.assign(stamp(), { v: 'fix' }); }); save(); }

    // ---- scheduled checks: the MSG-3 questions (msg3_module.js holds the answers and the category) ---------------------------
    function msg3On() { return A('ramp.msg3') === 'msg3'; }
    function msis() { var m = ((pc() || {}).msg3 || {}).msis; return Array.isArray(m) ? m : []; }
    // items behind a Catastrophic or Hazardous failure condition whose fault tree event stays hidden until a check
    function hiddenItems() { return M('hidden', function () { var ms = {}; msis().forEach(function (m) { if (m.itemId) ms[m.itemId] = m; }); return groups().filter(function (x) { return !x.ids.some(function (i) { return ms[i]; }) && x.items.some(function (i) { return eventsOf(i).some(function (n) { return n.repairModel === 'periodic' || n.latent === true || Number(n.tau) > 0; }); }); }); }); }
    function checks() { return M('checks', function () {
        var out = []; msis().forEach(function (m) { (m.ffs || []).forEach(function (f) { out.push({ id: m.id + '|' + f.id, m: m, f: f, name: m.name }); }); });
        hiddenItems().forEach(function (x) { out.push({ id: 'new|' + x.k, x: x, name: x.name, f: { evident: null, safety: null, operational: null } }); }); return out; }); }
    function askOf(c) {
        var f = c.f, n = c.name; if (f.evident == null) return { f: 'evident', q: 'In normal flying, will the crew notice that the ' + low(n) + ' has failed?', why: 'A failure nobody notices needs a scheduled check. One that is noticed does not always.', o: [[true, 'Yes, the crew will be told or will see it', 'The next question asks what it does to the flight.'], [false, 'No, nobody will know', 'A hidden failure. The next question asks whether a second failure on top of it is dangerous.']] };
        if (f.safety == null) return f.evident ? { f: 'safety', q: 'Will that failure, on its own, put anyone in danger?', why: 'This separates safety from delays and cost.', o: [[true, 'Yes', 'A scheduled task is required. With no task that works, the design has to change.'], [false, 'No', 'The next question asks about the operation.']] } : { f: 'safety', q: 'With the ' + low(n) + ' failed and nobody knowing, will one more failure put anyone in danger?', why: 'The backup may be gone on the day it is needed.', o: [[true, 'Yes', 'A scheduled check is required, and the fault trees set the longest time between checks.'], [false, 'No', 'A check is only worth it if it saves money.']] };
        if (f.evident && f.safety === false && f.operational == null) return { f: 'operational', q: 'Will it stop a flight, or limit one?', why: 'A task is then worth it if it costs less than the delays.', o: [[true, 'Yes', 'A task is optional, weighed against the delays it saves.'], [false, 'No, it only costs money', 'A task is optional, weighed against the repair cost.']] };
        return null;
    }
    function low(s) { s = T(s); return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
    function catOf(f) { if (f.evident == null || f.safety == null) return null; if (f.evident) return f.safety ? 5 : f.operational == null ? null : f.operational ? 6 : 7; return f.safety ? 8 : 9; }
    var CAT = { 5: 'Noticed, affects safety', 6: 'Noticed, affects the operation', 7: 'Noticed, costs money only', 8: 'Hidden, affects safety', 9: 'Hidden, does not affect safety' };
    function setCheck(id, field, v) {
        var c = checks().filter(function (x) { return x.id === id; })[0]; if (!c) throw fail('That item is no longer in the list.'); if (['evident', 'safety', 'operational'].indexOf(field) < 0 || typeof v !== 'boolean') throw fail('Answer yes or no.');
        var f = c.f, p = pc();
        if (c.x) { if (!p.msg3 || typeof p.msg3 !== 'object') p.msg3 = { msis: [] }; if (!Array.isArray(p.msg3.msis)) p.msg3.msis = []; var t = Date.now(); f = { id: 'FF-' + t, func: 'Does what ' + c.x.name + ' is there to do', failure: c.x.name + ' has failed', effect: '', cause: 'Failure of the unit', evident: null, safety: null, operational: null, tasks: [] }; var m = { id: 'MSI-' + t, name: c.x.name, itemId: c.x.ids[0], sel: { hidden: true }, ffs: [f], made: 'RAM Autopilot' }; safe(function () { root.SLLevelView.stamp('msg3', m); }); p.msg3.msis.push(m); st.check = m.id + '|' + f.id; }
        if (field === 'evident') { f.safety = null; f.operational = null; } if (field === 'safety') f.operational = null; f[field] = v; f.answered = Object.assign(stamp(), { with: 'RAM Autopilot' }); save();
    }

    // ---- the fleet ------------------------------------------------------------------------------------------------------------
    var FLEET = [['fleet', 'Aircraft in the fleet', 1, 500, ''], ['crews', 'Repair crews at the main base', 1, 500, 'Each crew fixes one thing at a time.'], ['pl', 'How often a part should be on the shelf, in percent', 50, 99.9, 'The tool works out how many of each part that takes.'], ['lead', 'Replacing a used spare, in days', 1, 730, 'From taking it off the shelf to having a new one there.']];
    function fleetVal(k) { var o = (look().fleet || {})[k]; if (o && o.v != null) return o.v; var s = (pc() || {}).ramSettings || {}; if (k === 'fleet') return Number(s.fleetSize || s.fleet) > 0 ? Number(s.fleetSize || s.fleet) : null; return null; }
    function setFleet(k, v) { var o = FLEET.filter(function (x) { return x[0] === k; })[0]; if (!o) throw fail('No such setting.'); var s = sub('fleet'); if (T(v) === '') delete s[k]; else { v = num(v, o[2], o[3]); if (k === 'fleet' || k === 'crews') v = Math.round(v); s[k] = Object.assign(stamp(), { v: v }); } save(); }
    function fleetMissing() { return FLEET.filter(function (x) { return fleetVal(x[0]) == null; }).map(function (x) { return x[1]; }); }
    function setup() { return { fleet: fleetVal('fleet'), crews: fleetVal('crews'), pl: fleetVal('pl') / 100, lead: fleetVal('lead'), years: Math.max(10, Math.ceil(300000 / (fleetVal('fleet') * EN.times(ops()).flights))), seed: 1 }; }   // enough flying for a steady answer, however small the fleet
    function simFp() { return hash([used().map(function (x) { return [x.k, x.n, x.rate, x.mttr, x.out]; }), ops(), setup(), EN.VERSION]); }
    function simNow() { var s = look().sim; if (!s || !s.main) return null; return Object.assign({ stale: s.fp !== M('simfp', simFp) }, s); }
    var run = null;
    // flown in slices so the page stays alive: the fleet as set, the same fleet with no limits (to compare with the formula), and other crew counts
    function fly(tick, sync) {
        if (fleetMissing().length || !result()) throw fail('Fill in the numbers above first.');
        var I = used(), O = ops(), S = setup(), fp = simFp(), jobs = [['main', Object.assign({ board: 10 }, S)], ['free', Object.assign({}, S, { crews: Infinity, pl: 1 })]], near = {};
        [1, 2, 3, S.crews - 1, S.crews + 1, S.crews * 2].forEach(function (n) { if (n >= 1 && n !== S.crews && !near[n]) { near[n] = 1; jobs.push(['c' + n, Object.assign({}, S, { crews: n })]); } }); jobs.push(['cInf', Object.assign({}, S, { crews: Infinity })]);
        var out = {}, i = 0, cur = null, me = run = { stop: false, p: 0 };
        function finish() {
            var pick = function (r) { var o = Object.assign({}, r); delete o.board; delete o.short; return o; }, sw = Object.keys(out).filter(function (k) { return /^c/.test(k); }).map(function (k) { return { crews: k === 'cInf' ? null : +k.slice(1), dr: out[k].dr, se: out[k].se }; }).concat([{ crews: S.crews, dr: out.main.dr, se: out.main.se }]).sort(function (a, b) { return (a.crews || 1e9) - (b.crews || 1e9); });
            var sh = EN.shelfFor(I, O, S), ex = EN.exact(I, O), sm = EN.same(ex, out.free);
            store().sim = Object.assign(stamp(), { fp: fp, set: S, ops: O, main: pick(out.main), short: out.main.short.slice(0, 40), board: out.main.board.filter(function (b) { return b.a < 12 && b.off < 240; }).map(function (b) { return [b.a, +b.off.toFixed(1), +b.on.toFixed(1), +b.plan.toFixed(1), +b.go.toFixed(1), b.late ? 1 : 0]; }), free: pick(out.free), exact: ex.dr, agree: { ok: sm.ok, diff: sm.diff }, crews: sw, spares: sh.reduce(function (t, n) { return t + n; }, 0) });
            run = null; save(); return look().sim;
        }
        function go() {
            if (me.stop) { run = null; if (tick) tick(null); return; }
            if (!cur) cur = EN.start(I, O, jobs[i][1]); var fin = cur.step(sync ? 1e9 : 40); me.p = (i + (fin ? 1 : Math.min(1, cur.done()))) / jobs.length;
            if (fin) { out[jobs[i][0]] = cur.result(); cur = null; i++; } if (i >= jobs.length) { var r = finish(); if (tick) tick(1, r); return r; }
            if (tick) tick(me.p); if (sync) return go(); setTimeout(go, 0);
        }
        return go();
    }

    // ---- the steps --------------------------------------------------------------------------------------------------------------
    var st = { step: 'rate', q: {}, msg: null, check: null, drafts: {} };
    function dispatchOn() { return A('ramp.dispatch') !== 'no'; }
    function fleetOn() { return ['exact', 'no'].indexOf(A('ramp.dispatch')) < 0; }
    function steps() { return M('steps', function () {
        var G = groups(), nr = G.filter(function (x) { return !(x.rate > 0); }).length, nt = G.filter(function (x) { return x.miss.indexOf('repair time') >= 0; }).length, as = assumedOf().length, ck = msg3On() ? checks().filter(function (c) { return askOf(c); }).length : 0, und = undecided().length, s = simNow();
        var ap = as && !(look().assumed || {}).v ? 1 : 0;
        return [{ key: 'rate', label: 'Reliability', left: nr + ap, sub: nr ? plural(nr, 'item') + ' with no rate' : ap ? '1 question' : 'How often things fail' }, { key: 'time', label: 'Repair times', left: nt, sub: nt ? plural(nt, 'item') + ' with no time' : 'How long a fix takes' }]
            .concat(msg3On() ? [{ key: 'check', label: 'Scheduled checks', left: ck, sub: ck ? plural(ck, 'item') + ' to answer' : 'What to look at before it fails' }] : [])
            .concat(dispatchOn() ? [{ key: 'disp', label: 'Dispatch', left: opsMissing().length + (opsProblem() ? 1 : 0) + und, sub: opsMissing().length ? plural(opsMissing().length, 'number') + ' to fill in' : und ? plural(und, 'item') + ' to decide' : 'Can it leave on time?' }] : [])
            .concat(fleetOn() ? [{ key: 'fleet', label: 'Fleet simulation', left: fleetMissing().length || (s && !s.stale ? 0 : 1), sub: fleetMissing().length ? plural(fleetMissing().length, 'number') + ' to fill in' : !s ? 'Not run yet' : s.stale ? 'Changed since the last run' : 'Aircraft, crews and spares' }] : [])
            .concat([{ key: 'report', label: 'Report', left: 0, sub: 'What is in it, and what is open' }]); }); }
    function left() { return steps().reduce(function (n, s) { return n + s.left; }, 0); }

    // ---- words for numbers ------------------------------------------------------------------------------------------------------
    function pct(v, d) { return (100 * v).toFixed(d == null ? 2 : d) + '%'; }
    function rt(v) { return v > 0 ? v.toExponential(1).replace('e-', 'E-').replace('e+', 'E+') : ''; }
    function h1(v) { return (Math.round(v * 10) / 10).toString(); }
    function perYear() { var r = result(), f = fleetVal('fleet') || 1; return r ? (1 - r.dr) * r.t.flights * f : 0; }

    // ---- AI: finds, proposes, explains. Every draft waits for a person ---------------------------------------------------------------
    // the numbers in a text that the facts given to it do not hold
    function strange(text, facts) { var have = {}, F = String(facts); (F.match(/\d+(?:[.,]\d+)?(?:e-?\d+)?/gi) || []).forEach(function (n) { have[String(Number(n.replace(',', '.')))] = 1; }); return (String(text).match(/\d+(?:[.,]\d+)?(?:e-?\d+)?/gi) || []).filter(function (n) { return !have[String(Number(n.replace(',', '.')))]; }); }
    function docs() { return safe(function () { return root.SafetyLabSourceDocs.list() || []; }, []); }
    // hours stated in the exact words quoted, read by code: "2 h 30 min", "1.5 hours", "45 minutes"
    function hoursIn(q) { q = String(q).toLowerCase(); var h = /(\d+(?:[.,]\d+)?)\s*(?:h\b|hr|hour|man-?hour)/.exec(q), m = /(\d+(?:[.,]\d+)?)\s*(?:min\b|minute)/.exec(q); if (!h && !m) return null; var v = (h ? Number(h[1].replace(',', '.')) : 0) + (m ? Number(m[1].replace(',', '.')) / 60 : 0); return v > 0 ? Math.round(v * 100) / 100 : null; }
    async function ask(skill, facts, max) {
        try { if (typeof root.slLoadAI === 'function') await root.slLoadAI(); } catch (_) {}
        var P = root.SafetyLabAI, S = root.SLABSkills; if (!P || typeof P.complete !== 'function') throw fail('The AI is not set up in this project. Everything on this page works without it.');
        var body = S && S.bodyFor(skill); if (!body) throw fail('This AI skill is not in this build.');
        var txt = typeof facts === 'string' ? facts : JSON.stringify(facts), r = await P.complete({ feature: skill, system: body, messages: [{ role: 'user', content: txt }], maxTokens: max || 1200, temperature: 0.1 });
        var t = String(r && (r.text || (r.raw && r.raw.content && r.raw.content[0] && r.raw.content[0].text)) || ''), j = null; try { j = JSON.parse(t.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); } catch (_) {}
        if (!j) throw fail('The AI did not give an answer this page can use. Try again.');
        safe(function () { root.AiFidelity.recordProvenance({ kind: 'draft', feature: skill, section: 'RAM Autopilot', model: r.model || '' }); });
        return { j: j, stamp: S.stampFor ? S.stampFor(skill) : '', model: r.model || '' };
    }
    var AI = {
        time: async function () {
            var D = docs(); if (!D.length) throw fail('There are no documents in the project to search. Add the maintenance or supplier documents first.');
            var want = groups().filter(function (x) { return !x.mttr || x.byType; }); if (!want.length) throw fail('Every item has a repair time.');
            var r = await ask('ram.repair.find', { items: want.map(function (x) { return { key: x.id, name: x.name, system: x.sys }; }), documents: D.map(function (d) { return { name: d.name, text: String(d.text || '').slice(0, 30000) }; }) }, 2500), out = [];
            (r.j.found || []).forEach(function (f) { var x = want.filter(function (y) { return y.id === f.key; })[0], d = D.filter(function (y) { return y.name === f.document; })[0], q = T(f.quote); if (!x || !d || q.length < 8 || String(d.text || '').replace(/\s+/g, ' ').indexOf(q.replace(/\s+/g, ' ')) < 0) return; var v = hoursIn(q); if (v == null) return; out.push({ k: x.k, name: x.name, v: v, quote: q, doc: d.name }); });
            if (!out.length) throw fail('No repair time was found that can be shown in the exact words of a document.'); return { kind: 'time', list: out, stamp: r.stamp };
        },
        check: async function (id) {
            var c = checks().filter(function (x) { return x.id === id; })[0], a = c && askOf(c); if (!a) throw fail('Nothing to answer here.'); var x = c.x || groups().filter(function (y) { return y.ids.indexOf(c.m.itemId) >= 0; })[0];
            var facts = { question: a.q, item: { name: c.name, key: x ? x.id : c.m.itemId, system: x ? x.sys : '', description: x ? x.items[0].description || '' : '', failure: c.f.failure || '', effect: c.f.effect || '' }, faultTreeEvents: x ? [].concat.apply([], x.items.map(function (i) { return eventsOf(i).map(function (n) { return n.name; }); })) : [], alreadyAnswered: { crewNotices: c.f.evident, safety: c.f.safety } };
            var r = await ask('ram.msg3.answer', facts, 500); if (['yes', 'no'].indexOf(r.j.answer) < 0 || !T(r.j.reason)) throw fail('The AI could not tell from what the project holds.'); if (strange(r.j.reason, JSON.stringify(facts)).length) throw fail('The AI wrote a number that is not in the project, so its draft was refused.');
            return { kind: 'check', id: id, f: a.f, v: r.j.answer === 'yes', reason: T(r.j.reason), stamp: r.stamp };
        },
        rule: async function (k) {
            var x = by(k), t = treesSay(x, false), facts = { item: { name: x.name, key: x.id, system: x.sys, units: x.n, description: x.items[0].description || '' }, faultTrees: t.text, choices: x.n > 1 ? ['fix', 'one', 'go'] : ['fix', 'go'] };
            var r = await ask('ram.mmel.propose', facts, 500); if (facts.choices.indexOf(r.j.choice) < 0 || !T(r.j.reason)) throw fail('The AI could not tell from what the project holds.'); if (strange(r.j.reason, JSON.stringify(facts)).length) throw fail('The AI wrote a number that is not in the project, so its draft was refused.');
            if (r.j.choice !== 'fix' && !treesSay(x, r.j.choice === 'go').ok) throw fail('The AI proposed something the fault trees do not allow, so its draft was refused.'); return { kind: 'rule', k: k, v: r.j.choice, reason: T(r.j.reason), stamp: r.stamp };
        },
        improve: async function () { var r0 = result(); if (!r0) throw fail('There is no result to work from yet.'); var facts = { dispatchReliability: pct(r0.dr), goal: target() ? pct(target(), 1) : 'none', worst: r0.by.slice(0, 12).map(function (b) { return { name: b.g.name, system: b.g.sys, units: b.g.n, unitsThatMayBeOut: b.g.out, pointsLost: (100 * b.p).toFixed(3), repairHours: b.g.mttr, faultTrees: treesSay(b.g, false).text }; }) }; return words('ram.dispatch.improve', facts, 'improve'); },
        sim: async function () { var s = simNow(); if (!s || s.stale) throw fail('Run the simulation first.'); return words('ram.sim.explain', { fleet: s.set.fleet, crews: s.set.crews, onTime: pct(s.main.dr), oneAircraft: pct(s.exact), averageWaitForCrewHours: s.main.waitCrew.toFixed(2), averageWaitForPartHours: s.main.waitPart.toFixed(2), otherCrewCounts: s.crews.map(function (c) { return { crews: c.crews == null ? 'no limit' : c.crews, onTime: pct(c.dr) }; }), partsThatRanOut: s.short.slice(0, 8).map(function (x) { return x.name; }) }, 'sim'); }
    };
    async function words(skill, facts, key) { var r = await ask(skill, facts, 900), t = T(r.j.text); if (!t) throw fail('The AI returned nothing. Try again.'); var odd = strange(t, JSON.stringify(facts)); if (odd.length) throw fail('The AI wrote a number this page did not work out (' + odd.join(', ') + '), so its draft was refused.'); return { kind: 'note', key: key, text: t, stamp: r.stamp }; }
    function acceptDraft(key, edited) {
        var d = st.drafts[key]; if (!d) return; var note = 'proposed by AI (' + d.stamp + '), accepted by ' + who();
        if (d.kind === 'time') d.list.forEach(function (x) { setTime(x.k, x.v, x.doc + ': "' + x.quote + '"'); }); else if (d.kind === 'check') { setCheck(d.id, d.f, d.v); var c = checks().filter(function (x) { return x.id === (st.check || d.id); })[0]; if (c) { c.f.aiReason = d.reason; c.f.aiNote = note; } save(); }
        else if (d.kind === 'rule') { setRule(d.k, d.v); var r = sub('rule')[d.k]; r.reason = d.reason; r.ai = note; save(); } else { sub('notes')[d.key] = Object.assign(stamp(), { text: T(edited) || d.text, ai: d.stamp }); save(); }
        safe(function () { root.AiFidelity.recordProvenance({ kind: 'accept', feature: d.stamp.split('@')[0], section: 'RAM Autopilot', edited: !!edited && T(edited) !== d.text }); }); delete st.drafts[key];
    }

    // ---- the left side ---------------------------------------------------------------------------------------------------------------
    function css() {
        if (typeof document === 'undefined' || document.getElementById('rma-style')) return; var s = document.createElement('style'); s.id = 'rma-style';
        s.textContent = '.rma-top{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px 18px;margin:2px 0 14px;padding-bottom:12px;border-bottom:1px solid var(--color-border,#e3e5e8)}.rma-top b{display:block;font-size:24px;line-height:1.15}.rma-top span{font-size:12.5px;color:var(--color-text-secondary,#5b6270)}'
            + '.rma-steps{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px}.rma-steps button{font:inherit;display:flex;gap:9px;align-items:center;text-align:left;padding:7px 12px 7px 8px;border-radius:9px;border:1px solid var(--color-border,#e3e5e8);background:var(--color-surface-1,#fff);color:inherit;cursor:pointer}.rma-steps button.on{border-color:#1A6EF2;background:rgba(26,110,242,.07)}.rma-steps b{display:block;font-size:13px}.rma-steps small{font-size:11.5px;color:var(--color-text-secondary,#5b6270)}'
            + '.rma-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px 16px;margin:10px 0 14px;align-items:end}.rma-f label{font-size:12.5px;font-weight:600;display:block;text-transform:none;letter-spacing:0;margin:0}.rma-f small{display:block;font-weight:400;color:var(--color-text-secondary,#5b6270);margin-top:3px}.rma input,.rma select,.rma textarea{font:inherit;font-size:13.5px;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;border-radius:8px;border:1px solid var(--color-border-strong,#c7cbd1);background-color:var(--color-surface-1,#fff);color:inherit}'
            + '.rma-msg{padding:9px 12px;border-radius:9px;margin:0 0 12px;font-size:13px;background:rgba(26,110,242,.09)}.rma-msg.err{background:rgba(178,60,0,.12);color:#9A3412}body.theme-dark .rma-msg.err{color:#F2925F}.rma-ai{background:var(--color-surface-2,#f4f5f6);border-radius:10px;padding:12px 14px;margin:14px 0;font-size:13.5px}.rma-ai q{font-style:italic}.rma-ai li{margin:4px 0}.rma-plan{font-size:12.5px;color:var(--color-text-secondary,#5b6270);margin:0 0 12px}.rma-plan a{color:#1A6EF2}body.theme-dark .rma-plan a{color:#8FBBFF}.rma-h{font-size:14px;font-weight:700;margin:18px 0 4px}'
            + '.rma-run{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:12px 0}.rma-bar{flex:1 1 160px;height:8px;border-radius:9px;background:var(--color-surface-2,#ECECEA);overflow:hidden}.rma-bar i{display:block;height:100%;background:#1A6EF2;width:0}';
        document.head.appendChild(s);
    }
    function btn(call, t, p, dis) { return '<button type="button" class="slap-btn' + (p ? ' p' : '') + '"' + (dis ? ' disabled' : '') + ' onclick="SLRamAuto.ui.' + call + '">' + E(t) + '</button>'; }
    function fields(L, val, fn) { return '<div class="rma-f">' + L.map(function (x) { var v = val(x[0]); return '<label>' + E(x[1]) + '<input type="text" inputmode="decimal" data-rma="' + E(fn + '|' + x[0]) + '" value="' + E(v == null ? '' : v) + '" onchange="SLRamAuto.ui.set(' + J(fn) + ',' + J(x[0]) + ',this.value)">' + (x[4] ? '<small>' + E(x[4]) + '</small>' : '') + '</label>'; }).join('') + '</div>'; }
    function pick(id, L, cur) { return '<select aria-label="Pick an item" data-rma="pick|' + id + '" onchange="SLRamAuto.ui.at(' + J(id) + ',this.value)">' + L.map(function (x) { return '<option value="' + E(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + E(x[1]) + '</option>'; }).join('') + '</select>'; }
    function cur(id, L) { var c = st.q[id]; return L.some(function (x) { return x[0] === c; }) ? c : L.length ? L[0][0] : null; }
    function opts(L, picked, act) { return '<div class="slap-opts" role="radiogroup">' + L.map(function (o) { return '<button type="button" role="radio" aria-checked="' + (picked === o[0]) + '" class="slap-opt' + (picked === o[0] ? ' picked' : '') + '" data-rma-o="' + E(o[0]) + '"' + (o[3] ? ' disabled style="opacity:.55;cursor:default"' : '') + ' onclick="SLRamAuto.ui.' + act(o[0]) + '"><span class="slap-ol">' + E(o[1]) + '</span><span class="slap-oi">' + E(o[3] || o[2]) + '</span></button>'; }).join('') + '</div>'; }
    function H(q, why) { return '<div class="slap-q">' + E(q) + '</div>' + (why ? '<div class="slap-why">' + E(why) + '</div>' : ''); }
    var PLAN_SAYS = { rate: ['ramp.sup', 'ramp.split'], time: ['ramp.mttr'], check: ['ramp.msg3who'], disp: ['ramp.ops', 'ramp.mmelwho'], fleet: ['ramp.support'], report: ['ramp.promise'] };
    function planLine(step) {
        var P = root.SLPlanAuto, L = (PLAN_SAYS[step] || []).filter(function (k) { return A(k) && P && P.QBY && P.QBY[k]; }); if (!L.length) return '<div class="rma-plan">The RAM plan has not answered the questions behind this step yet. <a href="javascript:void(0)" onclick="SLRamAuto.ui.plan(' + J((PLAN_SAYS[step] || [])[0] || '') + ')">Open the RAM plan</a></div>';
        return '<div class="rma-plan"><b>From the RAM plan:</b> ' + L.map(function (k) { var q = P.QBY[k], o = (q.opts || []).filter(function (x) { return x[0] === A(k); })[0]; return E((o ? o[1] : A(k)).replace(/\.$/, '')) + '.'; }).join(' ') + ' <a href="javascript:void(0)" onclick="SLRamAuto.ui.plan(' + J(L[0]) + ')">Change it in the plan</a></div>';
    }
    function draftBox(key, btnText, call) {
        var d = st.drafts[key]; if (st.busy === key) return '<div class="rma-ai">The AI is working on it. <button type="button" class="slap-btn" onclick="try{window.slabAiStop&&window.slabAiStop()}catch(_){}">Stop</button></div>'; if (!d) return '<div class="slap-nav">' + btn(call, btnText) + '</div>';
        var yes = '<div class="slap-nav">' + btn('accept(' + J(key) + ')', d.kind === 'time' ? 'Accept ' + (d.list.length === 1 ? 'it' : 'all ' + d.list.length) : 'Accept', true) + btn('discard(' + J(key) + ')', 'Discard') + '</div>', head = '<b>AI draft</b> <span class="slap-pill open">Needs your review</span>';
        if (d.kind === 'time') return '<div class="rma-ai">' + head + '<ul>' + d.list.map(function (x, i) { return '<li><b>' + E(x.name) + ': ' + E(x.v) + ' h.</b> <q>' + E(x.quote) + '</q>, ' + E(x.doc) + ' <a href="javascript:void(0)" onclick="SLRamAuto.ui.drop(' + J(key) + ',' + i + ')">Leave out</a></li>'; }).join('') + '</ul>' + yes + '</div>';
        if (d.kind === 'note') return '<div class="rma-ai">' + head + '<textarea rows="7" data-rma-draft="' + E(key) + '">' + E(d.text) + '</textarea>' + yes + '</div>';
        return '<div class="rma-ai">' + head + '<div style="margin-top:6px"><b>' + (d.kind === 'check' ? (d.v ? 'Yes.' : 'No.') : { fix: 'It must work.', one: 'One may be out.', go: 'It may leave without it.' }[d.v]) + '</b> ' + E(d.reason) + '</div>' + yes + '</div>';
    }
    var VIEW = {
        rate: function () {
            var G = groups(), no = G.filter(function (x) { return !(x.rate > 0); }), as = assumedOf(), h = '';
            if (no.length) {
                var L = no.map(function (x) { return [x.k, x.name + (x.n > 1 ? ' (' + x.n + ')' : '') + ', ' + x.sys]; }), k = cur('rate', L), x = by(k), d = st.rate || {};
                h += H('How often will the ' + low(x.name) + ' fail?', plural(no.length, 'item has', 'items have') + ' no failure rate for this prediction. Each one is left out of the number, and named in the report, until it has one.') + pick('rate', L, k)
                    + (A('ramp.split') === 'two' && x.items.some(treeRate) ? '<div class="slap-note" style="margin-top:8px">The fault trees hold a cautious rate for it. The RAM plan keeps two rates for each part, so this one is the realistic rate.</div>' : '')
                    + '<div class="rma-f"><label>Failures per flight hour, for one unit<input type="text" data-rma="rate|v" value="' + E(d.v || '') + '" placeholder="2e-5"></label><label>Where it comes from<select data-rma="rate|kind">' + Object.keys(KINDS).map(function (q) { return '<option value="' + q + '">' + E(KINDS[q]) + '</option>'; }).join('') + '</select></label><label>Document or data set<input type="text" data-rma="rate|ref"></label></div><div class="slap-nav">' + btn('rate(' + J(k) + ')', 'Save the rate', true) + '</div>';
            } else if (!G.length) h += H('There are no items in this project yet', 'Add the parts on the Items page. Each one needs a system and a kind.') + '<div class="slap-nav">' + btn('go(' + J('items') + ')', 'Open the Items page', true) + '</div>';
            if (as.length) h += (no.length ? '<div style="height:18px"></div>' : '') + H(plural(as.length, 'failure rate is', 'failure rates are') + ' assumed. What may the report say?', 'The math works either way. This decides what the program claims.') + opts([['state', 'State the number, and say what it rests on', 'The report gives the prediction, calls it a prediction on assumed rates, and lists every one of them.'], ['hold', 'Hold the number back until the rates have a source', 'The report shows the method and what is missing. The number stays on this page only.']], (look().assumed || {}).v, function (v) { return 'pickOne(' + J('assumed') + ',' + J(v) + ')'; });
            if (!no.length && !as.length && G.length) h += H('Every item has a failure rate with a source', 'Nothing left to answer here.');
            return h;
        },
        time: function () {
            var no = groups().filter(function (x) { return x.miss.indexOf('repair time') >= 0; }), ty = {}, h = ''; groups().forEach(function (x) { if (!x.mttr || x.byType) (ty[x.type] = ty[x.type] || []).push(x); });
            var r = result(), worst = r ? r.by.map(function (b) { return b.g; }) : groups().slice().sort(function (a, b) { return b.rate - a.rate; });
            if (Object.keys(ty).length) h += H('How long does it take to replace a unit at the aircraft?', 'Hours of work, from opening the panel to the unit being in place. Start with one estimate for each kind of part. Then time the ones that matter most, below.') + '<div class="rma-f">' + Object.keys(ty).sort().map(function (t) { var v = (look().typeTimes || {})[t]; return '<label>' + E(t) + ' (' + ty[t].length + ')<input type="text" inputmode="decimal" data-rma="type|' + E(t) + '" value="' + E(v ? v.v : '') + '" onchange="SLRamAuto.ui.set(\'type\',' + J(t) + ',this.value)"></label>'; }).join('') + '</div>'; else h += H('Every item has a repair time', 'You can still correct one below.');
            h += draftBox('time', 'Find times in the project\'s documents (AI)', 'ai(\'time\')');
            var L = worst.map(function (x) { return [x.k, x.name + ', ' + x.sys + (x.mttr ? ': ' + h1(x.mttr) + ' h' : ': no time')]; }), k = cur('time', L); if (k) { var x = by(k); h += '<div class="rma-h">One item</div>' + pick('time', L, k) + '<div class="rma-f"><label>Hours to replace it<input type="text" inputmode="decimal" data-rma="time|v" value="' + E(x.mttr || '') + '"></label><label>Where it comes from<input type="text" data-rma="time|src" value="' + E(x.byType ? '' : x.tsrc || '') + '" placeholder="Mock-up trial, supplier document, estimate"></label></div><div class="slap-nav">' + btn('time(' + J(k) + ')', 'Save the time', true) + '</div>'; }
            return h;
        },
        check: function () {
            var C = checks(), open = C.filter(askOf); if (!C.length) return H('No hidden failures to look at', 'No fault tree event linked to an item is checked at an interval, and the MSG-3 analysis has no items yet. Add them there, or link the fault tree events to their items.') + '<div class="slap-nav">' + btn('go(' + J('ram-msg3') + ')', 'Open the MSG-3 page', true) + '</div>';
            var L = C.map(function (c) { return [c.id, c.name + (c.f.failure ? ': ' + c.f.failure : '') + (askOf(c) ? '' : ' (answered)')]; }); if (!C.some(function (c) { return c.id === st.check; })) st.check = (open[0] || C[0]).id;
            var c = C.filter(function (x) { return x.id === st.check; })[0], a = askOf(c), h = pick('check', L, st.check) + '<div style="height:10px"></div>';
            if (a) return h + H(a.q, a.why) + opts(a.o.map(function (o) { return [String(o[0]), o[1], o[2]]; }), null, function (v) { return 'check(' + J(c.id) + ',' + J(a.f) + ',' + v + ')'; }) + draftBox('check', 'Ask the AI for a first answer', 'ai(\'check\',' + J(c.id) + ')');
            var cat = catOf(c.f), nx = open[0]; return h + H(CAT[cat], cat === 8 || cat === 5 ? 'A scheduled task is required. Pick it on the MSG-3 page; for a hidden failure the fault trees set the longest time between checks.' : 'A scheduled task is a choice here, not a must. The MSG-3 page weighs it.') + '<div class="slap-nav">' + (nx ? btn('at(' + J('check') + ',' + J(nx.id) + ')', 'Next item', true) : '') + btn('go(' + J('ram-msg3') + ')', 'Open the MSG-3 page') + btn('again(' + J(c.id) + ')', 'Answer again') + '</div>';
        },
        disp: function () {
            var p = opsProblem(), h = H('How will the aircraft be flown?', 'Each aircraft flies out from its main base and back. A departure counts as late when a repair runs more than 15 minutes past the planned stop.') + fields(OPS, opsVal, 'ops') + (p ? '<div class="rma-msg err">' + E(p) + '</div>' : ''); if (opsMissing().length || p) return h;
            var r = result(); if (!r) return h; var und = undecided(), dec = r.by.map(function (b) { return b.g; }).concat(groups().filter(function (x) { return x.out >= x.n && x.rate > 0; })), seen = {}, L = [];
            und.forEach(function (u) { seen[u.g.k] = 1; L.push([u.g.k, u.g.name + (u.g.n > 1 ? ' (' + u.g.n + ')' : '') + ', costs ' + (100 * u.worth).toFixed(3) + ' points']); }); dec.forEach(function (x) { if (seen[x.k]) return; seen[x.k] = 1; L.push([x.k, x.name + ' (' + (x.rule ? 'decided' : 'no effect on departures') + ')']); });
            var k = cur('disp', L), x = by(k), t1 = treesSay(x, false), t2 = x.n > 1 ? treesSay(x, true) : t1;
            h += H('May the aircraft leave with ' + (x.n > 1 ? 'one of its ' + x.n + ' ' : 'the ') + low(x.name) + (x.n > 1 ? ' units' : '') + ' not working?', und.length ? plural(und.length, 'item is', 'items are') + ' still open, worst first. Until one is decided it counts as something that must work.' : 'Every item that moves the number by 0.01 points or more is decided. The rest count as things that must work.') + pick('disp', L, k)
                + '<div class="slap-note" style="margin:8px 0">' + E(t1.text) + '</div>'
                + opts([['fix', 'No, ' + (x.n > 1 ? 'every one must work' : 'it must work'), 'The repair happens before the next departure.']].concat(x.n > 1 ? [['one', 'Yes, with one out', 'It flies on and is fixed at the main base. A draft line goes on the dispatch list.', t1.ok ? '' : 'The fault trees do not allow it. ' + t1.text]] : []).concat([['go', x.n > 1 ? 'Yes, with all of them out' : 'Yes, without it', 'It never holds up a departure. A draft line goes on the dispatch list.', t2.ok ? '' : 'The fault trees do not allow it. ' + t2.text]]), x.rule, function (v) { return 'rule(' + J(k) + ',' + J(v) + ')'; })
                + draftBox('rule', 'Ask the AI for a proposal', 'ai(\'rule\',' + J(k) + ')') + (und.length > 1 ? '<div class="slap-nav">' + btn('rest()', 'All ' + und.length + ' open items must work') + '</div>' : '')
                + (x.n > 1 ? '<div class="slap-note">Counted as the same part: ' + E(x.ids.join(', ')) + '. <a href="javascript:void(0)" onclick="SLRamAuto.ui.apart(' + J(k) + ')">They are different parts</a></div>' : '');
            return h + '<div class="rma-h">What to improve first</div>' + ((look().notes || {}).improve ? '<div class="slap-note">In the report: ' + E(look().notes.improve.text) + '</div>' : '') + draftBox('improve', 'Draft it with AI', 'ai(\'improve\')');
        },
        fleet: function () {
            var h = H('How many aircraft, crews and spares?', 'One aircraft can look fine while a fleet does not: a crew is busy on another aircraft, or the part was used yesterday.') + fields(FLEET, fleetVal, 'fleet'), s = simNow(), can = !fleetMissing().length && result();
            h += '<div class="rma-run">' + (run ? btn('stop()', 'Stop') : btn('run()', s ? 'Run it again' : 'Run the simulation', !s || s.stale, !can)) + (run ? '<div class="rma-bar"><i data-rma-bar style="width:' + Math.round(100 * run.p) + '%"></i></div>' : '') + '</div>' + (!result() ? '<div class="slap-note">Finish the dispatch step first.</div>' : '');
            if (s) h += (s.stale ? '<div class="rma-msg">Something changed since this run. Run it again before you use it.</div>' : '') + '<div class="slap-note"><b>' + pct(s.main.dr) + '</b> of departures on time with ' + plural(s.set.crews, 'crew') + '. With no limit on crews or spares the simulation gives ' + pct(s.free.dr) + ' and the formula ' + pct(s.exact) + ': ' + (s.agree.ok ? 'they agree.' : 'they do not agree. Do not use this result; tell Safety Lab.') + '</div><div class="rma-h">What it means</div>' + draftBox('sim', 'Explain it with AI', 'ai(\'sim\')');
            return h;
        },
        report: function () { var o = openList(); return H(o.length ? 'What is still open' : 'Nothing is open', o.length ? 'The draft can be read, printed and exported now. It lists the same points.' : 'The report on the right can be issued.') + (o.length ? '<ul>' + o.map(function (x) { return '<li><a href="javascript:void(0)" onclick="SLRamAuto.ui.step(' + J(x[1]) + ')">' + E(x[0]) + '</a></li>'; }).join('') + '</ul>' : ''); }
    };
    function openList() {
        var G = groups(), out = [], nr = G.filter(function (x) { return !(x.rate > 0); }).length, nt = G.filter(function (x) { return x.miss.indexOf('repair time') >= 0; }).length, ck = msg3On() ? checks().filter(askOf).length : 0, s = simNow();
        if (nr) out.push([plural(nr, 'item has', 'items have') + ' no failure rate', 'rate']); if (assumedOf().length && !(look().assumed || {}).v) out.push(['What the report may say about assumed rates', 'rate']); if (nt) out.push([plural(nt, 'item has', 'items have') + ' no repair time', 'time']); if (ck) out.push([plural(ck, 'item') + ' with maintenance questions to answer', 'check']);
        if (dispatchOn()) { opsMissing().forEach(function (m) { out.push([m, 'disp']); }); if (opsProblem()) out.push([opsProblem(), 'disp']); if (undecided().length) out.push([plural(undecided().length, 'item') + ' where nobody has said whether it may be out', 'disp']); }
        if (fleetOn()) { fleetMissing().forEach(function (m) { out.push([m, 'fleet']); }); if (!fleetMissing().length && (!s || s.stale)) out.push([s ? 'The simulation has to be run again' : 'The simulation has not been run', 'fleet']); } return out;
    }
    // Pro+, like the rest of R&M. The demo aircraft show it to everyone.
    function locked() { return !!(root._ramHasAccess && !root._ramHasAccess() && !demo()); }
    // one of our own demo aircraft: its name, and the rates written for it
    function demo() { return safe(function () { var I = arr('itemsData'); return !!root.SLDemoCad.which() && I.length > 50 && I.filter(function (i) { return /^Assumed for this demo aircraft/.test((i.rateSource || {}).ref || ''); }).length > I.length * 0.9; }, false); }
    function leftHtml() {
        css(); if (locked()) return '<div class="slap slap-card"><div class="slap-head"><span class="slap-title">RAM Autopilot</span></div><div class="slap-note">Reliability, repair, dispatch and the fleet simulation are part of Pro+.</div></div>';
        var S = steps(), r = result(), t = target(); if (!S.some(function (s) { return s.key === st.step; })) st.step = S[0].key; var i = S.map(function (s) { return s.key; }).indexOf(st.step), mt = used().reduce(function (n, x) { return n + x.rate; }, 0);
        return '<div class="slap slap-card rma" data-rma-root="1"><div class="slap-head"><span class="slap-title">RAM Autopilot</span></div><div class="rma-top">'
            + (dispatchOn() ? '<div><b data-rma-dr>' + (r ? pct(r.dr) : 'Not yet') + '</b><span>departures on time' + (t ? ', goal ' + pct(t, 1) : '') + '</span></div>' + (r ? '<div><b>' + Math.round(perYear()).toLocaleString('en-US') + '</b><span>late or canceled a year' + (fleetVal('fleet') ? ', ' + fleetVal('fleet') + ' aircraft' : ', one aircraft') + '</span></div>' : '') : '')
            + '<div><b>' + (mt > 0 ? Math.round(1 / mt).toLocaleString('en-US') + ' h' : 'Not yet') + '</b><span>flown between failures of any kind</span></div><div><b>' + left() + '</b><span>still to answer</span></div></div>'
            + '<div class="rma-steps" role="tablist">' + S.map(function (s, n) { var on = s.key === st.step; return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? 'on' : '') + '" data-rma-step="' + s.key + '" title="Step ' + (n + 1) + ': ' + E(s.label + ', ' + s.sub) + '" onclick="SLRamAuto.ui.step(' + J(s.key) + ')"><span><b>' + E(s.label) + '</b><small>' + E(s.sub) + '</small></span><span class="slap-dot ' + (on ? 'on' : s.key === 'report' ? '' : s.left ? 'open' : 'done') + '" style="order:-1">' + (!on && !s.left && s.key !== 'report' ? '✓' : n + 1) + '</span></button>'; }).join('') + '</div>'
            + (st.msg ? '<div class="rma-msg' + (st.msg.err ? ' err' : '') + '">' + E(st.msg.text) + '</div>' : '') + planLine(st.step) + '<div data-rma-body="' + st.step + '">' + VIEW[st.step]() + '</div>'
            + '<div class="slap-nav" style="margin-top:18px">' + (i > 0 ? btn('step(' + J(S[i - 1].key) + ')', 'Back') : '') + (i < S.length - 1 ? btn('step(' + J(S[i + 1].key) + ')', 'Next: ' + S[i + 1].label, !S[i].left) : '') + '</div></div>';
    }

    // ---- the report ------------------------------------------------------------------------------------------------------------------
    function svg(w, h, body, title, C) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="' + E(title) + '"><rect width="100%" height="100%" fill="' + C.paper + '"/>' + body + '</svg>'; }
    function bars(C, title, rows, o) {
        o = o || {}; var W = 720, x0 = 250, x1 = 640, rh = 22, h = 40 + rows.length * rh + 8, mx = o.max || Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1, mn = o.min || 0;
        var s = '<text x="14" y="22" font-size="13" font-weight="700" fill="' + C.ink + '">' + E(title) + '</text>'; rows.forEach(function (r, i) { var y = 36 + i * rh, w = Math.max(1.5, (r[1] - mn) / (mx - mn) * (x1 - x0)), nm = r[0]; s += '<text x="' + (x0 - 8) + '" y="' + (y + 13) + '" font-size="' + (nm.length > 42 ? 8.5 : 10.5) + '" text-anchor="end" fill="' + C.ink + '">' + E(nm) + '</text><rect x="' + x0 + '" y="' + (y + 3) + '" width="' + w.toFixed(1) + '" height="14" rx="2" fill="' + (r[3] ? C.ok : C.on) + '"/><text x="' + (x0 + w + 6).toFixed(1) + '" y="' + (y + 14) + '" font-size="10.5" fill="' + C.ink + '">' + E(r[2]) + '</text>'; });
        return { svg: svg(W, h, s, title, C), w: W, h: h };
    }
    // ten days of the fleet: each line one aircraft, flights solid, a stop that ran late in the warning color
    function board(C, s) {
        var B = s.board || [], n = B.reduce(function (m, b) { return Math.max(m, b[0] + 1); }, 0); if (!n) return null; var W = 720, x0 = 92, x1 = 706, rh = 17, D = 240, X = function (t) { return x0 + Math.min(D, Math.max(0, t)) / D * (x1 - x0); }, H0 = 54 + n * rh + 26, o = '<text x="14" y="20" font-size="13" font-weight="700" fill="' + C.ink + '">Ten days of the simulated fleet</text>';
        for (var d = 0; d <= 10; d++) o += '<line x1="' + X(d * 24) + '" y1="40" x2="' + X(d * 24) + '" y2="' + (48 + n * rh) + '" stroke="' + C.panelS + '"/>' + (d < 10 ? '<text x="' + X(d * 24 + 12) + '" y="38" font-size="9" text-anchor="middle" fill="' + C.sub + '">Day ' + (d + 1) + '</text>' : '');
        for (var a = 0; a < n; a++) o += '<text x="' + (x0 - 8) + '" y="' + (57 + a * rh) + '" font-size="9.5" text-anchor="end" fill="' + C.ink + '">Aircraft ' + (a + 1) + '</text>';
        B.forEach(function (b) { var y = 48 + b[0] * rh; if (b[1] < D) o += '<rect x="' + X(b[1]).toFixed(1) + '" y="' + y + '" width="' + Math.max(0.8, X(b[2]) - X(b[1])).toFixed(1) + '" height="10" fill="' + C.on + '"/>'; if (b[5] && b[3] < D) o += '<rect x="' + X(b[3]).toFixed(1) + '" y="' + y + '" width="' + Math.max(1.5, X(b[4]) - X(b[3])).toFixed(1) + '" height="10" fill="' + C.warn + '"/>'; });
        var ly = H0 - 8; o += '<rect x="' + x0 + '" y="' + (ly - 9) + '" width="11" height="9" fill="' + C.on + '"/><text x="' + (x0 + 16) + '" y="' + ly + '" font-size="10" fill="' + C.sub + '">Flying</text><rect x="' + (x0 + 80) + '" y="' + (ly - 9) + '" width="11" height="9" fill="' + C.warn + '"/><text x="' + (x0 + 96) + '" y="' + ly + '" font-size="10" fill="' + C.sub + '">Held for a repair past the planned departure</text>'; return { svg: svg(W, H0, o, 'Ten days of the simulated fleet', C), w: W, h: H0 };
    }
    function fig(name, title, f, lead) { return f ? { k: 'fig', name: name, title: title, svg: f.svg, w: f.w, h: f.h, lead: lead } : null; }
    function tbl(name, title, rows, lead) { return rows.length ? { k: 'table', name: name, title: title, rows: rows, lead: lead } : null; }
    function P(t) { return { k: 'p', text: t }; }
    function front() {
        if (locked()) return [P('This report is part of Pro+.')]; var r = result(), t = target(), G = groups(), U0 = used(), out = [{ k: 'h', level: 1, text: 'What this report finds' }], o = openList();
        if (!dispatchOn()) out.push(P('The RAM plan does not predict dispatch reliability. This report covers failure rates, repair times' + (msg3On() ? ' and scheduled checks' : '') + '.'));
        else if (!r) out.push(P('There is no result yet. The open points below say what is missing.'));
        else if (!mayState()) out.push(P('The dispatch reliability is not stated. ' + plural(assumedOf().length, 'failure rate is', 'failure rates are') + ' assumed, and the program holds the number back until each has a source.'));
        else out.push(P('**' + pct(r.dr) + ' of departures are predicted to leave on time** as far as the aircraft is concerned, worked out by formula for one aircraft with a part and a crew always at hand at the main base.' + (t ? ' The goal in the RAM plan is ' + pct(t, 1) + ': the prediction is ' + Math.abs(100 * (r.dr - t)).toFixed(2) + ' points ' + (r.dr >= t ? 'above' : 'below') + ' it.' : '') + (assumedOf().length ? ' It is a prediction on assumed failure rates: ' + (assumedOf().length === U0.length ? 'none of the ' + U0.length + ' rates has a source yet.' : assumedOf().length + ' of the ' + U0.length + ' rates have no source yet.') : '')));
        var miss = G.filter(function (x) { return x.miss.length; }); if (miss.length) out.push(P(plural(miss.length, 'item is', 'items are') + ' left out because ' + (miss.length === 1 ? 'it has' : 'they have') + ' no failure rate or no repair time. The number covers the other ' + U0.length + '.'), tbl('left-out', 'Items left out of the number', miss.map(function (x) { return { Item: x.name, Units: String(x.n), System: x.sys, Missing: listJoin(x.miss) }; }), '{N} names them.'));
        if (o.length) out.push(tbl('open', 'Open points', o.map(function (x) { return { 'Still open': x[0], Step: (steps().filter(function (s) { return s.key === x[1]; })[0] || {}).label || '' }; }), '{N} lists what is still open.'));
        return out.filter(Boolean);
    }
    function sections(ctx) {
        if (locked()) return []; var C = (ctx && ctx.C) || root.SLCcaReport.LIGHT, G = groups(), U0 = used(), r = result(), say = mayState(), s = simNow(), out = [], N = look().notes || {}, bySys = {};
        G.forEach(function (x) { if (x.rate > 0) bySys[x.sys] = (bySys[x.sys] || 0) + x.rate; });
        out.push({ id: 'rate', title: 'Reliability prediction', edit: false, blocks: [P('Every item has a constant failure rate for each flight hour. Alike units on one aircraft are shown together, with the rate of all of them.'),
            Object.keys(bySys).length ? fig('rate-sys', 'Failures per 1,000 flight hours, by system', bars(C, 'Failures per 1,000 flight hours, by system', Object.keys(bySys).map(function (k) { return [k, bySys[k] * 1000, (bySys[k] * 1000).toFixed(3)]; }).sort(function (a, b) { return b[1] - a[1]; })), '{N} adds them up for each system.') : null,
            tbl('rates', 'Failure rates and their sources', G.filter(function (x) { return x.rate > 0; }).sort(function (a, b) { return b.rate - a.rate; }).map(function (x) { return { Item: x.name, Units: String(x.n), System: x.sys, 'Failures per flight hour': rt(x.rate), Source: KINDS[x.src.kind] + (x.src.ref ? ': ' + x.src.ref : '') }; }), '{N} gives every rate and where it comes from.')].filter(Boolean) });
        out.push({ id: 'time', title: 'Repair times', edit: false, blocks: [P('The hours to replace one unit at the aircraft.' + (opsVal('prep') != null ? ' ' + h1(opsVal('prep')) + ' hours are added to each for access, paperwork and the test after the repair.' : '')), tbl('times', 'Repair times', G.filter(function (x) { return x.mttr > 0; }).map(function (x) { return { Item: x.name, System: x.sys, Hours: h1(x.mttr), 'Where it comes from': x.tsrc }; }), '{N} gives each time and where it comes from.')].filter(Boolean) });
        if (msg3On()) { var C0 = checks().filter(function (c) { return catOf(c.f); }); out.push({ id: 'check', title: 'Scheduled checks', edit: false, blocks: [P('Each item that can fail without anyone noticing, or that the program picked for maintenance analysis, goes through the MSG-3 questions: will the crew notice, is it dangerous, does it stop a flight.'), tbl('checks', 'What each failure calls for', C0.map(function (c) { return { Item: c.name, Failure: c.f.failure || '', Result: CAT[catOf(c.f)], 'Scheduled task': catOf(c.f) === 5 || catOf(c.f) === 8 ? 'Required' : 'Optional', Tasks: (c.f.tasks || []).map(function (t) { return [t.type, t.desc, t.interval].filter(Boolean).join(', '); }).join('; ') || 'To be picked' }; }), '{N} gives the result for each.') || P('No item has been answered yet.')] }); }
        if (dispatchOn()) {
            var B = [], o = ops(); if (!opsMissing().length) B.push(P('Each aircraft flies ' + o.fh + ' hours a year in flights of ' + h1(o.L) + ' hours, out from its main base and back. The stop at the far end is ' + h1(o.away) + ' hours. ' + (r ? 'That leaves ' + h1(r.t.home) + ' hours at the main base. ' : '') + (o.kit ? 'Parts and technicians are at the far end too.' : 'A repair at the far end waits ' + h1(o.order) + ' hours for a part or a team.')), P('A departure counts as late when a repair runs more than 15 minutes past the planned stop. The chance is worked out for each item, for each kind of stop, and then put together for the aircraft. An item nobody has decided about counts as one that must work.'));
            if (r && say) B.push(fig('worst', 'The items that hold up the most departures', bars(C, 'Points of dispatch reliability lost, the 15 largest', r.by.filter(function (b) { return b.p > 0; }).slice(0, 15).map(function (b) { return [b.g.name + (b.g.n > 1 ? ' (' + b.g.n + ')' : ''), 100 * b.p, (100 * b.p).toFixed(3)]; })), '{N} shows where the late departures come from.'), tbl('disp', 'Every item and what it costs', r.by.map(function (b) { var x = b.g; return { Item: x.name, Units: String(x.n), 'May be out at departure': x.out >= x.n ? 'All' : x.out ? String(x.out) : x.rule === 'fix' || b.p < SMALL || !choice(x) ? 'None' : 'None (not decided)', 'Points lost': b.p > 5e-7 ? (100 * b.p).toFixed(4) : b.p > 0 ? 'Under 0.0001' : '0', 'Fault tree check': x.out ? treesSay(x, x.out >= x.n).text : '' }; }), '{N} gives every item in the number.'));
            if (N.improve) B.push({ k: 'part', text: 'What to improve first' }, P(N.improve.text));
            var rec = ((((pc() || {}).ram || {}).dispatch || {}).records || []).filter(function (x) { return x && x.cycles > 0; }); if (rec.length) { var cy = 0, bad = 0; rec.forEach(function (x) { cy += +x.cycles; bad += (+x.delays || 0) + (+x.cancellations || 0); }); var ob = 1 - bad / cy, se = Math.sqrt(Math.max(ob * (1 - ob), 1 / cy) / cy); B.push({ k: 'part', text: 'Compared with service' }, P('In ' + cy.toLocaleString('en-US') + ' recorded departures, ' + pct(ob) + ' left on time.' + (r && say ? ' The prediction, ' + pct(r.dr) + ', is ' + (Math.abs(r.dr - ob) <= 1.96 * se ? 'within what chance alone explains (' + pct(ob - 1.96 * se) + ' to ' + pct(Math.min(1, ob + 1.96 * se)) + ').' : (r.dr > ob ? 'higher' : 'lower') + ' than service shows, by more than chance explains. The rates or the repair times need another look.') : ''))); }
            out.push({ id: 'disp', title: 'Dispatch reliability', edit: false, blocks: B.filter(Boolean).length ? B.filter(Boolean) : [P('There is no result yet.')] });
        }
        if (fleetOn()) {
            var F = []; if (!s) F.push(P('The simulation has not been run.')); else if (!say) F.push(P('The result is held back with the dispatch reliability.')); else {
                var drs = s.crews.map(function (c) { return c.dr; }), lowC = Math.min.apply(null, drs), highC = Math.max.apply(null, drs);
                if (s.stale) F.push(P('**Something changed after this run. Run it again before using it.**'));
                F.push(P('The fleet of ' + s.set.fleet + ' aircraft is flown flight by flight for ' + s.set.years + ' years, ' + s.main.dep.toLocaleString('en-US') + ' departures. ' + plural(s.set.crews, 'repair crew works', 'repair crews work') + ' at the main base. Each part has enough spares to be on the shelf ' + h1(100 * s.set.pl) + '% of the time, ' + s.spares.toLocaleString('en-US') + ' units in all, and a used spare takes ' + s.set.lead + ' days to replace.'), P('**' + pct(s.main.dr) + ' of departures leave on time** (95% range: ' + pct(s.main.lo) + ' to ' + pct(s.main.hi) + '). A repair waits ' + s.main.waitCrew.toFixed(1) + ' hours for a crew on average, and ' + s.main.waitPart.toFixed(1) + ' hours for a part.'), P('**The check.** With no limit on crews or spares, the simulation gives ' + pct(s.free.dr, 3) + ' and the formula ' + pct(s.exact, 3) + '. They share no math, and ' + (s.agree.ok ? 'they agree within the spread of the simulation.' : 'they do not agree. This result must not be used.')));
                F.push(fig('board', 'Ten days of the simulated fleet', board(C, s), '{N} shows the first aircraft of the fleet, flight by flight.'), fig('crews', 'Departures on time, by number of repair crews', bars(C, 'Departures on time, by number of repair crews', s.crews.map(function (c) { return [c.crews == null ? 'No limit' : plural(c.crews, 'crew'), c.dr, pct(c.dr), c.crews === s.set.crews]; }), { min: Math.max(0, lowC - Math.max(0.01, highC - lowC)) }), '{N} shows what more crews are worth. The bars do not start at zero. The green bar is the fleet as set. ' + (highC - lowC < 4 * s.main.se ? 'The differences are no larger than the spread of the simulation, so the number of crews is not what holds this fleet back.' : 'The simulation has a spread of about ' + (100 * 2 * s.main.se).toFixed(2) + ' points, so a difference smaller than that means nothing.')), tbl('short', 'Parts that ran out', s.short.map(function (x) { return { Item: x.name, 'Spares held': String(x.hold), 'Used in the run': String(x.used), 'Hours waited a year, whole fleet': h1(x.wait) }; }), '{N} lists the parts an aircraft had to wait for, longest wait first.'));
                if (N.sim) F.push({ k: 'part', text: 'What it means' }, P(N.sim.text)); F.push(P('Starting number of the random sequence: ' + s.set.seed + '. The same settings always give the same result.'));
            }
            out.push({ id: 'fleet', title: 'Fleet, crews and spares', edit: false, blocks: F.filter(Boolean) });
        }
        return out;
    }
    function define() {
        var CR = root.SLCcaReport; if (!CR || typeof document === 'undefined' || !document.getElementById('view-ram-auto')) return false; if (CR.get('ram')) return true;
        CR.define({ key: 'ram', viewId: 'view-ram-auto', leftId: 'ram-auto-host', title: 'RAM Assessment', code: 'RAM',
            lead: 'How often things fail, how long they take to fix, and whether the aircraft leaves on time. The RAM plan decides what is asked; the report writes itself on the right.',
            sectionsTitle: 'The analyses', front: front, sections: sections, renderQuestions: leftHtml,
            io: { does: 'Works out how many departures leave on time, which items hold up the rest, and how many crews and spares the fleet needs.',
                inputs: [{ id: 'plan', what: 'What is promised, who does the work and where repairs happen', from: 'the RAM plan', tab: 'plan-auto' }, { id: 'items', what: 'The items and their failure rates', from: 'the Items page', tab: 'items' }, { id: 'trees', what: 'Which items may be out, and which failures stay hidden', from: 'the fault trees', tab: 'fta' }, { id: 'mx', what: 'Repair times', from: 'the maintainability ledger', tab: 'ram-mx' }],
                outputs: [{ id: 'mmel', what: 'What may be out at departure, as draft lines', to: 'the dispatch list', tab: 'mmel' }, { id: 'msg3', what: 'Answers for the scheduled maintenance analysis', to: 'MSG-3', tab: 'ram-msg3' }] },
            outputs: function () { return []; },   // its deliverables are accepted in the RAM plan and at the gate reviews, once
            authored: [], onShow: function () { memo = {}; } });
        return true;
    }
    function render() { memo._g = null; var CR = root.SLCcaReport, R = CR && CR.get('ram'); if (R) R.render(); }
    function did(f, ok) { try { f(); st.msg = ok ? { text: ok } : null; } catch (e) { st.msg = { text: e && e.message || String(e), err: true }; if (!e || !e.userFacing) try { console.warn('[ram-autopilot]', e); } catch (_) {} } render(); }
    function el(k) { var e = document.querySelector('[data-rma="' + k + '"]'); return e ? e.value : ''; }
    var ui = {
        step: function (k) { st.step = k; st.msg = null; render(); }, at: function (id, v) { if (id === 'check') st.check = v; else st.q[id] = v; delete st.drafts[id === 'disp' ? 'rule' : id === 'check' ? 'check' : '']; st.msg = null; render(); }, go: function (t) { if (typeof root.switchTab === 'function') root.switchTab(t); },
        plan: function (k) { ui.go('plan-auto'); safe(function () { root.SLPlanAuto.ui.open('ramp'); if (k) root.SLPlanAuto.ui.jump(k); }); },
        set: function (what, k, v) { did(function () { ({ ops: setOps, fleet: setFleet, type: setTypeTime })[what](k, v); }); }, rate: function (k) { var v = el('rate|v'), kind = el('rate|kind'), ref = el('rate|ref'); did(function () { setRate(k, v, kind, ref); }); }, time: function (k) { var v = el('time|v'), src = el('time|src'); did(function () { setTime(k, v, src); }, 'Saved in the maintainability ledger.'); },
        pickOne: function (w, v) { did(function () { setAssumed(v); }); }, check: function (id, f, v) { did(function () { setCheck(id, f, v); }); }, again: function (id) { did(function () { var c = checks().filter(function (x) { return x.id === id; })[0]; c.f.evident = null; c.f.safety = null; c.f.operational = null; save(); }); },
        rule: function (k, v) { did(function () { setRule(k, v); var u = undecided(); if (u.length) st.q.disp = u[0].g.k; }); }, apart: function (k) { did(function () { apart(k, true); }); },
        rest: function () { did(restMust); },
        run: function () { try { fly(function (p, r) { var b = document.querySelector('[data-rma-bar]'); if (p === 1 || p === null) render(); else if (b) b.style.width = Math.round(100 * p) + '%'; }); render(); } catch (e) { st.msg = { text: e.message, err: true }; render(); } }, stop: function () { if (run) run.stop = true; },
        ai: function (key, a) { st.busy = key; st.msg = null; render(); AI[key](a).then(function (d) { st.drafts[key] = d; }, function (e) { st.msg = { text: e && e.message || String(e), err: true }; }).then(function () { st.busy = null; render(); }); },
        accept: function (key) { var t = document.querySelector('[data-rma-draft="' + key + '"]'), v = t && t.value; did(function () { acceptDraft(key, v); }); }, discard: function (key) { delete st.drafts[key]; render(); }, drop: function (key, i) { var d = st.drafts[key]; if (d && d.list) { d.list.splice(i, 1); if (!d.list.length) delete st.drafts[key]; } render(); }
    };
    if (typeof document !== 'undefined') (function boot(n) { if (define()) return; if (n > 0) setTimeout(function () { boot(n - 1); }, 250); })(80);
    var api = { VERSION: VERSION, KINDS: KINDS, groups: groups, used: used, alike: alike, rateOf: rateOf, eventsOf: eventsOf, ops: ops, result: result, undecided: undecided, checks: checks, askOf: askOf, catOf: catOf, steps: steps, openList: openList, treesSay: treesSay, setRate: setRate, setTime: setTime, setTypeTime: setTypeTime, setOps: setOps, setFleet: setFleet, setAssumed: setAssumed, setRule: setRule, setCheck: setCheck, apart: apart, fly: fly, simNow: simNow, front: front, sections: sections, leftHtml: leftHtml, strange: strange, hoursIn: hoursIn, ask: ask, AI: AI, acceptDraft: acceptDraft, state: st, ui: ui, forget: function () { memo = {}; } };
    root.SLRamAuto = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
