# -*- coding: utf-8 -*-
"""PET-SDD-0001 - Petrel BW-250 - section 5, systems 1 to 13."""

SYSTEMS_A = [
    ("FCS", "Flight Control System", {
        "Purpose": """FCS controls the aircraft in pitch, roll and yaw and keeps it inside its angle of attack, speed and load \
factor limits. On a tailless aircraft the same trailing edge surfaces serve pitch and roll, so FCS mixes both axes onto \
one set of elevons, and it carries the pitch up tendency of the planform at high angle of attack as part of its control \
laws. It also commands the spoilers, the winglet rudders and the split drag rudders.""",
        "Description & Architecture": """Three primary flight control computers run the normal control laws on identical \
hardware and software. A fourth, backup flight control computer runs simpler control laws on dissimilar hardware with \
software written separately. Two actuator control electronics units, channel A and channel B, sit between the computers \
and the surfaces and close the actuator position loops. Each side of the trailing edge carries an inboard elevon, an \
outboard elevon and two spoilers; a centre elevon sits between the engine exhausts; each winglet carries a rudder; and a \
pair of split drag rudders sits at the wing tips. The crew inputs are two side sticks and one set of rudder pedals. There \
is no mechanical path from any crew input to any surface.""",
        "Redundancy & Reconfiguration": """The three primary computers compare their commands and the actuator control \
electronics accept the majority. A computer that disagrees is removed from the vote. If the primary computers are lost \
or removed, the backup computer takes over and the control laws revert to a direct law with reduced envelope protection. \
Each inboard elevon has two actuators, one hydraulic from system C and one electro hydrostatic with its own pump and \
motor, so the inboard elevons keep moving with all hydraulic pressure lost. The outboard elevons, rudders and spoilers are \
hydraulic and are split between systems A and B.""",
        "Interfaces": """FCS takes air data and inertial data from three references in ADR, autopilot demands from AFS, the \
ground and air state from LDG and the centre of gravity from FUE. It sends trim transfer demands to FUE and a thrust \
pitch compensation demand to PRP. Power comes from both main DC buses and from the two flight control batteries in EMP. \
Hydraulic pressure comes from HYA, HYB and HYC. Surface positions and computer states go to AVI and CAS.""",
        "Installation & Segregation": """Two primary computers are in the forward equipment bay, zone 130, on opposite \
racks. The third primary computer and the backup computer are in the aft equipment bay, zone 370. Actuator control \
electronics channel A is reached on routing R-1 through the cabin crown and channel B on routing R-2 through the \
underfloor systems tunnel. Both channels pass the aft pressure wall at separate penetrations and meet only at the \
actuators in zones 420, 440, 640, 740, 650 and 750.""",
        "Operation": """In normal law the crew command flight path and load factor through the side sticks and FCS holds \
the aircraft inside its limits. FCS moves the centre of gravity by fuel transfer as fuel burns and as speed changes, and \
it compensates the pitch change that comes with a thrust change. On the ground the spoilers and drag rudders deploy as \
lift dump on touchdown. The active law and any degraded state are shown on the primary flight displays.""",
    }),
    ("HLS", "High Lift System", {
        "Purpose": """HLS extends and retracts the leading edge slats that raise the usable angle of attack for takeoff and \
landing. The aircraft has no trailing edge flaps; the trailing edge is occupied by the elevons, so the slats are the only \
high lift device. HLS also detects and stops an asymmetric slat movement.""",
        "Description & Architecture": """Six slats on each wing are driven by one power drive unit in the systems tunnel \
through a torque shaft and gearboxes along each leading edge. Two slat control computers command the drive unit from the \
slat lever. A wing tip brake at the end of each torque shaft can lock that shaft. Position sensors at each end of each \
shaft let the computers compare the two wings. A high speed inhibit, separate from the two control computers, stops the \
slats extending above the slat placard speed.""",
        "Redundancy & Reconfiguration": """The power drive unit has two motors, one electric and one hydraulic from system \
A, summed through a differential, so it runs at half speed on either motor. Either control computer can command the drive \
unit alone. If the two wings disagree in position, the control computers stop the drive and set both wing tip brakes, \
and the slats stay where they stopped.""",
        "Interfaces": """HLS takes the slat lever position from the flight deck, airspeed from ADR and the ground and air \
state from LDG. It takes AC power from EPS and pressure from HYA. Slat position goes to FCS, which uses it in the control \
laws, and to AVI and CAS for display and the takeoff configuration check.""",
        "Installation & Segregation": """The power drive unit is in the systems tunnel, zone 330, at the centreline. The \
torque shafts run outboard through the wing roots into the leading edges, zones 630 and 730. The wing tip brakes and the \
far end position sensors are at the outboard end of each shaft. The two control computers are in different avionics \
racks in zone 130.""",
        "Operation": """The crew select a slat position with the slat lever before takeoff and for approach. The drive \
moves both wings together and stops at the selected position. Slat position and any stop are shown on the engine and \
system display. The takeoff configuration check reads slat position before the takeoff roll.""",
    }),
    ("PRP", "Propulsion", {
        "Purpose": """PRP is what the two powerplants share: the thrust levers, the thrust management function and the \
handling of the pitch effect of thrust. Because the engines are above the centre of gravity, a change in thrust produces \
a change in pitch, and PRP and FCS between them make that change one the crew do not have to fly.""",
        "Description & Architecture": """Two thrust levers on the centre pedestal each carry two position sensors, one to \
each channel of the engine control. A thrust management function in the avionics cabinets computes thrust limits for \
the current phase and passes autothrust demands from AFS to the engines. A thrust pitch compensation function in the \
flight control computers predicts the pitch moment of a thrust change and adds a matching elevon command. An engine \
vibration and health monitor reads both engines.""",
        "Redundancy & Reconfiguration": """Each engine is controlled by its own engine control from its own thrust lever, \
so the two engines share no control path below the levers. The two sensors in each lever are compared by the engine \
control, which uses the valid sensor if they disagree. If thrust pitch compensation is lost the crew fly the pitch \
change of a thrust change by hand.""",
        "Interfaces": """PRP takes autothrust demands from AFS, air data from ADR and the envelope state from FCS. It sends \
thrust demand to PPL and PPR and the predicted pitch moment to FCS. It reports engine parameters to AVI and CAS and to \
REC.""",
        "Installation & Segregation": """The thrust levers are on the centre pedestal in zone 120. The thrust management \
function runs in both avionics cabinets in zones 130 and 310. The thrust pitch compensation function runs in the flight \
control computers in zones 130 and 370.""",
        "Operation": """The crew set takeoff thrust with the levers, and autothrust then holds speed or thrust to the limits \
of the current phase. On a go around the levers are moved to the go around detent. Engine parameters are shown on the \
engine and system display.""",
    }),
    ("PPL", "Left Powerplant", {
        "Purpose": """PPL is engine 1 and everything that is engine 1's own: the engine, its electronic control, its fuel \
metering and the accessory drives that turn two generators and one hydraulic pump. It produces thrust and shaft power on \
the left side of the aircraft.""",
        "Description & Architecture": """Engine 1 is a two spool high bypass turbofan in a nacelle on a pylon above the \
left side of the aft centrebody. A two channel electronic engine control commands the fuel metering unit, the variable \
geometry and the bleed valves. A permanent magnet alternator on the gearbox powers the engine control once the engine is \
running. The accessory gearbox drives two generators for EPS and one engine driven pump for HYA. The inlet takes in air \
that has passed over the upper surface of the centrebody.""",
        "Redundancy & Reconfiguration": """The two channels of the engine control each can run the engine alone, and they \
change over automatically if the active channel fails. The engine has its own fuel shut off valve, its own fire \
detection and its own fire handle. Engine 1 shares nothing with engine 2 below the thrust lever except the crossfeed in \
FUE and the APU bleed for starting.""",
        "Interfaces": """PPL takes thrust demand from PRP, fuel from FUE through the left feed and the fire handle actions \
from FPR. It supplies shaft power to two EPS generators and the HYA engine driven pump, and bleed air to ECS pack 1. It \
reports its parameters to PRP, AVI, CAS and REC.""",
        "Installation & Segregation": """Engine 1 is in the left nacelle, zone 510. The fuel feed, the system A lines, \
the generator feeders and the bleed duct come down the left pylon, zone 520. The engines are staggered fore and aft so \
that the plane of each engine's turbine discs does not cross the other engine.""",
        "Operation": """The engine is started with APU bleed or with bleed from the other engine. It runs under the \
control of the engine control at the thrust set by the lever or by autothrust. Engine parameters, vibration and oil \
state are shown on the engine and system display.""",
    }),
    ("PPR", "Right Powerplant", {
        "Purpose": """PPR is engine 2 and everything that is engine 2's own, the mirror of PPL on the right side: the engine, \
its electronic control, its fuel metering and the accessory drives that turn two generators and one hydraulic pump.""",
        "Description & Architecture": """Engine 2 is identical to engine 1 and is installed on a pylon above the right side \
of the aft centrebody. It has its own two channel electronic engine control, fuel metering unit and permanent magnet \
alternator. Its accessory gearbox drives two generators for EPS and one engine driven pump for HYB. Engine 2 sits further \
aft than engine 1 by the stagger described in PPL.""",
        "Redundancy & Reconfiguration": """As for PPL. The two channels of the engine control each can run the engine alone, \
and the engine has its own fuel shut off valve, fire detection and fire handle.""",
        "Interfaces": """PPR takes thrust demand from PRP, fuel from FUE through the right feed and the fire handle actions \
from FPR. It supplies shaft power to two EPS generators and the HYB engine driven pump, and bleed air to ECS pack 2. It \
reports its parameters to PRP, AVI, CAS and REC.""",
        "Installation & Segregation": """Engine 2 is in the right nacelle, zone 530, with its pylon in zone 540. Its fuel \
feed, system B lines, generator feeders and bleed duct come down the right pylon. Nothing of engine 2 is routed down the \
left pylon.""",
        "Operation": """As for PPL.""",
    }),
    ("TRV", "Thrust Reverser System", {
        "Purpose": """TRV reverses the fan flow of each engine to help stop the aircraft on the runway. Because the engines \
are above the aft centrebody, the reversed flow is directed upward and sideways, away from the inlets and the upper \
surface.""",
        "Description & Architecture": """Each engine has a translating sleeve reverser driven by electromechanical \
actuators. Three locks hold each sleeve stowed: two actuator locks and a third lock on the sleeve itself, each released \
by its own signal. The reverser is commanded by the reverse thrust levers through the engine control, and the engine \
control limits engine power until the sleeve is confirmed deployed.""",
        "Redundancy & Reconfiguration": """The three locks on each reverser are released by separate signals from separate \
sources: the engine control, the thrust lever switches and the ground and air logic of LDG. Each engine's reverser is \
separate from the other's. A reverser that does not deploy leaves that engine at idle forward thrust.""",
        "Interfaces": """TRV takes the reverse lever position from the flight deck, the ground and air state from LDG and \
power from EPS. Sleeve and lock positions go to the engine control, to AVI and to CAS.""",
        "Installation & Segregation": """The reversers are in the aft part of each nacelle, zones 510 and 530. The reverse \
levers are on the thrust levers in zone 120. Reverser efflux, if the sleeve were deployed in flight, would reach the \
inboard elevons in zone 440.""",
        "Operation": """After touchdown the crew lift the reverse levers, the locks release, the sleeves deploy and reverse \
thrust builds as the levers are raised further. The reversers are stowed as the aircraft slows. Sleeve state is shown \
on the engine display.""",
    }),
    ("FUE", "Fuel System", {
        "Purpose": """FUE stores the fuel, delivers it to both engines and the APU, and moves it between tanks to hold the \
centre of gravity. On this aircraft the movement of fuel is a flight control function as well as a fuel function, because \
it is how the narrow centre of gravity range is held.""",
        "Description & Architecture": """Each wing carries an inner and an outer tank, with a collector cell in the inner \
tank and a surge tank at the tip. There is no centre tank, because the centrebody is the cabin. An aft trim tank sits \
below the aft centrebody. Each collector cell has two electric boost pumps feeding its own engine. A crossfeed valve \
joins the two feeds. Two transfer pumps and a centre of gravity control valve move fuel between the wing tanks and the \
trim tank on demand from FCS. A fuel quantity system gauges every tank and computes the centre of gravity. A jettison \
system dumps fuel through outlets at the wing tips.""",
        "Redundancy & Reconfiguration": """The two boost pumps in each collector cell are on different electrical buses, \
and each engine can also draw fuel by suction from its collector cell if both pumps stop. The crossfeed lets either side \
feed both engines. The two transfer pumps can each move fuel alone. A low level sensor in each tank works separately from \
the gauging system.""",
        "Interfaces": """FUE feeds PPL and PPR through the left and right feeds and the APU from the left feed. It takes \
trim transfer demands from FCS and sends the computed centre of gravity back. It takes nitrogen enriched air from FTI and \
power from EPS. Fuel quantity and pump state go to AVI, CAS and REC.""",
        "Installation & Segregation": """The wing tanks are in zones 620 and 720, the trim tank in zone 430. The feed lines \
leave each wing at the wing root, zones 610 and 710, run through the aft centrebody, zone 420, and rise up each pylon, \
zones 520 and 540. The crossfeed valve is in zone 420. The trim transfer line runs in the systems tunnel, zone 330.""",
        "Operation": """The crew set the crossfeed and the pumps from the overhead panel. Trim transfer runs automatically \
under FCS control and can be run by hand. Fuel quantity in every tank and the centre of gravity are shown on the fuel \
synoptic.""",
    }),
    ("FTI", "Fuel Tank Inerting System", {
        "Purpose": """FTI lowers the oxygen content of the ullage in the fuel tanks by filling it with nitrogen enriched \
air, so that the vapour in the tanks is less able to ignite.""",
        "Description & Architecture": """An air separation module takes conditioned bleed air, passes it through hollow \
fibre membranes and delivers nitrogen enriched air to a distribution manifold. The manifold feeds every wing tank, the \
surge tanks and the trim tank. A heat exchanger and a temperature control valve condition the bleed air before the \
module, and an oxygen sensor reads the product.""",
        "Redundancy & Reconfiguration": """FTI has one air separation module. If it stops, the tanks keep their present \
ullage until it is diluted by venting and by fuel burn. The aircraft can be dispatched with FTI inoperative under the \
terms of the minimum equipment list.""",
        "Interfaces": """FTI takes bleed air from ECS and power from EPS, and delivers nitrogen enriched air to FUE. Its \
state goes to CAS and REC.""",
        "Installation & Segregation": """The air separation module and its heat exchanger are in the left wing dry bay in \
zone 620, next to the tank wall. The distribution manifold runs along the rear spar of each wing and through the aft \
centrebody to the trim tank in zone 430.""",
        "Operation": """FTI runs automatically whenever bleed air is available, on the ground and in flight. Its state is \
shown on the fuel synoptic.""",
    }),
    ("EPS", "Electrical Power System", {
        "Purpose": """EPS generates and distributes the aircraft's electrical power: variable frequency AC from four engine \
generators and the APU generator, and 28 V DC from transformer rectifiers. It also powers the electro hydrostatic \
actuators, the electric hydraulic pumps and the slat drive motor.""",
        "Description & Architecture": """Each engine drives two variable frequency generators, so four in all. The APU \
drives one more. The AC system is split into a left and a right side, each with two main buses fed by its own engine's \
generators. Two bus power control units manage the contactors and the transfer of loads between sources. Four transformer \
rectifiers feed the left and right DC buses and the DC essential bus. External power can be connected on the ground.""",
        "Redundancy & Reconfiguration": """Either generator on an engine can carry that engine's side. A tie between the \
left and right sides lets one engine feed both. The APU generator can replace any engine generator. The bus power control \
units shed galley and cabin loads first when generation is short. When all normal AC generation is lost, EMP takes over \
the essential buses.""",
        "Interfaces": """EPS takes shaft power from PPL, PPR and the APU, and feeds every electrical user. It supplies EMP with \
charging current and hands the essential buses to it on loss of normal power. Bus and generator state goes to AVI, CAS and \
REC.""",
        "Installation & Segregation": """The generators are on the engine gearboxes in zones 510 and 530 and on the APU in \
zone 450. Their feeders come down the pylons on routing R-5 to the main equipment bay, zone 310, where the main buses, the \
bus power control units and the transformer rectifiers sit. The left and right buses are on opposite racks in the bay.""",
        "Operation": """EPS reconfigures itself automatically. The crew can switch off a generator or isolate a bus from the \
overhead panel. Bus and source state are shown on the electrical synoptic.""",
    }),
    ("EMP", "Emergency Power System", {
        "Purpose": """EMP supplies the essential electrical loads when normal AC generation is lost, and keeps the flight \
control computers and the electro hydrostatic actuators powered through the change from normal to emergency power.""",
        "Description & Architecture": """A ram air turbine drives a generator and deploys into the airflow from a bay below \
the right side of the cabin. A main battery and two flight control batteries provide power until the turbine is on line \
and below the speed at which it can turn. A static inverter feeds the AC essential bus from the batteries. The emergency \
buses carry the loads needed for controlled flight and landing.""",
        "Redundancy & Reconfiguration": """The two flight control batteries each feed one flight control channel, separate \
from the main battery. The ram air turbine deploys automatically when all normal AC power is lost and can be deployed by \
hand. The ram air turbine generator also drives one of the system C electric pumps.""",
        "Interfaces": """EMP takes charging current from EPS and the loss of normal power signal from the bus power control \
units. It feeds the essential buses, FCS and the HYC electric pump. Battery state and turbine state go to CAS and REC.""",
        "Installation & Segregation": """The ram air turbine is in its own bay, zone 375, ahead of the right main gear bay. \
The three batteries are in the battery bay, zone 320, each in its own vented box. The emergency buses and the static \
inverter are in the main equipment bay, zone 310.""",
        "Operation": """EMP is not used in normal flight. The batteries are checked on the ground. When the ram air turbine \
deploys, its state and the emergency bus configuration are shown on the electrical synoptic and on the standby \
instrument.""",
    }),
    ("HYD", "Hydraulic Power System", {
        "Purpose": """HYD is what the three hydraulic systems share: the arrangement of the hydraulic bay, the priority \
valves, the indication and the ground service panel. Each of the three systems, A, B and C, is described in its own \
section.""",
        "Description & Architecture": """The three systems run at 5,000 psi and are fluid separate: no fluid passes from \
one system to another. Systems A and B each have an engine driven pump and an electric pump. System C has two electric \
pumps. Priority valves in each system close to non flight control users when pressure falls, so the flight controls keep \
pressure longest. A single hydraulic synoptic shows all three systems.""",
        "Redundancy & Reconfiguration": """No user is supplied by more than one system through a shared actuator, with the \
exception of the slat drive, whose hydraulic motor is on system A and whose second motor is electric. The flight controls \
are spread across the three systems and the electro hydrostatic actuators so that each axis keeps control with any one \
system lost.""",
        "Interfaces": """HYD takes power from EPS for the electric pumps and the pump controls, and shaft power from PPL and \
PPR. System state goes to AVI, CAS and REC.""",
        "Installation & Segregation": """The reservoirs and electric pumps of systems A and B are in the hydraulic bay, zone \
360. System C's reservoir and pumps are in the aft equipment bay, zone 370, away from the other two. The ground service \
panel is on the right side of the belly.""",
        "Operation": """The pumps are switched from the overhead panel. Quantity, pressure and temperature for each system \
are shown on the hydraulic synoptic.""",
    }),
    ("HYA", "Hydraulic System A", {
        "Purpose": """HYA powers the users on the left side of the aircraft and half the outboard surfaces: the left main \
gear and the normal brakes on the left, the outboard elevon and spoilers on the left wing, one actuator of each winglet \
rudder and the hydraulic motor of the slat drive.""",
        "Description & Architecture": """An engine driven pump on engine 1 is the main pump. An AC electric pump in the \
hydraulic bay provides demand and ground pressure. The reservoir is pressurised with bleed air. Pressure and return \
lines run from the pump down the left pylon and along the left side of the aircraft below the cabin floor.""",
        "Redundancy & Reconfiguration": """Either pump can supply system A alone at reduced flow. A fire shut off valve \
isolates the engine driven pump when the engine 1 fire handle is pulled.""",
        "Interfaces": """HYA takes shaft power from PPL and AC power from EPS. It supplies LDG, BRK, FCS and HLS. Its state \
goes to HYD.""",
        "Installation & Segregation": """The engine driven pump is in zone 510, the electric pump and reservoir in zone 360, \
and the lines in zones 520, 420, 380, 610 and 640 on routing R-3. System A runs on the left and does not cross to the \
right side of the aircraft except at the winglet rudder actuators.""",
        "Operation": """As described in HYD.""",
    }),
    ("HYB", "Hydraulic System B", {
        "Purpose": """HYB is the mirror of HYA on the right side: the right main gear and the normal brakes on the right, the \
outboard elevon and spoilers on the right wing and the second actuator of each winglet rudder.""",
        "Description & Architecture": """An engine driven pump on engine 2 and an AC electric pump in the hydraulic bay, \
with a bleed pressurised reservoir. Lines run from the pump down the right pylon and along the right side of the \
aircraft below the cabin floor.""",
        "Redundancy & Reconfiguration": """As for HYA. Either pump can supply system B alone, and a fire shut off valve \
isolates the engine driven pump when the engine 2 fire handle is pulled.""",
        "Interfaces": """HYB takes shaft power from PPR and AC power from EPS. It supplies LDG, BRK and FCS. Its state goes to \
HYD.""",
        "Installation & Segregation": """The engine driven pump is in zone 530, the electric pump and reservoir in zone 360, \
and the lines in zones 540, 420, 390, 710 and 740 on routing R-3.""",
        "Operation": """As described in HYD.""",
    }),
]
