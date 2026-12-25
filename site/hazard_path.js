// hazard_path.js (SLHazardPath v1.0, 25 Dec 2026): the path from a hazard to compliance, shared by the PRA and the ZSA Autopilot.
//
// Waqas, 24 Dec 2026: "identifying which zones are being impacted"; "and then which functions in that zone can be impacted, if the
// spacing or protections are not there we should be proposing one or the other thing to be there in path to compliance".
//
// ONE EVENT AT A TIME. A fire is one fire area, a tire burst one bogie, a bird hits one place, a lightning strike is taken at
// one attachment point at a time. What one event reaches is read by hazard_effect.js into the FHA's words. Two units no single event
// reaches together are never counted as lost together.
// REACH: any part of a unit's outline (its box) inside the danger area counts. Until this date a bird or a lightning strike only
// counted a unit whose center was inside, which missed large units partly inside.
// PROTECTION ALREADY THERE is used before anything is asked: a wall between two zones counts when its material is on record and
// the requirement on it is verified (zonal_model.js barrierCredit, Waqas 17 Oct 2026), and the measured gap to the danger area.
// PROPOSED PROTECTION is worked out, then checked: the least move that takes one lane out of reach, measured on the CAD model,
// with the effect read again without it. The engineer accepts or changes it. Nothing is written until then.
(function (root) {
    'use strict';
    var VERSION = '1.0';
    function H() { return root.SLHazardEffect; }
    function _arr(a) { return Array.isArray(a) ? a : []; }
    function on() { return !!(H() && H().on()); }
    var MARGIN = 100;   // mm: a proposed move clears the danger area by this much, so the part is not left touching its edge

    // ---- reach -----------------------------------------------------------------------------------------------------------------
    function boxIn(s, b) {
        if (!s || !b) return false;
        if (s.kind === 'sphere') { var q = 0; for (var i = 0; i < 3; i++) { var g = Math.max(b.min[i] - s.center[i], 0, s.center[i] - b.max[i]); q += g * g; } return Math.sqrt(q) <= s.radius; }
        if (s.kind === 'box') { for (var j = 0; j < 3; j++) if (b.max[j] < s.min[j] || b.min[j] > s.max[j]) return false; return true; }
        return null;   // another shape: the caller's own test
    }
    // the least straight move that takes a box out of the shape: { axis, mm (signed), abs }
    function clearMove(s, b, tried) {
        var out = [];
        for (var i = 0; i < 3; i++) {
            var lo, hi;
            if (s.kind === 'box') { lo = s.min[i]; hi = s.max[i]; }
            else if (s.kind === 'sphere') { var q = 0; for (var j = 0; j < 3; j++) if (j !== i) { var g = Math.max(b.min[j] - s.center[j], 0, s.center[j] - b.max[j]); q += g * g; } var h = Math.sqrt(Math.max(0, s.radius * s.radius - q)); lo = s.center[i] - h; hi = s.center[i] + h; }
            else return null;
            out.push({ axis: i, mm: hi - b.min[i] + MARGIN }, { axis: i, mm: lo - b.max[i] - MARGIN });
        }
        out.forEach(function (m) { m.mm = Math.sign(m.mm) * Math.ceil(Math.abs(m.mm) / 50) * 50; m.abs = Math.abs(m.mm); });
        return out.sort(function (a, c) { return a.abs - c.abs || a.axis - c.axis || a.mm - c.mm; });
    }
    var DIR = [['aft', 'forward'], ['right', 'left'], ['up', 'down']];
    function moveWords(m) { return (m.abs >= 1000 ? (Math.round(m.abs / 100) / 10).toFixed(1) + ' m' : m.abs + ' mm') + ' ' + DIR[m.axis][m.mm > 0 ? 0 : 1]; }
    function shifted(b, m) { var a = b.min.slice(), c = b.max.slice(); a[m.axis] += m.mm; c[m.axis] += m.mm; return { min: a, max: c }; }

    // ---- one risk, event by event ------------------------------------------------------------------------------------------------
    // events(r): the single events a particular risk is made of, with the parts each reaches (units, and every line stretch)
    function events(r, res) {
        var out = [];
        _arr(r.sources).forEach(function (s) {
            var shapes = r.kind === 'BIRD' ? _arr(s.boxes).map(function (b) { return { kind: 'box', min: b.min, max: b.max, code: b.code, name: b.name }; }) : _arr(s.shapes);
            // a fire or a burst is its whole volume; a bird hits one of the surfaces; lightning is taken at one attachment point
            var one = r.kind === 'BIRD' || r.kind === 'LIGHT', L = one ? shapes.map(function (x) { return [x]; }) : [shapes];
            L.forEach(function (sh, i) {
                if (!sh.length) return;
                if (r.kind === 'BIRD') { birdSpots(sh[0], res).forEach(function (sp, n) { var w = sp.window; out.push({ id: s.id + ':' + i + ':' + n, source: s, label: s.label + (sh[0].code ? ' (' + sh[0].code + ')' : ''), shapes: [w], test: function (x) { return boxIn(w, x.bbox); }, parts: sp.parts }); }); return; }
                var test = function (x) { return sh.some(function (q) { var v = boxIn(q, x.bbox); return v == null ? s.test(x) : v; }); };
                var parts = res.units.concat(res.runs).filter(test); if (!parts.length) return;
                out.push({ id: s.id + (one ? ':' + i : ''), source: s, label: s.label + (one && sh[0].code ? ' (' + sh[0].code + ')' : one && L.length > 1 ? ' (point ' + (i + 1) + ')' : ''), shapes: sh, test: test, parts: parts });
            });
        });
        return out;
    }
    // One bird hits one spot. It flies aft, so the spot is a square on the front of the surface; what it carries in goes no farther
    // sideways than it goes in (the surface's own depth, the same cautious figure as the slab behind it: an assumption of this
    // tool, not a figure of the rules). Every spot that reaches a different set of parts is an event; a spot whose set sits inside
    // another's adds nothing.
    function birdSpots(box, res) {
        var d = box.max[0] - box.min[0], P = res.units.concat(res.runs).filter(function (x) { return boxIn(box, x.bbox); }); if (!P.length) return [];
        var rel = P.filter(function (x) { return H().tokensOf(x).length; }), uniq = function (a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }).sort(function (x, y) { return x - y; }); };
        var ys = uniq(rel.map(function (x) { return Math.max(box.min[1], Math.min(box.max[1], x.bbox.max[1])); })), zs = uniq(rel.map(function (x) { return Math.max(box.min[2], Math.min(box.max[2], x.bbox.max[2])); })), by = {};
        if (box.max[2] - box.min[2] <= 2 * d) zs = [box.min[2]]; if (box.max[1] - box.min[1] <= 2 * d) ys = [box.min[1]];
        ys.forEach(function (y) { zs.forEach(function (z) { var w = { kind: 'box', min: [box.min[0], y, z], max: [box.max[0], Math.min(box.max[1], y + 2 * d), Math.min(box.max[2], z + 2 * d)] }, L = rel.filter(function (x) { return boxIn(w, x.bbox); }); if (!L.length) return; var k = H().tokens(L).join('|'); if (!by[k]) by[k] = { window: w, tokens: k.split('|') }; }); });
        var A = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.tokens.length - a.tokens.length; }), keep = [];
        A.forEach(function (a) { if (!keep.some(function (b) { return a.tokens.every(function (t) { return b.tokens.indexOf(t) >= 0; }); })) keep.push(a); });
        return keep.map(function (a) { return { window: a.window, parts: P.filter(function (x) { return boxIn(a.window, x.bbox); }) }; });
    }
    function zoneCode(res, pid) { var z = res.zoneOf[pid], Z = root.ZONES, g = 0, x = z && Z ? Z.get(z) : null; while (x && x.parentId && g++ < 20) x = Z.get(x.parentId); return x ? x.code : null; }
    // a wall with credit between the zone the event starts in and the part's own zone
    function walled(ev, x, res) {
        var Z = root.ZONES; if (!Z || !Z.credited || !ev.home) return null; var a = ev.home, b = res.zoneOf[x.pid]; if (!a || !b || a === b) return null;
        var top = function (id) { var z = Z.get(id), g = 0; while (z && z.parentId && g++ < 20) z = Z.get(z.parentId); return z ? z.id : id; };
        var t = [[a, b], [top(a), top(b)]]; for (var i = 0; i < t.length; i++) if (t[i][0] !== t[i][1] && Z.credited(t[i][0], t[i][1])) return Z.barrierBetween(t[i][0], t[i][1]); return null;
    }
    function homeZone(ev) {
        var Z = root.ZONES, s = ev.shapes[0]; if (!Z || !s) return null; var c = s.kind === 'sphere' ? s.center : [0, 1, 2].map(function (i) { return (s.min[i] + s.max[i]) / 2; });
        var best = null; Z.all().forEach(function (z) { var v = z && z.volume; if (!v || v.kind !== 'box') return; if (![0, 1, 2].every(function (i) { return c[i] >= v.min[i] && c[i] <= v.max[i]; })) return; var vol = (v.max[0] - v.min[0]) * (v.max[1] - v.min[1]) * (v.max[2] - v.min[2]); if (!best || vol < best.vol) best = { id: z.id, vol: vol }; }); return best ? best.id : null;
    }
    // assess(r, res): { events: [{ ..., effect }], conditions: [{ ...FHA line, events: [ev] }], zones, unknown }
    function assess(r, res) {
        if (!on()) return null;
        var E = events(r, res), by = {}, conds = [], unk = {};
        E.forEach(function (ev) {
            ev.home = r.kind === 'FIRE' ? homeZone(ev) : null;
            ev.behind = []; ev.hit = ev.parts.filter(function (x) { var w = walled(ev, x, res); if (w) ev.behind.push({ part: x, wall: w }); return !w; });
            ev.effect = H().effect(ev.hit);
            ev.effect.conditions.forEach(function (c) { var q = by[c.key]; if (!q) conds.push(q = by[c.key] = Object.assign({}, c, { events: [], how: [] })); q.events.push(ev); c.how.forEach(function (h) { if (q.how.indexOf(h) < 0) q.how.push(h); }); });
            ev.effect.unknown.forEach(function (k) { if (!unk[k]) unk[k] = { key: k, part: ev.hit.filter(function (x) { return H().keyOf(x) === k; })[0], events: [] }; unk[k].events.push(ev); });
        });
        conds.sort(function (a, b) { return H().sevRank(b.severity) - H().sevRank(a.severity) || (a.level === b.level ? 0 : a.level === 'aircraft' ? -1 : 1) || a.fcId.localeCompare(b.fcId, undefined, { numeric: true }); });
        return { events: E, conditions: conds, unknown: Object.keys(unk).sort().map(function (k) { return unk[k]; }), zones: zones(E.map(function (e) { return e.hit; }), res) };
    }
    // zones(hitLists, res): the zones where something is hit, and the zones that feel it further away (a cut line is dead along
    // its whole length): [{ code, name, units, runs, functions }] and [{ code, name, runs }]
    function zones(lists, res) {
        var d = {}, cut = {}, far = {}, name = function (c) { var z = root.ZONES && root.ZONES.all().filter(function (q) { return q && q.code === c; })[0]; return z ? z.name || '' : ''; };
        lists.forEach(function (L) { L.forEach(function (x) { var c = zoneCode(res, x.pid); if (x.run) cut[x.run] = 1; if (!c) return; var q = d[c] = d[c] || { code: c, name: name(c), units: [], runs: [], parts: [] }; if (x.run) { if (q.runs.indexOf(x.run) < 0) q.runs.push(x.run); } else if (!q.units.some(function (u) { return u.pid === x.pid; })) q.units.push(x); if (q.parts.indexOf(x) < 0) q.parts.push(x); }); });
        res.runs.forEach(function (x) { if (!cut[x.run]) return; var c = zoneCode(res, x.pid); if (!c || d[c]) return; var q = far[c] = far[c] || { code: c, name: name(c), runs: [] }; if (q.runs.indexOf(x.run) < 0) q.runs.push(x.run); });
        var S = function (o) { return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }).map(function (k) { if (o[k].runs) o[k].runs.sort(); return o[k]; }); };
        var D = S(d); D.forEach(function (q) { q.functions = on() ? H().functionsOf(q.parts) : []; });
        return { direct: D, far: S(far) };
    }

    // ---- what has to be protected ----------------------------------------------------------------------------------------------------
    // the conditions worth a decision: hazardous and catastrophic, an aircraft condition before the system lines that make it up
    function decisions(A) {
        var out = [];
        A.conditions.forEach(function (c) { if (H().sevRank(c.severity) < 4) return;
            var covered = out.some(function (o) { return c.groups.length && c.groups.every(function (g) { return o.groups.indexOf(g) >= 0; }) && c.events.every(function (e) { return o.events.indexOf(e) >= 0; }); });
            var tree = !c.groups.length && out.some(function (o) { return H().sevRank(o.severity) >= H().sevRank(c.severity) && c.events.every(function (e) { return o.events.indexOf(e) >= 0; }); });
            if (covered || tree) return;
            // the same parts lost in the same events: one decision, both lines named
            c.sig = c.events.map(function (e) { return e.id + '>' + lanes(c, e).map(function (l) { return l.parts.map(function (x) { return x.pid; }).sort().join(','); }).sort().join('/'); }).join('|');
            var same = c.groups.length && out.filter(function (o) { return o.sig === c.sig; })[0]; if (same) { (same.also = same.also || []).push(c); return; }
            out.push(c); });
        return out;
    }
    // the parts of one event that make a condition: by lane, the lanes any one of which would keep the job
    function lanes(c, ev) {
        var M = H().model(), out = {};
        ev.hit.forEach(function (x) { H().jobsOf(x).jobs.forEach(function (t) { var m = /^(.*?)(?:@(.+))?$/.exec(t), J = M.jobs[m[1]]; if (!J || c.groups.indexOf(J.group.id) < 0) return; var k = m[1] + '@' + (m[2] || '1'), q = out[k] = out[k] || { key: k, job: J, parts: [] }; q.parts.push(x); }); });
        return Object.keys(out).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }).map(function (k) { return out[k]; });
    }
    function partName(x) { return x.run ? (x.kind === 'wire' ? 'harness ' : x.kind === 'bleed' ? 'bleed duct ' : (x.kind || '') + ' line ') + x.run : x.name; }
    function names(parts) { var o = []; parts.forEach(function (x) { var n = partName(x); if (o.indexOf(n) < 0) o.push(n); }); return o; }
    // propose(c, r, res): the least design change that keeps this condition from happening, checked again on the model.
    //   { ok, lane, moves: [{ part, words }], also: [other lanes to do the same with], left: [conditions the event still causes] }
    var _pm = {};
    function propose(c, r, res, all) {
        var best = null, still = null;
        c.events.forEach(function (ev) {
            var L = lanes(c, ev).filter(function (l) { return l.parts.length; }), cand = [];
            L.forEach(function (l) {
                var worst = 0, moves = [], ok = true;
                l.parts.forEach(function (x) {
                    if (!ok) return; if (!x.run && FIXED.test(x.name || '')) { ok = false; return; }
                    var s = ev.shapes.filter(function (q) { return boxIn(q, x.bbox); })[0], mv = s ? clearMove(s, x.bbox) : null; if (!mv) { ok = false; return; }
                    // clear of every shape of this event and of every other danger area worked out for the aircraft
                    var good = mv.filter(function (m) { var b = shifted(x.bbox, m); return m.abs <= MAX_MOVE && (r.kind !== 'BIRD' || (m.axis === 0 && m.mm > 0)) /* the next bird hits where the part went: only farther in is out of reach */ && insideAircraft(b) && !ev.shapes.some(function (q) { return boxIn(q, b); }) && !_arr(all).some(function (q) { return q !== s && boxIn(q, b) && !boxIn(q, x.bbox); }); })[0];
                    if (!good) { ok = false; return; } moves.push({ part: x, m: good, clear: true }); worst = Math.max(worst, good.abs);
                });
                if (ok) cand.push({ lane: l, moves: moves, worst: worst, n: names(l.parts).length });
            });
            // one lane kept may not be enough (a line that serves both): lanes are added, the cheapest first, until the check passes
            cand.sort(function (a, b) { return a.worst * a.n - b.worst * b.n || a.lane.key.localeCompare(b.lane.key, undefined, { numeric: true }); });
            var done = null;
            for (var i = 0; i < cand.length && !done; i++) { var e2 = H().effect(ev.hit.filter(function (x) { return cand[i].lane.parts.indexOf(x) < 0; })); if (!e2.conditions.some(function (q) { return q.key === c.key; })) done = { pick: [cand[i]], effect: e2 }; }
            if (!done) { var acc = []; for (var j = 0; j < cand.length && !done; j++) { acc.push(cand[j]); var gone = [].concat.apply([], acc.map(function (a) { return a.lane.parts; })), e3 = H().effect(ev.hit.filter(function (x) { return gone.indexOf(x) < 0; })); if (!e3.conditions.some(function (q) { return q.key === c.key; })) done = { pick: acc.slice(), effect: e3 }; } }
            if (!done) { still = still || []; still.push(ev); return; }
            var P = { event: ev, pick: done.pick, worst: Math.max.apply(null, done.pick.map(function (p) { return p.worst; })), effect: done.effect };
            (best = best || []).push(P);
        });
        return { per: best || [], none: still };
    }
    // what a layout cannot move: the part is where it is because of what it is
    var FIXED = /\b(bogie|gear|wheel|tires?|engine \d|turbofan|tank|windshield|window|door|propeller|aileron|elevator|rudder|spoiler|visor|latch|lock|hinge|penetrations?)\b/i, MAX_MOVE = 3000;   // mm: a longer move is a new layout, not a move
    function insideAircraft(b) { var Z = root.ZONES; if (!Z) return true; return Z.all().some(function (z) { var v = z && z.volume; return v && v.kind === 'box' && [0, 1, 2].every(function (i) { return b.min[i] >= v.min[i] - 1 && b.max[i] <= v.max[i] + 1; }); }); }
    function _list(a) { a = a.filter(Boolean); return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    // the proposed move in words, one sentence per event that needs its own
    function moveText(pr) {
        var seen = {}, out = [];
        pr.per.forEach(function (p) {
            var byName = {}; p.pick.forEach(function (c) { c.moves.forEach(function (m) { var n = partName(m.part), q = byName[n]; if (!q || m.m.abs > q.m.abs) byName[n] = m; }); });
            var t = _list(Object.keys(byName).map(function (n) { return n + ' ' + moveWords(byName[n].m); })); if (seen[t]) return; seen[t] = 1; out.push({ text: t, event: p.event });
        });
        return out;
    }
    // what a shield must stand, by kind of event: the figure where the guidance gives one, else what has to be shown
    var SHIELD = {
        FIRE: 'a fireproof wall between them: stainless steel sheet 0.38 mm (0.015 in) or titanium sheet 0.41 mm (0.016 in) or thicker is accepted without a further fire test when it carries no load (AC 20-135 para 6d(6), written for powerplant fire zones; agree its use here). Every opening sealed',
        TIRE: 'a debris shield, strong enough for the pieces of AMC 25.734 Model 1 at the tire\'s rated speed (shown by test or analysis)',
        BIRD: 'structure in front of them that a bird of the rule\'s weight at the design cruise speed does not go through (14 CFR 25.571(e)(1), 25.631 for the tail; shown by test or analysis)',
        LIGHT: 'bonding, shielding and surge protection, shown by the lightning tests of the systems (14 CFR 25.1316, 25.581)'
    };
    // the question about one condition, its first answer the proposed change
    function question(c, r, res, all, hash) {
        var evs = c.events, pr = propose(c, r, res, all), mv = moveText(pr), involved = [], marks = [], seen = {}, colors = ['#2563EB', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#0EA5E9', '#65A30D', '#9A3412'], cn = {}, legend = [];
        evs.forEach(function (ev) { lanes(c, ev).forEach(function (l) { if (involved.indexOf(l.job.name) < 0) involved.push(l.job.name); if (!cn[l.job.name]) { cn[l.job.name] = colors[Object.keys(cn).length % colors.length]; legend.push([cn[l.job.name], l.job.group.name + ': ' + l.job.name]); } l.parts.forEach(function (x) { if (seen[x.pid]) return; seen[x.pid] = 1; marks.push({ min: x.bbox.min, max: x.bbox.max, pids: [x.pid], run: x.run || null, color: cn[l.job.name], label: partName(x) }); }); }); });
        var where = evs.length === 1 && r.sources.length === 1 ? 'One ' + r.short.toLowerCase() : 'One ' + r.short.toLowerCase() + ' (' + _list(evs.map(function (e) { return e.label; }).filter(function (x, i, a) { return a.indexOf(x) === i; })) + ')';
        // no move works for every event of it: one lane is protected where it is, the one with the fewest parts to cover
        if (pr.none) mv = [];
        var easy = null; evs.forEach(function (ev) { lanes(c, ev).forEach(function (l) { var n = names(l.parts); if (!easy || n.length < easy.n.length) easy = { l: l, n: n }; }); });
        var opts = [], left = pr.per.length ? pr.per[0].effect.conditions.filter(function (q) { return H().sevRank(q.severity) >= 4; }) : [];
        if (mv.length) opts.push({ id: 'move', proposed: true, label: 'Move: ' + mv.map(function (m) { return m.text + (mv.length > 1 ? ' (' + m.event.label + ')' : ''); }).join('; '), status: 'open', mitigation: 'Design change: move ' + mv.map(function (m) { return m.text; }).join('; ') + ', out of the ' + r.short.toLowerCase() + ' area',
            impact: 'Proposed by the tool: the least move that works, measured on the CAD model. Checked again without ' + (mv.length > 1 ? 'them' : 'it') + ': this no longer happens from this event.' + (left.length ? ' Still to protect: ' + left.map(function (q) { return q.fcId; }).join(', ') + '.' : '') + ' Stays open until the CAD model shows it.' });
        opts.push({ id: 'shield', proposed: !mv.length, label: 'Protect ' + (easy ? easy.l.job.name + ' where it is (' + _list(easy.n) + ')' : 'one of them where it is'), status: 'mitigated', mitigation: 'Protection for ' + (easy ? easy.l.job.name + ' (' + _list(easy.n) + ')' : _list(involved.slice(0, 1))) + ' against the ' + r.short.toLowerCase() + ': ' + (SHIELD[r.kind] || 'a shield'), impact: (mv.length ? '' : 'Proposed by the tool: no move of 3 m or less inside the aircraft takes one of them out of reach. ') + 'Needs ' + (SHIELD[r.kind] || 'a shield') + '. Written as a requirement, with its proof as needed evidence.' });
        // parts that are where they are because of what they are (a bogie, a windshield): showing that one survives is the way
        var fixed = !mv.length && evs.every(function (ev) { return lanes(c, ev).every(function (l) { return l.parts.every(function (x) { return !x.run && FIXED.test(x.name || ''); }); }); });
        if (fixed) opts[opts.length - 1].proposed = false;
        opts[fixed ? 'unshift' : 'push']({ id: 'qualified', proposed: fixed, label: 'They are built and tested to survive it', status: 'accepted', mitigation: _list(involved) + ' qualified for this risk; accepted', impact: (fixed ? 'Proposed by the tool: these cannot be moved or walled off, so the proof is that one of them survives. ' : '') + 'Accepts it. The qualification (test report) is listed as the evidence it needs.' });
        var E = root.SLAutopilotUI ? root.SLAutopilotUI.E : function (s) { return s; };
        return { id: r.key + ':fc:' + hash(c.key), rule: 'FHA', names: involved, fc: { fcId: c.fcId, desc: c.desc, severity: c.severity, level: c.level }, proposal: pr,
            text: where + ' takes out ' + _list(involved) + ': ' + _list([c].concat(_arr(c.also)).map(function (q) { return q.desc + ' (' + q.severity + ')'; })) + '. What protects them?',
            why: [c].concat(_arr(c.also)).map(function (q) { return '<b>' + E(q.fcId + ' ' + q.desc) + '</b> (' + E(q.severity) + ')'; }).join(' and ') + ', from the ' + (c.level === 'aircraft' ? 'aircraft' : 'system') + ' FHA. ' + E(c.how.join('; ')) + '. No wall with credit stands between them and the ' + E(r.short.toLowerCase()) + '.',
            marks: rings(marks), legend: legend, options: opts };
    }

    // ---- on the page and in the report ----------------------------------------------------------------------------------------
    // zoneRows(Z, effOf): one row per zone reached: what is hit there, the functions it serves, and the FHA line at stake there
    function zoneRows(A) {
        return A.zones.direct.map(function (z) {
            var fc = zoneConds(A, z);
            return { zone: z.code + (z.name ? ' ' + z.name : ''), code: z.code, units: z.units.map(function (u) { return u.name + (u.designator ? ' (' + u.designator + ')' : ''); }), runs: z.runs.slice(), functions: fnList(z.functions), conds: fc };
        });
    }
    function fnList(L) { var o = {}; _arr(L).forEach(function (f) { var k = f.sysName + '|' + f.fnName; (o[k] = o[k] || { name: f.fnName, sys: f.sysName, jobs: [] }).jobs = o[k].jobs.concat(f.jobs.filter(function (j) { return o[k].jobs.indexOf(j) < 0; })); }); return Object.keys(o).sort().map(function (k) { return o[k]; }); }
    // the conditions this zone's parts take part in
    // a long line is many stretches: at most five of them, evenly spread, get a ring in the picture (all of them get the color)
    function rings(marks) {
        var by = {}; marks.forEach(function (m) { if (m.run) (by[m.run + m.color] = by[m.run + m.color] || []).push(m); });
        Object.keys(by).forEach(function (k) { var L = by[k], n = Math.min(5, L.length), on = {}; for (var i = 0; i < n; i++) on[Math.round(i * (L.length - 1) / Math.max(1, n - 1))] = 1; L.forEach(function (m, i) { m.line = !on[i]; }); });
        return marks;
    }
    function zoneConds(A, z) {
        var M = H().model(), g = {}; z.parts.forEach(function (x) { H().jobsOf(x).jobs.forEach(function (t) { var J = M.jobs[t.replace(/@.*$/, '')]; if (J) g[J.group.id] = 1; }); });
        return A.conditions.filter(function (c) { return _arr(c.groups).some(function (i) { return g[i]; }); });
    }
    function condText(c) { return c.fcId + ' ' + c.desc + ' (' + (c.severity || 'no severity') + ')'; }
    function resultHtml(A) {
        var E = root.SLAutopilotUI.E, h = '', top = A.conditions.filter(function (c) { return c.level === 'aircraft'; }), sy = A.conditions.filter(function (c) { return c.level !== 'aircraft'; });
        var tbl = function (L, cap) { return L.length ? '<details class="slap-fold" data-hz-conds="1"' + (cap === 1 ? ' open' : '') + '><summary>' + (cap === 1 ? 'Aircraft failure conditions' : 'System failure conditions') + ' (' + L.length + ')</summary><table class="slap-tbl"><tr><th>From the FHA</th><th>Severity</th><th>Because</th></tr>' + L.map(function (c) { return '<tr><td>' + E(c.fcId + ' ' + c.desc) + '</td><td>' + E(c.severity || '') + '</td><td>' + E(c.how.join('; ')) + (c.share != null ? ' <b>' + E(pct(c.share)) + '</b> of releases at most' : '') + '</td></tr>'; }).join('') + '</table></details>' : ''; };
        h += top.length || sy.length ? tbl(top, 1) + tbl(sy, 2) : '<div class="slap-why">No failure condition of the FHA is reached' + (A.unknown.length ? ' by the parts whose job is known.' : '.') + '</div>';
        var Z = zoneRows(A); if (Z.length) h += '<details class="slap-fold" data-hz-zones="1"><summary>Zones it reaches (' + Z.length + '), and the functions in each</summary><table class="slap-tbl"><tr><th>Zone</th><th>Hit there</th><th>Functions served</th><th>What can follow</th></tr>' + Z.map(function (z) { return '<tr><td>' + E(z.zone) + '</td><td>' + E(z.units.concat(z.runs).join(', ')) + '</td><td>' + (z.functions.map(function (f) { return E(f.name + ' (' + f.sys + ')'); }).join('<br>') || 'None the FHA names') + '</td><td>' + (z.conds.filter(function (c) { return H().sevRank(c.severity) >= 3; }).map(function (c) { return E(condText(c)); }).join('<br>') || 'Nothing major') + '</td></tr>'; }).join('') + '</table>' + (A.zones.far.length ? '<div class="slap-why">Felt farther away, because a line cut here is dead along its whole length: ' + E(A.zones.far.map(function (z) { return z.code + ' (' + z.runs.join(', ') + ')'; }).join('; ')) + '.</div>' : '') + '</details>';
        return h;
    }
    function pct(x) { return x > 0 && x < 0.0001 ? 'less than 0.01%' : (Math.round(x * 10000) / 100).toFixed(2) + '%'; }
    // the same for the report, as its blocks: name is the risk or zone in table titles
    function blocks(A, id, name, opts) {
        opts = opts || {}; var b = [], Z = zoneRows(A), P = function (t) { return { k: 'p', text: t }; };
        if (Z.length) b.push({ k: 'table', name: 'hzones-' + id, title: 'Zones ' + name + ' reaches, what it hits there and the functions that serves', rows: Z.map(function (z) { return { Zone: z.zone, 'Units hit': z.units.join('; ') || 'None', 'Lines hit': z.runs.join(', ') || 'None', 'Functions served': z.functions.map(function (f) { return f.name + ' (' + f.sys + ')'; }).join('; ') || 'None the FHA names' }; }), lead: '{N} gives each zone where something is hit.' });
        if (A.zones.far.length) b.push(P('**Felt farther away.** A line cut in one zone is dead along its whole length, so these zones feel it too: ' + _list(A.zones.far.map(function (z) { return z.code + (z.name ? ' ' + z.name : '') + ' (' + z.runs.join(', ') + ')'; })) + '.'));
        return b;
    }
    function lossBlocks(A, id, name) {
        var b = [], P = function (t) { return { k: 'p', text: t }; };
        if (A.conditions.length) b.push({ k: 'table', name: 'hfc-' + id, title: 'What ' + name + ' takes away, in the words of the FHA', rows: A.conditions.map(function (c) { var o = { 'Failure condition': c.fcId + ' ' + c.desc, Severity: c.severity || 'Not given', Level: c.level === 'aircraft' ? 'Aircraft' : c.sysName || 'System', Phases: c.phases || 'Not given', Because: c.how.join('; ') }; if (c.share != null) o['Share of releases, worst disc and piece'] = pct(c.share); return o; }), lead: '{N} gives every FHA line one event reaches, worst first. Severity and wording are the FHA\'s own.' });
        else b.push(P('No failure condition of the FHA is reached by one event' + (A.unknown.length ? ', as far as the job of each part is known.' : '.')));
        if (A.unknown.length) b.push(P('**Not known.** The project does not say what ' + (A.unknown.length === 1 ? 'this part does' : 'these parts do') + ', so nothing here counts ' + (A.unknown.length === 1 ? 'it' : 'them') + ' as safe: ' + _list(A.unknown.map(function (u) { return u.part && u.part.run ? partName(u.part) : u.part && u.part.name ? u.part.name + (u.part.designator ? ' (' + u.part.designator + ')' : '') : u.key; })) + '.'));
        var W = []; _arr(A.events).forEach(function (e) { _arr(e.behind).forEach(function (x) { var t = partName(x.part) + ' (behind the wall ' + (x.wall.name || x.wall.id) + ', ' + (x.wall.material || '') + ')'; if (W.indexOf(t) < 0) W.push(t); }); });
        if (W.length) b.push(P('**Protected already.** Left out because a wall with credit (its material on record, its requirement verified) stands between: ' + _list(W) + '.'));
        return b;
    }

    // ---- the zonal hazards of one zone (ZSA) -------------------------------------------------------------------------------------
    // Waqas, 24 Dec 2026: "and zonal hazards type as well please". What in the zone can hurt its neighbors, by type, how far each
    // reaches, and what one such event takes away in the FHA's words:
    //   Fluid leak   a fuel or hydraulic part above an electronic unit (the reach of the ZSA leak rule: up to 2 m below, 0.3 m aside)
    //   Heat         a hot part: whatever is within 0.3 m of it (the reach of the ZSA heat rule)
    //   Fire         flammable fluid or battery cells in the zone: the whole zone (nothing is credited for putting it out)
    //   Burst        a pressure bottle, an accumulator or a bleed duct lets go: the whole zone (its reach is not known, so all of it)
    // Two lanes in one zone are only at risk together when one of these reaches both. Without such a source the distance between
    // them is the protection, and it is said, not asked.
    var LEAK_DOWN = 2000, LEAK_SIDE = 300, HEAT_REACH = 300;
    function _gap(a, b) { var q = 0; for (var i = 0; i < 3; i++) { var g = Math.max(0, a.min[i] - b.max[i], b.min[i] - a.max[i]); q += g * g; } return Math.sqrt(q); }
    function zoneHazards(z) {
        var P = z.units.slice(), out = []; z.runs.forEach(function (r) { r.parts.forEach(function (x) { P.push({ pid: x.pid, name: x.name, designator: '', sysId: x.sysId, bbox: x.bbox, run: r.run, kind: r.kind, k: { fluid: r.fluid, hot: r.hot } }); }); });
        var ev = function (type, srcs, hit) { var e = { type: type, sources: srcs, hit: hit, id: z.code + ':' + type + ':' + srcs.map(function (s) { return H().keyOf(s); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort().join('+'), shapes: [], behind: [], label: type }; e.effect = H().effect(hit); out.push(e); };
        var fluid = P.filter(function (x) { return x.k && x.k.fluid; }), elec = z.units.filter(function (u) { return u.k.electronic; });
        // leaks: every source over a unit is the same leak question, so sources that reach the same units stand together
        var L = {}; fluid.forEach(function (s) { var h = elec.filter(function (v) { return v.pid !== s.pid && s.bbox.min[2] >= v.bbox.max[2] - 50 && s.bbox.min[2] - v.bbox.max[2] < LEAK_DOWN && s.bbox.min[0] - LEAK_SIDE < v.bbox.max[0] && v.bbox.min[0] - LEAK_SIDE < s.bbox.max[0] && s.bbox.min[1] - LEAK_SIDE < v.bbox.max[1] && v.bbox.min[1] - LEAK_SIDE < s.bbox.max[1]; }); if (!h.length) return; var k = h.map(function (v) { return v.pid; }).sort().join('|'); (L[k] = L[k] || { s: [], h: h }).s.push(s); });
        Object.keys(L).sort().forEach(function (k) { ev('Fluid leak', L[k].s, L[k].h); });
        var Ho = {}; P.filter(function (x) { return x.k && x.k.hot; }).forEach(function (s) { var me = H().keyOf(s), h = P.filter(function (v) { return H().keyOf(v) !== me && _gap(s.bbox, v.bbox) <= HEAT_REACH; }); if (!h.length) return; (Ho[me] = Ho[me] || { s: [], h: [] }).s.push(s); h.forEach(function (v) { if (Ho[me].h.indexOf(v) < 0) Ho[me].h.push(v); }); });
        Object.keys(Ho).sort().forEach(function (k) { ev('Heat', Ho[k].s, Ho[k].h); });
        var flam = fluid.filter(function (x) { return x.k.fluid === 'fuel' || x.k.fluid === 'hydraulic'; }), cells = z.units.filter(function (u) { return /\bbatter/i.test(u.name || ''); });
        if (flam.length || cells.length) ev('Fire', flam.concat(cells), P);
        var pres = P.filter(function (x) { return x.run ? x.kind === 'bleed' : /\b(bottles?|accumulator|inflation)\b/i.test(x.name || ''); });
        if (pres.length) ev('Burst', pres, P);
        return out;
    }
    // the conditions one zone-wide event (fire, burst) reaches, once, however many sources it has
    function zoneDecisions(z) {
        var W = z.hazards.filter(function (e) { return e.type === 'Fire' || e.type === 'Burst'; }); if (!W.length) return [];
        var A = { conditions: W[0].effect.conditions.map(function (c) { return Object.assign({}, c, { events: W.slice() }); }) };
        return decisions(A);
    }
    // lanes of one job in this zone that no single hazard of the zone reaches together: { names, gap, group }
    function keptApart(z) {
        var by = {}, out = []; z.units.forEach(function (u) { H().jobsOf(u).jobs.forEach(function (t) { var J = H().model().jobs[t.replace(/@.*$/, '')]; if (!J) return; var g = by[J.group.id] = by[J.group.id] || { group: J.group, jobs: {} }; (g.jobs[J.id] = g.jobs[J.id] || []).push(u); }); });
        Object.keys(by).forEach(function (k) { var g = by[k], js = Object.keys(g.jobs); if (js.length < 2) return; var d = Infinity, a, b; for (var i = 0; i < js.length; i++) for (var j = i + 1; j < js.length; j++) g.jobs[js[i]].forEach(function (x) { g.jobs[js[j]].forEach(function (y) { if (x.pid === y.pid) return; var q = _gap(x.bbox, y.bbox); if (q < d) { d = q; a = x; b = y; } }); }); if (!a) return;
            var together = z.hazards.filter(function (e) { return js.filter(function (id) { return g.jobs[id].some(function (x) { return e.hit.indexOf(x) >= 0; }); }).length > 1; }); out.push({ group: g.group, names: names([].concat.apply([], js.map(function (id) { return g.jobs[id]; }))), gap: d, near: [a, b], by: together }); });
        return out;
    }
    // the decision about one condition a fire or a burst in this zone causes
    function zoneQuestion(c, z, hash) {
        var E = root.SLAutopilotUI.E, ev = c.events[0], L = lanes(c, ev), types = c.events.map(function (e) { return e.type.toLowerCase(); }).filter(function (x, i, a) { return a.indexOf(x) === i; }), jobs = [], cn = {}, marks = [], legend = [], colors = ['#2563EB', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#0EA5E9', '#65A30D', '#9A3412'], best = null;
        L.forEach(function (l) { if (!cn[l.job.name]) { cn[l.job.name] = colors[jobs.length % colors.length]; jobs.push(l.job.name); legend.push([cn[l.job.name], l.job.group.name + ': ' + l.job.name]); } l.parts.forEach(function (x) { marks.push({ min: x.bbox.min, max: x.bbox.max, pids: [x.pid], run: x.run || null, color: cn[l.job.name], label: partName(x) }); }); });
        // the lane with the fewest parts to protect or move out whose saving is enough, checked on the model
        L.forEach(function (l) { var n = names(l.parts), e = H().effect(ev.hit.filter(function (x) { return !n.some(function (m) { return m === partName(x); }); })); if (e.conditions.some(function (q) { return q.key === c.key; })) return; var fx = l.parts.some(function (x) { return !x.run && FIXED.test(x.name || ''); }); if (!best || (fx ? 1 : 0) < (best.fx ? 1 : 0) || (fx === best.fx && n.length < best.n.length)) best = { l: l, n: n, fx: fx }; });
        var all = [c].concat(_arr(c.also)), who = best ? best.l.job.name + ' (' + _list(best.n) + ')' : 'one of them', chk = best ? ' Checked on the model: with ' + best.l.job.name + ' kept, ' + c.fcId + ' no longer happens from an event in this zone.' : '';
        var gaps = keptApart(z).filter(function (k) { return c.groups.indexOf(k.group.id) >= 0; }), near = gaps.length ? ' The nearest two are ' + (gaps[0].gap >= 1000 ? (Math.round(gaps[0].gap / 100) / 10).toFixed(1) + ' m' : Math.round(gaps[0].gap) + ' mm') + ' apart, and ' + 'a ' + types[0] + ' here is taken to fill the zone.' : '';
        var src = names([].concat.apply([], c.events.map(function (e) { return e.sources; })));
        return { id: 'fc:' + z.code + ':' + hash(c.key), rule: 'TOGETHER', zone: z.code, fc: { fcId: c.fcId, desc: c.desc, severity: c.severity, level: c.level },
            intro: 'This zone holds something that can start a ' + types.join(' or a ') + '. This checks that one such event cannot take away more than the aircraft can lose.',
            text: 'A ' + types.join(' or a ') + ' in this zone takes out ' + _list(jobs) + ': ' + _list(all.map(function (q) { return q.desc + ' (' + q.severity + ')'; })) + '. What protects them?',
            why: all.map(function (q) { return '<b>' + E(q.fcId + ' ' + q.desc) + '</b> (' + E(q.severity) + ')'; }).join(' and ') + ', from the FHA. ' + E(c.how.join('; ')) + '. It can start at ' + E(_list(src)) + '.' + E(near),
            whyText: _list(all.map(function (q) { return q.fcId + ' ' + q.desc + ' (' + q.severity + ')'; })) + ', from the FHA. ' + c.how.join('; ') + '. It can start at ' + _list(src) + '.' + near,
            subject: { pids: marks.map(function (m) { return m.pids[0]; }), names: jobs, gap: gaps.length ? gaps[0].gap : null }, marks: rings(marks), legend: legend,
            options: [{ id: 'wall', proposed: !best || !best.fx, label: 'Protect ' + who, status: 'mitigated', mitigation: 'Barrier around ' + who + ': ' + SHIELD.FIRE.replace('a fireproof wall between them', 'fireproof wall'), means: 'It keeps working while the rest of the zone is lost.', impact: 'Needs ' + SHIELD.FIRE + '.' + chk + ' Written as a requirement; the barrier\'s proof is listed as needed evidence.' },
                { id: 'move', label: 'Move ' + who + ' out of this zone', status: 'open', mitigation: 'Design change: move or reroute ' + who + ' out of ' + z.code, means: 'One event here can then take only what is left.', impact: 'Records a design change.' + chk + ' The finding stays open until the CAD model shows it.' },
                { id: 'accept', label: 'They are built and tested to survive it', status: 'accepted', mitigation: _list(jobs) + ' qualified for a ' + types.join(' or a ') + ' in ' + z.code + '; accepted', means: 'The parts keep working through the event.', impact: 'Accepts it. The qualification (test report) is listed as the evidence it needs.' }] };
    }
    function hazardRows(z) {
        return z.hazards.map(function (e) { var w = e.effect.conditions.filter(function (c) { return H().sevRank(c.severity) >= 3; }), f = fnList(H().functionsOf(e.hit));
            return { type: e.type, from: names(e.sources), reaches: e.type === 'Fire' || e.type === 'Burst' ? 'Everything in the zone' : _list(names(e.hit)), functions: f.map(function (x) { return x.name; }), conds: w, worst: e.effect.conditions[0] || null, unknown: e.effect.unknown }; });
    }

    // ---- the parts nobody linked: asked once, on one screen, used by every PRA and ZSA -----------------------------------------------------
    function unknownParts(list) { var o = {}; list.forEach(function (x) { if (H().tokensOf(x).some(function (t) { return t[0] === '?'; })) { var k = H().keyOf(x); if (!o[k]) o[k] = x; } }); return Object.keys(o).sort().map(function (k) { return { key: k, part: o[k] }; }); }
    function askHtml(list, act) {
        if (!list.length) return ''; var E = root.SLAutopilotUI.E;
        return '<details class="slap-ask" data-hz-ask="1"' + (list.length < 6 ? ' open' : '') + '><summary>' + list.length + (list.length === 1 ? ' part' : ' parts') + ' the project does not say the job of</summary><div class="slap-why">Pick what each one does. It is asked once and used in every PRA and ZSA. Until then the tool never counts it as safe.</div><table class="slap-tbl"><tr><th>Part</th><th>What it does</th></tr>' + list.map(function (u) {
            var C = H().candidates(u.part), own = C.filter(function (c) { return c.own; }), oth = C.filter(function (c) { return !c.own; }), op = function (c) { return '<option value="' + E(c.id) + '">' + E(c.label) + (c.own ? '' : ' (' + E(c.sysName) + ')') + '</option>'; };
            return '<tr><td>' + E(u.part.run ? partName(u.part) : u.part.name + (u.part.designator ? ' (' + u.part.designator + ')' : '')) + '</td><td><select data-hz-job="' + E(u.key) + '" aria-label="What ' + E(u.part.name || u.part.run) + ' does" onchange="' + act + '(' + E(JSON.stringify(u.key)) + ',this.value)"><option value="">Not said yet</option><option value="-">Nothing the FHA names a loss for</option>' + (own.length ? '<optgroup label="Its own system">' + own.map(op).join('') + '</optgroup>' : '') + '<optgroup label="Other systems">' + oth.map(op).join('') + '</optgroup></select></td></tr>'; }).join('') + '</table></details>';
    }
    function setJob(key, v) { if (!v) return { ok: false }; var U = root.SLAutopilotUI, r = H().setJobs(key, v === '-' ? [] : [v], U ? U.who() : 'Engineer', { at: U && U.now ? U.now() : undefined }); if (r.ok && U) U.save(); return r; }

    root.SLHazardPath = { VERSION: VERSION, on: on, boxIn: boxIn, clearMove: clearMove, moveWords: moveWords, events: events, assess: assess, zones: zones, decisions: decisions, lanes: lanes, propose: propose, moveText: moveText, question: question, unknownParts: unknownParts, askHtml: askHtml, resultHtml: resultHtml, blocks: blocks, lossBlocks: lossBlocks, zoneRows: zoneRows, condText: condText, pct: pct, list: _list, setJob: setJob, partName: partName, names: names, zoneCode: zoneCode, zoneHazards: zoneHazards, zoneDecisions: zoneDecisions, keptApart: keptApart, zoneQuestion: zoneQuestion, hazardRows: hazardRows, rings: rings, SHIELD: SHIELD, MARGIN: MARGIN };
    if (typeof module !== 'undefined' && module.exports) module.exports = root.SLHazardPath;
})(typeof window !== 'undefined' ? window : globalThis);
