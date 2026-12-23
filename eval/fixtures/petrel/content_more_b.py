# -*- coding: utf-8 -*-
"""PET-SDD-0001 Issue 2 - deeper detail for systems 20 to 38. Same structure as content_more_a."""

MORE = {
"NAV": {
    "Description & Architecture": """The satellite receivers support satellite based augmentation and give integrity \
alerts to the flight management function. The multi mode receivers provide instrument landing system, satellite landing \
system and VHF navigation deviations. The radio altimeters each have their own transmit and receive antenna pair. The \
flight management function holds the navigation database and the performance model, and computes the lateral and \
vertical path.""",
},
"CAS": {
    "Description & Architecture": """Messages are grouped in three levels on the engine and system display, with the \
level of each message set in the alerting database. Messages that would distract the crew in a critical phase are \
inhibited from takeoff power to a set height and on the final approach. Each message links to a procedure page in the \
electronic checklist on the lower display.""",
},
"SUR": {
    "Description & Architecture": """The weather radar has turbulence and windshear detection modes and an automatic \
tilt that uses the terrain database. Traffic avoidance gives traffic and resolution advisories and passes resolution \
advisories to the primary flight displays. Terrain awareness uses radio height, position and the terrain database, and \
gives look ahead alerts.""",
},
"AFS": {
    "Description & Architecture": """Lateral modes are heading, track, navigation and localizer; vertical modes are \
altitude hold, vertical speed, flight path angle, flight level change, vertical navigation and glide slope. Autothrust \
modes are speed and thrust. Automatic landing uses both channels with the three radio altimeters and the landing \
receivers, and includes flare and rollout.""",
},
"ECS": {
    "Description & Architecture": """Each pack is a three wheel air cycle machine with a primary and a secondary heat \
exchanger cooled by ram air from an inlet in the belly. A pack flow control valve at the inlet of each pack sets the flow. \
The mixing unit is below the cabin floor at the centreline and receives recirculated air drawn from the cabin crown by two \
recirculation fans through filters. Distribution ducts in the crown feed each bay and the flight deck. Trim air valves add \
hot bleed air to each duct to set the temperature of each bay. The avionics cooling fans draw air from the cabin through \
the racks in zones 130 and 310 and discharge it overboard through the forward outflow valve.""",
    "Redundancy & Reconfiguration": """The two recirculation fans each supply half the recirculation flow. The avionics \
cooling has two fans, one running and one standby, with a skin heat exchanger that allows natural flow if both stop.""",
},
"CPC": {
    "Description & Architecture": """Each controller schedules cabin altitude from the departure field elevation, the \
cruise altitude and the landing field elevation, with a maximum differential of 8.6 psi. The outflow valves are motor \
driven butterfly valves with two motors each, one per controller. Cabin altitude, rate and differential pressure are \
sensed by each controller and by a separate cabin pressure sensor read by AVI.""",
},
"OXY": {
    "Description & Architecture": """The crew system has a pressure regulator and a pressure transducer at the cylinder \
outlets, and an overboard discharge indicator for the relief valve. Each crew mask has an inflatable harness, a regulator \
with normal, 100 percent and emergency pressure settings, and smoke goggles. Each passenger unit has a generator, masks \
for its row plus spare masks, and a door that opens on an electrical release.""",
},
}

MORE.update({
"PVS": {
    "Description & Architecture": """The forward pressure wall is a flat, stiffened wall behind the radome. The aft \
pressure wall is a flat, stiffened wall carrying the penetrations of every routing that runs aft. The cabin floor is \
not a pressure boundary; the pressure boundary below the cabin is the lower skin. The air conditioning bays, the gear bays \
and the ram air turbine bay are unpressurised boxes inside the lower skin, with pressure walls of their own between them \
and the pressurised volume. Each decompression panel is held by a frangible retainer and opens into the neighbouring bay \
through a grille.""",
},
"FPR": {
    "Description & Architecture": """The engine bottles are in the aft centrebody, piped up each pylon to the nacelle, \
with a discharge head for each engine on each bottle. The cargo suppression system has two high rate bottles and two \
metered bottles, with a selector valve that directs the agent to the hold that has smoke. Each hold has four smoke \
detectors in pairs. Each lavatory has a smoke detector and a heat activated extinguisher in the waste bin.""",
},
"IPS": {
    "Description & Architecture": """The heater mats are divided into twelve segments on each wing and eight on the \
centrebody upper surface. Mats along the leading edge stagnation line run continuously when ice protection is on; the \
segments behind them are cycled so that ice sheds in small pieces. The inlet anti ice valve on each engine is spring \
loaded open, so it opens on loss of power. The windshield heat controllers regulate each windshield panel separately.""",
},
"LHP": {
    "Description & Architecture": """The current return network consists of the spar caps, the floor beams of the \
cabin, metallic raceways along the routings and bonding jumpers across every joint between composite panels. The engine \
nacelles and pylons are metallic and bonded to the network. Access panels on fuel tank walls have metallic seals and \
conductive gaskets.""",
},
"APU": {
    "Description & Architecture": """The APU has an air intake with a door on the upper surface of the tail cone and an \
exhaust at the end of the tail cone. Its electronic control regulates speed and load compressor flow, and shuts the APU \
down on fire, overspeed, low oil pressure and high exhaust temperature. It can be started in flight up to a set altitude \
on the main battery.""",
},
"COM": {
    "Description & Architecture": """VHF 1 and VHF 2 are for voice with air traffic control; VHF 3 is normally used for \
datalink. HF 1 and HF 2 share a coupler each and an antenna in the leading edge of the right winglet. Satellite \
communications uses a conformal antenna on the upper surface of the centrebody. The cockpit voice recording is taken from \
the audio management unit.""",
},
"CAB": {
    "Description & Architecture": """The galleys have ovens, chillers and water boilers on their own feeders. Potable \
water is stored in a tank below the floor in zone 330 and waste is collected in a vacuum system with its tank in the aft \
centrebody. The cabin management system also controls the reading lights, the call buttons and the cabin temperature \
selection, which it passes to ECS.""",
},
"DRS": {
    "Description & Architecture": """Each passenger door has a handle, an emergency power assist bottle for opening \
against the slide, a mode selector for armed and disarmed, and a view port. Each cargo door is opened from an external \
panel and has eight latches driven by a latch actuator and four locks driven by a lock actuator, with a vent door that \
closes only when every lock is in.""",
},
"EVC": {
    "Description & Architecture": """The slides are double lane and also serve as rafts. The floor path marking runs \
along each longitudinal aisle in the five bays and across both cross aisles. Exit signs above each door and at the ends of \
each aisle have their own batteries. The evacuation signal sounds a horn and flashes lights at each cabin crew station.""",
},
"CRG": {
    "Description & Architecture": """Each hold carries six container positions on a roller floor that runs fore and aft. \
The power drive units are controlled from a panel beside each cargo door. Each position has two forward and two aft \
restraint locks and side guides. A bulk compartment at the forward end of each hold is closed by a net.""",
},
"LGT": {
    "Description & Architecture": """Landing lights are on the nose gear leg and in the centrebody leading edge either \
side of the nose. Taxi and runway turnoff lights are on the nose gear leg. The wing and engine scan lights are on the \
upper surface either side of the flight deck. All units are LED.""",
},
"REC": {
    "Description & Architecture": """Each recorder holds at least the last 25 hours of flight data and the last 25 hours \
of audio. The forward recorder has a recorder independent power supply. The flight data acquisition function records the \
parameters required for the type and additional parameters of the flight control and fuel systems. The maintenance \
function stores fault history and sends reports by datalink.""",
},
})

EQUIP = {
"NAV": [
    ("Satellite navigation receiver", "2", "130", "DC bus 1, DC bus 2", "Flight management function"),
    ("Multi mode landing receiver", "2", "130", "DC bus 1, DC bus 2", "AFS, AVI"),
    ("Distance measuring unit", "2", "130", "DC bus 1, DC bus 2", "Flight management function"),
    ("VOR receiver", "2", "130", "DC bus 1, DC bus 2", "Flight management function"),
    ("Radio altimeter with antenna pair", "3", "130, 310", "DC bus 1, DC bus 2, DC essential", "FCS, AFS, SUR, AVI"),
],
"CAS": [
    ("Crew alerting function", "2", "130", "AVI cabinets", "Every monitored system"),
    ("Master warning and caution lights", "2 pairs", "120", "DC essential", "Crew alerting function"),
    ("Aural warning generator", "2", "130", "DC bus 1, DC essential", "Flight deck speakers"),
    ("Flight deck speaker", "2", "120", "Audio management unit", "-"),
],
"SUR": [
    ("Weather radar antenna and transceiver", "1", "110", "AC bus 1", "Surveillance unit"),
    ("Integrated surveillance unit, two channels", "1", "130", "DC bus 1, DC bus 2", "AVI, CAS"),
    ("Transponder with extended squitter", "2", "130", "DC bus 1, DC bus 2", "Surveillance unit"),
    ("Antennas, upper and lower", "4", "130, 310", "-", "Transponders"),
],
"AFS": [
    ("Autopilot and flight director channel", "2", "130, 370", "Flight control computers", "FCS control laws, PRP"),
    ("Guidance panel", "1", "120", "DC bus 1, DC bus 2", "Both channels"),
    ("Autopilot disconnect button", "2", "120", "-", "Both channels"),
],
"ECS": [
    ("Pack flow control valve", "2", "340, 350", "DC bus 1, DC bus 2", "Pack controller"),
    ("Air cycle machine with heat exchangers", "2", "340, 350", "Bleed", "Mixing unit"),
    ("Pack controller", "2", "340, 350", "DC bus 1, DC bus 2", "AVI"),
    ("Mixing unit", "1", "330", "-", "Distribution ducts"),
    ("Recirculation fan with filter", "2", "330", "AC bus 2, AC bus 3", "Mixing unit"),
    ("Trim air valve", "6", "330", "DC bus 1, DC bus 2", "Bay and flight deck ducts"),
    ("Smoke shut off damper", "5", "240", "DC essential", "Bay supply ducts"),
    ("Crossbleed valve", "1", "420", "DC essential", "Both bleed ducts, APU"),
    ("Avionics cooling fan", "2", "130", "AC bus 1, AC bus 4", "Racks in 130 and 310"),
],
"CPC": [
    ("Cabin pressure controller", "2", "340, 350", "DC bus 1, DC bus 2", "Outflow valve motors"),
    ("Outflow valve, two motors", "2", "340, 410", "Controllers", "Overboard"),
    ("Positive pressure safety valve, pneumatic", "2", "410", "-", "Overboard"),
    ("Negative pressure relief valve", "1", "410", "-", "Overboard"),
    ("Manual pressure control panel", "1", "120", "DC essential", "Outflow valve motors"),
    ("Cabin pressure sensor", "1", "130", "AVI", "AVI, CAS"),
],
"OXY": [
    ("Crew oxygen cylinder", "2", "130", "-", "Manifold"),
    ("Pressure regulator and transducer", "1", "130", "DC bus 1", "AVI"),
    ("Crew mask with smoke goggles", "3", "120", "Crew supply line", "-"),
    ("Passenger oxygen unit, chemical generator", "About 70", "221 to 225, 210, 230", "Release from CPC or flight deck", "Masks"),
    ("Portable oxygen cylinder", "10", "210, 221 to 225, 230", "-", "-"),
],
"PVS": [
    ("Forward pressure wall", "1", "110, 120", "-", "-"),
    ("Aft pressure wall with penetration groups", "1", "410", "-", "R-1 to R-8"),
    ("Bay wall", "4", "221 to 225", "-", "Upper and lower skins"),
    ("Pressure wall, cabin to cargo hold", "2", "221, 225, 250, 260", "-", "-"),
    ("Decompression panel with frangible retainer", "About 40", "Every bay wall and hold wall", "-", "Neighbouring bay"),
],
"FPR": [
    ("Continuous fire detection loop", "6", "510, 530, 450", "DC bus 1, DC bus 2", "Detection controller"),
    ("Fire detection controller", "1", "130", "DC essential", "CAS"),
    ("Engine fire bottle with two discharge heads", "2", "420", "Fire handles", "Either engine"),
    ("APU fire bottle", "1", "450", "APU fire handle", "APU bay"),
    ("Cargo suppression bottle, high rate", "2", "330", "Cargo fire panel", "Selector valve"),
    ("Cargo suppression bottle, metered", "2", "330", "Cargo fire panel", "Selector valve"),
    ("Cargo smoke detector", "8", "250, 260", "DC bus 1, DC bus 2", "Detection controller"),
    ("Engine and APU fire handle", "3", "120", "DC essential", "Bottles, shut off valves"),
    ("Lavatory smoke detector and waste bin extinguisher", "4 each", "210, 230", "DC bus 2", "CAS"),
],
"IPS": [
    ("Ice protection controller", "2", "310", "AC bus 1, AC bus 4", "Heater mat segments"),
    ("Heater mat segment, wing and slat", "24", "630, 730", "Controllers", "-"),
    ("Heater mat segment, centrebody upper surface", "8", "420", "Controllers", "-"),
    ("Inlet anti ice valve, spring loaded open", "2", "510, 530", "Engine bleed; DC bus 1, DC bus 2", "Inlet lip"),
    ("Probe heat controller", "12", "130", "AC bus 1, AC bus 4, AC essential", "Each probe and vane"),
    ("Windshield heat controller", "4", "120", "AC bus 2, AC bus 3", "Windshield panels"),
    ("Ice detector", "2", "150", "DC bus 1, DC bus 2", "Controllers, CAS"),
    ("Windshield wiper", "2", "120", "DC bus 1, DC bus 2", "-"),
],
"LHP": [
    ("Expanded metal foil in outer skin plies", "-", "All skins", "-", "Current return network"),
    ("Current return network members", "-", "All zones", "-", "Bonding straps"),
    ("Radome diverter strip", "8", "110", "-", "Forward pressure wall structure"),
    ("Bonding strap", "Several thousand", "All zones", "-", "Current return network"),
    ("Fuel tank fasteners and conductive seals", "-", "620, 720, 430", "-", "-"),
],
"APU": [
    ("APU gas turbine with load compressor", "1", "450", "Left feed", "APU generator, bleed duct"),
    ("APU electronic control", "1", "450", "Main battery, DC essential", "Overhead panel, AVI"),
    ("APU starter", "1", "450", "Main battery or DC bus", "APU gearbox"),
    ("Air intake door", "1", "450", "DC bus 2", "APU control"),
    ("APU bleed valve", "1", "450", "DC bus 2", "Crossbleed valve"),
],
"COM": [
    ("VHF radio", "3", "130", "DC essential (VHF 1), DC bus 2", "Audio management unit"),
    ("HF radio with coupler", "2", "130, 750", "AC bus 1, AC bus 4", "Audio management unit"),
    ("Satellite communications unit with conformal antenna", "1", "240", "AC bus 2", "Datalink, audio management"),
    ("Audio management unit, two channels", "1", "130", "DC essential, DC bus 2", "Headsets, speakers, CAB, REC"),
    ("Audio control panel", "3", "120", "-", "Audio management unit"),
],
"CAB": [
    ("Passenger seat", "250", "221 to 225", "Seat power from AC bus 2, AC bus 3", "-"),
    ("Galley", "4", "210, 230", "AC bus 2, AC bus 3 (galley feeders)", "Cabin management"),
    ("Lavatory", "6", "210, 230", "DC bus 2", "Vacuum waste"),
    ("Cabin management system", "1", "230", "DC bus 1, DC essential", "Attendant panels, lighting, PA"),
    ("Attendant panel", "2", "210, 230", "Cabin management", "-"),
    ("Emergency lighting unit with battery", "About 30", "210, 221 to 225, 230", "DC essential for charging", "-"),
    ("Potable water tank", "1", "330", "-", "Galleys, lavatories"),
],
"DRS": [
    ("Passenger door with power assist bottle and mode selector", "4", "210, 230", "-", "Slides (EVC)"),
    ("Cargo door with latch and lock actuators and vent door", "2", "250, 260", "AC bus 2, AC bus 3", "External panel"),
    ("Service hatch", "6", "140, 380, 390, 450", "-", "-"),
    ("Door proximity sensor sets", "2 per door", "210, 230, 250, 260", "Monitoring units", "Monitoring units"),
    ("Door monitoring unit", "2", "130", "DC bus 1, DC bus 2", "CAS, AVI, CPC"),
],
"EVC": [
    ("Double lane slide raft with inflation bottle", "4", "210, 230", "-", "Door girt bar"),
    ("Floor path marking, photoluminescent", "-", "210, 221 to 225, 230", "-", "-"),
    ("Exit sign with battery", "About 20", "210, 221 to 225, 230", "DC essential for charging", "-"),
    ("Evacuation signal horn and lights", "3", "120, 210, 230", "DC essential", "-"),
],
"CRG": [
    ("Roller floor with side guides", "2", "250, 260", "-", "-"),
    ("Power drive unit", "24", "250, 260", "AC bus 2 (left), AC bus 3 (right)", "Cargo control panel"),
    ("Restraint lock", "48", "250, 260", "-", "-"),
    ("Cargo control panel", "2", "250, 260", "AC bus 2, AC bus 3", "Power drive units"),
    ("Bulk compartment net", "2", "250, 260", "-", "-"),
],
"LGT": [
    ("Navigation light", "6", "650, 750, 450", "AC bus 1, AC bus 4", "-"),
    ("Anti collision strobe", "6", "650, 750, 450", "AC bus 1, AC bus 4", "-"),
    ("Landing light", "4", "140, 150", "AC bus 1, AC bus 4", "-"),
    ("Taxi and turnoff light", "3", "140", "AC bus 2", "LDG taxi logic"),
    ("Wing and engine scan light", "2", "120", "AC bus 2", "-"),
    ("Logo light", "2", "650, 750", "AC bus 3", "-"),
],
"REC": [
    ("Combined voice and data recorder, forward, with independent power supply", "1", "130", "DC essential", "Data acquisition, audio"),
    ("Combined voice and data recorder, aft", "1", "450", "DC bus 2", "Data acquisition, audio"),
    ("Underwater locator beacon", "2", "130, 450", "Own battery", "-"),
    ("Flight data acquisition function", "2", "130", "AVI cabinets", "Every system"),
    ("Central maintenance function", "1", "130", "AVI cabinet 1", "Datalink, line maintenance"),
],
}
