# How the demo aircraft are drawn (22 and 23 December 2026)

Python with OpenCascade (`cadquery-ocp`), run in a folder named `/home/claude/cad` (the paths inside the scripts). For one aircraft, for example `kestrel`:

1. `python3 kestrel/build.py` draws the airframe and every unit (`struct.pkl`, `units.pkl`, `brep/`). Aeolus is `hl1/aeolus.py` then `hl1/units.py`.
2. `python3 lib/pack.py kestrel` writes each part's exact geometry (`out/kestrel.json`), one body per unit, checked by reading it back.
3. `python3 lib/aircraft.py kestrel` adds units, systems and routes (`out/kestrel.aircraft.json`).
4. `node tools/demo/cad_common/make_step.js out/kestrel.aircraft.json out/kestrel.step`
5. `node tools/demo/cad_common/build.js kestrel out/kestrel.step` writes the three files in `site/demo`.

Step 5 can also run on its own from what ships: `node tools/demo/cad_common/build.js kestrel`.
Aeolus uses flat ended tubes (Sys Lab measures its routes); the others have round ends so bends close.
Petrel: `petrel_cad/placed.js` holds the 126 units moved into the true body, `petrel_cad/runs.js` the runs brought inside it. `petrel/reroute.py` is how the runs were worked out.
