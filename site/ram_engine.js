// ram_engine.js (SLRamEngine v1.0, 25 Dec 2026): dispatch reliability, worked out two independent ways. No screen code.
//
//   exact(items, o)      the chance a departure is late or canceled because of the aircraft, by formula, for one aircraft
//   sim(items, o, S)     the whole fleet flown flight by flight, with shared repair crews and shared spares (seeded: the same
//                        settings always give the same answer)
// With crews and spares unlimited the two must agree (same()). They share no formula: that is the point.
//
// THE MODEL, in words
//   Each aircraft flies out from its main base and back, over and over. Every item can fail in flight at its failure rate
//   (constant, per flight hour). At the stop, everything that must be fixed is fixed before the next departure. A departure
//   counts as late when the repair runs more than 15 minutes past the planned stop (the usual definition of a technical delay).
//   An item: { id, name, n (alike units on one aircraft), rate (failures per flight hour, all n together), mttr (hours to
//   replace one at the aircraft), out (units that may be out at departure: 0 = every one must work) }.
//   Units that may be out are carried to the main base and fixed there. One failure too many is fixed where it is found.
//   Away from base a repair needs the part and people at that stop (o.kit) or it waits for them (o.order hours).
//   o: { L flight hours per flight, fh flight hours a year per aircraft, away planned hours at the away stop, prep hours to
//        get ready and close up around each repair, order hours to bring in a missing part or team, kit true/false }
(function (root) {
    'use strict';
    var VERSION = '1.0', HY = 8760, GRACE = 0.25;
    function times(o) { var flights = o.fh / o.L, cyc = HY / flights, home = 2 * cyc - 2 * o.L - o.away; return { flights: flights, cyc: cyc, home: home, pair: 2 * cyc, ok: home > 0 }; }
    function fits(g, o, where, t) { var R = g.mttr + o.prep; return where === 'home' ? R <= t.home + GRACE : !!o.kit && R <= o.away + GRACE; }
    // P(at least k of m fail), each with chance p
    function atLeast(m, k, p) { if (k <= 0) return 1; if (m < k) return 0; if (p < 1e-9) return choose(m, k) * Math.pow(p, k); var s = 0; for (var i = k; i <= m; i++) s += choose(m, i) * Math.pow(p, i) * Math.pow(1 - p, m - i); return Math.min(1, s); }
    function choose(n, k) { var c = 1; for (var i = 0; i < k; i++) c = c * (n - i) / (i + 1); return c; }
    // the chance one departure is late because of this item, by kind of stop
    function exactItem(g, o) {
        var t = times(o), n = g.n, m = Math.min(n, Math.max(0, g.out || 0)), p = 1 - Math.exp(-(g.rate / n) * o.L);
        if (m >= n || !(g.rate > 0)) return { home: 0, away: 0 };
        var away = atLeast(n, m + 1, p), home = away * away;   // it was fixed at the away stop, so it starts the way home whole
        for (var x = 0; x <= m; x++) home += choose(n, x) * Math.pow(p, x) * Math.pow(1 - p, n - x) * atLeast(n - x, m + 1 - x, p);
        return { home: fits(g, o, 'home', t) ? 0 : home, away: fits(g, o, 'away', t) ? 0 : away };
    }
    // an aircraft's chance is worked out for the whole stop first, then the two kinds of stop are averaged
    function exact(items, o) {
        var lh = 0, la = 0, by = items.map(function (g) { var r = exactItem(g, o); lh += Math.log1p(-r.home); la += Math.log1p(-r.away); return { g: g, home: r.home, away: r.away, p: (r.home + r.away) / 2 }; });
        by.sort(function (x, y) { return y.p - x.p || (x.g.id < y.g.id ? -1 : 1); });
        return { dr: (Math.exp(lh) + Math.exp(la)) / 2, home: Math.exp(lh), away: Math.exp(la), by: by, t: times(o) };
    }

    // ---- spares: the fewest to hold so a part is on the shelf when asked for, at least `pl` of the time ----------------
    // Failures arrive at random (Poisson); d = how many are away being replaced at any moment = demand rate x days to replace.
    function stock(d, pl) { if (!(d > 0)) return 0; var s = 1, term = Math.exp(-d), cdf = term; while (cdf < pl && s < 100000) { term *= d / s; cdf += term; s++; } return s; }
    function demand(g, o, S) { return g.rate * o.fh * S.fleet / HY * S.lead * 24; }
    function shelfFor(items, o, S) { return items.map(function (g) { return S.pl >= 1 ? Infinity : stock(demand(g, o, S), S.pl); }); }

    // ---- the fleet, flight by flight -------------------------------------------------------------------------------------
    // S: { fleet, crews (Infinity = no limit), pl (chance a part is on the shelf; 1 = no limit), lead days to replace a spare,
    //      years, seed, shelf? [units per item, in place of pl], board? days to keep flight by flight for the picture }
    // sfc32: a longer, cleaner random stream. With the first choice (mulberry32) every one of four seeds came out low: over 27 million
    // departures by 0.01 of a point (found by same(), 25 Dec 2026). With this one the difference is noise around zero.
    function rng(seed) { var a = 0x9E3779B9, b = 0x243F6A88, c = seed | 0, d = 1, f = function () { var t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0; return (t >>> 0) / 4294967296; }; for (var i = 0; i < 20; i++) f(); return f; }
    function start(items, o, S) {
        var R = rng(S.seed || 1), t = times(o), G = [], SH = S.shelf || shelfFor(items, o, S), shelf = [], n, tot = 0, cum = [];
        items.forEach(function (g, i) { if (g.rate > 0 && (g.out || 0) < g.n) { G.push(g); shelf.push(SH[i]); cum.push(tot += g.rate); } }); n = G.length;
        var hold = shelf.slice(), warm = Math.min(HY, S.lead * 48), end = warm + S.years * HY, ex = function (m) { return -Math.log(1 - R()) * m; };
        var free = S.crews === Infinity || !S.crews, crew = []; for (var c = 0; c < (free ? 0 : S.crews); c++) crew.push(0);
        var NB = 25, dep = [], late = [], b; for (b = 0; b < NB; b++) { dep.push(0); late.push(0); }
        var down = 0, wCrew = 0, wPart = 0, jobs = 0, busy = 0, due = [], waits = G.map(function () { return 0; }), used = G.map(function () { return 0; }), ac = [], board = [], bEnd = warm + (S.board || 0) * 24;
        for (var i = 0; i < S.fleet; i++) ac.push({ i: i, t: R() * t.pair, home: false, open: {} });
        function returns(now) { for (var k = due.length - 1; k >= 0; k--) if (due[k].t <= now) { shelf[due[k].g]++; due.splice(k, 1); } }
        function part(gi, now) { if (shelf[gi] === Infinity) return now; returns(now); used[gi]++; if (shelf[gi] > 0) { shelf[gi]--; due.push({ t: now + S.lead * 24, g: gi }); return now; } if (now >= warm) { wPart += o.order; waits[gi] += o.order; } return now + o.order; }
        function repair(gi, now) {
            var a = part(gi, now), k = 0, st = a, f; if (!free) { for (var j = 1; j < crew.length; j++) if (crew[j] < crew[k]) k = j; st = Math.max(a, crew[k]); }
            f = st + G[gi].mttr + o.prep; if (!free) crew[k] = f; if (now >= warm) { jobs++; wCrew += st - a; busy += f - st; } return f;
        }
        function flight() {
            var a = null; for (var i = 0; i < ac.length; i++) if (!a || ac[i].t < a.t) a = ac[i]; if (a.t >= end) return false;
            var land = a.t + o.L, home = !a.home, plan = land + (home ? t.home : o.away), ready = plan, x = tot > 0 ? ex(1 / tot) : Infinity;
            while (x < o.L) { var u = R() * tot, lo = 0, hi = n - 1; while (lo < hi) { var m = lo + hi >> 1; if (cum[m] < u) lo = m + 1; else hi = m; } var out = a.open[lo] || 0; if (R() < (G[lo].n - out) / G[lo].n) a.open[lo] = out + 1; x += ex(1 / tot); }
            for (var key in a.open) {
                var gi = +key, q = a.open[key], it = G[gi], al = it.out || 0, f;
                if (home) { for (var z = 0; z < q; z++) { f = repair(gi, land); if (z < q - al) ready = Math.max(ready, f); } delete a.open[key]; }
                else if (q > al) { f = land + (o.kit ? 0 : o.order) + it.mttr + o.prep; ready = Math.max(ready, f); delete a.open[key]; }
            }
            if (land >= warm) { var bi = Math.min(NB - 1, Math.floor((land - warm) / (end - warm) * NB)); dep[bi]++; if (ready > plan + GRACE) late[bi]++; down += Math.max(0, ready - plan); }
            if (land >= warm && a.t < bEnd) board.push({ a: a.i, off: a.t - warm, on: land - warm, plan: plan - warm, go: ready - warm, late: ready > plan + GRACE });
            a.t = ready; a.home = home; return true;
        }
        function result() {
            var D = 0, L = 0, r = []; for (var b = 0; b < NB; b++) { D += dep[b]; L += late[b]; if (dep[b]) r.push(1 - late[b] / dep[b]); }
            // the spread between 25 equal stretches of time: it counts the days when one problem holds up several aircraft
            var p = 1 - L / D, mean = r.reduce(function (x, y) { return x + y; }, 0) / r.length, v = r.reduce(function (x, y) { return x + (y - mean) * (y - mean); }, 0) / Math.max(1, r.length - 1), se = Math.max(Math.sqrt(v / r.length), 1e-9);
            return { board: board, dr: p, se: se, lo: Math.max(0, p - 1.96 * se), hi: Math.min(1, p + 1.96 * se), dep: D, late: L, ready: 1 - down / (S.fleet * (end - warm)), waitCrew: jobs ? wCrew / jobs : 0, waitPart: jobs ? wPart / jobs : 0, jobs: jobs / S.years, crewBusy: free ? null : busy / (S.crews * (end - warm)),
                short: G.map(function (g, i) { return { id: g.id, name: g.name, hold: hold[i], used: used[i], wait: waits[i] / S.years }; }).filter(function (x) { return x.wait > 0; }).sort(function (x, y) { return y.wait - x.wait; }) };
        }
        return { step: function (ms) { var T = Date.now(); for (var k = 0; ; k++) { if (!flight()) return true; if ((k & 255) === 255 && Date.now() - T > ms) return false; } }, done: function () { return ac.length ? Math.min.apply(null, ac.map(function (a) { return a.t; })) / end : 1; }, result: result };
    }
    function sim(items, o, S) { var r = start(items, o, S); while (!r.step(1e9)); return r.result(); }
    // the two methods on the same case: no limit on crews or spares
    function same(ex, r) { return { diff: r.dr - ex.dr, z: (r.dr - ex.dr) / r.se, ok: Math.abs(r.dr - ex.dr) <= Math.max(3 * r.se, 1e-6) }; }
    var api = { VERSION: VERSION, GRACE: GRACE, HY: HY, times: times, exactItem: exactItem, exact: exact, atLeast: atLeast, stock: stock, demand: demand, shelfFor: shelfFor, start: start, sim: sim, same: same };
    root.SLRamEngine = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
