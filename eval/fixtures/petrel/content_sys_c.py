# -*- coding: utf-8 -*-
"""PET-SDD-0001 - Petrel BW-250 - section 5, systems 27 to 38."""

SYSTEMS_C = [
    ("PVS", "Pressure Vessel and Bay Venting", {
        "Purpose": """PVS is the pressure vessel of a blended wing body and the paths by which air moves between its bays. \
Unlike a cylindrical fuselage, a flat sided vessel carries pressure partly in bending, so the walls between the cabin \
bays are structure, and how the bays vent into each other after a sudden loss of pressure is a design feature rather \
than a by product.""",
        "Description & Architecture": """The vessel runs from the forward pressure wall behind the radome to the aft \
pressure wall, and from the outer wall of each cargo hold across the five cabin bays. The upper and lower skins are tied \
together by the bay walls, which run fore and aft and carry the pressure load between the skins. The walls between the \
cabin and each cargo hold are pressure walls. Decompression panels in each bay wall open when the pressure difference \
across the wall passes a set value, so that a hole in one bay vents through its neighbours rather than loading one wall \
alone.""",
        "Redundancy & Reconfiguration": """The decompression panels are passive. Each wall has panels to the bay on each \
side, so venting can go either way.""",
        "Interfaces": """PVS is the boundary that CPC controls and ECS fills. Every routing that enters the cabin crosses \
it: the aft pressure wall in zone 410 is the most heavily penetrated part of the vessel.""",
        "Installation & Segregation": """The vessel is the structure of zones 120, 210, 221 to 225, 230, 250 and 260. The \
penetrations in the aft pressure wall are grouped so that routings R-1 and R-2, and planes A and B of routing R-8, pass \
through different areas of the wall.""",
        "Operation": """PVS has no crew controls. The decompression panels are inspected in the maintenance programme.""",
    }),
    ("FPR", "Fire Protection System", {
        "Purpose": """FPR detects and extinguishes fires in the engines and the APU, detects and suppresses fire in the \
cargo holds, and protects the lavatories and galleys. On this aircraft the cargo holds are beside the cabin rather than \
below it, so a hold fire is next to a cabin bay.""",
        "Description & Architecture": """Each engine nacelle and the APU bay have two continuous fire detection loops. Two \
extinguisher bottles in the aft centrebody can each be discharged into either engine; the APU has its own bottle. Each \
cargo hold has smoke detectors and a suppression system with an initial high rate discharge followed by a metered \
discharge. Lavatories have smoke detectors and automatic waste bin extinguishers, and hand held extinguishers are stowed \
in each bay.""",
        "Redundancy & Reconfiguration": """The two loops in each fire zone are read by a detection controller that gives a \
fire indication when both loops agree, or one loop when the other is shown faulty. Each engine can receive either \
bottle. The cargo suppression system serves either hold.""",
        "Interfaces": """FPR takes power from EPS. The fire handles send shut off commands to PPL, PPR and APU (fuel, bleed, \
hydraulic and generator). Fire and smoke indications go to CAS. Cargo smoke detection turns off the hold ventilation in \
ECS.""",
        "Installation & Segregation": """The detection loops are in zones 510, 530 and 450. The engine bottles are in zone \
420 and the APU bottle in zone 450. The cargo suppression bottles are below the cabin floor between the holds, with \
distribution lines to zones 250 and 260. The hold liners and the cabin side walls are fire resistant construction.""",
        "Operation": """The crew pull the fire handle for the affected engine or APU and discharge a bottle. Cargo \
suppression is armed and discharged from the overhead panel.""",
    }),
    ("IPS", "Ice and Rain Protection System", {
        "Purpose": """IPS keeps ice off the surfaces where it would affect lift, engine operation or the air data, and keeps \
the windshield clear. On this aircraft the upper surface of the centrebody ahead of the engine inlets is protected as well, \
because ice shed from there would go into both engines.""",
        "Description & Architecture": """Electrothermal heater mats on the wing leading edges and the slats, and on the \
centrebody upper surface ahead of the inlets. Engine inlet anti ice uses bleed air from each engine. Every air data probe \
and vane is heated. The windshields are electrically heated, and rain is removed by wipers and a hydrophobic coating. Two \
ice detectors on the nose sense icing conditions.""",
        "Redundancy & Reconfiguration": """The heater mats are controlled in segments by two ice protection controllers, \
each serving alternate segments, so the loss of one controller leaves every other segment heated. Each engine's inlet \
anti ice is its own. Each probe has its own heater controller.""",
        "Interfaces": """IPS takes AC power from EPS, bleed from PPL and PPR for the inlets, and the icing signal from its \
detectors. It heats the ADR probes. Its state goes to AVI and CAS.""",
        "Installation & Segregation": """The heater mats are in zones 630, 730 and on the upper skin of the aft centrebody. \
The inlet anti ice valves are in zones 510 and 530. The probe heaters are in zones 110 and 150. The heater feeders in the \
leading edges are in conduit forward of the slat torque shaft.""",
        "Operation": """IPS switches on automatically when the detectors sense ice and can be switched by the crew. The \
windshield and probe heat run whenever the engines run.""",
    }),
    ("LHP", "Lightning and HIRF Protection", {
        "Purpose": """LHP protects the aircraft and its systems from the effects of lightning and of high intensity radiated \
fields. The outer skin is largely carbon composite, which carries current less readily than aluminium, so the current \
paths are designed in rather than provided by the skin.""",
        "Description & Architecture": """An expanded metal foil in the outer composite plies and a current return network \
of metallic members carry lightning current from attachment points to exit points. Bonding straps connect every \
conductive part to the network. The fuel tanks have fasteners and sealant designed to stop sparks inside the tanks. \
Diverter strips on the radome carry current past the radar. Harnesses are shielded and the shields are bonded at both \
ends.""",
        "Redundancy & Reconfiguration": """LHP is passive structure and installation. Its integrity is checked in the \
maintenance programme.""",
        "Interfaces": """LHP touches every system through bonding, shielding and the installation of harnesses.""",
        "Installation & Segregation": """The current return network runs throughout the airframe. The winglet tips, the \
nose and the engine nacelles are the expected attachment areas.""",
        "Operation": """LHP has no crew controls.""",
    }),
    ("APU", "Auxiliary Power Unit", {
        "Purpose": """APU supplies electrical power and bleed air on the ground and, as a back up, in flight. It is used to \
start the engines and to run the air conditioning at the gate.""",
        "Description & Architecture": """A single shaft gas turbine in a fire proof bay in the tail cone, between and below \
the two engine exhausts. It has its own electronic control, starter, generator and load compressor. It takes fuel from the \
left feed. Its exhaust leaves through the tail cone.""",
        "Redundancy & Reconfiguration": """There is one APU. Its generator can replace any one engine generator in EPS and \
its bleed can supply both packs through the crossbleed valve.""",
        "Interfaces": """APU takes fuel from FUE and battery power from EMP for starting. It supplies AC to EPS and bleed to \
ECS and to the engine starters. FPR protects its bay.""",
        "Installation & Segregation": """The APU is in zone 450, with a fire wall on every side and its own fire detection \
and bottle. Its fuel line runs through the aft centrebody, zone 420.""",
        "Operation": """The crew start the APU from the overhead panel. It shuts down automatically on fire or on an \
overspeed.""",
    }),
    ("COM", "Communications System", {
        "Purpose": """COM provides voice and data communication with air traffic control and the operator, and interphone \
within the aircraft.""",
        "Description & Architecture": """Three VHF radios, two HF radios and a satellite communications unit. A datalink \
function routes messages to air traffic services and to the operator. An audio management unit connects the crew \
headsets and speakers to the radios and to the cabin and service interphone.""",
        "Redundancy & Reconfiguration": """Each radio type is duplicated or more. The audio management unit has two \
channels, and one VHF radio is on the essential bus.""",
        "Interfaces": """COM takes power from EPS and EMP and position from NAV for satellite communications. It connects to \
CAB for the passenger address and cabin interphone.""",
        "Installation & Segregation": """The radios and the audio unit are in zone 130. The antennas are on the upper and \
lower skin. The cabin interphone wiring is in the cabin crown, zone 240.""",
        "Operation": """The crew tune radios and select audio through the radio panels on the pedestal.""",
    }),
    ("CAB", "Cabin Systems", {
        "Purpose": """CAB is the equipment the passengers and cabin crew use: seats, galleys, lavatories, lighting, the \
passenger address and the cabin management system.""",
        "Description & Architecture": """Two hundred and fifty seats in five bays, with business seats in the centre bay. \
Galleys at the forward and aft cross aisles. Lavatories at each cross aisle. A cabin management system controls lighting, \
temperature selection and the passenger address from attendant panels at each cross aisle. Emergency lighting runs from \
its own batteries. The cabin has few windows; the outer bays have windows in the leading edge of the centrebody and the \
inner bays have none.""",
        "Redundancy & Reconfiguration": """The emergency lighting units each have their own battery. The passenger address \
has an emergency channel on the essential bus.""",
        "Interfaces": """CAB takes power from EPS, the passenger address from COM and the cabin altitude signal from CPC for \
the seat belt and oxygen signs.""",
        "Installation & Segregation": """CAB fills zones 210, 221 to 225 and 230. The galley feeders run in conduit along \
the cross aisles. The cabin management system is in zone 230.""",
        "Operation": """The cabin crew run the cabin from the attendant panels. The flight crew control the seat belt signs \
and the passenger address.""",
    }),
    ("DRS", "Doors System", {
        "Purpose": """DRS is the four passenger doors, the two cargo doors and the service hatches, and the sensing that tells \
the crew each one is closed, latched and locked.""",
        "Description & Architecture": """Two passenger doors at the forward cross aisle and two at the aft cross aisle, each \
a plug door opening outward and forward. Two cargo doors in the sides of the centrebody, one per hold, hinged at the top \
and driven by electric actuators, each with latches and separate locks. Proximity sensors on every latch and lock report \
to two door monitoring units.""",
        "Redundancy & Reconfiguration": """Each door has two sensor sets read by different monitoring units. A cargo door \
that is not locked cannot be pressurised against, because the vent door in it stays open.""",
        "Interfaces": """DRS takes power from EPS. Door state goes to CAS, AVI and CPC. The passenger doors carry the slides \
of EVC.""",
        "Installation & Segregation": """The passenger doors are in zones 210 and 230. The cargo doors are in zones 250 and \
260; each opens into the airflow ahead of its own side's engine inlet. The monitoring units are in zone 130.""",
        "Operation": """The ground crew and cabin crew operate the doors. The door synoptic shows every door's state.""",
    }),
    ("EVC", "Evacuation System", {
        "Purpose": """EVC gets everyone off the aircraft in an emergency: the slides at the doors, the floor path marking and \
the evacuation signal. The cabin is wide and the doors are at its ends, so some seats are a long way from a door.""",
        "Description & Architecture": """Each passenger door carries an inflatable slide that deploys and inflates when the \
door is opened in the armed mode. Floor path marking along every aisle and cross aisle leads to the doors. An evacuation \
signal can be started from the flight deck or from either cross aisle. The door sills are above the static waterline for \
a landing on water.""",
        "Redundancy & Reconfiguration": """Each slide has its own inflation bottle and can be inflated by hand if automatic \
inflation fails. The floor path marking is photoluminescent and needs no power.""",
        "Interfaces": """EVC is carried by DRS and takes the evacuation command from the flight deck and the cabin.""",
        "Installation & Segregation": """The slides are in zones 210 and 230. The floor path marking is in zones 210, 221 to \
225 and 230. The slide bottles and the door power assist bottles are on opposite sides of each door frame.""",
        "Operation": """The cabin crew arm the slides before departure and disarm them at the gate.""",
    }),
    ("CRG", "Cargo Handling and Restraint", {
        "Purpose": """CRG moves containers and pallets in the two side holds and restrains them in flight. On a tailless \
aircraft with a narrow centre of gravity range the position of cargo matters to trim.""",
        "Description & Architecture": """Each hold has a roller floor with power drive units, side guides and restraint \
locks for standard containers and pallets, and nets for bulk cargo. The holds are lined with fire resistant panels. The \
load control function in AVI receives the cargo positions from the ground and computes their effect on the centre of \
gravity.""",
        "Redundancy & Reconfiguration": """Each container position has its own locks. The holds are separate from each \
other.""",
        "Interfaces": """CRG takes power from EPS for the power drive units. Cargo positions go to AVI for the weight and \
balance computation that FCS and FUE use.""",
        "Installation & Segregation": """CRG is in zones 250 and 260. The power drive units are below the hold floors.""",
        "Operation": """The ground crew load through the cargo doors with the drive units. The holds are not accessible in \
flight.""",
    }),
    ("LGT", "Exterior Lighting", {
        "Purpose": """LGT makes the aircraft visible to others and lights the runway, taxiway, wings and engines for the \
crew.""",
        "Description & Architecture": """Navigation and anti collision lights on each winglet and the tail cone, landing and \
taxi lights on the nose gear and the leading edge, logo lights, and scan lights for the wing leading edges and the engine \
inlets.""",
        "Redundancy & Reconfiguration": """Each light is a separate unit. The navigation and anti collision lights are \
duplicated at each position.""",
        "Interfaces": """LGT takes power from EPS and the ground and air state from LDG for the taxi light.""",
        "Installation & Segregation": """The lights are in zones 110, 140, 650, 750 and 450. The winglet lights are in a \
lightning attachment area and are bonded to the current return network.""",
        "Operation": """The crew switch the lights from the overhead panel.""",
    }),
    ("REC", "Recording and Maintenance System", {
        "Purpose": """REC records flight data and flight deck audio for investigation, and collects fault data from every \
system for maintenance.""",
        "Description & Architecture": """Two combined voice and data recorders, one forward and one aft, each with its own \
underwater locator. A flight data acquisition function in AVI collects parameters from every system. A central \
maintenance function collects fault messages and builds reports for the line crew.""",
        "Redundancy & Reconfiguration": """The two recorders each record the full set. The forward recorder has its own \
power supply for the first minutes after loss of aircraft power.""",
        "Interfaces": """REC takes data from every system through AVI and audio from COM. It takes power from EPS and EMP.""",
        "Installation & Segregation": """The forward recorder is in zone 130 and the aft recorder in zone 450, ahead of the \
APU fire wall.""",
        "Operation": """Recording is automatic. Maintenance reports are read on the flight deck and downloaded at the \
gate.""",
    }),
]
