# -*- coding: utf-8 -*-
"""PET-SDD-0001 - Petrel BW-250 - section 6 captions, Appendix A and Appendix B."""

SECTION_6_INTRO = """This section shows where the systems of section 5 are installed and how their \
units connect. Figure 6-1 places the zones above the cabin floor on the plan of the aircraft, and \
Figure 6-2 places the zones below the cabin floor on the plan of the centrebody, with the zone-spanning \
routings of section 4 drawn over both. Figures 6-3 to 6-40 give one block schematic per system, in the \
order of the inventory in section 2.1.

The schematics are architecture drawings rather than wiring diagrams. A box is a unit or a resource, a \
line is something that crosses between them, and the line type says what. Where a box is drawn in grey \
it belongs to another system and is shown only because the interface is the point of the figure.

Read together with section 5, the figures answer a question the text alone answers slowly: what does \
this system share with that one, and where does the sharing physically happen."""

SCHEMATICS = [
    ("FCS", "Flight Control System",
     "Three primary computers and a dissimilar backup, two actuator control channels, and the surfaces they drive."),
    ("HLS", "High Lift System",
     "One power drive unit with two motors, two torque shafts, the tip brakes and the asymmetry sensing."),
    ("PRP", "Propulsion",
     "Thrust levers to each engine control, autothrust, and the pitch compensation path to the flight controls."),
    ("PPL", "Left Powerplant",
     "Engine 1, its control, its fuel metering and the three accessories on its gearbox."),
    ("PPR", "Right Powerplant",
     "Engine 2, its control, its fuel metering and the three accessories on its gearbox."),
    ("TRV", "Thrust Reverser System",
     "One reverser: three locks, each released by its own signal source."),
    ("FUE", "Fuel System",
     "Wing tanks, collector cells, crossfeed, the feed to each engine and the trim transfer to the aft tank."),
    ("FTI", "Fuel Tank Inerting System",
     "Bleed air through one air separation module to every tank."),
    ("EPS", "Electrical Power System",
     "Four engine generators and the APU generator feeding left and right sides, with the tie between them."),
    ("EMP", "Emergency Power System",
     "Ram air turbine, three batteries, the static inverter and the essential buses."),
    ("HYD", "Hydraulic Power System",
     "Three fluid separate systems and where each one's pumps get their power."),
    ("HYA", "Hydraulic System A",
     "Engine 1 driven pump and electric pump, and the left side users."),
    ("HYB", "Hydraulic System B",
     "Engine 2 driven pump and electric pump, and the right side users."),
    ("HYC", "Hydraulic System C",
     "Two electric pumps, one of them also on the ram air turbine, and the centreline users."),
    ("LDG", "Landing Gear System",
     "Three gears, their hydraulic sources, free fall, and the ground and air state."),
    ("BRK", "Wheels and Brakes System",
     "Normal braking by side, alternate braking, the accumulator and the brake control unit."),
    ("NWS", "Nose Wheel Steering System",
     "Tiller and pedals to the steering control unit and the nose gear actuator."),
    ("AVI", "Avionics and Displays",
     "Two cabinets, two network planes, six display units and the separate standby instrument."),
    ("ADR", "Air Data and Inertial System",
     "Three references, each with its own probe set, and the vote in the flight control computers."),
    ("NAV", "Navigation System",
     "Duplicated receivers and three radio altimeters feeding the flight management function."),
    ("CAS", "Crew Alerting System",
     "Monitoring from every system to the alerting function in both cabinets and out to the crew."),
    ("SUR", "Surveillance System",
     "Radar, traffic, terrain and transponders in one surveillance unit."),
    ("AFS", "Automatic Flight System",
     "Two autopilot channels in the flight control computers, demanding through the control laws."),
    ("ECS", "Air Conditioning System",
     "Bleed from either engine or the APU, two packs, the mixing unit and distribution to five bays."),
    ("CPC", "Cabin Pressure Control System",
     "Two controllers, two outflow valves and the pneumatic safety and relief valves."),
    ("OXY", "Oxygen System",
     "Crew cylinders to the flight deck masks, and self contained chemical units in the cabin."),
    ("PVS", "Pressure Vessel and Bay Venting",
     "Five bays and two holds side by side, the walls between them and the decompression panels."),
    ("FPR", "Fire Protection System",
     "Dual loops in each fire zone, two engine bottles, the APU bottle and cargo suppression."),
    ("IPS", "Ice and Rain Protection System",
     "Two controllers on alternate heater segments, inlet anti ice, probe and windshield heat."),
    ("LHP", "Lightning and HIRF Protection",
     "Attachment points, the current return network and the bonded shields."),
    ("APU", "Auxiliary Power Unit",
     "The gas turbine, its fuel, and what its generator and load compressor supply."),
    ("COM", "Communications System",
     "Radios and satellite communications meeting at the audio management unit."),
    ("CAB", "Cabin Systems",
     "Cabin management, galleys, lighting and the emergency lighting on its own batteries."),
    ("DRS", "Doors System",
     "Six doors, two sensor sets each, two monitoring units and where door state goes."),
    ("EVC", "Evacuation System",
     "Four slides, the evacuation signal and the floor path marking."),
    ("CRG", "Cargo Handling and Restraint",
     "Two holds, their drive units and locks, and the cargo position feed to weight and balance."),
    ("LGT", "Exterior Lighting",
     "The light units and the buses and signals that switch them."),
    ("REC", "Recording and Maintenance System",
     "Acquisition from every system to two recorders and the maintenance function."),
]

APPENDIX_A = """This document is a description. It is written to be the input to a safety assessment, \
and it deliberately stops where the assessment begins.

It does not identify failure conditions. It says that the inboard elevons have a hydraulic actuator and \
an electro hydrostatic actuator; it does not say what happens if one is lost, and it does not name that \
as a condition to be assessed. Section 5 describes what each system is and what it is connected to, and \
the work of asking what the loss or malfunction of each function would mean to the aircraft belongs to \
the functional hazard assessment.

It does not classify severity. The five classes are named in section 1.3 so that the reader knows the \
vocabulary the programme uses, and no class is applied to anything in this document.

It does not state probability objectives or development assurance levels. Those follow from the \
certification basis and from the assessment, and neither is settled here.

It contains no requirements. No sentence in it imposes an obligation on the design. Where a design \
property is stated, it is stated as a fact about the aircraft as it stands.

It states no safety commitment as a number. There is no crew response time, no exposure time, no \
demonstrated rate and no endurance figure offered as an objective. Where an assessment needs such a \
number it must record it as an assumption, and the assumption then belongs to whoever is able to \
validate it.

Read the document as a description of an aircraft that exists. Everything that follows from it, what can \
go wrong, how badly it would matter, how often it may be allowed to happen and what has to be shown, is \
the assessment's work and not this document's."""

APPENDIX_B = """This document is written the way an aircraft manufacturer's system description is \
written, and it stops where such a document stops. Loaded into a blank project, it is the input to the \
safety derivation and not a transcription exercise. What should come out of it, the function list, the \
failure conditions and their classification, the fault trees, the independence claims and the zonal and \
common mode findings, is exactly what the assessment is for.

The Petrel BW-250 is a fictional aircraft. It is not any company's programme and nothing in this document \
is taken from any company's design data. Its size, mission and configuration were chosen so that an \
assessment of it meets the problems a blended wing body airliner actually raises: one set of trailing edge \
surfaces serving two axes, engines above and behind a pressurised cabin, a thrust line above the centre of \
gravity, a flat sided pressure vessel, seats far from a door, cargo holds beside the cabin, and a centre of \
gravity held by fuel.

Points in this document that are given rather than derived: 250 passengers over 5,000 nm under 14 CFR \
Part 25 with special conditions; two turbofans on pylons above the aft centrebody; fly by wire with no \
mechanical reversion, pitch and roll by elevons and no horizontal tail; leading edge slats as the only high \
lift device.

Points that are preliminary and expected to move: the usable centre of gravity range and the size of the \
aft trim tank; the fore and aft stagger between the two engines; the authority of the electro hydrostatic \
actuators on the inboard elevons; the pressure rating of the walls between the cabin and the cargo holds; \
the number and position of the decompression panels in the bay walls.

Everything else in this document, redundancy levels, segregation, zone definitions, dispatch assumptions \
and the reliability characteristics of any component, is engineering assumption, and should be recorded \
as such when it is picked up."""
