/* The runs of the Petrel BW-250 as the 23 Dec 2026 solid model carries them: routes.js, with the runs that left the true body
   brought back inside it (rerouted.json, meters): the engine services go down inside the pylons, the others keep clear of the
   skin. Same runs, same ends, same line types. routes.js itself is unchanged: the December 14 model is made from it. */
'use strict';
const B = require('./routes'), N = require('./rerouted.json'); for (const k of Object.keys(N)) if (!B.some((r) => r.id === k)) throw new Error('No run ' + k);
const R = B.map((r) => (N[r.id] ? Object.assign({}, r, { pts: N[r.id] }) : r)); R.lineType = B.lineType; module.exports = R;
