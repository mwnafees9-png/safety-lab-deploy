// ============================================================================
// cad_bundle.js, v1.0 (window.SLCadBundle, 23 Dec 2026): a demo aircraft's CAD model, shipped with the app.
//
// Two files per aircraft, both gzip inside a plain .bin (the browser unpacks them):
//   demo/<x>_cad_mesh.bin   the drawn shapes as Safety Lab's own STEP reader made them, so the model is on screen in
//                           seconds on any computer (positions kept to 1/65,000 of each part's size)
//   demo/<x>_cad_step.bin   the STEP file itself, read only when exact measurement asks for it; checked against the
//                           model's fingerprint like any file the user opens
// A showcase registers its aircraft with SLCadBundle.register(...); the viewer, the report pictures and exact
// measurement find it by fingerprint (window.SLCadBundled). A customer's model never passes here.
// ============================================================================
(function (root) {
    'use strict';
    var VERSION = '1.0', MAGIC = 0x4D434C53;   // 'SLCM'
    var KIND = { Int32Array: Int32Array, Float32Array: Float32Array, Float64Array: Float64Array, Uint8Array: Uint8Array, Uint32Array: Uint32Array, Uint16Array: Uint16Array };

    // ---- payload (cad_import.js cache, version 2) <-> bytes. Bytes of one kind are kept together, so they compress well.
    function pack(payload) {
        var blobs = [], at = 0, H = { sha256: payload.sha256, units: payload.units, schema: payload.schema || null, reader: payload.reader || null, attrs: payload.attrs || null, extra: {}, protos: [], arrays: [] };
        function put(ta) { var u8 = new Uint8Array(ta.buffer, ta.byteOffset, ta.byteLength); at += (8 - at % 8) % 8; var o = at; blobs.push([o, u8]); at += u8.length; return o; }
        function split16(a) { var n = a.length, u = new Uint8Array(n * 2); for (var i = 0; i < n; i++) { u[i] = a[i] & 255; u[n + i] = a[i] >> 8 & 255; } return u; }
        function split32(a) { var n = a.length, u = new Uint8Array(n * 4); for (var i = 0; i < n; i++) { u[i] = a[i] & 255; u[n + i] = a[i] >>> 8 & 255; u[2 * n + i] = a[i] >>> 16 & 255; u[3 * n + i] = a[i] >>> 24; } return u; }
        var zz = function (v) { return v << 1 ^ v >> 31; };
        payload.protos.forEach(function (p) {
            var P = p.position, n = P.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], i, j;
            for (i = 0; i < P.length; i++) { j = i % 3; if (P[i] < lo[j]) lo[j] = P[i]; if (P[i] > hi[j]) hi[j] = P[i]; }
            if (!n) { lo = [0, 0, 0]; hi = [0, 0, 0]; }
            var q = new Uint16Array(P.length), prev = [0, 0, 0];
            for (j = 0; j < 3; j++) for (i = 0; i < n; i++) { var s = hi[j] - lo[j], v = s > 0 ? Math.round((P[i * 3 + j] - lo[j]) / s * 65535) : 0, d = v - prev[j]; prev[j] = v; q[j * n + i] = zz(d << 16 >> 16) & 65535; }
            var I = p.index, di = new Uint32Array(I.length), last = 0; for (i = 0; i < I.length; i++) { di[i] = zz(I[i] - last) >>> 0; last = I[i]; }
            var F = p.faces || [], f = new Uint32Array(F.length); for (i = 0; i < F.length; i++) f[i] = F[i].last - F[i].first + 1;
            H.protos.push({ v: n, t: I.length / 3, f: F.length, lo: lo, hi: hi, p: put(split16(q)), i: put(split32(di)), r: put(split32(f)), d: p.decimated ? 1 : 0 });
        });
        ['packed', 'parts'].forEach(function (k) { var o = payload[k]; if (!o) { H.extra[k] = null; return; } var e = {}; Object.keys(o).forEach(function (q) { var v = o[q]; if (ArrayBuffer.isView(v)) { var name = v.constructor.name; e[q] = { $: H.arrays.length }; H.arrays.push({ k: name, o: put(v), n: v.length }); } else e[q] = v; }); H.extra[k] = e; });
        var head = new TextEncoder().encode(JSON.stringify(H)), base = 12 + head.length; base += (8 - base % 8) % 8;
        var out = new Uint8Array(base + at), dv = new DataView(out.buffer); dv.setUint32(0, MAGIC, true); dv.setUint32(4, 1, true); dv.setUint32(8, head.length, true); out.set(head, 12);
        blobs.forEach(function (b) { out.set(b[1], base + b[0]); });
        return out;
    }
    function unpack(u8) {
        var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); if (dv.getUint32(0, true) !== MAGIC || dv.getUint32(4, true) !== 1) throw new Error('This is not a bundled model.');
        var hl = dv.getUint32(8, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(12, 12 + hl))), base = 12 + hl; base += (8 - base % 8) % 8;
        var un = function (z) { return z >>> 1 ^ -(z & 1); };
        var protos = H.protos.map(function (h) {
            var n = h.v, P = new Float32Array(n * 3), a = base + h.p, m = n * 3, i, j;
            for (j = 0; j < 3; j++) { var c = 0, s = (h.hi[j] - h.lo[j]) / 65535, l = h.lo[j]; for (i = 0; i < n; i++) { var k = j * n + i; c = c + un(u8[a + k] | u8[a + m + k] << 8) & 65535; P[i * 3 + j] = l + c * s; } }
            var N = h.t * 3, I = new Uint32Array(N), b = base + h.i, last = 0; for (i = 0; i < N; i++) { last += un((u8[b + i] | u8[b + N + i] << 8 | u8[b + 2 * N + i] << 16 | u8[b + 3 * N + i] << 24) >>> 0); I[i] = last; }
            var F = new Array(h.f), g = base + h.r, at = 0, nf = h.f; for (i = 0; i < nf; i++) { var w = u8[g + i] | u8[g + nf + i] << 8 | u8[g + 2 * nf + i] << 16 | u8[g + 3 * nf + i] << 24; F[i] = { first: at, last: at + w - 1 }; at += w; }
            var o = { position: P, index: I, normal: null, faces: F }; if (h.d) o.decimated = true; return o;
        });
        var out = { version: 2, ts: 1, sha256: H.sha256, units: H.units, createdAt: new Date().toISOString(), schema: H.schema, reader: H.reader, protos: protos, attrs: H.attrs || undefined };
        ['packed', 'parts'].forEach(function (k) { var e = H.extra[k]; if (!e) { out[k] = null; return; } var o = {}; Object.keys(e).forEach(function (q) { var v = e[q]; if (v && typeof v === 'object' && v.$ !== undefined) { var A = H.arrays[v.$], T = KIND[A.k], by = A.n * T.BYTES_PER_ELEMENT, s = u8.slice(base + A.o, base + A.o + by); o[q] = new T(s.buffer, 0, A.n); } else o[q] = v; }); out[k] = o; });
        return out;
    }

    // ---- in the app
    function fetchGz(url) {
        return root.fetch(url).then(function (r) { if (!r.ok) throw new Error('The demo model could not be loaded (' + r.status + ').'); return r.arrayBuffer(); }).then(function (ab) {
            var u = new Uint8Array(ab); if (!(u[0] === 0x1f && u[1] === 0x8b)) return u;   // already unpacked on the way
            if (typeof root.DecompressionStream !== 'function') throw new Error('This browser cannot unpack the demo model. Use a current Chrome, Edge, Safari or Firefox.');
            return new root.Response(new root.Blob([ab]).stream().pipeThrough(new root.DecompressionStream('gzip'))).arrayBuffer().then(function (b) { return new Uint8Array(b); });
        });
    }
    // o: { sha256, fileName, label, mesh: url, step: url } (or meshData / stepData: functions giving the bytes, as in the one-file Sys Lab)
    function register(o) {
        if (!o || !o.sha256) return null; var B = root.SLCadBundled = root.SLCadBundled || {}, busy = null;
        return B[o.sha256] = { fileName: o.fileName, label: o.label,
            // the drawn shapes, put in this browser's cache like a model it has read itself
            ready: function () { return busy || (busy = (o.meshData ? Promise.resolve().then(o.meshData) : fetchGz(o.mesh)).then(function (u8) { var p = unpack(u8); if (p.sha256 !== o.sha256) throw new Error('The bundled demo model does not match the project.'); return root.SLCadImport.cachePut(o.sha256, p).catch(function () {}).then(function () { return p; }); }).then(function (p) { busy = null; return p; }, function (e) { busy = null; throw e; })); },
            file: function () { return (o.stepData ? Promise.resolve().then(o.stepData) : fetchGz(o.step)).then(function (u8) { return new root.File([u8], o.fileName, { type: 'application/step' }); }); } };
    }
    function of(entry) { return (root.SLCadBundled && entry && entry.sha256 && root.SLCadBundled[entry.sha256]) || null; }

    var api = { VERSION: VERSION, pack: pack, unpack: unpack, register: register, of: of, fetchGz: fetchGz };
    root.SLCadBundle = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
