// demo_showcase_petrel.js: Petrel BW-250, a blended wing body airliner demo project. 14 Dec 2026.
//
// A 250 seat blended wing body airliner under 14 CFR Part 25, taken through the whole ARP 4761A process:
// AFHA, PASA, system FHAs, PSSAs, FMEA, SSAs and the ASA, with the zonal, particular risk and common mode
// analyses, reliability, human factors and the plans.
//
// WHAT THIS IS
// The Petrel BW-250 is an invented aircraft. It is not any company's program and it is built from no company's
// data. Two engines sit on pylons above the aft centerbody, the aircraft is fly by wire with no horizontal tail,
// and the cabin is a wide, flat pressure vessel with the cargo holds beside it. Those four facts are the
// specification ([SPEC]). Preliminary design data is marked [PRELIM]. Everything else (architecture, redundancy,
// failure rates, assurance levels, zones and every classification) is our own engineering assumption, recorded
// with the state 'Assumed'.
//
// WHY THIS SHAPE
// A blended wing body gives a safety team work that a tube and wing aircraft does not:
//   1. pitch and roll share the same surfaces, actuators and computers, and there is no tail to fall back on;
//   2. an engine rotor burst happens above and behind a pressurized cabin, over the elevon actuators;
//   3. the thrust line is above the center of gravity, so a thrust change is a pitch change;
//   4. some seats are a long way from a door, in a cabin with few windows;
//   5. the pressure vessel is flat sided, with walls between bays that carry bending;
//   6. the engine inlets sit behind the upper surface, so ice or a panel from the body goes into the engines.
// Each of those is carried through the FHA, the fault trees, the zonal and particular risk analyses and the
// common mode analysis below.
//
// HOW IT IS BUILT
// The aircraft is described once, in four tables (sub-functions and failure conditions; systems with their
// items, failure conditions and fault tree logic; zones; particular risks). build() turns the tables into the
// project. Nothing is entered twice, so the FHA, the trees, the FMEA and the common cause analyses cannot
// disagree with each other.
//
// This demonstrates the method. It is not a safety assessment of any real aircraft.
(function () {
    'use strict';
    // ---------------------------------------------------------------- aircraft level
    const AF = {
        1: 'Control the flight path', 2: 'Generate and manage thrust', 3: 'Decelerate and control the aircraft on the ground',
        4: 'Support the aircraft on the ground', 5: 'Provide flight deck awareness', 6: 'Fly automatically',
        7: 'Keep the cabin habitable', 8: 'Protect against fire and smoke', 9: 'Store and supply fuel',
        10: 'Generate and distribute power', 11: 'Protect against ice and the environment', 12: 'Enable evacuation and survival',
        13: 'Communicate', 14: 'Carry cargo', 15: 'Configure for takeoff and landing', 16: 'Secure doors and openings'
    };
    const G_AIR = 'The aircraft is on its landing gear and below flying speed; this function has no part until the takeoff roll.';
    // [sf, af, name, definition, awareness, partial-loss note, kind, ground reason(s), total loss, malfunction]
    // loss / malfunction = [description, severity, aircraft effect, crew effect, occupant effect, optional split [phases kept on the head row, split phases, sev, ac, crew, pax]]
    const SUBS = [
        [1, 1, 'Control pitch attitude', 'Command and hold pitch attitude and flight path with the elevons, with no horizontal tail.', 'Aware', 'Loss of one elevon pair; pitch authority reduced at aft center of gravity', 'F', 'On the ground the landing gear holds the pitch attitude; the elevons have no part until rotation.',
            ['Loss of pitch control', 'Catastrophic', 'Departure from controlled flight; loss of the aircraft.', 'Unable to arrest the flight path in pitch.', 'Fatalities.'],
            ['Uncommanded or reversed pitch response', 'Catastrophic', 'Pitch excursion that the remaining authority cannot oppose; a tailless planform has no second pitch surface.', 'Opposite sense correction is not available.', 'Fatalities.', ['Takeoff, Approach, Landing', 'Climb, Cruise, Descent', 'Hazardous', 'Pitch excursion with height to recover once the failed lane is isolated.', 'High workload; structural limits approached.', 'Serious injuries to anyone not seated.']]],
        [2, 1, 'Control roll attitude', 'Command and hold bank angle with the outboard elevons and the spoilers.', 'Aware', 'Loss of one outboard elevon; roll rate reduced', 'F', 'On the ground the main gear holds the wings level; roll control has no part until lift off.',
            ['Loss of roll control', 'Catastrophic', 'Bank angle cannot be controlled; loss of the aircraft.', 'Unable to level the wings.', 'Fatalities.'],
            ['Uncommanded roll', 'Hazardous', 'Rapid roll that uses most of the opposite authority to hold.', 'Sustained control force and very high workload.', 'Serious injuries possible.', ['Takeoff, Approach, Landing', 'Climb, Cruise, Descent', 'Major', 'Roll excursion with height and time to recover.', 'Workload raised.', 'Minor injuries possible.']]],
        [3, 1, 'Control yaw and sideslip', 'Hold directional stability and control sideslip with the winglet rudders and the split drag rudders.', 'Aware', 'Loss of one winglet rudder; crosswind limit reduced', 'F', 'At taxi speed the rudders have no authority; ground direction is held by steering and brakes (FC-19).',
            ['Loss of yaw and sideslip control', 'Catastrophic', 'With little natural directional stability, sideslip diverges, most critically with one engine out.', 'Unable to hold heading.', 'Fatalities.', ['Takeoff, Approach, Landing', 'Climb, Cruise, Descent', 'Hazardous', 'Directional control degraded with both engines running; diversion required.', 'Continuous manual effort.', 'Discomfort; possible injuries.']],
            ['Uncommanded yaw', 'Hazardous', 'Large sideslip; structural loads on the winglets approach limit.', 'Immediate opposite input required.', 'Serious injuries possible.']],
        [4, 1, 'Protect the flight envelope', 'Keep the aircraft inside its angle of attack, speed and load factor limits, including the pitch up tendency of the planform at high angle of attack.', 'Unaware', 'Protection degraded to alternate law; limits flown by the crew', 'F', 'Envelope protection is inhibited on the ground by the weight on wheels logic.',
            ['Loss of envelope protection', 'Hazardous', 'A stall on this planform may not be recoverable with elevon authority alone.', 'Limits must be flown by hand with no tactile warning.', 'Serious injuries possible if a limit is exceeded.'],
            ['Erroneous envelope protection activation', 'Catastrophic', 'The system commands nose down against the crew on false angle of attack data close to the ground.', 'Crew cannot override in the time available.', 'Fatalities.', ['Takeoff, Approach, Landing', 'Climb, Cruise, Descent', 'Hazardous', 'Uncommanded descent with height to recognize and disconnect.', 'High workload.', 'Serious injuries to anyone not seated.']]],
        [5, 1, 'Trim and manage the center of gravity', 'Trim the aircraft in pitch and hold the center of gravity inside limits by fuel transfer; the usable range on a tailless aircraft is narrow.', 'Aware', 'Loss of automatic transfer; manual transfer available', 'A', '',
            ['Loss of pitch trim', 'Major', 'Out of trim forces held through the elevons; range reduced by trim drag.', 'Sustained control input until landing.', 'No effect.'],
            ['Center of gravity moved outside limits', 'Catastrophic', 'Elevon authority is used up holding trim; none remains for control.', 'Unable to rotate or to arrest a pitch divergence.', 'Fatalities.']],
        [6, 2, 'Generate forward thrust', 'Produce the thrust the performance envelope needs from two turbofans mounted above the aft centerbody.', 'Aware', 'Loss of thrust from one engine', 'F', 'With the aircraft parked or taxiing, a loss of thrust leaves it stationary on the ground.',
            ['Total loss of thrust', 'Catastrophic', 'Forced landing; no glide to a runway is assured over the route.', 'Emergency descent and off field landing or ditching.', 'Fatalities.'],
            ['Thrust not as commanded on one engine', 'Hazardous', 'Thrust above or below the command during the takeoff roll or the flare.', 'Rejected takeoff or go around at high workload.', 'Serious injuries possible.', ['Takeoff, Approach, Landing', 'Climb, Cruise, Descent', 'Major', 'Engine shut down in flight; drift down and diversion.', 'Single engine procedures.', 'No effect.']]],
        [7, 2, 'Balance thrust and its pitch effect', 'Keep thrust symmetric and compensate the pitching moment of engines mounted above the center of gravity.', 'Aware', 'Loss of automatic thrust pitch compensation', 'F', 'Thrust asymmetry on the ground is held by steering and brakes at taxi speed.',
            ['Loss of thrust pitch compensation', 'Major', 'A thrust change pitches the aircraft nose down or up until the crew trims it out.', 'Manual compensation on every thrust change.', 'No effect.'],
            ['Undetected thrust asymmetry', 'Hazardous', 'Sideslip builds with limited directional stability until the yaw authority is used up.', 'Late recognition; large rudder input required.', 'Serious injuries possible.']],
        [8, 3, 'Brake the wheels', 'Stop the aircraft on the runway with the carbon wheel brakes and anti skid.', 'Aware', 'Loss of one brake channel; alternate braking available', 'G', ['With the aircraft parked the parking brake holds it; wheel braking demand is zero.', 'The wheels are off the ground; wheel braking has no part in flight.'],
            ['Loss of wheel braking', 'Hazardous', 'Runway overrun at high speed on a rejected takeoff or landing.', 'Reverse thrust and drag devices only.', 'Serious injuries; possible fatalities.'],
            ['Uncommanded or asymmetric braking', 'Hazardous', 'Swerve off the runway side at high speed or burst tires on the takeoff roll.', 'Opposite steering and braking.', 'Serious injuries possible.']],
        [9, 3, 'Dump lift and add drag on the ground', 'Raise the spoilers and open the drag rudders on touchdown to put weight on the wheels.', 'Aware', 'Loss of one spoiler pair', 'G', ['Lift dump has no part with the aircraft stationary.', 'Lift dump is inhibited in flight by the weight on wheels and thrust lever logic.'],
            ['Loss of lift dump on landing', 'Major', 'A low wing loading planform floats; landing distance grows by up to a third.', 'Maximum braking and reverse.', 'No effect.'],
            ['Uncommanded lift dump in flight', 'Catastrophic', 'Sudden loss of lift and a pitch change near the ground.', 'No time to recover below a few hundred feet.', 'Fatalities.', { p: 'Takeoff, Approach, Landing', na: [['Standing, Taxi', 'On the ground lift dump deploying is its intended state.'], ['Climb, Cruise, Descent', 'Covered by the split row: away from the ground the condition is Hazardous.']], alt: ['Climb, Cruise, Descent', 'Hazardous', 'Loss of lift with height to recover; buffet and a rapid descent.', 'Immediate thrust and pitch input.', 'Serious injuries to anyone not seated.'] }]],
        [10, 3, 'Steer on the ground', 'Hold direction on the runway and taxiways with nose wheel steering.', 'Aware', 'Steering reverts to differential braking', 'G', ['With the aircraft parked no steering demand exists.', 'The nose wheel is off the ground; steering is centered and has no part in flight.'],
            ['Loss of ground steering', 'Major', 'Direction held by differential braking and rudder; runway excursion possible in a crosswind.', 'High workload on rollout.', 'No effect.'],
            ['Uncommanded steering', 'Hazardous', 'Departure from the runway side at high speed.', 'No time to oppose with braking above 80 knots.', 'Serious injuries possible.']],
        [11, 3, 'Reverse thrust', 'Redirect fan flow forward on the ground to shorten the stop.', 'Aware', 'One reverser inoperative', 'G', ['With the aircraft parked reverse thrust is not selected.', 'Reverse thrust is locked out in flight; in flight deployment is the malfunction (FC-22).'],
            ['Loss of reverse thrust', 'Minor', 'Landing distance credit is not taken for reverse; margin reduced on a contaminated runway.', 'Wheel braking only.', 'No effect.'],
            ['Thrust reverser deploys in flight', 'Catastrophic', 'Reverser efflux above the aft body blankets the elevons; pitch and roll control lost.', 'Not controllable.', 'Fatalities.', { p: 'Takeoff, Climb, Cruise, Descent, Approach', na: [['Standing, Taxi, Landing', 'On the ground and during the landing roll reverse deployment is the commanded state or is harmless at low speed.']] }]],
        [12, 4, 'Extend and lock the landing gear', 'Lower and lock the nose and main gear for landing.', 'Aware', 'Normal extension lost; alternate free fall extension available', { p: 'Approach, Landing', na: [['Standing, Taxi, Takeoff', 'The gear is already down and locked.'], ['Climb, Cruise, Descent', 'The gear stays retracted; extension is not demanded until the approach.']] }, '',
            ['Failure to extend one or more gear', 'Hazardous', 'Landing on the centerbody; the wide flat belly limits roll over but fire risk is high.', 'Emergency landing and evacuation.', 'Serious injuries; possible fatalities.'],
            ['Gear indicated locked when it is not', 'Hazardous', 'Gear collapses on touchdown with no preparation.', 'No warning before touchdown.', 'Serious injuries possible.']],
        [13, 4, 'Hold the gear in the selected position', 'Keep the gear down on the ground and up in flight.', 'Aware', 'One down lock sensor failed', 'A', '',
            ['Failure to retract the gear', 'Major', 'Climb gradient and range reduced; return to land.', 'Overweight landing procedure.', 'No effect.', { p: 'Takeoff, Climb', na: [['Standing, Taxi', 'Retraction is not demanded on the ground.'], ['Cruise, Descent, Approach, Landing', 'Retraction is demanded only after lift off; later phases are flown gear up or gear down as selected.']] }],
            ['Gear retracts on the ground', 'Hazardous', 'Aircraft settles on its belly at the gate or on the roll.', 'Evacuation.', 'Serious injuries to occupants and ground crew.', { p: 'Standing, Taxi, Takeoff, Landing', na: [['Climb, Cruise, Descent, Approach', 'The aircraft is airborne; an uncommanded gear movement in flight is the loss case of FC-23 and FC-25.']] }]],
        [14, 5, 'Display attitude, airspeed and altitude', 'Give both pilots primary flight data from three independent sources.', 'Aware', 'One display or one source lost; reversion available', 'F', 'On the ground the crew has outside reference and the aircraft is not flown by reference to instruments.',
            ['Loss of all primary flight data', 'Catastrophic', 'No attitude reference in instrument conditions.', 'Standby instrument only; if that is lost, no reference at all.', 'Fatalities.'],
            ['Misleading attitude, airspeed or altitude on both sides', 'Catastrophic', 'The crew follows wrong data into the ground or out of the envelope.', 'No cue that the data are wrong.', 'Fatalities.']],
        [15, 5, 'Navigate', 'Know the aircraft position and follow the cleared route and approach.', 'Aware', 'One navigation source lost', 'F', 'Position on the ground is by outside reference and the airport moving map is advisory only.',
            ['Loss of navigation', 'Major', 'Position by radar vectors and raw data; diversion.', 'Raised workload; coordination with air traffic control.', 'No effect.'],
            ['Misleading position on approach', 'Hazardous', 'Descent below a safe height off the published path.', 'No cue until the terrain warning.', 'Serious injuries; possible fatalities.', ['Approach, Landing', 'Takeoff, Climb, Cruise, Descent', 'Major', 'Track deviation en route, caught by air traffic control or cross check.', 'Raised workload.', 'No effect.']]],
        [16, 5, 'Alert the crew', 'Tell the crew about failures and hazardous states in priority order.', 'Unaware', 'Master caution lost; messages still shown', 'A', '',
            ['Loss of crew alerting', 'Major', 'Failures are found late, by scan and not by alert.', 'Raised monitoring workload.', 'No effect.'],
            ['Failure to alert the crew to an unsafe state', 'Hazardous', 'A fire, depressurization or configuration error goes unannounced.', 'No action taken until the condition is physically apparent.', 'Serious injuries possible.']],
        [17, 5, 'Warn of terrain, traffic and weather', 'Give timely terrain, traffic, windshear and weather warnings.', 'Unaware', 'One of the surveillance functions lost', 'F', 'Terrain and traffic warnings are inhibited on the ground.',
            ['Loss of terrain and traffic warning', 'Major', 'Separation depends on procedures and air traffic control alone.', 'Raised vigilance.', 'No effect.'],
            ['False or missed resolution advisory', 'Hazardous', 'The crew maneuvers toward the conflict or does not maneuver.', 'Follows a wrong command.', 'Serious injuries; possible fatalities.']],
        [18, 6, 'Guide and fly the aircraft automatically', 'Fly the selected path and speed with the autopilot and autothrust, down to an automatic landing.', 'Aware', 'Autothrust lost; autopilot available', 'F', 'The autopilot cannot be engaged on the ground.',
            ['Loss of automatic flight', 'Minor', 'The aircraft is flown by hand; reduced separation airspace is not available.', 'Raised workload on a long sector.', 'No effect.', ['Takeoff, Climb, Cruise, Descent', 'Approach, Landing', 'Major', 'Loss of automatic landing capability below decision height in low visibility; go around.', 'Go around flown by hand at low height.', 'No effect.']],
            ['Autopilot hardover or slow over', 'Hazardous', 'Flight path deviation near the ground during an automatic approach.', 'Late recognition of a slow over.', 'Serious injuries possible.', ['Approach, Landing', 'Takeoff, Climb, Cruise, Descent', 'Major', 'Deviation caught by the envelope protection or the crew with height in hand.', 'Disconnect and recover.', 'Minor injuries possible.']]],
        [19, 7, 'Control cabin pressure', 'Hold cabin altitude at or below 6,000 ft and limit the rate of change.', 'Aware', 'One pressure controller lost; second controller takes over', 'F', 'The cabin is at field pressure on the ground with the outflow valves open.',
            ['Loss of cabin pressure', 'Hazardous', 'Cabin altitude climbs to cruise altitude; emergency descent.', 'Oxygen masks on; emergency descent.', 'Hypoxia risk if oxygen is not used; injuries in the descent.', ['Climb, Cruise, Descent', 'Takeoff, Approach, Landing', 'Minor', 'At low altitude the cabin is close to ambient.', 'No action.', 'No effect.']],
            ['Excessive cabin pressure', 'Catastrophic', 'Pressure above the limit load of a flat sided pressure vessel; structural failure.', 'No time to respond if both relief valves stay shut.', 'Fatalities.', ['Climb, Cruise, Descent', 'Takeoff, Approach, Landing', 'Major', 'Differential pressure is low near the ground; doors cannot be opened after landing until the cabin is dumped.', 'Manual dump before evacuation.', 'Delay to evacuation.']]],
        [20, 7, 'Supply and condition cabin air', 'Supply fresh air at a comfortable temperature to a wide cabin with few windows.', 'Aware', 'One air conditioning pack lost', 'A', '',
            ['Loss of cabin air supply', 'Major', 'No fresh air; cabin altitude climbs slowly; descent and diversion.', 'Descent to 10,000 ft.', 'Discomfort; passengers with medical conditions at risk.'],
            ['Contaminated or overheated cabin air', 'Hazardous', 'Smoke or fumes spread across an open multi bay cabin.', 'Crew on oxygen; impaired if late.', 'Incapacitation possible for some occupants.']],
        [21, 7, 'Supply emergency oxygen', 'Supply oxygen to the crew and to every passenger after a depressurization.', 'Unaware', 'Oxygen lost in one cabin bay', { p: 'Climb, Cruise, Descent', na: [['Standing, Taxi, Takeoff, Approach, Landing', 'At or near field altitude the cabin air is breathable without supplemental oxygen.']] }, '',
            ['Loss of passenger oxygen when needed', 'Hazardous', 'Occupants are without oxygen during the emergency descent.', 'Faster descent profile.', 'Hypoxia; possible fatalities among passengers.'],
            ['Loss of crew oxygen when needed', 'Catastrophic', 'Both pilots are incapacitated above 25,000 ft.', 'Unable to fly the descent.', 'Fatalities.']],
        [22, 7, 'Contain cabin pressure', 'Hold the pressure load in a non cylindrical cabin of several bays, with pressure walls between the cabin, the cargo holds and the aft body.', 'Unaware', 'One bay vents to its neighbor through the blow out panels', 'F', 'With no pressure difference on the ground the pressure walls carry no load.',
            ['Rapid decompression of the cabin', 'Hazardous', 'Loss of a door, window or panel; emergency descent.', 'Oxygen on; emergency descent.', 'Injuries from the decompression; hypoxia risk.', ['Climb, Cruise, Descent', 'Takeoff, Approach, Landing', 'Major', 'Differential pressure is low; the event is a loud leak.', 'Return to land.', 'Minor injuries possible.']],
            ['Failure of a pressure wall between bays', 'Catastrophic', 'A wall that carries bending, not hoop tension, fails and loads its neighbors; the centerbody structure is lost.', 'Not survivable.', 'Fatalities.', ['Climb, Cruise, Descent', 'Takeoff, Approach, Landing', 'Hazardous', 'Wall failure at low differential pressure; structure damaged but intact.', 'Land as soon as possible.', 'Serious injuries possible.']]],
        [23, 8, 'Detect and extinguish engine and APU fire', 'Detect fire in either nacelle or the APU bay and put it out.', 'Aware', 'One fire loop lost in one nacelle', 'A', '',
            ['Unextinguished engine fire', 'Catastrophic', 'A fire above the aft body burns through to the elevon actuators and the aft pressure wall.', 'Both bottles used; fire continues.', 'Fatalities.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Hazardous', 'Fire on the ground with the aircraft stopped; evacuation.', 'Evacuation.', 'Serious injuries possible.']],
            ['False engine fire warning', 'Major', 'A healthy engine is shut down and its bottles discharged.', 'Single engine diversion.', 'No effect.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Minor', 'Engine shut down on the ground; return to stand.', 'Checklist.', 'No effect.']]],
        [24, 8, 'Detect and suppress cargo hold fire', 'Detect and hold down a fire in the cargo holds beside the cabin for the full diversion time.', 'Aware', 'One smoke detector lost in one hold', 'A', '',
            ['Unsuppressed cargo hold fire', 'Catastrophic', 'The holds sit beside the cabin, not below it; a fire breaches the side wall into the cabin.', 'Suppressant exhausted before landing.', 'Fatalities.'],
            ['False cargo fire warning', 'Major', 'Suppressant discharged; diversion over water.', 'Diversion.', 'No effect.']],
        [25, 8, 'Detect and clear smoke', 'Detect smoke in the cabin, lavatories and equipment bays and clear it from the flight deck.', 'Aware', 'One equipment bay detector lost', 'A', '',
            ['Undetected smoke or fire in an equipment bay', 'Hazardous', 'An electrical fire grows unseen under the cabin floor.', 'First cue is smoke in the cabin.', 'Serious injuries possible.'],
            ['Smoke on the flight deck not cleared', 'Catastrophic', 'The pilots cannot see the instruments.', 'Unable to fly the aircraft.', 'Fatalities.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Major', 'Smoke on the flight deck with the aircraft on the ground; stop and evacuate.', 'Evacuation.', 'Minor injuries possible.']]],
        [26, 9, 'Feed fuel to the engines', 'Feed each engine from its own wing tank, with crossfeed.', 'Aware', 'One boost pump lost; suction feed available at low altitude', 'F', 'A feed loss on the ground stops the engines with the aircraft stationary or at taxi speed.',
            ['Fuel starvation of both engines', 'Catastrophic', 'Both engines flame out; forced landing.', 'Relight attempts; forced landing.', 'Fatalities.'],
            ['Fuel starvation of one engine', 'Major', 'One engine flames out with fuel on board.', 'Single engine diversion.', 'No effect.', ['Climb, Cruise, Descent', 'Takeoff, Approach, Landing', 'Hazardous', 'Engine loss at low speed and low height.', 'Engine failure drills near the ground.', 'Serious injuries possible.']]],
        [27, 9, 'Gauge and balance fuel', 'Measure fuel quantity and keep it balanced left to right and fore and aft.', 'Unaware', 'One tank quantity probe set lost', 'A', '',
            ['Loss of fuel quantity indication', 'Major', 'Fuel on board is estimated from fuel used.', 'Raised workload; diversion.', 'No effect.'],
            ['Misleading fuel quantity or undetected imbalance', 'Hazardous', 'Fuel exhaustion short of the destination, or a lateral imbalance that uses up roll authority.', 'No cue until low level warning.', 'Serious injuries; possible fatalities.']],
        [28, 9, 'Keep the fuel tanks safe', 'Keep ignition sources out of the tanks and the ullage inert.', 'Unaware', 'Inerting flow degraded; tanks drift toward flammable', 'A', '',
            ['Loss of fuel tank inerting', 'Minor', 'Tank flammability exposure rises; no ignition source is present by design.', 'Dispatch limitation.', 'No effect.'],
            ['Ignition source inside a fuel tank', 'Catastrophic', 'Tank explosion; loss of the outer wing.', 'Not survivable.', 'Fatalities.']],
        [29, 10, 'Generate and distribute electrical power', 'Supply 270 V DC and 115 V AC power from two engine generators each side and the APU generator.', 'Aware', 'One generator lost; load shed not required', 'A', '',
            ['Total loss of normal electrical power', 'Hazardous', 'Flight on emergency power; a fly by wire aircraft has minutes of battery without the ram air turbine.', 'Emergency electrical configuration; land as soon as possible.', 'Cabin services lost.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Minor', 'Power lost on the ground; aircraft stopped.', 'Checklist.', 'No effect.']],
            ['Bus voltage outside limits', 'Hazardous', 'Several computers on the same bus fail together.', 'Multiple unrelated warnings.', 'No direct effect.']],
        [30, 10, 'Generate and distribute hydraulic power', 'Supply three independent hydraulic systems for the elevons, gear and brakes.', 'Aware', 'One hydraulic system lost', 'A', '',
            ['Loss of all hydraulic power', 'Catastrophic', 'Only the electro hydrostatic backup on the primary elevons remains; if that is not available, control is lost.', 'Control through backup actuators only.', 'Fatalities if the backup is lost.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Major', 'No brakes or steering on the ground at low speed; accumulators only.', 'Stop on the accumulator.', 'Minor injuries possible.']],
            ['Loss of two hydraulic systems', 'Hazardous', 'Control surfaces at reduced rate; alternate gear extension; reduced braking.', 'High workload approach and landing.', 'Serious injuries possible on landing.']],
        [31, 10, 'Supply emergency power', 'Keep the flight controls, one display and the engine controls powered after the loss of normal power.', 'Unaware', 'Ram air turbine unavailable; batteries only', 'F', 'On the ground with normal power lost the aircraft is stopped and emergency power is not demanded for flight.',
            ['Loss of emergency power when needed', 'Catastrophic', 'With normal power already lost, the flight control computers go dark.', 'No control.', 'Fatalities.'],
            ['Emergency power source deploys or connects when not needed', 'Minor', 'Ram air turbine deployed in normal flight; drag and noise.', 'Checklist; continue.', 'No effect.']],
        [32, 11, 'Protect the leading edges from ice', 'Keep ice off the wing and centerbody leading edges.', 'Aware', 'One leading edge zone unprotected', { p: 'Takeoff, Climb, Descent, Approach, Landing', na: [['Standing, Taxi', 'Ground icing is cleared by de-icing fluid before takeoff; the airframe system is not the protection on the ground.'], ['Cruise', 'Cruise is flown above the altitudes where airframe icing occurs.']] }, '',
            ['Loss of leading edge ice protection in icing', 'Hazardous', 'Ice on a thick leading edge changes the pitching moment of a tailless aircraft.', 'Exit icing; approach at higher speed.', 'Serious injuries possible.'],
            ['Asymmetric ice protection', 'Major', 'Ice on one side only; roll trim used.', 'Raised workload.', 'No effect.']],
        [33, 11, 'Keep ice out of the engines', 'Protect the engine inlets and stop ice shed from the body ahead of them from entering the fans.', 'Aware', 'One inlet anti ice valve failed open', { p: 'Takeoff, Climb, Descent, Approach, Landing', na: [['Standing, Taxi', 'On the ground with the engines at idle, shed ice does not reach the inlets in damaging amounts.'], ['Cruise', 'Cruise is flown above the altitudes where airframe icing occurs.']] }, '',
            ['Loss of engine inlet ice protection', 'Major', 'Ice on one inlet; fan vibration and thrust loss on that engine.', 'Exit icing; possible shutdown.', 'No effect.'],
            ['Ice shed from the centerbody into both engines', 'Catastrophic', 'A sheet of ice from the upper surface ahead of the inlets is swallowed by both fans together.', 'Both engines damaged at once.', 'Fatalities.']],
        [34, 11, 'Keep the air data probes clear', 'Heat the pitot, static and angle of attack probes.', 'Unaware', 'One probe heater failed', 'F', 'Air data is not used for control or display decisions below taxi speed.',
            ['Loss of heating on all probes of one type', 'Hazardous', 'All airspeed or all angle of attack sources ice together; protections and displays lost.', 'Fly pitch and power.', 'Serious injuries possible.'],
            ['Probe heat fails on one side, undetected', 'Major', 'One side reads wrong; miscompare flagged.', 'Identify the bad side.', 'No effect.']],
        [35, 11, 'Withstand lightning and radio fields', 'Keep the flight critical electronics working through a lightning strike or a high intensity radio field.', 'Unaware', 'Shield or bond degraded on one harness', 'A', '',
            ['Loss of several electronic systems after a lightning strike', 'Catastrophic', 'A composite airframe carries less current; a common upset takes out redundant flight control channels.', 'Multiple systems lost at once.', 'Fatalities.'],
            ['Transient upset of one channel', 'Minor', 'One channel resets and recovers.', 'Momentary warning.', 'No effect.']],
        [36, 12, 'Open the exits and deploy the slides', 'Open the doors and inflate the slides so that everyone leaves in 90 seconds, in a cabin where some seats are far from any door.', 'Unaware', 'One door or slide unusable', { p: 'Standing, Taxi, Takeoff, Landing', na: [['Climb, Cruise, Descent, Approach', 'Evacuation takes place with the aircraft stopped on the ground.']] }, '',
            ['Exits or slides unusable on one side', 'Hazardous', 'Half the exits are lost; with wide bays the walk to the far side is long.', 'Redirect passengers through smoke.', 'Fatalities among those who cannot reach an exit.'],
            ['Slide deploys in flight or inside the cabin', 'Hazardous', 'A slide inflating in a doorway blocks it or injures the crew.', 'Cabin crew incapacitated at that door.', 'Serious injuries.', { p: 'Standing, Taxi, Takeoff, Climb, Cruise, Descent, Approach, Landing' }]],
        [37, 12, 'Light and mark the way out', 'Light the cabin and mark the route to each exit when normal power is lost, in a cabin with few windows.', 'Unaware', 'Emergency lighting lost in one bay', { p: 'Standing, Taxi, Takeoff, Landing', na: [['Climb, Cruise, Descent, Approach', 'Emergency escape lighting is needed with the aircraft stopped on the ground.']] }, '',
            ['Loss of emergency lighting and exit marking', 'Hazardous', 'A windowless cabin is dark; passengers cannot find the exits.', 'Evacuation by voice.', 'Fatalities possible in smoke.'],
            ['Exit signs point the wrong way', 'Major', 'Passengers queue at a blocked exit.', 'Redirect by voice.', 'Delay to evacuation.']],
        [38, 12, 'Talk to the cabin', 'Let the flight crew and cabin crew speak to each other and to the passengers.', 'Aware', 'Passenger address lost in one bay', 'A', '',
            ['Loss of cabin communication', 'Major', 'An evacuation or brace command does not reach every bay.', 'Megaphones and runners.', 'Delay in an emergency.'],
            ['Uncommanded evacuation signal', 'Hazardous', 'Passengers open doors with the engines running.', 'Engines shut down late.', 'Serious injuries on the ground.', { p: 'Standing, Taxi, Landing', na: [['Takeoff, Climb, Cruise, Descent, Approach', 'The doors cannot be opened against cabin pressure or during the takeoff roll; a false signal is canceled by the crew.']] }]],
        [39, 13, 'Communicate outside the aircraft', 'Talk to air traffic control and the airline by voice and data.', 'Aware', 'One radio lost', 'A', '',
            ['Loss of all external communication', 'Major', 'Lost communication procedures; reduced separation not available.', 'Raised workload.', 'No effect.'],
            ['Misleading datalink clearance', 'Major', 'The crew flies a clearance that was not issued.', 'Caught by read back in most cases.', 'No effect.']],
        [40, 14, 'Hold the cargo in place', 'Keep containers and pallets restrained in the two holds beside the cabin.', 'Unaware', 'One lock unlatched; adjacent locks carry the load', 'A', '',
            ['Cargo shifts in flight', 'Catastrophic', 'On a short aircraft with a narrow center of gravity range a shift aft cannot be trimmed.', 'Uncontrollable pitch up on rotation.', 'Fatalities.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Minor', 'A shift on the ground is found by the loaders or the weight and balance check.', 'Reload.', 'No effect.']],
            ['Cargo loaded outside limits, undetected', 'Hazardous', 'Takeoff with the center of gravity near the limit; trim set wrong.', 'Unexpected rotation behavior.', 'Serious injuries possible.']],
        [41, 15, 'Extend and retract the leading edge devices', 'Move the leading edge slats for takeoff and landing; the planform has no trailing edge flaps.', 'Aware', 'Slats jammed in position', 'F', 'Slat position is set and checked before takeoff; a ground failure is a no dispatch item.',
            ['Failure to extend the slats', 'Major', 'Approach speed up by 20 knots; longer landing distance.', 'Abnormal approach.', 'No effect.', { p: 'Approach, Landing', na: [['Standing, Taxi', 'Slat position is set and checked before takeoff; a ground failure is a no dispatch item.'], ['Takeoff, Climb, Cruise, Descent', 'Extension is demanded for the approach; takeoff with the slats not set is covered by the configuration warning (FC-32).']] }],
            ['Asymmetric or uncommanded slat movement', 'Catastrophic', 'One side stalls first; with elevons doing roll and pitch together the roll cannot be held near the ground.', 'Full roll input is not enough.', 'Fatalities.', ['Takeoff, Approach, Landing', 'Climb, Cruise, Descent', 'Hazardous', 'Uncommanded extension at high speed; buffet and structural load on the slat.', 'Slow down; land as soon as possible.', 'Injuries to anyone not seated.']]],
        [42, 16, 'Keep the doors closed and locked', 'Keep passenger, cargo and service doors closed, latched and locked, and show their state to the crew.', 'Aware', 'One door sensor failed', 'A', '',
            ['A door opens in flight', 'Catastrophic', 'A cargo door on the body side opens into the airflow ahead of an engine inlet; debris enters the engine and the pressure wall is lost.', 'Not controllable in the worst case.', 'Fatalities.', ['Takeoff, Climb, Cruise, Descent, Approach, Landing', 'Standing, Taxi', 'Minor', 'A door open on the ground is seen by the ground crew.', 'Close and check.', 'No effect.']],
            ['A door shown locked when it is not', 'Hazardous', 'Takeoff with an unlocked door; it may open as pressure builds.', 'No warning.', 'Serious injuries; possible fatalities.']]
    ];
    // ---------------------------------------------------------------- systems
    // [code, name, role, [functions], [items: name, type, DAL, failure rate per hour, 'S' if software], [failure conditions: description, severity, aircraft FC number, sub-function, function index, fault tree]]
    // Fault tree: numbers are this system's items (1 based); @CODE-n links the tree of failure condition n of another system.
    const SYS = [
        ['fcs', 'Flight Control System', 'function', ['Control pitch attitude', 'Control roll attitude', 'Control yaw and sideslip', 'Protect the flight envelope', 'Dump lift on the ground'], [
            ['Primary flight control computer 1', 'Computing', 'A', 2.0e-5], ['Primary flight control computer 2', 'Computing', 'A', 2.0e-5], ['Primary flight control computer 3', 'Computing', 'A', 2.0e-5],
            ['Backup flight control computer (dissimilar)', 'Computing', 'A', 1.5e-5], ['Flight control law software, primary', 'Computing', 'A', 1.0e-6, 'S'], ['Flight control law software, backup (dissimilar)', 'Computing', 'A', 1.0e-6, 'S'],
            ['Inboard elevon actuator, left, hydraulic', 'Hydraulic', 'A', 3.0e-5], ['Inboard elevon actuator, left, electro hydrostatic', 'Electromechanical', 'A', 4.0e-5],
            ['Inboard elevon actuator, right, hydraulic', 'Hydraulic', 'A', 3.0e-5], ['Inboard elevon actuator, right, electro hydrostatic', 'Electromechanical', 'A', 4.0e-5],
            ['Outboard elevon actuator pair, left', 'Hydraulic', 'A', 3.0e-5], ['Outboard elevon actuator pair, right', 'Hydraulic', 'A', 3.0e-5],
            ['Winglet rudder actuator, left', 'Hydraulic', 'A', 3.5e-5], ['Winglet rudder actuator, right', 'Hydraulic', 'A', 3.5e-5], ['Split drag rudder actuator pair', 'Hydraulic', 'B', 4.0e-5],
            ['Spoiler actuator set', 'Hydraulic', 'A', 4.5e-5], ['Side stick unit, captain', 'Sensing', 'A', 8.0e-6], ['Side stick unit, first officer', 'Sensing', 'A', 8.0e-6],
            ['Actuator control electronics, channel A', 'Computing', 'A', 1.8e-5], ['Actuator control electronics, channel B', 'Computing', 'A', 1.8e-5], ['Rudder pedal unit', 'Sensing', 'A', 6.0e-6]], [
            ['Loss of pitch control output', 'Catastrophic', 1, 1, 0, 'OR(AND(7,8,9,10),AND(1,2,3,4),AND(19,20,4),AND(17,18))'],
            ['Uncommanded or reversed pitch output', 'Catastrophic', 2, 1, 0, 'OR(AND(5,6),AND(19,20,4),AND(7,9,10))'],
            ['Loss of roll control output', 'Catastrophic', 3, 2, 1, 'OR(AND(11,12,16),AND(1,2,3,4),AND(19,20,4))'],
            ['Uncommanded roll output', 'Hazardous', 4, 2, 1, 'OR(AND(11,19),AND(12,20),AND(5,6))'],
            ['Loss of yaw control output', 'Catastrophic', 5, 3, 2, 'OR(AND(13,14,15),AND(1,2,3,4),AND(21,5))'],
            ['Uncommanded yaw output', 'Hazardous', 6, 3, 2, 'OR(AND(13,19),AND(14,20),AND(15,20))'],
            ['Loss of envelope protection', 'Hazardous', 7, 4, 3, 'OR(AND(1,2,3),AND(5,4),@ADR-1)'],
            ['Envelope protection acts on false data', 'Catastrophic', 8, 4, 3, 'OR(AND(5,6),@ADR-2)'],
            ['Loss of lift dump', 'Major', 17, 9, 4, 'OR(16,AND(1,2,3))'],
            ['Uncommanded spoiler or drag rudder deployment', 'Catastrophic', 18, 9, 4, 'OR(AND(16,19,20),AND(15,19,20),AND(5,6))']]],
        ['hlf', 'High Lift System', 'function', ['Move the leading edge slats', 'Detect slat asymmetry'], [
            ['Slat power drive unit', 'Electromechanical', 'A', 3.0e-5], ['Slat control computer 1', 'Computing', 'A', 2.0e-5], ['Slat control computer 2', 'Computing', 'A', 2.0e-5],
            ['Slat torque shaft and gearboxes, left', 'Structural', 'A', 8.0e-6], ['Slat torque shaft and gearboxes, right', 'Structural', 'A', 8.0e-6], ['Wing tip brake, left', 'Electromechanical', 'A', 1.2e-5], ['Wing tip brake, right', 'Electromechanical', 'A', 1.2e-5],
            ['Slat asymmetry sensor set, left', 'Sensing', 'A', 1.0e-5], ['Slat asymmetry sensor set, right', 'Sensing', 'A', 1.0e-5], ['Slat high speed inhibit, independent of the control computers', 'Computing', 'A', 1.0e-5]], [
            ['Slats fail to extend', 'Major', 81, 41, 0, 'OR(1,AND(2,3),4,5)'],
            ['Slat asymmetry not arrested', 'Catastrophic', 82, 41, 1, 'OR(AND(4,OR(6,8)),AND(5,OR(7,9)),AND(2,3,1))'],
            ['Uncommanded slat extension at high speed', 'Hazardous', 82, 41, 0, 'AND(OR(2,3),1,10)']]],
        ['prp', 'Propulsion', 'function', ['Generate forward thrust', 'Balance thrust and its pitch effect'], [
            ['Thrust pitch compensation function', 'Computing', 'B', 5.0e-6, 'S'], ['Thrust lever unit, sensor channel A', 'Sensing', 'A', 6.0e-6], ['Common fuel contamination', 'Fluid', 'A', 2.0e-8], ['Engine vibration and health monitor', 'Sensing', 'C', 3.0e-5], ['Thrust lever unit, sensor channel B', 'Sensing', 'A', 6.0e-6]], [
            ['Loss of thrust from both engines', 'Catastrophic', 11, 6, 0, 'OR(AND(@PRP1-1,@PRP2-1),3,@FUE-1)'],
            ['Thrust not as commanded', 'Hazardous', 12, 6, 0, 'OR(@PRP1-2,@PRP2-2,AND(2,5))'],
            ['Loss of thrust pitch compensation', 'Major', 13, 7, 1, 'OR(1,@ADR-1)'],
            ['Thrust asymmetry not detected', 'Hazardous', 14, 7, 1, 'AND(OR(@PRP1-1,@PRP2-1),OR(4,@CAS-2))']]],
        ['prp1', 'Powerplant 1, left', 'function', ['Deliver thrust, powerplant 1'], [
            ['Engine 1 core and fan', 'Propulsion', 'A', 8.0e-6], ['Engine 1 electronic control, channel A', 'Computing', 'A', 2.5e-5], ['Engine 1 electronic control, channel B', 'Computing', 'A', 2.5e-5], ['Engine 1 fuel metering unit', 'Fluid', 'A', 1.2e-5], ['Engine 1 permanent magnet alternator', 'Electrical', 'A', 1.0e-5]], [
            ['In flight shutdown of powerplant 1', 'Major', 11, 6, 0, 'OR(1,AND(2,3),4)'],
            ['Powerplant 1 thrust not as commanded', 'Hazardous', 12, 6, 0, 'OR(AND(2,3),AND(4,2))']]],
        ['prp2', 'Powerplant 2, right', 'function', ['Deliver thrust, powerplant 2'], [
            ['Engine 2 core and fan', 'Propulsion', 'A', 8.0e-6], ['Engine 2 electronic control, channel A', 'Computing', 'A', 2.5e-5], ['Engine 2 electronic control, channel B', 'Computing', 'A', 2.5e-5], ['Engine 2 fuel metering unit', 'Fluid', 'A', 1.2e-5], ['Engine 2 permanent magnet alternator', 'Electrical', 'A', 1.0e-5]], [
            ['In flight shutdown of powerplant 2', 'Major', 11, 6, 0, 'OR(1,AND(2,3),4)'],
            ['Powerplant 2 thrust not as commanded', 'Hazardous', 12, 6, 0, 'OR(AND(2,3),AND(4,2))']]],
        ['trv', 'Thrust Reverser System', 'function', ['Reverse thrust on the ground', 'Keep the reversers stowed in flight'], [
            ['Reverser actuation, engine 1', 'Hydraulic', 'B', 4.0e-5], ['Reverser actuation, engine 2', 'Hydraulic', 'B', 4.0e-5], ['Primary lock, each reverser', 'Electromechanical', 'A', 6.0e-6], ['Secondary lock, each reverser', 'Electromechanical', 'A', 6.0e-6],
            ['Tertiary lock, each reverser', 'Electromechanical', 'A', 6.0e-6], ['Isolation control valve', 'Hydraulic', 'A', 8.0e-6], ['Reverser control logic', 'Computing', 'A', 3.0e-6, 'S']], [
            ['Loss of reverse thrust', 'Minor', 21, 11, 0, 'OR(1,2,6)'],
            ['Reverser deploys in flight', 'Catastrophic', 22, 11, 1, 'AND(3,4,5,OR(6,7))']]],
        ['fue', 'Fuel System', 'resource', ['Feed fuel to the engines', 'Gauge and balance fuel', 'Transfer fuel for center of gravity control'], [
            ['Boost pump A, left tank', 'Fluid', 'A', 4.0e-5], ['Boost pump B, left tank', 'Fluid', 'A', 4.0e-5], ['Boost pump A, right tank', 'Fluid', 'A', 4.0e-5], ['Boost pump B, right tank', 'Fluid', 'A', 4.0e-5],
            ['Crossfeed valve', 'Fluid', 'A', 5.0e-6], ['Fuel quantity processor, channel 1', 'Computing', 'A', 2.0e-5], ['Fuel quantity processor, channel 2', 'Computing', 'A', 2.0e-5], ['Tank probe set, left', 'Sensing', 'B', 1.5e-5], ['Tank probe set, right', 'Sensing', 'B', 1.5e-5],
            ['Trim transfer pump pair', 'Fluid', 'A', 3.0e-5], ['Trim transfer control function', 'Computing', 'A', 2.0e-6, 'S'], ['Engine feed line, left', 'Fluid', 'A', 2.0e-7], ['Engine feed line, right', 'Fluid', 'A', 2.0e-7], ['Low level sensor, independent, each tank', 'Sensing', 'A', 1.0e-5]], [
            ['Loss of fuel feed to both engines', 'Catastrophic', 51, 26, 0, 'OR(AND(OR(AND(1,2),12),OR(AND(3,4),13)),AND(5,OR(12,13)))'],
            ['Loss of fuel feed to one engine', 'Major', 52, 26, 0, 'OR(AND(1,2),AND(3,4),12,13)'],
            ['Loss of fuel quantity indication', 'Major', 53, 27, 1, 'AND(6,7)'],
            ['Misleading fuel quantity', 'Hazardous', 54, 27, 1, 'AND(OR(8,9,AND(6,7)),14)'],
            ['Loss of trim transfer', 'Major', 9, 5, 2, 'OR(10,11)'],
            ['Uncommanded fuel transfer moves the center of gravity out of limits', 'Catastrophic', 10, 5, 2, 'AND(11,OR(6,7),14)']]],
        ['ing', 'Fuel Tank Inerting System', 'function', ['Keep the tank ullage inert', 'Keep ignition sources out of the tanks'], [
            ['Air separation module', 'Pneumatic', 'B', 6.0e-5], ['Oxygen sensor, each tank', 'Sensing', 'B', 3.0e-5], ['In tank wiring energy limiter (barrier)', 'Electrical', 'A', 1.0e-6], ['Pump thermal cut out', 'Electrical', 'A', 2.0e-6], ['Tank bonding and static dissipation', 'Structural', 'A', 5.0e-7]], [
            ['Loss of inerting', 'Minor', 55, 28, 0, 'OR(1,2)'],
            ['Ignition source inside a tank with flammable ullage', 'Catastrophic', 56, 28, 1, 'AND(OR(1,2),OR(3,4,5))']]],
        ['eps', 'Electrical Power System', 'resource', ['Generate electrical power', 'Distribute electrical power'], [
            ['Variable frequency generator 1, left engine', 'Electrical', 'A', 8.0e-5], ['Variable frequency generator 2, left engine', 'Electrical', 'A', 8.0e-5], ['Variable frequency generator 3, right engine', 'Electrical', 'A', 8.0e-5], ['Variable frequency generator 4, right engine', 'Electrical', 'A', 8.0e-5],
            ['APU generator', 'Electrical', 'B', 1.0e-4], ['Left main bus and contactors', 'Electrical', 'A', 4.0e-6], ['Right main bus and contactors', 'Electrical', 'A', 4.0e-6], ['Bus power control unit 1', 'Computing', 'A', 2.0e-5], ['Bus power control unit 2', 'Computing', 'A', 2.0e-5],
            ['Generator control unit set', 'Control', 'A', 3.0e-5], ['270 V rectifier unit, left', 'Electrical', 'A', 2.5e-5], ['270 V rectifier unit, right', 'Electrical', 'A', 2.5e-5], ['Bus tie contactor', 'Electrical', 'A', 6.0e-6]], [
            ['Total loss of normal electrical generation', 'Hazardous', 57, 29, 0, 'OR(AND(1,2,3,4),AND(6,7),AND(8,9))'],
            ['Loss of one main bus', 'Major', 57, 29, 1, 'OR(6,AND(1,2,13),8)'],
            ['Overvoltage on a main bus', 'Hazardous', 58, 29, 1, 'AND(10,OR(8,9))'],
            ['Loss of 270 V supply to the flight control actuators', 'Catastrophic', 1, 1, 1, 'AND(11,12,@EMP-2)']]],
        ['emp', 'Emergency Power System', 'resource', ['Supply emergency power'], [
            ['Ram air turbine and generator', 'Electrical', 'A', 2.0e-4], ['Ram air turbine deployment actuator', 'Electromechanical', 'A', 5.0e-5], ['Flight control battery 1', 'Electrical', 'A', 3.0e-5], ['Flight control battery 2', 'Electrical', 'A', 3.0e-5],
            ['Main battery', 'Electrical', 'B', 3.0e-5], ['Emergency bus and automatic transfer', 'Electrical', 'A', 8.0e-6], ['Battery charger and monitor', 'Electrical', 'B', 4.0e-5]], [
            ['Loss of emergency power', 'Catastrophic', 61, 31, 0, 'AND(@EPS-1,OR(AND(OR(1,2),AND(3,4)),6))'],
            ['Emergency power not available on demand (latent)', 'Hazardous', 61, 31, 0, 'OR(AND(OR(1,2),AND(3,4)),6)'],
            ['Uncommanded ram air turbine deployment', 'Minor', 62, 31, 0, 'OR(2,6)']]],
        ['hyd', 'Hydraulic Power System', 'resource', ['Generate hydraulic power', 'Distribute hydraulic power'], [
            ['Hydraulic fluid, common contamination', 'Fluid', 'A', 5.0e-8], ['Priority valve set', 'Hydraulic', 'B', 1.0e-5], ['Hydraulic monitoring and indication', 'Sensing', 'C', 2.0e-5]], [
            ['Loss of all three hydraulic systems', 'Catastrophic', 59, 30, 0, 'OR(AND(@HYDA-1,@HYDB-1,@HYDC-1),1)'],
            ['Loss of two hydraulic systems', 'Hazardous', 60, 30, 0, 'OR(AND(@HYDA-1,@HYDB-1),AND(@HYDA-1,@HYDC-1),AND(@HYDB-1,@HYDC-1))']]],
        ['hyda', 'Hydraulic System A', 'resource', ['Supply hydraulic pressure, system A'], [
            ['Engine driven pump, system A (engine 1)', 'Hydraulic', 'A', 6.0e-5], ['Electric motor pump, system A', 'Hydraulic', 'A', 8.0e-5], ['Reservoir and accumulator, system A', 'Hydraulic', 'A', 1.0e-5], ['Lines and fittings, system A', 'Hydraulic', 'A', 4.0e-6]], [
            ['Loss of hydraulic system A', 'Major', 60, 30, 0, 'OR(AND(1,2),3,4)']]],
        ['hydb', 'Hydraulic System B', 'resource', ['Supply hydraulic pressure, system B'], [
            ['Engine driven pump, system B (engine 2)', 'Hydraulic', 'A', 6.0e-5], ['Electric motor pump, system B', 'Hydraulic', 'A', 8.0e-5], ['Reservoir and accumulator, system B', 'Hydraulic', 'A', 1.0e-5], ['Lines and fittings, system B', 'Hydraulic', 'A', 4.0e-6]], [
            ['Loss of hydraulic system B', 'Major', 60, 30, 0, 'OR(AND(1,2),3,4)']]],
        ['hydc', 'Hydraulic System C', 'resource', ['Supply hydraulic pressure, system C'], [
            ['Electric motor pump 1, system C', 'Hydraulic', 'A', 8.0e-5], ['Electric motor pump 2, system C', 'Hydraulic', 'A', 8.0e-5], ['Reservoir and accumulator, system C', 'Hydraulic', 'A', 1.0e-5], ['Lines and fittings, system C', 'Hydraulic', 'A', 4.0e-6]], [
            ['Loss of hydraulic system C', 'Major', 60, 30, 0, 'OR(AND(1,2),3,4)']]],
        ['ldg', 'Landing Gear System', 'function', ['Extend and lock the gear', 'Retract and hold the gear', 'Indicate gear position'], [
            ['Gear control and interface unit 1', 'Computing', 'A', 2.0e-5], ['Gear control and interface unit 2', 'Computing', 'A', 2.0e-5], ['Gear selector valve', 'Hydraulic', 'A', 1.2e-5], ['Main gear retraction actuator, each', 'Hydraulic', 'A', 1.5e-5],
            ['Nose gear retraction actuator', 'Hydraulic', 'A', 1.5e-5], ['Uplock release, alternate (free fall)', 'Electromechanical', 'A', 2.0e-5], ['Down lock and brace, each gear', 'Structural', 'A', 2.0e-6], ['Down lock proximity sensor set A', 'Sensing', 'A', 1.2e-5],
            ['Down lock proximity sensor set B', 'Sensing', 'A', 1.2e-5], ['Weight on wheels sensor set', 'Sensing', 'A', 1.0e-5], ['Ground lock and lever interlock', 'Electromechanical', 'A', 4.0e-6]], [
            ['Gear fails to extend', 'Hazardous', 23, 12, 0, 'AND(OR(3,4,5,AND(1,2),@HYD-2),6)'],
            ['Gear shown locked when it is not', 'Hazardous', 24, 12, 2, 'AND(7,8,9)'],
            ['Gear fails to retract', 'Major', 25, 13, 1, 'OR(3,4,5,AND(1,2))'],
            ['Gear retracts on the ground', 'Hazardous', 26, 13, 1, 'AND(OR(AND(1,2),3),10,11)']]],
        ['brk', 'Wheels and Brakes System', 'function', ['Brake the wheels', 'Prevent wheel skid'], [
            ['Brake control unit, channel 1', 'Computing', 'A', 2.5e-5], ['Brake control unit, channel 2', 'Computing', 'A', 2.5e-5], ['Normal brake servo valve set', 'Hydraulic', 'A', 2.0e-5], ['Alternate brake servo valve set', 'Hydraulic', 'A', 2.0e-5],
            ['Brake accumulator', 'Hydraulic', 'A', 1.0e-5], ['Wheel speed transducer set', 'Sensing', 'B', 2.0e-5], ['Brake pedal transducer, captain', 'Sensing', 'A', 8.0e-6], ['Brake pedal transducer, first officer', 'Sensing', 'A', 8.0e-6], ['Carbon brake assembly, each wheel', 'Structural', 'A', 5.0e-6], ['Main wheel tire, each', 'Structural', 'B', 2.0e-5]], [
            ['Loss of normal and alternate braking', 'Hazardous', 15, 8, 0, 'OR(AND(OR(1,3),OR(2,4)),AND(7,8),AND(@HYDA-1,@HYDB-1,5))'],
            ['Uncommanded brake application', 'Hazardous', 16, 8, 0, 'OR(AND(1,2),AND(3,6))'],
            ['Loss of anti skid', 'Major', 15, 8, 1, 'OR(6,AND(1,2))'],
            ['Asymmetric braking', 'Hazardous', 16, 8, 0, 'OR(AND(3,6),AND(4,6))']]],
        ['str', 'Nose Wheel Steering System', 'function', ['Steer on the ground'], [
            ['Steering control unit', 'Computing', 'B', 2.5e-5], ['Steering servo valve', 'Hydraulic', 'B', 2.0e-5], ['Steering actuator', 'Hydraulic', 'B', 1.5e-5], ['Steering feedback sensor, dual', 'Sensing', 'B', 1.0e-5], ['Steering monitor and shut off valve', 'Hydraulic', 'A', 8.0e-6]], [
            ['Loss of steering', 'Major', 19, 10, 0, 'OR(1,2,3)'],
            ['Uncommanded steering not shut off', 'Hazardous', 20, 10, 0, 'AND(OR(1,2,4),5)']]],
        ['avi', 'Avionics and Displays', 'function', ['Display primary flight data', 'Host the integrated avionics applications'], [
            ['Display unit, captain primary', 'Display', 'A', 4.0e-5], ['Display unit, first officer primary', 'Display', 'A', 4.0e-5], ['Display unit, center', 'Display', 'B', 4.0e-5], ['Integrated modular avionics cabinet 1', 'Computing', 'A', 3.0e-5],
            ['Integrated modular avionics cabinet 2', 'Computing', 'A', 3.0e-5], ['Graphics generation software', 'Computing', 'A', 1.0e-6, 'S'], ['Integrated standby instrument', 'Display', 'A', 3.0e-5], ['Avionics data network, router pair A', 'Computing', 'A', 1.5e-5], ['Avionics data network, router pair B', 'Computing', 'A', 1.5e-5],
            ['Flight data comparison monitor', 'Computing', 'A', 2.0e-6, 'S']], [
            ['Loss of all primary displays', 'Hazardous', 27, 14, 0, 'OR(AND(1,2,3),AND(4,5),AND(8,9))'],
            ['Loss of all flight data including standby', 'Catastrophic', 27, 14, 0, 'AND(OR(@AVI-1,@ADR-1),7)'],
            ['Misleading display on both sides', 'Catastrophic', 28, 14, 0, 'OR(AND(6,10),@ADR-2)'],
            ['Misleading display on one side, not flagged', 'Major', 28, 14, 0, 'AND(OR(1,2),10)']]],
        ['adr', 'Air Data and Inertial Reference System', 'resource', ['Measure air data', 'Measure attitude and inertial data'], [
            ['Air data module 1', 'Sensing', 'A', 2.5e-5], ['Air data module 2', 'Sensing', 'A', 2.5e-5], ['Air data module 3', 'Sensing', 'A', 2.5e-5], ['Inertial reference unit 1', 'Sensing', 'A', 2.0e-5], ['Inertial reference unit 2', 'Sensing', 'A', 2.0e-5], ['Inertial reference unit 3', 'Sensing', 'A', 2.0e-5],
            ['Angle of attack vane 1', 'Sensing', 'A', 3.0e-5], ['Angle of attack vane 2', 'Sensing', 'A', 3.0e-5], ['Angle of attack vane 3', 'Sensing', 'A', 3.0e-5], ['Air data voting and monitoring software', 'Computing', 'A', 1.0e-6, 'S'], ['Common probe icing', 'Sensing', 'A', 1.0e-7]], [
            ['Loss of all air data or all inertial data', 'Hazardous', 27, 14, 0, 'OR(AND(1,2,3),AND(4,5,6),11)'],
            ['Erroneous air data or angle of attack accepted by the voter', 'Catastrophic', 28, 14, 0, 'OR(AND(OR(AND(1,2),AND(1,3),AND(2,3)),10),AND(OR(AND(7,8),AND(7,9),AND(8,9)),10),AND(11,10))'],
            ['Loss of one air data channel', 'Minor', 27, 14, 0, 'OR(1,2,3)']]],
        ['nav', 'Navigation System', 'function', ['Determine position', 'Guide along the route and approach'], [
            ['Multi mode receiver 1', 'Communication', 'B', 4.0e-5], ['Multi mode receiver 2', 'Communication', 'B', 4.0e-5], ['Flight management function 1', 'Computing', 'B', 5.0e-6, 'S'], ['Flight management function 2', 'Computing', 'B', 5.0e-6, 'S'], ['Navigation database', 'Computing', 'B', 1.0e-6, 'S'], ['Radio altimeter 1', 'Sensing', 'A', 3.0e-5], ['Radio altimeter 2', 'Sensing', 'A', 3.0e-5]], [
            ['Loss of navigation', 'Major', 29, 15, 0, 'OR(AND(1,2),AND(3,4))'],
            ['Misleading position on approach', 'Hazardous', 30, 15, 1, 'OR(5,AND(3,4),AND(1,2))'],
            ['Erroneous radio altitude', 'Hazardous', 36, 18, 1, 'AND(6,7)']]],
        ['cas', 'Crew Alerting System', 'function', ['Alert the crew', 'Warn of unsafe configuration'], [
            ['Flight warning function 1', 'Computing', 'A', 3.0e-6, 'S'], ['Flight warning function 2', 'Computing', 'A', 3.0e-6, 'S'], ['Aural warning generator pair', 'Communication', 'A', 2.0e-5], ['Master warning and caution lights', 'Display', 'B', 1.0e-5], ['Takeoff configuration monitor', 'Computing', 'A', 2.0e-6, 'S'], ['Takeoff attempted in an unsafe configuration (initiating event)', 'Event', 'A', 1.0e-6]], [
            ['Loss of crew alerting', 'Major', 31, 16, 0, 'OR(AND(1,2),AND(3,4))'],
            ['An unsafe state is not alerted', 'Hazardous', 32, 16, 0, 'OR(AND(1,2),AND(3,4))'],
            ['Takeoff with an unsafe configuration not warned', 'Hazardous', 32, 16, 1, 'AND(6,OR(5,AND(1,2)))']]],
        ['sur', 'Surveillance System', 'function', ['Warn of terrain', 'Warn of traffic', 'Detect weather and windshear'], [
            ['Terrain awareness function', 'Computing', 'B', 8.0e-6, 'S'], ['Traffic collision avoidance processor', 'Computing', 'B', 3.0e-5], ['Transponder 1', 'Communication', 'B', 4.0e-5], ['Transponder 2', 'Communication', 'B', 4.0e-5], ['Weather radar', 'Sensing', 'C', 8.0e-5], ['Terrain database', 'Computing', 'B', 1.0e-6, 'S']], [
            ['Loss of terrain and traffic warning', 'Major', 33, 17, 0, 'OR(AND(1,2),AND(3,4))'],
            ['False or missed resolution advisory', 'Hazardous', 34, 17, 1, 'OR(2,AND(3,4))'],
            ['Missed terrain warning', 'Hazardous', 34, 17, 0, 'OR(1,6)']]],
        ['afs', 'Automatic Flight System', 'function', ['Fly the aircraft automatically', 'Land automatically'], [
            ['Autopilot function, channel 1', 'Computing', 'A', 4.0e-6, 'S'], ['Autopilot function, channel 2', 'Computing', 'A', 4.0e-6, 'S'], ['Autothrust function', 'Computing', 'B', 5.0e-6, 'S'], ['Autopilot disconnect and monitor', 'Computing', 'A', 2.0e-6, 'S'], ['Mode control panel', 'Display', 'B', 2.5e-5]], [
            ['Loss of automatic flight', 'Minor', 35, 18, 0, 'OR(AND(1,2),5)'],
            ['Loss of automatic landing below decision height', 'Major', 35, 18, 1, 'OR(1,2,@NAV-3)'],
            ['Autopilot hardover not detected', 'Hazardous', 36, 18, 0, 'AND(OR(1,2),4)']]],
        ['ecs', 'Air Conditioning System', 'function', ['Supply cabin air', 'Control cabin temperature', 'Cool the equipment bays'], [
            ['Air conditioning pack 1', 'Pneumatic', 'B', 1.2e-4], ['Air conditioning pack 2', 'Pneumatic', 'B', 1.2e-4], ['Cabin air compressor set (electric)', 'Electromechanical', 'B', 9.0e-5], ['Recirculation fan and filter set', 'Electromechanical', 'C', 6.0e-5],
            ['Pack controller pair', 'Computing', 'B', 3.0e-5], ['Avionics cooling fan pair', 'Electromechanical', 'B', 5.0e-5], ['Ozone converter and air quality sensor', 'Sensing', 'C', 4.0e-5], ['Trim air valve set', 'Pneumatic', 'C', 5.0e-5]], [
            ['Loss of both packs', 'Major', 39, 20, 0, 'OR(AND(1,2),3,5)'],
            ['Contaminated air supplied to the cabin', 'Hazardous', 40, 20, 0, 'AND(OR(1,2,3),7)'],
            ['Loss of equipment bay cooling', 'Major', 39, 20, 2, 'OR(6,AND(1,2))'],
            ['Cabin overheat', 'Minor', 40, 20, 1, 'OR(8,5)']]],
        ['prs', 'Cabin Pressure Control System', 'function', ['Control cabin pressure', 'Relieve over and under pressure'], [
            ['Cabin pressure controller 1', 'Computing', 'A', 2.0e-5], ['Cabin pressure controller 2', 'Computing', 'A', 2.0e-5], ['Outflow valve, forward', 'Pneumatic', 'A', 2.5e-5], ['Outflow valve, aft', 'Pneumatic', 'A', 2.5e-5],
            ['Positive pressure relief valve 1', 'Pneumatic', 'A', 5.0e-6], ['Positive pressure relief valve 2', 'Pneumatic', 'A', 5.0e-6], ['Negative pressure relief valve set', 'Pneumatic', 'A', 5.0e-6], ['Cabin altitude warning sensor (independent)', 'Sensing', 'A', 1.0e-5], ['Manual pressure control', 'Control', 'B', 1.0e-5]], [
            ['Loss of pressure control', 'Hazardous', 37, 19, 0, 'OR(AND(1,2,9),AND(3,4))'],
            ['Excessive cabin pressure', 'Catastrophic', 38, 19, 1, 'AND(OR(AND(1,2),AND(3,4)),5,6)'],
            ['Slow depressurization not warned', 'Hazardous', 37, 19, 0, 'AND(OR(1,2,3,4),8)']]],
        ['oxy', 'Oxygen System', 'resource', ['Supply crew oxygen', 'Supply passenger oxygen'], [
            ['Crew oxygen cylinder and regulator', 'Pneumatic', 'A', 1.0e-5], ['Crew quick donning mask, captain', 'Pneumatic', 'A', 8.0e-6], ['Passenger oxygen generator set, per bay', 'Pneumatic', 'B', 2.0e-5], ['Mask deployment controller', 'Computing', 'B', 1.5e-5], ['Altitude pressure sensor (automatic deployment)', 'Sensing', 'B', 1.0e-5], ['Manual deployment switch', 'Control', 'B', 5.0e-6], ['Crew quick donning mask, first officer', 'Pneumatic', 'A', 8.0e-6]], [
            ['Loss of passenger oxygen', 'Hazardous', 41, 21, 1, 'AND(@PRS-1,OR(3,AND(OR(4,5),6)))'],
            ['Loss of crew oxygen', 'Catastrophic', 42, 21, 0, 'AND(@PRS-1,OR(1,AND(2,7)))'],
            ['Passenger masks do not drop in one bay', 'Major', 41, 21, 1, 'AND(@PRS-1,OR(3,4))']]],
        ['pvs', 'Pressure Vessel and Bay Venting', 'function', ['Contain cabin pressure', 'Vent a failed bay safely'], [
            ['Pressure wall, cabin to left cargo hold', 'Structural', 'A', 1.0e-8], ['Pressure wall, cabin to right cargo hold', 'Structural', 'A', 1.0e-8], ['Aft pressure wall', 'Structural', 'A', 1.0e-8], ['Blow out vent set, cabin bays', 'Structural', 'A', 5.0e-6],
            ['Cabin window and frame, each', 'Structural', 'A', 2.0e-8], ['Bay differential pressure sensor set', 'Sensing', 'B', 2.0e-5], ['Upper skin joint, centerbody', 'Structural', 'A', 1.0e-8]], [
            ['Rapid decompression', 'Hazardous', 43, 22, 0, 'OR(5,@DRS-1,7)'],
            ['Pressure wall failure not relieved', 'Catastrophic', 44, 22, 1, 'OR(AND(OR(1,2,3),4),AND(@PRS-2,4))'],
            ['Blow out panels open when not needed', 'Major', 43, 22, 1, 'OR(4,6)']]],
        ['fpr', 'Fire Protection System', 'function', ['Detect and extinguish engine and APU fire', 'Detect and suppress cargo fire', 'Detect smoke'], [
            ['Engine fire detection loop A, each nacelle', 'Sensing', 'A', 2.0e-5], ['Engine fire detection loop B, each nacelle', 'Sensing', 'A', 2.0e-5], ['Engine fire bottle 1', 'Fluid', 'A', 1.0e-5], ['Engine fire bottle 2', 'Fluid', 'A', 1.0e-5], ['Fire detection control unit', 'Computing', 'A', 2.0e-5],
            ['Cargo smoke detector set, left hold', 'Sensing', 'B', 3.0e-5], ['Cargo smoke detector set, right hold', 'Sensing', 'B', 3.0e-5], ['Cargo suppression bottles, high rate', 'Fluid', 'A', 1.0e-5], ['Cargo suppression bottles, metered', 'Fluid', 'A', 1.5e-5],
            ['Equipment bay smoke detector set', 'Sensing', 'B', 3.0e-5], ['Lavatory and cabin smoke detector set', 'Sensing', 'B', 4.0e-5], ['Engine fire wall and pylon seal', 'Structural', 'A', 1.0e-7], ['Cargo hold liner', 'Structural', 'A', 1.0e-7], ['Flight deck smoke removal valve', 'Pneumatic', 'B', 2.0e-5], ['Fire starts in a cargo hold (initiating event)', 'Event', 'A', 1.0e-7], ['Engine fire starts (initiating event)', 'Event', 'A', 1.0e-6], ['Fire starts in an equipment bay (initiating event)', 'Event', 'A', 1.0e-7]], [
            ['Engine fire not detected', 'Hazardous', 45, 23, 0, 'AND(16,OR(AND(1,2),5))'],
            ['Engine fire not extinguished', 'Catastrophic', 45, 23, 0, 'AND(16,OR(AND(3,4),12))'],
            ['False engine fire warning', 'Major', 46, 23, 0, 'OR(AND(1,2),5)'],
            ['Cargo fire not detected', 'Hazardous', 47, 24, 1, 'AND(15,OR(6,7))'],
            ['Cargo fire not suppressed for the diversion time', 'Catastrophic', 47, 24, 1, 'AND(15,OR(AND(8,9),13))'],
            ['False cargo fire warning', 'Major', 48, 24, 1, 'OR(6,7)'],
            ['Equipment bay smoke not detected', 'Hazardous', 49, 25, 2, 'AND(17,OR(10,5))'],
            ['Flight deck smoke not cleared', 'Catastrophic', 50, 25, 2, 'AND(17,14,OR(@ECS-1,10))']]],
        ['ips', 'Ice and Rain Protection System', 'function', ['Protect the leading edges', 'Protect the engine inlets', 'Heat the air data probes', 'Detect ice'], [
            ['Electro thermal leading edge heater mat set, left', 'Electrical', 'B', 6.0e-5], ['Electro thermal leading edge heater mat set, right', 'Electrical', 'B', 6.0e-5], ['Ice protection controller 1', 'Computing', 'B', 3.0e-5], ['Ice protection controller 2', 'Computing', 'B', 3.0e-5],
            ['Ice detector 1', 'Sensing', 'A', 3.0e-5], ['Ice detector 2', 'Sensing', 'A', 3.0e-5], ['Engine inlet anti ice valve, each', 'Pneumatic', 'B', 4.0e-5], ['Centerbody upper surface heater (ahead of the inlets)', 'Electrical', 'A', 5.0e-5],
            ['Upper surface ice shed monitor', 'Sensing', 'A', 2.0e-5], ['Probe heater controller 1', 'Electrical', 'A', 2.0e-5], ['Probe heater controller 2', 'Electrical', 'A', 2.0e-5], ['Probe heater controller 3', 'Electrical', 'A', 2.0e-5], ['Windshield heat and rain removal', 'Electrical', 'C', 5.0e-5]], [
            ['Loss of leading edge ice protection', 'Hazardous', 63, 32, 0, 'OR(AND(1,2),AND(3,4),AND(5,6))'],
            ['Asymmetric leading edge protection', 'Major', 64, 32, 0, 'OR(1,2)'],
            ['Loss of inlet ice protection on one engine', 'Major', 65, 33, 1, 'OR(7,AND(3,4))'],
            ['Ice shed from the body into both inlets', 'Catastrophic', 66, 33, 1, 'AND(8,9,OR(5,6))'],
            ['Loss of all probe heat of one type', 'Hazardous', 67, 34, 2, 'AND(10,11,12)'],
            ['Probe heat lost on one side, not shown', 'Major', 68, 34, 2, 'OR(10,11,12)']]],
        ['lhp', 'Lightning and HIRF Protection', 'function', ['Conduct lightning current', 'Shield the flight critical electronics'], [
            ['Expanded copper foil, outer skin', 'Structural', 'A', 2.0e-8], ['Current return network', 'Structural', 'A', 5.0e-8], ['Harness shield and bonding set, flight controls', 'Electrical', 'A', 2.0e-7], ['Transient suppressor set, flight control computers', 'Electrical', 'A', 4.0e-7], ['Harness shield and bonding set, engine controls', 'Electrical', 'A', 2.0e-7]], [
            ['Lightning upset of redundant flight control channels', 'Catastrophic', 69, 35, 1, 'AND(OR(1,2),3,4)'],
            ['Transient upset of one channel', 'Minor', 70, 35, 1, 'OR(3,4,5)']]],
        ['apu', 'Auxiliary Power Unit', 'function', ['Supply electrical power on the ground and in flight'], [
            ['APU gas generator', 'Propulsion', 'C', 2.0e-4], ['APU controller', 'Computing', 'C', 4.0e-5], ['APU fire detection loop', 'Sensing', 'B', 2.0e-5], ['APU fire bottle', 'Fluid', 'B', 1.0e-5], ['APU inlet door actuator', 'Electromechanical', 'C', 4.0e-5], ['APU fire starts (initiating event)', 'Event', 'B', 1.0e-6]], [
            ['APU not available in flight', 'Minor', 57, 29, 0, 'OR(1,2,5)'],
            ['APU fire not detected or extinguished', 'Hazardous', 45, 23, 0, 'AND(6,OR(3,4))']]],
        ['com', 'Communications System', 'function', ['Communicate by voice', 'Communicate by datalink'], [
            ['VHF radio 1', 'Communication', 'C', 5.0e-5], ['VHF radio 2', 'Communication', 'C', 5.0e-5], ['VHF radio 3 (data)', 'Communication', 'C', 5.0e-5], ['Satellite communication unit', 'Communication', 'C', 8.0e-5], ['Audio management unit', 'Computing', 'C', 3.0e-5], ['Datalink message function', 'Computing', 'C', 5.0e-6, 'S']], [
            ['Loss of all external communication', 'Major', 77, 39, 0, 'OR(AND(1,2,3,4),5)'],
            ['Misleading datalink message', 'Major', 78, 39, 1, 'OR(6)']]],
        ['cab', 'Cabin Systems', 'function', ['Address the passengers', 'Connect flight deck and cabin crew'], [
            ['Passenger address amplifier, per bay', 'Communication', 'C', 4.0e-5], ['Cabin interphone', 'Communication', 'C', 4.0e-5], ['Cabin management controller', 'Computing', 'C', 6.0e-5], ['Evacuation signal panel', 'Control', 'C', 1.0e-5]], [
            ['Loss of cabin communication', 'Major', 75, 38, 0, 'OR(AND(1,2),3)'],
            ['Uncommanded evacuation signal', 'Hazardous', 76, 38, 1, 'AND(4,2)']]],
        ['drs', 'Doors System', 'function', ['Keep doors closed and locked', 'Indicate door state'], [
            ['Passenger door latch and lock mechanism, each', 'Structural', 'A', 1.0e-7], ['Cargo door latch set, each door', 'Structural', 'A', 2.0e-7], ['Cargo door lock set, each door', 'Structural', 'A', 2.0e-7], ['Cargo door lock sensor set A', 'Sensing', 'A', 1.0e-5],
            ['Cargo door lock sensor set B', 'Sensing', 'A', 1.0e-5], ['Door control and indication unit', 'Computing', 'A', 2.0e-5], ['Vent door interlock, each cargo door', 'Electromechanical', 'A', 3.0e-6], ['Flight lock, passenger doors', 'Electromechanical', 'B', 1.0e-5]], [
            ['A door opens in flight', 'Catastrophic', 83, 42, 0, 'OR(AND(1,8),AND(2,3),AND(3,7,OR(AND(4,5),6)))'],
            ['A door shown locked when it is not', 'Hazardous', 84, 42, 1, 'AND(OR(AND(4,5),6),3)'],
            ['Loss of door indication', 'Minor', 84, 42, 1, 'OR(6)']]],
        ['evc', 'Evacuation System', 'function', ['Deploy the escape slides', 'Light and mark the way out'], [
            ['Escape slide, forward door on that side', 'Pneumatic', 'B', 6.0e-5], ['Slide inflation bottle and regulator, forward door', 'Pneumatic', 'B', 3.0e-5], ['Slide arming and girt bar mechanism', 'Electromechanical', 'B', 1.0e-5], ['Emergency lighting battery pack, per bay', 'Electrical', 'B', 4.0e-5],
            ['Floor proximity escape path marking', 'Electrical', 'B', 1.0e-5], ['Exit sign set, per bay', 'Electrical', 'B', 2.0e-5], ['Emergency lighting control', 'Control', 'B', 1.0e-5], ['Door power assist, forward door', 'Pneumatic', 'B', 3.0e-5], ['Escape slide, aft door on that side', 'Pneumatic', 'B', 6.0e-5], ['Slide inflation bottle and regulator, aft door', 'Pneumatic', 'B', 3.0e-5], ['Door power assist, aft door', 'Pneumatic', 'B', 3.0e-5]], [
            ['Slides unusable on one side', 'Hazardous', 71, 36, 0, 'OR(AND(1,9),AND(2,10),AND(8,11))'],
            ['Slide deploys when not commanded', 'Hazardous', 72, 36, 0, 'OR(3)'],
            ['Loss of emergency lighting', 'Hazardous', 73, 37, 1, 'OR(AND(4,5),AND(7,6))'],
            ['Exit marking misleading', 'Major', 74, 37, 1, 'OR(6)']]],
        ['crg', 'Cargo Handling and Restraint', 'function', ['Restrain cargo', 'Check loading against limits'], [
            ['Pallet lock set, each position', 'Structural', 'A', 5.0e-6], ['End stop and barrier net', 'Structural', 'A', 1.0e-6], ['Lock position indication', 'Sensing', 'B', 2.0e-5], ['On board weight and balance system', 'Sensing', 'B', 4.0e-5], ['Loading computer check', 'Computing', 'B', 5.0e-6, 'S']], [
            ['Cargo not restrained', 'Catastrophic', 79, 40, 0, 'AND(1,2)'],
            ['Out of limits loading not detected', 'Hazardous', 80, 40, 1, 'AND(4,5)'],
            ['Loss of lock indication', 'Minor', 79, 40, 0, 'OR(3)']]],
        ['lgt', 'Exterior Lighting', 'function', ['Light the aircraft for others to see', 'Light the runway'], [
            ['Anti collision light set', 'Electrical', 'D', 6.0e-5], ['Navigation light set', 'Electrical', 'D', 6.0e-5], ['Landing light, left', 'Electrical', 'C', 8.0e-5], ['Landing light, right', 'Electrical', 'C', 8.0e-5]], [
            ['Loss of anti collision and navigation lights', 'Minor', 33, 17, 0, 'AND(1,2)'],
            ['Loss of both landing lights', 'Minor', 33, 17, 1, 'AND(3,4)']]],
        ['rec', 'Recording and Maintenance System', 'function', ['Record flight data and voice', 'Report faults for maintenance'], [
            ['Flight data recorder', 'Recording', 'D', 5.0e-5], ['Cockpit voice recorder', 'Recording', 'D', 5.0e-5], ['Central maintenance function', 'Computing', 'C', 8.0e-6, 'S']], [
            ['Loss of flight recording', 'Minor', 31, 16, 0, 'OR(1,2)'],
            ['Latent fault not reported to maintenance', 'Major', 61, 31, 1, 'OR(3)']]]
    ];
    // ---------------------------------------------------------------- zones, particular risks, assumptions
    // [zone, description, systems housed, what can interfere, what is done about it, severity of the worst function housed]
    const ZONES = [
        ['Z-RAD', 'Radome and forward pressure wall', ['sur', 'lhp'], 'Weather radar waveguide beside the lightning diverter strips', 'Diverter strips bonded to the current return network; radar bay drained', 'Major'],
        ['Z-FD', 'Flight deck', ['avi', 'fcs', 'cas', 'oxy', 'prp', 'afs'], 'Both side sticks, all displays and the crew oxygen outlets share one compartment', 'Displays on separate buses; oxygen line routed away from the overhead electrical panel', 'Catastrophic'],
        ['Z-FEB', 'Forward equipment bay, under the flight deck', ['avi', 'adr', 'fcs', 'nav'], 'Avionics cabinets 1 and 2 and two of three flight control computers in one bay', 'Cabinets on opposite racks with a drip shield; third computer and backup computer are in the aft bay', 'Catastrophic'],
        ['Z-NLG', 'Nose gear bay', ['ldg', 'str', 'brk'], 'Steering hydraulic lines beside the gear sensor harnesses; tire burst zone', 'Harnesses on the roof of the bay outside the tire burst arc', 'Hazardous'],
        ['Z-LEC', 'Centerbody leading edge', ['ips', 'adr', 'lhp'], 'All three air data probe sets are on the centerbody nose', 'Probes split left, right and lower; each on its own heater controller', 'Catastrophic'],
        ['Z-CAB-FWD', 'Forward cabin cross aisle, doors 1 left and right', ['drs', 'evc', 'cab'], 'Slide bottles beside door power assist bottles', 'Bottles on opposite sides of each door frame', 'Hazardous'],
        ['Z-CAB-1', 'Cabin bay 1, left outer', ['cab', 'evc', 'oxy', 'pvs'], 'Bay shares a pressure wall with the left cargo hold', 'Wall sized for full differential from either side; blow out panels to bay 2', 'Catastrophic'],
        ['Z-CAB-2', 'Cabin bay 2, left inner', ['cab', 'evc', 'oxy'], 'Longest walk to an exit of any seat', 'Cross aisles at both ends; floor path marking on its own battery', 'Hazardous'],
        ['Z-CAB-3', 'Cabin bay 3, center', ['cab', 'evc', 'oxy', 'ecs'], 'Recirculation ducts for all bays pass overhead', 'Smoke shut off dampers at each bay boundary', 'Hazardous'],
        ['Z-CAB-4', 'Cabin bay 4, right inner', ['cab', 'evc', 'oxy'], 'Longest walk to an exit of any seat', 'Cross aisles at both ends; floor path marking on its own battery', 'Hazardous'],
        ['Z-CAB-5', 'Cabin bay 5, right outer', ['cab', 'evc', 'oxy', 'pvs'], 'Bay shares a pressure wall with the right cargo hold', 'Wall sized for full differential from either side; blow out panels to bay 4', 'Catastrophic'],
        ['Z-CAB-AFT', 'Aft cabin cross aisle, galleys and doors 2 left and right', ['drs', 'evc', 'cab', 'fpr'], 'Galley power feeders beside the aft pressure wall', 'Feeders in conduit; galley chillers drain overboard', 'Hazardous'],
        ['Z-CRN', 'Cabin crown, between the ceiling and the upper skin', ['ecs', 'eps', 'fcs', 'lhp'], 'Flight control channel A harness and a main power feeder cross above the cabin', 'Channel A in the left crown, channel B under the floor on the right', 'Catastrophic'],
        ['Z-UFL', 'Underfloor systems tunnel', ['fcs', 'eps', 'hyd', 'fue'], 'Channel B harness, hydraulic system C lines and the trim transfer line share the tunnel', 'Fluid lines below and outboard of the harness trays; drained', 'Catastrophic'],
        ['Z-HLD-L', 'Left cargo hold', ['crg', 'fpr', 'drs'], 'A hold fire is beside the cabin, not below it', 'Liner and pressure wall rated for the diversion time; suppression metered', 'Catastrophic'],
        ['Z-HLD-R', 'Right cargo hold', ['crg', 'fpr', 'drs'], 'A hold fire is beside the cabin, not below it', 'Liner and pressure wall rated for the diversion time; suppression metered', 'Catastrophic'],
        ['Z-CDR-L', 'Left cargo door and surround', ['drs', 'crg'], 'Door opens into the flow ahead of the left engine inlet', 'Latch, lock and vent door interlock; lock sensors on two channels', 'Catastrophic'],
        ['Z-CDR-R', 'Right cargo door and surround', ['drs', 'crg'], 'Door opens into the flow ahead of the right engine inlet', 'Latch, lock and vent door interlock; lock sensors on two channels', 'Catastrophic'],
        ['Z-MEB', 'Main equipment bay', ['eps', 'emp', 'avi'], 'Left and right main buses and both bus power control units in one bay', 'Left and right power centers on opposite walls with a fire barrier between', 'Catastrophic'],
        ['Z-BAT', 'Battery bay', ['emp'], 'Flight control batteries 1 and 2 and the main battery together', 'Each battery in its own vented steel enclosure', 'Catastrophic'],
        ['Z-ECS-L', 'Left air conditioning bay', ['ecs', 'prs'], 'Pack 1 hot ducting beside the forward outflow valve', 'Duct leak detection loop; shroud over the valve actuator', 'Hazardous'],
        ['Z-ECS-R', 'Right air conditioning bay', ['ecs', 'prs'], 'Pack 2 hot ducting beside cabin pressure controller 2', 'Duct leak detection loop; controller on the far wall', 'Hazardous'],
        ['Z-HYB', 'Hydraulic bay', ['hyda', 'hydb', 'hydc', 'hyd'], 'Reservoirs of all three systems in one bay', 'System C reservoir is in the aft equipment bay; A and B separated by a frame', 'Catastrophic'],
        ['Z-MLG-L', 'Left main gear bay', ['ldg', 'brk', 'hyda'], 'Normal brake lines and system A lines inside the tire burst arc', 'Alternate brake lines on the roof; system A lines shielded', 'Catastrophic'],
        ['Z-MLG-R', 'Right main gear bay', ['ldg', 'brk', 'hydb'], 'Normal brake lines and system B lines inside the tire burst arc', 'Alternate brake lines on the roof; system B lines shielded', 'Catastrophic'],
        ['Z-BLY', 'Belly fairing', ['ecs', 'lhp'], 'Ram air inlets beside the gear bay doors; debris from the nose gear', 'Inlet screens; fairing drained', 'Major'],
        ['Z-AEB', 'Aft equipment bay', ['fcs', 'adr', 'hydc', 'afs'], 'Third flight control computer, backup computer and system C pumps together', 'Computers on a shielded rack above the pump deck', 'Catastrophic'],
        ['Z-APW', 'Aft pressure wall', ['pvs', 'fcs', 'hyd'], 'Elevon control runs of both channels and all three hydraulic systems cross the wall', 'Channel A and B penetrations 1.8 m apart; hydraulic penetrations on separate frames', 'Catastrophic'],
        ['Z-ACB', 'Aft centerbody, below the engines', ['fcs', 'hyd', 'fpr', 'trv'], 'Rotor burst zone of both engines covers the inboard elevon actuators', 'One actuator of each inboard pair sits outside the one third disc fragment path of the opposite engine', 'Catastrophic'],
        ['Z-UPS', 'Centerbody upper surface, ahead of the inlets', ['ips', 'lhp'], 'Ice or a loose panel from here goes into both engines', 'Heated surface with a shed monitor; panels fastened from inside', 'Catastrophic'],
        ['Z-PYL-1', 'Engine 1 pylon', ['prp1', 'fue', 'hyda', 'fpr', 'eps'], 'Fuel feed, system A pressure line and generator feeders in one pylon', 'Fuel line aft, feeders forward, fire seal at the pylon root', 'Catastrophic'],
        ['Z-PYL-2', 'Engine 2 pylon', ['prp2', 'fue', 'hydb', 'fpr', 'eps'], 'Fuel feed, system B pressure line and generator feeders in one pylon', 'Fuel line aft, feeders forward, fire seal at the pylon root', 'Catastrophic'],
        ['Z-INL-1', 'Engine 1 inlet', ['prp1', 'ips'], 'Inlet takes in the boundary layer of the upper surface', 'Inlet anti ice; distortion tolerance shown by test', 'Hazardous'],
        ['Z-INL-2', 'Engine 2 inlet', ['prp2', 'ips'], 'Inlet takes in the boundary layer of the upper surface', 'Inlet anti ice; distortion tolerance shown by test', 'Hazardous'],
        ['Z-NAC-1', 'Engine 1 fan zone', ['prp1', 'fpr'], 'Fan blade release toward engine 2 and the upper skin', 'Containment case; skin shielded over the aft pressure wall', 'Catastrophic'],
        ['Z-NAC-2', 'Engine 2 fan zone', ['prp2', 'fpr'], 'Fan blade release toward engine 1 and the upper skin', 'Containment case; skin shielded over the aft pressure wall', 'Catastrophic'],
        ['Z-CORE-1', 'Engine 1 core zone', ['prp1', 'fpr', 'eps', 'hyda'], 'Fire zone with the engine driven pump and both generators', 'Fire loops A and B; fuel and hydraulic shut off valves outside the zone', 'Catastrophic'],
        ['Z-CORE-2', 'Engine 2 core zone', ['prp2', 'fpr', 'eps', 'hydb'], 'Fire zone with the engine driven pump and both generators', 'Fire loops A and B; fuel and hydraulic shut off valves outside the zone', 'Catastrophic'],
        ['Z-TRV-1', 'Engine 1 thrust reverser', ['trv', 'prp1'], 'Reverser efflux reaches the inboard elevons if deployed in flight', 'Three locks; isolation valve closed in flight', 'Catastrophic'],
        ['Z-TRV-2', 'Engine 2 thrust reverser', ['trv', 'prp2'], 'Reverser efflux reaches the inboard elevons if deployed in flight', 'Three locks; isolation valve closed in flight', 'Catastrophic'],
        ['Z-APU', 'APU bay', ['apu', 'fpr'], 'APU fire zone is between the engines', 'Fire wall on all sides; own detection loop and bottle', 'Hazardous'],
        ['Z-TLC', 'Tail cone', ['apu', 'rec', 'lgt'], 'Recorders beside the APU exhaust', 'Recorders ahead of the fire wall', 'Minor'],
        ['Z-RAT', 'Ram air turbine bay', ['emp'], 'Deployment path crosses the right gear door swing', 'Turbine bay aft of the gear door; door opens outboard', 'Catastrophic'],
        ['Z-TEC', 'Center trailing edge', ['fcs', 'hyd'], 'Hot exhaust above; actuators for the center elevon', 'Heat shield; actuators rated for the soak back temperature', 'Hazardous'],
        ['Z-TE-IL', 'Left inboard trailing edge', ['fcs', 'hyda', 'hydc', 'eps'], 'Hydraulic and electro hydrostatic actuators of the left inboard elevon side by side', 'Hydraulic unit inboard, electro hydrostatic unit outboard, 1.2 m apart', 'Catastrophic'],
        ['Z-TE-IR', 'Right inboard trailing edge', ['fcs', 'hydb', 'hydc', 'eps'], 'Hydraulic and electro hydrostatic actuators of the right inboard elevon side by side', 'Hydraulic unit inboard, electro hydrostatic unit outboard, 1.2 m apart', 'Catastrophic'],
        ['Z-TE-OL', 'Left outboard trailing edge', ['fcs', 'hyda', 'hydb'], 'Outboard elevon and spoiler actuators share a spar run', 'Systems A and B lines on opposite faces of the rear spar', 'Catastrophic'],
        ['Z-TE-OR', 'Right outboard trailing edge', ['fcs', 'hyda', 'hydb'], 'Outboard elevon and spoiler actuators share a spar run', 'Systems A and B lines on opposite faces of the rear spar', 'Catastrophic'],
        ['Z-WR-L', 'Left wing root and transition', ['fue', 'hyd', 'eps'], 'Feed line, crossfeed and feeders cross from wing to body', 'Feed line in a shrouded double wall pipe through the pressurized area', 'Catastrophic'],
        ['Z-WR-R', 'Right wing root and transition', ['fue', 'hyd', 'eps'], 'Feed line, crossfeed and feeders cross from wing to body', 'Feed line in a shrouded double wall pipe through the pressurized area', 'Catastrophic'],
        ['Z-TK-L', 'Left inner fuel tank', ['fue', 'ing'], 'Boost pumps A and B in one collector cell', 'Pumps on separate buses; pump thermal cut outs; inerted ullage', 'Catastrophic'],
        ['Z-TK-R', 'Right inner fuel tank', ['fue', 'ing'], 'Boost pumps A and B in one collector cell', 'Pumps on separate buses; pump thermal cut outs; inerted ullage', 'Catastrophic'],
        ['Z-TKO-L', 'Left outer fuel tank', ['fue', 'ing', 'lhp'], 'Lightning attachment zone over a fuel tank', 'Skin thickness and fastener sealing for a zone 2 strike', 'Catastrophic'],
        ['Z-TKO-R', 'Right outer fuel tank', ['fue', 'ing', 'lhp'], 'Lightning attachment zone over a fuel tank', 'Skin thickness and fastener sealing for a zone 2 strike', 'Catastrophic'],
        ['Z-TKT', 'Aft trim tank', ['fue', 'ing'], 'Trim transfer pumps and the center of gravity control valve', 'Independent low level sensor; transfer inhibited outside the envelope', 'Catastrophic'],
        ['Z-DRY-L', 'Left dry bay', ['fue', 'ing', 'hyda'], 'Air separation module hot air beside the tank wall', 'Temperature shut off valve; bay ventilated', 'Major'],
        ['Z-DRY-R', 'Right dry bay', ['fue', 'hydb'], 'Fuel vent line beside system B lines', 'Flame arrestor in the vent; lines clipped apart', 'Major'],
        ['Z-LE-L', 'Left wing leading edge', ['hlf', 'ips'], 'Slat torque shaft beside the heater mat feeders', 'Feeders in conduit forward of the front spar', 'Catastrophic'],
        ['Z-LE-R', 'Right wing leading edge', ['hlf', 'ips'], 'Slat torque shaft beside the heater mat feeders', 'Feeders in conduit forward of the front spar', 'Catastrophic'],
        ['Z-WT-L', 'Left wing tip and winglet', ['fcs', 'lhp', 'lgt'], 'Rudder actuator in a lightning attachment zone', 'Actuator bonded; harness shielded and suppressed', 'Catastrophic'],
        ['Z-WT-R', 'Right wing tip and winglet', ['fcs', 'lhp', 'lgt'], 'Rudder actuator in a lightning attachment zone', 'Actuator bonded; harness shielded and suppressed', 'Catastrophic'],
        ['Z-SRG-L', 'Left vent and surge tank', ['fue', 'ing'], 'Vent outlet near the wing tip lights', 'Flame arrestor; lights outside the vapor zone', 'Hazardous'],
        ['Z-SRG-R', 'Right vent and surge tank', ['fue', 'ing'], 'Vent outlet near the wing tip lights', 'Flame arrestor; lights outside the vapor zone', 'Hazardous'],
        ['Z-COM', 'Upper and lower antenna farms', ['com', 'nav', 'sur'], 'Antennas of redundant radios close together on the upper centerline', 'VHF 1 upper, VHF 2 lower; satellite antenna aft', 'Major']
    ];
    // [threat, description, systems, critical outcome, mitigation, zones]
    const PRA = [
        ['Uncontained engine rotor burst, engine 1', 'Fan and turbine disc fragments from an engine mounted above the aft centerbody', ['fcs', 'hyd', 'pvs', 'prp2', 'fue'], 'A one third disc fragment crosses to engine 2, or cuts both elevon control channels at the aft pressure wall', 'Engines staggered so the turbine planes miss each other; one actuator of each inboard elevon pair outside the opposite fragment path; channel penetrations 1.8 m apart', ['Z-NAC-1', 'Z-CORE-1', 'Z-ACB', 'Z-APW', 'Z-NAC-2', 'Z-TE-IL', 'Z-TE-IR']],
        ['Uncontained engine rotor burst, engine 2', 'Fan and turbine disc fragments from an engine mounted above the aft centerbody', ['fcs', 'hyd', 'pvs', 'prp1', 'fue'], 'A one third disc fragment crosses to engine 1, or cuts both elevon control channels at the aft pressure wall', 'As engine 1, mirrored; residual risk of a small fragment into the aft cabin carried in the rotor burst analysis', ['Z-NAC-2', 'Z-CORE-2', 'Z-ACB', 'Z-APW', 'Z-NAC-1', 'Z-TE-IL', 'Z-TE-IR']],
        ['Fan blade release', 'A released fan blade and the unbalance that follows', ['prp1', 'prp2', 'pvs'], 'Blade exits forward of the containment case into the upper skin over the cabin', 'Containment case sized for the blade; upper skin shielded over the aft bays', ['Z-NAC-1', 'Z-NAC-2', 'Z-UPS']],
        ['Main gear tire burst', 'Tread and carcass debris and the pressure pulse in the gear bay', ['brk', 'ldg', 'hyda', 'hydb'], 'Normal and alternate brake lines on one gear cut together', 'Alternate lines on the bay roof outside the burst arc', ['Z-MLG-L', 'Z-MLG-R']],
        ['Nose gear tire burst and water spray', 'Debris and spray thrown aft along the belly', ['ldg', 'str', 'ecs'], 'Spray or debris into the ram air inlets', 'Inlet screens; chine tires', ['Z-NLG', 'Z-BLY']],
        ['Wheel well fire', 'Overheated brake starts a fire after retraction', ['brk', 'ldg', 'hyd'], 'Fire in a bay that carries two hydraulic systems', 'Brake temperature monitoring; gear left down for cooling by procedure', ['Z-MLG-L', 'Z-MLG-R']],
        ['Bird strike on the centerbody leading edge', 'A 4 lb bird at design cruise speed at sea level, and a flock at approach speed', ['adr', 'ips', 'avi'], 'One bird takes out more than one air data probe set', 'Probe sets spread left, right and lower; windshield and nose structure shown by test', ['Z-LEC', 'Z-RAD', 'Z-FD']],
        ['Bird ingestion into both engines', 'A flock crossing the upper surface is funnelled toward both inlets', ['prp1', 'prp2'], 'Both engines lose thrust together', 'Each engine shown for medium flocking birds; inlets 9 m apart', ['Z-INL-1', 'Z-INL-2', 'Z-UPS']],
        ['Lightning strike', 'Direct attachment at the nose, wing tips and winglets, swept along the upper surface', ['lhp', 'fcs', 'fue', 'eps'], 'Current through a composite skin over a fuel tank, or a common upset of redundant computers', 'Copper foil in the skin; current return network; shielded harnesses with suppressors', ['Z-RAD', 'Z-WT-L', 'Z-WT-R', 'Z-TKO-L', 'Z-TKO-R', 'Z-UPS']],
        ['High intensity radiated fields', 'Field strength of the certification environment on a composite airframe', ['lhp', 'fcs', 'prp', 'avi'], 'Upset of both channels of a flight control or engine control function', 'Shielding effectiveness by test; dissimilar backup computer', ['Z-FEB', 'Z-AEB', 'Z-CRN']],
        ['Cargo hold fire', 'A fire in a hold that shares a wall with the cabin', ['fpr', 'crg', 'pvs'], 'Burn through into the cabin before landing', 'Liner and wall rated for the diversion time; high rate then metered suppression', ['Z-HLD-L', 'Z-HLD-R', 'Z-CAB-1', 'Z-CAB-5']],
        ['Cabin fire and smoke spread', 'Smoke moving between open cabin bays', ['ecs', 'fpr', 'evc'], 'Smoke fills all bays before the aircraft is on the ground', 'Dampers at the bay boundaries; smoke removal mode', ['Z-CAB-1', 'Z-CAB-2', 'Z-CAB-3', 'Z-CAB-4', 'Z-CAB-5']],
        ['Lithium battery thermal runaway', 'Runaway of a flight control battery or the main battery', ['emp', 'eps'], 'Heat and smoke reach the neighboring battery or the main equipment bay', 'Vented steel enclosure for each battery', ['Z-BAT', 'Z-MEB']],
        ['Hot air duct burst', 'Burst of a compressor outlet duct in an air conditioning bay', ['ecs', 'prs'], 'Overheat of a pressure controller or an outflow valve', 'Leak detection loops; automatic shut off', ['Z-ECS-L', 'Z-ECS-R']],
        ['Hydraulic accumulator burst', 'Release of stored energy in the hydraulic bay', ['hyda', 'hydb', 'hyd'], 'Fragments reach the reservoirs of two systems', 'Frame between systems A and B; system C in the aft bay', ['Z-HYB']],
        ['Fuel leak into a dry bay', 'A leak from a tank wall or a feed line', ['fue', 'ing', 'eps'], 'Fuel reaches an ignition source', 'Dry bays drained and ventilated; no unprotected wiring', ['Z-DRY-L', 'Z-DRY-R', 'Z-WR-L', 'Z-WR-R']],
        ['Ice shed from the upper surface', 'A sheet of ice leaves the centerbody ahead of the inlets', ['ips', 'prp1', 'prp2'], 'Ice into both fans together', 'Heated upper surface with a shed monitor', ['Z-UPS', 'Z-INL-1', 'Z-INL-2']],
        ['Rapid decompression of one bay', 'Loss of a door, window or panel in one cabin bay or hold', ['pvs', 'drs', 'fcs'], 'Pressure difference across an internal wall fails it and the floor', 'Blow out panels between bays; floor vented', ['Z-CAB-1', 'Z-CAB-5', 'Z-HLD-L', 'Z-HLD-R', 'Z-APW']],
        ['Cargo door opening in flight', 'A cargo door on the body side opens ahead of an inlet', ['drs', 'prp1', 'prp2', 'pvs'], 'Door or cargo debris into the engine behind it, with a decompression', 'Latch, lock, vent door interlock; sensors on two channels', ['Z-CDR-L', 'Z-CDR-R', 'Z-INL-1', 'Z-INL-2']],
        ['Hail, heavy rain and volcanic ash', 'Ingestion and erosion with the engines above the body', ['prp1', 'prp2', 'adr'], 'Both engines roll back together', 'Engine rain and hail margin by test; ash avoidance by procedure', ['Z-INL-1', 'Z-INL-2', 'Z-LEC']],
        ['Flailing shaft and high pressure line whip', 'A broken slat torque shaft or a burst hydraulic line', ['hlf', 'hyd', 'ips'], 'Shaft cuts the heater feeders or a hydraulic line', 'Shaft guards at each gearbox; lines clipped at 0.5 m', ['Z-LE-L', 'Z-LE-R', 'Z-TE-OL', 'Z-TE-OR']],
        ['Ditching and wheels up landing', 'Landing on the wide flat belly, on water or on the runway', ['evc', 'fue', 'drs'], 'Lower door sills under water; fuel release', 'Door sills above the static waterline; fuel in the outer wings', ['Z-BLY', 'Z-CAB-FWD', 'Z-CAB-AFT']]
    ];
    // [text, state, validation strategy, route, optional human factors record]
    const ASMS = [
        ['[SPEC] The aircraft carries 250 passengers over 5,000 nm and is certified to 14 CFR Part 25 with special conditions for the configuration.', 'Validated', 'Aircraft specification, top level requirements.', 'Cert: basis'],
        ['[SPEC] Two turbofans are mounted on pylons above the aft centerbody.', 'Validated', 'Aircraft specification.', 'Design: propulsion'],
        ['[SPEC] The aircraft is fly by wire with no mechanical reversion. Pitch and roll are by elevons; there is no horizontal tail.', 'Validated', 'Aircraft specification.', 'Design: flight controls'],
        ['[PRELIM] The usable center of gravity range is 6 percent of the mean aerodynamic chord and is held by fuel transfer to an aft trim tank.', 'Assumed', 'Wind tunnel and loads loop 2; the range is expected to move.', 'Design: performance'],
        ['[PRELIM] With one engine out the winglet rudders and the split drag rudders hold a 15 knot crosswind at the minimum control speed.', 'Assumed', 'Simulator campaign with the loop 2 aerodynamic model.', 'Design: flight controls'],
        ['The flight crew recognizes an uncommanded pitch or roll and isolates the failed lane within 3 seconds.', 'Assumed', 'Simulator campaign on the engineering flight deck.', 'Ops: AFM procedure', { direction: 'recovery', responsePhase: 'Approach', crewmember: 'PF', taskTimeS: 3, taskTimeBasis: 'Assumed pending simulator evidence', coActivation: [], channels: ['visual', 'tactile', 'aural'] }],
        ['After a depressurization the crew don oxygen masks within 5 seconds and start the emergency descent within 17 seconds.', 'Assumed', 'Altitude chamber data and simulator timing.', 'Ops: AFM procedure', { direction: 'recovery', responsePhase: 'Cruise', crewmember: 'PF', taskTimeS: 17, taskTimeBasis: 'AC 25-20 guidance; to be confirmed in the simulator', coActivation: [], channels: ['aural', 'visual'] }],
        ['The cabin can be evacuated through half the exits in 90 seconds with the longest path from a seat to a door being 14 m.', 'Assumed', 'Evacuation analysis, then a full scale demonstration.', 'Cert: basis'],
        ['[PRELIM] The pressure walls between the cabin and the cargo holds carry full differential pressure from either side.', 'Assumed', 'Structures loop 2 stress report.', 'Design: structures'],
        ['[PRELIM] The engines are staggered fore and aft so that the turbine disc planes of one engine do not cross the other engine.', 'Assumed', 'Rotor burst analysis on the CAD model.', 'Design: propulsion'],
        ['A one third disc fragment is assumed to have infinite energy; smaller fragments are stopped by the upper skin shield.', 'Assumed', 'AC 20-128A fragment model.', 'Design: structures'],
        ['[PRELIM] The electro hydrostatic backup actuators on the inboard elevons give enough pitch and roll authority for continued safe flight and landing.', 'Assumed', 'Handling qualities assessment in the simulator.', 'Design: flight controls'],
        ['The ram air turbine deploys automatically and comes on line within 8 seconds of the loss of all normal electrical power.', 'Assumed', 'Deployment test and electrical system rig.', 'Design: electrical'],
        ['The cargo hold liner and the cabin side wall hold back a suppressed fire for 195 minutes.', 'Assumed', 'Burn through test of the wall and liner.', 'Design: cargo'],
        ['Ice does not build to a size that can damage a fan on the heated upper surface ahead of the inlets.', 'Assumed', 'Icing tunnel test and flight in natural icing.', 'Design: ice protection'],
        ['Fuel tank flammability exposure is held below 3 percent fleet average by the inerting system.', 'Assumed', 'Flammability analysis to Appendix N of Part 25.', 'Design: fuel'],
        ['The takeoff configuration warning covers slat position, trim setting and the center of gravity computed by the on board weight and balance system.', 'Assumed', 'System description; warning logic review.', 'Design: avionics'],
        ['Latent failures of the emergency power sources are found by a check at each 600 flight hour interval.', 'Assumed', 'Maintenance review board item.', 'Ops: maintenance program'],
        ['The cabin crew at each bay can see and reach the exits of that bay without crossing another bay.', 'Assumed', 'Cabin layout review and mock up trial.', 'Ops: procedures', { direction: 'recovery', responsePhase: 'Landing', crewmember: 'Cabin crew', taskTimeS: 10, taskTimeBasis: 'Assumed pending the mock up trial', coActivation: [], channels: ['visual'] }],
        ['The engines tolerate the inlet distortion of the upper surface boundary layer at all angles of attack inside the protected envelope.', 'Assumed', 'Inlet rig test and engine ground test with a distortion screen.', 'Design: propulsion']
    ];
    // ---------------------------------------------------------------- build
    const BY = 'Safety Lab Aero', AT = '2026-12-14T09:00:00.000Z';
    const SIGNERS = ['A. Lindqvist', 'T. Okonkwo', 'S. Marchetti'];
    const PH = ['Standing', 'Taxi', 'Takeoff', 'Climb', 'Cruise', 'Descent', 'Approach', 'Landing'];
    const FLT = PH.slice(2).join(', ');
    const T_EXP = 10;                                   // average flight time in hours, the exposure time of every basic event
    const SEV_DAL = { Catastrophic: 'A', Hazardous: 'B', Major: 'C', Minor: 'D', Negligible: 'E' };
    const SEV_P = { Catastrophic: '1E-9', Hazardous: '1E-7', Major: '1E-5', Minor: '1E-3' };
    const SEV_RANK = { Catastrophic: 4, Hazardous: 3, Major: 2, Minor: 1, Negligible: 0 };
    const pad2 = n => String(n).padStart(2, '0'), pad3 = n => String(n).padStart(3, '0');
    const fcNo = n => 'FC-' + pad2(n), sfNo = n => 'SF-' + pad2(n);
    const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
    const lower1 = s => s.charAt(0).toLowerCase() + s.slice(1);
    const MODE_BY_TYPE = {
        Computing: ['Loss of output', 'Channel monitor; comparison with the other channel'], Sensing: ['Erroneous or lost signal', 'Signal comparison and range check'],
        Hydraulic: ['External leak or loss of pressure', 'Pressure and quantity indication'], Electrical: ['Open circuit or loss of output', 'Bus and load monitoring'],
        Electromechanical: ['Jam or loss of drive', 'Position feedback'], Structural: ['Fracture or loss of load path', 'Scheduled inspection'], Fluid: ['Loss of flow', 'Pressure switch'],
        Pneumatic: ['Fails closed or loss of supply', 'Position and pressure indication'], Display: ['Blank or frozen', 'Obvious to the crew'], Communication: ['Loss of signal', 'Obvious to the crew'],
        Control: ['Loss of command', 'Built in test'], Propulsion: ['Loss of power', 'Engine indication'], Recording: ['Loss of recording', 'Built in test at power up']
    };

    // Which phases a failure condition is assessed in, which do not apply and why, and its split row if it has one.
    function phasing(kind, g, fc) {
        const ov = fc[5];
        let p, na = [], alt = null;
        if (kind === 'F') { p = FLT; na = [['Standing, Taxi', g || G_AIR]]; }
        else if (kind === 'A') p = PH.join(', ');
        else if (kind === 'G') { p = 'Taxi, Takeoff, Landing'; na = [['Standing', g[0]], ['Climb, Cruise, Descent, Approach', g[1]]]; }
        else { p = kind.p; na = (kind.na || []).slice(); }
        if (Array.isArray(ov)) { p = ov[0]; alt = ov.slice(1); }
        else if (ov && typeof ov === 'object') { p = ov.p; na = (ov.na || []).slice(); alt = ov.alt || null; }
        const have = new Set(list(p).concat(alt ? list(alt[0]) : []));
        const phaseNA = [];
        na.forEach(x => list(x[0]).forEach(ph => { if (!have.has(ph)) { have.add(ph); phaseNA.push({ phase: ph, reason: x[1], by: BY, at: AT }); } }));
        const missing = PH.filter(x => !have.has(x));
        if (missing.length) throw new Error('Petrel demo: ' + fc[0] + ' is not assessed in ' + missing.join(', '));
        return { phases: list(p).join(', '), phaseNA: phaseNA, alt: alt };
    }

    // The fault tree notation of the systems table: AND(...), OR(...), item numbers and @CODE-n links.
    function parseTree(src) {
        let i = 0;
        const node = () => {
            if (src.startsWith('AND(', i) || src.startsWith('OR(', i)) {
                const op = src[i] === 'A' ? 'AND' : 'OR'; i += op.length + 1;
                const kids = [];
                for (;;) { kids.push(node()); if (src[i] === ',') { i++; continue; } if (src[i] === ')') { i++; break; } throw new Error('Petrel demo: bad tree "' + src + '" at ' + i); }
                return { op: op, kids: kids };
            }
            if (src[i] === '@') { const m = /^@([A-Z0-9]+)-(\d+)/.exec(src.slice(i)); i += m[0].length; return { ref: [m[1].toLowerCase(), Number(m[2])] }; }
            const m = /^\d+/.exec(src.slice(i)); if (!m) throw new Error('Petrel demo: bad tree "' + src + '" at ' + i);
            i += m[0].length; return { item: Number(m[0]) };
        };
        const n = node(); if (i !== src.length) throw new Error('Petrel demo: bad tree "' + src + '"');
        return n.op ? n : { op: 'OR', kids: [n] };
    }

    function build() {
        if (typeof slDemoMirror !== 'function' && !(typeof window !== 'undefined' && window.slDemoMirror)) throw new Error('Petrel demo: demo_kit.js must be loaded first');
        const mirror = (typeof slDemoMirror === 'function') ? slDemoMirror : window.slDemoMirror;
        let _node = 100000; const nodeId = () => _node++;
        let _row = 50000; const rowId = () => _row++;

        // ---- aircraft functions, FCIM, FHA
        const acFunctionsData = [], acFcimData = [], acFhaData = [], acHead = {}, acInfo = {};
        SUBS.forEach(s => {
            const n = s[0], sf = sfNo(n), loss = 2 * n - 1, mal = 2 * n;
            acFunctionsData.push({ internalId: 7000 + n, funcId: 'AF-' + pad2(s[1]), funcName: AF[s[1]], subId: sf, subName: s[2], subDef: s[3] });
            acFcimData.push({ internalId: 6000 + n, subId: sf, awareness: s[4], tlId: fcNo(loss), tlDesc: s[8][0], plId: 'SF' + pad2(n) + '-PL', plDesc: s[5], mId: fcNo(mal), mDesc: s[9][0] });
            [[loss, s[8]], [mal, s[9]]].forEach(pair => {
                const num = pair[0], fc = pair[1], ph = phasing(s[6], s[7], fc);
                const head = { internalId: 1000 + num, fcId: fcNo(num), subId: sf, fcDesc: fc[0], severity: fc[1], phases: ph.phases, effAc: fc[2], effCrew: fc[3], effPax: fc[4], assumptionIds: [], comments: '' };
                if (ph.phaseNA.length) head.phaseNA = ph.phaseNA;
                acFhaData.push(head); acHead[num] = head;
                let worst = fc[1], allPh = list(ph.phases);
                if (ph.alt) {
                    acFhaData.push({ internalId: 1200 + num, fcId: fcNo(num), subId: sf, fcDesc: fc[0], severity: ph.alt[1], phases: list(ph.alt[0]).join(', '), effAc: ph.alt[2], effCrew: ph.alt[3] || '', effPax: ph.alt[4] || '', assumptionIds: [], comments: '' });
                    if (SEV_RANK[ph.alt[1]] > SEV_RANK[worst]) worst = ph.alt[1];
                    allPh = allPh.concat(list(ph.alt[0]));
                }
                acInfo[num] = { sf: n, desc: fc[0], sev: worst, phases: PH.filter(x => allPh.indexOf(x) >= 0).join(', '), phaseNA: ph.phaseNA, aware: s[4] };
            });
        });

        // ---- assumptions
        const ASM_FC = { 1: [1, 11], 2: [37, 43], 3: [1, 2, 3], 4: [9, 10, 79, 80], 5: [5, 6, 14], 6: [2, 4, 8], 7: [37, 42], 8: [71, 73], 9: [38, 44], 10: [45, 11], 11: [45], 12: [59, 60], 13: [61], 14: [47], 15: [66], 16: [56], 17: [32, 82], 18: [61], 19: [71, 75], 20: [12, 65] };
        const acAssumptionsData = ASMS.map((a, i) => {
            const o = { asmId: 'ASM-AC-' + pad3(i + 1), text: a[0], state: a[1], valStrategy: a[2], valArtifact: '', verArtifact: '', origin: 'AC FHA', routeTo: a[3] };
            if (a[4]) { o.type = 'Human Factors'; o.hf = a[4]; }
            (ASM_FC[i + 1] || []).forEach(num => acFhaData.filter(r => r.fcId === fcNo(num)).forEach(r => r.assumptionIds.push(o.asmId)));
            return o;
        });

        // ---- aircraft requirements: one probability requirement per failure condition, and no single failure for the Catastrophic ones
        const acReqData = [];
        Object.keys(acInfo).map(Number).forEach(num => {
            const f = acInfo[num], add = (type, text, rat, method) => { const k = acReqData.length + 1; acReqData.push({ internalId: 1500 + k, id: 'REQ-AC-' + pad3(k), traceId: fcNo(num), level: 'L1', type: type, text: text, rat: rat, verifMethod: method, verifStatus: (k % 4 === 0) ? 'Pending' : 'Passed', verifEvidence: '' }); };
            add('Quantitative', 'The probability of ' + lower1(f.desc) + ' shall not exceed ' + SEV_P[f.sev] + ' per flight hour.', f.sev + ' classification per 14 CFR 25.1309 and AC 25.1309-1B.', 'Analysis');
            if (f.sev === 'Catastrophic') add('Architecture', 'No single failure shall result in ' + lower1(f.desc) + ', whatever its probability.', '14 CFR 25.1309(b): a Catastrophic failure condition shall not result from a single failure.', 'Analysis');
        });

        // ---- systems, items, system FHAs and fault trees
        const sysByCode = {}; SYS.forEach(s => { sysByCode[s[0]] = s; });
        const sysId = c => 'sys-' + c, CODE = c => c.toUpperCase();
        const sysFcId = (c, k) => 'FC-' + CODE(c) + '-' + pad2(k), pageId = (c, k) => 'pg-' + c + '-' + pad2(k);
        const itemsData = [], itemOf = {}, itemTrace = {}, itemUse = {};
        // 25 Dec 2026: hours to replace a unit, by kind of part. Invented, like the aircraft, and labeled so.
        const REPAIR_H = { Computing: 0.75, Display: 0.75, Communication: 0.75, Recording: 0.75, Sensing: 1, Control: 1, Electrical: 2, Pneumatic: 3, Electromechanical: 3, Fluid: 3.5, Hydraulic: 4, Mechanical: 6, Propulsion: 9, Structural: 12 };
        SYS.forEach(s => s[4].forEach((it, k) => {
            const rec = { internalId: 40000 + itemsData.length, itemId: 'LRU-' + CODE(s[0]) + '-' + pad2(k + 1), name: it[0], type: it[1], dal: it[2], daType: it[4] === 'S' ? 'Software' : 'Hardware', owningSystemId: sysId(s[0]), description: 'Assumed failure rate ' + it[3].toExponential(1) + ' per flight hour.', rate: it[3], rateSource: { kind: 'judgment', ref: 'Assumed for this demo aircraft', date: '2026-12-25' }, traceIds: [] };
            itemOf[s[0] + '/' + (k + 1)] = { rec: rec, lambda: it[3], idx: itemsData.length }; itemsData.push(rec);
        }));
        // every system failure condition that is Major or worse, or that another tree links to, gets its own tree
        const needsPage = {};
        SYS.forEach(s => s[5].forEach((f, k) => { if (SEV_RANK[f[1]] >= 2) needsPage[s[0] + '/' + (k + 1)] = true; (f[5].match(/@[A-Z0-9]+-\d+/g) || []).forEach(m => { const r = /^@([A-Z0-9]+)-(\d+)/.exec(m); needsPage[r[1].toLowerCase() + '/' + Number(r[2])] = true; }); }));

        // A system failure condition that is less severe than the aircraft condition it leads to, and that another tree uses
        // as one of its branches, is a contributor: its tree takes its budget from the tree that uses it, not from the
        // aircraft condition's own target (which it could never meet alone, and does not have to).
        const PETREL_UNLINK_CONTRIBUTORS = !!(typeof process !== 'undefined' && process.env && process.env.PETREL_UNLINK);
        const usedByTree = {};
        SYS.forEach(s => s[5].forEach(f => (f[5].match(/@[A-Z0-9]+-\d+/g) || []).forEach(m => { const r = /^@([A-Z0-9]+)-(\d+)/.exec(m); usedByTree[r[1].toLowerCase() + '/' + Number(r[2])] = true; })));
        const ftaPages = [], cmaSeeds = [], sysFhaInternal = {};
        const systemsData = SYS.map((s, si) => {
            const code = s[0], id = sysId(code);
            const functions = s[3].map((fn, k) => ({ internalId: 8000 + si * 20 + k, traceIds: [], funcId: 'SFN-' + CODE(code) + (k + 1), funcName: fn, funcDef: '' }));
            const fcim = [], fha = [], req = [];
            s[5].forEach((f, k0) => {
                const k = k0 + 1, fid = sysFcId(code, k), ac = acInfo[f[2]], hid = 20000 + si * 100 + k;
                sysFhaInternal[code + '/' + k] = hid;
                if (functions[f[4]].traceIds.indexOf(sfNo(f[3])) < 0) functions[f[4]].traceIds.push(sfNo(f[3]));
                const row = { internalId: hid, subId: sfNo(f[3]), fcId: fid, fcDesc: f[0], severity: f[1], acTrace: 1000 + f[2], phases: ac.phases, effAc: 'Leads to ' + fcNo(f[2]) + ': ' + lower1(ac.desc) + '.', effCrew: '', effPax: '', assumptionIds: [], comments: '' };
                if (ac.phaseNA.length) row.phaseNA = ac.phaseNA.map(x => ({ phase: x.phase, reason: 'As ' + fcNo(f[2]) + ', the aircraft failure condition it leads to: ' + x.reason, by: BY, at: AT }));
                fha.push(row);
                const addReq = (type, text, rat) => { const q = req.length + 1; req.push({ internalId: 30000 + si * 100 + q, traceId: fid, level: 'L2', type: type, text: text, rat: rat, verifMethod: type === 'Quantitative' ? 'Analysis' : (q % 3 === 0 ? 'Test' : 'Analysis'), verifStatus: (q % 3 === 2) ? 'Pending' : 'Passed', verifEvidence: '' }); };
                addReq('Quantitative', 'The probability of ' + lower1(f[0]) + ' shall not exceed ' + SEV_P[f[1]] + ' per flight hour.', 'Budget set by ' + fcNo(f[2]) + ' through the aircraft level fault tree.');

                // the fault tree
                const tree = parseTree(f[5]);
                const used = [];
                const short = n => n.item ? s[4][n.item - 1][0] : n.ref ? sysByCode[n.ref[0]][5][n.ref[1] - 1][0] : (n.op === 'AND' ? 'all of ' : 'any of ') + n.kids.length;
                const make = (n, isRoot) => {
                    if (n.item) {
                        const it = itemOf[code + '/' + n.item]; if (!it) throw new Error('Petrel demo: ' + fid + ' names item ' + n.item);
                        const again = used.filter(x => x === n.item).length; used.push(n.item);
                        if (it.rec.traceIds.indexOf(sfNo(f[3])) < 0) it.rec.traceIds.push(sfNo(f[3]));
                        const nid = nodeId();
                        return { id: nid, name: it.rec.name + (again ? ', second unit' : '') + ' fails', type: 'basic', lambda: 0, probability: 1 - Math.exp(-it.lambda * T_EXP), inputMode: 'probability', logicalId: (again ? 700000 : 600000) + it.idx, displayId: 'BE-' + nid, realizedByItemId: it.rec.internalId };
                    }
                    if (n.ref) {
                        const t = sysByCode[n.ref[0]]; if (!t || !t[5][n.ref[1] - 1]) throw new Error('Petrel demo: ' + fid + ' links to a failure condition that does not exist');
                        const nid = nodeId();
                        return { id: nid, name: t[5][n.ref[1] - 1][0], type: 'gate', gateType: 'TRANSFER', linkedPageId: pageId(n.ref[0], n.ref[1]), probability: 0, logicalId: nid, displayId: 'G-' + nid };
                    }
                    const nid = nodeId();
                    const g = { id: nid, name: isRoot ? f[0] : (n.op === 'AND' ? 'Loss of ' : 'Any of ') + n.kids.map(short).join(n.op === 'AND' ? ' and ' : ', ').slice(0, 110), type: 'gate', gateType: n.op, probability: 0, logicalId: nid, displayId: 'G-' + nid };
                    if (isRoot) g.allocatedDAL = SEV_DAL[f[1]];
                    g.children = n.kids.map(c => make(c, false));
                    if (n.op === 'AND') {
                        const leaves = n.kids.filter(c => c.item); const distinct = leaves.map(c => c.item).filter((x, i2, a) => a.indexOf(x) === i2);
                        if (distinct.length >= 2 && SEV_RANK[f[1]] >= 3) cmaSeeds.push({ code: code, fid: fid, page: pageId(code, k), gate: nid, items: distinct.map(x => s[4][x - 1]), sev: f[1] });
                        if (distinct.length >= 2 && isRoot === false && req.filter(r => r.type === 'Independence' && r.traceId === fid).length < 2) addReq('Independence', distinct.map(x => s[4][x - 1][0]).join(' and ') + ' shall share no power source, signal path, location or software that could fail them together.', 'Supports the AND gate "' + g.name + '" in the fault tree of ' + fid + '.');
                    }
                    return g;
                };
                const root = make(tree, true);
                s[4].forEach((it, q) => { if (used.indexOf(q + 1) >= 0) (itemUse[code + '/' + (q + 1)] = itemUse[code + '/' + (q + 1)] || []).push({ fid: fid, sev: f[1], single: tree.op === 'OR' && tree.kids.some(c => c.item === q + 1), ac: f[2], hid: hid }); });
                if (needsPage[code + '/' + k]) ftaPages.push({ id: pageId(code, k), name: 'PSSA · ' + s[1] + ' · ' + f[0], root: root, treeLevel: 'system', systemId: id, mode: 'top-down', linkedFhaIds: (SEV_RANK[f[1]] < SEV_RANK[ac.sev] && usedByTree[code + '/' + k] && PETREL_UNLINK_CONTRIBUTORS) ? [] : [hid] });
            });
            // the system matrix: one line per function, loss on the left and malfunction on the right; an empty cell says why it is empty
            functions.forEach((fn, fi) => {
                const mine = s[5].map((f, k0) => ({ f: f, id: sysFcId(code, k0 + 1) })).filter(x => x.f[4] === fi);
                const loss = mine.filter(x => x.f[2] % 2 === 1), mal = mine.filter(x => x.f[2] % 2 === 0), rowsN = Math.max(loss.length, mal.length, 1);
                for (let q = 0; q < rowsN; q++) {
                    const row = { internalId: 90000 + si * 100 + fcim.length + 1, awareness: (loss[q] || mal[q]) ? acInfo[(loss[q] || mal[q]).f[2]].aware : 'Aware', rationale: '', subId: fn.funcId };
                    if (loss[q]) { row.tlId = loss[q].id; row.tlDesc = loss[q].f[0]; } else { row.tlId = ''; row.tlDesc = ''; row.tlNa = q ? 'The loss of this function is on the line above.' : 'Losing this function has no effect of its own; its effect is carried by the malfunction case.'; row.tlNaBy = 'engineer'; row.tlNaAt = AT; }
                    if (mal[q]) { row.mId = mal[q].id; row.mDesc = mal[q].f[0]; } else { row.mId = ''; row.mDesc = ''; row.mNa = q ? 'The malfunction of this function is on the line above.' : 'This function can only stop working; it has no way to act wrongly that is not already the loss case.'; row.mNaBy = 'engineer'; row.mNaAt = AT; }
                    row.plId = ''; row.plDesc = ''; row.plNa = 'The redundancy is inside the system. A partial loss leaves the function available and is tracked as reduced redundancy in the fault tree.'; row.plNaBy = 'engineer'; row.plNaAt = AT;
                    fcim.push(row);
                }
            });
            return { id: id, name: s[1], role: s[2], asmCounter: 1, functions: functions, fcim: fcim, extractedFCs: [], fha: fha, req: req, asm: [] };
        });

        // ---- aircraft level trees: every Catastrophic and Hazardous aircraft failure condition, built from the system trees that lead to it
        Object.keys(acInfo).map(Number).forEach(num => {
            const f = acInfo[num]; if (SEV_RANK[f.sev] < 3) return;
            // only the system failure conditions that cause it on their own; the lesser ones are reached through the system trees
            let feeds = []; SYS.forEach(s => s[5].forEach((x, k) => { if (x[2] === num && needsPage[s[0] + '/' + (k + 1)]) feeds.push([s[0], k + 1, x[0], s[1], SEV_RANK[x[1]]]); }));
            if (!feeds.length) return;
            const top = Math.max.apply(null, feeds.map(x => x[4])); feeds = feeds.filter(x => x[4] >= Math.min(top, SEV_RANK[f.sev]));
            const rid = nodeId();
            ftaPages.push({ id: 'pg-ac-fc' + pad2(num), name: 'PASA · ' + fcNo(num) + ' ' + lower1(f.desc), treeLevel: 'aircraft', mode: 'top-down', linkedFhaIds: acFhaData.filter(r => r.fcId === fcNo(num)).map(r => r.internalId),
                root: { id: rid, name: f.desc, type: 'gate', gateType: 'OR', probability: 0, allocatedDAL: SEV_DAL[f.sev], logicalId: rid, displayId: 'G-' + rid,
                    children: feeds.map(x => { const nid = nodeId(); return { id: nid, name: x[3] + ': ' + lower1(x[2]), type: 'gate', gateType: 'TRANSFER', linkedPageId: pageId(x[0], x[1]), probability: 0, logicalId: nid, displayId: 'G-' + nid }; }) } });
        });
        const allocPages = ftaPages.slice();
        // Weighted apportionment (the tool's own: each branch carries a weight, a percentage of its gate's budget). The
        // failure rates are fixed; what each branch can deliver is known from them, so the budget of each gate is shared
        // out in that proportion: an OR gate by each branch's share of the sum, an AND gate by each branch's share of the
        // product. A tree whose top meets its target then has every branch inside its budget, and a tree whose top does
        // not shows it at the top. No failure rate is touched.
        (function setWeights() {
            const byId = {}; allocPages.forEach(p => { byId[p.id] = p; });
            const memo = {}, seen = {};
            const pOf = n => {
                if (n.type === 'basic') return n.probability;
                if (n.gateType === 'TRANSFER') { const id = n.linkedPageId; if (memo[id] === undefined) { if (seen[id] || !byId[id]) return 0; seen[id] = true; memo[id] = pOf(byId[id].root); } return memo[id]; }
                const k = (n.children || []).map(pOf);
                return n.gateType === 'AND' ? k.reduce((a, b) => a * b, 1) : 1 - k.reduce((a, b) => a * (1 - b), 1);
            };
            const walk = n => {
                const kids = n.children || []; if (!kids.length) return;
                const ps = kids.map(pOf), and = n.gateType === 'AND';
                const parts = ps.map(v => and ? -Math.log(Math.max(v, 1e-300)) : v), sum = parts.reduce((a, b) => a + b, 0);
                // 19 Dec 2026: six significant figures, not four decimal places of a percent. The fixed rounding made a branch far
                // smaller than its siblings (three control computers under an AND beside a whole actuator set) a weight of
                // exactly 0, which told the engine to give that branch nothing while its computers were held at another tree's
                // budget: five gates showed over-committed for a rounding, not a design, reason.
                if (sum > 0 && kids.length > 1) kids.forEach((c, i) => { c.weight = Number((parts[i] / sum * 100).toPrecision(6)); });
                kids.forEach(walk);
            };
            allocPages.forEach(p => walk(p.root));
        })();
        mirror(ftaPages, { nextId: nodeId, factor: 0.8, factorFor: p => (/pg-(fcs|adr|eps|hyd)/.test(p.id) ? 0.7 : null) });

        // ---- FMEA: a functional row for each aircraft failure condition, a piece part row for each item
        const fmeaData = [];
        Object.keys(acInfo).map(Number).forEach(num => {
            const f = acInfo[num], head = acHead[num];
            fmeaData.push({ internalId: rowId(), fmeaType: 'functional', scope: 'aircraft', owningSystemId: '', fmeaId: 'FMF-' + pad3(num), funcSubId: sfNo(f.sf), funcMode: num % 2 ? 'Loss of function' : 'Malfunction', phase: list(head.phases)[0], localEffect: f.desc, nextEffect: head.effAc, endEffect: fcNo(num) + ': ' + f.sev, detection: f.aware === 'Aware' ? 'Annunciated to the crew' : 'Not annunciated; found by its effect', severity: f.sev, linkedFcId: fcNo(num), compensating: ftaPages.some(p => p.id === 'pg-ac-fc' + pad2(num)) ? 'See the fault tree pg-ac-fc' + pad2(num) : 'Carried by the system level trees', remarks: '' });
        });
        SYS.forEach(s => s[4].forEach((it, q) => {
            const use = (itemUse[s[0] + '/' + (q + 1)] || []).slice().sort((a, b) => (b.single - a.single) || (SEV_RANK[b.sev] - SEV_RANK[a.sev]));
            if (!use.length) return;
            const u = use[0], mode = MODE_BY_TYPE[it[1]] || ['Loss of function', 'Built in test'];
            fmeaData.push({ internalId: rowId(), fmeaType: 'piece-part', scope: 'system', owningSystemId: sysId(s[0]), fmeaId: 'FM-' + CODE(s[0]) + '-' + pad2(q + 1), part: it[0], mode: mode[0], localEffect: it[0] + ' no longer does its job', nextEffect: u.single ? '' : 'Redundancy toward ' + u.fid + ' is reduced', endEffect: u.single ? u.fid + ': ' + u.sev : 'No effect alone; with a second failure, ' + u.fid, detection: mode[1], severity: u.single ? u.sev : 'Minor', compensating: u.single ? 'Probability shown in the fault tree of ' + u.fid : 'The remaining redundant units', remarks: '', beId: 0, parentLibKey: '', rate: it[3], time: T_EXP, prob: 1 - Math.exp(-it[3] * T_EXP) });
        }));

        // ---- zonal, particular risk and common mode analyses
        const sfOfSys = c => (sysByCode[c][5] || []).map(f => sfNo(f[3])).filter((x, i, a) => a.indexOf(x) === i);
        // a zone houses a function only when the zone holds most of the system that carries it; systems spread across many zones are reached through their routes
        const zonesOf = {}; ZONES.forEach(z => z[2].forEach(c => { zonesOf[c] = (zonesOf[c] || 0) + 1; }));
        const worstOf = sfs => { let w = 0; Object.keys(acInfo).forEach(num => { if (sfs.indexOf(sfNo(acInfo[num].sf)) >= 0) w = Math.max(w, SEV_RANK[acInfo[num].sev]); }); return w; };
        const zsaData = ZONES.map((z, zi) => {
            const housed = z[2].filter(c => zonesOf[c] <= 2).reduce((a, c) => a.concat(sfOfSys(c).filter(x => a.indexOf(x) < 0)), []).slice(0, 10);
            const w = worstOf(housed), sev = w > SEV_RANK[z[5]] ? Object.keys(SEV_RANK).filter(k => SEV_RANK[k] === w)[0] : z[5];
            return { internalId: rowId(), zoneId: z[0], desc: z[1], equip: z[2].map(c => sysByCode[c][1]).join(', '), severity: sev, interference: z[3], mitigation: z[4], housedFunctions: housed,
                assessedBy: SIGNERS[zi % 3], assessMethod: zi % 7 === 3 ? 'analysis' : 'drawing-review', assessedOn: '2026-11-' + pad2(3 + (zi % 24)), findingStatus: zi % 9 === 4 ? 'open' : 'closed' };
        });
        const praData = PRA.map((r, i) => ({ internalId: rowId(), praId: 'PRA-' + pad3(i + 1), threat: r[0], desc: r[1], systems: r[2].map(c => sysByCode[c][1]).join(', '), csfl: r[3], mitigation: r[4], affectedZones: r[5] }));
        // each particular risk: what is hit together, the effect, the classification, and whether that is acceptable
        praData.forEach((row, i) => {
            const hit = []; (row.affectedZones || []).forEach(zid => { const z = zsaData.find(x => x.zoneId === zid); (z ? z.housedFunctions : []).forEach(sf => { if (hit.indexOf(sf) < 0) hit.push(sf); }); });
            const fromSys = PRA[i][2].reduce((a, c) => a.concat(sfOfSys(c).filter(x => a.indexOf(x) < 0)), []);
            const affected = (hit.length ? hit : fromSys).slice(0, 4);
            const fcIds = []; affected.forEach(sf => { const rows = acFhaData.filter(f => f.subId === sf).sort((a, b) => SEV_RANK[b.severity] - SEV_RANK[a.severity]); if (rows[0] && fcIds.length < 3) fcIds.push(rows[0].internalId); });
            const open = i % 7 === 3;
            row.scenarios = [{ scnId: 'S1', affected: affected, fcIds: fcIds, effect: row.csfl, acceptable: open ? 'open' : 'yes', rationale: open ? 'Waits for the trajectory analysis on the released CAD model.' : 'The mitigation leaves the redundant path outside the threat: ' + lower1(row.mitigation) }];
        });

        const CM = {
            Computing: ['design-error', 'The units run the same specification; a requirement error would be in all of them.', 'A dissimilar backup with its own requirements and its own team.'],
            Sensing: ['environmental', 'The sensors see the same icing, rain and temperature.', 'Separate locations and separate heater supplies.'],
            Hydraulic: ['zonal', 'The lines run through one zone where a single burst could reach them.', 'Separation shown on the CAD model; see the zonal analysis.'],
            Electrical: ['installation', 'The feeders share a connector panel.', 'Separate connectors, keyed so they cannot be crossed.'],
            Electromechanical: ['maintenance-error', 'Both units are rigged by the same task on the same visit.', 'Staggered maintenance and an independent inspection.'],
            Structural: ['manufacturing', 'The parts come from one batch and one process.', 'Batch traceability and a sampling inspection.'],
            Fluid: ['maintenance', 'One contaminated fluid supply reaches both.', 'Filter monitoring and separate servicing points.'],
            Pneumatic: ['thermal', 'Both units sit in the same hot bay.', 'Thermal qualification with margin; bay temperature monitored.'],
            Display: ['design-error', 'Both displays run the same graphics software.', 'An independent comparison monitor and the standby instrument.'],
            Control: ['design-error', 'Both channels run the same control logic.', 'Independent monitor channel.'], Propulsion: ['environmental', 'Both engines see the same weather and the same fuel.', 'Engine certification for rain, hail, ice and birds.'],
            Communication: ['installation', 'Antennas close together.', 'Upper and lower antenna positions.'], Recording: ['installation', 'Common mounting.', 'Separate racks.']
        };
        const cmaData = [], seenCma = {};
        cmaSeeds.forEach(sd => {
            if (seenCma[sd.fid]) return; seenCma[sd.fid] = true;
            const m = CM[sd.items[0][1]] || CM.Computing, k = cmaData.length + 1;
            cmaData.push({ internalId: rowId(), cmaId: 'CMA-' + pad3(k), subject: sysByCode[sd.code][1] + ': ' + sd.items.map(x => x[0]).join(' and '), claim: sd.items.map(x => x[0]).join(' and ') + ' fail independently of each other (AND gate in the tree of ' + sd.fid + ').', modes: [m[0]], linkedGateIds: [sd.page + ':' + sd.gate], findings: m[1], mitigation: m[2], status: (k % 7 === 3) ? 'Open' : (k % 5 === 0 ? 'Mitigated' : 'Closed — Accepted'), scope: 'system', owningSystemId: sysId(sd.code) });
        });
        [['Both elevon control channels at the aft pressure wall', 'Channels A and B cross the aft pressure wall independently of a rotor burst from either engine.', 'zonal', 'Both penetrations are inside the fragment zone of both engines. They are 1.8 m apart, which is more than the fragment swept width, but the claim rests on the engine stagger.', 'Open: waits for the rotor burst analysis on the released engine position.', 'Open'],
         ['Ice shed into both engines', 'The two engines fail independently in icing.', 'environmental', 'One sheet of ice from the upper surface ahead of the inlets can reach both fans. The engines are not independent for this threat.', 'Heated upper surface with a shed monitor; treated as a single cause in the tree of FC-66.', 'Mitigated'],
         ['Common flight control software', 'The three primary flight control computers fail independently.', 'design-error', 'They run the same control law software. A software error is common to all three.', 'A dissimilar backup computer with separately written software (LRU-FCS-04 and LRU-FCS-06).', 'Closed — Accepted'],
         ['Cabin bays and the pressure walls between them', 'A decompression of one bay does not fail the walls of the next.', 'thermal', 'The walls are sized for full differential pressure from either side, but the blow out panels are a common design.', 'Panel opening pressure checked on every unit; see CMA of the pressure vessel.', 'Closed — Accepted'],
         ['All three hydraulic systems at the inboard elevons', 'Systems A, B and C fail independently.', 'zonal', 'All three reach the aft centerbody under the engines.', 'Electro hydrostatic backup actuators need no hydraulic supply; see the zonal analysis of Z-ACB.', 'Mitigated'],
         ['Air data probes on the centerbody nose', 'The three probe sets fail independently in the erroneous sense.', 'environmental', 'All probes are on the same leading edge and can ice or be struck together.', 'Left, right and lower positions; three heater controllers; inertial speed monitor in the voter.', 'Closed — Accepted']
        ].forEach(r => { const k = cmaData.length + 1; cmaData.push({ internalId: rowId(), cmaId: 'CMA-' + pad3(k), subject: r[0], claim: r[1], modes: [r[2]], linkedGateIds: [], findings: r[3], mitigation: r[4], status: r[5], scope: 'aircraft', owningSystemId: '' }); });

        const item = (c, q) => 'LRU-' + CODE(c) + '-' + pad2(q);
        const routingData = [
            ['Flight control channel A harness', 'LV', 'Flight deck, behind the centerbody leading edge, along the cabin crown, through the aft pressure wall to the left elevon actuators.', ['Z-FD', 'Z-LEC', 'Z-CRN', 'Z-APW', 'Z-ACB', 'Z-TE-IL', 'Z-TE-OL'], ['SF-01', 'SF-02'], [item('fcs', 19)]],
            ['Flight control channel B harness', 'LV', 'Forward equipment bay, along the underfloor tunnel on the right, through the aft pressure wall to the right elevon actuators.', ['Z-FEB', 'Z-UFL', 'Z-APW', 'Z-ACB', 'Z-TE-IR', 'Z-TE-OR'], ['SF-01', 'SF-02'], [item('fcs', 20)]],
            ['Hydraulic system A pressure and return', 'HV', 'Engine 1 pylon down through the aft centerbody, forward in the belly fairing left of the keel to the hydraulic bay and the left gear bay; aft to the left elevons.', ['Z-PYL-1', 'Z-ACB', 'Z-APW', 'Z-BLY', 'Z-HYB', 'Z-MLG-L', 'Z-TE-IL', 'Z-TE-OL'], ['SF-30'], [item('hyda', 4)]],
            ['Hydraulic system B pressure and return', 'HV', 'Engine 2 pylon down through the aft centerbody, forward in the belly fairing right of the keel to the hydraulic bay and the right gear bay; aft to the right elevons.', ['Z-PYL-2', 'Z-ACB', 'Z-APW', 'Z-BLY', 'Z-HYB', 'Z-MLG-R', 'Z-TE-IR', 'Z-TE-OR'], ['SF-30'], [item('hydb', 4)]],
            ['Hydraulic system C pressure and return', 'HV', 'Aft equipment bay, the underfloor tunnel, through the aft pressure wall to both inboard elevons.', ['Z-AEB', 'Z-UFL', 'Z-APW', 'Z-ACB', 'Z-TE-IL', 'Z-TE-IR'], ['SF-30'], [item('hydc', 4)]],
            ['Left engine fuel feed', 'HV', 'Left inner tank through the wing root, in a shrouded pipe across the aft centerbody, to the engine 1 pylon.', ['Z-TK-L', 'Z-WR-L', 'Z-ACB', 'Z-PYL-1'], ['SF-26'], [item('fue', 12)]],
            ['Right engine fuel feed', 'HV', 'Right inner tank through the wing root, in a shrouded pipe across the aft centerbody, to the engine 2 pylon.', ['Z-TK-R', 'Z-WR-R', 'Z-ACB', 'Z-PYL-2'], ['SF-26'], [item('fue', 13)]],
            ['Left generator feeders', 'HV', 'Engine 1 pylon, the aft centerbody, forward along the crown and down at the forward cross aisle to the main equipment bay.', ['Z-PYL-1', 'Z-ACB', 'Z-APW', 'Z-CRN', 'Z-CAB-FWD', 'Z-MEB'], ['SF-29'], [item('eps', 6)]],
            ['Right generator feeders', 'HV', 'Engine 2 pylon, the aft centerbody, forward under the floor to the main equipment bay.', ['Z-PYL-2', 'Z-ACB', 'Z-APW', 'Z-UFL', 'Z-MEB'], ['SF-29'], [item('eps', 7)]],
            ['Trim fuel transfer line', 'HV', 'Aft trim tank outboard along the rear of the centerbody to both inner tanks.', ['Z-TKT', 'Z-ACB', 'Z-WR-L', 'Z-WR-R'], ['SF-05'], [item('fue', 10)]]
        ].map((r, i) => ({ internalId: rowId(), routingId: 'RT-' + pad3(i + 1), name: r[0], kind: r[1], desc: r[2], routesThroughZones: r[3], carriesFunctions: r[4], carriesItems: r[5] }));
        const users = c => SYS.filter(s => s[5].some(f => f[5].indexOf('@' + CODE(c) + '-') >= 0)).map(s => sysId(s[0]));
        const resourcesData = [
            ['270 V DC and 115 V AC electrical power', 'Electrical', ['eps'], SYS.filter(s => ['eps', 'emp', 'pvs', 'lhp', 'crg'].indexOf(s[0]) < 0).map(s => sysId(s[0]))],
            ['Emergency electrical power', 'Electrical', ['emp'], ['sys-fcs', 'sys-avi', 'sys-adr', 'sys-prp1', 'sys-prp2']],
            ['Hydraulic pressure, system A', 'Hydraulic', ['hyda'], ['sys-fcs', 'sys-ldg', 'sys-brk', 'sys-trv']],
            ['Hydraulic pressure, system B', 'Hydraulic', ['hydb'], ['sys-fcs', 'sys-brk', 'sys-str', 'sys-trv']],
            ['Hydraulic pressure, system C', 'Hydraulic', ['hydc'], ['sys-fcs', 'sys-hlf']],
            ['Fuel', 'Fuel', ['fue'], ['sys-prp1', 'sys-prp2', 'sys-apu']],
            ['Compressed air for the cabin', 'Pneumatic', ['ecs'], ['sys-prs', 'sys-ing']],
            ['Air data and inertial reference', 'Electrical', ['adr'], users('adr')]
        ].map((r, i) => ({ internalId: rowId(), resId: 'RES-' + pad2(i + 1), name: r[0], type: r[1], providedBy: r[2].map(sysId), consumedBy: [], consumedBySystems: r[3] }));

        // ---- minimum acceptable configuration: for each sub-function, the systems it needs
        const UNITS = { prp: [1, ['prp1', 'prp2']], hyd: [1, ['hyda', 'hydb', 'hydc']] };
        const macModels = SUBS.map(s => {
            const n = s[0], codes = SYS.filter(x => x[5].some(f => f[3] === n) && !/^(prp[12]|hyd[abc])$/.test(x[0])).map(x => x[0]);
            return { id: 'mac-sf' + pad2(n), subId: sfNo(n), phase: 'all', clauses: codes.map(c => UNITS[c] ? { min: UNITS[c][0], of: UNITS[c][1].map(sysId) } : { min: 1, of: [sysId(c)] }), substantiation: (n % 4 === 0) ? { kind: 'assumed', ref: 'Waits for the system description document of the ' + (codes[0] ? sysByCode[codes[0]][1] : 'aircraft') } : { kind: 'sdd', ref: 'BW250-SDD-' + CODE(codes[0] || 'ac') + '-001' } };
        }).filter(m => m.clauses.length);

        const pc = {
            regulation: 'part-25', part23Class: '', missionDuration: T_EXP, override: false, piQ: 1, piE: 1,
            markovModels: [
                { id: 'mkv-generation', name: 'Electrical generation: four generators with restoration in flight', states: [{ name: 'Four generators on line', isFailed: false }, { name: 'Three generators on line', isFailed: false }, { name: 'Two generators on line', isFailed: false }, { name: 'One generator and the APU', isFailed: false }, { name: 'Ram air turbine only', isFailed: false }, { name: 'No generation', isFailed: true }],
                    transitions: [{ from: 'Four generators on line', to: 'Three generators on line', rate: 3.2e-4 }, { from: 'Three generators on line', to: 'Two generators on line', rate: 2.4e-4 }, { from: 'Two generators on line', to: 'One generator and the APU', rate: 1.6e-4 }, { from: 'One generator and the APU', to: 'Ram air turbine only', rate: 1.8e-4 }, { from: 'Ram air turbine only', to: 'No generation', rate: 2.5e-4 }, { from: 'Three generators on line', to: 'Four generators on line', rate: 0.5 }, { from: 'Two generators on line', to: 'Three generators on line', rate: 0.5 }] },
                { id: 'mkv-pitch', name: 'Pitch control: hydraulic and electro hydrostatic actuation of the inboard elevons', states: [{ name: 'All actuators working', isFailed: false }, { name: 'One hydraulic actuator lost', isFailed: false }, { name: 'Both hydraulic actuators lost, backup carrying', isFailed: false }, { name: 'One side on backup, other side lost', isFailed: false }, { name: 'No pitch control', isFailed: true }],
                    transitions: [{ from: 'All actuators working', to: 'One hydraulic actuator lost', rate: 6.0e-5 }, { from: 'One hydraulic actuator lost', to: 'Both hydraulic actuators lost, backup carrying', rate: 3.0e-5 }, { from: 'Both hydraulic actuators lost, backup carrying', to: 'One side on backup, other side lost', rate: 8.0e-5 }, { from: 'One side on backup, other side lost', to: 'No pitch control', rate: 4.0e-5 }] }
            ],
            libraryStandard: 'MIL-HDBK-217F', libraryEnv: 'AIC', libraryQuality: 'Full', useStressPrediction: false, operatingTempC: 40, activationEnergyEv: 0.7,
            customLibrary: {
                'BW-FCS-EHA': { name: 'Electro hydrostatic elevon actuator', lambda: 4.0e-5, group: 'NPRD Electromechanical', source: 'NPRD-2016', category: 'actuator' },
                'BW-PVS-WALL': { name: 'Flat pressure wall panel, bay to bay', lambda: 1.0e-8, group: 'Structures', source: 'Assumed', category: 'structure' },
                'BW-IPS-SHED': { name: 'Upper surface ice shed monitor', lambda: 2.0e-5, group: 'NPRD Sensors', source: 'NPRD-2016', category: 'sensor' }
            },
            aiSettings: { anthropicModel: 'claude-fable-5', voyageModel: 'voyage-3-large', maxTokens: 4096, costCap: 40, topK: 5 },
            macModels: macModels, coffe: null, interdep: null, ipDispositions: {}, interfaces: [],
            ram: { tasks: SYS.map((s, i) => ({ id: 'RAM-' + pad3(i + 1), name: s[4][0][0] + ' replacement', itemId: item(s[0], 1), beRef: '', activeRepair: REPAIR_H[s[4][0][1]] || 2, timeSrc: 'Assumed for this demo aircraft, by kind of part', logistics: 6, admin: 2, interval: 0, demonstrated: null, by: '' })), spares: [], alloc: [], msg3: [] },
            relAnalytics: { fracas: [], weibull: [], growth: [] }, rbdMc: { runs: 0, seed: 0 }, swrel: { rows: [] }, sneak: { rows: [] }, msg3x: { rows: [], notes: '' }, lcc: { rows: [] }, relFw: { rows: [] },
            ramSettings: { annualFH: 4200, fleetSize: 40, targetAvailability: 0.985 },
            // 25 Dec 2026: the RAM Autopilot, ready to run. How it is flown and kept is invented, like the aircraft.
            ramAuto: (function () { const by = { by: 'Safety Lab demo', at: '2026-12-25T12:00:00.000Z' }, v = x => Object.assign({ v: x }, by), t = {}; Object.keys(REPAIR_H).forEach(k => { t[k] = v(REPAIR_H[k]); }); return { typeTimes: t, ops: { L: v(5), away: v(2), prep: v(0.5), order: v(12) }, fleet: { crews: v(3), pl: v(95), lead: v(30) }, assumed: v('state') }; })(), mxAnalytics: { annualFH: 4200, lora: [] },
            threadLinks: [],
            problemReports: [
                ['Inboard elevon backup actuator rate below the handling qualities need at low temperature', 'Rig test at minus 40 degrees: the electro hydrostatic actuator reaches 31 degrees per second against a need of 40.', true, 'Rig test RT-FCS-012', 'FC-01', 'corrective-action', [['open', 0, 'raised from the rig'], ['analyzed', 1, 'fluid viscosity at the cold end'], ['corrective-action', 1, 'motor pump resized, change request CR-0311']]],
                ['Angle of attack vane 2 heater current outside limits in the icing tunnel', 'Heater drew 12 percent less current than specified; the vane iced after 9 minutes.', true, 'Icing tunnel run 44', 'FC-08', 'closed', [['open', 2, 'raised from the tunnel'], ['analyzed', 0, 'connector resistance'], ['corrective-action', 0, 'connector changed'], ['verified', 2, 'three runs clean'], ['closed', 1, 'closed with evidence']]],
                ['Blow out panel opens 8 percent above its set pressure', 'Two of twelve panels in the bay venting test opened late.', true, 'Bay venting test BV-03', 'FC-44', 'analyzed', [['open', 1, 'raised from the test'], ['analyzed', 0, 'hinge friction; wall load case rerun']]],
                ['Cargo door lock sensor set B reads locked with the lock at 85 percent travel', 'Found in the door rig; sensor target is too long.', true, 'Door rig DR-007', 'FC-84', 'open', [['open', 2, 'raised from the rig']]],
                ['Cabin management controller resets when the galley load is switched', 'No safety effect; passenger address is on its own amplifier.', false, 'System integration bench', '', 'closed', [['open', 0, 'raised from the bench'], ['closed', 1, 'software patch 2.3']]],
                ['Upper surface heater zone 3 shows a cold stripe in the thermal survey', 'A 40 mm unheated stripe at a panel joint ahead of the engine 2 inlet.', true, 'Thermal survey TS-02', 'FC-66', 'deferred', [['open', 1, 'raised from the survey'], ['analyzed', 2, 'ice width below the fan damage size'], ['deferred', 0, 'to the natural icing flights']]]
            ].map((r, i) => ({ id: 'PR-' + (201 + i), title: r[0], description: r[1], safetyRelated: r[2], source: r[3], linked: r[4], state: r[5], raisedBy: SIGNERS[r[6][0][1]], raisedAt: '2026-10-' + pad2(5 + i * 3) + 'T09:00:00.000Z', deferral: r[5] === 'deferred' ? { until: 'Natural icing flight campaign', by: SIGNERS[0], basis: 'Ice width is below the size that damages a fan; shown by analysis.' } : null, disposition: r[5] === 'closed' ? r[6][r[6].length - 1][2] : '', history: r[6].map((h, k) => ({ state: h[0], by: SIGNERS[h[1]], at: '2026-1' + (k > 2 ? 1 : 0) + '-' + pad2(5 + i * 3 + k * 2) + 'T09:00:00.000Z', note: h[2] })) })),
            reqVal: {}, appA: { attests: {} }, isITARControlled: false,
            ckptAttest: { 'AFHA:cmp': { by: BY, at: AT }, 'AFHA:sub': { by: BY, at: AT }, 'PASA:cerr': { by: BY, at: AT }, 'SFHA:cmp': { by: BY, at: AT } },
            ckptTailored: { 'ZSA:ins': { rationale: 'No aircraft exists yet. The zonal analysis is done on the CAD model; the inspection of the built aircraft follows.', by: BY, at: AT } },
            safetyProgramPlan: { slots: { combinedEffects: 0, aircraftTrees: allocPages.filter(p => p.treeLevel === 'aircraft').length, quantification: 0, independence: 0 }, notes: 'Demonstration project. The Petrel BW-250 is an invented aircraft; the assumption register shows what the specification gave and what we assumed.', intake: { at: AT, basis: 'ASSUMED 14 CFR Part 25 and AC 25.1309-1B, with special conditions for the configuration; no certification basis has been agreed', route: 'demo' } },
            aiProvenance: [], aiDrafts: {}, zonalAccepted: {}, paPlan: { owner: SIGNERS[2], independent: 'yes', sampling: 'random', samplePct: 10, cadence: 'Every design review and every quarter' },
            eventTrees: [
                { id: 'ET-001', name: 'Uncontained rotor burst of one engine', initiator: { desc: 'A one third disc fragment leaves an engine mounted above the aft centerbody', freq: 1.0e-7 },
                    barriers: [{ name: 'Fragment path misses the other engine', pFail: 0.02, note: 'Engines staggered fore and aft.', linkedPageId: 'pg-prp-01' }, { name: 'One actuator of each inboard elevon pair survives', pFail: 0.05, note: 'Actuators 1.2 m apart; one outside the fragment path.', linkedPageId: 'pg-fcs-01' }, { name: 'Aft pressure wall holds or vents safely', pFail: 0.1, note: 'Upper skin shield; blow out panels.', linkedPageId: 'pg-pvs-02' }, { name: 'Crew flies the single engine diversion', pFail: 0.01, pCcf: 0.1, note: 'Standard engine failure procedure.' }],
                    consequences: { '0000': { severity: 'Major', linkedFcId: 'FC-12', note: 'One engine lost; diversion.', by: SIGNERS[0], at: AT }, '1000': { severity: 'Catastrophic', linkedFcId: 'FC-11', note: 'Both engines lost.', by: SIGNERS[1], at: AT }, '0100': { severity: 'Catastrophic', linkedFcId: 'FC-01', note: 'Pitch control lost.', by: SIGNERS[1], at: AT }, '0010': { severity: 'Hazardous', linkedFcId: 'FC-43', note: 'Decompression with one engine out.', by: SIGNERS[2], at: AT } }, by: BY, at: AT },
                { id: 'ET-002', name: 'Fire in a cargo hold beside the cabin', initiator: { desc: 'A fire starts in a container in the left or right hold', freq: 2.0e-7 },
                    barriers: [{ name: 'Smoke detectors raise the warning within one minute', pFail: 0.003, note: 'Detector set in each hold.', linkedPageId: 'pg-fpr-04' }, { name: 'High rate and metered suppression hold the fire down', pFail: 0.002, note: 'Two bottle sets.', linkedPageId: 'pg-fpr-05' }, { name: 'Hold liner and cabin side wall resist burn through', pFail: 0.001, note: 'Rated for the diversion time.' }, { name: 'Aircraft lands within the diversion time', pFail: 0.01, note: '195 minute diversion.' }],
                    consequences: { '0000': { severity: 'Major', linkedFcId: 'FC-48', note: 'Fire held down; diversion.', by: SIGNERS[0], at: AT }, '0110': { severity: 'Catastrophic', linkedFcId: 'FC-47', note: 'Fire reaches the cabin.', by: SIGNERS[2], at: AT }, '1000': { severity: 'Hazardous', linkedFcId: 'FC-47', note: 'Late detection; suppression still effective.', by: SIGNERS[1], at: AT } }, by: BY, at: AT },
                { id: 'ET-003', name: 'Loss of all normal electrical power', initiator: { desc: 'Both main buses lose power in flight', freq: 1.0e-7 },
                    barriers: [{ name: 'Ram air turbine deploys and comes on line', pFail: 0.003, note: 'Automatic deployment within 8 seconds.', linkedPageId: 'pg-emp-02' }, { name: 'Flight control batteries carry the computers', pFail: 0.0005, note: 'Two batteries.' }, { name: 'APU starts and takes the essential bus', pFail: 0.05, note: 'Start inside the APU envelope.' }],
                    consequences: { '000': { severity: 'Hazardous', linkedFcId: 'FC-57', note: 'Emergency power; land as soon as possible.', by: SIGNERS[0], at: AT }, '110': { severity: 'Catastrophic', linkedFcId: 'FC-61', note: 'No power to the flight control computers.', by: SIGNERS[1], at: AT } }, by: BY, at: AT }
            ],
            bowties: [
                { id: 'BT-001', name: 'FC-01: loss of pitch control', ftaPageId: 'pg-ac-fc01', etaId: 'ET-001', barriers: [
                    { id: 'BT1-P1', side: 'preventive', name: 'Hydraulic and electro hydrostatic actuation on each inboard elevon', trace: { kind: 'gate', ref: 'Loss of pitch control output', logicalId: '' }, requirementId: 'REQ-AC-001' },
                    { id: 'BT1-P2', side: 'preventive', name: 'Dissimilar backup flight control computer', trace: { kind: 'none', ref: '', logicalId: '' } },
                    { id: 'BT1-M1', side: 'mitigative', name: 'One actuator of each inboard elevon pair survives a rotor burst', pFail: 0.05, trace: { kind: 'eta', ref: 'ET-001 · One actuator of each inboard elevon pair survives', logicalId: '', pageId: 'pg-fcs-01', etaId: 'ET-001' } }], by: BY, at: AT },
                { id: 'BT-002', name: 'FC-47: unsuppressed cargo hold fire', ftaPageId: 'pg-ac-fc47', etaId: 'ET-002', barriers: [
                    { id: 'BT2-P1', side: 'preventive', name: 'Cargo acceptance and dangerous goods checks', trace: { kind: 'none', ref: '', logicalId: '' } },
                    { id: 'BT2-M1', side: 'mitigative', name: 'Smoke detection', pFail: 0.003, trace: { kind: 'eta', ref: 'ET-002 · Smoke detectors raise the warning within one minute', logicalId: '', pageId: 'pg-fpr-04', etaId: 'ET-002' } },
                    { id: 'BT2-M2', side: 'mitigative', name: 'Suppression for the diversion time', pFail: 0.002, trace: { kind: 'eta', ref: 'ET-002 · High rate and metered suppression hold the fire down', logicalId: '', pageId: 'pg-fpr-05', etaId: 'ET-002' } }], by: BY, at: AT }
            ]
        };

        // ---- reviews: most of the work is approved; what is not approved is the open work of a live program
        const t0 = Date.parse(AT), day = 86400000, reviewApprovalsData = [];
        const approve = (kind, id2, sys2, k) => { if (k % 11 === 5) return; reviewApprovalsData.push({ kind: kind, id: id2, systemId: sys2, approvedBy: SIGNERS[k % 3], approvedAt: t0 - (30 - (k % 25)) * day, note: '' }); };
        acFhaData.forEach((r, k) => approve('acFha', r.internalId, null, k)); acReqData.forEach((r, k) => approve('acReq', r.internalId, null, k + 3));
        systemsData.forEach(s => { s.fha.forEach((r, k) => approve('sysFha', r.internalId, s.id, k + 1)); s.req.forEach((r, k) => approve('sysReq', r.internalId, s.id, k + 2)); });
        allocPages.forEach((p, k) => approve('ftaPage', p.id, p.systemId || null, k)); praData.forEach((r, k) => approve('pra', r.internalId, null, k)); zsaData.forEach((r, k) => approve('zsa', r.internalId, null, k + 1));
        cmaData.forEach((r, k) => { if (r.status !== 'Open') approve('cma', r.internalId, null, k); }); fmeaData.forEach((r, k) => approve('fmea', r.internalId, null, k + 4));
        const cmt = (i, target, who, text, resolved) => ({ commentId: 900 + i, target: target, authorName: SIGNERS[who], timestamp: t0 - (12 - i) * day, text: text, status: resolved ? 'resolved' : 'open', parentId: null, resolvedAt: resolved ? t0 - day : null, resolvedBy: resolved ? SIGNERS[(who + 1) % 3] : null, resolutionNote: resolved || '' });
        const reviewCommentsData = [
            cmt(0, { kind: 'acFha', id: 1002, systemId: null }, 1, 'Uncommanded pitch is carried Catastrophic near the ground on the basis that no second pitch surface exists. Confirm against the handling qualities assessment once the backup actuator rate is fixed (PR-201).'),
            cmt(1, { kind: 'acFha', id: 1044, systemId: null }, 2, 'The wall failure case depends on the blow out panels opening on time. PR-203 shows two panels opening late. The classification stands; the tree needs the test data.'),
            cmt(2, { kind: 'acReq', id: 1501, systemId: null }, 0, 'Analysis evidence predates the engine stagger change. Rerun before this requirement is shown as passed.'),
            cmt(3, { kind: 'zsa', id: zsaData.find(z => z.zoneId === 'Z-APW').internalId, systemId: null }, 1, 'The 1.8 m between the channel penetrations is taken from the layout drawing, not the CAD model. Measure it on the model.'),
            cmt(4, { kind: 'cma', id: cmaData[cmaData.length - 6].internalId, systemId: null }, 2, 'Open until the rotor burst analysis is rerun on the released engine position.'),
            cmt(5, { kind: 'pra', id: praData[16].internalId, systemId: null }, 0, 'Ice shed is treated as a single cause for both engines. Agreed.', 'Recorded as a single cause in the tree of FC-66; no independence is claimed.'),
            cmt(6, { kind: 'acFha', id: 1071, systemId: null }, 1, 'Half the exits on one side is the certification case. The 14 m longest path is an assumption (ASM-AC-008) until the mock up trial.'),
            cmt(7, { kind: 'sysFha', id: sysFhaInternal['fue/6'], systemId: 'sys-fue' }, 0, 'Trim transfer moving the center of gravity out of limits needs the independent low level sensor to fail as well. Check that the sensor is really independent of the quantity processors.')
        ];

        const maxId = Math.max(_node, _row, 99999) + 1000;
        return {
            projectName: 'Petrel BW-250 · Blended Wing Body Airliner',
            acFunctionsData: acFunctionsData, acFcimData: acFcimData, acExtractedFCs: [], acFhaData: acFhaData, acReqData: acReqData, acAssumptionsData: acAssumptionsData, acAsmCounter: acAssumptionsData.length + 1,
            systemsData: systemsData, activeSystemId: null,
            praData: praData, zsaData: zsaData, cmaData: cmaData, routingData: routingData, resourcesData: resourcesData,
            fmeaData: fmeaData, fmeaCounter: fmeaData.length + 1, itemsData: itemsData,
            flightPhasesData: [['Standing', '0.5'], ['Taxi', '0.3'], ['Takeoff', '0.05'], ['Climb', '0.5'], ['Cruise', '8.3'], ['Descent', '0.45'], ['Approach', '0.2'], ['Landing', '0.05']].map(p => ({ phase: p[0], altFrom: '', altFromUnit: 'AGL', altTo: '', altToUnit: 'AGL', duration: p[1], durationUnit: 'hours' })),
            ftaPages: ftaPages, activeFTAPageId: 'pg-ac-fc01', internalIdCounter: maxId,
            typeCounters: { gate: 1, basic: 1, undeveloped: 1, conditioning: 1, house: 1 },
            ftaConfig: { mode: 'top-down', apportion: 'weighted', targetP: 1e-9, linkedFhaId: '', exposureTime: T_EXP, exposureSource: 'manual' },
            projectConfig: pc, reviewApprovalsData: reviewApprovalsData, reviewCommentsData: reviewCommentsData, reviewCounter: 908
        };
    }

    // Called after load, and again after the Autopilots have been answered (their rules change what a zone event reaches).
    function signZones() {
        // Zonal findings the program has looked at and signed. The spatial model lists every single zone event that could
        // reach a Catastrophic or Hazardous condition; a zone below has its engineering basis, and its fingerprint comes from the
        // live model so that a change to what the zone holds reopens the signature. The zones not listed stay open on purpose:
        // the aft pressure wall and aft centerbody (both flight control channels pass through) and the hydraulic bay (systems A and B).
        try {
            const ZB = {
                'Z-AEB': 'Only hydraulic system C passes through this bay. Systems A and B and the electro hydrostatic backup actuators are outside it; losing C alone leaves every control surface powered.',
                'Z-CRN': 'The crown carries flight control channel A and the left generator feeders only. Channel B and the right feeders run under the floor, a full cabin height away. No single event in the crown reaches both.',
                'Z-ECS-L': 'This pack bay holds one cabin pressure controller and one outflow valve. The other controller and valve are in the opposite bay, and the relief valves are on the aft pressure wall.',
                'Z-ECS-R': 'This pack bay holds one cabin pressure controller and one outflow valve. The other controller and valve are in the opposite bay, and the relief valves are on the aft pressure wall.',
                'Z-FD': 'The flight deck holds the thrust levers and the channel A wiring. Channel B leaves from the forward equipment bay below the floor. An event that defeats the whole flight deck is carried by the bird strike and fire particular risks.',
                'Z-FEB': 'Channel B and one navigation set only. Channel A leaves the flight deck through the crown, above the cabin.',
                'Z-LE-L': 'A leading edge event reaches the slats on this side only. The wing tip brake that arrests an asymmetry sits at the outboard end, outside this zone.',
                'Z-LE-R': 'A leading edge event reaches the slats on this side only. The wing tip brake that arrests an asymmetry sits at the outboard end, outside this zone.',
                'Z-MEB': 'The left and right generator feeders enter separate halves of the bay, divided by a fire rated wall. Emergency power distribution is in the aft equipment bay.',
                'Z-MLG-L': 'A gear bay event (tire burst or wheel well fire) takes hydraulic system A only. Systems B and C do not enter this bay. See PRA-004 and PRA-006.',
                'Z-MLG-R': 'A gear bay event (tire burst or wheel well fire) takes hydraulic system B only. Systems A and C do not enter this bay. See PRA-004 and PRA-006.',
                'Z-PYL-1': 'A pylon event takes engine 1 and what it drives: one generator pair, one engine driven pump and one fuel feed. The other pylon is behind the other nacelle. Losing one engine with its services is a design case.',
                'Z-PYL-2': 'A pylon event takes engine 2 and what it drives: one generator pair, one engine driven pump and one fuel feed. The other pylon is behind the other nacelle. Losing one engine with its services is a design case.',
                'Z-TE-IL': 'This side holds one flight control channel and two of the three hydraulic systems. The elevons on the other side stay powered by the third system and by their electro hydrostatic backups, on the other channel.',
                'Z-TE-IR': 'This side holds one flight control channel and two of the three hydraulic systems. The elevons on the other side stay powered by the third system and by their electro hydrostatic backups, on the other channel.',
                'Z-TE-OL': 'One flight control channel and one hydraulic system only. The outboard elevons on the other side and both inboard pairs are not affected.',
                'Z-TE-OR': 'One flight control channel and one hydraulic system only. The outboard elevons on the other side and both inboard pairs are not affected.',
                'Z-TK-L': 'One engine feed line only, in a shrouded pipe. The other engine is fed from the opposite tank through the opposite wing root.',
                'Z-TK-R': 'One engine feed line only, in a shrouded pipe. The other engine is fed from the opposite tank through the opposite wing root.',
                'Z-WR-L': 'One engine feed line only, in a shrouded pipe. The other engine is fed from the opposite tank through the opposite wing root.',
                'Z-WR-R': 'One engine feed line only, in a shrouded pipe. The other engine is fed from the opposite tank through the opposite wing root.',
                'Z-TKT': 'The trim tank and its transfer line only. Engine feed does not depend on the trim tank, and the transfer valves fail closed.',
                'Z-LEC': 'Flight control channel A only. Channel B leaves the forward equipment bay below the floor, behind the nose gear bay. See PRA-007 for the bird strike case.',
                'Z-BLY': 'System A lines run left of the keel and system B lines right of it, each in its own trough. System C does not enter the belly fairing. See PRA-022 for the wheels up landing case.',
                'Z-CAB-FWD': 'The left generator feeders drop to the main equipment bay here, in a conduit in the left side wall. The right feeders come under the floor.',
                'Z-UFL': 'A keel web divides the tunnel. Channel B and the right feeders run on the right; hydraulic system C runs on the left in a drained trough. Channel A, hydraulic systems A and B and the left feeders do not enter the tunnel.',
                'Z-COM': 'Voice communication and one navigation set. The second navigation set is in the forward equipment bay.',
                'Z-NLG': 'Steering only. Differential braking keeps directional control on the ground.'
            };
            if (typeof fsZonalFindings === 'function' && typeof projectConfig !== 'undefined' && projectConfig) {
                const store = projectConfig.zonalAccepted = projectConfig.zonalAccepted || {};
                fsZonalFindings().forEach((f, i) => { if (ZB[f.zone] && (!store[f.key] || store[f.key].fingerprint !== f.fingerprint)) store[f.key] = { by: SIGNERS[i % 3], at: '2026-12-0' + (1 + (i % 9)) + 'T09:00:00.000Z', fingerprint: f.fingerprint, basis: ZB[f.zone] }; });
            }
        } catch (_) {}
    }
    function postLoad() {
        try { if (typeof calculateAllProbabilities === 'function') calculateAllProbabilities(); } catch (_) {}
        try { if (typeof deriveMaintTasks === 'function') deriveMaintTasks(true); } catch (_) {}
        try { if (typeof deriveSpares === 'function') deriveSpares(true); } catch (_) {}
        try { if (typeof deriveAlloc === 'function') deriveAlloc(true); } catch (_) {}
        try { if (typeof deriveRbdAll === 'function') deriveRbdAll(true); } catch (_) {}
        try { if (typeof deriveMsg3 === 'function') deriveMsg3(true); } catch (_) {}
        try { if (typeof mmelDerive === 'function') mmelDerive(true); } catch (_) {}
        signZones();
    }

    // The zones and systems are also what the CAD model generator reads (tools/demo/petrel_cad).
    const TABLES = { AF: AF, SUBS: SUBS, SYS: SYS, ZONES: ZONES, PRA: PRA };
    if (typeof window !== 'undefined') window.SL_SHOWCASE_PETREL = { build: build, postLoad: postLoad, signZones: signZones, tables: TABLES };
    if (typeof module !== 'undefined' && module.exports) module.exports = { build: build, tables: TABLES };
})();
