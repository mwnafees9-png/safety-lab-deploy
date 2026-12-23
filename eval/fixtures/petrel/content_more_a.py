# -*- coding: utf-8 -*-
"""PET-SDD-0001 Issue 2 - deeper detail for systems 1 to 19.

MORE[code][heading] is appended to that subsection of section 5.
EQUIP[code] is the equipment list, subsection 5.x.7: (unit, quantity, zone, supplied from, connects to).
Same discipline as the rest of the document: design facts only, nothing assessed.
"""

MORE = {
"FCS": {
    "Description & Architecture": """Each primary computer has a command lane and a monitor lane on separate processors, \
and a computer disengages itself when its own two lanes disagree. The backup computer runs a direct law in pitch and roll \
with rate damping and a yaw damper, and has no envelope protection beyond a pitch rate limit. The actuator control \
electronics hold no control law; they receive surface commands, close the position loop of each actuator, and report \
actuator position, pressure and mode back to the computers. Each surface actuator has a mode valve that can put it into \
active, damped or bypass mode. The side sticks have no mechanical link to each other; the computers sum their inputs, and \
either pilot can take priority with a button on the stick.""",
    "Redundancy & Reconfiguration": """There are four control laws: normal law with full envelope protection; alternate \
law, entered when the computers lose air data agreement, with load factor protection kept and angle of attack protection \
replaced by a stall warning; direct law, flown by the primary computers when inertial data is lost; and backup law, flown \
by the backup computer. Each actuator control electronics channel drives one actuator on each surface that has two, so a \
channel loss leaves every surface with one active actuator. On the surfaces with one actuator per surface, the left and \
right surfaces are on different channels.""",
    "Operation": """Before the first flight of the day the computers run a power up test of every actuator, which \
moves each surface through a short stroke on each actuator in turn and checks the response. The crew carry out a flight \
control check on the ground with the side sticks and pedals and watch the surface positions on the flight control \
synoptic.""",
},
"HLS": {
    "Description & Architecture": """Each slat is moved by two rotary actuators driven from the torque shaft, one at \
each end of the slat. The slat lever has four positions: retracted, and three extended positions for takeoff and \
landing. A torque limiter at each rotary actuator limits the torque into a slat that has jammed, and its lockout is \
detected by the control computers through the shaft position sensors.""",
    "Operation": """On the ground the slats are extended before taxi as part of the before takeoff checks. In flight the \
high speed inhibit holds the slats retracted above the placard speed whatever the lever position, and the engine and \
system display shows the inhibit as active.""",
},
"PRP": {
    "Description & Architecture": """The thrust levers have detents for idle, climb, flex or maximum continuous, and \
takeoff and go around, and an autothrust disconnect button on each lever. The thrust management function computes the \
takeoff, climb, cruise and go around thrust limits from air data and engine bleed configuration, and sends the active \
limit to each engine control. The thrust pitch compensation function uses engine thrust, airspeed, the centre of gravity \
and the slat position to predict the pitch moment and feeds it forward into the elevon command.""",
    "Interfaces": """Autothrust engagement and mode go to AVI for the flight mode annunciator. The vibration monitor sends \
fan and core vibration to the engine display and to REC.""",
},
"PPL": {
    "Description & Architecture": """The fan is driven by the low pressure turbine and the high pressure compressor by \
the high pressure turbine. The engine control has sensors for both spool speeds, exhaust gas temperature, inlet pressure \
and temperature, and fuel flow. An oil system with its own tank, pump, filter and fuel cooled oil cooler is mounted on the \
engine. Engine bleed is taken from the intermediate and high pressure compressor stages through a pressure regulating \
valve and a precooler on the pylon. Ignition has two exciters and two plugs.""",
    "Installation & Segregation": """The engine is hung from the pylon at a forward and an aft mount. The fire walls of \
the nacelle separate the fan zone, the core zone and the pylon. The precooler is at the top of the pylon, above the upper \
skin.""",
},
"PPR": {
    "Description & Architecture": """Identical in every respect to PPL, including the oil system, the bleed take off and \
precooler, and the two ignition exciters.""",
},
"TRV": {
    "Description & Architecture": """Each sleeve has two actuators driven through a flexible shaft by one \
electromechanical drive unit. The two actuator locks are built into the actuators. The sleeve lock is on the sleeve track \
and is released by its own solenoid. A sleeve position sensor at each actuator reports stowed, in transit and deployed. \
The reverse levers can only be lifted when the forward thrust levers are at idle.""",
},
"FUE": {
    "Description & Architecture": """The inner tank of each wing holds the collector cell at its lowest point and is fed \
from the outer tank by two jet pumps driven by the boost pump flow. Each tank has capacitance probes for the gauging \
system, a densitometer in each inner tank and a temperature sensor in each collector cell. Refuelling is by one pressure \
refuel point on the right wing root with a refuel panel beside it; the refuel valves in each tank close at a preset \
volume. Jettison uses the transfer pumps and two jettison valves, one at each wing tip, and stops at a fuel quantity the \
crew set. The vent system connects every tank to its surge tank and through a flame arrestor to an outlet under each wing \
tip.""",
    "Redundancy & Reconfiguration": """The trim tank can be emptied forward by the transfer pumps or, if both pumps \
stop, by a gravity transfer valve that opens a path from the trim tank to the left wing inner tank when the aircraft is \
in a nose down attitude on descent. The gauging system has two channels, each reading every tank.""",
    "Operation": """Before departure the crew check the fuel load and the computed centre of gravity against the load \
sheet. In cruise the trim transfer moves fuel aft to place the centre of gravity at its cruise position, and in descent it \
moves fuel forward again.""",
},
"FTI": {
    "Description & Architecture": """The air separation module has an inlet filter, an ozone converter, the membrane \
bundle and a flow control valve on the product side that sets a high, medium or low flow according to the phase of \
flight. The oxygen enriched air from the module is vented overboard through the wing lower skin. Check valves at each \
tank inlet prevent fuel vapour returning into the manifold.""",
},
"EPS": {
    "Description & Architecture": """Each generator has its own generator control unit, which regulates voltage, \
protects the generator and closes its line contactor. The left side has AC bus 1 and AC bus 2, the right side AC bus 3 \
and AC bus 4, each normally fed by one generator. An AC essential bus can be fed from AC bus 1 or AC bus 3. The four \
transformer rectifiers feed DC bus 1, DC bus 2, the DC essential bus and the DC services bus. A ground service bus allows \
cabin cleaning and cargo loading with only external power connected. The electro hydrostatic actuators take power from \
dedicated 270 V DC converters fed from AC bus 2 and AC bus 4.""",
    "Redundancy & Reconfiguration": """Load shedding is in stages. The first stage removes galley ovens and in flight \
entertainment, the second removes cabin lighting except emergency lighting, and the third removes everything not on an \
essential bus. The bus power control units are each able to manage the whole system; one is active and the other \
follows.""",
},
"EMP": {
    "Description & Architecture": """The ram air turbine has a two blade variable pitch propeller and drives a
generator rated for the essential AC loads and one system C pump. It is stowed in its bay behind a door that is opened by \
the deployment actuator, which is spring powered and held by a lock released electrically or by a handle on the \
overhead panel. The main battery is a nickel cadmium battery with its own charger. The two flight control batteries are \
lithium ion with their own chargers and their own thermal monitoring, each in a sealed box vented overboard.""",
    "Operation": """The batteries are charged whenever their charger is powered. Battery temperature and state of \
charge are shown on the electrical synoptic. Restowing the ram air turbine is a ground task.""",
},
"HYD": {
    "Description & Architecture": """Each system has a pressure transducer, a quantity transducer and a temperature \
sensor at its reservoir, and a case drain filter with a differential pressure indicator at each pump. The ground service \
panel has fill connections for all three reservoirs and connections for a ground hydraulic cart to pressurise systems A \
and B. The fire shut off valves for the engine driven pumps are on the pump suction lines in each pylon.""",
},
"HYA": {
    "Description & Architecture": """The engine driven pump is a variable displacement pump with a depressurising \
solenoid that unloads it on command. The electric pump runs automatically when system pressure is low or when the gear \
is moving, and continuously when selected on. A heat exchanger in the left wing inner tank cools the return flow. An \
accumulator at the brake manifold stores pressure for the left brakes.""",
},
"HYB": {
    "Description & Architecture": """As HYA, with the heat exchanger in the right wing inner tank and the brake \
accumulator at the right brake manifold. The alternate brake accumulator described in BRK is charged from system B.""",
},
}

MORE.update({
"HYC": {
    "Description & Architecture": """Both pumps are fixed displacement and run continuously. The reservoir is pressurised \
by a nitrogen bootstrap rather than by bleed air, because system C has no engine bleed nearby. A heat exchanger in the \
trim tank cools the return flow. A priority valve upstream of the nose gear and steering branch closes when system \
pressure is low, so the flight control actuators keep pressure longest.""",
},
"LDG": {
    "Description & Architecture": """Each main gear has an oleo pneumatic shock strut, a six wheel bogie with a pitch \
trimmer, a side brace with a lock link and a downlock actuator. The main gear doors are closed when the gear is up or \
down and open only while the gear moves. The nose gear has two wheels, a forward retracting strut and a drag brace with a \
lock link. Each gear has an uplock hook that holds it in the bay. The free fall handle opens the doors and releases the \
uplocks through cables, and the gear falls and locks under gravity and airflow with the lock links spring assisted.""",
    "Operation": """The gear lever has an interlock that prevents gear up selection on the ground. Gear position is \
shown as three green indications on the engine and system display and on a separate gear indication panel that does not \
depend on the displays.""",
},
"BRK": {
    "Description & Architecture": """The brake control unit computes a pressure for each wheel from the pedal demand or \
the autobrake demand and the wheel speed, and drives one servo valve per wheel in normal braking. In alternate braking \
the pressure is metered directly from the pedals through a dual brake valve and the anti skid works on pairs of wheels. \
Each brake has a temperature sensor and a wear pin. Tyre pressure is monitored on every wheel.""",
},
"NWS": {
    "Description & Architecture": """The steering actuator is a rack and pinion with a feedback sensor. The steering \
control unit takes the tiller and pedal inputs, applies a speed schedule that reduces pedal authority as groundspeed \
rises, and commands the steering servo valve. Disconnect of the towing bypass is shown on the steering panel.""",
},
"AVI": {
    "Description & Architecture": """Each cabinet has power supply modules fed from two buses, processing modules, \
input and output modules, and network switches for both planes. Applications are partitioned in time and memory so that \
one application cannot write into another's memory or take its time. The six display units are two primary flight \
displays, two navigation displays, the engine and system display and a lower display for synoptics. The crew control the \
displays from two display control panels and two multifunction keyboards. The remote data concentrators digitise discrete \
and analogue signals from systems that do not connect to the network directly.""",
    "Interfaces": """The network carries flight critical data between ADR, FCS, AFS and the cabinets, and non critical \
data between the cabinets and every other connected system. The cabinets do not carry the flight control law data; the \
flight control computers exchange their data on their own cross channel links.""",
},
"ADR": {
    "Description & Architecture": """Each unit contains a ring laser gyro inertial reference and an air data module. \
Each pitot probe and static port is connected to its own unit by its own pneumatic line, with drains at the low points. \
Each angle of attack vane has two resolvers, one to its own unit and one to the flight control computers directly. Two \
sideslip vanes are on the lower centreline of the nose. Total air temperature is from two probes on the centrebody \
leading edge.""",
},
})

EQUIP = {
"FCS": [
    ("Primary flight control computer", "3", "130, 130, 370", "DC bus 1, DC bus 2, DC essential; FC battery 1 or 2", "ACE A and B; ADR; AFS; AVI"),
    ("Backup flight control computer, dissimilar", "1", "370", "DC essential; FC battery 2", "ACE A and B"),
    ("Actuator control electronics", "2 (A, B)", "130, 370", "DC bus 1 (A); DC bus 2 (B); FC batteries", "Every surface actuator"),
    ("Inboard elevon hydraulic actuator", "2", "440", "HYC", "ACE A (left), ACE B (right)"),
    ("Inboard elevon electro hydrostatic actuator", "2", "440", "270 V DC from AC bus 2 and AC bus 4", "ACE B (left), ACE A (right)"),
    ("Centre elevon actuator", "2", "440", "HYC", "ACE A and ACE B"),
    ("Outboard elevon actuator", "4", "640, 740", "HYA left, HYB right", "ACE A and ACE B"),
    ("Spoiler actuator", "4", "640, 740", "HYA left, HYB right", "ACE A left, ACE B right"),
    ("Winglet rudder actuator", "4", "650, 750", "HYA and HYB, one each per rudder", "ACE A and ACE B"),
    ("Split drag rudder actuator", "2", "640, 740", "HYC", "ACE B"),
    ("Side stick unit", "2", "120", "From the computers", "All three primary computers, backup computer"),
    ("Rudder pedal assembly with position sensors", "1", "120", "From the computers", "All computers; BRK"),
    ("Flight control batteries", "2", "320", "EMP", "One per ACE channel"),
],
"HLS": [
    ("Slat control computer", "2", "130", "DC bus 1, DC bus 2", "Power drive unit, tip brakes, sensors"),
    ("Power drive unit, electric and hydraulic motor", "1", "330", "AC bus 2; HYA", "Torque shafts"),
    ("Torque shaft with angle gearboxes", "2", "610, 630, 710, 730", "Power drive unit", "Rotary actuators"),
    ("Slat rotary actuator with torque limiter", "24", "630, 730", "Torque shaft", "Slats"),
    ("Wing tip brake", "2", "630, 730", "DC essential", "Slat control computers"),
    ("Shaft position sensor", "4", "330, 630, 730", "Slat control computers", "Slat control computers"),
    ("High speed inhibit unit", "1", "130", "DC essential", "Slat control computer 2"),
    ("Slat lever", "1", "120", "-", "Both slat control computers"),
],
"PRP": [
    ("Thrust lever assembly", "1 (two levers)", "120", "Engine controls", "Engine control 1 and 2, both channels"),
    ("Thrust management function", "2", "130", "AVI cabinets", "Engine controls, AFS"),
    ("Thrust pitch compensation function", "3", "130, 370", "Flight control computers", "FCS elevon command"),
    ("Engine vibration monitoring unit", "1", "130", "DC bus 1", "Both engines, AVI, REC"),
],
"PPL": [
    ("Engine 1, two spool turbofan", "1", "510", "-", "Pylon mounts"),
    ("Electronic engine control, two channels", "1", "510", "PM alternator; DC bus 1 for start", "Thrust lever, PRP, AVI"),
    ("Permanent magnet alternator", "1", "510", "Accessory gearbox", "Engine control"),
    ("Fuel metering unit", "1", "510", "Left feed", "Engine control"),
    ("Accessory gearbox", "1", "510", "High pressure spool", "Generators 1A, 1B; HYA pump; oil pump"),
    ("Bleed pressure regulating valve and precooler", "1 each", "520", "Engine bleed", "ECS pack 1, IPS inlet"),
    ("Oil tank, pump, filter, fuel cooled oil cooler", "1 each", "510", "Accessory gearbox", "Engine bearings"),
    ("Ignition exciter", "2", "510", "AC essential, AC bus 1", "Igniter plugs"),
    ("Starter, air turbine", "1", "510", "APU or cross bleed", "Accessory gearbox"),
],
"PPR": [
    ("Engine 2, two spool turbofan", "1", "530", "-", "Pylon mounts"),
    ("Electronic engine control, two channels", "1", "530", "PM alternator; DC bus 2 for start", "Thrust lever, PRP, AVI"),
    ("Permanent magnet alternator", "1", "530", "Accessory gearbox", "Engine control"),
    ("Fuel metering unit", "1", "530", "Right feed", "Engine control"),
    ("Accessory gearbox", "1", "530", "High pressure spool", "Generators 2A, 2B; HYB pump; oil pump"),
    ("Bleed pressure regulating valve and precooler", "1 each", "540", "Engine bleed", "ECS pack 2, IPS inlet"),
    ("Oil tank, pump, filter, fuel cooled oil cooler", "1 each", "530", "Accessory gearbox", "Engine bearings"),
    ("Ignition exciter", "2", "530", "AC essential, AC bus 4", "Igniter plugs"),
    ("Starter, air turbine", "1", "530", "APU or cross bleed", "Accessory gearbox"),
],
"TRV": [
    ("Translating sleeve", "2", "510, 530", "-", "Sleeve actuators"),
    ("Electromechanical drive unit", "2", "510, 530", "AC bus 1 (engine 1), AC bus 4 (engine 2)", "Two actuators each by flexible shaft"),
    ("Sleeve actuator with integral lock", "4", "510, 530", "Drive unit", "Sleeve"),
    ("Sleeve track lock with solenoid", "2", "510, 530", "DC bus 1, DC bus 2", "Released by LDG ground signal"),
    ("Sleeve position sensor", "4", "510, 530", "Engine control", "Engine control, AVI"),
    ("Reverse lever with switches", "2", "120", "-", "Actuator locks, engine control"),
],
"FUE": [
    ("Wing inner tank with collector cell", "2", "620, 720", "-", "Boost pumps, jet pumps"),
    ("Wing outer tank", "2", "620, 720", "-", "Jet pumps to inner tank"),
    ("Surge tank with vent outlet and flame arrestor", "2", "620, 720", "-", "Tank vent lines"),
    ("Aft trim tank", "1", "430", "-", "Transfer pumps, CG control valve"),
    ("Boost pump, AC", "4", "620, 720", "AC bus 1 and 2 left; AC bus 3 and 4 right", "Engine feed"),
    ("Jet pump", "4", "620, 720", "Boost pump flow", "Collector cell"),
    ("Engine low pressure shut off valve", "2", "420", "DC essential, DC bus 2", "Fire handles"),
    ("Crossfeed valve", "1", "420", "DC essential", "Fuel panel"),
    ("Transfer pump", "2", "430", "AC bus 2, AC bus 3", "Trim transfer line"),
    ("Centre of gravity control valve", "1", "430", "DC bus 1", "FCS through fuel quantity system"),
    ("Gravity transfer valve", "1", "430", "DC essential", "Trim tank to left inner tank"),
    ("Fuel quantity processor, two channels", "1", "130", "DC bus 1, DC bus 2", "Every tank probe; AVI; FCS"),
    ("Capacitance probe", "About 60", "620, 720, 430", "Fuel quantity processor", "Fuel quantity processor"),
    ("Pressure refuel point and panel", "1", "710", "DC services bus", "Refuel valves"),
    ("Jettison valve", "2", "620, 720", "DC bus 1, DC bus 2", "Fuel panel"),
],
"FTI": [
    ("Air separation module with filter and ozone converter", "1", "620", "Bleed from ECS", "Distribution manifold"),
    ("Heat exchanger and temperature control valve", "1", "620", "Ram air", "Air separation module"),
    ("Flow control valve, three position", "1", "620", "DC bus 1", "Air separation module"),
    ("Oxygen sensor", "1", "620", "DC bus 1", "CAS, REC"),
    ("Distribution manifold with check valves", "1", "620, 720, 420, 430", "-", "Every tank"),
],
"EPS": [
    ("Variable frequency generator", "4", "510, 530", "Engine gearboxes", "Generator control units"),
    ("Generator control unit", "5", "310", "Own generator", "Line contactors, bus power control"),
    ("APU generator", "1", "450", "APU", "Bus tie"),
    ("AC buses 1 to 4 and AC essential bus", "5", "310", "Generators, tie, EMP", "Users"),
    ("Bus power control unit", "2", "310", "DC essential", "Every contactor"),
    ("Transformer rectifier", "4", "310", "AC buses", "DC bus 1, DC bus 2, DC essential, DC services"),
    ("270 V DC converter for electro hydrostatic actuators", "2", "370", "AC bus 2, AC bus 4", "Inboard elevon EHAs"),
    ("External power receptacle", "1", "140", "Ground cart", "Bus power control"),
],
"EMP": [
    ("Ram air turbine with variable pitch propeller", "1", "375", "Airflow", "RAT generator"),
    ("RAT generator", "1", "375", "Ram air turbine", "AC essential bus, HYC pump 2"),
    ("Deployment actuator, spring powered, with lock", "1", "375", "Lock release: DC essential or handle", "RAT door"),
    ("Main battery, nickel cadmium, with charger", "1", "320", "DC essential for charging", "DC essential bus, static inverter, APU start"),
    ("Flight control battery, lithium ion, with charger", "2", "320", "DC bus 1, DC bus 2 for charging", "ACE A, ACE B and the computers"),
    ("Static inverter", "1", "310", "Main battery", "AC essential bus"),
    ("RAT manual deployment handle", "1", "120", "-", "Deployment lock"),
],
"HYD": [
    ("Hydraulic system A", "1", "See HYA", "-", "-"),
    ("Hydraulic system B", "1", "See HYB", "-", "-"),
    ("Hydraulic system C", "1", "See HYC", "-", "-"),
    ("Priority valve", "3", "360, 370", "-", "Non flight control users"),
    ("Pressure, quantity and temperature transducers", "3 sets", "360, 370", "DC bus 1, DC bus 2", "AVI, CAS, REC"),
    ("Ground service panel", "1", "390", "-", "All three reservoirs"),
],
"HYA": [
    ("Engine driven pump, variable displacement", "1", "510", "Engine 1 gearbox", "Pressure line down pylon 520"),
    ("Electric pump, AC", "1", "360", "AC bus 2", "Pressure manifold"),
    ("Reservoir, bleed pressurised", "1", "360", "Engine bleed", "Both pumps"),
    ("Fire shut off valve", "1", "520", "DC essential", "Engine 1 fire handle"),
    ("Return heat exchanger", "1", "620", "Fuel in left inner tank", "Return line"),
    ("Left brake accumulator", "1", "380", "-", "Left brake manifold"),
],
"HYB": [
    ("Engine driven pump, variable displacement", "1", "530", "Engine 2 gearbox", "Pressure line down pylon 540"),
    ("Electric pump, AC", "1", "360", "AC bus 3", "Pressure manifold"),
    ("Reservoir, bleed pressurised", "1", "360", "Engine bleed", "Both pumps"),
    ("Fire shut off valve", "1", "540", "DC essential", "Engine 2 fire handle"),
    ("Return heat exchanger", "1", "720", "Fuel in right inner tank", "Return line"),
    ("Right brake accumulator and alternate brake accumulator", "2", "390", "-", "Right brake manifold, alternate brakes"),
],
"HYC": [
    ("Electric pump, fixed displacement", "2", "370", "AC bus 1 (pump 1); AC bus 4 or RAT generator (pump 2)", "Pressure manifold"),
    ("Reservoir, nitrogen bootstrap", "1", "370", "-", "Both pumps"),
    ("Return heat exchanger", "1", "430", "Fuel in trim tank", "Return line"),
    ("Priority valve, nose gear and steering branch", "1", "330", "-", "Nose gear, NWS"),
],
"LDG": [
    ("Nose gear with two wheels, strut, drag brace and lock link", "1", "140", "-", "Nose gear actuator"),
    ("Main gear with six wheel bogie, strut, side brace and lock link", "2", "380, 390", "-", "Main gear actuators"),
    ("Retraction actuator", "3", "140, 380, 390", "HYC nose; HYA left; HYB right", "Gear"),
    ("Uplock", "3", "140, 380, 390", "Gear hydraulics; free fall cable", "Gear"),
    ("Gear doors with actuators", "3 sets", "140, 380, 390", "Gear hydraulics", "Door sequence"),
    ("Landing gear control unit", "2", "130", "DC bus 1, DC bus 2", "Selector valves, sensors"),
    ("Proximity sensor", "About 40", "140, 380, 390", "Gear control units", "Gear control units"),
    ("Free fall handle and cables", "1", "120", "-", "Uplocks, door locks"),
    ("Gear indication panel, independent of displays", "1", "120", "DC essential", "Gear control units"),
],
"BRK": [
    ("Carbon brake with temperature sensor and wear pin", "12", "380, 390", "HYA left, HYB right; alternate", "Brake control unit"),
    ("Brake control unit, two channels", "1", "130", "DC bus 1, DC bus 2", "Servo valves, wheel speed transducers"),
    ("Normal brake servo valve", "12", "380, 390", "Brake control unit", "One per wheel"),
    ("Dual alternate brake valve", "1", "330", "Pedals by cable", "Alternate brake lines"),
    ("Wheel speed transducer", "12", "380, 390", "Brake control unit", "Brake control unit"),
    ("Tyre pressure sensor", "14", "140, 380, 390", "Brake control unit", "AVI"),
    ("Parking brake valve", "1", "330", "DC essential", "Alternate brake accumulator"),
    ("Autobrake selector", "1", "120", "-", "Brake control unit"),
],
"NWS": [
    ("Steering actuator, rack and pinion, with feedback sensor", "1", "140", "HYC", "Steering control unit"),
    ("Steering control unit, two channels", "1", "130", "DC bus 1, DC bus 2", "Steering servo valve"),
    ("Tiller", "2", "120", "-", "Steering control unit"),
    ("Towing bypass valve with indication", "1", "140", "-", "Steering actuator"),
],
"AVI": [
    ("Integrated modular avionics cabinet", "2", "130", "Each from two DC buses", "Network planes A and B"),
    ("Network switch", "4", "130, 310", "Cabinets", "Planes A and B"),
    ("Remote data concentrator", "8", "310, 370, 420, 610, 710", "DC bus 1 or DC bus 2", "Systems without network ports"),
    ("Display unit", "6", "120", "DC bus 1, DC bus 2, DC essential", "Both network planes"),
    ("Display control panel", "2", "120", "-", "Cabinets"),
    ("Multifunction keyboard", "2", "120", "-", "Cabinets"),
    ("Standby instrument with own air data and attitude sensors", "1", "120", "DC essential, own battery", "Standby pitot and static"),
],
"ADR": [
    ("Air data and inertial reference unit", "3", "130, 130, 370", "DC bus 1, DC bus 2, DC essential", "FCS, AFS, AVI, CPC, SUR"),
    ("Pitot probe, heated", "3 plus standby", "110, 150", "Probe heat controllers", "Own unit"),
    ("Static port pair", "3 plus standby", "110, 150", "-", "Own unit"),
    ("Angle of attack vane, two resolvers", "3", "150", "Probe heat controllers", "Own unit and FCS"),
    ("Sideslip vane", "2", "110", "Probe heat controllers", "Units 1 and 2"),
    ("Total air temperature probe", "2", "150", "Probe heat controllers", "Units 1 and 2"),
],
}
