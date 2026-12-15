# Build spec: Petrel BW-250, blended wing body airliner demo

Status: DRAFT for Waqas to correct before authoring starts. 14 Dec 2026.

## Rulings so far (Waqas, 14 Dec 2026)

- A new Safety Lab demo built around a blended wing body airliner, for the JetZero conversation.
- More thorough than Aeolus HL-1, for every single analysis.
- A detailed CAD model, generated, original, with every system's parts placed and routed inside it.
- An invented aircraft. It never names JetZero, the Z4 or Jet1, the same way Aeolus never names Radia or WindRunner.
- Full build now. The JetZero call is not to be run on Aeolus.

## What the aircraft is (all invented; our assumptions, state 'Assumed')

- Petrel BW-250: a 250 seat blended wing body airliner, 5,000 nm class, 14 CFR Part 25 with special conditions for the novel configuration.
- Two high bypass turbofans mounted on top of the aft centerbody, on pylons.
- Full fly by wire, no mechanical reversion. Pitch and roll by elevons across the trailing edge; yaw by rudders on the outboard fins and by split drag rudders. No horizontal tail.
- A wide, non cylindrical pressurized cabin in the centerbody, divided into bays, with the cargo holds outboard of the cabin.
- Fuel in the outer wing tanks, away from the cabin. Main gear under the centerbody, nose gear forward.
- 270 V DC and 115 V AC electrical system, three hydraulic systems with electro hydrostatic backup on the primary elevons.

## Why this shape gives the safety team real work (what the demo must show)

1. Loss of pitch control with no tail: elevons do both pitch and roll, so the two functions share surfaces, actuators and computers.
2. Engine rotor burst above and behind a pressurized cabin, with fragments able to reach the aft pressure wall, the elevon actuators and both hydraulic runs.
3. Thrust line above the center of gravity: a thrust change is a pitch change, so powerplant failures reach the flight controls.
4. A cabin with fewer doors per seat and long distances to an exit: evacuation, smoke and decompression conditions.
5. A flat pressure vessel: structural and decompression conditions that a cylinder does not have.
6. Engine inlets behind the wing upper surface: inlet distortion and ice shed from the body into the engines.

## Size, against Aeolus HL-1

| | Aeolus HL-1 | Petrel BW-250 target |
|---|---|---|
| Systems | 24 (28 with the four engines) | 30 |
| Aircraft functions | 12 | 16 |
| Aircraft failure conditions | 60 | 80, every one evaluated in every flight phase |
| System failure conditions | about 150 | 220 |
| Fault tree pages | 60 | 100, each with its verification mirror |
| CAD zones | 47 | 64 |
| CAD parts | (measure from the HL-1 generator) | 1.5 times HL-1 |

## Every analysis, filled (the bar is: nothing opens empty)

- AFHA, all 80 conditions, every phase, with crew and occupant effects.
- Plan Autopilot: SSPP, HF plan and RAM plan answered.
- Interdependence, MAC and CoFFE Autopilots answered for all 80 conditions.
- PASA with one appendix per function; PASA Autopilot answered.
- SFHA for all 30 systems.
- PSSA per system with trees to item level, item DALs, hidden failures and check intervals; PSSA Autopilot answered.
- FMEA and FMES per system, feeding the SSA.
- SSA per system and the ASA, with verification mirrors and real rates; SSA and ASA Autopilots answered.
- ZSA from the CAD model for all 64 zones; ZSA Autopilot answered.
- PRA on the CAD model: rotor burst for both engines, tire burst, wheel well fire, bird strike, lightning, cabin and hold fire; PRA Autopilot answered.
- CMA: every independence claim in the trees; CMA Autopilot answered.
- Markov models, event trees and bowties where the architecture calls for them.
- RAM: prediction, allocation, maintenance, MSG-3, MMEL, life cycle cost, sneak, software reliability.
- Human factors: all ten HF Autopilot steps.
- Requirements generated and traced; verification evidence; reviews and sign offs; baselines; problem reports.

## Build stages (each one loads and passes its tests before the next starts)

1. Aircraft, functions, 30 systems, AFHA (80 conditions, every phase). Hidden behind `?demo=petrel`.
2. SFHA, PASA and PSSA trees, DAL allocation, requirements.
3. CAD generator: airframe, 64 zones, all parts and routes; STEP and data files.
4. ZSA, PRA and CMA on the model.
5. FMEA, FMES, SSA, ASA, verification mirrors, Markov, event trees, bowties.
6. RAM, human factors, the three plans, every Autopilot answered.
7. Test suite for the demo, picker entry, desktop bundle, ship.

## Files (mirrors the HL-1 layout)

- `site/petrel_showcase.js` (loader), `site/demo_showcase_petrel.js` (builder)
- `site/demo/petrel_plans.js`, `petrel_apx.js`, `petrel_hf.js`, `petrel_cad_data.js`, `petrel_cad_step.js`
- `tools/demo/petrel_cad/` (geometry, systems, items, routes, make_step, build_demo_cad)
- `tests/regression_petrel_demo.test.js`, `regression_petrel_cad_demo.test.js`, `regression_petrel_apx_demo.test.js`
- `site/demo_picker.js` entry, added only at stage 7.

## Open for Waqas

- The name (Petrel BW-250) and seat count.
- The six "real work" themes above: add, remove or reorder.
- Winglet and split drag rudders for yaw (chosen to stay clear of any real program's tail).
