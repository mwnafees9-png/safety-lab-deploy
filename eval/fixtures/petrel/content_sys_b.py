# -*- coding: utf-8 -*-
"""PET-SDD-0001 - Petrel BW-250 - section 5, systems 14 to 26."""

SYSTEMS_B = [
    ("HYC", "Hydraulic System C", {
        "Purpose": """HYC powers the surfaces nearest the centreline and the nose gear: one actuator on each inboard elevon, \
the centre elevon, the split drag rudders, the nose gear retraction and the nose wheel steering. It has no engine driven \
pump, so it does not depend on either engine running.""",
        "Description & Architecture": """Two AC electric pumps, one on each side of the AC system, supply system C from its \
own reservoir in the aft equipment bay. One of the two pumps can also be powered by the ram air turbine generator in EMP. \
Lines run aft through the aft pressure wall to the trailing edge and forward along the systems tunnel to the nose gear.""",
        "Redundancy & Reconfiguration": """Either pump can supply system C alone. The pump on the ram air turbine keeps \
system C pressurised when all engine and APU generation is lost. On the inboard elevons system C works beside the \
electro hydrostatic actuators described in FCS.""",
        "Interfaces": """HYC takes AC power from EPS and from EMP. It supplies FCS, LDG and NWS. Its state goes to HYD.""",
        "Installation & Segregation": """The pumps and reservoir are in zone 370. The lines run on routing R-4 through zones \
330, 410, 420 and 440. System C does not enter either pylon or either engine nacelle.""",
        "Operation": """As described in HYD. The pumps run in all phases of flight.""",
    }),
    ("LDG", "Landing Gear System", {
        "Purpose": """LDG supports the aircraft on the ground, absorbs the energy of landing and retracts the gear in flight. \
It also produces the ground and air state that many other systems use to change their behaviour between the two.""",
        "Description & Architecture": """A two wheel nose gear retracts forward into a bay below the flight deck. Two six \
wheel main gears retract inward into bays below the outer cabin bays; the wide flat centrebody gives a wide track. The \
main gears are retracted by systems A and B, one per side, and the nose gear by system C. Proximity sensors on each gear \
give gear position and weight on wheels to two landing gear control units, which compute the ground and air state.""",
        "Redundancy & Reconfiguration": """If hydraulic extension is not available, a free fall extension releases the \
uplocks mechanically and the gear falls under its own weight and the airflow. The two landing gear control units each \
compute the ground and air state from their own sensors and the receiving systems compare the two.""",
        "Interfaces": """LDG takes pressure from HYA, HYB and HYC and power from EPS. It sends the ground and air state to \
FCS, BRK, NWS, PRP, TRV, CPC and others, and gear position to AVI and CAS.""",
        "Installation & Segregation": """The nose gear is in zone 140 and the main gears in zones 380 and 390. The landing \
gear control units are in zone 130. The main gear bays are separated from the cabin above by the pressure floor.""",
        "Operation": """The crew select gear up after takeoff and gear down on approach with the gear lever. Gear position is \
shown on the engine and system display. The free fall extension is by a handle on the centre pedestal.""",
    }),
    ("BRK", "Wheels and Brakes System", {
        "Purpose": """BRK stops the aircraft on the ground. It provides normal braking with anti skid, alternate braking, \
autobrake for landing and rejected takeoff, and a parking brake.""",
        "Description & Architecture": """Each of the twelve main wheels has a carbon brake. Normal braking uses system A on \
the left gear and system B on the right, through a brake control unit with anti skid on every wheel. Alternate braking \
uses an accumulator and the other side's system, with anti skid in pairs. Autobrake applies a selected deceleration on \
landing and full braking on a rejected takeoff. The brake pedals are the rudder pedals.""",
        "Redundancy & Reconfiguration": """The brake control unit has two channels. If normal braking pressure is lost on \
one side, alternate braking takes over on that side from the other system or the accumulator. The parking brake holds \
pressure from the accumulator.""",
        "Interfaces": """BRK takes pressure from HYA and HYB, the ground and air state from LDG and wheel speed from its own \
transducers. It takes power from EPS. Brake temperatures and system state go to AVI and CAS.""",
        "Installation & Segregation": """The brakes and wheel speed transducers are on the main gears in zones 380 and 390. \
The brake lines for normal and alternate braking run down each gear leg on opposite sides of the leg. The brake control \
unit is in zone 130.""",
        "Operation": """The crew brake with the pedals, set autobrake before landing and takeoff, and set the parking brake \
at the gate. Brake temperature and autobrake state are shown on the wheel synoptic.""",
    }),
    ("NWS", "Nose Wheel Steering System", {
        "Purpose": """NWS steers the aircraft on the ground at taxi speed through the nose wheels, from the tiller and from \
the rudder pedals.""",
        "Description & Architecture": """A steering actuator on the nose gear leg turns the nose wheels, powered by system C \
and commanded by a steering control unit. The tiller gives full steering angle at low speed; the pedals give a smaller \
angle that is used on the takeoff and landing roll. A towing bypass lets a tug turn the gear without the system.""",
        "Redundancy & Reconfiguration": """The steering control unit has two channels. If steering is lost the nose wheels \
castor and the crew steer with differential braking and thrust.""",
        "Interfaces": """NWS takes pressure from HYC, the ground and air state from LDG and the tiller and pedal positions \
from the flight deck. Its state goes to CAS.""",
        "Installation & Segregation": """The actuator is on the nose gear in zone 140. The steering control unit is in zone \
130. The tillers are on the side consoles in zone 120.""",
        "Operation": """Steering is available when the nose gear is down and weight is on the wheels. The crew steer with the \
tiller on taxi and with the pedals on the runway.""",
    }),
    ("AVI", "Avionics and Displays", {
        "Purpose": """AVI hosts most of the aircraft's computing functions in two integrated modular avionics cabinets, \
carries the data networks that connect systems, and drives the flight deck displays.""",
        "Description & Architecture": """Two cabinets, 1 and 2, each hold processing modules that run partitioned \
applications: display management, flight management, thrust management, fuel quantity computation, the crew alerting \
function and system monitoring. A dual plane network, A and B, connects the cabinets to remote data concentrators across \
the aircraft. Six display units on the main panel show the primary flight, navigation, engine and system information. A \
standby instrument has its own air data and attitude sensors.""",
        "Redundancy & Reconfiguration": """Each application that matters to flight runs in both cabinets. The network has \
two planes on separate paths, and each connected system reports on both. Any display unit can show any format, and the \
formats move to the remaining units when one fails. The standby instrument does not depend on either cabinet.""",
        "Interfaces": """AVI takes data from every system on the network and power from EPS. It provides the display path for \
CAS, SUR, NAV and the system synoptics, and the flight management function for AFS.""",
        "Installation & Segregation": """Cabinet 1 is in zone 130. Cabinet 2 is in zone 130 on the opposite rack, with \
its remote units in zone 310. Network plane A follows the left side of the aircraft and plane B the right on routing R-8. \
The display units and the standby instrument are on the main panel in zone 120.""",
        "Operation": """The displays come up with power. The crew select formats and the flight plan through the display \
controls and the multifunction keyboards.""",
    }),
    ("ADR", "Air Data and Inertial System", {
        "Purpose": """ADR measures airspeed, altitude, angle of attack, sideslip, attitude, heading, rates and accelerations \
and gives them to the flight controls, the automatic flight system and the displays.""",
        "Description & Architecture": """Three air data and inertial reference units each combine an inertial reference \
with air data from their own pitot probe, static ports and angle of attack vane. The probes and vanes are on the nose of \
the centrebody: one set on the left, one on the right and one on the lower centreline. Each unit sends its data to the \
flight control computers, the avionics cabinets and the automatic flight system.""",
        "Redundancy & Reconfiguration": """The flight control computers vote the three sources and remove one that \
disagrees. With two sources left they compare the two and, if those disagree, use synthetic airspeed and angle of attack \
computed from inertial data and the aircraft model. The standby instrument has its own probe and static source.""",
        "Interfaces": """ADR takes probe heat from IPS and power from EPS and EMP. It sends data to FCS, AFS, AVI, CPC, PRP, \
SUR and REC.""",
        "Installation & Segregation": """Two units are in the forward equipment bay, zone 130, and the third in the aft \
equipment bay, zone 370. The probes and vanes are on the centrebody leading edge in zones 110 and 150, the left, right and \
lower sets separated around the nose.""",
        "Operation": """ADR aligns on the ground before the first flight of the day and runs without crew action. The crew \
can select a source for each side's displays.""",
    }),
    ("NAV", "Navigation System", {
        "Purpose": """NAV gives position, landing guidance and radio height to the flight management function, the \
automatic flight system and the displays.""",
        "Description & Architecture": """Two satellite navigation receivers, two multi mode landing receivers for \
instrument and satellite approaches, two distance measuring units, two VOR receivers and three radio altimeters. The \
flight management function in AVI blends satellite and inertial position.""",
        "Redundancy & Reconfiguration": """Each receiver type is duplicated, and the radio altimeters are triplicated. Each \
side's displays and the autopilot use their own side's receivers and can be switched to the other side.""",
        "Interfaces": """NAV takes power from EPS and sends position, deviations and radio height to AVI, AFS, SUR and FCS.""",
        "Installation & Segregation": """The receivers are in zone 130. The antennas are on the upper and lower skin of \
the forward centrebody; the radio altimeter antennas are on the belly, spaced across the centreline.""",
        "Operation": """The crew tune and select approaches through the flight management function.""",
    }),
    ("CAS", "Crew Alerting System", {
        "Purpose": """CAS collects abnormal states from every system and presents them to the crew as messages, lights and \
sounds, in an order that lets the crew see what needs attention first.""",
        "Description & Architecture": """The crew alerting function runs in both avionics cabinets. It reads monitored \
parameters from every system on the network, applies the alerting logic and inhibits, and sends messages to the engine \
and system display. Two master lights on the glareshield and an aural channel through the flight deck speakers accompany \
the messages. The takeoff configuration check is part of CAS and reads slats, trim, centre of gravity and doors.""",
        "Redundancy & Reconfiguration": """The function runs in both cabinets. If one cabinet is lost the other carries the \
whole function. The aural channel has two generators.""",
        "Interfaces": """CAS takes state from every connected system through AVI and sends messages back to AVI for display. \
It takes power from EPS.""",
        "Installation & Segregation": """The function is in the cabinets in zone 130. The master lights and speakers are in \
zone 120.""",
        "Operation": """The crew acknowledge messages and call up the associated synoptic and procedure on the display.""",
    }),
    ("SUR", "Surveillance System", {
        "Purpose": """SUR gives the crew the traffic, terrain and weather picture around the aircraft and the advisories that \
go with it.""",
        "Description & Architecture": """A weather radar in the nose, a traffic collision avoidance function, a terrain \
awareness function with its terrain database, and two transponders with extended squitter. The functions are hosted in \
an integrated surveillance unit.""",
        "Redundancy & Reconfiguration": """The two transponders are separate units and either can be selected. The \
surveillance unit has two channels.""",
        "Interfaces": """SUR takes position from NAV, air data from ADR and power from EPS. It sends the picture to AVI and \
advisories to CAS.""",
        "Installation & Segregation": """The radar antenna is in the radome, zone 110. The surveillance unit and \
transponders are in zone 130, with antennas on the upper and lower skin.""",
        "Operation": """The crew select radar modes and display ranges. Traffic and terrain advisories are given without \
crew action.""",
    }),
    ("AFS", "Automatic Flight System", {
        "Purpose": """AFS provides the autopilot, the flight director and autothrust, following the guidance panel or the \
flight management function.""",
        "Description & Architecture": """Two autopilot and flight director channels run in the flight control computers \
and send demands into the normal control laws; the autopilot does not move the surfaces directly. Autothrust demands go \
to PRP. A guidance panel on the glareshield sets modes and targets.""",
        "Redundancy & Reconfiguration": """Either channel can fly the aircraft. Both channels engage together for \
automatic landing. The autopilot disconnects when the flight control laws leave normal law.""",
        "Interfaces": """AFS takes data from ADR, NAV and AVI and sends demands to FCS and PRP. Mode and target state go to \
AVI.""",
        "Installation & Segregation": """The channels run in the flight control computers in zones 130 and 370. The \
guidance panel is in zone 120.""",
        "Operation": """The crew engage and disengage the autopilot and autothrust from the guidance panel and the side \
stick button.""",
    }),
    ("ECS", "Air Conditioning System", {
        "Purpose": """ECS supplies conditioned air to the flight deck and to the five cabin bays, cools the avionics and \
supplies the bleed air that FTI uses.""",
        "Description & Architecture": """Bleed air from each engine, or from the APU on the ground, goes to its own air \
cycle pack in an unpressurised bay below the cabin floor. The two packs feed a mixing unit that also takes recirculated \
cabin air. Distribution ducts in the cabin crown deliver air to each bay separately and to the flight deck. Trim air adds \
heat by zone. The equipment cooling fans draw air through the avionics racks.""",
        "Redundancy & Reconfiguration": """Either pack can supply the cabin alone at reduced flow. A crossbleed valve lets \
either engine or the APU feed both packs. Each bay's supply can be shut off by a smoke shut off damper at the bay \
boundary.""",
        "Interfaces": """ECS takes bleed from PPL, PPR and APU and power from EPS. It supplies CPC with the airflow it \
controls and supplies FTI with bleed. Its state goes to AVI and CAS.""",
        "Installation & Segregation": """Pack 1 is in zone 340 and pack 2 in zone 350. The bleed ducts come down the pylons \
and forward below the cabin floor on routing R-7. The mixing unit is below the floor at the centreline and the \
distribution ducts are in the cabin crown, zone 240.""",
        "Operation": """ECS runs automatically. The crew set bay temperatures and can switch off a pack or the recirculation \
fans from the overhead panel.""",
    }),
    ("CPC", "Cabin Pressure Control System", {
        "Purpose": """CPC controls the cabin altitude and the rate at which it changes, and keeps the pressure difference \
across the vessel inside its structural limits.""",
        "Description & Architecture": """Two cabin pressure controllers control two outflow valves, one forward and one \
aft, using the planned landing altitude from the flight management function. Two positive pressure safety valves and a \
negative pressure relief valve protect the structure. A manual control lets the crew drive the outflow valves directly.""",
        "Redundancy & Reconfiguration": """One controller is active and the other on standby, and they alternate each \
flight. The safety valves are pneumatic and work without electrical power. Manual control bypasses both controllers.""",
        "Interfaces": """CPC takes landing altitude from AVI, air data from ADR, the ground and air state from LDG and door \
state from DRS. It takes power from EPS. Cabin altitude and rate go to AVI and CAS.""",
        "Installation & Segregation": """Controller 1 is in zone 340 and controller 2 in zone 350. The forward outflow valve \
is in zone 340 and the aft outflow valve and the safety valves are in the aft pressure wall, zone 410.""",
        "Operation": """CPC runs automatically from the flight plan. The crew can select manual mode and drive the outflow \
valves from the overhead panel.""",
    }),
    ("OXY", "Oxygen System", {
        "Purpose": """OXY supplies breathing oxygen to the flight crew from cylinders and to the passengers and cabin crew \
from chemical generators, for use after a loss of cabin pressure, and portable oxygen for first aid and for moving about \
the cabin.""",
        "Description & Architecture": """Crew oxygen is stored in two cylinders and supplied to quick donning masks at each \
crew seat on the flight deck. Passenger oxygen comes from chemical generators above each seat row in each bay, at each \
cabin crew seat and in each lavatory; the masks drop automatically when cabin altitude passes a set value. Portable \
cylinders are stowed in each bay.""",
        "Redundancy & Reconfiguration": """The two crew cylinders feed a common manifold through check valves. The passenger \
units are each self contained, so the loss of one unit affects only its row.""",
        "Interfaces": """OXY takes the cabin altitude signal from CPC and the mask release command from the flight deck. \
Crew oxygen pressure goes to AVI and CAS.""",
        "Installation & Segregation": """The crew cylinders are in zone 130 and the crew masks in zone 120. The crew supply \
line rises to the flight deck away from the overhead electrical panel. The passenger units are in the passenger service \
units in zones 221 to 225 and in zones 210 and 230.""",
        "Operation": """The crew check mask pressure before flight. Passenger masks drop automatically or on crew command.""",
    }),
]
