// crdt_store.js (SLCrdtStore v1.0, 25 Dec 2026): where the live shared copy is kept on the server, as a log of changes.
//
// WHY. Every save sent the whole copy: 16 MB for the Aeolus, on a server that stops a statement at 8 seconds. Saves were
// cancelled ("Not saved for your team") and on 24 Dec 2026 the database restarted under them. A save now sends only what
// changed since the last one that succeeded, compressed: a few KB.
//
// HOW. project_crdt_log: rows are added, never changed. A batch is one save, in parts of at most PART characters.
//   delta  what changed. Yjs changes can be applied in any order and any number of times, so two people saving at once
//          both keep their work, and a save repeated after a lost answer does no harm (same batch id: "already there" is a yes).
//   full   now and then (FOLD_COUNT batches or FOLD_BYTES) one browser writes the whole copy and then removes the batches it
//          has folded in: only those it has read itself, and only after every part of the full copy is confirmed.
// project_crdt (one row, the whole copy) is what older builds read and write. It is read when it is newer than what the last
// full copy covers (folded_at), and still refreshed at a fold while it is small enough to save safely (OLD_MAX).
// A server without the table (a customer's own, not updated yet) works the old way: SLCrdtStore says so with mode 'whole'.
(function (root) {
    'use strict';
    var VERSION = '1.0', PART = 480000, FOLD_COUNT = 40, FOLD_BYTES = 1500000, OLD_MAX = 1500000, PAGE = 12, DROP = 40, REQ_MS = 30000;
    var T = 'project_crdt_log', OLD = 'project_crdt';
    function n(k, d) { var v = root[k]; return typeof v === 'number' ? v : d; }
    function b64(u) { var s = '', C = 0x8000; for (var i = 0; i < u.length; i += C) s += String.fromCharCode.apply(null, u.subarray(i, i + C)); return root.btoa(s); }
    function un64(s) { var b = root.atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
    function pipe(u, S, how) { return new root.Response(new root.Blob([u]).stream().pipeThrough(new S(how))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
    // 'g:' compressed, 'r:' as it is (a browser without CompressionStream); each says which it is
    function pack(u) { if (typeof root.CompressionStream !== 'function') return Promise.resolve('r:' + b64(u)); return pipe(u, root.CompressionStream, 'gzip').then(function (z) { return 'g:' + b64(z); }); }
    function unpack(s) { var k = s.slice(0, 2), u = un64(s.slice(2)); if (k === 'r:') return Promise.resolve(u); if (k !== 'g:') return Promise.reject(new Error('a saved change is in a form this version cannot read'));
        if (typeof root.DecompressionStream !== 'function') return Promise.reject(new Error('this browser is too old to read the shared copy; update it')); return pipe(u, root.DecompressionStream, 'gzip'); }
    function uuid() { if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID(); var b = root.crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); }
    // one request: an error or no answer is a rejection that says why
    function ask(q) {
        return new Promise(function (ok, no) {
            var ms = n('SL_CRDT_SAVE_TIMEOUT_MS', REQ_MS), done = false, t = root.setTimeout(function () { if (!done) { done = true; no(new Error('the cloud did not answer within ' + Math.round(ms / 1000) + ' seconds')); } }, ms);
            Promise.resolve(q).then(function (r) { if (done) return; done = true; root.clearTimeout(t); if (r && r.error) { var e = new Error(String(r.error.message || r.error.code || 'the cloud refused')); e.code = r.error.code; no(e); } else ok(r || {}); },
                function (e) { if (done) return; done = true; root.clearTimeout(t); no(e instanceof Error ? e : new Error(String(e || 'no connection to the cloud'))); });
        });
    }
    function noTable(e) { return !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST106'); }
    function same(a, b) { if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    // is every change `mine` counts already in `theirs` (state vectors: per author, how far)
    function covers(Y, theirs, mine) { var A = Y.decodeStateVector(theirs), B = Y.decodeStateVector(mine), all = true; B.forEach(function (c, k) { if ((A.get(k) || 0) < c) all = false; }); return all; }

    // open(client, projectId, ydoc, Y): the store of one open project
    function open(client, pid, doc, Y) {
        // have: every batch folded into `doc`, by size. folds: the stamps of the one-row copy the full copies cover.
        var S = { mode: null, loaded: false, have: {}, bytes: 0, half: [], pending: [], moving: [], inflight: null, folds: {}, oldRaw: null, closed: false, folding: false, busy: null, foldErr: null };

        function list() {   // what there is, without the contents
            var by = {}, last = 0;
            var page = function () {
                return ask(client.from(T).select('id,batch,part,parts,kind,folded_at,created_at').eq('project_id', pid).gt('id', last).order('id', { ascending: true }).limit(1000)).then(function (r) {
                    var L = r.data || []; L.forEach(function (x) { last = Math.max(last, x.id); var b = by[x.batch] = by[x.batch] || { kind: x.kind, parts: x.parts, n: 0, folded: x.folded_at || null, at: x.created_at }; b.n++; });
                    return L.length === 1000 ? page() : by;
                });
            };
            return page();
        }
        // the contents of these batches: { batch: text }, a batch left out when a part is gone
        function read(ids, by) {
            var out = {}, groups = [], cur = [], n0 = 0;
            ids.forEach(function (k) { if (cur.length && n0 + by[k].parts > PAGE) { groups.push(cur); cur = []; n0 = 0; } cur.push(k); n0 += by[k].parts; }); if (cur.length) groups.push(cur);
            return groups.reduce(function (c, g) { return c.then(function () { return ask(client.from(T).select('batch,part,data').eq('project_id', pid).in('batch', g)); }).then(function (r) {
                var p = {}; (r.data || []).forEach(function (x) { (p[x.batch] = p[x.batch] || [])[x.part] = x.data; });
                g.forEach(function (k) { var q = p[k] || [], whole = true; for (var i = 0; i < by[k].parts; i++) if (q[i] == null) whole = false; if (whole) out[k] = q.join(''); }); }); }, Promise.resolve()).then(function () { return out; });
        }
        // every batch this document does not have yet. Another browser may fold while this reads: a batch that was listed and
        // is gone when it is read has been folded into a full copy, so the list is taken again.
        function fetchNew(tries) {
            return list().then(function (by) {
                var whole = Object.keys(by).filter(function (k) { return by[k].n === by[k].parts; }), want = whole.filter(function (k) { return S.have[k] == null; });
                return read(want, by).then(function (tx) {
                    if (want.some(function (k) { return tx[k] == null; })) { if (tries >= 4) throw new Error('the shared copy kept changing while it was read'); return fetchNew(tries + 1); }
                    S.half = Object.keys(by).filter(function (k) { return by[k].n !== by[k].parts && Date.now() - Date.parse(by[k].at) > 86400000; });
                    whole.forEach(function (k) { if (by[k].kind === 'full' && by[k].folded) S.folds[Date.parse(by[k].folded)] = 1; });
                    return { by: by, tx: tx, want: want };
                });
            });
        }
        // the one-row copy older builds write: read when its stamp is not one already read or covered by a full copy
        function readOld(got) {
            return ask(client.from(OLD).select('updated_at').eq('project_id', pid).maybeSingle()).then(function (r) {
                var raw = r.data && r.data.updated_at; if (!raw || raw === S.oldRaw) return; if (S.folds[Date.parse(raw)]) { S.oldRaw = raw; return; }
                return ask(client.from(OLD).select('state,updated_at').eq('project_id', pid).maybeSingle()).then(function (q) { if (q.data && q.data.state) { got.push(un64(q.data.state)); S.oldRaw = q.data.updated_at; } });
            });
        }
        // read what the server has into the document. Resolves true when it had anything new. Rejects when it could not be read.
        function load() {
            var hadLocal = Y.encodeStateVector(doc).length > 1, got = [], took = {};
            return fetchNew(0).then(function (R) { S.mode = 'log'; return R; }, function (e) { if (!noTable(e)) throw e; S.mode = 'whole'; return { by: {}, tx: {}, want: [] }; }).then(function (R) {
                return R.want.reduce(function (c, k) { return c.then(function () { return unpack(R.tx[k]); }).then(function (u) { got.push(u); took[k] = [R.tx[k].length, R.by[k].kind]; }); }, Promise.resolve());
            }).then(function () { return readOld(got); }).then(function () {
                if (S.closed) return false;
                if (got.length) doc.transact(function () { got.forEach(function (u) { Y.applyUpdate(doc, u, 'persist'); }); }, 'persist');
                Object.keys(took).forEach(function (k) { if (S.have[k] == null) { S.have[k] = took[k][0]; if (took[k][1] === 'delta') S.bytes += took[k][0]; } });
                // what this computer holds and the server does not (work done offline, or a save that never got through)
                if (!S.loaded && hadLocal) {
                    var srv = new Y.Doc(); got.forEach(function (u) { Y.applyUpdate(srv, u); });
                    var sv = Y.encodeStateVector(srv), mine = Y.encodeStateVector(doc);
                    // the same authors to the same point and the same removals: nothing to send
                    if (!covers(Y, sv, mine) || !same(Y.encodeStateAsUpdate(doc, mine), Y.encodeStateAsUpdate(srv, sv))) S.pending = [Y.encodeStateAsUpdate(doc, sv)];
                    srv.destroy();
                }
                S.loaded = true;
                return got.length > 0;
            });
        }
        // every change to the document that did not come from the server or from this computer's own copy
        function note(u) { S.pending.push(u); if (S.pending.length > 400) S.pending = [Y.mergeUpdates(S.pending)]; }
        function waiting() { return S.pending.length > 0 || S.moving.length > 0 || !!S.inflight; }

        function send(B) {
            var p = Math.ceil(B.text.length / PART) || 1, i = B.next; if (i >= p) return Promise.resolve();
            var row = { project_id: pid, batch: B.id, part: i, parts: p, kind: B.kind, data: B.text.slice(i * PART, (i + 1) * PART) }; if (B.folded) row.folded_at = B.folded;
            return ask(client.from(T).insert(row)).catch(function (e) { if (e.code !== '23505') throw e; }).then(function () { B.next = i + 1; return send(B); });   // already there: an earlier try whose answer was lost
        }
        // save what changed. One at a time. A batch that fails is tried again as it was; later changes wait behind it.
        function save() {
            if (S.busy) return S.busy;
            var end = function () { S.busy = null; };
            S.busy = (S.loaded ? Promise.resolve() : load()).then(function () { return S.mode === 'whole' ? whole() : changes(); });
            S.busy.then(end, end); return S.busy;
        }
        function changes() {
            if (!waiting()) return Promise.resolve(false);
            if (!S.inflight && !S.moving.length) { S.moving = S.pending; S.pending = []; }
            return (S.inflight ? Promise.resolve(S.inflight) : pack(S.moving.length === 1 ? S.moving[0] : Y.mergeUpdates(S.moving)).then(function (t) { S.moving = []; return (S.inflight = { id: uuid(), kind: 'delta', text: t, next: 0 }); }))
                .then(function (B) { return send(B).then(function () { S.have[B.id] = B.text.length; S.bytes += B.text.length; S.inflight = null; return S.pending.length ? changes() : true; }); });
        }
        function whole() {
            var st = b64(Y.encodeStateAsUpdate(doc)), keep = S.pending; S.pending = [];
            return ask(client.from(OLD).upsert({ project_id: pid, state: st, updated_at: new Date().toISOString() }, { onConflict: 'project_id' })).then(function () { return true; }, function (e) { S.pending = keep.concat(S.pending); throw e; });
        }
        function due() { return S.mode === 'log' && S.loaded && !S.closed && !waiting() && !S.folding && (Object.keys(S.have).length > n('SL_CRDT_FOLD_COUNT', FOLD_COUNT) || S.bytes > n('SL_CRDT_FOLD_BYTES', FOLD_BYTES)); }
        // older builds read the one-row copy: kept fresh while it is small. Written only over the very copy this document has
        // read; when an older build saved since, its work stays there and the next load reads it.
        function refreshOld(u) {
            if (u.length * 4 / 3 > n('SL_CRDT_OLD_MAX', OLD_MAX)) return Promise.resolve();
            var now = new Date().toISOString(), row = { state: b64(u), updated_at: now };
            var q = S.oldRaw ? client.from(OLD).update(row).eq('project_id', pid).eq('updated_at', S.oldRaw).select('updated_at') : client.from(OLD).insert(Object.assign({ project_id: pid }, row)).select('updated_at');
            return ask(q).then(function (r) { if (r.data && r.data.length) S.oldRaw = r.data[0].updated_at; }).catch(function () {});
        }
        // write the whole copy, then remove the batches it covers. A fold that fails changes nothing and is not a failed save.
        function fold() {
            if (!due()) return Promise.resolve(false);
            S.folding = true; var gone, u, B;
            // what the others saved is read first (it reached this document live, the log does not know that), so one full copy covers all
            return load().then(function () { if (S.closed || waiting()) throw new Error('there is something to save first'); gone = Object.keys(S.have).concat(S.half); u = Y.encodeStateAsUpdate(doc); return refreshOld(u); }).then(function () { return pack(u); }).then(function (t) { if (S.closed) throw new Error('the project was closed'); B = { id: uuid(), kind: 'full', text: t, next: 0, folded: S.oldRaw || null }; return send(B); }).then(function () {
                S.have[B.id] = B.text.length; if (S.oldRaw) S.folds[Date.parse(S.oldRaw)] = 1; S.bytes = 0; S.half = [];
                var step = function () { if (!gone.length) return; var c = gone.splice(0, DROP); return ask(client.from(T).delete().eq('project_id', pid).in('batch', c)).then(function () { c.forEach(function (k) { delete S.have[k]; }); return step(); }); };
                return step();
            }).then(function () { S.folding = false; S.foldErr = null; return true; }, function (e) { S.folding = false; S.foldErr = String(e && e.message || e); return false; });
        }
        return { load: load, note: note, save: save, fold: fold, due: due, waiting: waiting, project: pid, close: function () { S.closed = true; },
            state: function () { return { mode: S.mode, loaded: S.loaded, batches: Object.keys(S.have).length, bytes: S.bytes, waiting: waiting(), folding: S.folding, foldError: S.foldErr }; } };
    }
    root.SLCrdtStore = { VERSION: VERSION, open: open, _pack: pack, _unpack: unpack };
})(typeof window !== 'undefined' ? window : this);
