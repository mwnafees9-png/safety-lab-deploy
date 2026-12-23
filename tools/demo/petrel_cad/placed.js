/* Where every installed unit of the Petrel BW-250 sits in the 23 Dec 2026 solid model: items.js, with the 126 units that had to
   move to sit inside the true body (moved.json: ident, zone, position in meters, size in meters; every one stays in its own zone).
   Approved by Waqas, 23 Dec 2026. items.js itself is unchanged: the December 14 model kept for saved copies is made from it. */
'use strict';
const M = {}; for (const [id, zone, pos, size] of require('./moved.json')) M[id] = { zone, pos, size };
module.exports = require('./items').map((i) => { const m = M[i.id]; if (!m) return i; if (m.zone !== i.zone) throw new Error(i.id + ' moved to another zone.'); return Object.assign({}, i, { pos: m.pos, size: m.size }); });
