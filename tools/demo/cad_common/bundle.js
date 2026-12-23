/* The two files a demo aircraft's CAD model ships as (site/cad_bundle.js), from its STEP file, by Safety Lab's own reader:
   <x>_cad_mesh.bin (the drawn shapes, finer than an import makes them: 10 degrees between facets) and <x>_cad_step.bin
   (the STEP file). gzip with no name or time in it, so the same STEP file gives the same bytes. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), crypto = require('crypto');
const SITE = path.join(__dirname, '..', '..', '..', 'site');
function sandbox(extra) {
  const sb = Object.assign({ console, Math, JSON, Object, Array, String, Number, Date, Map, Set, RegExp, Error, Promise, isFinite, isNaN, parseFloat, parseInt, TextEncoder, TextDecoder, performance,
    Uint8Array, Int8Array, Int32Array, Uint32Array, Uint16Array, Float32Array, Float64Array, ArrayBuffer, DataView, setTimeout: () => 0 }, extra || {});
  sb.window = sb; sb.globalThis = sb; sb.self = sb; vm.createContext(sb); return sb;
}
const run = (sb, f) => vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), sb, { filename: f });
async function read(STEP) {
  const rd = sandbox(); for (const f of ['cad_step_struct.js', 'cad_import.js', 'cad_brep.js', 'cad_bundle.js']) run(rd, f);
  const D = path.join(SITE, 'vendor', 'occt-fast'), FM = await require(path.join(D, 'slcad_occt.js'))({ print: () => {}, printErr: () => {}, locateFile: p => path.join(D, p) });
  const bytes = new Uint8Array(fs.readFileSync(STEP)), go = (lin, ang) => rd.SLCadBrep.convertFast(FM, bytes, { keep: false, linearDeflection: lin, angularDeflection: ang, maxTrianglesPerPart: 1e9, maxTrianglesTotal: 1e9 });
  const cf = go(0.00012, 0.17), std = go(0.00012, 0.8);
  // a long thin part (an 86 m stringer) keeps the fine steps along its length and fewer around it
  if (std.model.protos.length !== cf.model.protos.length) throw new Error('The two readings differ.');
  cf.model.protos.forEach((p, i) => { const q = std.model.protos[i]; if (p.index.length > 27000 && q.index.length < p.index.length) { p.position = q.position; p.index = q.index; p.faces = q.faces; p.normal = null; } });
  if (!cf.model.tree || !cf.model.tree.full) throw new Error('The STEP structure was not read in full: ' + JSON.stringify(cf.model.tree));
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  return { rd, model: cf.model, bytes, sha256, parts: rd.SLCadImport.projectEntry(cf.model, {}).parts };
}
const gz = b => { const z = zlib.gzipSync(b, { level: 9 }); z[9] = 255; return z; };
function write(R, prefix) {
  const u8 = R.rd.SLCadBundle.pack(R.rd.SLCadImport._cachePayload(R.sha256, R.model)), m = gz(Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength)), s = gz(Buffer.from(R.bytes));
  fs.writeFileSync(prefix + '_cad_mesh.bin', m); fs.writeFileSync(prefix + '_cad_step.bin', s);
  return { mesh: m.length, step: s.length, triangles: R.model.protos.reduce((n, p) => n + p.index.length / 3, 0) };
}
module.exports = { sandbox, run, read, write, SITE };
if (require.main === module) read(process.argv[2]).then(R => console.log(JSON.stringify(Object.assign({ parts: R.parts.length, sha256: R.sha256.slice(0, 12) }, write(R, process.argv[3]))))).catch(e => { console.error(e.stack || e); process.exit(1); });
