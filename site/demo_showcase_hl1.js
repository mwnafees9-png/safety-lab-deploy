// 13 Oct 2026 (math fix 7): the AND gates carried the DAL option in the wrong field (dalIndependence: 'option-1' / 'option-2'), which the allocator silently read as a non-provisional reduction. The option now sits in dalOption and the independence is the default claim, so no DAL reduction is taken until CMA substantiates it (the badge shows the would-be DAL); see tests/regression_dal_row_20261013.test.js
// demo_showcase_hl1.js — Aeolus HL-1 — outsized freighter demo project.
//
// A Part 25 outsized freighter threaded through the full ARP 4761A spine:
// AFHA → PASA → SFHA → PSSA → SSA → ASA, with fourteen systems, their
// functions, failure conditions and quantified fault trees, plus PRA / ZSA /
// CMA, reliability, maintainability and human-factors assessments.
//
// ---------------------------------------------------------------------------
// WHAT THIS IS
// ---------------------------------------------------------------------------
// The HL-1 is a fictional aircraft: a four-engine, high-wing freighter sized to
// carry a single 105 m wind-turbine blade into a semi-prepared strip at the
// wind farm. It is not any company's programme. The configuration is a
// plausible answer to that mission and nothing more.
//
// The demo is built the way a real early-programme assessment is built — on a
// thin specification and a thick stack of assumptions:
//
//   [SPEC]   — fixed by the aircraft specification handed to the safety team.
//              Payload case, landing distance, engine count, loading concept.
//   [PRELIM] — preliminary design data, not yet frozen. Cite it, but expect it
//              to move.
//   everything else — our engineering assumption, recorded with state
//              'Assumed' so the first thing a reader sees is what was given to
//              us and what we invented.
//
// That split is the point of the demo. Systems architecture, redundancy levels,
// failure rates, DAL allocations, zone definitions and every severity
// classification sit in the third category. So does the certification basis.
//
// This demonstrates method, not a safety assessment of any real aircraft.
// ---------------------------------------------------------------------------

(function () {
    'use strict';

    // Every failure condition, every phase (4 Dec 2026). See evaluateEveryPhase below.
    const PHASE_EVAL = {
        ac: {
            'FC-01': [['Standing, Taxi', 'On the ground the landing gear holds the pitch attitude; the elevators have no part until rotation, which the Takeoff row covers.']],
            'FC-02': [['Standing, Taxi', 'On the ground the landing gear holds the pitch attitude; a pitch command has no effect before rotation.'],
                      { p: 'Climb, Cruise, Descent', sev: 'Major', ac: 'Pitch excursion away from the ground, with height and time to recover.', crew: 'Opposite-sense correction; workload raised.', pax: 'Possible minor injuries to anyone not seated.' }],
            'FC-03': [['Standing, Taxi', 'On the ground the landing gear holds the aircraft level; roll control has no part until lift-off.']],
            'FC-04': [['Standing, Taxi', 'At taxi speed the rudders have no authority; ground directional control is by nose-wheel steering and differential braking (FC-09).'],
                      { p: 'Cruise, Descent', sev: 'Major', ac: 'The fins keep the aircraft directionally stable with symmetric thrust; an engine failure at this speed is held with thrust and bank.', crew: 'Thrust reduced on the opposite side; workload raised.', pax: 'Discomfort.' }],
            'FC-05': [['Standing', 'Standing, thrust is not used; ground power and the APU keep the aircraft supplied.'],
                      { p: 'Taxi', sev: 'Minor', ac: 'The aircraft stops on the taxiway; it is stopped and held on the brake accumulator and towed clear.', crew: 'Stop, set the parking brake, call for a tow.', pax: 'No effect.' }],
            'FC-06': [['Standing', 'Standing, thrust is not used; ground power or the battery supplies the aircraft.'],
                      { p: 'Taxi', sev: 'Minor', ac: 'Asymmetric taxi thrust held with steering and differential braking.', crew: 'Slow taxi back to the stand.', pax: 'No effect.' },
                      { p: 'Cruise, Descent', sev: 'Major', ac: 'Drift-down on two engines to a lower level; diversion.', crew: 'Asymmetric flight and diversion; workload raised.', pax: 'Discomfort.' },
                      { p: 'Approach', sev: 'Hazardous', ac: 'A go-around on two engines on one side at maximum payload may not make the required climb gradient.', crew: 'Full rudder and bank in a go-around; workload very high.', pax: 'Serious injuries possible.' },
                      { p: 'Landing', sev: 'Major', ac: 'Committed to land; reverse thrust is not used on one side, rudder and brakes hold the centerline.', crew: 'Asymmetric landing procedure; workload raised.', pax: 'Discomfort.' }],
            'FC-07': [['Standing, Taxi', 'Taxi thrust is at or near idle; any asymmetry is held with steering and brakes, so it cannot exceed controllable limits.'],
                      ['Cruise, Descent', 'Well above the minimum control speeds the fins control any asymmetry the engines can make, so it cannot exceed controllable limits.'],
                      { p: 'Approach', sev: 'Hazardous', ac: 'An undetected engine failure in a go-around near the minimum control speed; directional divergence before the crew identifies it.', crew: 'Misidentification of the failed powerplant.', pax: 'Serious injuries possible.' },
                      ['Landing', 'After touchdown thrust is at idle or in reverse; an asymmetric reverse on the ground is assessed as loss of ground directional control (FC-09).']],
            'FC-08': [['Standing', 'Standing, the aircraft is chocked with the parking brake set; nothing needs decelerating.'],
                      { p: 'Taxi', sev: 'Major', ac: 'Unable to stop at taxi speed; collision with an obstacle or ground equipment possible.', crew: 'Emergency brake and reverse at idle; workload raised.', pax: 'Minor injuries possible.' },
                      { p: 'Takeoff', sev: 'Catastrophic', ac: 'A rejected take-off at maximum payload with no means of deceleration; overrun beyond the 1,800 m strip.', crew: 'No remaining means of deceleration.', pax: 'Fatalities.' },
                      ['Climb, Cruise, Descent, Approach', 'Airborne: the wheel brakes, the ground spoilers and the reversers have no part until touchdown, which the Landing row covers.']],
            'FC-09': [['Standing', 'Standing, the aircraft is not moving.'],
                      { p: 'Taxi', sev: 'Major', ac: 'Leaves the taxiway at low speed onto unprepared ground.', crew: 'Stop with the brakes; tow back.', pax: 'Minor injuries possible.' },
                      ['Climb, Cruise, Descent, Approach', 'Airborne: nose-wheel steering and differential braking act only with weight on wheels.']],
            'FC-10': [['Standing, Taxi', 'On the ground the displays are not needed to control the aircraft; the loss is found before take-off and the aircraft is not dispatched.']],
            'FC-11': [['Standing, Taxi', 'On the ground the aircraft is not controlled by attitude or airspeed; the attitude and airspeed are cross-checked at the start of the take-off roll, which the Takeoff row covers.']],
            'FC-12': [['Standing, Taxi', 'On the ground the hazardous states alerting serves have not begun; the take-off configuration warning, at thrust advance, is in the Takeoff row.']],
            'FC-13': [['Standing, Taxi, Takeoff', 'The airframe is de-iced before departure and the holdover time covers the ground and the take-off roll; wing ice protection is first needed once airborne.'],
                      ['Landing', 'After touchdown ice on the wing no longer matters; ice carried to the landing is in the Approach row.']],
            'FC-14': [['Standing', 'Standing, thrust is not used; ground power and the APU keep the aircraft supplied.'],
                      { p: 'Taxi', sev: 'Minor', ac: 'The engines run down and the aircraft stops on the taxiway; it is held on the brake accumulator and towed clear.', crew: 'Stop, set the parking brake, call for a tow.', pax: 'No effect.' }],
            'FC-15': [['Standing, Taxi, Takeoff', 'On the ground the gear is down and locked, with the ground locks fitted until taxi; a gear collapse on the ground is FC-28.'],
                      ['Climb, Cruise, Descent', 'The gear is retracted; it is first commanded down on the approach.'],
                      ['Approach', 'The gear is extended on the approach, but a failure to extend or lock has its effect at touchdown, which the Landing row covers.']],
            'FC-17': [['Standing, Taxi', 'The condition is defined in flight. On the ground the item sits within the loading limits, checked before the doors close, and taxi loads are below the restraint design loads.']],
            'FC-18': [['Standing, Taxi', 'The center of gravity is set by the load before departure; it has its effect at rotation, which the Takeoff row covers.'],
                      ['Cruise, Descent, Approach, Landing', 'The condition is the center of gravity at take-off. After a safe take-off fuel burn keeps it within the envelope by schedule; a payload shift in flight is FC-17.']],
            'FC-19': [['Standing, Taxi', 'The wrong figures are accepted on the ground, but they act at rotation, which the Takeoff row covers.'],
                      ['Climb, Cruise, Descent, Approach, Landing', 'Once the aircraft has rotated and climbed away safely it has flown within the envelope; a center of gravity still outside it in the climb is the FC-18 Climb row.']],
            'FC-20': [['Standing, Taxi, Takeoff, Approach, Landing', 'The hold is unpressurized on the ground, and the pressure difference below 10,000 ft is too small for its loss to matter to the payload.']],
            'FC-21': [['Standing, Taxi, Takeoff', 'The outflow valves are open on the ground and the pressure difference at take-off is close to zero.'],
                      ['Descent, Approach, Landing', 'In the descent the outside pressure rises and the pressure difference falls with it, even with the outflow valves closed, so it cannot go beyond the structural limit.']],
            'FC-22': [['Standing, Taxi, Takeoff, Approach, Landing', 'Below 10,000 ft the crew needs neither pressurization nor oxygen.'],
                      { p: 'Climb, Descent', sev: 'Hazardous', ac: 'Loss of pressure above 25,000 ft in the climb or early descent with no oxygen.', crew: 'Immediate descent; the time of useful consciousness is short but the aircraft is below cruise altitude.', pax: 'No other occupants.' }],
            'FC-23': [['Standing, Taxi', 'The condition is defined in flight. An uncommanded door movement on the ground is the system condition FC-NZD04.'],
                      { p: 'Descent, Approach, Landing', sev: 'Catastrophic', ac: 'The door in the airflow and loss of primary structure at the forward end of the hold.', crew: 'No recovery available.', pax: 'Fatalities.' }],
            'FC-24': [['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'The indication is used before dispatch. Once the door is confirmed closed and locked, losing the indication in flight changes nothing; a false "locked" is FC-25.']],
            'FC-25': [['Standing, Taxi', 'The false indication is accepted on the ground, but its effect, an unlocked door, comes in flight, in the Takeoff, Climb and Cruise rows.'],
                      { p: 'Descent, Approach, Landing', sev: 'Catastrophic', ac: 'An unlocked primary structural door can still open until touchdown; leads directly to FC-23.', crew: 'Crew has positive but false indication.', pax: 'Fatalities.' }],
            'FC-26': [['Standing', 'Standing, nothing is being controlled; the loss is found before taxi and the aircraft is not dispatched.'],
                      { p: 'Taxi', sev: 'Major', ac: 'Displays, lights and steering control lost while taxiing; the aircraft is stopped on the brake accumulator.', crew: 'Stop and hold; workload raised.', pax: 'No effect.' }],
            'FC-27': [['Standing', 'Standing, nothing is being controlled; the parking brake holds on its accumulator.'],
                      { p: 'Taxi', sev: 'Major', ac: 'Steering and normal braking lost at taxi speed; the aircraft is stopped on the brake accumulator.', crew: 'Emergency braking; workload raised.', pax: 'Minor injuries possible.' }],
            'FC-28': [['Standing', 'Standing, only static loads act, well within the static strength of the gear and airframe.'],
                      { p: 'Taxi', sev: 'Major', ac: 'Gear or airframe failure at taxi speed on an unpaved surface; the aircraft settles on its structure with little energy.', crew: 'Shut down and leave the aircraft.', pax: 'Minor injuries possible.' },
                      ['Climb, Cruise, Descent, Approach', 'Airborne: no ground loads act on the gear or airframe.']],
            'FC-29': [{ p: 'Standing, Taxi', sev: 'Hazardous', ac: 'Fire grows undetected on the ground; loss of the aircraft possible.', crew: 'Late evacuation of the flight deck.', pax: 'Serious injuries possible.' }],
            'FC-30': [{ p: 'Standing, Taxi', sev: 'Minor', ac: 'Thrust rises at low speed; the aircraft is held on the brakes and the engine shut down.', crew: 'Brakes and engine shutdown.', pax: 'No effect.' },
                      { p: 'Cruise, Descent', sev: 'Minor', ac: 'A thrust excursion at high speed is easily held.', crew: 'Engine identified and shut down.', pax: 'No effect.' },
                      { p: 'Landing', sev: 'Major', ac: 'Thrust rises in the flare or the landing roll and lengthens the landing on a 1,800 m strip.', crew: 'Thrust lever to idle, engine shut down, maximum braking.', pax: 'Discomfort.' }],
            'FC-31': [['Standing, Taxi, Takeoff', 'The autopilot is not engaged on the ground or in the take-off; it is hand flown until the climb.'],
                      ['Climb, Cruise, Descent', 'The condition is defined near the ground. Away from it an autopilot pitch excursion leaves height to recover after the crew disconnects, and sets no stricter class than the approach case.']],
            'FC-32': [['Standing, Taxi, Takeoff, Landing', 'The autopilot and autothrust are not used on the ground, in the take-off or in the landing on this aircraft.']],
            'FC-33': [['Standing, Taxi, Takeoff, Climb, Cruise, Descent', 'The condition is a go-around, which is flown only from the approach.'],
                      ['Landing', 'Once on the ground a go-around is not attempted on a 1,800 m strip; a balked landing in the flare is part of the Approach row.']],
            'FC-34': [['Standing, Taxi', 'On the ground the landing gear carries any rolling moment; an asymmetry is found by the take-off configuration check.'],
                      ['Climb, Cruise, Descent', 'The flaps and slats are retracted; they move only in the take-off, the approach and the landing.']],
            'FC-35': [['Standing, Taxi, Takeoff, Climb, Cruise, Descent', 'The extension for landing is made on the approach; before that it is not needed. A failure to extend for take-off is found by the take-off configuration check.']],
            'FC-36': [['Standing, Taxi', 'On the ground a retraction has no effect on the aircraft; the take-off configuration warning stops the take-off before it starts.'],
                      ['Cruise, Descent', 'The flaps and slats are already retracted.'],
                      ['Approach, Landing', 'The condition is defined at take-off. An uncommanded retraction on the approach removes the extension for landing and is assessed as FC-35.']],
            'FC-37': [['Standing, Taxi', 'On the ground, ground power or the engines supply the aircraft; the APU is a convenience there.'],
                      ['Takeoff, Climb, Approach, Landing', 'In these phases the APU is not relied on: the battery and the remaining generators cover the time to land. It is relied on only in the cruise and descent.']],
            'FC-38': [['Cruise, Descent, Approach, Landing', 'The APU does not supply air to the flight deck from the cruise on; the engines do.']],
            'FC-39': [['Standing, Taxi', 'On the ground the crew holds position and the aircraft does not depart without communication.']],
            'FC-40': [['Standing, Taxi, Takeoff, Approach, Landing', 'Datalink clearances are used only in the climb, cruise and descent; on the ground and in the terminal phases clearances come by voice.']],
            'FC-41': [['Standing', 'Standing, the aircraft is not moving.'],
                      { p: 'Taxi', sev: 'Major', ac: 'Taxiing at night on an unlit strip without lights; the crew stops and holds until the strip is lit or the aircraft is towed.', crew: 'Stop and hold.', pax: 'No effect.' },
                      { p: 'Takeoff', sev: 'Hazardous', ac: 'Take-off roll at night on an unlit strip without lights; the edge of the strip cannot be seen.', crew: 'Reject below decision speed; workload very high.', pax: 'Serious injuries possible.' },
                      ['Climb, Cruise, Descent', 'Away from the ground the landing and taxi lights are not needed.']],
            'FC-42': [['Standing, Taxi', 'On the ground the crew holds position with hand torches and the aircraft does not depart.']],
            'FC-43': [{ p: 'Taxi, Takeoff', sev: 'Major', ac: 'An evacuation on the taxiway or after a rejected take-off at night without escape path lighting.', crew: 'Evacuation slowed.', pax: 'Injuries during evacuation possible.' },
                      ['Climb, Cruise, Descent, Approach', 'Nobody leaves the aircraft in flight; the lights are needed once it is on the ground.']],
            'FC-44': [['Standing, Taxi, Takeoff, Climb, Descent, Approach, Landing', 'The lavatory is used, and the waste tank holds enough to leak, only in the long cruise of the 3-hour mission; the tank is drained on the ground.']],
            'FC-45': [['Standing, Taxi, Takeoff, Climb, Descent, Approach, Landing', 'Potable water is needed only in the long cruise of the 3-hour mission.']],
            'FC-46': [['Standing, Taxi', 'The recorders are checked at power-up; a loss on the ground is found before departure and the aircraft is not dispatched without them.']],
            'FC-47': [['Standing, Taxi', 'The stall warning is inhibited with weight on wheels.'],
                      { p: 'Cruise, Descent', sev: 'Major', ac: 'The stall margin at altitude narrows in turbulence; the warning is lost but the scheduled speed keeps a margin.', crew: 'Speed watched closely; workload raised.', pax: 'Discomfort.' }],
            'FC-48': [['Standing, Taxi', 'The stick pusher is inhibited with weight on wheels.'],
                      ['Cruise, Descent', 'The condition is defined at low altitude. Away from the ground a push is recovered with height in hand and sets no stricter class.'],
                      { p: 'Landing', sev: 'Catastrophic', ac: 'A nose-down push in the flare with no height to recover.', crew: 'No recovery available.', pax: 'Fatalities.' }],
            'FC-49': [['Standing, Taxi', 'The stall protection is inhibited with weight on wheels.'],
                      ['Climb, Cruise, Descent', 'The condition is defined near the stall. In these phases speeds are scheduled well above it; the shaker (FC-47) is the warning there.'],
                      { p: 'Landing', sev: 'Hazardous', ac: 'Speed decays toward the stall in the flare with no protection.', crew: 'Speed held by hand; workload high.', pax: 'Serious injuries possible.' }],
            'FC-50': [['Standing, Taxi, Takeoff, Climb, Cruise, Descent, Landing', 'The condition is defined on the approach to an unsurveyed strip. Departures follow the published obstacle-clearance climb, away from the ground.']],
            'FC-51': [['Standing, Taxi, Takeoff, Approach, Landing', 'Collision avoidance resolution advisories are inhibited close to the ground; ATC and visual separation cover the terminal area.']],
            'FC-52': [['Standing, Taxi, Takeoff, Climb, Cruise, Descent, Landing', 'The condition is defined near the strip on the approach. In the climb-out a pull-up is the way the aircraft is already going; away from the ground there is no terrain warning to be false.']],
            'FC-53': [['Standing', 'Standing, the aircraft is not moving.'],
                      { p: 'Taxi', sev: 'Minor', ac: 'Forward view lost while taxiing in rain or ice; the crew stops and holds.', crew: 'Stop and hold.', pax: 'No effect.' },
                      { p: 'Takeoff', sev: 'Major', ac: 'Forward view lost on the take-off roll in rain or ice.', crew: 'Reject below decision speed or continue on instruments; workload raised.', pax: 'Discomfort.' },
                      ['Climb, Cruise, Descent', 'Away from the ground the aircraft is flown on instruments and the forward view is not needed; it is needed again on the approach.']],
            'FC-54': [['Standing, Taxi', 'On the ground an avionics overheat is found before departure and the avionics are powered down; the aircraft is not dispatched.']],
            'FC-55': [['Standing, Taxi', 'The indication is read on the ground to set the flaps, but its effect, a take-off with the wrong setting, is in the Takeoff row.'],
                      ['Climb, Cruise, Descent', 'The flaps are retracted and the indication is not used.']],
            'FC-56': [['Standing, Taxi', 'The wrong quantity is accepted on the ground at refuelling, but its effect, fuel running out, is in the flight rows.']],
            'FC-57': [['Standing', 'Standing, nothing is being controlled; the parking brake holds on its accumulator.'],
                      { p: 'Taxi', sev: 'Minor', ac: 'The remaining system keeps braking and steering; slow taxi back.', crew: 'Slow taxi to the stand.', pax: 'No effect.' }],
            'FC-58': [['Standing, Taxi, Climb, Cruise, Descent, Approach, Landing', 'The condition is defined at take-off. Elsewhere a shutdown on a false warning leaves three engines and time to confirm the warning; it adds nothing to the one-engine loss assessed for each phase (FC-30).']],
            'FC-59': [['Standing, Taxi', 'On the ground the APU or ground power supplies the buses.']],
            'FC-60': [['Standing', 'Standing, the brakes are set anyway.'],
                      ['Taxi', 'At taxi speed an uncommanded brake application only brings the aircraft to a stop; it has no safety effect.'],
                      ['Climb, Cruise, Descent, Approach', 'Airborne the brakes have no effect on the aircraft.'],
                      { p: 'Landing', sev: 'Major', ac: 'Brakes applied before the wheels spin up: tire failures at touchdown on a semi-prepared strip.', crew: 'Hold the centerline with steering and rudder.', pax: 'Discomfort.' }]
        },
        sys: {
            'FC-FCS02': [{ p: 'Climb, Cruise, Descent', sev: 'Major', ac: 'Pitch excursion away from the ground, with height to recover (FC-02 Climb, Cruise, Descent row).', crew: 'Opposite-sense correction.', pax: '' }],
            'FC-FCS05': [['Taxi', 'The ground spoilers deploy only at touchdown or in a rejected take-off; at taxi speed they add nothing to the brakes.'],
                         { p: 'Takeoff', sev: 'Major', ac: 'Longer stop in a rejected take-off; the brakes and reversers remain (FC-08 Takeoff row).', crew: 'Maximum braking.', pax: '' }],
            'FC-PRP01': [['Standing, Taxi', 'The condition is a shutdown in flight; on the ground an engine stop is the taxi case of FC-30 and has no further effect.']],
            'FC-PRP02': [['Taxi', 'The condition is a shutdown in flight; two engines stopping at taxi is held with steering and brakes (FC-06 Taxi row).'],
                         { p: 'Cruise, Descent', sev: 'Major', ac: 'Drift-down on two engines and diversion (FC-06 Cruise, Descent row).', crew: 'Asymmetric flight and diversion.', pax: '' },
                         { p: 'Approach', sev: 'Hazardous', ac: 'Go-around climb not assured at maximum payload (FC-06 Approach row).', crew: 'Full rudder and bank in a go-around.', pax: '' },
                         { p: 'Landing', sev: 'Major', ac: 'Asymmetric landing without reverse on one side (FC-06 Landing row).', crew: 'Asymmetric landing procedure.', pax: '' }],
            'FC-PRP03': [['Taxi', 'The condition is a shutdown in flight; all engines stopping at taxi is the FC-05 Taxi row, met by the brake accumulator and a tow.']],
            'FC-PRP04': [['Taxi', 'Reverse thrust is not used to taxi.'],
                         { p: 'Takeoff', sev: 'Major', ac: 'A longer stop in a rejected take-off; the brakes and ground spoilers remain (FC-08 Takeoff row).', crew: 'Maximum braking.', pax: '' }],
            'FC-EPS01': [{ p: 'Taxi', sev: 'Major', ac: 'Displays, lights and steering control lost at taxi; stopped on the brake accumulator (FC-26 Taxi row).', crew: 'Stop and hold.', pax: '' }],
            'FC-EPS02': [{ p: 'Taxi', sev: 'Negligible', ac: 'The remaining channels carry the load on the ground.', crew: 'Noted for maintenance.', pax: '' }],
            'FC-EPS03': [{ p: 'Taxi', sev: 'Major', ac: 'Over-voltage takes equipment off line while taxiing; the aircraft is stopped (FC-26 Taxi row).', crew: 'Stop and hold.', pax: '' }],
            'FC-HYD01': [{ p: 'Taxi', sev: 'Major', ac: 'Steering and normal braking lost at taxi; stopped on the brake accumulator (FC-27 Taxi row).', crew: 'Emergency braking.', pax: '' }],
            'FC-HYD02': [{ p: 'Taxi', sev: 'Negligible', ac: 'The other systems keep braking and steering on the ground.', crew: 'Noted for maintenance.', pax: '' }],
            'FC-HYD03': [{ p: 'Taxi', sev: 'Minor', ac: 'Pressure lost without warning while taxiing; the other systems keep braking and steering (FC-57 Taxi row).', crew: 'Slow taxi to the stand.', pax: '' }],
            'FC-PRP1-01': [['Standing, Taxi', 'The condition is a shutdown in flight; on the ground an engine stop has no safety effect.']],
            'FC-PRP2-01': [['Standing, Taxi', 'The condition is a shutdown in flight; on the ground an engine stop has no safety effect.']],
            'FC-PRP3-01': [['Standing, Taxi', 'The condition is a shutdown in flight; on the ground an engine stop has no safety effect.']],
            'FC-PRP4-01': [['Standing, Taxi', 'The condition is a shutdown in flight; on the ground an engine stop has no safety effect.']],
            'FC-HYDA-01': [{ p: 'Taxi', sev: 'Negligible', ac: 'Systems B and C keep braking and steering on the ground.', crew: 'Noted for maintenance.', pax: '' }],
            'FC-HYDB-01': [{ p: 'Taxi', sev: 'Negligible', ac: 'Systems A and C keep braking and steering on the ground.', crew: 'Noted for maintenance.', pax: '' }],
            'FC-HYDC-01': [{ p: 'Taxi', sev: 'Negligible', ac: 'Systems A and B keep braking and steering on the ground.', crew: 'Noted for maintenance.', pax: '' }],
            'FC-FUE01': [{ p: 'Taxi', sev: 'Minor', ac: 'The engines run down at taxi; held on the brake accumulator and towed clear (FC-14 Taxi row).', crew: 'Stop and call for a tow.', pax: '' }],
            'FC-FUE02': [{ p: 'Taxi', sev: 'Negligible', ac: 'One engine runs down at taxi; the others keep the aircraft moving.', crew: 'Return to the stand.', pax: '' }],
            'FC-FUE03': [['Taxi', 'On the ground a lateral imbalance is carried by the landing gear; the lateral limits apply in flight.']],
            'FC-LDG02': [{ p: 'Taxi', sev: 'Major', ac: 'Unable to stop at taxi speed (FC-08 Taxi row).', crew: 'Emergency brake.', pax: '' },
                         { p: 'Takeoff', sev: 'Catastrophic', ac: 'Rejected take-off at maximum payload with no wheel braking; overrun (FC-08 Takeoff row).', crew: 'No remaining means of deceleration.', pax: '' }],
            'FC-LDG03': [{ p: 'Taxi', sev: 'Major', ac: 'Leaves the taxiway at low speed (FC-09 Taxi row).', crew: 'Stop with the brakes.', pax: '' }],
            'FC-LDG04': [{ p: 'Taxi', sev: 'Major', ac: 'Gear failure at taxi speed; the aircraft settles on its structure (FC-28 Taxi row).', crew: 'Shut down and leave the aircraft.', pax: '' }],
            'FC-LDG05': [{ p: 'Taxi', sev: 'Minor', ac: 'Tire failures at taxi speed; the aircraft stops on the remaining tires.', crew: 'Stop and hold.', pax: '' }],
            'FC-AVI04': [['Standing, Taxi, Takeoff, Climb, Cruise, Descent', 'The position guidance this condition is about is the approach guidance to the strip; it is used only on the approach and landing.']],
            'FC-ECS03': [{ p: 'Climb, Descent', sev: 'Hazardous', ac: 'Loss of flight-deck pressure above 25,000 ft in the climb or early descent (FC-22 Climb, Descent row).', crew: 'Oxygen and immediate descent.', pax: '' }],
            'FC-NZD01': [{ p: 'Descent, Approach, Landing', sev: 'Catastrophic', ac: 'The door opens in the airflow before touchdown (FC-23 Descent, Approach, Landing row).', crew: 'No recovery available.', pax: '' }],
            'FC-NZD02': [{ p: 'Descent, Approach, Landing', sev: 'Catastrophic', ac: 'An unlocked door can still open until touchdown (FC-25 Descent, Approach, Landing row).', crew: 'Positive but false indication.', pax: '' }],
            'FC-NZD04': [['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'The condition is actuation on the ground; the door actuators are depowered and the door locked from the start of the take-off, and a door opening in flight is FC-NZD01.']],
            'FC-EWS01': [{ p: 'Taxi', sev: 'Major', ac: 'A redundancy claim defeated on the ground can take both lanes of a ground function, such as steering, at taxi.', crew: 'Stop and hold.', pax: '' }],
            'FC-EWS02': [{ p: 'Standing, Taxi', sev: 'Hazardous', ac: 'Arcing starts a fire in a routing zone on the ground (FC-29 Standing, Taxi row).', crew: 'Late evacuation.', pax: '' }],
            'FC-FPR01': [{ p: 'Standing, Taxi', sev: 'Hazardous', ac: 'Fire grows undetected on the ground (FC-29 Standing, Taxi row).', crew: 'Late evacuation.', pax: '' }],
            'FC-FPR02': [{ p: 'Standing, Taxi', sev: 'Hazardous', ac: 'A detected fire cannot be put out on the ground; ground fire services respond (FC-29 Standing, Taxi row).', crew: 'Evacuation.', pax: '' }],
            'FC-FPR03': [{ p: 'Standing, Taxi', sev: 'Minor', ac: 'A false warning on the ground leads to a shutdown and possibly an evacuation.', crew: 'Shutdown and checks.', pax: '' }],
            'FC-OXY01': [{ p: 'Climb, Descent', sev: 'Major', ac: 'No crew oxygen while the flight deck stays pressurized; the aircraft descends below 10,000 ft.', crew: 'Descent; workload raised.', pax: '' }],
            'FC-OXY02': [{ p: 'Climb, Descent', sev: 'Hazardous', ac: 'Oxygen gone when a pressure loss needs it above 25,000 ft (FC-22 Climb, Descent row).', crew: 'Immediate descent.', pax: '' }],
            'FC-LGT01': [{ p: 'Taxi', sev: 'Major', ac: 'Taxiing at night on an unlit strip without lights (FC-41 Taxi row).', crew: 'Stop and hold.', pax: '' },
                         { p: 'Takeoff', sev: 'Hazardous', ac: 'Take-off roll at night on an unlit strip without lights (FC-41 Takeoff row).', crew: 'Reject below decision speed.', pax: '' }],
            'FC-LGT03': [{ p: 'Taxi, Takeoff', sev: 'Major', ac: 'An evacuation on the taxiway or after a rejected take-off at night without escape path lighting (FC-43 Taxi, Takeoff row).', crew: 'Evacuation slowed.', pax: '' }],
            'FC-STW01': [{ p: 'Cruise, Descent', sev: 'Major', ac: 'Stall warning lost at altitude; the scheduled speed keeps a margin (FC-47 Cruise, Descent row).', crew: 'Speed watched closely.', pax: '' }],
            'FC-STW02': [{ p: 'Landing', sev: 'Catastrophic', ac: 'A nose-down push in the flare (FC-48 Landing row).', crew: 'No recovery available.', pax: '' }],
            'FC-STW03': [{ p: 'Landing', sev: 'Hazardous', ac: 'No stall protection as speed decays in the flare (FC-49 Landing row).', crew: 'Speed held by hand.', pax: '' }],
            'FC-WSH01': [{ p: 'Taxi', sev: 'Minor', ac: 'Windshield ices or fogs while taxiing; the crew stops (FC-53 Taxi row).', crew: 'Stop and hold.', pax: '' },
                         { p: 'Takeoff', sev: 'Major', ac: 'Forward view lost on the take-off roll in icing (FC-53 Takeoff row).', crew: 'Reject or continue on instruments.', pax: '' }],
            'FC-WSH02': [{ p: 'Taxi', sev: 'Minor', ac: 'Forward view lost while taxiing in heavy rain; the crew stops (FC-53 Taxi row).', crew: 'Stop and hold.', pax: '' },
                         { p: 'Takeoff', sev: 'Major', ac: 'Forward view lost on the take-off roll in heavy rain (FC-53 Takeoff row).', crew: 'Reject or continue on instruments.', pax: '' }]
        }
    };

    // 4 Dec 2026 (Waqas: "we should be evaluating for every phase not highlighting what we didnt assess"): every failure
    // condition in this demo is evaluated in every phase of its mission profile. Each phase is on one of the condition's
    // rows, or recorded as not applying with the reason (phaseNA on its first row, shown at the top of its Comments cell).
    // PHASE_EVAL holds those calls: ['Phases', 'reason'] for phases that do not apply, { p, sev, ac, crew, pax } for a row
    // the phases need. A system condition takes the not-applying phases of the aircraft condition it leads to (its acTrace,
    // or PHASE_EVAL.trace where the demo's system rows carry no trace), with that condition's reason, unless PHASE_EVAL
    // says otherwise for it. A call that names a phase already covered, or a
    // condition that is not in the FHA, stops the build: the demo tests build every demo.
    function evaluateEveryPhase(P, T, by, at) {
        const key = x => String(x == null ? '' : x).toLowerCase().replace(/[^a-z0-9]+/g, '');
        const prof = (P.flightPhasesData || []).map(p => String((p && p.phase) || '').trim()).filter(x => x && !/^all phases$/i.test(x));
        const phases = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const q = prof.find(y => key(y) === key(x)); if (!q) throw new Error('PHASE_EVAL: "' + x + '" is not a phase of this mission profile'); return q; });
        const condOf = r => String((r && (r.sourceCondId || r.srcCondId || r.fcId)) || '').trim();
        const allRows = (P.acFhaData || []).concat(...(P.systemsData || []).map(s => s.fha || []));
        let nid = Math.max(Number(P.internalIdCounter) || 0, ...allRows.map(r => Number(r && r.internalId) || 0)) + 1;
        const covered = (rows, c) => { const s = new Set(); rows.forEach(r => { if (!r || r.obsolete || condOf(r) !== c) return; String(r.phases || '').split(',').map(x => x.trim()).filter(Boolean).forEach(p => { if (/^all phases$/i.test(p)) prof.forEach(q => s.add(key(q))); else s.add(key(p)); }); (r.phaseNA || []).forEach(x => s.add(key(x.phase))); }); return s; };
        const headOf = (rows, c) => rows.find(r => r && !r.obsolete && condOf(r) === c);
        const na = (rows, head, ph, why) => { if (covered(rows, condOf(head)).has(key(ph))) throw new Error('PHASE_EVAL: ' + condOf(head) + ' already covers ' + ph); (head.phaseNA = head.phaseNA || []).push({ phase: ph, reason: why, by: by, at: at }); };
        const used = new Set();
        const apply = (rows, E, some) => Object.keys(E || {}).forEach(c => {
            const head = headOf(rows, c); if (!head) { if (some) return; throw new Error('PHASE_EVAL names ' + c + ', which is not in the aircraft FHA'); }
            used.add(c);
            E[c].forEach(it => {
                if (Array.isArray(it)) { phases(it[0]).forEach(ph => na(rows, head, ph, it[1])); return; }
                const ps = phases(it.p), have = covered(rows, c); ps.forEach(ph => { if (have.has(key(ph))) throw new Error('PHASE_EVAL: ' + c + ' already covers ' + ph); });
                const row = Object.assign({}, head, { internalId: nid++, phases: ps.join(', '), severity: it.sev, effAc: it.ac, effCrew: it.crew || '', effPax: it.pax || '', comments: '', assumptionIds: (head.assumptionIds || []).slice() });
                delete row.phaseNA; delete row.severityRationale; delete row.reqSource;
                let last = -1; rows.forEach((r, i) => { if (r && condOf(r) === c) last = i; }); rows.splice(last + 1, 0, row);
            });
        });
        apply(P.acFhaData, T.ac);
        const acById = new Map((P.acFhaData || []).map(r => [String(r.internalId), r]));
        (P.systemsData || []).forEach(s => {
            const rows = s.fha || []; apply(rows, T.sys, true);
            [...new Set(rows.filter(r => r && !r.obsolete).map(condOf))].forEach(c => {
                const head = headOf(rows, c), have = covered(rows, c);
                const tr = [].concat(head.acTrace != null ? head.acTrace : [], head.acTraces || []).map(x => acById.get(String(x))).filter(Boolean)[0];
                const acHead = (T.trace && T.trace[c]) ? headOf(P.acFhaData, T.trace[c]) : (tr && headOf(P.acFhaData, condOf(tr))); if (!acHead) return;
                (acHead.phaseNA || []).forEach(x => { if (!have.has(key(x.phase))) na(rows, head, x.phase, 'As ' + condOf(acHead) + ', the aircraft failure condition it leads to: ' + x.reason); });
            });
        });
        Object.keys(T.sys || {}).forEach(c => { if (!used.has(c)) throw new Error('PHASE_EVAL names ' + c + ', which is in no system FHA'); });
        P.internalIdCounter = nid + 1;
        return P;
    }

    function build() {
        let _nid = 7000;
        const id = () => _nid++;
        // 23 Nov 2026: the full-scale additions take their ids from their own range, so every id the first cut gave keeps its number
        let _nid2 = 19000;
        const id2 = () => _nid2++;
        const NOW = '2026-07-31T09:00:00.000Z';
        const T0 = Date.parse('2026-07-20T10:00:00Z');

        // ---- node builders -------------------------------------------------
        const gate = (gateType, name, kids, opts) => Object.assign({
            id: id(), name, type: 'gate', gateType, probability: 0, children: kids || []
        }, opts || {});
        const be = (name, lambda, opts) => Object.assign({
            id: id(), name, type: 'basic', lambda: lambda || 0, probability: 0,
            inputMode: lambda ? 'lambda' : 'probability', children: []
        }, opts || {});
        const xfer = (linkedPageId, name) => ({
            id: id(), name, type: 'gate', gateType: 'TRANSFER', linkedPageId, probability: 0, children: []
        });
        const seal = (node) => {
            if (node.logicalId == null) node.logicalId = node.id;
            if (!node.displayId) node.displayId = (node.type === 'gate' ? 'G-' : 'BE-') + node.id;
            (node.children || []).forEach(seal);
            return node;
        };

        // ====================================================================
        // AIRCRAFT FUNCTIONS
        // A 109 m, four-engine, high-wing freighter that loads through the nose
        // and lands on 1,800 m of graded dirt. The last five function groups
        // are the ones a conventional transport does not have.
        // ====================================================================
        const FN = [
            ['AF-01', 'Control the flight path', 'SF-01', 'Control pitch attitude', 'Command and sustain attitude and trajectory about the pitch axis across a center-of-gravity range dominated by a single 105 m payload item.'],
            ['AF-01', 'Control the flight path', 'SF-02', 'Control roll attitude', 'Command and sustain bank angle and lateral trajectory on an 80 m span wing.'],
            ['AF-01', 'Control the flight path', 'SF-03', 'Control yaw and sideslip', 'Command directional trim and counter the asymmetric moment of an outboard engine failure across a twin-fin empennage.'],
            ['AF-02', 'Generate and manage thrust', 'SF-04', 'Generate forward thrust', 'Produce the propulsive force required by the performance envelope from four podded turbofans.'],
            ['AF-02', 'Generate and manage thrust', 'SF-05', 'Manage thrust asymmetry', 'Detect and bound asymmetric thrust across four engines, including the double-outboard case.'],
            ['AF-03', 'Decelerate and steer on the ground', 'SF-06', 'Decelerate on the ground', 'Dissipate kinetic energy within 1,800 m of semi-prepared surface after landing or a rejected take-off.'],
            ['AF-03', 'Decelerate and steer on the ground', 'SF-07', 'Steer on the ground', 'Maintain directional control on a graded dirt or gravel surface during taxi, take-off and rollout.'],
            ['AF-04', 'Indicate flight parameters', 'SF-08', 'Display attitude and airspeed', 'Present primary attitude, airspeed and altitude to a two-pilot flight deck.'],
            ['AF-04', 'Indicate flight parameters', 'SF-09', 'Alert the crew to hazardous states', 'Annunciate cautions and warnings for conditions requiring crew action.'],
            ['AF-05', 'Protect critical surfaces from ice', 'SF-10', 'Protect critical surfaces from ice', 'Prevent or shed ice accretion on lifting and sensing surfaces within the certified icing envelope.'],
            ['AF-06', 'Store and deliver fuel', 'SF-11', 'Deliver fuel to four engines', 'Feed all four powerplants across the approved attitude, temperature and asymmetric-tank envelope.'],
            ['AF-07', 'Extend and retract the landing gear', 'SF-12', 'Extend, retract and lock the landing gear', 'Position and lock a multi-bogie gear sized to spread footprint pressure across twenty tires.'],
            ['AF-08', 'Navigate along the intended route', 'SF-13', 'Navigate along the intended route', 'Determine position and guide the aircraft to an unlit, unsurveyed wind-farm strip.'],
            ['AF-09', 'Retain and restrain the payload', 'SF-14', 'Restrain the payload', 'Hold a single 105 m, 72.6 t item against flight, gust, landing and rejected-take-off decelerations.'],
            ['AF-09', 'Retain and restrain the payload', 'SF-15', 'Maintain the center of gravity within limits', 'Establish and preserve longitudinal balance when one item occupies the full length of the hold.'],
            ['AF-10', 'Provide the pressure boundary', 'SF-16', 'Maintain hold pressurization', 'Sustain the low-differential cargo hold pressure schedule and relieve over-pressure.'],
            ['AF-10', 'Provide the pressure boundary', 'SF-17', 'Sustain the flight crew', 'Maintain flight-deck pressurization and crew oxygen independently of the hold schedule.'],
            ['AF-11', 'Load and unload through the nose', 'SF-18', 'Open, close and lock the nose door', 'Actuate and positively lock the upward-hinging nose cargo door, which is part of the pressure boundary and the primary structure.'],
            ['AF-11', 'Load and unload through the nose', 'SF-19', 'Indicate nose door position and lock state', 'Provide unambiguous indication that the door is closed, latched and locked before pressurization or take-off.'],
            ['AF-12', 'Provide electrical power', 'SF-20', 'Provide electrical power', 'Generate, distribute and protect electrical power to all consumers, including in flight after loss of normal generation.'],
            ['AF-13', 'Provide hydraulic power', 'SF-21', 'Provide hydraulic power', 'Supply actuation power to flight controls, gear, brakes, steering and the nose door.'],
            ['AF-14', 'Operate from semi-prepared surfaces', 'SF-22', 'Tolerate unpaved-surface operation', 'Withstand surface irregularity, soft-field loads, debris ingestion and dust across the approved strip specification.'],
            ['AF-15', 'Protect against fire', 'SF-23', 'Detect and suppress fire', 'Detect and suppress fire in the nacelles, hold, wheel wells and equipment bays.'],
            // 23 Nov 2026: the full-scale aircraft. The functions every transport has that the first cut left out.
            ['AF-16', 'Fly the aircraft automatically', 'SF-24', 'Hold the flight path and thrust automatically', 'Hold attitude, altitude, heading and speed, and fly coupled approaches, with autothrust on all four engines.'],
            ['AF-17', 'Configure the wing for low speed', 'SF-25', 'Extend and retract the high-lift devices', 'Position the trailing-edge flaps and leading-edge slats symmetrically for take-off, approach and landing on a short strip.'],
            ['AF-18', 'Provide auxiliary power', 'SF-26', 'Provide auxiliary power and bleed air', 'Supply electrical power and clean bleed air from the APU on the ground and, after a generator loss, in flight.'],
            ['AF-19', 'Communicate', 'SF-27', 'Communicate with air traffic control and the ground', 'Voice on VHF and HF, and datalink clearances, over the remote routes to the wind-farm sites.'],
            ['AF-20', 'Provide lighting', 'SF-28', 'Light the strip and the flight deck', 'Landing, taxi and runway turn-off lights for an unlit strip, and flight deck lighting at night.'],
            ['AF-20', 'Provide lighting', 'SF-29', 'Light the escape path in an emergency', 'Emergency lighting of the flight deck and crew rest exits after an evacuation is called.'],
            ['AF-21', 'Provide water and waste services', 'SF-30', 'Supply water and collect waste', 'Potable water for the crew and contained waste above the avionics bay.'],
            ['AF-22', 'Record the flight', 'SF-31', 'Record cockpit voice and flight data', 'Record the flight deck audio and the flight data the accident investigation rules ask for.'],
            ['AF-23', 'Protect against stall', 'SF-32', 'Warn of and protect against stall', 'Warn the crew of an approaching stall with the stick shaker and push the nose down at the stall.'],
            ['AF-24', 'Avoid terrain and traffic', 'SF-33', 'Warn of terrain and traffic', 'Terrain awareness and warning, and traffic collision avoidance, including near unsurveyed strips.'],
            ['AF-25', 'Keep the flight deck view clear', 'SF-34', 'Keep the windshields clear', 'Heat the windshields against ice and fog and remove rain on approach.'],
            ['AF-26', 'Cool the avionics', 'SF-35', 'Cool the avionics bay', 'Remove the heat of the avionics so the flight-critical computers stay inside their temperature limits.'],
            ['AF-06', 'Store and deliver fuel', 'SF-36', 'Indicate fuel quantity and balance', 'Show the crew how much fuel is in each tank group and whether the load is balanced.'],
        ];
        const FIRST_CUT = 23;
        const acFunctionsData = FN.map((f, i) => ({
            internalId: i < FIRST_CUT ? id() : id2(), funcId: f[0], funcName: f[1], subId: f[2], subName: f[3], subDef: f[4],
        }));

        // ====================================================================
        // FAILURE CONDITION MATRIX — total loss / partial loss / malfunction
        // ====================================================================
        let _fcimId = 6000;
        const M = (subId, aw, tlId, tlDesc, plId, plDesc, mId, mDesc) => ({
            internalId: _fcimId++, subId, awareness: aw, tlId, tlDesc, plId, plDesc, mId, mDesc,
        });
        const acFcimData = [
            M('SF-01', 'Aware', 'FC-01', 'Loss of pitch attitude control', 'SF01-PL', 'Reduced pitch authority at forward CG with a full-length item — Major', 'FC-02', 'Erroneous pitch response to crew command'),
            M('SF-02', 'Aware', 'FC-03', 'Loss of roll attitude control', 'SF02-PL', 'Reduced roll rate with one spoiler group inoperative — Minor, screened', 'SF02-M', 'Uncommanded roll — bounded by FC-03 architecture floor'),
            M('SF-03', 'Aware', 'FC-04', 'Loss of yaw and sideslip control', 'SF03-PL', 'Single rudder inoperative on the twin-fin empennage — Major', 'SF03-M', 'Uncommanded rudder deflection'),
            M('SF-04', 'Aware', 'FC-05', 'Total loss of thrust (all four engines)', 'FC-06', 'Loss of thrust on two engines on the same side', 'SF04-M', 'Uncommanded thrust change on one engine'),
            M('SF-05', 'Aware', 'SF05-TL', 'Loss of asymmetry detection — no direct effect', 'SF05-PL', 'Degraded asymmetry annunciation — Minor', 'FC-07', 'Undetected thrust asymmetry beyond controllable limits'),
            M('SF-06', 'Aware', 'FC-08', 'Loss of deceleration capability on a semi-prepared strip', 'SF06-PL', 'Loss of one brake group — Major, remaining groups sufficient', 'SF06-M', 'Asymmetric braking on a low-friction surface'),
            M('SF-07', 'Aware', 'FC-09', 'Loss of ground directional control', 'SF07-PL', 'Reduced nose-wheel steering authority — Major', 'SF07-M', 'Uncommanded steering input during rollout'),
            M('SF-08', 'Unaware', 'FC-10', 'Loss of all primary flight display', 'SF08-PL', 'Loss of one display unit — Minor, screened by the standby lane', 'FC-11', 'Misleading attitude or airspeed without annunciation'),
            M('SF-09', 'Unaware', 'FC-12', 'Loss of hazard alerting', 'SF09-PL', 'Loss of one caution channel — Minor', 'SF09-M', 'False or nuisance warning — Minor'),
            M('SF-10', 'Aware', 'FC-13', 'Loss of ice protection in icing conditions', 'SF10-PL', 'Loss of protection on one wing section — Major', 'SF10-M', 'Undetected loss of protection on a sensing surface'),
            M('SF-11', 'Aware', 'FC-14', 'Loss of fuel delivery to all engines', 'SF11-PL', 'Loss of feed to one engine — Major', 'SF11-M', 'Undetected fuel imbalance beyond lateral limits'),
            M('SF-12', 'Aware', 'FC-15', 'Landing gear fails to extend or lock', 'SF12-PL', 'One bogie fails to lock down — Hazardous', 'SF12-M', 'Asymmetric extension'),
            M('SF-13', 'Aware', 'SF13-TL', 'Loss of navigation — Major with crew procedure', 'SF13-PL', 'Degraded position accuracy — Minor', 'FC-16', 'Misleading position guidance to an unsurveyed strip'),
            M('SF-14', 'Unaware', 'FC-17', 'Loss of payload restraint in flight', 'SF14-PL', 'Loss of one restraint station — Major, remaining stations carry the load', 'SF14-M', 'Progressive restraint slippage without indication'),
            M('SF-15', 'Unaware', 'FC-18', 'Center of gravity outside the certified envelope', 'SF15-PL', 'CG near the aft limit — Major', 'FC-19', 'Erroneous weight and balance indication accepted by the crew'),
            M('SF-16', 'Aware', 'FC-20', 'Loss of hold pressurization', 'SF16-PL', 'Degraded hold pressure schedule — Minor', 'FC-21', 'Hold over-pressure beyond structural limits'),
            M('SF-17', 'Aware', 'FC-22', 'Loss of flight-deck pressurization and crew oxygen', 'SF17-PL', 'Loss of one oxygen supply — Major', 'SF17-M', 'Undetected oxygen depletion'),
            M('SF-18', 'Aware', 'FC-23', 'Nose door unlocks or opens in flight', 'SF18-PL', 'Door fails to open on the ground — no safety effect, dispatch only', 'SF18-M', 'Uncommanded door actuation on the ground'),
            M('SF-19', 'Unaware', 'FC-24', 'Loss of nose door lock indication', 'SF19-PL', 'Loss of one indication channel — Minor', 'FC-25', 'Door indicated locked when it is not'),
            M('SF-20', 'Aware', 'FC-26', 'Total loss of electrical power', 'SF20-PL', 'Loss of one generation channel — Minor', 'SF20-M', 'Undetected bus over-voltage'),
            M('SF-21', 'Aware', 'FC-27', 'Total loss of hydraulic power', 'SF21-PL', 'Loss of one hydraulic system — Major', 'SF21-M', 'Undetected loss of system pressure'),
            M('SF-22', 'Aware', 'FC-28', 'Structural failure from unpaved-surface loads', 'SF22-PL', 'Single tire failure on the semi-prepared strip — Major', 'SF22-M', 'Undetected gear damage carried into the next sector'),
            M('SF-23', 'Aware', 'FC-29', 'Undetected or unsuppressed fire in the hold or a nacelle', 'SF23-PL', 'Loss of one extinguisher shot — Major', 'SF23-M', 'False fire warning — Minor'),
            M('SF-24', 'Aware', 'FC-32', 'Loss of autopilot and autothrust', 'SF24-PL', 'Loss of one autopilot channel, Minor', 'FC-31', 'Uncommanded autopilot pitch excursion near the ground'),
            M('SF-25', 'Aware', 'FC-35', 'Loss of high-lift extension for landing', 'FC-34', 'Flap or slat asymmetry beyond roll authority', 'FC-36', 'Uncommanded high-lift retraction during take-off'),
            M('SF-26', 'Aware', 'FC-37', 'Loss of APU power when needed in flight', 'SF26-PL', 'APU bleed only, no electrical power, Minor', 'FC-38', 'Contaminated APU bleed air delivered to the flight deck'),
            M('SF-27', 'Aware', 'FC-39', 'Loss of all air-ground voice communication', 'SF27-PL', 'Loss of one radio, Minor', 'FC-40', 'Erroneous datalink clearance accepted by the crew'),
            M('SF-28', 'Aware', 'FC-41', 'Loss of landing and taxi lights on an unlit strip at night', 'FC-42', 'Loss of all flight-deck lighting at night', 'SF28-M', 'Lights fail to switch off, Minor'),
            M('SF-29', 'Unaware', 'FC-43', 'Loss of emergency escape path lighting', 'SF29-PL', 'Loss of one emergency light, Minor', 'SF29-M', 'Emergency lights come on uncommanded, no safety effect'),
            M('SF-30', 'Aware', 'FC-45', 'Loss of potable water', 'SF30-PL', 'Reduced water supply, no safety effect', 'FC-44', 'Waste water leak into the avionics bay'),
            M('SF-31', 'Unaware', 'FC-46', 'Loss of cockpit voice and flight data recording', 'SF31-PL', 'Loss of one recorder, Minor', 'SF31-M', 'Corrupted recording, Minor'),
            M('SF-32', 'Unaware', 'FC-47', 'Loss of stall warning', 'FC-49', 'Loss of stall protection near the stall', 'FC-48', 'Inadvertent stick pusher activation at low altitude'),
            M('SF-33', 'Unaware', 'FC-50', 'Loss of terrain warning approaching an unsurveyed strip', 'FC-51', 'Loss of traffic collision avoidance', 'FC-52', 'Erroneous terrain warning causing an unnecessary pull-up near the strip'),
            M('SF-34', 'Aware', 'FC-53', 'Loss of windshield visibility on approach', 'SF34-PL', 'Loss of heat on one windshield, Minor', 'SF34-M', 'Windshield overheat, Minor'),
            M('SF-35', 'Aware', 'FC-54', 'Loss of avionics cooling', 'SF35-PL', 'Loss of one cooling fan, Minor', 'SF35-M', 'Cooling air contaminated, Minor'),
            M('SF-36', 'Unaware', 'SF36-TL', 'Loss of fuel quantity indication, Major with the fuel log procedure', 'SF36-PL', 'Loss of one tank group indication, Minor', 'FC-56', 'Erroneous fuel quantity indication'),
        ];

        // ====================================================================
        // AIRCRAFT FUNCTIONAL HAZARD ASSESSMENT (AFHA)
        // Part 25 severities. The classifications marked in the comments are the
        // ones a reviewer would argue about first.
        // ====================================================================
        const ALLPH = 'Takeoff, Climb, Cruise, Descent, Approach, Landing';
        const F = (iid, fcId, subId, desc, sev, phases, effAc, effCrew, effPax, asm) => ({
            internalId: iid, fcId, subId, fcDesc: desc, severity: sev, phases,
            effAc, effCrew, effPax, assumptionIds: asm || [], comments: '',
        });
        const acFhaData = [
            F(1001, 'FC-01', 'SF-01', 'Loss of pitch attitude control', 'Catastrophic', ALLPH,
              'Departure from controlled flight; loss of the aircraft.', 'Unable to arrest flight-path divergence.', 'Fatalities.', ['ASM-AC-001', 'ASM-AC-020']),
            F(1002, 'FC-02', 'SF-01', 'Erroneous pitch response to crew command', 'Hazardous', 'Takeoff, Approach, Landing',
              'Large excursions near the ground with a long, flexible fuselage.', 'High workload; opposite-sense correction required.', 'Serious injuries possible.', ['ASM-AC-001']),
            F(1003, 'FC-03', 'SF-02', 'Loss of roll attitude control', 'Catastrophic', ALLPH,
              'Departure from controlled flight.', 'Unable to arrest bank divergence on an 80 m span.', 'Fatalities.', []),
            F(1004, 'FC-04', 'SF-03', 'Loss of yaw and sideslip control', 'Catastrophic', 'Takeoff, Climb, Approach, Landing',
              'Uncontrollable directional divergence following an outboard engine failure.', 'Insufficient authority to counter asymmetric thrust.', 'Fatalities.', ['ASM-AC-002']),
            F(1005, 'FC-05', 'SF-04', 'Total loss of thrust on all four engines', 'Catastrophic', ALLPH,
              'Forced landing beyond gliding range of a suitable surface.', 'Restart attempts unsuccessful.', 'Fatalities.', ['ASM-AC-003']),
            // Two engines on one side is the Part 25 asymmetry case that a
            // four-engine aircraft has and a twin does not.
            F(1006, 'FC-06', 'SF-04', 'Loss of thrust on both engines on the same side', 'Hazardous', 'Takeoff, Climb',
              'Large asymmetric moment at low speed; climb gradient not assured at maximum payload.', 'Full rudder and bank required; workload very high.', 'Serious injuries possible.', ['ASM-AC-002']),
            F(1007, 'FC-07', 'SF-05', 'Undetected thrust asymmetry beyond controllable limits', 'Hazardous', 'Takeoff, Climb',
              'Directional divergence before the crew identifies the failed engine.', 'Misidentification of the failed powerplant.', 'Serious injuries possible.', []),
            F(1008, 'FC-08', 'SF-06', 'Loss of deceleration capability on a semi-prepared strip', 'Catastrophic', 'Landing',
              'Overrun beyond the 1,800 m strip onto unprepared ground at maximum payload.', 'No remaining means of deceleration.', 'Fatalities.', ['ASM-AC-004', 'ASM-AC-005']),
            F(1009, 'FC-09', 'SF-07', 'Loss of ground directional control', 'Hazardous', 'Takeoff, Landing',
              'Departure from a 1,800 m strip with no paved shoulder.', 'Unable to maintain the centreline on a low-friction surface.', 'Serious injuries possible.', ['ASM-AC-005']),
            F(1010, 'FC-10', 'SF-08', 'Loss of all primary flight display', 'Hazardous', ALLPH,
              'Loss of primary attitude reference; standby lane only.', 'Reversion to standby instruments; workload high.', 'Serious injuries possible.', []),
            F(1011, 'FC-11', 'SF-08', 'Display of misleading attitude or airspeed without annunciation', 'Catastrophic', ALLPH,
              'Crew acts on false data; departure from controlled flight.', 'No cue that the data is wrong.', 'Fatalities.', ['ASM-AC-006']),
            F(1012, 'FC-12', 'SF-09', 'Loss of hazard alerting', 'Major', ALLPH,
              'Hazardous states reach the crew late or not at all.', 'Increased workload; reliance on scan.', 'Discomfort.', []),
            F(1013, 'FC-13', 'SF-10', 'Loss of ice protection in icing conditions', 'Hazardous', 'Climb, Cruise, Descent, Approach',
              'Ice accretion on a large, lightly loaded wing; stall margin eroded.', 'Escape maneuver required.', 'Serious injuries possible.', ['ASM-AC-007']),
            F(1014, 'FC-14', 'SF-11', 'Loss of fuel delivery to all engines', 'Catastrophic', ALLPH,
              'Total thrust loss; forced landing.', 'Restart unsuccessful.', 'Fatalities.', ['ASM-AC-003']),
            F(1015, 'FC-15', 'SF-12', 'Landing gear fails to extend or lock', 'Hazardous', 'Landing',
              'Gear-up or partial-gear landing on an unpaved surface.', 'Alternate extension attempted; diversion to a paved runway.', 'Serious injuries possible.', []),
            F(1016, 'FC-16', 'SF-13', 'Misleading position guidance to an unsurveyed strip', 'Hazardous', 'Approach, Landing',
              'Approach flown to a surface that is not the intended strip.', 'No independent means to detect the error at low level.', 'Serious injuries possible.', ['ASM-AC-008']),
            // The payload cases. These are the ones that make this aircraft
            // different from every other Part 25 freighter.
            F(1017, 'FC-17', 'SF-14', 'Loss of payload restraint in flight', 'Catastrophic', ALLPH,
              'A 72.6 t item moves within a 105 m hold; center of gravity leaves the envelope and structure is overloaded.', 'No means to arrest the movement from the flight deck.', 'Fatalities.', ['ASM-AC-009', 'ASM-AC-010']),
            F(1018, 'FC-18', 'SF-15', 'Center of gravity outside the certified envelope at take-off', 'Catastrophic', 'Takeoff, Climb',
              'Insufficient pitch authority to rotate or to recover after rotation.', 'Control column reaches the stop.', 'Fatalities.', ['ASM-AC-010', 'ASM-AC-011']),
            F(1019, 'FC-19', 'SF-15', 'Erroneous weight and balance indication accepted by the crew', 'Catastrophic', 'Takeoff',
              'Take-off attempted outside the envelope with no cue that the load sheet is wrong.', 'Crew has no independent check of a single-item load.', 'Fatalities.', ['ASM-AC-011']),
            F(1020, 'FC-20', 'SF-16', 'Loss of hold pressurization', 'Major', 'Climb, Cruise, Descent',
              'Hold reverts to ambient; payload environmental limits may be exceeded.', 'Descent to a lower level required.', 'No effect on the flight deck.', ['ASM-AC-012']),
            F(1021, 'FC-21', 'SF-16', 'Hold over-pressure beyond structural limits', 'Catastrophic', 'Climb, Cruise',
              'Rupture of the pressure boundary on a 105 m circular fuselage.', 'No crew action available in the time available.', 'Fatalities.', ['ASM-AC-012']),
            F(1022, 'FC-22', 'SF-17', 'Loss of flight-deck pressurization and crew oxygen', 'Catastrophic', 'Cruise',
              'Crew incapacitation at 41,000 ft.', 'Time of useful consciousness exceeded before descent.', 'Fatalities.', ['ASM-AC-013']),
            F(1023, 'FC-23', 'SF-18', 'Nose door unlocks or opens in flight', 'Catastrophic', 'Takeoff, Climb, Cruise',
              'Loss of the forward pressure boundary and of primary structure; explosive decompression of the hold.', 'No recovery available.', 'Fatalities.', ['ASM-AC-014', 'ASM-AC-015']),
            F(1024, 'FC-24', 'SF-19', 'Loss of nose door lock indication', 'Major', 'Standing, Taxi',
              'Dispatch prevented; no in-flight effect.', 'Door state confirmed by external inspection.', 'No effect.', []),
            F(1025, 'FC-25', 'SF-19', 'Nose door indicated locked when it is not', 'Catastrophic', 'Takeoff, Climb, Cruise',
              'Take-off with an unlocked primary structural door; leads directly to FC-23.', 'Crew has positive but false indication.', 'Fatalities.', ['ASM-AC-014', 'ASM-AC-015']),
            F(1026, 'FC-26', 'SF-20', 'Total loss of electrical power', 'Catastrophic', ALLPH,
              'Loss of flight controls, displays and alerting simultaneously.', 'Battery lane only, for a limited period.', 'Fatalities.', ['ASM-AC-016']),
            F(1027, 'FC-27', 'SF-21', 'Total loss of hydraulic power', 'Catastrophic', ALLPH,
              'Loss of primary flight control actuation, braking and steering.', 'No manual reversion on a control surface of this size.', 'Fatalities.', ['ASM-AC-017']),
            F(1028, 'FC-28', 'SF-22', 'Structural failure resulting from unpaved-surface loads', 'Catastrophic', 'Takeoff, Landing',
              'Gear or airframe failure from repeated soft-field and irregular-surface loading.', 'No cue before failure.', 'Fatalities.', ['ASM-AC-005', 'ASM-AC-018']),
            F(1029, 'FC-29', 'SF-23', 'Undetected or unsuppressed fire in the hold or a nacelle', 'Catastrophic', ALLPH,
              'Fire propagates through a 105 m hold or a pylon before landing.', 'Suppression exhausted or ineffective.', 'Fatalities.', ['ASM-AC-019']),
            F(1030, 'FC-30', 'SF-04', 'Uncommanded thrust change on one engine', 'Major', 'Takeoff, Climb, Approach',
              'Thrust excursion within the controllable envelope.', 'Crew identifies and shuts down the affected engine.', 'Discomfort.', []),
            // 23 Nov 2026: the full-scale aircraft. Thirty more failure conditions over the added functions and the
            // middle outcomes the CoFFE tables name (FC-57 two hydraulic systems, FC-59 all engine generators).
            F(1031, 'FC-31', 'SF-24', 'Uncommanded autopilot pitch excursion near the ground', 'Hazardous', 'Approach, Landing',
              'Flight path leaves the approach below 1,000 ft before the crew intervenes.', 'Disconnect and recover by hand; workload very high.', 'Serious injuries possible.', ['ASM-AC-021']),
            F(1032, 'FC-32', 'SF-24', 'Loss of autopilot and autothrust', 'Major', 'Climb, Cruise, Descent, Approach',
              'Manual flight for the rest of the sector, including a long ferry leg.', 'Hand flying with raised workload.', 'Discomfort.', []),
            F(1033, 'FC-33', 'SF-24', 'Autothrust fails to advance thrust in a go-around', 'Hazardous', 'Approach',
              'Go-around started without the thrust the climb needs at maximum weight.', 'Crew must notice and push the thrust levers by hand.', 'Serious injuries possible.', ['ASM-AC-021']),
            F(1034, 'FC-34', 'SF-25', 'Flap or slat asymmetry beyond roll authority', 'Catastrophic', 'Takeoff, Approach, Landing',
              'Rolling moment beyond what the ailerons and spoilers can hold at low speed.', 'No recovery available close to the ground.', 'Fatalities.', ['ASM-AC-022']),
            F(1035, 'FC-35', 'SF-25', 'Loss of high-lift extension for landing', 'Hazardous', 'Approach, Landing',
              'Flapless approach far faster than the 1,800 m strip allows; diversion to a long paved runway.', 'Non-normal procedure, high workload, diversion.', 'Serious injuries possible.', ['ASM-AC-022']),
            F(1036, 'FC-36', 'SF-25', 'Uncommanded high-lift retraction during take-off', 'Hazardous', 'Takeoff, Climb',
              'Lift lost at low speed just after rotation with a full payload.', 'Immediate pitch and thrust correction required.', 'Serious injuries possible.', ['ASM-AC-022']),
            F(1037, 'FC-37', 'SF-26', 'Loss of APU power when needed in flight', 'Major', 'Cruise, Descent',
              'The backup source is not there when generators are already lost.', 'Load shedding; land at the nearest suitable field.', 'No effect on the flight deck beyond workload.', []),
            F(1038, 'FC-38', 'SF-26', 'Contaminated APU bleed air delivered to the flight deck', 'Hazardous', 'Standing, Taxi, Takeoff, Climb',
              'Smoke or fumes in the flight deck.', 'Oxygen masks on, smoke procedure, possible impairment.', 'Serious injuries possible.', []),
            F(1039, 'FC-39', 'SF-27', 'Loss of all air-ground voice communication', 'Major', ALLPH,
              'Lost-communication procedure over remote routes.', 'Squawk lost communications, fly the cleared route.', 'Discomfort.', []),
            F(1040, 'FC-40', 'SF-27', 'Erroneous datalink clearance accepted by the crew', 'Major', 'Climb, Cruise, Descent',
              'Aircraft flies a level or route it was not cleared for.', 'Crew believes the clearance is valid.', 'Discomfort.', []),
            F(1041, 'FC-41', 'SF-28', 'Loss of landing and taxi lights on an unlit strip at night', 'Hazardous', 'Approach, Landing',
              'Night landing on an unlit graded strip with no visual reference to the surface.', 'Go-around and diversion, or landing with no surface cues.', 'Serious injuries possible.', ['ASM-AC-023']),
            F(1042, 'FC-42', 'SF-28', 'Loss of all flight-deck lighting at night', 'Major', ALLPH,
              'Instruments and panels hard to read at night.', 'Flashlights and standby lighting; raised workload.', 'Discomfort.', []),
            F(1043, 'FC-43', 'SF-29', 'Loss of emergency escape path lighting', 'Major', 'Standing, Landing',
              'Crew evacuation in the dark is slower.', 'Evacuate by feel and flashlight.', 'Minor injuries possible.', []),
            F(1044, 'FC-44', 'SF-30', 'Waste water leak into the avionics bay', 'Major', 'Cruise',
              'Water reaches avionics below the lavatory; equipment may fail.', 'Non-normal procedure for the failed equipment.', 'Discomfort.', []),
            F(1045, 'FC-45', 'SF-30', 'Loss of potable water', 'Minor', 'Cruise',
              'No water for the crew for the rest of the flight.', 'Use bottled water.', 'Discomfort.', []),
            F(1046, 'FC-46', 'SF-31', 'Loss of cockpit voice and flight data recording', 'Minor', ALLPH,
              'No effect on the flight; the record is lost.', 'Recorder caution only.', 'No effect.', []),
            F(1047, 'FC-47', 'SF-32', 'Loss of stall warning', 'Hazardous', 'Takeoff, Climb, Approach, Landing',
              'An approach to the stall is not announced; stall margin depends on the crew scan.', 'No cue before the stall.', 'Serious injuries possible.', ['ASM-AC-024']),
            F(1048, 'FC-48', 'SF-32', 'Inadvertent stick pusher activation at low altitude', 'Catastrophic', 'Takeoff, Climb, Approach',
              'Nose pushed down close to the ground with no stall present.', 'Too little height to recover after the pusher is overridden.', 'Fatalities.', ['ASM-AC-024']),
            F(1049, 'FC-49', 'SF-32', 'Loss of stall protection near the stall', 'Hazardous', 'Takeoff, Approach',
              'A stall develops without the pusher to stop it.', 'Recovery by hand from the shaker cue only.', 'Serious injuries possible.', ['ASM-AC-024']),
            F(1050, 'FC-50', 'SF-33', 'Loss of terrain warning approaching an unsurveyed strip', 'Major', 'Approach',
              'Terrain near the strip is not announced.', 'Crew relies on the chart and the visual approach.', 'Discomfort.', ['ASM-AC-008']),
            F(1051, 'FC-51', 'SF-33', 'Loss of traffic collision avoidance', 'Major', 'Climb, Cruise, Descent',
              'No resolution advisory if another aircraft comes close.', 'See and avoid, air traffic control separation.', 'Discomfort.', []),
            F(1052, 'FC-52', 'SF-33', 'Erroneous terrain warning causing an unnecessary pull-up near the strip', 'Major', 'Approach',
              'Unneeded pull-up and go-around at the strip.', 'Escape maneuver flown, approach abandoned.', 'Discomfort.', []),
            F(1053, 'FC-53', 'SF-34', 'Loss of windshield visibility on approach', 'Hazardous', 'Approach, Landing',
              'Forward view lost in ice, fog or heavy rain at the strip.', 'Go-around and diversion; landing by the side window only.', 'Serious injuries possible.', []),
            F(1054, 'FC-54', 'SF-35', 'Loss of avionics cooling', 'Major', ALLPH,
              'Avionics overheat; computers shut down one by one if not managed.', 'Non-normal procedure, land at the nearest suitable field.', 'Discomfort.', []),
            F(1055, 'FC-55', 'SF-25', 'Erroneous flap position indication', 'Major', 'Takeoff, Approach, Landing',
              'Take-off or landing with a flap setting other than the one the crew believes.', 'Speed and configuration mismatch noticed late.', 'Discomfort.', []),
            F(1056, 'FC-56', 'SF-36', 'Erroneous fuel quantity indication', 'Hazardous', ALLPH,
              'Fuel exhaustion or imbalance not foreseen by the crew.', 'Crew trusts the gauge over the fuel log.', 'Serious injuries possible.', ['ASM-AC-025']),
            F(1057, 'FC-57', 'SF-21', 'Loss of two hydraulic systems', 'Hazardous', ALLPH,
              'Flight control on one hydraulic system; brakes and steering degraded.', 'Non-normal procedure, land at the nearest suitable field.', 'Serious injuries possible.', ['ASM-AC-017']),
            F(1058, 'FC-58', 'SF-23', 'False engine fire warning leading to an unnecessary shutdown at take-off', 'Major', 'Takeoff',
              'One engine shut down without need during the climb-out.', 'Engine fire procedure flown on a healthy engine.', 'Discomfort.', []),
            F(1059, 'FC-59', 'SF-20', 'Loss of all engine generators', 'Hazardous', ALLPH,
              'Essential loads on the APU generator or the battery only.', 'Load shedding; land at the nearest suitable field.', 'Serious injuries possible.', ['ASM-AC-016']),
            F(1060, 'FC-60', 'SF-06', 'Uncommanded brake application during the take-off roll', 'Hazardous', 'Takeoff',
              'Acceleration lost on the strip; rejected take-off or overrun.', 'Reject the take-off.', 'Serious injuries possible.', ['ASM-AC-005']),
        ];

        // ====================================================================
        // AIRCRAFT-LEVEL SAFETY REQUIREMENTS
        // ====================================================================
        const R = (iid, rid, traceId, level, type, text, rat, vm, vs) => ({
            internalId: iid, id: rid, traceId, level, type, text, rat,
            verifMethod: vm, verifStatus: vs, verifEvidence: '',
        });
        const acReqData = [
            R(1101, 'REQ-AC-001', 'FC-01', 'L1', 'Quantitative', 'The probability of loss of pitch attitude control shall not exceed 1E-9 per flight hour.', 'Catastrophic classification per 14 CFR 25.1309 and AC 25.1309-1B.', 'Analysis', 'Passed'),
            R(1102, 'REQ-AC-002', 'FC-05', 'L1', 'Quantitative', 'The probability of total loss of thrust from all four powerplants shall not exceed 1E-9 per flight hour.', 'Catastrophic classification; four independent powerplants with independent fuel feed.', 'Analysis', 'Passed'),
            R(1103, 'REQ-AC-003', 'FC-06', 'L1', 'Architecture', 'The aircraft shall remain controllable and shall meet the applicable climb gradient following the loss of two powerplants on the same side at the most critical point in the take-off.', 'Hazardous classification; four-engine asymmetry case.', 'Test', 'Pending'),
            R(1104, 'REQ-AC-004', 'FC-08', 'L1', 'Architecture', 'At least two independent means of deceleration shall be available on a semi-prepared surface at maximum landing weight.', 'Catastrophic classification; braking coefficient on graded dirt is materially below a paved runway.', 'Analysis', 'Passed'),
            R(1105, 'REQ-AC-005', 'FC-11', 'L1', 'Quantitative', 'The probability of displaying misleading attitude or airspeed without annunciation shall not exceed 1E-9 per flight hour.', 'Catastrophic classification; integrity budget on the display chain.', 'Analysis', 'Passed'),
            R(1106, 'REQ-AC-006', 'FC-17', 'L1', 'Architecture', 'The payload restraint system shall retain the maximum payload under the ultimate inertia forces of 14 CFR 25.561 with no single restraint station carrying more than its rated load after any single failure.', 'Catastrophic classification; single-item payload occupying the full hold length.', 'Test', 'Pending'),
            R(1107, 'REQ-AC-007', 'FC-18', 'L1', 'Quantitative', 'The probability of take-off with the center of gravity outside the certified envelope shall not exceed 1E-9 per flight hour, including crew and loading procedure error.', 'Catastrophic classification; a single 105 m item leaves no averaging effect across the load.', 'Analysis', 'Pending'),
            R(1108, 'REQ-AC-008', 'FC-19', 'L1', 'Architecture', 'An independent means, not derived from the load sheet, shall confirm the longitudinal center of gravity before take-off.', 'Removes the single human-error path to a Catastrophic condition.', 'Analysis', 'Pending'),
            R(1109, 'REQ-AC-009', 'FC-23', 'L1', 'Architecture', 'The nose cargo door shall be provided with latching, locking and lock-indication functions that are independent of one another, such that no single failure or single crew error can result in take-off with the door unlocked.', 'Catastrophic classification; the door is both pressure boundary and primary structure.', 'Analysis', 'Pending'),
            R(1110, 'REQ-AC-010', 'FC-25', 'L1', 'Quantitative', 'The probability of the nose door being indicated locked when it is not shall not exceed 1E-9 per flight hour.', 'Catastrophic classification; false indication defeats the crew check.', 'Analysis', 'Pending'),
            R(1111, 'REQ-AC-011', 'FC-22', 'L1', 'Architecture', 'The flight-deck pressure boundary shall be independent of the cargo hold pressure schedule, and crew oxygen shall be available for the time required to descend from 41,000 ft to 10,000 ft.', 'Catastrophic classification; the hold is pressurized to a lower schedule than the flight deck.', 'Analysis', 'Pending'),
            R(1112, 'REQ-AC-012', 'FC-26', 'L1', 'Architecture', 'Electrical power for the functions required for continued safe flight and landing shall be available from at least two independent sources after any single failure.', 'Catastrophic classification.', 'Analysis', 'Passed'),
            R(1113, 'REQ-AC-013', 'FC-27', 'L1', 'Architecture', 'Flight control actuation shall remain available following the loss of any single hydraulic system.', 'Catastrophic classification; no manual reversion is credible at this control surface size.', 'Analysis', 'Passed'),
            R(1114, 'REQ-AC-014', 'FC-28', 'L1', 'Architecture', 'The landing gear and supporting structure shall withstand the design number of landings on a semi-prepared surface meeting the published strip specification, with damage tolerance demonstrated.', 'Catastrophic classification; repeated soft-field loading has no service precedent at this weight.', 'Test', 'Pending'),
            R(1115, 'REQ-AC-015', 'FC-13', 'L1', 'Architecture', 'Ice protection shall be provided for all surfaces whose contamination affects stall margin or air-data integrity.', 'Hazardous classification.', 'Analysis', 'Passed'),
            R(1116, 'REQ-AC-016', 'FC-29', 'L1', 'Architecture', 'Fire detection and suppression shall be provided in each nacelle, the cargo hold and each wheel well, with suppression sufficient for the maximum diversion time.', 'Catastrophic classification; 105 m hold with a single-item load.', 'Analysis', 'Pending'),
            R(1117, 'REQ-AC-017', 'FC-04', 'L1', 'Architecture', 'Directional control shall be maintained following the failure of the most critical engine at the most critical point in the take-off, with the twin-fin empennage sized accordingly.', 'Catastrophic classification; outboard engine moment arm on an 80 m span.', 'Test', 'Pending'),
            R(1118, 'REQ-AC-018', 'FC-16', 'L1', 'Architecture', 'Approach guidance to an unsurveyed strip shall include an independent means of confirming that the intended surface has been acquired.', 'Hazardous classification; no published approach exists to a wind-farm strip.', 'Analysis', 'Pending'),
            R(1119, 'REQ-AC-019', 'FC-34', 'L1', 'Quantitative', 'The probability of a flap or slat asymmetry beyond roll authority shall not exceed 1E-9 per flight hour.', 'Catastrophic classification; asymmetry brakes on each side stop the surfaces before the limit.', 'Analysis', 'Pending'),
            R(1120, 'REQ-AC-020', 'FC-48', 'L1', 'Quantitative', 'The probability of a stick pusher activation without a stall shall not exceed 1E-9 per flight hour.', 'Catastrophic classification; dual-channel agreement before the pusher fires.', 'Analysis', 'Pending'),
            R(1121, 'REQ-AC-021', 'FC-41', 'L1', 'Architecture', 'Landing lights shall be supplied from two independent buses, either sufficient to light the strip for landing.', 'Hazardous classification; the strips are unlit.', 'Analysis', 'Pending'),
            R(1122, 'REQ-AC-022', 'FC-56', 'L1', 'Architecture', 'Fuel quantity shall be cross-checked against fuel used from the engine flowmeters, and a disagreement shall be annunciated.', 'Hazardous classification; removes the single erroneous-gauge path to fuel exhaustion.', 'Analysis', 'Pending'),
            R(1123, 'REQ-AC-023', 'FC-33', 'L1', 'Architecture', 'Go-around thrust shall be available from the thrust levers with autothrust failed, and an autothrust failure shall be annunciated.', 'Hazardous classification.', 'Test', 'Pending'),
            R(1124, 'REQ-AC-024', 'FC-53', 'L1', 'Architecture', 'Each pilot shall have a heated windshield panel supplied independently of the other.', 'Hazardous classification; approach to unlit strips in icing.', 'Analysis', 'Pending'),
            R(1125, 'REQ-AC-025', 'FC-47', 'L1', 'Architecture', 'Stall warning shall come from two independent angle-of-attack channels, either sufficient to warn.', 'Hazardous classification.', 'Analysis', 'Pending'),
        ];

        // ====================================================================
        // ASSUMPTIONS — the honest part of this demo.
        // [SPEC] = given to us in the aircraft specification.
        // [PRELIM] = preliminary design data, not yet frozen.
        // Everything else is our engineering assumption, stated as such.
        // ====================================================================
        const A = (aid, text, state, strat, route) => ({
            asmId: aid, text, state, valStrategy: strat, valArtifact: '', verArtifact: '',
            origin: 'AC FHA', routeTo: route,
        });
        const acAssumptionsData = [
            Object.assign(A('ASM-AC-001', 'The flight crew recognizes and reacts to an annunciated pitch or display failure within 3 seconds in the approach configuration.', 'Assumed', 'Simulator campaign to be run on the flight-deck mock-up.', 'Ops — AFM procedure'),
                { type: 'Human Factors', hf: { direction: 'recovery', responsePhase: 'Approach', crewmember: 'PF', taskTimeS: 3, taskTimeBasis: 'Assumed pending simulator evidence', coActivation: [], channels: ['visual', 'cognitive', 'motor'] } }),
            A('ASM-AC-002', '[SPEC] Four engines are podded on pylons beneath a high wing. The outboard engine moment arm is taken as 0.35 of the 80 m semi-span.', 'Assumed', 'Confirm the engine spanwise stations against the released configuration drawing.', 'Design — empennage sizing'),
            A('ASM-AC-003', '[SPEC] The powerplants are an existing certified turbofan model. The type has been selected but is not yet released to the safety team, so a mature in-production engine IFSD rate is assumed.', 'Assumed', 'Replace with the selected engine type and its service data once released.', 'Design — propulsion'),
            A('ASM-AC-004', '[SPEC] The landing distance requirement is 1,800 m / 6,000 ft on a semi-prepared surface. Landing rollout is predicted at approximately 1,080 m.', 'Validated', 'Aircraft specification, top-level requirement.', 'Design — performance'),
            A('ASM-AC-005', 'The braking coefficient available on a graded dirt or gravel strip is taken as 0.35 of the dry paved value, and is degraded further when wet.', 'Assumed', 'Requires substantiation against the strip specification, which is not yet defined.', 'Design — landing gear'),
            A('ASM-AC-006', 'Air data and attitude are sourced from three independent channels with a voting monitor.', 'Assumed', 'No avionics architecture has been released; confirm with the systems group.', 'Design — avionics'),
            A('ASM-AC-007', 'The icing envelope is 14 CFR Part 25 Appendix C. Appendix O has not been assumed.', 'Assumed', 'Confirm the intended icing certification scope.', 'Cert — basis'),
            A('ASM-AC-008', 'Approaches are flown to unsurveyed strips at the wind-farm perimeter with no published instrument procedure.', 'Assumed', 'Derived from the stated operating concept; confirm minima and approach aids.', 'Ops — procedures'),
            A('ASM-AC-009', '[SPEC] The design payload case is a single 105 m blade of up to 72.6 t occupying the full hold length; alternatives are two 95 m or three 80 m blades.', 'Validated', 'Aircraft specification, top-level requirement.', 'Design — payload'),
            A('ASM-AC-010', 'The payload is restrained at discrete stations along the hold. Neither the restraint architecture nor its rated loads are yet defined; a station spacing of 6 m with dual load paths per station is assumed.', 'Assumed', 'Replace with the actual restraint design.', 'Design — cargo'),
            A('ASM-AC-011', 'Weight and balance for a single-item load is established from the item certificate and loading position, with no independent on-aircraft measurement assumed.', 'Assumed', 'This assumption drives REQ-AC-008; if an on-board weighing system exists, the requirement changes.', 'Ops — loading procedure'),
            A('ASM-AC-012', '[PRELIM] The hold is pressurized to a low differential, currently sized to roughly 8,800 m hold altitude, on a circular fuselage cross-section. The differential is not frozen and is assumed at 3.5 psi.', 'Assumed', 'Confirm the pressure schedule and relief settings.', 'Design — structures'),
            A('ASM-AC-013', 'The flight deck is on a separate, higher pressure schedule from the hold, with independent supply and crew oxygen.', 'Assumed', 'Nothing in the released data defines the flight-deck pressure boundary. This is the assumption most likely to be wrong.', 'Design — ECS'),
            A('ASM-AC-014', '[SPEC] Loading is through an upward-hinging nose cargo door, following established outsized-freighter practice.', 'Validated', 'Aircraft specification, loading concept.', 'Design — cargo door'),
            A('ASM-AC-015', 'The nose door latching, locking and indication functions are assumed independent. Nothing released describes them.', 'Assumed', 'This is the assumption behind REQ-AC-009 and REQ-AC-010; both fall if it is wrong.', 'Design — cargo door'),
            A('ASM-AC-016', 'Electrical generation is assumed as one generator per engine plus an APU generator, with a battery lane for essential loads.', 'Assumed', 'No electrical architecture has been released.', 'Design — electrical'),
            A('ASM-AC-017', 'Three independent hydraulic systems are assumed, in the manner of comparable four-engine transports.', 'Assumed', 'No hydraulic architecture has been released.', 'Design — hydraulics'),
            A('ASM-AC-018', '[PRELIM] Twenty tires spread the footprint pressure, with tire sizing derived from a tactical airlifter. The number of gear legs and bogies is not frozen and is assumed as one nose unit and four main bogies.', 'Assumed', 'Confirm the gear arrangement with the landing-system supplier.', 'Design — landing gear'),
            A('ASM-AC-019', 'The cargo hold is assumed to be a Class E compartment in the manner of a large freighter, with detection and depressurization rather than active suppression.', 'Assumed', 'Confirm the intended compartment classification; a 105 m hold has no direct precedent.', 'Cert — basis'),
            A('ASM-AC-020', 'The certification basis is assumed to be 14 CFR Part 25 with special conditions for size, the nose door, the payload restraint and semi-prepared operation. No certification basis has yet been agreed with the authority.', 'Assumed', 'This is the single largest open item. The program has an FAA pathway and a named regulatory lead, but no agreed basis, amendment level or special conditions.', 'Cert — basis'),
            A('ASM-AC-021', 'The flight controls are fly-by-wire with side sticks, and the autoflight system has two channels, each monitored by the other.', 'Assumed', 'No avionics architecture has been released; confirm with the systems group.', 'Design: autoflight'),
            A('ASM-AC-022', 'The flaps and slats are driven hydraulically from systems A and B through one torque shaft per surface set, with asymmetry brakes at each wing tip.', 'Assumed', 'Confirm the high-lift architecture with the wing supplier.', 'Design: high lift'),
            A('ASM-AC-023', 'Night operations to the wind-farm strips rely on the aircraft lights only; the strips have no lighting.', 'Assumed', 'Derived from the stated operating concept; confirm with operations.', 'Ops: procedures'),
            A('ASM-AC-024', 'Stall protection is a stick shaker and a stick pusher fed by two angle-of-attack channels; the pusher fires only when both agree.', 'Assumed', 'Confirm with the flight control supplier and the stall test plan.', 'Design: stall protection'),
            A('ASM-AC-025', 'Fuel quantity is measured by capacitance probes in each tank group and cross-checked against fuel used.', 'Assumed', 'Confirm the fuel gauging architecture.', 'Design: fuel'),
        ];

        // ---- flight phases: a 3.0 hour design mission ------------------------
        const ph = (phase, dur) => ({ phase, altFrom: '', altFromUnit: 'AGL', altTo: '', altToUnit: 'AGL', duration: String(dur), durationUnit: 'hours' });
        const flightPhasesData = [
            ph('Standing', 0.5), ph('Taxi', 0.15), ph('Takeoff', 0.05), ph('Climb', 0.45),
            ph('Cruise', 1.4), ph('Descent', 0.4), ph('Approach', 0.15), ph('Landing', 0.05),
        ];

        // ====================================================================
        // SYSTEMS: twenty-four, matching the confirmed supplier map where one exists (ten added 23 Nov 2026)
        // ====================================================================
        const mkSys = (sid, name, role, fns, fha, req, asm) => ({
            id: sid, name, role, asmCounter: (asm || []).length + 1,
            functions: fns, fcim: [], extractedFCs: [], fha: fha || [], req: req || [], asm: asm || [],
        });
        const sf = (traces, fid, name) => ({ internalId: id(), traceIds: traces, funcId: fid, funcName: name, funcDef: '' });
        const sf2 = (traces, fid, name) => ({ internalId: id2(), traceIds: traces, funcId: fid, funcName: name, funcDef: '' });
        const sysFha = (iid, fcId, subId, desc, sev, acTrace, phases) => ({
            internalId: iid, subId, fcId, fcDesc: desc, severity: sev, acTrace,
            phases: phases || ALLPH, effAc: 'See traced aircraft failure condition.', effCrew: '', effPax: '',
            assumptionIds: [], comments: '',
        });
        const sysReq = (iid, traceId, type, text, rat, vs) => ({
            internalId: iid, traceId, level: 'L2', type, text, rat, verifMethod: 'Analysis', verifStatus: vs, verifEvidence: '',
        });

        const systemsData = [
            mkSys('sys-fcs', 'Flight Control System', 'function',
                [sf(['SF-01'], 'SFN-FCS1', 'Control pitch attitude'), sf(['SF-02'], 'SFN-FCS2', 'Control roll attitude'),
                 sf(['SF-03'], 'SFN-FCS3', 'Control yaw and sideslip'), sf(['SF-06'], 'SFN-FCS4', 'Provide lift dump on landing')],
                [sysFha(2001, 'FC-FCS01', 'SF-01', 'Loss of pitch control output', 'Catastrophic', 1001),
                 sysFha(2002, 'FC-FCS02', 'SF-01', 'Uncommanded or reversed pitch output', 'Hazardous', 1002, 'Takeoff, Approach, Landing'),
                 sysFha(2003, 'FC-FCS03', 'SF-02', 'Loss of roll control output', 'Catastrophic', 1003),
                 sysFha(2004, 'FC-FCS04', 'SF-03', 'Loss of rudder output on both fins', 'Catastrophic', 1004),
                 sysFha(2005, 'FC-FCS05', 'SF-06', 'Loss of lift-dump contribution to deceleration', 'Major', 1008, 'Landing')],
                [sysReq(2101, 'FC-FCS01', 'Independence', 'Elevator actuation channels shall be physically separated and supplied from different hydraulic systems and different electrical buses.', 'Supports the AND claim on the pitch loss gate.', 'Passed'),
                 sysReq(2102, 'FC-FCS02', 'Monitoring', 'A command/monitor comparison shall disengage a faulty pitch lane within 0.5 s of divergence.', 'Bounds the erroneous-output exposure at low altitude.', 'Passed'),
                 sysReq(2103, 'FC-FCS04', 'Architecture', 'Each vertical fin shall carry an independently actuated rudder surface, either of which is sufficient for the engine-out case.', 'Twin-fin empennage; both rudders lost is the Catastrophic case.', 'Pending')]),

            mkSys('sys-prp', 'Propulsion (4 × turbofan)', 'function',
                [sf(['SF-04'], 'SFN-PRP1', 'Generate forward thrust'), sf(['SF-05'], 'SFN-PRP2', 'Annunciate thrust asymmetry'),
                 sf(['SF-06'], 'SFN-PRP3', 'Provide reverse thrust')],
                [sysFha(2011, 'FC-PRP01', 'SF-04', 'In-flight shutdown of one powerplant', 'Major', 1030),
                 sysFha(2012, 'FC-PRP02', 'SF-04', 'In-flight shutdown of both powerplants on one side', 'Hazardous', 1006, 'Takeoff, Climb'),
                 sysFha(2013, 'FC-PRP03', 'SF-04', 'In-flight shutdown of all four powerplants', 'Catastrophic', 1005),
                 sysFha(2014, 'FC-PRP04', 'SF-06', 'Loss of reverse thrust on all powerplants', 'Major', 1008, 'Landing')],
                [sysReq(2111, 'FC-PRP03', 'Independence', 'No single failure, and no single zonal or particular-risk event, shall cause the loss of more than two powerplants.', 'Four-engine independence claim underlying REQ-AC-002.', 'Passed'),
                 sysReq(2112, 'FC-PRP02', 'Architecture', 'Each powerplant shall be supplied by an independent fuel feed path from its own tank group.', 'Prevents a common feed failure defeating the four-engine claim.', 'Passed')]),

            mkSys('sys-eps', 'Electrical Power System', 'resource',
                [sf(['SF-20'], 'SFN-EPS1', 'Generate electrical power'), sf(['SF-20'], 'SFN-EPS2', 'Distribute and protect electrical power')],
                [sysFha(2021, 'FC-EPS01', 'SF-20', 'Loss of all generated electrical power', 'Catastrophic', 1026),
                 sysFha(2022, 'FC-EPS02', 'SF-20', 'Loss of one generation channel', 'Minor', 1026),
                 sysFha(2023, 'FC-EPS03', 'SF-20', 'Undetected bus over-voltage', 'Hazardous', 1026)],
                [sysReq(2121, 'FC-EPS01', 'Architecture', 'Four engine-driven generators, an APU generator and a battery lane shall be provided, with the essential bus supplied from any one.', 'Catastrophic classification at aircraft level.', 'Passed'),
                 sysReq(2122, 'FC-EPS03', 'Monitoring', 'Bus voltage shall be monitored independently of the regulating channel.', 'Removes the common-element path in the over-voltage case.', 'Passed')]),

            mkSys('sys-hyd', 'Hydraulic Power System', 'resource',
                [sf(['SF-21'], 'SFN-HYD1', 'Supply hydraulic pressure'), sf(['SF-21'], 'SFN-HYD2', 'Isolate a failed hydraulic system')],
                [sysFha(2031, 'FC-HYD01', 'SF-21', 'Loss of all hydraulic systems', 'Catastrophic', 1027),
                 sysFha(2032, 'FC-HYD02', 'SF-21', 'Loss of one hydraulic system', 'Major', 1027),
                 sysFha(2033, 'FC-HYD03', 'SF-21', 'Undetected loss of system pressure', 'Hazardous', 1027)],
                [sysReq(2131, 'FC-HYD01', 'Architecture', 'Three independent hydraulic systems shall be provided, with flight control actuation available from any two.', 'No manual reversion is credible at this surface size.', 'Passed'),
                 sysReq(2132, 'FC-HYD02', 'Independence', 'No two hydraulic systems shall share a routing zone over any continuous run exceeding 3 m.', 'Zonal independence claim; see ZSA and CMA-004.', 'Pending')]),

            // ----------------------------------------------------------------
            // THE UNITS BEHIND THE INSTALLATIONS.
            //
            // 'sys-prp' and 'sys-hyd' are INSTALLATIONS: they carry the
            // multi-unit failure conditions (all four powerplants, all three
            // hydraulic systems) and the architecture requirements that make
            // those conditions rare. What they cannot carry is the redundancy
            // itself — the minimum-acceptable-configuration model is a
            // statement about how many MEMBERS survive, and an installation is
            // one member. So the units are modelled as the systems they are,
            // and the MAC clauses are written over them.
            // ----------------------------------------------------------------
            mkSys('sys-prp1', 'Powerplant 1 — left outboard', 'function',
                [sf([], 'SFN-PRP1U', 'Deliver thrust, powerplant 1')],
                [sysFha(2311, 'FC-PRP1-01', 'SF-04', 'In-flight shutdown of powerplant 1', 'Minor', 1030)],
                [sysReq(2411, 'FC-PRP1-01', 'Architecture', 'Powerplant 1 shall be supplied, controlled and monitored independently of powerplants 2, 3 and 4.', 'Member of the min-2-of-4 thrust configuration; the claim is only as good as the independence.', 'Passed')]),
            mkSys('sys-prp2', 'Powerplant 2 — left inboard', 'function',
                [sf([], 'SFN-PRP2U', 'Deliver thrust, powerplant 2')],
                [sysFha(2312, 'FC-PRP2-01', 'SF-04', 'In-flight shutdown of powerplant 2', 'Minor', 1030)],
                [sysReq(2412, 'FC-PRP2-01', 'Architecture', 'Powerplant 2 shall be supplied, controlled and monitored independently of powerplants 1, 3 and 4.', 'Member of the min-2-of-4 thrust configuration.', 'Passed')]),
            mkSys('sys-prp3', 'Powerplant 3 — right inboard', 'function',
                [sf([], 'SFN-PRP3U', 'Deliver thrust, powerplant 3')],
                [sysFha(2313, 'FC-PRP3-01', 'SF-04', 'In-flight shutdown of powerplant 3', 'Minor', 1030)],
                [sysReq(2413, 'FC-PRP3-01', 'Architecture', 'Powerplant 3 shall be supplied, controlled and monitored independently of powerplants 1, 2 and 4.', 'Member of the min-2-of-4 thrust configuration.', 'Passed')]),
            mkSys('sys-prp4', 'Powerplant 4 — right outboard', 'function',
                [sf([], 'SFN-PRP4U', 'Deliver thrust, powerplant 4')],
                [sysFha(2314, 'FC-PRP4-01', 'SF-04', 'In-flight shutdown of powerplant 4', 'Minor', 1030)],
                [sysReq(2414, 'FC-PRP4-01', 'Architecture', 'Powerplant 4 shall be supplied, controlled and monitored independently of powerplants 1, 2 and 3.', 'Member of the min-2-of-4 thrust configuration.', 'Passed')]),

            mkSys('sys-hyd-a', 'Hydraulic System A', 'resource',
                [sf([], 'SFN-HYDA', 'Supply hydraulic pressure, system A')],
                [sysFha(2321, 'FC-HYDA-01', 'SF-21', 'Loss of hydraulic system A', 'Major', 1027)],
                [sysReq(2421, 'FC-HYDA-01', 'Independence', 'System A shall share no pump, reservoir, accumulator or continuous routing run with systems B or C.', 'Member of the min-2-of-3 actuation configuration; CMA-004 is open against the wing-root convergence.', 'Pending')]),
            mkSys('sys-hyd-b', 'Hydraulic System B', 'resource',
                [sf([], 'SFN-HYDB', 'Supply hydraulic pressure, system B')],
                [sysFha(2322, 'FC-HYDB-01', 'SF-21', 'Loss of hydraulic system B', 'Major', 1027)],
                [sysReq(2422, 'FC-HYDB-01', 'Independence', 'System B shall share no pump, reservoir, accumulator or continuous routing run with systems A or C.', 'Member of the min-2-of-3 actuation configuration.', 'Pending')]),
            mkSys('sys-hyd-c', 'Hydraulic System C', 'resource',
                [sf([], 'SFN-HYDC', 'Supply hydraulic pressure, system C')],
                [sysFha(2323, 'FC-HYDC-01', 'SF-21', 'Loss of hydraulic system C', 'Major', 1027)],
                [sysReq(2423, 'FC-HYDC-01', 'Independence', 'System C shall share no pump, reservoir, accumulator or continuous routing run with systems A or B.', 'Member of the min-2-of-3 actuation configuration.', 'Pending')]),

            mkSys('sys-fue', 'Fuel System', 'resource',
                [sf(['SF-11'], 'SFN-FUE1', 'Store fuel'), sf(['SF-11'], 'SFN-FUE2', 'Deliver fuel to each powerplant'),
                 sf(['SF-11'], 'SFN-FUE3', 'Manage lateral and longitudinal balance'), sf2(['SF-36'], 'SFN-FUE4', 'Indicate fuel quantity and balance')],
                [sysFha(2041, 'FC-FUE01', 'SF-11', 'Loss of fuel delivery to all powerplants', 'Catastrophic', 1014),
                 sysFha(2042, 'FC-FUE02', 'SF-11', 'Loss of feed to one powerplant', 'Major', 1014),
                 sysFha(2043, 'FC-FUE03', 'SF-11', 'Undetected fuel imbalance beyond lateral limits', 'Hazardous', 1014),
                 sysFha(2044, 'FC-FUE04', 'SF-36', 'Erroneous fuel quantity indication', 'Hazardous', 1056)],
                [sysReq(2141, 'FC-FUE01', 'Independence', 'Each engine feed path shall be independent from tank outlet to engine interface, with crossfeed normally closed.', 'Supports the four-engine independence claim.', 'Passed'),
                 sysReq(2142, 'FC-FUE03', 'Monitoring', 'Lateral imbalance shall be annunciated before the certified limit is reached.', 'Removes the undetected path.', 'Passed')]),

            mkSys('sys-ldg', 'Landing Gear & Braking', 'function',
                [sf(['SF-12'], 'SFN-LDG1', 'Extend, retract and lock the gear'), sf(['SF-06'], 'SFN-LDG2', 'Provide wheel braking'),
                 sf(['SF-07'], 'SFN-LDG3', 'Provide nose-wheel steering'), sf(['SF-22'], 'SFN-LDG4', 'Absorb semi-prepared surface loads')],
                [sysFha(2051, 'FC-LDG01', 'SF-12', 'Gear fails to extend or lock', 'Hazardous', 1015, 'Landing'),
                 sysFha(2052, 'FC-LDG02', 'SF-06', 'Loss of wheel braking', 'Catastrophic', 1008, 'Landing'),
                 sysFha(2053, 'FC-LDG03', 'SF-07', 'Loss of nose-wheel steering', 'Hazardous', 1009, 'Takeoff, Landing'),
                 sysFha(2054, 'FC-LDG04', 'SF-22', 'Gear structural failure from soft-field loading', 'Catastrophic', 1028, 'Takeoff, Landing'),
                 sysFha(2055, 'FC-LDG05', 'SF-22', 'Multiple tire failure on the semi-prepared strip', 'Major', 1028, 'Takeoff, Landing')],
                [sysReq(2151, 'FC-LDG02', 'Architecture', 'Braking shall be supplied from two independent hydraulic systems with an accumulator reserve sufficient for one full stop.', 'Catastrophic at aircraft level; low friction available on dirt.', 'Passed'),
                 sysReq(2152, 'FC-LDG04', 'Structural', 'The gear and its attachment structure shall be qualified for the design life of semi-prepared landings, with an inspection program derived from the demonstrated fatigue spectrum.', 'No service precedent at this weight on unpaved surfaces.', 'Pending'),
                 sysReq(2153, 'FC-LDG05', 'Architecture', 'Loss of any two tires on a single bogie shall not prevent continued safe operation to a paved diversion field.', 'Twenty-tire footprint; single tire loss must remain Minor.', 'Pending')]),

            mkSys('sys-avi', 'Avionics & Display', 'function',
                [sf(['SF-08'], 'SFN-AVI1', 'Display attitude, airspeed and altitude'), sf(['SF-09'], 'SFN-AVI2', 'Alert the crew'),
                 sf(['SF-13'], 'SFN-AVI3', 'Provide navigation and approach guidance')],
                [sysFha(2061, 'FC-AVI01', 'SF-08', 'Loss of all primary display', 'Hazardous', 1010),
                 sysFha(2062, 'FC-AVI02', 'SF-08', 'Misleading attitude or airspeed without annunciation', 'Catastrophic', 1011),
                 sysFha(2063, 'FC-AVI03', 'SF-09', 'Loss of hazard alerting', 'Major', 1012),
                 sysFha(2064, 'FC-AVI04', 'SF-13', 'Misleading position guidance', 'Hazardous', 1016, 'Approach, Landing')],
                [sysReq(2161, 'FC-AVI02', 'Monitoring', 'Three independent air-data and attitude channels shall be compared, and a miscompared channel shall be annunciated and excluded.', 'Removes the undetected erroneous-data path.', 'Passed'),
                 sysReq(2162, 'FC-AVI04', 'Architecture', 'Approach guidance shall be cross-checked against an independent position source before descent below the minimum safe altitude.', 'Unsurveyed strip; no published procedure.', 'Pending')]),

            mkSys('sys-ips', 'Ice Protection System', 'function',
                [sf(['SF-10'], 'SFN-IPS1', 'Protect lifting surfaces'), sf(['SF-10'], 'SFN-IPS2', 'Protect air-data sensing surfaces')],
                [sysFha(2071, 'FC-IPS01', 'SF-10', 'Loss of protection on the lifting surfaces', 'Hazardous', 1013, 'Climb, Cruise, Descent, Approach'),
                 sysFha(2072, 'FC-IPS02', 'SF-10', 'Undetected loss of protection on a sensing surface', 'Hazardous', 1013)],
                [sysReq(2171, 'FC-IPS02', 'Independence', 'Each air-data probe shall have an independently powered and independently monitored heating element.', 'Prevents a common heater failure creating a common-mode air-data error.', 'Passed')]),

            mkSys('sys-ecs', 'Environmental Control & Pressurization', 'function',
                [sf(['SF-16'], 'SFN-ECS1', 'Pressurize the cargo hold'), sf(['SF-17'], 'SFN-ECS2', 'Pressurize the flight deck'),
                 sf(['SF-16'], 'SFN-ECS3', 'Relieve over-pressure'), sf2(['SF-35'], 'SFN-ECS4', 'Cool the avionics bay')],
                [sysFha(2081, 'FC-ECS01', 'SF-16', 'Loss of hold pressurization', 'Major', 1020, 'Climb, Cruise, Descent'),
                 sysFha(2082, 'FC-ECS02', 'SF-16', 'Hold over-pressure beyond structural limits', 'Catastrophic', 1021, 'Climb, Cruise'),
                 sysFha(2083, 'FC-ECS03', 'SF-17', 'Loss of flight-deck pressurization', 'Catastrophic', 1022, 'Cruise'),
                 sysFha(2084, 'FC-ECS04', 'SF-35', 'Loss of avionics bay cooling', 'Major', 1054)],
                [sysReq(2181, 'FC-ECS02', 'Architecture', 'Two independent relief devices shall limit hold differential pressure, neither dependent on the control channel.', 'Catastrophic classification; a 105 m pressure vessel.', 'Pending'),
                 sysReq(2182, 'FC-ECS03', 'Independence', 'The flight-deck pressure boundary and its supply shall be independent of the hold schedule and of any single hold failure.', 'Hold and flight deck are on different schedules — see ASM-AC-013.', 'Pending')]),

            mkSys('sys-crg', 'Cargo Handling & Restraint', 'function',
                [sf(['SF-14'], 'SFN-CRG1', 'Restrain the payload'), sf(['SF-15'], 'SFN-CRG2', 'Establish and indicate the loaded center of gravity'),
                 sf(['SF-14'], 'SFN-CRG3', 'Load and unload the payload')],
                [sysFha(2091, 'FC-CRG01', 'SF-14', 'Loss of payload restraint in flight', 'Catastrophic', 1017),
                 sysFha(2092, 'FC-CRG02', 'SF-14', 'Progressive restraint slippage without indication', 'Catastrophic', 1017),
                 sysFha(2093, 'FC-CRG03', 'SF-15', 'Center of gravity outside the envelope at take-off', 'Catastrophic', 1018, 'Takeoff, Climb'),
                 sysFha(2094, 'FC-CRG04', 'SF-15', 'Erroneous weight and balance indication', 'Catastrophic', 1019, 'Takeoff')],
                [sysReq(2191, 'FC-CRG01', 'Structural', 'Each restraint station shall provide two independent load paths, each rated for the station design load.', 'No single restraint failure may release the item.', 'Pending'),
                 sysReq(2192, 'FC-CRG02', 'Monitoring', 'Restraint tension or position shall be monitored and any change annunciated to the flight deck in flight.', 'Removes the undetected progressive-slippage path.', 'Pending'),
                 sysReq(2193, 'FC-CRG04', 'Independence', 'The center of gravity shall be confirmed by a means independent of the load sheet before take-off.', 'Implements REQ-AC-008; single human-error path otherwise.', 'Pending')]),

            mkSys('sys-nzd', 'Nose Cargo Door', 'function',
                [sf(['SF-18'], 'SFN-NZD1', 'Open and close the nose door'), sf(['SF-18'], 'SFN-NZD2', 'Latch and lock the nose door'),
                 sf(['SF-19'], 'SFN-NZD3', 'Indicate door position and lock state')],
                [sysFha(2201, 'FC-NZD01', 'SF-18', 'Door unlocks or opens in flight', 'Catastrophic', 1023, 'Takeoff, Climb, Cruise'),
                 sysFha(2202, 'FC-NZD02', 'SF-19', 'Door indicated locked when it is not', 'Catastrophic', 1025, 'Takeoff, Climb, Cruise'),
                 sysFha(2203, 'FC-NZD03', 'SF-19', 'Loss of lock indication', 'Major', 1024, 'Standing, Taxi'),
                 sysFha(2204, 'FC-NZD04', 'SF-18', 'Uncommanded actuation on the ground', 'Major', 1023, 'Standing')],
                [sysReq(2211, 'FC-NZD01', 'Architecture', 'Latching and locking shall be separate mechanisms, with locks that cannot be driven by the latch actuator.', 'Removes the single-actuator path to an in-flight opening.', 'Pending'),
                 sysReq(2212, 'FC-NZD02', 'Independence', 'Lock indication shall be sensed from the lock members themselves, on two independent channels, and shall not be inferred from actuator position or command state.', 'The false-indication case is what makes FC-25 Catastrophic.', 'Pending'),
                 sysReq(2213, 'FC-NZD01', 'Monitoring', 'Take-off configuration warning shall inhibit take-off with the door not locked on both indication channels.', 'Independent barrier to the crew-error path.', 'Pending')]),

            mkSys('sys-ews', 'Electrical Wiring Interconnection System', 'resource',
                [sf(['SF-20'], 'SFN-EWS1', 'Route and segregate wiring')],
                [sysFha(2221, 'FC-EWS01', 'SF-20', 'Wiring failure defeating a redundancy claim', 'Catastrophic', 1026),
                 sysFha(2222, 'FC-EWS02', 'SF-20', 'Wiring arcing in a routing zone', 'Hazardous', 1029)],
                [sysReq(2231, 'FC-EWS01', 'Independence', 'Redundant channels shall be routed in separate zones with no common connector, bundle or penetration.', 'Underlies every independence claim in the PSSA set.', 'Pending')]),

            mkSys('sys-fpr', 'Fire Protection', 'function',
                [sf(['SF-23'], 'SFN-FPR1', 'Detect fire'), sf(['SF-23'], 'SFN-FPR2', 'Suppress fire')],
                [sysFha(2241, 'FC-FPR01', 'SF-23', 'Undetected fire in a nacelle or the hold', 'Catastrophic', 1029),
                 sysFha(2242, 'FC-FPR02', 'SF-23', 'Suppression unavailable or exhausted', 'Catastrophic', 1029),
                 sysFha(2243, 'FC-FPR03', 'SF-23', 'False fire warning', 'Minor', 1029)],
                [sysReq(2251, 'FC-FPR01', 'Architecture', 'Each nacelle, wheel well and hold section shall have dual-loop detection with a discordance monitor.', 'Removes both the undetected and the false-warning paths.', 'Pending'),
                 sysReq(2252, 'FC-FPR02', 'Architecture', 'Suppression capacity shall cover the maximum diversion time from the most remote planned strip.', 'Wind-farm strips are remote from paved diversion fields.', 'Pending')]),

            mkSys('sys-oxy', 'Crew Oxygen', 'resource',
                [sf(['SF-17'], 'SFN-OXY1', 'Supply crew oxygen')],
                [sysFha(2261, 'FC-OXY01', 'SF-17', 'Loss of crew oxygen supply', 'Hazardous', 1022, 'Cruise'),
                 sysFha(2262, 'FC-OXY02', 'SF-17', 'Undetected oxygen depletion', 'Catastrophic', 1022, 'Cruise')],
                [sysReq(2271, 'FC-OXY02', 'Monitoring', 'Oxygen quantity shall be indicated continuously and checked as a dispatch item.', 'The undetected case is what raises this to Catastrophic.', 'Pending')]),

            // ---- 23 Nov 2026: the ten systems of the full-scale aircraft --------------------------------------------
            mkSys('sys-afs', 'Autoflight System', 'function',
                [sf2(['SF-24'], 'SFN-AFS1', 'Hold the flight path automatically'), sf2(['SF-24'], 'SFN-AFS2', 'Control thrust automatically')],
                [sysFha(2281, 'FC-AFS01', 'SF-24', 'Uncommanded autopilot pitch command', 'Hazardous', 1031, 'Approach, Landing'),
                 sysFha(2282, 'FC-AFS02', 'SF-24', 'Loss of both autopilot channels', 'Major', 1032),
                 sysFha(2283, 'FC-AFS03', 'SF-24', 'Autothrust fails to command go-around thrust', 'Hazardous', 1033, 'Approach')],
                [sysReq(2381, 'FC-AFS01', 'Monitoring', 'Each autopilot channel shall be monitored by the other, and a pitch command disagreement shall disconnect the autopilot within 1 s.', 'Bounds the excursion near the ground.', 'Pending')]),
            mkSys('sys-hlf', 'High-Lift System', 'function',
                [sf2(['SF-25'], 'SFN-HLF1', 'Position the trailing-edge flaps'), sf2(['SF-25'], 'SFN-HLF2', 'Position the leading-edge slats'),
                 sf2(['SF-25'], 'SFN-HLF3', 'Detect and stop high-lift asymmetry'), sf2(['SF-25'], 'SFN-HLF4', 'Indicate high-lift position')],
                [sysFha(2284, 'FC-HLF01', 'SF-25', 'Flap or slat asymmetry not stopped', 'Catastrophic', 1034, 'Takeoff, Approach, Landing'),
                 sysFha(2285, 'FC-HLF02', 'SF-25', 'Flaps and slats fail to extend', 'Hazardous', 1035, 'Approach, Landing'),
                 sysFha(2286, 'FC-HLF03', 'SF-25', 'Uncommanded retraction', 'Hazardous', 1036, 'Takeoff, Climb'),
                 sysFha(2287, 'FC-HLF04', 'SF-25', 'Erroneous high-lift position indication', 'Major', 1055)],
                [sysReq(2382, 'FC-HLF01', 'Architecture', 'Asymmetry brakes at each wing tip shall stop both surface sets when their positions differ by more than the roll-authority limit.', 'Catastrophic at aircraft level.', 'Pending')]),
            mkSys('sys-apu', 'Auxiliary Power Unit', 'function',
                [sf2(['SF-26'], 'SFN-APU1', 'Start and run the APU in flight'), sf2(['SF-26'], 'SFN-APU2', 'Supply clean bleed air')],
                [sysFha(2288, 'FC-APU01', 'SF-26', 'APU fails to start in flight', 'Major', 1037, 'Cruise, Descent'),
                 sysFha(2289, 'FC-APU02', 'SF-26', 'Oil-contaminated APU bleed air', 'Hazardous', 1038, 'Standing, Taxi, Takeoff, Climb')],
                [sysReq(2383, 'FC-APU02', 'Monitoring', 'APU bleed shall be closed automatically on a load-compressor oil seal failure indication.', 'Removes the fumes path.', 'Pending')]),
            mkSys('sys-com', 'Communications', 'function',
                [sf2(['SF-27'], 'SFN-COM1', 'Provide air-ground voice'), sf2(['SF-27'], 'SFN-COM2', 'Provide datalink')],
                [sysFha(2290, 'FC-COM01', 'SF-27', 'Loss of all VHF and HF voice', 'Major', 1039),
                 sysFha(2291, 'FC-COM02', 'SF-27', 'Corrupted datalink message displayed as valid', 'Major', 1040, 'Climb, Cruise, Descent')],
                [sysReq(2384, 'FC-COM02', 'Integrity', 'Datalink messages shall carry an end-to-end integrity check, and a failed check shall not be displayed as a clearance.', 'Removes the corrupted-clearance path.', 'Pending')]),
            mkSys('sys-lgt', 'Lighting', 'function',
                [sf2(['SF-28'], 'SFN-LGT1', 'Light the strip on approach and taxi'), sf2(['SF-28'], 'SFN-LGT2', 'Light the flight deck'), sf2(['SF-29'], 'SFN-LGT3', 'Light the escape path')],
                [sysFha(2292, 'FC-LGT01', 'SF-28', 'Loss of all landing and taxi lights', 'Hazardous', 1041, 'Approach, Landing'),
                 sysFha(2293, 'FC-LGT02', 'SF-28', 'Loss of all flight-deck lighting', 'Major', 1042),
                 sysFha(2294, 'FC-LGT03', 'SF-29', 'Emergency lights fail to come on', 'Major', 1043, 'Standing, Landing')],
                [sysReq(2385, 'FC-LGT01', 'Architecture', 'The landing lights shall be split across two buses, left and right, either sufficient to land.', 'Implements REQ-AC-021.', 'Pending')]),
            mkSys('sys-wws', 'Water and Waste', 'function',
                [sf2(['SF-30'], 'SFN-WWS1', 'Supply potable water'), sf2(['SF-30'], 'SFN-WWS2', 'Collect and contain waste')],
                [sysFha(2295, 'FC-WWS01', 'SF-30', 'Waste tank or line leak above the avionics bay', 'Major', 1044, 'Cruise'),
                 sysFha(2296, 'FC-WWS02', 'SF-30', 'Loss of potable water supply', 'Minor', 1045, 'Cruise')],
                [sysReq(2386, 'FC-WWS01', 'Installation', 'Waste lines above the avionics bay shall be double-walled with a drained shroud.', 'Keeps a leak off the avionics.', 'Pending')]),
            mkSys('sys-rec', 'Flight Recorders', 'function',
                [sf2(['SF-31'], 'SFN-REC1', 'Record cockpit voice'), sf2(['SF-31'], 'SFN-REC2', 'Record flight data')],
                [sysFha(2297, 'FC-REC01', 'SF-31', 'Loss of voice and data recording', 'Minor', 1046)],
                [sysReq(2387, 'FC-REC01', 'Regulatory', 'Voice and flight data shall be recorded to the rules of 14 CFR 25.1457 and 25.1459.', 'Accident investigation requirement.', 'Passed')]),
            mkSys('sys-stw', 'Stall Warning and Protection', 'function',
                [sf2(['SF-32'], 'SFN-STW1', 'Warn of an approaching stall'), sf2(['SF-32'], 'SFN-STW2', 'Push the nose down at the stall')],
                [sysFha(2298, 'FC-STW01', 'SF-32', 'Loss of the stick shaker', 'Hazardous', 1047, 'Takeoff, Climb, Approach, Landing'),
                 sysFha(2299, 'FC-STW02', 'SF-32', 'Pusher fires with no stall present', 'Catastrophic', 1048, 'Takeoff, Climb, Approach'),
                 sysFha(2300, 'FC-STW03', 'SF-32', 'Loss of the stick pusher', 'Hazardous', 1049, 'Takeoff, Approach')],
                [sysReq(2388, 'FC-STW02', 'Architecture', 'The pusher shall fire only when both angle-of-attack channels agree that the stall angle is reached.', 'Implements REQ-AC-020.', 'Pending')]),
            mkSys('sys-saw', 'Terrain and Traffic Awareness', 'function',
                [sf2(['SF-33'], 'SFN-SAW1', 'Warn of terrain'), sf2(['SF-33'], 'SFN-SAW2', 'Warn of traffic')],
                [sysFha(2301, 'FC-SAW01', 'SF-33', 'Loss of terrain awareness and warning', 'Major', 1050, 'Approach'),
                 sysFha(2302, 'FC-SAW02', 'SF-33', 'Loss of collision avoidance', 'Major', 1051, 'Climb, Cruise, Descent'),
                 sysFha(2303, 'FC-SAW03', 'SF-33', 'False terrain warning near the strip', 'Major', 1052, 'Approach')],
                [sysReq(2389, 'FC-SAW03', 'Data', 'Each planned strip shall be added to the terrain database with its surveyed elevation before the first operation.', 'Removes the false-warning path at unsurveyed strips.', 'Pending')]),
            mkSys('sys-wsh', 'Windshield Heat and Rain Removal', 'function',
                [sf2(['SF-34'], 'SFN-WSH1', 'Heat the windshields'), sf2(['SF-34'], 'SFN-WSH2', 'Remove rain')],
                [sysFha(2304, 'FC-WSH01', 'SF-34', 'Loss of heat on both windshields', 'Hazardous', 1053, 'Approach, Landing'),
                 sysFha(2305, 'FC-WSH02', 'SF-34', 'Loss of both wipers in heavy rain', 'Major', 1053, 'Approach, Landing')],
                [sysReq(2390, 'FC-WSH01', 'Architecture', 'Each windshield heat controller shall be powered from a different bus.', 'Implements REQ-AC-024.', 'Pending')]),
        ];

        // ---- FCIM ---------------------------------------------------------------
        // 16 Sep 2026. These systems shipped with an EMPTY matrix, so every SFHA row
        // below pointed at a failure condition that existed nowhere: extractedFCs is
        // derived from fcim and rebuilt on every load, so there was nothing to derive.
        // Every id and description here is the one already written on the SFHA row it
        // belongs to — this matrix states which column each of those conditions sits in.
        const DEMO_FCIM = {
            'sys-fcs': [
                { subId: 'SF-01', tlId: 'FC-FCS01', tlDesc: 'Loss of pitch control output', mId: 'FC-FCS02', mDesc: 'Uncommanded or reversed pitch output' },
                { subId: 'SF-02', tlId: 'FC-FCS03', tlDesc: 'Loss of roll control output' },
                { subId: 'SF-03', tlId: 'FC-FCS04', tlDesc: 'Loss of rudder output on both fins' },
                { subId: 'SF-06', tlId: 'FC-FCS05', tlDesc: 'Loss of lift-dump contribution to deceleration' },
            ],
            'sys-prp': [
                { subId: 'SF-04', tlId: 'FC-PRP01', tlDesc: 'In-flight shutdown of one powerplant' },
                { subId: 'SF-04', tlId: 'FC-PRP02', tlDesc: 'In-flight shutdown of both powerplants on one side' },
                { subId: 'SF-04', tlId: 'FC-PRP03', tlDesc: 'In-flight shutdown of all four powerplants' },
                { subId: 'SF-06', tlId: 'FC-PRP04', tlDesc: 'Loss of reverse thrust on all powerplants' },
            ],
            'sys-eps': [
                { subId: 'SF-20', tlId: 'FC-EPS01', tlDesc: 'Loss of all generated electrical power', mId: 'FC-EPS03', mDesc: 'Undetected bus over-voltage' },
                { subId: 'SF-20', tlId: 'FC-EPS02', tlDesc: 'Loss of one generation channel' },
            ],
            'sys-hyd': [
                { subId: 'SF-21', tlId: 'FC-HYD01', tlDesc: 'Loss of all hydraulic systems', mId: 'FC-HYD03', mDesc: 'Undetected loss of system pressure' },
                { subId: 'SF-21', tlId: 'FC-HYD02', tlDesc: 'Loss of one hydraulic system' },
            ],
            'sys-prp1': [
                { subId: 'SF-04', tlId: 'FC-PRP1-01', tlDesc: 'In-flight shutdown of powerplant 1' },
            ],
            'sys-prp2': [
                { subId: 'SF-04', tlId: 'FC-PRP2-01', tlDesc: 'In-flight shutdown of powerplant 2' },
            ],
            'sys-prp3': [
                { subId: 'SF-04', tlId: 'FC-PRP3-01', tlDesc: 'In-flight shutdown of powerplant 3' },
            ],
            'sys-prp4': [
                { subId: 'SF-04', tlId: 'FC-PRP4-01', tlDesc: 'In-flight shutdown of powerplant 4' },
            ],
            'sys-hyd-a': [
                { subId: 'SF-21', tlId: 'FC-HYDA-01', tlDesc: 'Loss of hydraulic system A' },
            ],
            'sys-hyd-b': [
                { subId: 'SF-21', tlId: 'FC-HYDB-01', tlDesc: 'Loss of hydraulic system B' },
            ],
            'sys-hyd-c': [
                { subId: 'SF-21', tlId: 'FC-HYDC-01', tlDesc: 'Loss of hydraulic system C' },
            ],
            'sys-fue': [
                { subId: 'SF-11', tlId: 'FC-FUE01', tlDesc: 'Loss of fuel delivery to all powerplants', mId: 'FC-FUE03', mDesc: 'Undetected fuel imbalance beyond lateral limits' },
                { subId: 'SF-11', tlId: 'FC-FUE02', tlDesc: 'Loss of feed to one powerplant' },
                { subId: 'SF-36', mId: 'FC-FUE04', mDesc: 'Erroneous fuel quantity indication' },
            ],
            'sys-ldg': [
                { subId: 'SF-12', tlId: 'FC-LDG01', tlDesc: 'Gear fails to extend or lock' },
                { subId: 'SF-06', tlId: 'FC-LDG02', tlDesc: 'Loss of wheel braking' },
                { subId: 'SF-07', tlId: 'FC-LDG03', tlDesc: 'Loss of nose-wheel steering' },
                { subId: 'SF-22', tlId: 'FC-LDG04', tlDesc: 'Gear structural failure from soft-field loading' },
                { subId: 'SF-22', tlId: 'FC-LDG05', tlDesc: 'Multiple tire failure on the semi-prepared strip' },
            ],
            'sys-avi': [
                { subId: 'SF-08', tlId: 'FC-AVI01', tlDesc: 'Loss of all primary display', mId: 'FC-AVI02', mDesc: 'Misleading attitude or airspeed without annunciation' },
                { subId: 'SF-09', tlId: 'FC-AVI03', tlDesc: 'Loss of hazard alerting' },
                { subId: 'SF-13', mId: 'FC-AVI04', mDesc: 'Misleading position guidance' },
            ],
            'sys-ips': [
                { subId: 'SF-10', tlId: 'FC-IPS01', tlDesc: 'Loss of protection on the lifting surfaces', mId: 'FC-IPS02', mDesc: 'Undetected loss of protection on a sensing surface' },
            ],
            'sys-ecs': [
                { subId: 'SF-16', tlId: 'FC-ECS01', tlDesc: 'Loss of hold pressurization' },
                { subId: 'SF-16', tlId: 'FC-ECS02', tlDesc: 'Hold over-pressure beyond structural limits' },
                { subId: 'SF-17', tlId: 'FC-ECS03', tlDesc: 'Loss of flight-deck pressurization' },
                { subId: 'SF-35', tlId: 'FC-ECS04', tlDesc: 'Loss of avionics bay cooling' },
            ],
            'sys-crg': [
                { subId: 'SF-14', tlId: 'FC-CRG01', tlDesc: 'Loss of payload restraint in flight', mId: 'FC-CRG02', mDesc: 'Progressive restraint slippage without indication' },
                { subId: 'SF-15', tlId: 'FC-CRG03', tlDesc: 'Center of gravity outside the envelope at take-off', mId: 'FC-CRG04', mDesc: 'Erroneous weight and balance indication' },
            ],
            'sys-nzd': [
                { subId: 'SF-18', tlId: 'FC-NZD01', tlDesc: 'Door unlocks or opens in flight', mId: 'FC-NZD04', mDesc: 'Uncommanded actuation on the ground' },
                { subId: 'SF-19', tlId: 'FC-NZD03', tlDesc: 'Loss of lock indication', mId: 'FC-NZD02', mDesc: 'Door indicated locked when it is not' },
            ],
            'sys-ews': [
                { subId: 'SF-20', tlId: 'FC-EWS01', tlDesc: 'Wiring failure defeating a redundancy claim' },
                { subId: 'SF-20', tlId: 'FC-EWS02', tlDesc: 'Wiring arcing in a routing zone' },
            ],
            'sys-fpr': [
                { subId: 'SF-23', tlId: 'FC-FPR02', tlDesc: 'Suppression unavailable or exhausted', mId: 'FC-FPR01', mDesc: 'Undetected fire in a nacelle or the hold' },
                { subId: 'SF-23', mId: 'FC-FPR03', mDesc: 'False fire warning' },
            ],
            'sys-oxy': [
                { subId: 'SF-17', tlId: 'FC-OXY01', tlDesc: 'Loss of crew oxygen supply', mId: 'FC-OXY02', mDesc: 'Undetected oxygen depletion' },
            ],
            'sys-afs': [
                { subId: 'SF-24', tlId: 'FC-AFS02', tlDesc: 'Loss of both autopilot channels', mId: 'FC-AFS01', mDesc: 'Uncommanded autopilot pitch command' },
                { subId: 'SF-24', tlId: 'FC-AFS03', tlDesc: 'Autothrust fails to command go-around thrust' },
            ],
            'sys-hlf': [
                { subId: 'SF-25', tlId: 'FC-HLF02', tlDesc: 'Flaps and slats fail to extend', mId: 'FC-HLF03', mDesc: 'Uncommanded retraction' },
                { subId: 'SF-25', tlId: 'FC-HLF01', tlDesc: 'Flap or slat asymmetry not stopped', mId: 'FC-HLF04', mDesc: 'Erroneous high-lift position indication' },
            ],
            'sys-apu': [
                { subId: 'SF-26', tlId: 'FC-APU01', tlDesc: 'APU fails to start in flight', mId: 'FC-APU02', mDesc: 'Oil-contaminated APU bleed air' },
            ],
            'sys-com': [
                { subId: 'SF-27', tlId: 'FC-COM01', tlDesc: 'Loss of all VHF and HF voice', mId: 'FC-COM02', mDesc: 'Corrupted datalink message displayed as valid' },
            ],
            'sys-lgt': [
                { subId: 'SF-28', tlId: 'FC-LGT01', tlDesc: 'Loss of all landing and taxi lights' },
                { subId: 'SF-28', tlId: 'FC-LGT02', tlDesc: 'Loss of all flight-deck lighting' },
                { subId: 'SF-29', tlId: 'FC-LGT03', tlDesc: 'Emergency lights fail to come on' },
            ],
            'sys-wws': [
                { subId: 'SF-30', tlId: 'FC-WWS02', tlDesc: 'Loss of potable water supply', mId: 'FC-WWS01', mDesc: 'Waste tank or line leak above the avionics bay' },
            ],
            'sys-rec': [
                { subId: 'SF-31', tlId: 'FC-REC01', tlDesc: 'Loss of voice and data recording' },
            ],
            'sys-stw': [
                { subId: 'SF-32', tlId: 'FC-STW01', tlDesc: 'Loss of the stick shaker', mId: 'FC-STW02', mDesc: 'Pusher fires with no stall present' },
                { subId: 'SF-32', tlId: 'FC-STW03', tlDesc: 'Loss of the stick pusher' },
            ],
            'sys-saw': [
                { subId: 'SF-33', tlId: 'FC-SAW01', tlDesc: 'Loss of terrain awareness and warning', mId: 'FC-SAW03', mDesc: 'False terrain warning near the strip' },
                { subId: 'SF-33', tlId: 'FC-SAW02', tlDesc: 'Loss of collision avoidance' },
            ],
            'sys-wsh': [
                { subId: 'SF-34', tlId: 'FC-WSH01', tlDesc: 'Loss of heat on both windshields' },
                { subId: 'SF-34', tlId: 'FC-WSH02', tlDesc: 'Loss of both wipers in heavy rain' },
            ],
        };
        systemsData.forEach(function (s) {
            s.fcim = (DEMO_FCIM[s.id] || []).map(function (r, i) {
                return Object.assign({ internalId: 90000 + i, awareness: '', rationale: '' }, r);
            });
        });

        // ====================================================================
        // FAULT TREES — PASA at aircraft level, PSSA at system level
        // ====================================================================
        const pages = [];
        const page = (pid, name, opts) => { const p = Object.assign({ id: pid, name, root: null }, opts || {}); pages.push(p); return p; };

        // -- FCS: loss of pitch output (dual dissimilar actuation) ------------
        const pElevA = be('Elevator actuation lane A fails', 0, { probability: 2.4e-5 });
        const pElevB = be('Elevator actuation lane B fails', 0, { probability: 2.4e-5 });
        const pElevAnd = gate('AND', 'Loss of both elevator actuation lanes', [pElevA, pElevB], { dalOption: 'opt1' });
        const pFccBoth = be('Both flight control computers reject the pitch lane', 0, { probability: 8e-7 });
        page('pg-fcs-pitch', 'PSSA · FCS loss of pitch output', {
            treeLevel: 'system', systemId: 'sys-fcs', mode: 'top-down', linkedFhaIds: [2001],
            root: seal(gate('OR', 'Loss of pitch control output', [pElevAnd, pFccBoth], { allocatedDAL: 'A' })),
        });

        // -- FCS: loss of both rudders (twin-fin case) ------------------------
        const pRudL = be('Left fin rudder actuation lost', 0, { probability: 3.1e-5 });
        const pRudR = be('Right fin rudder actuation lost', 0, { probability: 3.1e-5 });
        page('pg-fcs-yaw', 'PSSA · FCS loss of directional control', {
            treeLevel: 'system', systemId: 'sys-fcs', mode: 'top-down', linkedFhaIds: [2004],
            root: seal(gate('AND', 'Loss of rudder output on both fins', [pRudL, pRudR], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // -- Propulsion: all four engines -------------------------------------
        const mkEng = n => gate('OR', 'Engine ' + n + ' shutdown', [
            be('Engine ' + n + ' mechanical failure', 1.2e-5),
            be('Engine ' + n + ' fuel feed lost', 0, { probability: 4e-6 }),
        ]);
        const eng1 = mkEng(1), eng2 = mkEng(2), eng3 = mkEng(3), eng4 = mkEng(4);
        page('pg-prp-allout', 'PSSA · Loss of thrust on all four powerplants', {
            treeLevel: 'system', systemId: 'sys-prp', mode: 'top-down', linkedFhaIds: [2013],
            root: seal(gate('AND', 'All four powerplants shut down', [eng1, eng2, eng3, eng4], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // -- Propulsion: two on one side (the four-engine asymmetry case) -----
        page('pg-prp-sameside', 'PSSA · Loss of both powerplants on one side', {
            treeLevel: 'system', systemId: 'sys-prp', mode: 'top-down', linkedFhaIds: [2012],
            root: seal(gate('OR', 'Both powerplants on one side shut down', [
                gate('AND', 'Left pair shut down', [
                    be('Engine 1 shutdown (left outboard)', 1.2e-5),
                    be('Engine 2 shutdown (left inboard)', 1.2e-5)], { dalOption: 'opt1' }),
                gate('AND', 'Right pair shut down', [
                    be('Engine 3 shutdown (right inboard)', 1.2e-5),
                    be('Engine 4 shutdown (right outboard)', 1.2e-5)], { dalOption: 'opt1' }),
            ], { allocatedDAL: 'B' })),
        });

        // -- Electrical: total loss -------------------------------------------
        page('pg-eps-total', 'PSSA · Total loss of electrical power', {
            treeLevel: 'system', systemId: 'sys-eps', mode: 'top-down', linkedFhaIds: [2021],
            root: seal(gate('AND', 'No generation source available', [
                gate('AND', 'All four engine-driven generators lost', [
                    be('Generator 1 fails', 2e-5), be('Generator 2 fails', 2e-5),
                    be('Generator 3 fails', 2e-5), be('Generator 4 fails', 2e-5)], { dalOption: 'opt1' }),
                be('APU generator unavailable', 0, { probability: 3e-3 }),
                be('Battery lane depleted or failed', 0, { probability: 1e-4 }),
            ], { allocatedDAL: 'A' })),
        });

        // -- Hydraulics: total loss -------------------------------------------
        page('pg-hyd-total', 'PSSA · Total loss of hydraulic power', {
            treeLevel: 'system', systemId: 'sys-hyd', mode: 'top-down', linkedFhaIds: [2031],
            root: seal(gate('AND', 'All three hydraulic systems lost', [
                be('System A lost', 4.5e-5), be('System B lost', 4.5e-5), be('System C lost', 4.5e-5),
            ], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // -- Landing gear: loss of braking ------------------------------------
        const brkA = be('Brake supply from hydraulic system A lost', 0, { probability: 5.2e-5 });
        const brkB = be('Brake supply from hydraulic system B lost', 0, { probability: 5.2e-5 });
        const brkAcc = be('Accumulator reserve unavailable', 0, { probability: 2e-4 });
        page('pg-ldg-brakes', 'PSSA · Loss of wheel braking', {
            treeLevel: 'system', systemId: 'sys-ldg', mode: 'top-down', linkedFhaIds: [2052],
            root: seal(gate('AND', 'Wheel braking unavailable', [brkA, brkB, brkAcc], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // -- Avionics: misleading display -------------------------------------
        page('pg-avi-mislead', 'PSSA · Misleading attitude or airspeed', {
            treeLevel: 'system', systemId: 'sys-avi', mode: 'top-down', linkedFhaIds: [2062],
            root: seal(gate('AND', 'Erroneous data displayed without annunciation', [
                gate('OR', 'Two air-data channels erroneous in the same sense', [
                    be('ADC-1 and ADC-2 common erroneous output', 0, { probability: 6e-8 }),
                    be('Common icing of two pitot sources', 0, { probability: 4e-8 }),
                ]),
                be('Voting monitor fails to detect', 0, { probability: 1e-3 }),
            ], { allocatedDAL: 'A' })),
        });

        // -- Cargo: loss of restraint -----------------------------------------
        const rstA = be('Primary load path fails at a restraint station', 0, { probability: 1.5e-5 });
        const rstB = be('Secondary load path fails at the same station', 0, { probability: 1.5e-5 });
        page('pg-crg-restraint', 'PSSA · Loss of payload restraint', {
            treeLevel: 'system', systemId: 'sys-crg', mode: 'top-down', linkedFhaIds: [2091],
            root: seal(gate('OR', 'Payload released in flight', [
                gate('AND', 'Both load paths fail at one station', [rstA, rstB], { dalOption: 'opt1' }),
                gate('AND', 'Restraint under-tensioned at loading and not detected', [
                    be('Restraint not correctly tensioned by the loading crew', 0, { probability: 3e-4 }),
                    be('Tension monitoring absent or ignored', 0, { probability: 1e-2 }),
                ]),
            ], { allocatedDAL: 'A' })),
        });

        // -- Cargo: CG outside the envelope -----------------------------------
        page('pg-crg-cg', 'PSSA · Center of gravity outside the envelope', {
            treeLevel: 'system', systemId: 'sys-crg', mode: 'top-down', linkedFhaIds: [2093],
            root: seal(gate('AND', 'Take-off outside the certified CG envelope', [
                gate('OR', 'Load sheet in error', [
                    be('Item mass certificate incorrect', 0, { probability: 2e-4 }),
                    be('Item positioned at the wrong station', 0, { probability: 5e-4 }),
                ]),
                be('No independent CG confirmation available', 0, { probability: 1 }, {}),
            ], { allocatedDAL: 'A' })),
        });

        // -- Nose door: open in flight ----------------------------------------
        const nzdLatch = be('Latch mechanism fails or is not engaged', 0, { probability: 2.2e-5 });
        const nzdLock = be('Lock mechanism fails or is not engaged', 0, { probability: 2.2e-5 });
        page('pg-nzd-open', 'PSSA · Nose door opens in flight', {
            treeLevel: 'system', systemId: 'sys-nzd', mode: 'top-down', linkedFhaIds: [2201],
            root: seal(gate('AND', 'Door not restrained against flight loads', [nzdLatch, nzdLock], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // -- Nose door: false lock indication ---------------------------------
        page('pg-nzd-indication', 'PSSA · Door indicated locked when it is not', {
            treeLevel: 'system', systemId: 'sys-nzd', mode: 'top-down', linkedFhaIds: [2202],
            root: seal(gate('AND', 'False locked indication accepted', [
                be('Lock not fully engaged', 0, { probability: 3e-4 }),
                gate('AND', 'Both indication channels report locked', [
                    be('Indication channel 1 erroneous', 0, { probability: 1.8e-4 }),
                    be('Indication channel 2 erroneous', 0, { probability: 1.8e-4 }),
                ], { dalOption: 'opt1' }),
            ], { allocatedDAL: 'A' })),
        });

        // -- ECS: flight-deck pressurisation ----------------------------------
        page('pg-ecs-fdpress', 'PSSA · Loss of flight-deck pressurization and oxygen', {
            treeLevel: 'system', systemId: 'sys-ecs', mode: 'top-down', linkedFhaIds: [2083],
            root: seal(gate('AND', 'Crew unprotected at cruise altitude', [
                be('Flight-deck pressure boundary breached', 0, { probability: 4e-6 }),
                be('Crew oxygen unavailable', 0, { probability: 8e-5 }),
            ], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        // -- Aircraft-level PASA trees ----------------------------------------
        page('pg-ac-fc08', 'PASA · FC-08 loss of deceleration on a semi-prepared strip', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [1008],
            root: seal(gate('AND', 'Loss of deceleration capability on landing', [
                xfer('pg-ldg-brakes', 'Wheel braking lost'),
                gate('AND', 'Reverse thrust unavailable on all powerplants', [
                    gate('OR', 'Left pair reverse unavailable', [
                        be('Engine 1 reverser actuation fails', 0, { probability: 1e-3 }),
                        be('Engine 2 reverser actuation fails', 0, { probability: 1e-3 })]),
                    gate('OR', 'Right pair reverse unavailable', [
                        be('Engine 3 reverser actuation fails', 0, { probability: 1e-3 }),
                        be('Engine 4 reverser actuation fails', 0, { probability: 1e-3 })]),
                ], { dalOption: 'opt1' }),
                gate('OR', 'Lift dump unavailable', [
                    be('Left spoiler actuators fail', 0, { probability: 2.5e-3 }),
                    be('Right spoiler actuators fail', 0, { probability: 2.5e-3 })]),
            ], { allocatedDAL: 'A', dalOption: 'opt1' })),
        });

        page('pg-ac-fc05', 'PASA · FC-05 total loss of thrust', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [1005],
            root: seal(gate('OR', 'Total loss of thrust', [
                xfer('pg-prp-allout', 'All four powerplants shut down'),
                xfer('pg-eps-total', 'Total electrical loss disables engine control'),
            ], { allocatedDAL: 'A' })),
        });

        page('pg-ac-fc23', 'PASA · FC-23 nose door open in flight', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [1023],
            root: seal(gate('OR', 'Forward pressure boundary lost in flight', [
                xfer('pg-nzd-open', 'Door not restrained against flight loads'),
                xfer('pg-nzd-indication', 'Take-off with the door unlocked and indicated locked'),
            ], { allocatedDAL: 'A' })),
        });

        page('pg-ac-fc17', 'PASA · FC-17 loss of payload restraint', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [1017],
            root: seal(gate('OR', 'Payload released or displaced in flight', [
                xfer('pg-crg-restraint', 'Restraint system fails'),
                gate('AND', 'Gust or maneuver load exceeds the restraint rating', [
                    be('Severe turbulence encounter', 0, { probability: 1e-3 }),
                    be('Restraint rating margin exceeded at that load', 0, { probability: 1e-4 }),
                ]),
            ], { allocatedDAL: 'A' })),
        });

        page('pg-ac-fc11', 'PASA · FC-11 misleading attitude or airspeed', {
            treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: [1011],
            root: seal(gate('OR', 'Crew acts on false primary data', [
                xfer('pg-avi-mislead', 'Erroneous data displayed without annunciation'),
            ], { allocatedDAL: 'A' })),
        });

        // ====================================================================
        // ZONAL SAFETY ANALYSIS — the physical aircraft
        // ====================================================================
        const zsaData = [
            { internalId: id(), zoneId: 'Z-NOSE', desc: 'Nose radome and forward avionics bay', equip: 'ADC 1/2/3, radar, air-data plumbing, nose door lock sensors', severity: 'Catastrophic', interference: 'Air-data plumbing runs adjacent to nose door lock sensing harnesses', mitigation: 'Segregated routing; drip shields over the LRU rack', housedFunctions: ['SF-08', 'SF-19'] },
            { internalId: id(), zoneId: 'Z-NZDR', desc: 'Nose door hinge, latch and lock bay', equip: 'Latch actuators, lock members, lock proximity sensors, door seals', severity: 'Catastrophic', interference: 'Both indication channels pass through the same hinge-line penetration', mitigation: 'Split the penetration; see CMA-006 — currently an open finding', housedFunctions: ['SF-18', 'SF-19'] },
            { internalId: id(), zoneId: 'Z-FDCK', desc: 'Raised flight deck above the hold', equip: 'Displays, FCC 1/2, crew oxygen bottles, flight-deck ECS pack', severity: 'Catastrophic', interference: 'Flight-deck pressure boundary shares structure with the hold ceiling', mitigation: 'Independent supply and relief; boundary integrity substantiated separately', housedFunctions: ['SF-08', 'SF-17'] },
            { internalId: id(), zoneId: 'Z-HOLD-F', desc: 'Cargo hold, forward third', equip: 'Restraint stations 1–6, hold fire detection loop A', severity: 'Catastrophic', interference: 'Payload item overhangs restraint stations under longitudinal load', mitigation: 'Dual load paths per station; tension monitoring', housedFunctions: ['SF-14', 'SF-23'] },
            { internalId: id(), zoneId: 'Z-HOLD-M', desc: 'Cargo hold, center third', equip: 'Restraint stations 7–12, hold fire detection loop B', severity: 'Catastrophic', interference: 'Wing carry-through penetrations cross the hold envelope', mitigation: 'Sealed penetrations qualified to the hold pressure schedule', housedFunctions: ['SF-14', 'SF-16'] },
            { internalId: id(), zoneId: 'Z-HOLD-A', desc: 'Cargo hold, aft third', equip: 'Restraint stations 13–18, aft equipment rack', severity: 'Catastrophic', interference: 'Aft CG sensitivity with a single full-length item', mitigation: 'Loading procedure constrains station selection', housedFunctions: ['SF-14', 'SF-15'] },
            { internalId: id(), zoneId: 'Z-CWB', desc: 'Center wing box and fuel gallery', equip: 'Tank outlets, crossfeed valve, vent lines, hydraulic system A/B runs', severity: 'Catastrophic', interference: 'Two hydraulic systems and the fuel gallery converge at the wing root', mitigation: 'Separation outside the rotor-burst planes; see PRA-001 and CMA-004', housedFunctions: ['SF-11', 'SF-21'] },
            { internalId: id(), zoneId: 'Z-NAC1', desc: 'Nacelle 1 — left outboard', equip: 'Engine, generator 1, fire loop, feed line', severity: 'Catastrophic', interference: 'Rotor-burst plane crosses the left wing leading edge', mitigation: 'Feed and hydraulic separation outside the ±15° burst plane', housedFunctions: ['SF-04', 'SF-23'] },
            { internalId: id(), zoneId: 'Z-NAC2', desc: 'Nacelle 2 — left inboard', equip: 'Engine, generator 2, fire loop, feed line', severity: 'Catastrophic', interference: 'Burst plane crosses the center wing box and the fuel gallery', mitigation: 'Shielding of the gallery; retention requirement in PRA-001', housedFunctions: ['SF-04', 'SF-23'] },
            { internalId: id(), zoneId: 'Z-NAC3', desc: 'Nacelle 3 — right inboard', equip: 'Engine, generator 3, fire loop, feed line', severity: 'Catastrophic', interference: 'Mirror of Z-NAC2', mitigation: 'As Z-NAC2', housedFunctions: ['SF-04', 'SF-23'] },
            { internalId: id(), zoneId: 'Z-NAC4', desc: 'Nacelle 4 — right outboard', equip: 'Engine, generator 4, fire loop, feed line', severity: 'Catastrophic', interference: 'Mirror of Z-NAC1', mitigation: 'As Z-NAC1', housedFunctions: ['SF-04', 'SF-23'] },
            { internalId: id(), zoneId: 'Z-MLGW', desc: 'Main landing gear bays', equip: 'Four main bogies, twenty tires, brake units, hydraulic A/B brake lines', severity: 'Catastrophic', interference: 'Both brake supply lines share the wheel-well run', mitigation: 'Separated by 400 mm with a firewall between; residual carried in CMA-003', housedFunctions: ['SF-06', 'SF-12', 'SF-22'] },
            { internalId: id(), zoneId: 'Z-NLGW', desc: 'Nose landing gear bay', equip: 'Nose gear, steering actuator, taxi lights', severity: 'Hazardous', interference: 'Steering hydraulics adjacent to nose door actuation lines', mitigation: 'Separate routing trays', housedFunctions: ['SF-07', 'SF-12'] },
            { internalId: id(), zoneId: 'Z-EMP', desc: 'Empennage — twin fins and horizontal stabiliser', equip: 'Rudder actuators (both fins), elevator actuators, position sensors', severity: 'Catastrophic', interference: 'Both rudder control runs pass through the horizontal stabiliser torque box', mitigation: 'Opposite-side routing within the box; see CMA-005', housedFunctions: ['SF-01', 'SF-03'] },
            { internalId: id(), zoneId: 'Z-AFTE', desc: 'Aft equipment bay', equip: 'APU, APU generator, hydraulic system C reservoir', severity: 'Hazardous', interference: 'APU fire zone adjacent to hydraulic system C', mitigation: 'Firewall and dedicated detection loop', housedFunctions: ['SF-20', 'SF-21'] },
        ];

        // ====================================================================
        // PARTICULAR RISKS — including the ones unique to this aircraft
        // ====================================================================
        // Eight more zones, so the ZSA covers the AIRCRAFT rather than the
        // interesting parts of it. Pylons, the APU bay, the belly fairing and
        // the tail cone were the gaps: each carries flight-critical content or
        // an energy source, and a zonal analysis that skips them is not a zonal
        // analysis — it is a survey of the zones somebody already worried about.
        zsaData.push(
            { internalId: id(), zoneId: 'Z-PYL1', desc: 'Pylon 1 — left outboard', equip: 'Engine 1 fuel shut-off, fire bottle line, engine control harness, bleed duct', severity: 'Catastrophic', interference: 'Fuel shut-off and fire-extinguishing lines share the pylon spine with the engine control harness', mitigation: 'Fire-rated shroud over the fuel line; harness routed on the opposite face of the spine', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-PYL2', desc: 'Pylon 2 — left inboard', equip: 'Engine 2 fuel shut-off, fire bottle line, engine control harness, bleed duct', severity: 'Catastrophic', interference: 'Inboard pylons sit inside the rotor-burst plane of the adjacent engine', mitigation: 'Burst-plane segregation applied to the hydraulic and control runs; see CMA-004', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-PYL3', desc: 'Pylon 3 — right inboard', equip: 'Engine 3 fuel shut-off, fire bottle line, engine control harness, bleed duct', severity: 'Catastrophic', interference: 'Inboard pylons sit inside the rotor-burst plane of the adjacent engine', mitigation: 'Burst-plane segregation applied to the hydraulic and control runs; see CMA-004', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-PYL4', desc: 'Pylon 4 — right outboard', equip: 'Engine 4 fuel shut-off, fire bottle line, engine control harness, bleed duct', severity: 'Catastrophic', interference: 'Fuel shut-off and fire-extinguishing lines share the pylon spine with the engine control harness', mitigation: 'Fire-rated shroud over the fuel line; harness routed on the opposite face of the spine', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-APU', desc: 'APU bay, aft fuselage', equip: 'APU, APU generator, fuel feed, fire loop, oil system', severity: 'Hazardous', interference: 'A rotating high-energy device and its fuel feed inside the pressure vessel envelope', mitigation: 'Fireproof enclosure with overboard drainage; APU rotor plane cleared of the aft equipment bay', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-BELLY', desc: 'Belly fairing and keel beam runs', equip: 'Hydraulic system B and C runs, EWIS trunk, waste and potable lines', severity: 'Catastrophic', interference: 'Two hydraulic systems and the EWIS trunk share the keel beam over a long continuous run', mitigation: 'Separation to be substantiated against REQ 2132 — currently the open item behind CMA-004', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-TCONE', desc: 'Tail cone aft of the pressure bulkhead', equip: 'Rudder actuation runs, aft EWIS, static ports, APU exhaust', severity: 'Catastrophic', interference: 'Both fin actuation runs converge before entering the fins', mitigation: 'Convergence length limited and shielded; the twin-fin independence claim depends on it', housedFunctions: [] },
            { internalId: id(), zoneId: 'Z-CREW', desc: 'Crew rest and forward galley', equip: 'Galley power, crew oxygen distribution, cabin lithium battery packs', severity: 'Hazardous', interference: 'Lithium packs sit adjacent to the crew oxygen distribution run', mitigation: 'Thermal-runaway containment per the battery installation standard; oxygen run rerouted outboard', housedFunctions: [] }
        );

        const praData = [
            { internalId: id(), praId: 'PRA-001', threat: 'Uncontained engine rotor burst', desc: 'High-energy debris across four rotor-burst planes rather than two', systems: 'Propulsion, Fuel System, Hydraulic Power System, Electrical Power System', csfl: 'An inboard burst plane crosses the center wing box where the fuel gallery and two hydraulic systems converge', mitigation: 'Feed and hydraulic separation outside the ±15° burst plane; gallery shielding; retention requirement carried forward', affectedZones: ['Z-NAC1', 'Z-NAC2', 'Z-NAC3', 'Z-NAC4', 'Z-CWB'] },
            { internalId: id(), praId: 'PRA-002', threat: 'Debris ingestion and impact from a semi-prepared surface', desc: 'Stones, dust and organic debris thrown by twenty tires on graded dirt', systems: 'Propulsion, Landing Gear & Braking, Ice Protection System', csfl: 'Simultaneous damage to more than two powerplants during a single take-off roll', mitigation: 'High-wing podded installation raises the intakes; debris deflectors; strip specification limits loose material', affectedZones: ['Z-NAC1', 'Z-NAC2', 'Z-NAC3', 'Z-NAC4', 'Z-MLGW'] },
            { internalId: id(), praId: 'PRA-003', threat: 'Tire burst', desc: 'Burst of one of twenty tires at high energy on an unpaved surface', systems: 'Landing Gear & Braking, Hydraulic Power System, Fuel System', csfl: 'Tire debris severing both brake supply lines in the wheel well', mitigation: 'Line separation and shielding in the burst zone; see CMA-003', affectedZones: ['Z-MLGW'] },
            { internalId: id(), praId: 'PRA-004', threat: 'Payload shift or release', desc: 'A 72.6 t item moving within a 105 m hold', systems: 'Cargo Handling & Restraint, Flight Control System', csfl: 'Longitudinal movement takes the center of gravity outside the envelope and overloads the hold floor', mitigation: 'Dual load paths per station; tension monitoring; loading procedure constraints', affectedZones: ['Z-HOLD-F', 'Z-HOLD-M', 'Z-HOLD-A'] },
            { internalId: id(), praId: 'PRA-005', threat: 'Nose door in-flight opening', desc: 'Loss of a door that is both pressure boundary and primary structure', systems: 'Nose Cargo Door, Environmental Control & Pressurization', csfl: 'Latch, lock and indication defeated by a single hinge-line event', mitigation: 'Separate latch and lock mechanisms; two independent lock sensing channels; take-off configuration inhibit', affectedZones: ['Z-NZDR', 'Z-NOSE'] },
            { internalId: id(), praId: 'PRA-006', threat: 'Bird strike', desc: 'Impact on the nose, the leading edges and four intakes', systems: 'Propulsion, Avionics & Display, Flight Control System', csfl: 'A flocking-bird encounter affecting more than two powerplants on approach', mitigation: 'Intake separation across the span; nose structure qualified to the applicable Part 25 threat', affectedZones: ['Z-NOSE', 'Z-NAC1', 'Z-NAC2', 'Z-NAC3', 'Z-NAC4', 'Z-EMP'] },
            { internalId: id(), praId: 'PRA-007', threat: 'Lightning strike', desc: 'Attachment across an 80 m span and a 109 m fuselage', systems: 'Electrical Power System, Avionics & Display, Fuel System', csfl: 'Attachment at a composite wing joint adjacent to a fuel tank boundary', mitigation: 'Bonding and lightning protection at the aluminum-to-composite joints; fuel tank ignition prevention', affectedZones: ['Z-CWB', 'Z-EMP', 'Z-NOSE'] },
            { internalId: id(), praId: 'PRA-008', threat: 'Hold fire', desc: 'Fire in a 105 m compartment with a single-item load', systems: 'Fire Protection, Cargo Handling & Restraint', csfl: 'Detection delay across the hold length exceeds the time to diversion', mitigation: 'Dual detection loops per hold third; compartment classification and diversion planning', affectedZones: ['Z-HOLD-F', 'Z-HOLD-M', 'Z-HOLD-A'] },
            { internalId: id(), praId: 'PRA-009', threat: 'Hold decompression', desc: 'Rapid loss of the low-differential hold pressure', systems: 'Environmental Control & Pressurization, Cargo Handling & Restraint', csfl: 'Decompression loads on the flight-deck floor, which is the boundary between two pressure schedules', mitigation: 'Blow-out panels; flight-deck boundary qualified for the differential collapse case', affectedZones: ['Z-FDCK', 'Z-HOLD-F'] },
            { internalId: id(), praId: 'PRA-010', threat: 'Hail and severe turbulence', desc: 'Gust response of a very large, lightly loaded airframe at Mach 0.6', systems: 'Flight Control System, Cargo Handling & Restraint', csfl: 'Gust load exceeding the restraint rating with a single long item', mitigation: 'Turbulence penetration procedure; restraint rating margin substantiated against the gust spectrum', affectedZones: ['Z-HOLD-M', 'Z-EMP'] },
            { internalId: id(), praId: 'PRA-011', threat: 'Brownout and dust ingestion on landing', desc: 'Loss of visual reference and abrasive ingestion on a dry graded strip', systems: 'Avionics & Display, Propulsion', csfl: 'Loss of visual reference at the flare with no approach lighting available', mitigation: 'Independent position confirmation; crew procedure for a dust-limited approach', affectedZones: ['Z-NOSE', 'Z-NAC1', 'Z-NAC4'] },
            { internalId: id(), praId: 'PRA-012', threat: 'Wheel-well fire after a rejected take-off', desc: 'Brake energy on an unpaved surface with limited cooling airflow', systems: 'Landing Gear & Braking, Fire Protection, Hydraulic Power System', csfl: 'Fire in a wheel well containing both brake hydraulic supplies', mitigation: 'Brake energy limits and cooling schedule; wheel-well detection', affectedZones: ['Z-MLGW'] },
        ];

        // The remaining ARP4761A App L.1.3 risks, now that the catalogue offers
        // them. A four-engine freighter with a pressurised hold, a high-energy
        // energy store in the crew rest and an APU has every one of these; their
        // absence from the earlier revision was not a judgement that they did
        // not apply, it was that nothing proposed them.
        praData.push(
            { internalId: id(), praId: 'PRA-013', threat: 'Fuel tank or fuel line leakage', desc: 'Escape of fuel from a tank boundary, coupling or transfer line into an adjacent zone.', systems: 'Fuel System, Electrical Power System, Propulsion', csfl: 'Flammable fluid reaching a compartment whose ignition sources and drainage were never assessed against it', mitigation: 'Flammable-fluid leakage zones declared and drained; ignition sources kept out of the envelope; keel-beam runs shrouded where they pass the gallery', affectedZones: ['Z-CWB', 'Z-BELLY', 'Z-PYL1', 'Z-PYL2', 'Z-PYL3', 'Z-PYL4'] },
            { internalId: id(), praId: 'PRA-014', threat: 'Battery leakage, fire or thermal runaway', desc: 'A cell vents or enters self-sustaining thermal runaway, propagating through the pack and releasing gas at pressure.', systems: 'Electrical Power System, Crew Oxygen', csfl: 'Fire adjacent to the crew oxygen distribution run, with an event that carries its own oxidiser', mitigation: 'Pack-level non-propagation demonstrated; overboard venting with the vent path assessed as a zone; oxygen run rerouted outboard', affectedZones: ['Z-CREW', 'Z-AFTE'] },
            { internalId: id(), praId: 'PRA-015', threat: 'Ram air turbine burst or uncommanded deployment', desc: 'Blade or hub liberation from the deployed RAT, or deployment at a speed the deployed configuration is not cleared for.', systems: 'Electrical Power System, Hydraulic Power System', csfl: 'Debris through the aft fuselage, or a structural load case at an uncleared speed', mitigation: 'Deployed-RAT debris envelope applied to the surrounding zone; uplock shown single-failure and vibration tolerant; deployed-configuration speed limitation published', affectedZones: ['Z-BELLY', 'Z-AFTE'] },
            { internalId: id(), praId: 'PRA-016', threat: 'High-pressure duct rupture', desc: 'Failure of a bleed duct releasing gas at engine delivery temperature and pressure into the surrounding compartment.', systems: 'Environmental Control & Pressurization, Ice Protection System, Propulsion', csfl: 'Jet impingement and sustained heating on equipment and wiring qualified for a far lower environment', mitigation: 'Compartment relief sized for the burst case; impingement envelope cleared of flight-critical runs; overheat detection independent of the ruptured duct', affectedZones: ['Z-PYL1', 'Z-PYL2', 'Z-PYL3', 'Z-PYL4', 'Z-CWB', 'Z-AFTE'] },
            { internalId: id(), praId: 'PRA-017', threat: 'Wheel flange or hub fragment release', desc: 'Liberation of a metallic wheel flange or hub fragment on a trajectory set by the wheel plane, distinct from tire burst and tread flail.', systems: 'Landing Gear & Braking, Hydraulic Power System', csfl: 'Gear bay contents and both brake supplies inside a single wheel plane', mitigation: 'Wheel-plane fragment envelope applied alongside the tire-burst envelope; redundant pairs kept out of a single plane; fuse-plug behavior demonstrated', affectedZones: ['Z-MLGW', 'Z-NLGW'] },
            { internalId: id(), praId: 'PRA-018', threat: 'Hazardous chemical container rupture', desc: 'Rupture or leakage of a pressurized or hazardous-fluid container carried in the type design or as cargo.', systems: 'Crew Oxygen, Fire Protection, Cargo Handling & Restraint', csfl: 'A chemical and pressure environment in a compartment assessed for neither, with occupant exposure governing', mitigation: 'Every pressurized container in the type design identified and its release assessed into the containing compartment; dangerous-goods loading limits published', affectedZones: ['Z-FDCK', 'Z-CREW', 'Z-HOLD-F', 'Z-HOLD-M', 'Z-HOLD-A'] },
            { internalId: id(), praId: 'PRA-019', threat: 'Pressure bulkhead rupture', desc: 'Failure of the pressure boundary between the pressurized hold and the unpressurised tail cone.', systems: 'Environmental Control & Pressurization, Flight Control System', csfl: 'Decompression plus a differential load case on surrounding structure and on the fin actuation runs crossing the boundary', mitigation: 'Boundary demonstrated against the rupture case; actuation runs shown to survive the release path; floor and partition venting sized for the compartment differential', affectedZones: ['Z-TCONE', 'Z-HOLD-A'] }
        );

        // ====================================================================
        // COMMON-MODE ANALYSIS — the independence claims, examined
        // ====================================================================
        const cmaData = [
            { internalId: id(), cmaId: 'CMA-001', subject: 'Elevator actuation lane dissimilarity', claim: 'Lanes A and B fail independently (option-1 claim on the pitch AND gate).', modes: ['design-error', 'manufacturing'], linkedGateIds: ['pg-fcs-pitch:' + pElevAnd.id], findings: 'Different suppliers and technologies assumed. A common installation torque procedure would defeat the claim.', mitigation: 'Separate installation task cards; β = 5% residual commonality retained in the quantitative model.', status: 'Closed — Accepted', scope: 'system', owningSystemId: 'sys-fcs' },
            { internalId: id(), cmaId: 'CMA-002', subject: 'Four-engine independence', claim: 'No single event takes more than two powerplants.', modes: ['maintenance-error', 'environmental', 'design-error'], linkedGateIds: [], findings: 'The dominant threats are a common maintenance error across a line-maintenance visit and debris ingestion on a semi-prepared strip, which is a genuinely common cause across all four intakes.', mitigation: 'Staggered maintenance intervals across engine positions; strip specification limits loose material; PRA-002 carries the residual.', status: 'Open', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-003', subject: 'Brake supply independence', claim: 'Hydraulic systems A and B brake supplies fail independently.', modes: ['zonal', 'environmental'], linkedGateIds: ['pg-ldg-brakes:' + brkA.id], findings: 'Both runs share the main wheel well, which is also the tire-burst zone (PRA-003) and the wheel-well fire zone (PRA-012).', mitigation: '400 mm separation with an intervening firewall; residual commonality retained.', status: 'Closed — Accepted', scope: 'system', owningSystemId: 'sys-ldg' },
            { internalId: id(), cmaId: 'CMA-004', subject: 'Hydraulic system separation at the wing root', claim: 'Systems A and B are independent.', modes: ['zonal'], linkedGateIds: [], findings: 'Both converge in Z-CWB alongside the fuel gallery, inside an inboard rotor-burst plane.', mitigation: 'Routing revised outside the burst plane; requirement 2132 raised and open.', status: 'Open', scope: 'system', owningSystemId: 'sys-hyd' },
            { internalId: id(), cmaId: 'CMA-005', subject: 'Twin-fin rudder independence', claim: 'Left and right rudder actuation fail independently.', modes: ['zonal', 'design-error'], linkedGateIds: ['pg-fcs-yaw:' + pRudL.id], findings: 'Both control runs pass through the horizontal stabiliser torque box, which is a single structural element joining the two fins.', mitigation: 'Opposite-side routing within the box; structural failure of the box is treated as a separate structural case, not a systems independence claim.', status: 'Closed — Accepted', scope: 'system', owningSystemId: 'sys-fcs' },
            { internalId: id(), cmaId: 'CMA-006', subject: 'Nose door lock indication independence', claim: 'Indication channels 1 and 2 fail independently.', modes: ['zonal', 'installation'], linkedGateIds: ['pg-nzd-indication:' + nzdLock.id], findings: 'Both channels are assumed to pass through the same hinge-line penetration, which defeats the claim outright. This is the most consequential open finding in the model.', mitigation: 'Split the penetration and separate the harness routes; until then the FC-25 budget is not met.', status: 'Open', scope: 'system', owningSystemId: 'sys-nzd' },
            { internalId: id(), cmaId: 'CMA-007', subject: 'Electrical generation independence', claim: 'Four engine-driven generators fail independently.', modes: ['design-error', 'maintenance-error'], linkedGateIds: [], findings: 'Identical generator part numbers across four positions create a design-error common mode.', mitigation: 'Dissimilar control units; staggered overhaul; β = 3% retained.', status: 'Closed — Accepted', scope: 'system', owningSystemId: 'sys-eps' },
            { internalId: id(), cmaId: 'CMA-008', subject: 'Air-data channel independence', claim: 'Three air-data channels fail independently in the erroneous sense.', modes: ['environmental', 'design-error'], linkedGateIds: ['pg-avi-mislead:' + pFccBoth.id], findings: 'Common icing of multiple pitot sources is a recognized environmental common mode; probe heating independence is the mitigation.', mitigation: 'Independently powered and monitored heaters per probe (requirement 2171).', status: 'Closed — Accepted', scope: 'system', owningSystemId: 'sys-avi' },
        ];

        // ---- routing and shared resources -----------------------------------
        const routingData = [
            { internalId: 3301, routingId: 'RT-001', name: 'Brake hydraulic lines A/B', kind: 'HV', desc: 'Dual brake supply, wheel well to brake units.', routesThroughZones: ['Z-MLGW'], carriesFunctions: ['SF-06'], carriesItems: ['LRU-LDG-02', 'LRU-LDG-03'] },
            { internalId: 3302, routingId: 'RT-002', name: 'Fuel feed gallery', kind: 'HV', desc: 'Tank outlets to the four engine feed splits.', routesThroughZones: ['Z-CWB'], carriesFunctions: ['SF-11'], carriesItems: [] },
            { internalId: 3303, routingId: 'RT-003', name: 'Nose door lock sensing harness', kind: 'LV', desc: 'Lock member sensors to the flight deck, both channels.', routesThroughZones: ['Z-NZDR', 'Z-NOSE'], carriesFunctions: ['SF-19'], carriesItems: ['LRU-NZD-03', 'LRU-NZD-04'] },
            { internalId: 3304, routingId: 'RT-004', name: 'Rudder control runs', kind: 'LV', desc: 'FCC to both fin rudder actuators through the stabiliser torque box.', routesThroughZones: ['Z-EMP'], carriesFunctions: ['SF-03'], carriesItems: ['LRU-FCS-05', 'LRU-FCS-06'] },
            { internalId: 3305, routingId: 'RT-005', name: 'Restraint tension monitoring loop', kind: 'LV', desc: 'Restraint station sensors to the cargo control panel.', routesThroughZones: ['Z-HOLD-F', 'Z-HOLD-M', 'Z-HOLD-A'], carriesFunctions: ['SF-14'], carriesItems: ['LRU-CRG-02'] },
            { internalId: 3306, routingId: 'RT-006', name: 'Hydraulic systems A and B wing-root run', kind: 'HV', desc: 'Wing root to fuselage, both systems.', routesThroughZones: ['Z-CWB'], carriesFunctions: ['SF-21'], carriesItems: [] },
        ];
        const resourcesData = [
            { internalId: id(), resId: 'RES-01', name: '115 VAC electrical power', type: 'Electrical', providedBy: ['sys-eps'], consumedBy: [], consumedBySystems: ['sys-fcs', 'sys-avi', 'sys-ips', 'sys-fue', 'sys-ldg', 'sys-crg', 'sys-nzd', 'sys-ecs', 'sys-fpr', 'sys-afs', 'sys-hlf', 'sys-com', 'sys-lgt', 'sys-rec', 'sys-stw', 'sys-saw', 'sys-wsh', 'sys-wws'] },
            { internalId: id(), resId: 'RES-02', name: 'Hydraulic pressure, system A', type: 'Hydraulic', providedBy: ['sys-hyd-a'], consumedBy: [], consumedBySystems: ['sys-fcs', 'sys-ldg', 'sys-nzd', 'sys-hlf'] },
            { internalId: id(), resId: 'RES-03', name: 'Hydraulic pressure, system B', type: 'Hydraulic', providedBy: ['sys-hyd-b'], consumedBy: [], consumedBySystems: ['sys-fcs', 'sys-ldg', 'sys-hlf'] },
            { internalId: id(), resId: 'RES-04', name: 'Hydraulic pressure, system C', type: 'Hydraulic', providedBy: ['sys-hyd-c'], consumedBy: [], consumedBySystems: ['sys-fcs'] },
            { internalId: id(), resId: 'RES-05', name: 'Fuel feed', type: 'Fuel', providedBy: ['sys-fue'], consumedBy: [], consumedBySystems: ['sys-prp'] },
            { internalId: id(), resId: 'RES-06', name: 'Engine bleed air', type: 'Pneumatic', providedBy: ['sys-prp', 'sys-apu'], consumedBy: [], consumedBySystems: ['sys-ecs', 'sys-ips'] },
        ];

        // ---- items / LRUs ----------------------------------------------------
        const item = (itemId, name, type, dal, daType, sysId, desc, traces) => ({
            internalId: id(), itemId, name, type, dal, daType, owningSystemId: sysId, description: desc,
            traceIds: traces || [],
        });
        const item2 = (itemId, name, type, dal, daType, sysId, desc, traces) => ({
            internalId: id2(), itemId, name, type, dal, daType, owningSystemId: sysId, description: desc,
            traceIds: traces || [],
        });
        const itemsData = [
            item('LRU-FCS-01', 'Elevator actuation lane A', 'Electromechanical', 'A', 'Hardware', 'sys-fcs', 'Supplier A, left elevator.', ['SF-01']),
            item('LRU-FCS-02', 'Elevator actuation lane B', 'Electromechanical', 'A', 'Hardware', 'sys-fcs', 'Supplier B, right elevator (dissimilar).', ['SF-01']),
            item('LRU-FCS-03', 'Flight control computer 1', 'Computing', 'A', 'Software', 'sys-fcs', 'Command/monitor FCC.', ['SF-01', 'SF-02', 'SF-03']),
            item('LRU-FCS-04', 'Flight control computer 2', 'Computing', 'A', 'Software', 'sys-fcs', 'Dissimilar second FCC.', ['SF-01', 'SF-02', 'SF-03']),
            item('LRU-FCS-05', 'Left fin rudder actuator', 'Electromechanical', 'A', 'Hardware', 'sys-fcs', 'Left vertical fin.', ['SF-03']),
            item('LRU-FCS-06', 'Right fin rudder actuator', 'Electromechanical', 'A', 'Hardware', 'sys-fcs', 'Right vertical fin.', ['SF-03']),
            item('LRU-PRP-01', 'Engine 1 (left outboard)', 'Propulsion', 'A', 'Hardware', 'sys-prp1', 'Existing certified turbofan, model not disclosed.', ['SF-04']),
            item('LRU-PRP-02', 'Engine 2 (left inboard)', 'Propulsion', 'A', 'Hardware', 'sys-prp2', 'As LRU-PRP-01.', ['SF-04']),
            item('LRU-PRP-03', 'Engine 3 (right inboard)', 'Propulsion', 'A', 'Hardware', 'sys-prp3', 'As LRU-PRP-01.', ['SF-04']),
            item('LRU-PRP-04', 'Engine 4 (right outboard)', 'Propulsion', 'A', 'Hardware', 'sys-prp4', 'As LRU-PRP-01.', ['SF-04']),
            item('LRU-EPS-01', 'Generator 1', 'Electrical', 'A', 'Hardware', 'sys-eps', 'Engine-driven generator, position 1.', ['SF-20']),
            item('LRU-EPS-02', 'Generator 2', 'Electrical', 'A', 'Hardware', 'sys-eps', 'Position 2.', ['SF-20']),
            item('LRU-EPS-03', 'Generator 3', 'Electrical', 'A', 'Hardware', 'sys-eps', 'Position 3.', ['SF-20']),
            item('LRU-EPS-04', 'Generator 4', 'Electrical', 'A', 'Hardware', 'sys-eps', 'Position 4.', ['SF-20']),
            item('LRU-EPS-05', 'APU generator', 'Electrical', 'B', 'Hardware', 'sys-eps', 'Aft equipment bay.', ['SF-20']),
            item('LRU-EPS-06', 'Main battery', 'Electrical', 'A', 'Hardware', 'sys-eps', 'Essential bus lane.', ['SF-20']),
            item('LRU-HYD-01', 'Hydraulic pump, system A', 'Hydraulic', 'A', 'Hardware', 'sys-hyd-a', 'Engine 2 driven.', ['SF-21']),
            item('LRU-HYD-02', 'Hydraulic pump, system B', 'Hydraulic', 'A', 'Hardware', 'sys-hyd-b', 'Engine 3 driven.', ['SF-21']),
            item('LRU-HYD-03', 'Hydraulic pump, system C', 'Hydraulic', 'A', 'Hardware', 'sys-hyd-c', 'Electrically driven, aft bay.', ['SF-21']),
            item('LRU-FUE-01', 'Fuel boost pump, tank group 1', 'Fluid', 'B', 'Hardware', 'sys-fue', 'Feeds engine 1.', ['SF-11']),
            item('LRU-FUE-02', 'Crossfeed valve', 'Fluid', 'B', 'Hardware', 'sys-fue', 'Normally closed.', ['SF-11']),
            item('LRU-LDG-01', 'Main bogie assembly', 'Structural', 'A', 'Hardware', 'sys-ldg', 'Four bogies, twenty tires total.', ['SF-12', 'SF-22']),
            item('LRU-LDG-02', 'Brake control unit A', 'Electromechanical', 'A', 'Hardware', 'sys-ldg', 'Hydraulic system A supply.', ['SF-06']),
            item('LRU-LDG-03', 'Brake control unit B', 'Electromechanical', 'A', 'Hardware', 'sys-ldg', 'Hydraulic system B supply.', ['SF-06']),
            item('LRU-LDG-04', 'Nose-wheel steering actuator', 'Electromechanical', 'B', 'Hardware', 'sys-ldg', 'Semi-prepared surface duty cycle.', ['SF-07']),
            item('LRU-AVI-01', 'Primary flight display 1', 'Display', 'A', 'Software', 'sys-avi', 'Captain side.', ['SF-08']),
            item('LRU-AVI-02', 'Air data computer 1', 'Computing', 'A', 'Software', 'sys-avi', 'Channel 1 of three.', ['SF-08']),
            item('LRU-AVI-03', 'Air data computer 2', 'Computing', 'A', 'Software', 'sys-avi', 'Channel 2 of three.', ['SF-08']),
            item('LRU-AVI-04', 'Air data computer 3', 'Computing', 'A', 'Software', 'sys-avi', 'Channel 3 of three, dissimilar.', ['SF-08']),
            item('LRU-CRG-01', 'Restraint station assembly', 'Structural', 'A', 'Hardware', 'sys-crg', 'Eighteen stations, dual load path each.', ['SF-14']),
            item('LRU-CRG-02', 'Restraint tension monitor', 'Sensing', 'A', 'Software', 'sys-crg', 'Per-station tension sensing.', ['SF-14']),
            item('LRU-NZD-01', 'Nose door latch actuator', 'Electromechanical', 'A', 'Hardware', 'sys-nzd', 'Drives the latch mechanism only.', ['SF-18']),
            item('LRU-NZD-02', 'Nose door lock actuator', 'Electromechanical', 'A', 'Hardware', 'sys-nzd', 'Independent of the latch actuator.', ['SF-18']),
            item('LRU-NZD-03', 'Lock proximity sensor, channel 1', 'Sensing', 'A', 'Hardware', 'sys-nzd', 'Senses the lock member directly.', ['SF-19']),
            item('LRU-NZD-04', 'Lock proximity sensor, channel 2', 'Sensing', 'A', 'Hardware', 'sys-nzd', 'Independent channel.', ['SF-19']),
            item('LRU-ECS-01', 'Hold pressure control unit', 'Computing', 'B', 'Software', 'sys-ecs', 'Low-differential schedule.', ['SF-16']),
            item('LRU-ECS-02', 'Hold relief valve', 'Pneumatic', 'A', 'Hardware', 'sys-ecs', 'Mechanical relief, independent of control.', ['SF-16']),
            item('LRU-ECS-03', 'Flight-deck pack', 'Pneumatic', 'A', 'Hardware', 'sys-ecs', 'Independent of the hold supply.', ['SF-17']),
            item('LRU-OXY-01', 'Crew oxygen bottle', 'Pneumatic', 'A', 'Hardware', 'sys-oxy', 'Flight-deck installation.', ['SF-17']),
            item('LRU-IPS-01', 'Pitot probe heater, channel 1', 'Electrical', 'A', 'Hardware', 'sys-ips', 'Independently powered and monitored.', ['SF-10']),
            item('LRU-FPR-01', 'Nacelle fire detection loop', 'Sensing', 'A', 'Hardware', 'sys-fpr', 'Dual loop per nacelle.', ['SF-23']),
            // 17 Oct 2026: the units the PSSA trees reach at their lowest level (fuel feed, reversers, lift dump, brake
            // reserve, CG confirmation), so each basic event names the item that realizes it
            item('FUEL-BP-2', 'Fuel boost pump, tank group 2', 'Fluid', 'B', 'Hardware', 'sys-fue', 'Feeds engine 2.', ['SF-11']),
            item('FUEL-BP-3', 'Fuel boost pump, tank group 3', 'Fluid', 'B', 'Hardware', 'sys-fue', 'Feeds engine 3.', ['SF-11']),
            item('FUEL-BP-4', 'Fuel boost pump, tank group 4', 'Fluid', 'B', 'Hardware', 'sys-fue', 'Feeds engine 4.', ['SF-11']),
            item('TRV-ACT-1', 'Thrust reverser actuation, engine 1', 'Electromechanical', 'A', 'Hardware', 'sys-prp1', 'Hydraulic reverser actuators and locks.', ['SF-06']),
            item('TRV-ACT-2', 'Thrust reverser actuation, engine 2', 'Electromechanical', 'A', 'Hardware', 'sys-prp2', 'As engine 1.', ['SF-06']),
            item('TRV-ACT-3', 'Thrust reverser actuation, engine 3', 'Electromechanical', 'A', 'Hardware', 'sys-prp3', 'As engine 1.', ['SF-06']),
            item('TRV-ACT-4', 'Thrust reverser actuation, engine 4', 'Electromechanical', 'A', 'Hardware', 'sys-prp4', 'As engine 1.', ['SF-06']),
            item('FCS-ACT-SPL-L', 'Left spoiler actuators', 'Electromechanical', 'B', 'Hardware', 'sys-fcs', 'Lift dump and roll assist, left wing.', ['SF-06']),
            item('FCS-ACT-SPL-R', 'Right spoiler actuators', 'Electromechanical', 'B', 'Hardware', 'sys-fcs', 'Lift dump and roll assist, right wing.', ['SF-06']),
            item('LDG-ACC', 'Brake accumulator', 'Hydraulic', 'A', 'Hardware', 'sys-ldg', 'Reserve for six full brake applications.', ['SF-06']),
            item('CRG-WBC', 'Weight and balance computer', 'Computing', 'A', 'Software', 'sys-crg', 'Independent CG confirmation from the station load cells.', ['SF-15']),
            item('LRU-FPR-02', 'Hold fire detection loop', 'Sensing', 'A', 'Hardware', 'sys-fpr', 'Dual loop per hold third.', ['SF-23']),
            // 23 Nov 2026: the units of the ten added systems, and every control and display on the flight deck (the human factors steps
            // 6 and 8 ask the four 25.1302 questions and reach and view for each one)
            item2('LRU-AFS-01', 'Autopilot channel 1', 'Computing', 'A', 'Software', 'sys-afs', 'Command channel, monitored by channel 2.', ['SF-24']),
            item2('LRU-AFS-02', 'Autopilot channel 2', 'Computing', 'A', 'Software', 'sys-afs', 'Monitor channel, dissimilar software.', ['SF-24']),
            item2('LRU-AFS-03', 'Autothrust servo, quad', 'Electromechanical', 'B', 'Hardware', 'sys-afs', 'Drives the four thrust levers.', ['SF-24']),
            item2('LRU-HLF-01', 'Flap power drive unit', 'Hydraulic', 'A', 'Hardware', 'sys-hlf', 'Hydraulic systems A and B.', ['SF-25']),
            item2('LRU-HLF-02', 'Slat power drive unit', 'Hydraulic', 'A', 'Hardware', 'sys-hlf', 'Hydraulic systems A and B.', ['SF-25']),
            item2('LRU-HLF-03', 'Wing tip asymmetry brake, left', 'Electromechanical', 'A', 'Hardware', 'sys-hlf', 'Stops both surface sets on asymmetry.', ['SF-25']),
            item2('LRU-HLF-04', 'Wing tip asymmetry brake, right', 'Electromechanical', 'A', 'Hardware', 'sys-hlf', 'As the left brake.', ['SF-25']),
            item2('LRU-HLF-05', 'High-lift electronic unit', 'Computing', 'A', 'Software', 'sys-hlf', 'Two lanes; asymmetry and position monitoring.', ['SF-25']),
            item2('LRU-APU-01', 'APU', 'Propulsion', 'C', 'Hardware', 'sys-apu', 'Aft fuselage, starts up to 35,000 ft.', ['SF-26']),
            item2('LRU-APU-02', 'APU bleed shutoff valve', 'Pneumatic', 'B', 'Hardware', 'sys-apu', 'Closes on an oil seal failure indication.', ['SF-26']),
            item2('LRU-COM-01', 'VHF radio 1', 'Communication', 'C', 'Hardware', 'sys-com', 'Voice and datalink.', ['SF-27']),
            item2('LRU-COM-02', 'VHF radio 2', 'Communication', 'C', 'Hardware', 'sys-com', 'Voice.', ['SF-27']),
            item2('LRU-COM-03', 'HF radio', 'Communication', 'C', 'Hardware', 'sys-com', 'Remote routes.', ['SF-27']),
            item2('LRU-LGT-01', 'Landing light, left', 'Electrical', 'C', 'Hardware', 'sys-lgt', 'Left bus.', ['SF-28']),
            item2('LRU-LGT-02', 'Landing light, right', 'Electrical', 'C', 'Hardware', 'sys-lgt', 'Right bus.', ['SF-28']),
            item2('LRU-LGT-03', 'Emergency lighting battery pack', 'Electrical', 'D', 'Hardware', 'sys-lgt', 'Self-contained.', ['SF-29']),
            item2('LRU-WWS-01', 'Waste tank and shroud', 'Fluid', 'D', 'Hardware', 'sys-wws', 'Double-walled lines above the avionics bay.', ['SF-30']),
            item2('LRU-REC-01', 'Combined voice and data recorder', 'Recording', 'D', 'Hardware', 'sys-rec', 'Crash-protected, aft fuselage.', ['SF-31']),
            item2('LRU-STW-01', 'Angle-of-attack vane, left', 'Sensing', 'A', 'Hardware', 'sys-stw', 'Channel 1.', ['SF-32']),
            item2('LRU-STW-02', 'Angle-of-attack vane, right', 'Sensing', 'A', 'Hardware', 'sys-stw', 'Channel 2.', ['SF-32']),
            item2('LRU-STW-03', 'Stall protection computer', 'Computing', 'A', 'Software', 'sys-stw', 'Two channels; the pusher fires only on agreement.', ['SF-32']),
            item2('LRU-STW-04', 'Stick pusher actuator', 'Electromechanical', 'A', 'Hardware', 'sys-stw', 'Acts on both side sticks.', ['SF-32']),
            item2('LRU-SAW-01', 'Terrain awareness and warning computer', 'Computing', 'C', 'Software', 'sys-saw', 'With the strip database.', ['SF-33']),
            item2('LRU-SAW-02', 'Traffic collision avoidance computer', 'Computing', 'B', 'Software', 'sys-saw', 'With two Mode S transponders.', ['SF-33']),
            item2('LRU-WSH-01', 'Windshield heat controller, left', 'Electrical', 'B', 'Hardware', 'sys-wsh', 'Left bus.', ['SF-34']),
            item2('LRU-WSH-02', 'Windshield heat controller, right', 'Electrical', 'B', 'Hardware', 'sys-wsh', 'Right bus.', ['SF-34']),
            item2('LRU-ECS-04', 'Avionics cooling fan pair', 'Pneumatic', 'B', 'Hardware', 'sys-ecs', 'Two fans, either sufficient.', ['SF-35']),
            item2('LRU-FUE-03', 'Fuel quantity computer', 'Computing', 'B', 'Software', 'sys-fue', 'Capacitance probes, cross-checked against fuel used.', ['SF-36']),
            item2('FD-D01', 'Primary flight display 2', 'Display', 'A', 'Hardware', 'sys-avi', 'First officer side.', ['SF-08']),
            item2('FD-D02', 'Navigation display, captain', 'Display', 'B', 'Hardware', 'sys-avi', 'Map, weather and traffic.', ['SF-13', 'SF-33']),
            item2('FD-D03', 'Navigation display, first officer', 'Display', 'B', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-13', 'SF-33']),
            item2('FD-D04', 'Engine indication and crew alerting display', 'Display', 'A', 'Hardware', 'sys-avi', 'Engines, alerts and synoptics.', ['SF-04', 'SF-05', 'SF-09']),
            item2('FD-D05', 'Lower center multifunction display', 'Display', 'B', 'Hardware', 'sys-avi', 'Systems synoptics and checklists.', ['SF-09', 'SF-20', 'SF-21']),
            item2('FD-D06', 'Standby flight display', 'Display', 'A', 'Hardware', 'sys-avi', 'Independent attitude, airspeed and altitude.', ['SF-08']),
            item2('FD-D07', 'Head-up display, captain', 'Display', 'B', 'Hardware', 'sys-avi', 'Approach guidance to the strip.', ['SF-08', 'SF-13']),
            item2('FD-D08', 'Head-up display, first officer', 'Display', 'B', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-08', 'SF-13']),
            item2('FD-D09', 'Cargo control panel display', 'Display', 'A', 'Hardware', 'sys-crg', 'Restraint tension at every station.', ['SF-14']),
            item2('FD-D10', 'Weight and balance display', 'Display', 'A', 'Hardware', 'sys-crg', 'Center of gravity from the station load cells.', ['SF-15']),
            item2('FD-D11', 'Nose door status display', 'Display', 'A', 'Hardware', 'sys-nzd', 'Closed, latched and locked, both channels.', ['SF-18', 'SF-19']),
            item2('FD-D12', 'Fuel quantity indicator', 'Display', 'B', 'Hardware', 'sys-fue', 'Each tank group and the total.', ['SF-36']),
            item2('FD-D13', 'Flap and slat position indicator', 'Display', 'B', 'Hardware', 'sys-hlf', 'Both surface sets, left and right.', ['SF-25']),
            item2('FD-D14', 'Electronic flight bag, captain', 'Display', 'C', 'Hardware', 'sys-avi', 'Charts, strip data and performance.', ['SF-13']),
            item2('FD-D15', 'Electronic flight bag, first officer', 'Display', 'C', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-13']),
            item2('FD-D16', 'Master warning light, captain', 'Display', 'A', 'Hardware', 'sys-avi', 'Red, with the aural warning.', ['SF-09']),
            item2('FD-D17', 'Master warning light, first officer', 'Display', 'A', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-09']),
            item2('FD-D18', 'Master caution light, captain', 'Display', 'B', 'Hardware', 'sys-avi', 'Amber.', ['SF-09']),
            item2('FD-D19', 'Master caution light, first officer', 'Display', 'B', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-09']),
            item2('FD-C01', 'Side stick, captain', 'Control', 'A', 'Hardware', 'sys-fcs', 'Pitch and roll command; pusher acts on it.', ['SF-01', 'SF-02', 'SF-32']),
            item2('FD-C02', 'Side stick, first officer', 'Control', 'A', 'Hardware', 'sys-fcs', 'As the captain side.', ['SF-01', 'SF-02', 'SF-32']),
            item2('FD-C03', 'Rudder pedals, captain', 'Control', 'A', 'Hardware', 'sys-fcs', 'Yaw, and toe brakes.', ['SF-03', 'SF-06']),
            item2('FD-C04', 'Rudder pedals, first officer', 'Control', 'A', 'Hardware', 'sys-fcs', 'As the captain side.', ['SF-03', 'SF-06']),
            item2('FD-C05', 'Thrust levers', 'Control', 'A', 'Hardware', 'sys-prp', 'Four levers, driven by the autothrust servo.', ['SF-04', 'SF-24']),
            item2('FD-C06', 'Thrust reverser levers', 'Control', 'A', 'Hardware', 'sys-prp', 'On the thrust levers.', ['SF-06']),
            item2('FD-C07', 'Flap and slat selector lever', 'Control', 'A', 'Hardware', 'sys-hlf', 'Five positions.', ['SF-25']),
            item2('FD-C08', 'Speed brake and lift dump lever', 'Control', 'B', 'Hardware', 'sys-fcs', 'Armed for landing.', ['SF-06']),
            item2('FD-C09', 'Landing gear selector lever', 'Control', 'A', 'Hardware', 'sys-ldg', 'Up and down.', ['SF-12']),
            item2('FD-C10', 'Alternate gear extension switch', 'Control', 'A', 'Hardware', 'sys-ldg', 'Free-fall release.', ['SF-12']),
            item2('FD-C11', 'Parking brake lever', 'Control', 'B', 'Hardware', 'sys-ldg', 'Center pedestal.', ['SF-06']),
            item2('FD-C12', 'Nose-wheel steering tiller', 'Control', 'B', 'Hardware', 'sys-ldg', 'Captain side.', ['SF-07']),
            item2('FD-C13', 'Autopilot flight director control panel', 'Control', 'B', 'Hardware', 'sys-afs', 'Modes, targets and engagement.', ['SF-24']),
            item2('FD-C14', 'Multifunction control display unit, captain', 'Control', 'B', 'Hardware', 'sys-avi', 'Flight plan and performance entry.', ['SF-13']),
            item2('FD-C15', 'Multifunction control display unit, first officer', 'Control', 'B', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-13']),
            item2('FD-C16', 'Cursor control device, captain', 'Control', 'B', 'Hardware', 'sys-avi', 'Display interaction.', ['SF-08', 'SF-13']),
            item2('FD-C17', 'Cursor control device, first officer', 'Control', 'B', 'Hardware', 'sys-avi', 'As the captain side.', ['SF-08', 'SF-13']),
            item2('FD-C18', 'Fuel control panel', 'Control', 'B', 'Hardware', 'sys-fue', 'Pumps, crossfeed and transfer.', ['SF-11']),
            item2('FD-C19', 'Electrical control panel', 'Control', 'B', 'Hardware', 'sys-eps', 'Generators, buses and battery.', ['SF-20']),
            item2('FD-C20', 'Hydraulic control panel', 'Control', 'B', 'Hardware', 'sys-hyd', 'Pumps and isolation.', ['SF-21']),
            item2('FD-C21', 'Pressurization control panel', 'Control', 'B', 'Hardware', 'sys-ecs', 'Hold and flight deck schedules, avionics cooling.', ['SF-16', 'SF-17', 'SF-35']),
            item2('FD-C22', 'Ice protection control panel', 'Control', 'B', 'Hardware', 'sys-ips', 'Wing, tail and probe heat.', ['SF-10']),
            item2('FD-C23', 'Fire handles and extinguisher switches', 'Control', 'A', 'Hardware', 'sys-fpr', 'One handle per engine, APU and hold.', ['SF-23']),
            item2('FD-C24', 'Nose door control panel', 'Control', 'A', 'Hardware', 'sys-nzd', 'Open, close, latch and lock.', ['SF-18']),
            item2('FD-C25', 'Lighting control panel', 'Control', 'C', 'Hardware', 'sys-lgt', 'Exterior, flight deck and emergency lights.', ['SF-28', 'SF-29']),
            item2('FD-C26', 'Audio control panel, captain', 'Control', 'C', 'Hardware', 'sys-com', 'Radios and interphone.', ['SF-27']),
            item2('FD-C27', 'Audio control panel, first officer', 'Control', 'C', 'Hardware', 'sys-com', 'As the captain side.', ['SF-27']),
            item2('FD-C28', 'Oxygen mask and regulator, captain', 'Control', 'A', 'Hardware', 'sys-oxy', 'Quick-donning.', ['SF-17']),
            item2('FD-C29', 'Oxygen mask and regulator, first officer', 'Control', 'A', 'Hardware', 'sys-oxy', 'Quick-donning.', ['SF-17']),
            item2('FD-C30', 'Terrain and traffic control panel', 'Control', 'C', 'Hardware', 'sys-saw', 'Modes, test and inhibit.', ['SF-33']),
            item2('FD-C31', 'Stall protection cutout switches', 'Control', 'A', 'Hardware', 'sys-stw', 'Shaker and pusher, one per channel.', ['SF-32']),
            item2('FD-C32', 'Windshield heat and wiper controls', 'Control', 'B', 'Hardware', 'sys-wsh', 'Heat and wiper speed, each side.', ['SF-34']),
            item2('FD-C33', 'APU control panel', 'Control', 'C', 'Hardware', 'sys-apu', 'Start, bleed and generator.', ['SF-26']),
        ];

        // 25 Dec 2026: a failure rate for the dispatch prediction for each unit. This aircraft is invented, so every one is
        // marked as assumed: a round number for the kind of part, not data.
        const RATE_BY_KIND = { Computing: 2e-5, Electromechanical: 3e-5, Propulsion: 1e-4, Electrical: 3e-5, Hydraulic: 4e-5, Fluid: 2e-5, Structural: 1e-6, Display: 2e-5, Sensing: 1e-5, Pneumatic: 2e-5, Communication: 2e-5, Recording: 1e-5, Control: 5e-6 };
        itemsData.forEach(i => { if (RATE_BY_KIND[i.type]) { i.rate = RATE_BY_KIND[i.type]; i.rateSource = { kind: 'judgment', ref: 'Assumed for this demo aircraft, by kind of part', date: '2026-12-25' }; } });

        // ---- basic events to the items that realize them (17 Oct 2026) --------
        // Every basic event that is an equipment failure names its item (realizedByItemId), so a reader of the trees
        // (Sys Lab's independence check, the EWIS lane, the CMA) can follow a gate to the units under it. Events that are
        // not one unit failing keep none: a crew action, the weather, a structural load path, a common-cause event
        // already stated as one.
        const REALIZED = {
            'Elevator actuation lane A fails': 'LRU-FCS-01', 'Elevator actuation lane B fails': 'LRU-FCS-02',
            'Left fin rudder actuation lost': 'LRU-FCS-05', 'Right fin rudder actuation lost': 'LRU-FCS-06',
            'Engine 1 mechanical failure': 'LRU-PRP-01', 'Engine 2 mechanical failure': 'LRU-PRP-02', 'Engine 3 mechanical failure': 'LRU-PRP-03', 'Engine 4 mechanical failure': 'LRU-PRP-04',
            'Engine 1 fuel feed lost': 'LRU-FUE-01', 'Engine 2 fuel feed lost': 'FUEL-BP-2', 'Engine 3 fuel feed lost': 'FUEL-BP-3', 'Engine 4 fuel feed lost': 'FUEL-BP-4',
            'Engine 1 shutdown (left outboard)': 'LRU-PRP-01', 'Engine 2 shutdown (left inboard)': 'LRU-PRP-02', 'Engine 3 shutdown (right inboard)': 'LRU-PRP-03', 'Engine 4 shutdown (right outboard)': 'LRU-PRP-04',
            'Generator 1 fails': 'LRU-EPS-01', 'Generator 2 fails': 'LRU-EPS-02', 'Generator 3 fails': 'LRU-EPS-03', 'Generator 4 fails': 'LRU-EPS-04',
            'APU generator unavailable': 'LRU-EPS-05', 'Battery lane depleted or failed': 'LRU-EPS-06',
            'System A lost': 'LRU-HYD-01', 'System B lost': 'LRU-HYD-02', 'System C lost': 'LRU-HYD-03',
            'Brake supply from hydraulic system A lost': 'LRU-HYD-01', 'Brake supply from hydraulic system B lost': 'LRU-HYD-02', 'Accumulator reserve unavailable': 'LDG-ACC',
            'Tension monitoring absent or ignored': 'LRU-CRG-02', 'No independent CG confirmation available': 'CRG-WBC',
            'Latch mechanism fails or is not engaged': 'LRU-NZD-01', 'Lock mechanism fails or is not engaged': 'LRU-NZD-02', 'Lock not fully engaged': 'LRU-NZD-02',
            'Indication channel 1 erroneous': 'LRU-NZD-03', 'Indication channel 2 erroneous': 'LRU-NZD-04',
            'Crew oxygen unavailable': 'LRU-OXY-01', 'Restraint rating margin exceeded at that load': 'LRU-CRG-01',
            'Engine 1 reverser actuation fails': 'TRV-ACT-1', 'Engine 2 reverser actuation fails': 'TRV-ACT-2', 'Engine 3 reverser actuation fails': 'TRV-ACT-3', 'Engine 4 reverser actuation fails': 'TRV-ACT-4',
            'Left spoiler actuators fail': 'FCS-ACT-SPL-L', 'Right spoiler actuators fail': 'FCS-ACT-SPL-R',
        };
        {
            const iidOf = new Map(itemsData.map(i => [i.itemId, i.internalId]));
            const link = n => { if (!n) return; if (n.type === 'basic' && REALIZED[n.name]) { const iid = iidOf.get(REALIZED[n.name]); if (iid == null) throw new Error('HL-1: no item ' + REALIZED[n.name]); n.realizedByItemId = iid; } (n.children || []).forEach(link); };
            pages.forEach(p => link(p.root));
        }

        // ---- FMEA ------------------------------------------------------------
        const fmeaRow = (fid, sysId, part, mode, local, end, det, sev, rate, beId, comp) => ({
            internalId: id(), fmeaType: 'piece-part', scope: 'system', owningSystemId: sysId,
            fmeaId: fid, part, mode, localEffect: local, nextEffect: '', endEffect: end, detection: det,
            severity: sev, compensating: comp || '', remarks: '', beId: beId || 0, parentLibKey: '',
            rate, time: 3.0, prob: -Math.expm1(-rate * 3.0),
        });
        // A common-mode analysis is only complete when every independence claim
        // the model makes has a row against it. The MAC model now states those
        // claims explicitly, so the gaps became visible: the four-engine claim
        // had one row, the min-2-of-3 hydraulic claim had one, and the
        // single-member clauses had none at all — which is the wrong way round,
        // because a single-member clause is a claim that nothing else is needed.
        cmaData.push(
            { internalId: id(), cmaId: 'CMA-009', subject: 'Powerplant unit independence (min 2 of 4)', claim: 'The four powerplants fail independently, so the min-2-of-4 configuration holds.', modes: ['zonal', 'maintenance', 'manufacturing'], linkedGateIds: [], findings: 'All four are the same type from the same production lot, serviced on the same visit by the same crew, and the inboard pair sits inside the outboard pair\u2019s rotor-burst plane.', mitigation: 'Staggered maintenance across the wing; burst-plane segregation applied to the fuel and control runs; a manufacturing-lot commonality factor retained in the quantitative model.', status: 'Mitigated', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-010', subject: 'Hydraulic system independence (min 2 of 3)', claim: 'Systems A, B and C fail independently, so any two carry flight-control actuation.', modes: ['zonal'], linkedGateIds: [], findings: 'B and C share the keel beam over a long continuous run in Z-BELLY, which exceeds the 3 m separation limit in requirement 2132.', mitigation: 'Routing revision proposed; until it is applied the min-2-of-3 claim is not substantiated for a keel-beam event.', status: 'Open', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-011', subject: 'Thrust asymmetry annunciation independence', claim: 'The asymmetry annunciation is independent of the powerplant control that causes the asymmetry.', modes: ['design-error'], linkedGateIds: [], findings: 'Annunciation is derived from the same engine control channel that commands thrust, so a channel error can produce an asymmetry and suppress its own annunciation.', mitigation: 'Cross-channel comparison against the opposite-side engine proposed; the min-3-of-4 asymmetry clause is unsubstantiated until it is in.', status: 'Open', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-012', subject: 'Single-member configuration claims', claim: 'Where a MAC clause names one system, no further redundancy is required for the protected function.', modes: ['zonal'], linkedGateIds: [], findings: 'Twelve clauses are single-member. Each is a claim that a single zonal event taking that system is acceptable, and the spatial model currently returns twenty-eight such paths to a Catastrophic condition.', mitigation: 'Each path to be dispositioned individually on the zonal desk with a signed engineering basis, or the architecture revised. Four are signed; the rest are open.', status: 'Open', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-013', subject: 'Bleed-duct routing against redundant channels', claim: 'A high-pressure duct rupture does not defeat any redundant pair.', modes: ['zonal', 'thermal'], linkedGateIds: [], findings: 'The impingement envelope from the inboard pylon ducts has not yet been applied to the hydraulic runs in Z-CWB.', mitigation: 'Impingement analysis raised against PRA-016; overheat detection independent of the ruptured duct required.', status: 'Open', scope: 'aircraft', owningSystemId: '' },
            { internalId: id(), cmaId: 'CMA-014', subject: 'Maintenance-error commonality across the nose-door latch set', claim: 'A maintenance error does not affect more than one latch.', modes: ['maintenance'], linkedGateIds: [], findings: 'All four latches are rigged in one task by one technician against one datum.', mitigation: 'Independent post-rig verification by a second technician, and a lock-state check at the first pressurization.', status: 'Mitigated', scope: 'system', owningSystemId: 'sys-nzd' }
        );

        // FUNCTIONAL FMEA (Table J1) — the lane this programme actually COMMITTED
        // to in Program Planning (ffmea on, ppfmea off). Until 5 Aug these rows
        // could not exist: _pruneFmeaToPerSystem deleted every hand-authored
        // functional row on load, so the committed lane sat empty while the
        // uncommitted type survived. Top-down, function-level, traced to the
        // aircraft sub-function; the aircraft-scope rows carry no owning system
        // BY DESIGN (_readFmeaForm sets '' outside system scope).
        const ffmeaRow = (fid, scope, owner, funcSubId, funcMode, phase, local, next, end, det, sev, fcId, comp) => ({
            internalId: id(), fmeaType: 'functional', scope, owningSystemId: owner,
            fmeaId: fid, funcSubId, funcMode, phase,
            localEffect: local, nextEffect: next, endEffect: end,
            detection: det, severity: sev, linkedFcId: fcId || '', compensating: comp, remarks: ''
        });
        const fmeaData = [
            ffmeaRow('FMF-01', 'aircraft', '', 'SF-01', 'Loss of function', 'Cruise', 'No pitch attitude control output', 'Flight path cannot be arrested in pitch', 'FC-01 — loss of the aircraft', 'Crew recognition; miscompare annunciation', 'Catastrophic', '1001', 'Dual dissimilar lanes; see pg-fcs-pitch'),
            ffmeaRow('FMF-02', 'aircraft', '', 'SF-14', 'Loss of function', 'Cruise', 'Payload restraint released', 'Payload shifts under maneuver load', 'FC-17 — loss of the aircraft from CG departure', 'None in flight — loading-time verification only', 'Catastrophic', '1017', 'Dual load path per restraint station'),
            ffmeaRow('FMF-03', 'aircraft', '', 'SF-18', 'Inadvertent operation', 'Cruise', 'Nose door unlock commanded without crew action', 'Door relies on the secondary latch alone', 'FC-23 — forward pressure boundary at risk', 'Lock-state annunciation; ET-001 barriers', 'Catastrophic', '1023', 'Command inhibited above 40 kt; two arming conditions'),
            ffmeaRow('FMF-04', 'aircraft', '', 'SF-15', 'Erroneous operation', 'Standing', 'Weight and balance computed wrong and accepted', 'CG outside the certified envelope at rotation', 'FC-19 — departure from controlled flight', 'Independent CG confirmation NOT AVAILABLE — see pg-crg-cg', 'Catastrophic', '1019', 'Procedural cross-check only; the open finding'),
            ffmeaRow('FMF-05', 'sys-eps', 'sys-eps', 'SF-20', 'Loss of function', 'Cruise', 'All generation channels off line', 'Essential bus on battery only', 'FC-26 case if not restored', 'Bus voltage monitors; mkv-generation models the restoration', 'Catastrophic', '1026', 'APU start restores the essential bus in flight'),
            ffmeaRow('FMF-06', 'sys-fcs', 'sys-fcs', 'SF-06', 'Degraded function', 'Landing', 'Lift dump deploys on one wing only', 'Asymmetric deceleration on a semi-prepared strip', 'Directional excursion risk on rollout', 'Surface position disagree annunciation', 'Hazardous', '1008', 'Auto-restow on asymmetry detection'),
            fmeaRow('FM-FCS-01', 'sys-fcs', 'Elevator lane A actuator', 'Jam (mechanical seizure)', 'Lane A output frozen', 'Loss of lane A pitch authority', 'Miscompare monitor plus surface position', 'Hazardous', 8e-6, pElevA.id, 'Lane B carries full authority'),
            fmeaRow('FM-FCS-02', 'sys-fcs', 'Elevator lane A actuator', 'Hardover (runaway output)', 'Uncommanded surface deflection', 'Erroneous pitch response', 'Miscompare monitor within 0.5 s', 'Hazardous', 4e-6, pElevA.id, 'Monitor disengages the faulty lane'),
            fmeaRow('FM-FCS-03', 'sys-fcs', 'Left fin rudder actuator', 'Loss of output', 'Left rudder inoperative', 'Reduced directional authority', 'Surface position disagree', 'Major', 9e-6, pRudL.id, 'Right rudder sufficient for the engine-out case'),
            fmeaRow('FM-PRP-01', 'sys-prp', 'Engine 1', 'In-flight shutdown', 'Thrust lost on position 1', 'Asymmetric thrust', 'Engine parameters and asymmetry annunciation', 'Major', 1.2e-5, 0, 'Three engines remain'),
            fmeaRow('FM-PRP-02', 'sys-prp', 'Engine 1 fan', 'Uncontained rotor burst', 'Debris across the burst plane', 'Potential damage to adjacent systems', 'Vibration and parameter excursion', 'Hazardous', 1e-7, 0, 'Separation of critical runs outside the burst plane'),
            fmeaRow('FM-EPS-01', 'sys-eps', 'Generator 1', 'Loss of output', 'Bus 1 unpowered', 'Load shed to remaining generators', 'Bus voltage monitor', 'Minor', 2e-5, 0, 'Three generators plus APU remain'),
            fmeaRow('FM-EPS-02', 'sys-eps', 'Generator control unit', 'Over-voltage regulation failure', 'Bus over-voltage', 'Equipment damage across the bus', 'Independent voltage monitor', 'Hazardous', 6e-6, 0, 'Independent monitor trips the bus'),
            fmeaRow('FM-HYD-01', 'sys-hyd', 'Hydraulic pump, system A', 'Loss of output pressure', 'System A depressurized', 'Reduced actuation redundancy', 'Pressure and quantity indication', 'Major', 3e-5, 0, 'Systems B and C remain'),
            fmeaRow('FM-FUE-01', 'sys-fue', 'Boost pump, tank group 1', 'Loss of output', 'Feed pressure lost to engine 1', 'Engine 1 shutdown if suction feed insufficient', 'Fuel pressure low annunciation', 'Major', 1.8e-5, 0, 'Crossfeed available'),
            fmeaRow('FM-FUE-02', 'sys-fue', 'Crossfeed valve', 'Fails open undetected', 'Tanks interconnected', 'Common feed path defeats the independence claim', 'Valve position indication', 'Hazardous', 5e-6, 0, 'Position indication is a dispatch check'),
            fmeaRow('FM-LDG-01', 'sys-ldg', 'Brake control unit A', 'Loss of braking on the A side', 'Half the brake units inoperative', 'Extended stopping distance', 'Brake pressure indication', 'Hazardous', 2.6e-5, brkA.id, 'B side plus accumulator reserve'),
            fmeaRow('FM-LDG-02', 'sys-ldg', 'Main tire', 'Burst on the semi-prepared strip', 'Debris in the wheel well', 'Possible damage to brake supply lines', 'Tire pressure monitoring', 'Major', 4e-5, 0, 'Nineteen tires remain; line separation'),
            fmeaRow('FM-LDG-03', 'sys-ldg', 'Bogie attachment fitting', 'Fatigue crack from soft-field loading', 'Reduced structural margin', 'Gear structural failure if undetected', 'Scheduled inspection derived from the fatigue spectrum', 'Catastrophic', 2e-7, 0, 'Damage-tolerance inspection program'),
            fmeaRow('FM-AVI-01', 'sys-avi', 'Air data computer 1', 'Erroneous output within range', 'Channel 1 disagrees', 'Potential misleading data if two channels agree in error', 'Three-way voting monitor', 'Catastrophic', 7e-6, 0, 'Third channel votes out the faulty pair'),
            fmeaRow('FM-CRG-01', 'sys-crg', 'Restraint station, primary path', 'Fitting failure under load', 'Primary path released at one station', 'Load transferred to the secondary path', 'Tension monitoring', 'Hazardous', 1.5e-5, rstA.id, 'Dual load path per station'),
            fmeaRow('FM-CRG-02', 'sys-crg', 'Restraint tension monitor', 'Loss of indication', 'Station tension not shown', 'Progressive slippage undetected', 'Built-in test at loading', 'Hazardous', 9e-6, 0, 'Loading procedure includes a manual check'),
            fmeaRow('FM-NZD-01', 'sys-nzd', 'Nose door lock actuator', 'Fails to drive the lock members', 'Door latched but not locked', 'Door may open in flight', 'Lock proximity sensing, two channels', 'Catastrophic', 2.2e-5, nzdLock.id, 'Take-off configuration inhibit'),
            fmeaRow('FM-NZD-02', 'sys-nzd', 'Lock proximity sensor, channel 1', 'Erroneous locked indication', 'Channel 1 reports locked when it is not', 'False locked indication if channel 2 agrees', 'Channel disagree annunciation', 'Catastrophic', 1.8e-5, 0, 'Second independent channel'),
            fmeaRow('FM-ECS-01', 'sys-ecs', 'Hold relief valve', 'Fails closed', 'Relief path unavailable', 'Hold over-pressure if control also fails', 'Differential pressure indication', 'Catastrophic', 8e-6, 0, 'Second independent relief device'),
            fmeaRow('FM-ECS-02', 'sys-ecs', 'Flight-deck pack', 'Loss of supply', 'Flight-deck pressurization lost', 'Crew on oxygen; descent required', 'Cabin altitude warning', 'Hazardous', 1.4e-5, 0, 'Crew oxygen for the descent'),
            fmeaRow('FM-OXY-01', 'sys-oxy', 'Crew oxygen bottle', 'Slow leak', 'Quantity reducing', 'Insufficient oxygen for the descent if undetected', 'Continuous quantity indication', 'Catastrophic', 6e-6, 0, 'Dispatch quantity check'),
            fmeaRow('FM-IPS-01', 'sys-ips', 'Pitot probe heater, channel 1', 'Loss of heating', 'Probe 1 exposed to icing', 'Erroneous air data from that probe', 'Heater current monitor', 'Hazardous', 1.1e-5, 0, 'Independent heaters on the other probes'),
            fmeaRow('FM-FPR-01', 'sys-fpr', 'Hold fire detection loop', 'Loss of one loop', 'Single-loop detection remaining', 'Delayed detection across a 105 m hold', 'Loop continuity monitor', 'Hazardous', 1.3e-5, 0, 'Second loop per hold third'),
            fmeaRow('FM-EWS-01', 'sys-ews', 'Wiring bundle, hinge-line penetration', 'Chafe leading to a short', 'Both lock indication channels affected', 'Loss or corruption of lock indication', 'Insulation resistance check at inspection', 'Catastrophic', 3e-6, 0, 'Open finding CMA-006 — penetration to be split'),
        ];

        // ====================================================================
        // RELIABILITY, AVAILABILITY, MAINTAINABILITY
        // Intervals reflect an aircraft that lands on dirt: tyres, brakes and
        // gear structure dominate, which is not true of a paved-runway freighter.
        // ====================================================================
        const _ram = {
            tasks: [
                { id: 'RAM-001', name: 'Main tire replacement (semi-prepared duty)', itemId: 'LRU-LDG-01', beRef: '', activeRepair: 3.0, logistics: 24, admin: 4, interval: 250, demonstrated: null, by: '' },
                { id: 'RAM-002', name: 'Brake unit overhaul', itemId: 'LRU-LDG-02', beRef: '', activeRepair: 6.0, logistics: 48, admin: 6, interval: 1200, demonstrated: null, by: '' },
                { id: 'RAM-003', name: 'Bogie attachment fitting inspection', itemId: 'LRU-LDG-01', beRef: '', activeRepair: 12.0, logistics: 72, admin: 8, interval: 600, demonstrated: null, by: '' },
                { id: 'RAM-004', name: 'Nose door lock rigging and lock-sensor check', itemId: 'LRU-NZD-02', beRef: '', activeRepair: 4.0, logistics: 24, admin: 4, interval: 400, demonstrated: null, by: '' },
                { id: 'RAM-005', name: 'Restraint station proof load check', itemId: 'LRU-CRG-01', beRef: '', activeRepair: 8.0, logistics: 36, admin: 6, interval: 800, demonstrated: null, by: '' },
                { id: 'RAM-006', name: 'Elevator lane actuator replacement', itemId: 'LRU-FCS-01', beRef: '', activeRepair: 5.0, logistics: 96, admin: 8, interval: null, demonstrated: null, by: '' },
                { id: 'RAM-007', name: 'Generator brush inspection', itemId: 'LRU-EPS-01', beRef: '', activeRepair: 1.5, logistics: 12, admin: 2, interval: 1000, demonstrated: null, by: '' },
                { id: 'RAM-008', name: 'Air data computer bench check', itemId: 'LRU-AVI-02', beRef: '', activeRepair: 1.0, logistics: 36, admin: 4, interval: null, demonstrated: null, by: '' },
                { id: 'RAM-009', name: 'Crew oxygen quantity check', itemId: 'LRU-OXY-01', beRef: '', activeRepair: 0.3, logistics: 4, admin: 1, interval: 50, demonstrated: null, by: '' },
                { id: 'RAM-010', name: 'Hold fire loop continuity test', itemId: 'LRU-FPR-02', beRef: '', activeRepair: 2.0, logistics: 8, admin: 2, interval: 300, demonstrated: null, by: '' },
            ],
            spares: [], alloc: [], msg3: [],
        };
        const _relAnalytics = { fracas: [], weibull: [], growth: [] };
        const _rbdMc = { models: [], runs: [] };
        const _swrel = { items: [] };
        const _sneak = { paths: [] };
        const _msg3x = { zones: [], tasks: [] };
        const _lcc = { items: [] };
        const _relFw = { items: [] };
        const _ramSettings = { annualFH: 900, fleetSize: 4, targetAvailability: 0.85 };
        const _interfaces = [];
        const _threadLinks = [];
        const _problemReports = [];   // populated with the programme state, below

        // ====================================================================
        // HUMAN FACTORS — the loading crew and a two-pilot flight deck
        // ====================================================================
        const _hfAssumptions = [
            { asmId: 'ASM-HF-001', text: 'The loading crew verifies restraint tension at every station before the nose door is closed.', state: 'Assumed', valStrategy: 'Task analysis and observed loading trial.', valArtifact: '', verArtifact: '', origin: 'HF', routeTo: 'Ops — loading procedure',
              type: 'Human Factors', hf: { direction: 'prevention', responsePhase: 'Standing', crewmember: 'Loadmaster', taskTimeS: 900, taskTimeBasis: 'Assumed', coActivation: [], channels: ['visual', 'motor', 'cognitive'] } },
            { asmId: 'ASM-HF-002', text: 'The flight crew confirms nose door lock state from two independent indications before take-off.', state: 'Assumed', valStrategy: 'Procedure design and simulator validation.', valArtifact: '', verArtifact: '', origin: 'HF', routeTo: 'Ops — checklist',
              type: 'Human Factors', hf: { direction: 'prevention', responsePhase: 'Taxi', crewmember: 'PM', taskTimeS: 15, taskTimeBasis: 'Assumed', coActivation: [], channels: ['visual', 'cognitive'] } },
            { asmId: 'ASM-HF-003', text: 'The flight crew detects and responds to a thrust asymmetry on a four-engine aircraft within 2 seconds during take-off.', state: 'Assumed', valStrategy: 'Simulator campaign; four-engine asymmetry is harder to identify than a twin.', valArtifact: '', verArtifact: '', origin: 'HF', routeTo: 'Ops — AFM procedure',
              type: 'Human Factors', hf: { direction: 'recovery', responsePhase: 'Takeoff', crewmember: 'PF', taskTimeS: 2, taskTimeBasis: 'Assumed', coActivation: [], channels: ['visual', 'vestibular', 'motor'] } },
            { asmId: 'ASM-HF-004', text: 'The flight crew maintains the centreline on a dust-limited approach to an unlit strip without external visual cues below 100 ft.', state: 'Assumed', valStrategy: 'Simulator campaign with a brownout model; may drive a requirement for additional guidance.', valArtifact: '', verArtifact: '', origin: 'HF', routeTo: 'Ops — procedures',
              type: 'Human Factors', hf: { direction: 'recovery', responsePhase: 'Landing', crewmember: 'PF', taskTimeS: 8, taskTimeBasis: 'Assumed', coActivation: [], channels: ['visual', 'cognitive', 'motor'] } },
            { asmId: 'ASM-HF-005', text: 'The load sheet for a single-item payload is independently checked by a second person before departure.', state: 'Assumed', valStrategy: 'Procedure design; this is the only barrier to FC-19 until REQ-AC-008 is implemented.', valArtifact: '', verArtifact: '', origin: 'HF', routeTo: 'Ops — loading procedure',
              type: 'Human Factors', hf: { direction: 'prevention', responsePhase: 'Standing', crewmember: 'Loadmaster', taskTimeS: 600, taskTimeBasis: 'Assumed', coActivation: [], channels: ['visual', 'cognitive'] } },
        ];
        Array.prototype.push.apply(acAssumptionsData, _hfAssumptions);

        // ====================================================================
        // PROJECT CONFIGURATION
        // ====================================================================
        const projectConfig = {
            regulation: 'part-25', part23Class: '', missionDuration: 3.0, override: false,
            piQ: 1, piE: 1,

            // A Markov model where a single λ genuinely cannot answer: electrical
            // generation on a four-engine aircraft is REPAIRABLE IN FLIGHT. A
            // tripped generator control unit can be reset and the channel
            // restored, and the APU can be started to carry the essential bus.
            // Those are transitions BACK toward the healthy state, and a fault
            // tree has no way to express one — which is the whole reason this
            // lane exists rather than being a more detailed OR gate.
            markovModels: [{
                id: 'mkv-generation',
                name: 'Electrical generation — four channels with in-flight restoration',
                states: [
                    { name: 'Four generators on line', isFailed: false },
                    { name: 'Three generators on line', isFailed: false },
                    { name: 'Two generators on line', isFailed: false },
                    { name: 'APU carrying the essential bus', isFailed: false },
                    { name: 'No generation', isFailed: true }
                ],
                transitions: [
                    { from: 'Four generators on line',        to: 'Three generators on line',      rate: 1.6e-4 },
                    { from: 'Three generators on line',       to: 'Two generators on line',        rate: 1.2e-4 },
                    { from: 'Two generators on line',         to: 'APU carrying the essential bus', rate: 8.0e-5 },
                    { from: 'APU carrying the essential bus', to: 'No generation',                 rate: 3.0e-5 },
                    { from: 'Three generators on line',       to: 'Four generators on line',       rate: 5.0e-3 },
                    { from: 'Two generators on line',         to: 'Three generators on line',      rate: 5.0e-3 },
                    { from: 'APU carrying the essential bus', to: 'Two generators on line',        rate: 1.0e-3 }
                ]
            }],
            libraryStandard: 'MIL-HDBK-217F', libraryEnv: 'AIC', libraryQuality: 'B2',
            useStressPrediction: false, operatingTempC: 25, activationEnergyEv: 0.4,
            customLibrary: {
                'WR-NZD-LOCK': { name: 'Nose door lock member and proximity sensor set', lambda: 2.2e-5, group: 'NSWC-11 Mechanical', source: 'NSWC-11', category: 'mechanism' },
                'WR-CRG-RSTN': { name: 'Cargo restraint station, dual load path', lambda: 1.5e-5, group: 'NSWC-11 Mechanical', source: 'NSWC-11', category: 'structure' },
                'WR-LDG-TYRE': { name: 'Main tire, semi-prepared surface duty', lambda: 4.0e-5, group: 'NSWC-11 Mechanical', source: 'NSWC-11', category: 'tyre' },
            },
            aiSettings: { anthropicModel: 'claude-fable-5', voyageModel: 'voyage-3-large', maxTokens: 4096, costCap: 40, topK: 5 },
            // ----------------------------------------------------------------
            // MBSA — the minimum acceptable configuration, function by function.
            //
            // Two of these clauses state a real minimum over real members: two
            // powerplants of four, two hydraulic systems of three. The rest are
            // single-member, and that is not laziness — those functions have no
            // system-level redundancy in this architecture, so any zonal event
            // that reaches the system takes the function with it. Writing them
            // out is what lets the spatial model SAY so; leaving them out would
            // have left the same aircraft looking better on the sweep.
            // ----------------------------------------------------------------
            macModels: [
                { id: 'mac-thrust', subId: 'SF-04', phase: 'all',
                  clauses: [{ min: 2, of: ['sys-prp1', 'sys-prp2', 'sys-prp3', 'sys-prp4'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-PRP-002' } },
                { id: 'mac-thrust-asym', subId: 'SF-05', phase: 'Takeoff, Initial Climb',
                  clauses: [{ min: 3, of: ['sys-prp1', 'sys-prp2', 'sys-prp3', 'sys-prp4'] }],
                  substantiation: { kind: 'assumed', ref: 'Asymmetry limit pending the flight-test rudder authority survey' } },
                { id: 'mac-hyd', subId: 'SF-21', phase: 'all',
                  clauses: [{ min: 2, of: ['sys-hyd-a', 'sys-hyd-b', 'sys-hyd-c'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-HYD-001' } },
                { id: 'mac-pitch', subId: 'SF-01', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-fcs'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-FCS-001' } },
                { id: 'mac-roll', subId: 'SF-02', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-fcs'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-FCS-001' } },
                { id: 'mac-yaw', subId: 'SF-03', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-fcs'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-FCS-002' } },
                { id: 'mac-elec', subId: 'SF-20', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-eps'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-EPS-001' } },
                { id: 'mac-fuel', subId: 'SF-11', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-fue'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-FUE-001' } },
                { id: 'mac-display', subId: 'SF-08', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-avi'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-AVI-001' } },
                { id: 'mac-gear', subId: 'SF-12', phase: 'Approach, Landing',
                  clauses: [{ min: 1, of: ['sys-ldg'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-LDG-001' } },
                { id: 'mac-restraint', subId: 'SF-14', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-crg'] }],
                  substantiation: { kind: 'assumed', ref: 'Restraint SDD not yet issued — loading concept still moving' } },
                { id: 'mac-nosedoor', subId: 'SF-18', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-nzd'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-NZD-001' } },
                { id: 'mac-doorind', subId: 'SF-19', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-nzd'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-NZD-002' } },
                { id: 'mac-holdpress', subId: 'SF-16', phase: 'Climb, Cruise, Descent',
                  clauses: [{ min: 1, of: ['sys-ecs'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-ECS-001' } },
                { id: 'mac-crewsustain', subId: 'SF-17', phase: 'Climb, Cruise, Descent',
                  clauses: [{ min: 1, of: ['sys-ecs', 'sys-oxy'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-OXY-001' } },
                { id: 'mac-fire', subId: 'SF-23', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-fpr'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-FPR-001' } },
                { id: 'mac-ice', subId: 'SF-10', phase: 'Climb, Cruise, Descent, Approach',
                  clauses: [{ min: 1, of: ['sys-ips'] }],
                  substantiation: { kind: 'assumed', ref: 'Ice-protection SDD pending the icing envelope decision' } },
                { id: 'mac-decel', subId: 'SF-06', phase: 'Landing, Rejected Takeoff',
                  clauses: [{ min: 2, of: ['sys-ldg', 'sys-fcs', 'sys-prp'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-LDG-002' } },
                { id: 'mac-groundsteer', subId: 'SF-07', phase: 'Taxi, Takeoff, Landing',
                  clauses: [{ min: 1, of: ['sys-ldg'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-LDG-003' } },
                { id: 'mac-nav', subId: 'SF-13', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-avi'] }],
                  substantiation: { kind: 'sdd', ref: 'HL1-SDD-AVI-002' } },
                { id: 'mac-cg', subId: 'SF-15', phase: 'all',
                  clauses: [{ min: 1, of: ['sys-crg'] }],
                  substantiation: { kind: 'assumed', ref: 'Weight-and-balance concept still moving; see PR-102' } },
                { id: 'mac-unpaved', subId: 'SF-22', phase: 'Takeoff, Landing',
                  clauses: [{ min: 1, of: ['sys-ldg'] }],
                  substantiation: { kind: 'assumed', ref: 'Semi-prepared-strip load case under revision — see the FC-28 review comment' } },
            ],
            coffe: null, interdep: null, ipDispositions: {},
            interfaces: _interfaces,
            ram: _ram, relAnalytics: _relAnalytics, rbdMc: _rbdMc, swrel: _swrel,
            sneak: _sneak, msg3x: _msg3x, lcc: _lcc, relFw: _relFw, ramSettings: _ramSettings,
            mxAnalytics: { annualFH: 900, lora: [] },
            threadLinks: _threadLinks, problemReports: _problemReports,
            reqVal: {}, appA: { attests: {} },
            isITARControlled: false,
            ckptAttest: {
                'AFHA:cmp': { by: 'Safety Lab Aero', at: NOW },
                'AFHA:sub': { by: 'Safety Lab Aero', at: NOW },
                'PASA:cerr': { by: 'Safety Lab Aero', at: NOW },
                'SFHA:cmp': { by: 'Safety Lab Aero', at: NOW },
            },
            ckptTailored: {
                'ZSA:ins': { rationale: 'No aircraft exists. The zonal analysis is a desktop review against the released configuration and is recorded as ZSA rev A, demonstration only.', by: 'Safety Lab Aero', at: NOW },
            },
            safetyProgramPlan: {
                slots: { combinedEffects: 0, aircraftTrees: 5, quantification: 0, independence: 0 },
                notes: 'Demonstration project. The HL-1 is a fictional aircraft — see the assumption register for what the specification gave us and what we assumed.',
                intake: { at: NOW, basis: 'ASSUMED 14 CFR Part 25 / AC 25.1309-1B — no certification basis has yet been agreed', route: 'demo' },
            },
            aiProvenance: [], aiDrafts: {},
        };

        // ---- sign-offs -------------------------------------------------------
        // ====================================================================
        // VERIFICATION MIRRORS — the as-built twin of every allocation tree.
        //
        // Without these the SSA question cannot be asked at all: an allocation
        // page's root probability is the severity-derived TARGET, not a rollup,
        // so nothing compares the achieved figure against the budget and INV-03
        // has an empty denominator — which reads exactly like a pass. The shared
        // helper does the copying (demo_kit.js), because the part that is easy to
        // get wrong is not the arithmetic, it is rewriting a TRANSFER to point at
        // the MIRROR of its target rather than at the allocation page.
        //
        // REFUSE rather than build half a showcase if the helper is absent.
        (function buildMirrors() {
            var fn = (typeof slDemoMirror === 'function') ? slDemoMirror
                : (typeof require === 'function' ? (function () { try { return require('./demo_kit.js').slDemoMirror; } catch (_) { return null; } })() : null);
            if (!fn) throw new Error('demo_kit.js is not loaded — refusing to build a showcase whose allocation trees have no verification mirrors');
            fn(pages, { nextId: id, factor: 0.8 });
        })();

        const reviewApprovalsData = [];
        const approve = (kind, iid, systemId, who, daysAgo) => reviewApprovalsData.push({
            kind, id: iid, systemId: systemId || null, approvedBy: who,
            approvedAt: T0 + (10 - (daysAgo || 0)) * 86400000, note: '',
        });
        acFhaData.forEach(f => approve('acFha', f.internalId, null, 'Safety Lab Aero', 8));
        acReqData.forEach(r => { if (r.verifStatus === 'Passed') approve('acReq', r.internalId, null, 'Safety Lab Aero', 6); });
        systemsData.forEach(s => {
            (s.fha || []).forEach(f => approve('sysFha', f.internalId, s.id, 'Safety Lab Aero', 7));
            (s.req || []).forEach(r => { if (r.verifStatus === 'Passed') approve('sysReq', r.internalId, s.id, 'Safety Lab Aero', 5); });
        });
        pages.forEach(p => approve('ftaPage', p.id, p.systemId || null, 'Safety Lab Aero', 4));
        praData.forEach(r => approve('pra', r.internalId, null, 'Safety Lab Aero', 6));
        zsaData.forEach(r => approve('zsa', r.internalId, null, 'Safety Lab Aero', 6));
        cmaData.forEach(r => { if (r.status !== 'Open') approve('cma', r.internalId, null, 'Safety Lab Aero', 3); });
        fmeaData.forEach(r => approve('fmea', r.internalId, r.owningSystemId, 'Safety Lab Aero', 2));


        // ====================================================================
        // PROGRAMME STATE — the HL-1 is a live programme BETWEEN design
        // reviews, not a finished dossier, and it is authored to read that way.
        //
        // Everything below is ordinary programme state: concerns raised against
        // artifacts that were signed last month, problem reports at various
        // stages of disposition, a requirement superseded by a later revision
        // that downstream work has not caught up with, and a failure condition
        // left stale by the FCIM redo. NOTHING here is annotated as a
        // demonstration case, and nothing should be: the golden thread, the
        // trace resolution, the approval state and the invariants sweep are
        // what surface these, which is the entire point of having them. If a
        // later session finds one of these and is tempted to "fix" it, read the
        // session log first — the programme is meant to be mid-flight.
        // ====================================================================
        let _cmt = 900;
        const comment = (kind, iid, systemId, author, text, daysAgo, resolved) => ({
            commentId: _cmt++,
            target: { kind, id: iid, systemId: systemId || null },
            authorName: author,
            timestamp: T0 + (10 - (daysAgo || 0)) * 86400000,
            text,
            status: resolved ? 'resolved' : 'open',
            parentId: null,
            resolvedAt: resolved ? T0 + 10 * 86400000 : null,
            resolvedBy: resolved || null,
            resolutionNote: resolved ? 'Accepted — the aft-limit case is bounded by the loading procedure revision.' : '',
        });
        const _fcById = fid => (acFhaData.find(f => f.fcId === fid) || {}).internalId;
        const _reqById = rid => (acReqData.find(r => r.id === rid) || {}).internalId;
        const _sysFc = (sid, fid) => {
            const s = systemsData.find(x => x.id === sid) || { fha: [] };
            return (s.fha.find(f => f.fcId === fid) || {}).internalId;
        };
        const reviewCommentsData = [
            comment('acFha', _fcById('FC-19'), null, 'M. Chen',
                'Classification challenged. FC-19 is carried Catastrophic on the assumption that the crew accepts an erroneous load sheet without an independent check. If the second-crew verification in ASM-HL-014 holds, this is Hazardous — and if it does not, the assumption is doing the work the requirement should be doing. Needs closing before baseline.', 3),
            comment('acFha', _fcById('FC-28'), null, 'R. Váldez',
                'The unpaved-surface load case cites the semi-prepared strip spec, but the spec was revised to a lower CBR after this row was written. Re-run the load case against the current figure before this is signed again.', 2),
            comment('ftaPage', 'pg-crg-cg', 'sys-crg', 'J. Okafor',
                'This tree apportions the whole budget to the loading process and models no detection. There is a weight-and-balance cross-check in the flight-deck load sheet — either it earns credit here or we should say why it does not.', 4),
            comment('acReq', _reqById('REQ-AC-004'), null, 'M. Chen',
                'Verification evidence predates ECN-0142. The analysis report referenced here was issued against the pre-change restraint layout, so the Passed state is not supported by current evidence.', 1),
            comment('cma', (cmaData.find(c => /Elevator actuation lane/.test(c.subject || '')) || {}).internalId, null, 'R. Váldez',
                'The β = 5% residual commonality is asserted, not derived. Independence on this gate is the basis of an option-1 DAL claim, so the number needs a source before the claim stands.', 5),
            comment('sysFha', _sysFc('sys-nzd', 'FC-NZD02'), 'sys-nzd', 'J. Okafor',
                'Latch proximity sensing and the lock indication share a harness run through Z-NZDR. That is a common-cause path against the independence this row assumes.', 6),
            comment('acFha', _fcById('FC-21'), null, 'M. Chen',
                'Hold over-pressure was reclassified when the outflow valve authority changed. Raised here so the trail shows why, and resolved once the revised valve schedule was accepted.', 8, 'R. Váldez'),
        ].filter(c => c.target.id != null);

        // Problem reports at four different stages of disposition. Two of them
        // are NOT properly signed — a closure with no signed closure entry and a
        // deferral with no deferral record — which is exactly the condition
        // INV-09 exists to catch on a real programme.
        _problemReports.push(
            { id: 'PR-101', title: 'Nose door lock proximity sensor intermittent below -30 °C', description: 'Cold-soak rig: one of the four lock sensors reported unlocked-then-locked within 200 ms during a cold cycle.', safetyRelated: true, source: 'Qualification Q-NZD-004', linked: 'FC-25', state: 'closed', raisedBy: 'J. Okafor', raisedAt: '2026-05-02T09:00:00.000Z', deferral: null, disposition: 'Sensor gap tolerance tightened (ECN-0207); 60 cold cycles clean.', history: [ { state: 'open', by: 'J. Okafor', at: '2026-05-02T09:00:00.000Z', note: 'raised from rig' }, { state: 'analyzed', by: 'M. Chen', at: '2026-05-11T09:00:00.000Z', note: 'gap tolerance at the cold end of the band' }, { state: 'corrective-action', by: 'M. Chen', at: '2026-05-19T09:00:00.000Z', note: 'ECN-0207' }, { state: 'verified', by: 'J. Okafor', at: '2026-06-03T09:00:00.000Z', note: '60 cycles clean' }, { state: 'closed', by: 'R. Váldez', at: '2026-06-05T09:00:00.000Z', note: 'closed with evidence' } ] },
            { id: 'PR-102', title: 'Restraint tension readings drift between load sheet and rig', description: 'Tension values recorded by the loading crew differ from rig instrumentation by up to 12% on the aft stations.', safetyRelated: true, source: 'Loading trial LT-CRG-002', linked: 'FC-17', state: 'deferred', raisedBy: 'M. Chen', raisedAt: '2026-06-09T09:00:00.000Z', deferral: { by: 'R. Váldez', at: '2026-06-16T09:00:00.000Z', until: '2026-10-31', rationale: 'Bounded by the pre-departure re-tension check; instrumented loading trial scheduled with the second airframe.' }, disposition: '', history: [ { state: 'open', by: 'M. Chen', at: '2026-06-09T09:00:00.000Z', note: 'raised from loading trial' }, { state: 'deferred', by: 'R. Váldez', at: '2026-06-16T09:00:00.000Z', note: 'signed deferral to the second airframe' } ] },
            { id: 'PR-103', title: 'Hold pressurization outflow valve authority lower than modeled', description: 'Valve supplier data shows less authority at the top of the envelope than the pressurization model assumes.', safetyRelated: true, source: 'Supplier data pack SDP-ECS-3', linked: 'FC-21', state: 'analyzed', raisedBy: 'J. Okafor', raisedAt: '2026-06-24T09:00:00.000Z', deferral: null, disposition: '', history: [ { state: 'open', by: 'J. Okafor', at: '2026-06-24T09:00:00.000Z', note: 'raised from supplier data' }, { state: 'analyzed', by: 'M. Chen', at: '2026-07-01T09:00:00.000Z', note: 'model updated; requirement impact under review' } ] },
            { id: 'PR-104', title: 'Brake accumulator pre-charge loss on the second airframe', description: 'Pre-charge found below limit at two consecutive checks with no fault annunciated.', safetyRelated: true, source: 'Line maintenance finding LM-0042', linked: 'FC-08', state: 'closed', raisedBy: 'Line maintenance', raisedAt: '2026-06-28T09:00:00.000Z', deferral: null, disposition: 'Accumulator replaced; pre-charge check added to the walk-around.', history: [ { state: 'open', by: 'Line maintenance', at: '2026-06-28T09:00:00.000Z', note: 'raised on the line' }, { state: 'analyzed', by: 'M. Chen', at: '2026-07-04T09:00:00.000Z', note: 'seal seat wear' }, { state: 'closed', by: '', at: '2026-07-09T09:00:00.000Z', note: 'closed at the review; signature not captured' } ] },
            { id: 'PR-105', title: 'Ice protection controller reset observed during a generator transfer', description: 'Controller reset once during a channel transfer on the ground rig; protection restored in under two seconds.', safetyRelated: true, source: 'Ground test GT-IPS-011', linked: 'FC-13', state: 'deferred', raisedBy: 'J. Okafor', raisedAt: '2026-07-02T09:00:00.000Z', deferral: null, disposition: '', history: [ { state: 'open', by: 'J. Okafor', at: '2026-07-02T09:00:00.000Z', note: 'raised from ground test' }, { state: 'deferred', by: 'M. Chen', at: '2026-07-08T09:00:00.000Z', note: 'held pending the B2 controller drop' } ] }
        );

        // A requirement superseded by a later revision, tagged the way the
        // duplicate-resolution pass tags a loser: the row stays in the register
        // with its audit trail, and downstream trace still resolves to it.
        (function markSuperseded() {
            const loser = acReqData.find(r => r.id === 'REQ-AC-008');
            const winner = acReqData.find(r => r.id === 'REQ-AC-007');
            if (!loser || !winner) return;
            loser.reqSource = Object.assign({}, loser.reqSource, {
                generator: 'fha-prob',
                sourceId: 'ac:fha:prob:' + (_fcById('FC-19') || 0),
                obsolete: { supersededBy: winner.id, reason: 'Superseded at the weight-and-balance revision — REQ-AC-007 now carries the envelope case this row was written against, and the two overlap.', taggedAt: '2026-07-05T09:00:00.000Z' },
            });
        })();

        // Zonal residual risk that HAS been dispositioned. The spatial model
        // finds every single-zone path to a Catastrophic condition; these are the
        // ones the programme has looked at and signed, each with the engineering
        // basis that carries it. The rest are open, which is the honest state of
        // a ZSA between design reviews. The fingerprint is what makes an
        // acceptance perishable: change the zone's housed or routed content and
        // the signature REOPENS rather than quietly continuing to cover
        // something it was never granted against.
        projectConfig.zonalAccepted = {
            'zone:Z-MLGW|FC-28': { by: 'R. Váldez', at: '2026-07-11T09:00:00.000Z', fingerprint: 'sys-ldg|mac-gear,mac-groundsteer,mac-unpaved',
                basis: 'Unpaved-surface load case is carried by the structural substantiation, not by gear redundancy — PRA-006 and the semi-prepared strip spec. Gear bay contents are not in the load path.' },
            'zone:Z-NLGW|FC-28': { by: 'R. Váldez', at: '2026-07-11T09:00:00.000Z', fingerprint: 'sys-ldg|mac-gear,mac-groundsteer,mac-unpaved',
                basis: 'As Z-MLGW: the unpaved load case is structural. Nose bay contents do not carry the airframe load path.' },
            'zone:Z-EMP|FC-04': { by: 'J. Okafor', at: '2026-07-14T09:00:00.000Z', fingerprint: 'sys-fcs|mac-pitch,mac-roll,mac-yaw',
                basis: 'Twin-fin rudder installation: the two fins are structurally separated by the full span of the horizontal stabiliser, and no single credible zonal event envelops both. Retained against CMA-005.' },
            'zone:Z-NZDR|FC-25': { by: 'M. Chen', at: '2026-07-16T09:00:00.000Z', fingerprint: 'sys-nzd|mac-doorind,mac-nosedoor',
                basis: 'Lock indication is proved by a direct-drive proximity set on each of the four latches, powered from the opposite electrical channel to the latch actuation. Residual risk carried by the pre-departure lock check in the AFM.' },
        };

        // A failure condition left stale by the FCIM redo: the matrix moved on,
        // this row did not.
        (function markStaleFc() {
            const f = acFhaData.find(x => x.fcId === 'FC-16');
            if (f) f.obsolete = true;
        })();

        // ------------------------------------------------------------------
        // EVENT TREE — the mitigative half of the bow tie.
        //
        // The fault trees answer how the door comes unlocked. This answers what
        // happens next, and it is where the two nose-door trees stop being
        // independent: `pg-nzd-open` calls it "Lock mechanism fails or is not
        // engaged" and `pg-nzd-indication` calls it "Lock not fully engaged",
        // and they are THE SAME PHYSICAL EVENT under two names. Giving them one
        // logical id is not a trick to make a check fire — it is the correct
        // model, and the coupling detector then says out loud that two barriers
        // the product rule treats as independent rest on one event.
        //
        // The initiator frequency is USER-ENTERED at 8.0e-6/FH while
        // `pg-nzd-open` computes 1.5e-9 for the same event. That gap is left
        // visible on purpose: the elicited number and the computed one are not
        // reconciled anywhere today, and seeing them side by side is the
        // argument for joining them.
        // ------------------------------------------------------------------
        (function buildEventTree() {
            const openLock = (function find(n) {
                if (!n) return null;
                if (n.name === 'Lock mechanism fails or is not engaged') return n;
                for (const c of (n.children || [])) { const r = find(c); if (r) return r; }
                return null;
            })((pages.find(pg => pg.id === 'pg-nzd-open') || {}).root);
            const indLock = (function find(n) {
                if (!n) return null;
                if (n.name === 'Lock not fully engaged') return n;
                for (const c of (n.children || [])) { const r = find(c); if (r) return r; }
                return null;
            })((pages.find(pg => pg.id === 'pg-nzd-indication') || {}).root);
            if (openLock && indLock) indLock.logicalId = openLock.logicalId != null ? openLock.logicalId : openLock.id;

            projectConfig.eventTrees = [{
                id: 'ET-001',
                name: 'Nose door unlocks in flight',
                initiator: { desc: 'Latch or lock release with the door not secured against flight loads', freq: 8.0e-6 },
                barriers: [
                    { name: 'Lock proximity sensing detects the unlocked state', pFail: 1.2e-2, note: 'Four latch sensors; any one annunciates.', linkedPageId: 'pg-nzd-indication' },
                    { name: 'Flight-deck annunciation presented and recognized', pFail: 5.0e-2, pCcf: 2.0e-1, note: 'Crew response within 3 s per the human-factors assumption; conditional value applies once sensing has already failed.' },
                    { name: 'Crew executes the door-unsafe procedure', pFail: 1.0e-1, note: 'Descend and depressurize per the AFM.' },
                    { name: 'Secondary latch restrains the door against flight loads', pFail: 2.0e-2, note: 'Structural retention independent of the primary lock.', linkedPageId: 'pg-nzd-open' }
                ],
                consequences: {
                    // Deliberately in conflict with the AFHA: this outcome is called
                    // Hazardous here and FC-25 is carried Catastrophic. INV-27 names
                    // the disagreement and refuses to pick — which is the point of
                    // running the two lanes against each other at all.
                    '1110': { severity: 'Hazardous', linkedFcId: 'FC-25', note: 'Door unlocked and indicated locked; secondary latch holds to landing.', by: 'J. Okafor', at: NOW },
                    '1111': { severity: 'Catastrophic', linkedFcId: 'FC-23', note: 'Door departs in flight; forward pressure boundary lost.', by: 'R. Váldez', at: NOW },
                    '0000': { severity: 'No Safety Effect', linkedFcId: '', note: 'Detected, annunciated, procedure flown, latch holds.', by: 'M. Chen', at: NOW }
                },
                by: 'Safety Lab Aero', at: NOW
            }];
        })();

        // ------------------------------------------------------------------
        // BOW-TIE — the two halves joined around the critical event.
        // Hand-authored in exactly the shape btAutoBuildFrom produces, so the
        // demo shows what the auto-builder gives a user. The mitigative side
        // carries the eta-traces WITHOUT logicalIds — the resolver follows each
        // barrier through its event-tree link to the fault tree that implements
        // it, and TWO of them land on cause-side events (shared lock event, and
        // the latch/lock pair): the cross-side common-cause findings are true
        // findings, not staged ones. One preventive barrier is deliberately
        // untraced so the generic-barrier lint has something to say.
        // ------------------------------------------------------------------
        projectConfig.bowties = [{
            id: 'BT-001',
            name: 'FC-23 — Forward pressure boundary lost in flight',
            ftaPageId: 'pg-ac-fc23', etaId: 'ET-001',
            barriers: [
                { id: 'BT1-P1', side: 'preventive', name: 'Independent latch and lock mechanisms',
                  trace: { kind: 'gate', ref: 'Door not restrained against flight loads', logicalId: '' }, requirementId: 'REQ-AC-009' },
                { id: 'BT1-P2', side: 'preventive', name: 'Pre-departure lock-state verification',
                  trace: { kind: 'none', ref: '', logicalId: '' } },
                { id: 'BT1-M1', side: 'mitigative', name: 'Lock proximity sensing detects the unlocked state', pFail: 1.2e-2,
                  trace: { kind: 'eta', ref: 'ET-001 · Lock proximity sensing detects the unlocked state', logicalId: '', pageId: 'pg-nzd-indication', etaId: 'ET-001' } },
                { id: 'BT1-M2', side: 'mitigative', name: 'Flight-deck annunciation presented and recognized', pFail: 5.0e-2,
                  trace: { kind: 'eta', ref: 'ET-001 · Flight-deck annunciation presented and recognized', logicalId: '', pageId: '', etaId: 'ET-001' } },
                { id: 'BT1-M3', side: 'mitigative', name: 'Crew executes the door-unsafe procedure', pFail: 1.0e-1,
                  trace: { kind: 'eta', ref: 'ET-001 · Crew executes the door-unsafe procedure', logicalId: '', pageId: '', etaId: 'ET-001' } },
                { id: 'BT1-M4', side: 'mitigative', name: 'Secondary latch restrains the door against flight loads', pFail: 2.0e-2,
                  trace: { kind: 'eta', ref: 'ET-001 · Secondary latch restrains the door against flight loads', logicalId: '', pageId: 'pg-nzd-open', etaId: 'ET-001' } }
            ],
            by: 'Safety Lab Aero', at: NOW
        }];

        return evaluateEveryPhase({
            projectName: 'Aeolus HL-1 · Outsized Freighter',
            acFunctionsData, acFcimData, acExtractedFCs: [],
            acFhaData, acReqData, acAssumptionsData, acAsmCounter: acAssumptionsData.length + 1,
            systemsData, activeSystemId: null,
            praData, zsaData, cmaData, routingData,
            resourcesData, fmeaData, fmeaCounter: fmeaData.length + 1, itemsData,
            flightPhasesData,
            ftaPages: pages, activeFTAPageId: 'pg-ac-fc23',
            internalIdCounter: _nid + 500,
            typeCounters: { gate: 1, basic: 1, undeveloped: 1, conditioning: 1, house: 1 },
            ftaConfig: { mode: 'top-down', apportion: 'equal', targetP: 1e-9, linkedFhaId: '', exposureTime: 3.0, exposureSource: 'manual' },
            projectConfig,
            reviewApprovalsData, reviewCommentsData, reviewCounter: _cmt + 1,
        }, PHASE_EVAL, 'Safety Lab Aero', NOW);
    }

    // Run the real engines over the loaded model — nothing here is precomputed.
    function postLoad() {
        try { if (typeof calculateAllProbabilities === 'function') calculateAllProbabilities(); } catch (_) {}
        try { if (typeof deriveMaintTasks === 'function') deriveMaintTasks(true); } catch (_) {}
        try { if (typeof deriveSpares === 'function') deriveSpares(true); } catch (_) {}
        try { if (typeof deriveAlloc === 'function') deriveAlloc(true); } catch (_) {}
        try { if (typeof deriveRbdAll === 'function') deriveRbdAll(true); } catch (_) {}
        try { if (typeof deriveMsg3 === 'function') deriveMsg3(true); } catch (_) {}
        try { if (typeof mmelDerive === 'function') mmelDerive(true); } catch (_) {}
    }

    // Same contract as the other showcases: the module exposes build + postLoad,
    // and hl1_showcase.js owns the lazy-load, gating and apply.
    if (typeof window !== 'undefined') window.SL_SHOWCASE_HL1 = { build: build, postLoad: postLoad };
    if (typeof module !== 'undefined' && module.exports) module.exports = { build: build };
})();
