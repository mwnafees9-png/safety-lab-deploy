# -*- coding: utf-8 -*-
"""PET-SDD-0001 - Petrel BW-250 - front matter and sections 1 to 4.

Fourth in the fixture family after Aeolus HL-1, Halcyon HA-10 and Vayu VY-6, and
under the same discipline:

    it DESCRIBES the design and it CLASSIFIES and ASSESSES nothing.

No severity classification, no failure condition, no probability objective and no
development assurance level appears anywhere in it. Those are what the engine has
to derive, live, from this document. Design facts are stated freely; safety
COMMITMENTS are not.

The Petrel BW-250 is an invented aircraft. It is no company's programme and it is
built from no company's data. The text is written fresh for this document; it is
not a print of the tables in the Petrel demo project.
"""

DOC = {
    "number": "PET-SDD-0001",
    "aircraft": "Petrel BW-250",
    "issue": "Issue 2",
    "date": "17 December 2026",
    "footer_left": "Fictional demonstration article - no customer data.",
    "footer_right": "PET-SDD-0001 - Petrel BW-250 - Issue 2",
}

INTRO = """The Petrel BW-250 is a twin-engine blended wing body airliner sized around one \
commercial idea: two hundred and fifty passengers over five thousand nautical miles on noticeably less \
fuel than a tube and wing aircraft of the same capacity. Every significant configuration choice on the \
aircraft follows from that sentence.

A blended wing body earns its efficiency by making the whole centre section lift. The cabin is therefore \
not a cylinder but a wide, shallow pressure vessel inside a thick lifting centrebody, divided into five \
passenger bays side by side, with a cargo hold outboard of the cabin on each side. The wing continues \
outboard of the centrebody and ends in a winglet. There is no fuselage aft of the cabin to carry a tail, \
and there is no horizontal tail.

Three consequences shape the rest of the design. Pitch and roll are both controlled by elevons on the \
trailing edge of the centrebody and the wing, so the same surfaces, actuators and computers serve both \
axes. The two engines sit on pylons above the aft centrebody, so their thrust line is above the centre of \
gravity and their rotating parts are above and behind the pressurised cabin. And the usable centre of \
gravity range is narrow, so it is held by moving fuel between the wing tanks and an aft trim tank rather \
than by a tailplane."""

SECTIONS_1 = [
    ("1.1 Mission and Operating Concept", """The aircraft flies scheduled passenger sectors of up to \
5,000 nm between large airports, typically one long sector or two medium sectors a day, under instrument \
flight rules at cruise altitudes up to 43,000 ft. It operates from runways and gates sized for current \
wide body aircraft of similar capacity and uses the same ground equipment, with two exceptions described in \
section 5: the cargo holds are loaded through doors in the side of the centrebody, and the passenger doors \
are at the forward and aft ends of the cabin rather than along its sides.

Two pilots operate the aircraft from a flight deck in the nose of the centrebody. Six cabin crew serve a \
cabin of 250 seats in a two class layout. The cabin is wider than it is long, and the cabin crew stations \
are arranged so that each bay of the cabin has a crew member assigned to it.

The aircraft is expected to dispatch with a short turnaround at outstations that have no maintenance \
presence beyond a line check. The maintenance programme, including the intervals at which items that are \
not exercised in normal flight are checked, is a programme document and is not set out here."""),

    ("1.2 Configuration and Principal Characteristics", None),   # table follows

    ("1.3 Certification and Safety Basis", """The intended certification basis is 14 CFR Part 25, \
supplemented by special conditions for the features of the configuration that the existing rules do not \
anticipate: the tailless pitch control, the engines mounted above the body, the flat sided pressure \
vessel and the cabin with seats far from the nearest door. The content of those special conditions is \
for the certifying authority and the applicant to agree, and this document does not anticipate it.

The safety assessment for the programme uses the five-class severity scale of the Part 25 system safety \
guidance, the classes being No Safety Effect, Minor, Major, Hazardous and Catastrophic. This document \
names the scale so that the reader knows which vocabulary the assessment will use. It does not apply it. \
No failure condition is identified here, no severity is assigned, no probability objective is stated and \
no development assurance level is allocated.

The distinction matters for how this document should be read. Where the text says that two channels are \
independent, or that a bay is separately ventilated, it is stating a design fact that the assessment may \
rely on. Where the assessment needs a number, such as an exposure time, a crew response or a demonstrated \
rate, that number is not here, and the assessment records it as an assumption."""),
]

CONFIG_TABLE = [
    ["Characteristic", "Value", "Characteristic", "Value"],
    ["Configuration", "Blended wing body, tailless", "Wing span", "58.0 m"],
    ["Overall length", "36.0 m", "Overall height", "9.6 m"],
    ["Centrebody width", "25.0 m", "Cabin floor height", "3.0 m above ground"],
    ["Maximum take-off mass", "185,000 kg", "Maximum landing mass", "150,000 kg"],
    ["Passengers", "250, two class", "Crew", "2 pilots, 6 cabin crew"],
    ["Range", "5,000 nm", "Cruise speed", "Mach 0.82"],
    ["Maximum altitude", "43,000 ft", "Usable fuel", "56,000 kg"],
    ["Engines", "2 high bypass turbofans", "Engine position", "On pylons above the aft centrebody"],
    ["Pitch and roll", "Elevons, no horizontal tail", "Yaw", "Winglet rudders and split drag rudders"],
    ["Flight control", "Fly by wire, no mechanical reversion", "High lift", "Leading edge slats only"],
    ["Hydraulic systems", "Three, named A, B and C", "Electrical", "Variable frequency AC, 28 V DC"],
    ["Landing gear", "Tricycle, two main units of six wheels", "Passenger doors", "Four, at the cross aisles"],
    ["Cargo", "Two side holds with side doors", "Centre of gravity", "Held by fuel transfer to an aft trim tank"],
]

CONFIG_NOTE = """Masses and dimensions are design values for the demonstration article. No performance \
figure in this table is a guaranteed value and none is a safety objective."""

SECTION_2_INTRO = """The aircraft is divided into thirty-eight systems for design and description. The \
division is by responsibility rather than by physical location: a system may appear in several zones, \
and a zone commonly holds parts of several systems. Section 3 gives the zones and section 6 shows both \
together.

Each system carries a three-letter code. The codes are used throughout sections 5 and 6 and in the \
interface matrix below. Some systems are described at two levels: the propulsion system and each of the \
two powerplants, and the hydraulic power system and each of its three hydraulic systems. Where that is \
the case the parent system describes what is shared and each child describes what is its own."""

INVENTORY = [
    ["Code", "System", "Zones", "Scope"],
    ["FCS", "Flight Control System", "120, 130, 240, 330, 370, 440, 640, 650, 740, 750",
     "Flight control computers, actuator control electronics, elevons, rudders, spoilers, side sticks and pedals."],
    ["HLS", "High Lift System", "630, 730, 330",
     "Leading edge slats, the slat drive, its two control computers and the asymmetry protection."],
    ["PRP", "Propulsion", "120, 510, 530",
     "What the two powerplants share: thrust levers, thrust management and the pitch effect of thrust."],
    ["PPL", "Left Powerplant", "510, 520",
     "Engine 1, its electronic control, fuel metering and accessory drives."],
    ["PPR", "Right Powerplant", "530, 540",
     "Engine 2, its electronic control, fuel metering and accessory drives."],
    ["TRV", "Thrust Reverser System", "510, 530, 120",
     "Translating sleeve reversers on both engines, their locks and their control."],
    ["FUE", "Fuel System", "610, 620, 710, 720, 420, 430, 520, 540",
     "Wing tanks, aft trim tank, boost and transfer pumps, crossfeed, feed to both engines, gauging, jettison."],
    ["FTI", "Fuel Tank Inerting System", "620, 430",
     "Air separation module, nitrogen enriched air distribution to every tank."],
    ["EPS", "Electrical Power System", "310, 510, 530, 450",
     "Four engine generators, APU generator, AC and DC buses, bus power control, transformer rectifiers."],
    ["EMP", "Emergency Power System", "320, 375",
     "Ram air turbine, main battery, two flight control batteries, static inverter, emergency buses."],
    ["HYD", "Hydraulic Power System", "360, 370, 510, 530",
     "What the three hydraulic systems share: indication, priority and the bay arrangement."],
    ["HYA", "Hydraulic System A", "360, 510, 380, 640, 440",
     "Engine 1 driven pump and an electric pump; left side and outboard users."],
    ["HYB", "Hydraulic System B", "360, 530, 390, 740, 440",
     "Engine 2 driven pump and an electric pump; right side and outboard users."],
    ["HYC", "Hydraulic System C", "370, 440",
     "Two electric pumps; inboard elevons, centre elevon and the nose gear."],
    ["LDG", "Landing Gear System", "140, 380, 390",
     "Nose and main gear, retraction and extension, free fall, position sensing, ground and air logic."],
    ["BRK", "Wheels and Brakes System", "380, 390",
     "Carbon brakes on the main wheels, normal and alternate braking, anti skid, autobrake, parking brake."],
    ["NWS", "Nose Wheel Steering System", "140, 120",
     "Steering actuation at the nose gear, the tiller and pedal steering inputs."],
    ["AVI", "Avionics and Displays", "120, 130, 310",
     "Two integrated modular avionics cabinets, data networks, display units and the standby instrument."],
    ["ADR", "Air Data and Inertial System", "130, 150, 370",
     "Three air data and inertial reference units, their probes and the angle of attack vanes."],
    ["NAV", "Navigation System", "130, 120",
     "Satellite navigation receivers, landing system receivers, radio navigation, radio altimeters."],
    ["CAS", "Crew Alerting System", "120, 130",
     "Collection and presentation of alerts on the flight deck, the master lights and the aural channel."],
    ["SUR", "Surveillance System", "110, 130",
     "Weather radar, traffic collision avoidance, terrain awareness and transponders."],
    ["AFS", "Automatic Flight System", "120, 130, 370",
     "Autopilot, flight director, autothrust and the guidance panel."],
    ["ECS", "Air Conditioning System", "340, 350, 240, 510, 530",
     "Bleed air supply, two air conditioning packs, mixing, recirculation and distribution to five bays."],
    ["CPC", "Cabin Pressure Control System", "340, 350, 410",
     "Two pressure controllers, outflow valves, safety valves and negative pressure relief."],
    ["OXY", "Oxygen System", "120, 240, 221, 222, 223, 224, 225",
     "Crew oxygen from cylinders, passenger oxygen from chemical generators, portable oxygen."],
    ["PVS", "Pressure Vessel and Bay Venting", "221 to 225, 250, 260, 410",
     "The flat sided pressure vessel, its bay walls, vent paths and decompression panels."],
    ["FPR", "Fire Protection System", "510, 530, 450, 250, 260, 230",
     "Engine and APU fire detection and extinguishing, cargo fire suppression, lavatory and galley protection."],
    ["IPS", "Ice and Rain Protection System", "630, 730, 150, 510, 530, 120",
     "Wing and centrebody leading edge heating, engine inlet anti ice, probe heat, windshield heat and rain removal."],
    ["LHP", "Lightning and HIRF Protection", "All zones",
     "Current return network, bonding, fuel tank lightning protection, shielding and diverter strips."],
    ["APU", "Auxiliary Power Unit", "450",
     "A gas turbine in the tail cone between the engines, its starter, its generator and its bleed."],
    ["COM", "Communications System", "120, 130, 240",
     "VHF and HF radios, satellite communications, datalink, audio management and cabin interphone."],
    ["CAB", "Cabin Systems", "210, 221 to 225, 230",
     "Seats, galleys, lavatories, cabin lighting, emergency lighting, passenger address and cabin management."],
    ["DRS", "Doors System", "210, 230, 250, 260",
     "Four passenger doors, two cargo doors, service hatches, latch and lock sensing."],
    ["EVC", "Evacuation System", "210, 230, 221 to 225",
     "Slides at the four passenger doors, floor path marking and the evacuation signal."],
    ["CRG", "Cargo Handling and Restraint", "250, 260",
     "Roller floor, power drive units, restraint locks, nets and the hold liner."],
    ["LGT", "Exterior Lighting", "650, 750, 110, 450",
     "Navigation, anti collision, landing, taxi and logo lights, and the wing and engine scan lights."],
    ["REC", "Recording and Maintenance System", "130, 450",
     "Flight data and voice recorders, the flight data acquisition unit and the central maintenance function."],
]

SECTION_22_INTRO = """The matrix below lists the interfaces that cross a system boundary. It is not a \
wiring list: it names what is exchanged and in which direction, so that a reader can see which systems \
depend on which without reading both descriptions in full. Interfaces internal to one system are \
described in that system's subsection 5.x.4 and do not appear here."""

INTERFACES = [
    ["From", "To", "What crosses the boundary"],
    ["ADR", "FCS, AFS, AVI, CPC", "Air data, attitude, heading, rates and accelerations from three references."],
    ["FCS", "Hydraulic users in HYA, HYB, HYC", "Demand to every hydraulic surface actuator through the actuator control electronics."],
    ["EPS, EMP", "FCS", "Power to the computers and to the electro hydrostatic actuators on the inboard elevons."],
    ["FCS", "PRP", "Thrust pitch compensation demand and the envelope state that limits thrust changes."],
    ["PRP", "PPL, PPR", "Thrust demand from the thrust levers or from autothrust, to each engine control."],
    ["PPL, PPR", "EPS", "Shaft power to two generators per engine."],
    ["PPL, PPR", "HYA, HYB", "Shaft power to one engine driven pump per engine."],
    ["PPL, PPR", "ECS", "Bleed air from each engine to its own air conditioning pack."],
    ["FUE", "PPL, PPR", "Fuel feed from each side's collector cell, with a crossfeed between sides."],
    ["FUE", "FCS", "Centre of gravity from the fuel quantity and the trim transfer state."],
    ["FCS", "FUE", "Trim transfer demand to move the centre of gravity."],
    ["FTI", "FUE", "Nitrogen enriched air to the wing tanks and the trim tank."],
    ["LDG", "FCS, BRK, NWS, PRP, TRV, CPC", "Ground and air state from the weight on wheels logic."],
    ["HYA, HYB", "LDG, BRK", "Pressure for retraction, extension and normal braking."],
    ["HYC", "LDG, NWS", "Pressure for the nose gear and for steering."],
    ["AFS", "FCS, PRP", "Autopilot demands and autothrust demands."],
    ["AVI", "CAS", "Monitored parameters from every connected system, on the avionics network."],
    ["CAS", "AVI", "Alert messages and their order for display."],
    ["SUR", "AVI, CAS", "Traffic, terrain and weather picture and the advisories that go with it."],
    ["NAV", "AFS, AVI", "Position, landing system deviations and radio height."],
    ["APU", "EPS, ECS, PPL, PPR", "Electrical power, bleed air for air conditioning and for engine start."],
    ["EMP", "HYC", "Ram air turbine electrical power to one system C electric pump."],
    ["FPR", "PPL, PPR, APU", "Fire handle actions: fuel shut off, bleed shut off, generator off."],
    ["IPS", "ADR", "Probe heating for every air data probe and vane."],
    ["DRS", "CAS, CPC", "Door closed, latched and locked state."],
    ["All systems", "REC", "Parameter reporting for recording and maintenance."],
]

SECTION_3_INTRO = """The aircraft is divided into forty-four zones. A zone is a physical volume with a \
boundary that something has to cross, and the boundaries are chosen so that they correspond to real \
separations in the structure rather than to convenient lines on a drawing.

The zones are numbered by region. The 100 series is the nose; the 200 series is the pressurised cabin \
and the two cargo holds; the 300 series is everything below the cabin floor; the 400 series is the aft \
centrebody behind the aft pressure wall; the 500 series is the two engines and their pylons; and the 600 \
and 700 series are the left and right wings. Each cabin bay is its own zone because the bay walls are \
structural walls that carry pressure loads, not partitions."""

ZONES = [
    ["Zone", "Name", "Contains", "Boundary"],
    ["110", "Radome and nose", "Weather radar antenna, forward lighting, nose structure.",
     "Radome to the forward pressure wall."],
    ["120", "Flight deck", "Crew seats, side sticks, pedals, display units, glareshield, overhead panel, crew oxygen.",
     "Forward pressure wall to the flight deck door; floor and crown."],
    ["130", "Forward equipment bay", "Avionics cabinet 1 and 2, two flight control computers, inertial references, radios, recorder interface.",
     "Below the flight deck floor; pressurised; access hatch from the nose gear bay."],
    ["140", "Nose gear bay", "Nose gear, retraction actuator, steering actuator, gear doors.",
     "Unpressurised bay below the forward equipment bay; open to the airflow below."],
    ["150", "Centrebody leading edge", "Air data probes, leading edge heating, lightning diverters.",
     "Leading edge of the centrebody either side of the nose, ahead of the cabin front wall."],
    ["210", "Forward cross aisle", "Doors 1 left and right, slides, cabin crew seats, forward galley.",
     "Cabin front wall to the front of the five bays."],
    ["221", "Cabin bay 1", "Left outer passenger bay: seats, overhead bins, oxygen units.",
     "Left outer bay wall, shared with the left cargo hold, and bay wall 1-2."],
    ["222", "Cabin bay 2", "Left inner passenger bay.", "Bay walls 1-2 and 2-3."],
    ["223", "Cabin bay 3", "Centre passenger bay; the main recirculation ducts pass over it.", "Bay walls 2-3 and 3-4."],
    ["224", "Cabin bay 4", "Right inner passenger bay.", "Bay walls 3-4 and 4-5."],
    ["225", "Cabin bay 5", "Right outer passenger bay: seats, overhead bins, oxygen units.",
     "Bay wall 4-5 and the right outer bay wall, shared with the right cargo hold."],
    ["230", "Aft cross aisle", "Doors 2 left and right, slides, aft galleys, lavatories, cabin crew seats.",
     "Rear of the five bays to the aft pressure wall."],
    ["240", "Cabin crown", "Air distribution ducts, flight control channel A harness, cabin wiring, oxygen lines.",
     "Between the cabin ceiling and the upper skin, over all five bays."],
    ["250", "Left cargo hold", "Roller floor, restraint, liner, smoke detection, left cargo door.",
     "Outboard of cabin bay 1; pressure wall to the cabin; centrebody side wall."],
    ["260", "Right cargo hold", "Roller floor, restraint, liner, smoke detection, right cargo door.",
     "Outboard of cabin bay 5; pressure wall to the cabin; centrebody side wall."],
    ["310", "Main equipment bay", "Main AC and DC buses, bus power control units, transformer rectifiers, avionics cabinet 2 remote units.",
     "Below the cabin floor, left of the systems tunnel; pressurised."],
    ["320", "Battery bay", "Main battery and the two flight control batteries, each in its own vented box.",
     "Below the cabin floor, right of the systems tunnel; vented overboard."],
    ["330", "Underfloor systems tunnel", "Flight control channel B harness, hydraulic system C lines, trim transfer line, slat drive feeders.",
     "Along the aircraft centreline below the cabin floor, front to rear."],
    ["340", "Left air conditioning bay", "Pack 1, its ducts and ram air path, the forward outflow valve.",
     "Below the cabin floor, left side; unpressurised; ram air inlet in the belly."],
    ["350", "Right air conditioning bay", "Pack 2, its ducts and ram air path, cabin pressure controller 2.",
     "Below the cabin floor, right side; unpressurised; ram air inlet in the belly."],
    ["360", "Hydraulic bay", "Reservoirs and electric pumps of systems A and B, ground service panel.",
     "Below the cabin floor, right side behind the air conditioning bay."],
    ["370", "Aft equipment bay", "Third flight control computer, backup flight control computer, system C pumps and reservoir, third inertial reference.",
     "Below the cabin floor, left side, against the aft pressure wall."],
    ["375", "Ram air turbine bay", "Ram air turbine, its door and deployment actuator.",
     "Below the cabin floor, right side, ahead of the right main gear bay."],
    ["380", "Left main gear bay", "Left main gear, retraction actuator, brake lines, gear doors.",
     "Unpressurised bay below the left side of the cabin."],
    ["390", "Right main gear bay", "Right main gear, retraction actuator, brake lines, gear doors.",
     "Unpressurised bay below the right side of the cabin."],
    ["410", "Aft pressure wall", "The wall itself and every penetration through it: control runs, hydraulic lines, ducts, harnesses.",
     "A thin zone either side of the aft pressure wall."],
    ["420", "Aft centrebody", "Inboard elevon actuators, fuel feed lines to the pylons, generator feeders, fire bottles.",
     "Behind the aft pressure wall, below the engines, above the trim tank."],
    ["430", "Aft trim tank", "Trim tank, transfer pumps, the centre of gravity control valve, gauging.",
     "Behind the aft pressure wall, below the aft centrebody."],
    ["440", "Centre trailing edge", "Centre elevon and inboard elevon actuators, split drag rudder actuators.",
     "Trailing edge of the centrebody between the wing roots, under the engine exhausts."],
    ["450", "APU bay and tail cone", "Auxiliary power unit, its fire wall, the recorders, tail lights.",
     "Aft of the centre trailing edge, between and below the two engine exhausts."],
    ["510", "Left engine nacelle", "Engine 1 fan, core, reverser, accessory gearbox, two generators, engine driven pump.",
     "Nacelle cowls and fire walls of engine 1."],
    ["520", "Left pylon", "Fuel feed, hydraulic system A lines, generator feeders, bleed duct, fire wire.",
     "Pylon structure from the upper skin to the nacelle fire wall."],
    ["530", "Right engine nacelle", "Engine 2 fan, core, reverser, accessory gearbox, two generators, engine driven pump.",
     "Nacelle cowls and fire walls of engine 2."],
    ["540", "Right pylon", "Fuel feed, hydraulic system B lines, generator feeders, bleed duct, fire wire.",
     "Pylon structure from the upper skin to the nacelle fire wall."],
    ["610", "Left wing root", "Fuel feed and crossfeed, hydraulic lines, feeders crossing from wing to body.",
     "Transition between the centrebody side wall and the left wing."],
    ["620", "Left wing tanks", "Inner and outer fuel tanks, collector cell, boost pumps, dry bay, surge tank.",
     "Front and rear spars between the wing root and the winglet."],
    ["630", "Left wing leading edge", "Slats, slat torque shaft and gearboxes, leading edge heating.",
     "Ahead of the front spar, wing root to tip."],
    ["640", "Left wing trailing edge", "Outboard elevons and spoilers, their actuators.",
     "Behind the rear spar, wing root to tip."],
    ["650", "Left winglet", "Left winglet rudder and actuator, navigation and anti collision lights.",
     "Winglet attachment to the wing tip; winglet skin."],
    ["710", "Right wing root", "Fuel feed and crossfeed, hydraulic lines, feeders crossing from wing to body.",
     "Transition between the centrebody side wall and the right wing."],
    ["720", "Right wing tanks", "Inner and outer fuel tanks, collector cell, boost pumps, dry bay, surge tank.",
     "Front and rear spars between the wing root and the winglet."],
    ["730", "Right wing leading edge", "Slats, slat torque shaft and gearboxes, leading edge heating.",
     "Ahead of the front spar, wing root to tip."],
    ["740", "Right wing trailing edge", "Outboard elevons and spoilers, their actuators.",
     "Behind the rear spar, wing root to tip."],
    ["750", "Right winglet", "Right winglet rudder and actuator, navigation and anti collision lights.",
     "Winglet attachment to the wing tip; winglet skin."],
]

SECTION_4 = """Eight routings cross zone boundaries. They are listed here because a routing that passes \
through several zones is the mechanism by which an event in one zone reaches equipment in another, and \
because the separation between routings is a design property rather than an accident of installation.

R-1 is the flight control channel A harness. It leaves the forward equipment bay, rises behind the flight \
deck into the cabin crown (zone 240), runs aft over the cabin to the aft pressure wall and descends behind \
it to the actuators in zones 420, 440, 640 and 740.

R-2 is the flight control channel B harness. It leaves the forward equipment bay downward, runs aft in the \
underfloor systems tunnel (zone 330) and passes through the aft pressure wall low on the left. Channel A \
and channel B are therefore separated vertically by the full height of the cabin for the length of the \
cabin, and they meet only at the actuators.

R-3 is hydraulic systems A and B. The engine driven pumps are in the nacelles; pressure and return lines \
come down the left and right pylons, through the aft centrebody and forward along each side below the \
cabin floor to the hydraulic bay, the main gear bays and the wing roots. System A runs on the left, system \
B on the right.

R-4 is hydraulic system C. It runs from its pumps in the aft equipment bay along the systems tunnel to the \
nose gear, and aft through the aft pressure wall to the inboard and centre elevons. It does not enter \
either pylon.

R-5 is the main electrical feeders. Each engine's two generator feeders come down its own pylon, through \
the aft centrebody and forward below the cabin floor to the main equipment bay, left engine feeders on the \
left and right engine feeders on the right.

R-6 is the fuel feed. Each wing's collector cell feeds its own engine through the wing root, the aft \
centrebody and up the pylon. The crossfeed line joins the two feeds in the aft centrebody. The trim \
transfer line runs from the wing roots to the aft trim tank below the aft centrebody.

R-7 is the bleed air ducting. Each engine's bleed comes down its pylon and forward below the cabin floor to \
its own air conditioning bay. The APU bleed joins both ducts through a crossbleed valve in the aft \
centrebody.

R-8 is the avionics data network, in two planes, A and B. Plane A follows the left side of the aircraft and \
plane B the right, and the two planes cross the aft pressure wall through separate penetrations."""
