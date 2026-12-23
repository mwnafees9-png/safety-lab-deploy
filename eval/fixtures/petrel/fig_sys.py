# -*- coding: utf-8 -*-
"""Section 6 system schematics for PET-SDD-0001 Issue 2 - unit level.

Spec-driven, as in the sibling fixtures, but at unit level: every pump, valve, bus,
computer and actuator the equipment list names, with the zone it sits in and the
bus or system that supplies it. A schematic is boxes on a grid, typed links, and
optional group frames for a side, a zone or a channel.

Links route horizontally out of the source, vertically in the gap between columns,
and horizontally into the target, so lines run in the gaps and do not pass under
boxes. A link may instead go vertical first ("v") for boxes in the same column.
"""
from reportlab.graphics.shapes import Drawing, Rect, Line, PolyLine, Circle
from reportlab.lib import colors
from fig_core import txt, frame_title, INK, LABEL, _bounds_ok
from reportlab.pdfbase.pdfmetrics import stringWidth


def _fit(s, size, w, bold=False):
    f = 'Helvetica-Bold' if bold else 'Helvetica'
    while size > 3.4 and stringWidth(s, f, size) > w - 3:
        size -= 0.2
    return size

KIND = {
    "ac":     (colors.HexColor("#b3272d"), 1.2,  None,       "AC power"),
    "dc":     (colors.HexColor("#2b6cb0"), 0.9,  None,       "DC power"),
    "hv":     (colors.HexColor("#7f1d1d"), 1.4,  None,       "270 V DC"),
    "hyd":    (colors.HexColor("#1f9e8f"), 1.3,  None,       "Hydraulic pressure"),
    "ret":    (colors.HexColor("#1f9e8f"), 0.8,  [2.5, 1.5], "Hydraulic return"),
    "fuel":   (colors.HexColor("#d2691e"), 1.3,  None,       "Fuel"),
    "air":    (colors.HexColor("#a16207"), 1.2,  [3, 1.5],   "Bleed or conditioned air"),
    "ox":     (colors.HexColor("#0e7490"), 1.0,  [1.2, 1.2], "Oxygen"),
    "mech":   (colors.HexColor("#1d2b3a"), 1.2,  None,       "Mechanical"),
    "sig":    (colors.HexColor("#7b8794"), 0.7,  [2.2, 1.8], "Signal / data"),
    "net":    (colors.HexColor("#6b21a8"), 0.9,  [4, 1.5],   "Avionics network"),
    "struct": (colors.HexColor("#4a5568"), 1.3,  [4, 2],     "Structural / interlock"),
}
BOX_FILL = {
    "unit": (colors.HexColor("#ffffff"), colors.HexColor("#1d2b3a")),
    "res":  (colors.HexColor("#eef4f8"), colors.HexColor("#2b6cb0")),
    "zone": (colors.HexColor("#f7f4fb"), colors.HexColor("#7d5ba6")),
    "ext":  (colors.HexColor("#f6f7f9"), colors.HexColor("#9aa8b6")),
    "crew": (colors.HexColor("#fdf6ec"), colors.HexColor("#c8a02c")),
}
PAD_L, PAD_R, PAD_T, PAD_B = 12, 12, 30, 40
ZONE_C = colors.HexColor("#7d5ba6")


class Sch:
    ROW_H = 44

    def __init__(self, code, name, cols, boxes, links, note, groups=(), w=470):
        self.code, self.name, self.cols = code, name, cols
        self.rows = max(b[1] for b in boxes.values()) + 1
        self.boxes, self.links, self.note, self.groups, self.w = boxes, links, note, groups, w
        self.h = PAD_T + PAD_B + self.rows * self.ROW_H
        for l in links:
            a, b, k = l[0], l[1], l[2]
            if a not in boxes or b not in boxes or k not in KIND:
                raise SystemExit("schematic %s: bad link %s-%s (%s)" % (code, a, b, k))
        for bid, bx in boxes.items():
            if bx[0] + bx[6] > cols:
                raise SystemExit("schematic %s: box %s runs off the grid" % (code, bid))

    def _gw(self):
        return (self.w - PAD_L - PAD_R) / self.cols

    def _cell(self, col, row, span=1):
        gw = self._gw()
        gh = self.ROW_H
        x = PAD_L + col * gw + gw * .09
        y = PAD_B + (self.rows - 1 - row) * gh + gh * .14
        return x, y, gw * span - gw * .18, gh * .72

    def draw(self):
        d = Drawing(self.w, self.h)
        d.add(Rect(0, 0, self.w, self.h, fillColor=colors.HexColor("#fbfcfd"),
                   strokeColor=colors.HexColor("#dfe4ea"), strokeWidth=.5))
        frame_title(d, self.w, "%s Schematic (%s)" % (self.name, self.code))
        gw = self._gw()
        # group frames behind everything
        for label, c0, r0, c1, r1 in self.groups:
            x0 = PAD_L + c0 * gw + gw * .03
            x1 = PAD_L + (c1 + 1) * gw - gw * .03
            ytop = PAD_B + (self.rows - r0) * self.ROW_H - 2
            ybot = PAD_B + (self.rows - 1 - r1) * self.ROW_H + 3
            d.add(Rect(x0, ybot, x1 - x0, ytop - ybot, fillColor=colors.HexColor("#f3f0f8"),
                       strokeColor=ZONE_C, strokeWidth=.45, strokeDashArray=[3, 2], rx=3, ry=3))
            txt(d, x0 + 3, ybot + 2.2, label, 4.4, ZONE_C, bold=True)
        geo = {bid: self._cell(b[0], b[1], b[6]) for bid, b in self.boxes.items()}
        gapuse = {}
        for i, l in enumerate(self.links):
            a, b, kind = l[0], l[1], l[2]
            mode = l[3] if len(l) > 3 else ""
            col, wdt, dash, _ = KIND[kind]
            ax, ay, aw, ah = geo[a]
            bx, by, bw, bh = geo[b]
            acx, acy, bcx, bcy = ax + aw / 2, ay + ah / 2, bx + bw / 2, by + bh / 2
            if mode == "v" or (abs(acx - bcx) < 1 and abs(acy - bcy) >= 1):
                xm = max(ax, bx) + (min(ax + aw, bx + bw) - max(ax, bx)) / 2 if (bx < ax + aw and ax < bx + bw) else acx
                pts = [xm, ay + ah if bcy > acy else ay, xm, by if bcy > acy else by + bh]
            elif abs(acy - bcy) < 1:
                pts = [ax + aw if bcx > acx else ax, acy, bx if bcx > acx else bx + bw, acy]
            else:
                right = bcx > acx
                x0 = ax + aw if right else ax
                x1 = bx if right else bx + bw
                # vertical leg in the gap next to the target, spread so legs do not sit on each other
                key = (round(x1), right)
                n = gapuse.get(key, 0)
                gapuse[key] = n + 1
                gap = gw * .18
                xm = (x1 - gap * (.25 + .18 * (n % 4))) if right else (x1 + gap * (.25 + .18 * (n % 4)))
                if (right and xm < x0) or ((not right) and xm > x0):
                    xm = (x0 + x1) / 2
                pts = [x0, acy, xm, acy, xm, bcy, x1, bcy]
            d.add(PolyLine(pts, strokeColor=col, strokeWidth=wdt, strokeDashArray=dash))
        for bid, (c, r, label, sub, style, zone, span) in self.boxes.items():
            x, y, w, h = geo[bid]
            fill, stroke = BOX_FILL[style]
            d.add(Rect(x, y, w, h, fillColor=fill, strokeColor=stroke, strokeWidth=.7, rx=1.5, ry=1.5))
            lines = sub.split("|") if sub else []
            top = y + h - 8.5 if lines else y + h / 2 - 2
            txt(d, x + w / 2, top, label, _fit(label, 4.9, w, True), INK, anchor="middle", bold=True)
            for k, s in enumerate(lines[:2]):
                txt(d, x + w / 2, top - 7.2 - k * 6.2, s, _fit(s, 4.1, w), LABEL, anchor="middle")
            if zone:
                tw = 3 + len(zone) * 2.3
                d.add(Rect(x + w - tw - 1, y + h - 1, tw, 6.2, fillColor=colors.HexColor("#ffffff"),
                           strokeColor=ZONE_C, strokeWidth=.35, rx=1, ry=1))
                txt(d, x + w - tw / 2 - 1, y + h + 0.6, zone, 3.9, ZONE_C, anchor="middle", bold=True)
        used, seen = [], set()
        for l in self.links:
            if l[2] not in seen:
                seen.add(l[2])
                used.append(l[2])
        lx, ly = PAD_L, 22
        for k in used:
            colr, wdt, dash, name = KIND[k]
            if lx + 18 + len(name) * 2.3 > self.w - PAD_R:
                lx, ly = PAD_L, ly - 8
            d.add(Line(lx, ly + 2, lx + 11, ly + 2, strokeColor=colr, strokeWidth=wdt, strokeDashArray=dash))
            txt(d, lx + 14, ly + .2, name, 4.4, LABEL)
            lx += 20 + len(name) * 2.3
        d.add(Rect(lx + 2, ly, 9, 5.5, fillColor=colors.HexColor("#ffffff"), strokeColor=ZONE_C, strokeWidth=.35))
        txt(d, lx + 15, ly + .2, "Zone of the unit", 4.4, LABEL)
        txt(d, PAD_L, 6.5, self.note, 4.5, colors.HexColor("#5b6b7d"))
        _bounds_ok(d, "6-x " + self.code)
        return d


def B(c, r, label, sub=None, st="unit", zone=None, span=1):
    return (c, r, label, sub, st, zone, span)


X = lambda c, r, label, sub=None, span=1: B(c, r, label, sub, "ext", None, span)

SCHEMATICS = {}


def S(code, name, cols, boxes, links, note, groups=()):
    SCHEMATICS[code] = Sch(code, name, cols, boxes, links, note, groups)


# ---------------------------------------------------------------- 1 FCS
S("FCS", "Flight Control System", 6, {
    "ssc": B(0, 0, "SIDE STICK, CAPT", "priority button", "crew", "120"),
    "ssf": B(0, 1, "SIDE STICK, F/O", "priority button", "crew", "120"),
    "ped": B(0, 2, "RUDDER PEDALS", "one assembly", "crew", "120"),
    "adr": X(0, 4, "ADR 1, 2, 3", "air data, inertial"),
    "afs": X(0, 5, "AFS", "autopilot demands"),
    "fue": X(0, 6, "FUE", "centre of gravity"),
    "p1":  B(1, 0, "PRIMARY FCC 1", "command + monitor", zone="130"),
    "p2":  B(1, 1, "PRIMARY FCC 2", "command + monitor", zone="130"),
    "p3":  B(1, 2, "PRIMARY FCC 3", "command + monitor", zone="370"),
    "bk":  B(1, 4, "BACKUP FCC", "dissimilar|backup law", zone="370"),
    "dc":  X(1, 6, "DC 1, DC 2, DC ESS", "EPS"),
    "fb":  X(1, 5, "FC BATTERIES 1, 2", "EMP"),
    "acea": B(2, 1, "ACE CHANNEL A", "routing R-1, crown", zone="130"),
    "aceb": B(2, 4, "ACE CHANNEL B", "routing R-2, tunnel", zone="370"),
    "ibh": B(3, 0, "INBOARD ELEVON L/R", "hydraulic actuators", zone="440"),
    "ibe": B(3, 1, "INBOARD ELEVON L/R", "electro hydrostatic", zone="440"),
    "cen": B(3, 2, "CENTRE ELEVON", "two actuators", zone="440"),
    "obl": B(3, 3, "OUTBOARD ELEVON L", "two actuators", zone="640"),
    "obr": B(3, 4, "OUTBOARD ELEVON R", "two actuators", zone="740"),
    "spl": B(3, 5, "SPOILERS L/R", "two each side", zone="640/740"),
    "rud": B(3, 6, "WINGLET RUDDERS", "two actuators each", zone="650/750"),
    "drg": B(4, 5, "SPLIT DRAG RUDDERS", "one actuator each", zone="640/740"),
    "hyc": X(5, 0, "HYC", "inboard, centre, drag"),
    "ehp": X(5, 1, "270 V DC CONVERTERS", "from AC 2, AC 4"),
    "hya": X(5, 3, "HYA", "left side, rudders"),
    "hyb": X(5, 4, "HYB", "right side, rudders"),
    "pro": X(2, 5, "PRP", "pitch compensation"),
    "avi": X(0, 3, "AVI, CAS", "positions, laws"),
}, [("ssc", "p1", "sig"), ("ssf", "p2", "sig"), ("ped", "p3", "sig"), ("adr", "bk", "sig"), ("afs", "bk", "sig"),
    ("fue", "p3", "sig"),
    ("p1", "acea", "sig"), ("p2", "acea", "sig"), ("p3", "aceb", "sig"), ("bk", "aceb", "sig"), ("fb", "aceb", "dc"),
    ("dc", "fb", "dc", "v"),
    ("acea", "ibh", "sig"), ("acea", "ibe", "sig"), ("acea", "obl", "sig"), ("acea", "cen", "sig"),
    ("aceb", "obr", "sig"), ("aceb", "spl", "sig"), ("aceb", "rud", "sig"), ("aceb", "drg", "sig"),
    ("hyc", "ibh", "hyd"), ("ehp", "ibe", "hv"), ("hya", "obl", "hyd"), ("hyb", "obr", "hyd"), ("hyc", "cen", "hyd"),
    ("bk", "pro", "sig"), ("p3", "avi", "sig")],
 "Each two-actuator surface has one actuator on each ACE channel. Channel A runs in the cabin crown and channel B in the systems tunnel.",
 [("FLIGHT DECK", 0, 0, 0, 2), ("TRAILING EDGE", 3, 0, 4, 6)])

# ---------------------------------------------------------------- 2 HLS
S("HLS", "High Lift System", 6, {
    "lev": B(0, 1, "SLAT LEVER", "four positions", "crew", "120"),
    "adr": X(0, 2, "ADR", "airspeed"),
    "ldg": X(0, 3, "LDG", "ground / air"),
    "sc1": B(1, 0, "SLAT COMPUTER 1", "DC 1", zone="130"),
    "sc2": B(1, 2, "SLAT COMPUTER 2", "DC 2", zone="130"),
    "hsi": B(1, 3, "HIGH SPEED INHIBIT", "separate unit|DC ESS", zone="130"),
    "pdu": B(2, 1, "POWER DRIVE UNIT", "differential", zone="330"),
    "em":  B(2, 0, "ELECTRIC MOTOR", "AC bus 2", zone="330"),
    "hm":  B(2, 2, "HYDRAULIC MOTOR", "HYA", zone="330"),
    "tsl": B(3, 0, "TORQUE SHAFT L", "angle gearboxes", zone="630"),
    "tsr": B(3, 2, "TORQUE SHAFT R", "angle gearboxes", zone="730"),
    "ral": B(4, 0, "12 ROTARY ACTS L", "torque limiters", zone="630"),
    "rar": B(4, 2, "12 ROTARY ACTS R", "torque limiters", zone="730"),
    "sll": B(5, 0, "SLATS 1 TO 6 L", None, zone="630"),
    "slr": B(5, 2, "SLATS 1 TO 6 R", None, zone="730"),
    "wtl": B(4, 1, "TIP BRAKE L", "DC ESS", zone="630"),
    "wtr": B(4, 3, "TIP BRAKE R", "DC ESS", zone="730"),
    "psl": B(5, 1, "POSITION SENSORS L", "root and tip", zone="630"),
    "psr": B(5, 3, "POSITION SENSORS R", "root and tip", zone="730"),
    "fcs": X(3, 3, "FCS, AVI, CAS", "slat position"),
}, [("lev", "sc1", "sig"), ("lev", "sc2", "sig"), ("adr", "hsi", "sig"), ("ldg", "sc2", "sig"), ("hsi", "sc2", "sig", "v"),
    ("sc1", "em", "sig"), ("sc2", "hm", "sig"), ("em", "pdu", "mech", "v"), ("hm", "pdu", "mech", "v"),
    ("pdu", "tsl", "mech"), ("pdu", "tsr", "mech"), ("tsl", "ral", "mech"), ("tsr", "rar", "mech"),
    ("ral", "sll", "mech"), ("rar", "slr", "mech"), ("sc1", "wtl", "sig"), ("sc2", "wtr", "sig"),
    ("psl", "sc1", "sig"), ("psr", "sc2", "sig"), ("sc2", "fcs", "sig")],
 "One drive unit with two motors summed in a differential drives both wings. A wing disagreement stops the drive and sets both tip brakes.",
 [("LEFT WING", 3, 0, 5, 1), ("RIGHT WING", 3, 2, 5, 3)])

# ---------------------------------------------------------------- 3 PRP
S("PRP", "Propulsion", 6, {
    "tl1": B(0, 0, "THRUST LEVER 1", "two sensors|A/T disconnect", "crew", "120"),
    "tl2": B(0, 2, "THRUST LEVER 2", "two sensors|A/T disconnect", "crew", "120"),
    "afs": X(0, 4, "AFS", "autothrust mode"),
    "adr": X(0, 5, "ADR", "air data"),
    "tm1": B(1, 3, "THRUST MGMT 1", "cabinet 1", zone="130"),
    "tm2": B(1, 4, "THRUST MGMT 2", "cabinet 2", zone="130"),
    "e1a": B(2, 0, "ENGINE CONTROL 1A", "channel A", zone="510"),
    "e1b": B(2, 1, "ENGINE CONTROL 1B", "channel B", zone="510"),
    "e2a": B(2, 2, "ENGINE CONTROL 2A", "channel A", zone="530"),
    "e2b": B(2, 3, "ENGINE CONTROL 2B", "channel B", zone="530"),
    "eng1": X(3, 0, "ENGINE 1", "PPL"),
    "eng2": X(3, 2, "ENGINE 2", "PPR"),
    "tpc": B(3, 4, "THRUST PITCH COMP", "in FCC 1, 2, 3", zone="130/370"),
    "fcs": X(4, 4, "FCS", "elevon feed forward"),
    "fue": X(2, 5, "FUE", "centre of gravity"),
    "vib": B(4, 1, "VIBRATION MONITOR", "both engines", zone="130"),
    "avi": X(5, 1, "AVI, CAS, REC", "engine display"),
}, [("tl1", "e1a", "sig"), ("tl1", "e1b", "sig"), ("tl2", "e2a", "sig"), ("tl2", "e2b", "sig"),
    ("afs", "tm1", "sig"), ("afs", "tm2", "sig"), ("adr", "tm2", "sig"), ("tm1", "e1b", "sig"), ("tm1", "e2b", "sig", "v"),
    ("e1a", "eng1", "sig"), ("e2a", "eng2", "sig"), ("tm2", "tpc", "sig"), ("fue", "tpc", "sig"), ("tpc", "fcs", "sig"),
    ("eng1", "vib", "sig"), ("eng2", "vib", "sig"), ("vib", "avi", "sig")],
 "Each lever has one sensor to each channel of its own engine control. The thrust line is above the centre of gravity, so thrust is fed forward to FCS.",
 [("ENGINE 1", 2, 0, 2, 1), ("ENGINE 2", 2, 2, 2, 3)])

# ---------------------------------------------------------------- 4/5 PPL, PPR


def _pp(code, name, n, zn, zp, feed, gens, pump, pack, bus):
    S(code, name, 6, {
        "tl":  X(0, 0, "THRUST LEVER %d" % n, "PRP"),
        "fh":  X(0, 1, "FIRE HANDLE %d" % n, "FPR"),
        "ec":  B(1, 0, "ENGINE CONTROL", "channels A and B", zone=zn),
        "pma": B(1, 1, "PM ALTERNATOR", "powers the control", zone=zn),
        "dcs": X(0, 2, bus, "start only"),
        "fd":  X(0, 4, feed, "FUE, via pylon %s" % zp),
        "lpv": X(1, 4, "LP SHUT OFF VALVE", "FUE, zone 420"),
        "fmu": B(2, 4, "FUEL METERING UNIT", None, zone=zn),
        "foc": B(2, 3, "FUEL / OIL COOLER", None, zone=zn),
        "eng": B(3, 2, "ENGINE %d" % n, "two spool turbofan", zone=zn),
        "ign": B(2, 2, "IGNITION", "two exciters|two plugs", zone=zn),
        "st":  B(2, 1, "AIR TURBINE STARTER", "APU or crossbleed", zone=zn),
        "oil": B(3, 4, "OIL SYSTEM", "tank, pump, filter", zone=zn),
        "agb": B(4, 2, "ACCESSORY GEARBOX", None, zone=zn),
        "g1":  X(5, 0, gens[0], "EPS"),
        "g2":  X(5, 1, gens[1], "EPS"),
        "edp": X(5, 2, pump, "engine driven pump"),
        "prv": B(4, 4, "BLEED PRV", "IP / HP stages", zone=zp),
        "pcl": B(5, 4, "PRECOOLER", "top of pylon", zone=zp),
        "pk":  X(5, 5, pack, "ECS, FTI"),
        "inl": X(4, 5, "INLET ANTI ICE", "IPS"),
    }, [("tl", "ec", "sig"), ("pma", "ec", "dc", "v"), ("dcs", "pma", "dc"), ("ec", "fmu", "sig"),
        ("fd", "lpv", "fuel"), ("lpv", "fmu", "fuel"), ("fmu", "foc", "fuel", "v"), ("foc", "eng", "fuel"),
        ("fh", "st", "sig"), ("st", "agb", "mech"), ("ign", "eng", "sig"), ("eng", "agb", "mech"), ("agb", "oil", "mech"),
        ("agb", "g1", "mech"), ("agb", "g2", "mech"), ("agb", "edp", "mech"), ("eng", "prv", "air"), ("prv", "pcl", "air"),
        ("pcl", "pk", "air", "v"), ("prv", "inl", "air", "v")],
     "Everything here belongs to engine %d alone. It shares only the crossfeed and the APU bleed for starting with the other engine." % n,
     [("NACELLE %s" % zn, 1, 0, 4, 4)])


_pp("PPL", "Left Powerplant", 1, "510", "520", "LEFT FEED", ("GENERATOR 1A", "GENERATOR 1B"), "HYA EDP", "PACK 1", "DC BUS 1")
_pp("PPR", "Right Powerplant", 2, "530", "540", "RIGHT FEED", ("GENERATOR 2A", "GENERATOR 2B"), "HYB EDP", "PACK 2", "DC BUS 2")

# ---------------------------------------------------------------- 6 TRV
S("TRV", "Thrust Reverser System", 6, {
    "rl":  B(0, 0, "REVERSE LEVER", "switches", "crew", "120"),
    "tl":  B(0, 1, "THRUST LEVER", "idle interlock", "crew", "120"),
    "ec":  X(0, 2, "ENGINE CONTROL", "PPL / PPR"),
    "ldg": X(0, 3, "LDG", "ground signal"),
    "ac":  X(1, 4, "AC BUS 1 / AC BUS 4", "EPS"),
    "dc":  X(0, 4, "DC BUS 1 / DC BUS 2", "EPS"),
    "l1":  B(2, 0, "ACTUATOR LOCK 1", "integral", zone="510/530"),
    "l2":  B(2, 1, "ACTUATOR LOCK 2", "integral", zone="510/530"),
    "l3":  B(2, 3, "SLEEVE TRACK LOCK", "solenoid", zone="510/530"),
    "du":  B(2, 2, "DRIVE UNIT", "electromechanical", zone="510/530"),
    "a1":  B(3, 0, "SLEEVE ACTUATOR 1", None, zone="510/530"),
    "a2":  B(3, 1, "SLEEVE ACTUATOR 2", None, zone="510/530"),
    "slv": B(4, 1, "TRANSLATING SLEEVE", "fan flow reverser", zone="510/530", span=1),
    "ps":  B(4, 3, "POSITION SENSORS", "one per actuator", zone="510/530"),
    "avi": X(5, 3, "AVI, CAS", "sleeve state"),
}, [("rl", "l1", "sig"), ("ec", "l2", "sig"), ("ldg", "l3", "sig"), ("tl", "rl", "struct", "v"), ("ec", "du", "sig"),
    ("ac", "du", "ac"), ("dc", "l3", "dc"), ("l1", "a1", "struct"), ("l2", "a2", "struct"), ("du", "a1", "mech"),
    ("du", "a2", "mech"), ("a1", "slv", "mech"), ("a2", "slv", "mech"), ("l3", "slv", "struct"), ("slv", "ps", "sig", "v"),
    ("ps", "avi", "sig")],
 "Shown for one engine; the other is identical. Each of the three locks is released by a signal from a different source.",
 [("NACELLE", 2, 0, 4, 3)])

# ---------------------------------------------------------------- 7 FUE
S("FUE", "Fuel System", 6, {
    "srl": B(0, 0, "SURGE TANK L", "vent, arrestor", zone="620"),
    "otl": B(0, 1, "OUTER TANK L", None, zone="620"),
    "itl": B(1, 1, "INNER TANK L", "jet pumps", zone="620"),
    "ccl": B(2, 1, "COLLECTOR CELL L", "boost pumps 1, 2", zone="620"),
    "srr": B(0, 6, "SURGE TANK R", "vent, arrestor", zone="720"),
    "otr": B(0, 5, "OUTER TANK R", None, zone="720"),
    "itr": B(1, 5, "INNER TANK R", "jet pumps", zone="720"),
    "ccr": B(2, 5, "COLLECTOR CELL R", "boost pumps 3, 4", zone="720"),
    "lp1": B(3, 1, "LP VALVE 1", "fire handle 1", zone="420"),
    "lp2": B(3, 5, "LP VALVE 2", "fire handle 2", zone="420"),
    "xf":  B(3, 3, "CROSSFEED VALVE", "DC ESS", zone="420"),
    "e1":  X(4, 1, "ENGINE 1", "via pylon 520"),
    "e2":  X(4, 5, "ENGINE 2", "via pylon 540"),
    "apu": X(5, 1, "APU", "from left feed"),
    "tt":  B(1, 3, "AFT TRIM TANK", "gauged", zone="430"),
    "tp":  B(2, 3, "TRANSFER PUMPS 1, 2", "AC 2, AC 3", zone="430"),
    "cgv": B(2, 2, "CG CONTROL VALVE", None, zone="430"),
    "gtv": B(1, 2, "GRAVITY TRANSFER", "trim to left inner", zone="430"),
    "fqp": B(4, 3, "FUEL QUANTITY", "two channels|CG computation", zone="130"),
    "fcs": X(5, 3, "FCS", "trim demand"),
    "rfp": B(1, 6, "REFUEL POINT", "and panel", zone="710"),
    "jl":  B(1, 0, "JETTISON VALVE L", "wing tip", zone="620"),
    "jr":  B(2, 6, "JETTISON VALVE R", "wing tip", zone="720"),
    "avi": X(5, 4, "AVI, CAS", "fuel synoptic"),
}, [("srl", "otl", "fuel", "v"), ("otl", "itl", "fuel"), ("itl", "ccl", "fuel"), ("ccl", "lp1", "fuel"), ("lp1", "e1", "fuel"),
    ("srr", "otr", "fuel", "v"), ("otr", "itr", "fuel"), ("itr", "ccr", "fuel"), ("ccr", "lp2", "fuel"), ("lp2", "e2", "fuel"),
    ("lp1", "xf", "fuel", "v"), ("lp2", "xf", "fuel", "v"), ("e1", "apu", "fuel"), ("tt", "tp", "fuel"), ("tp", "cgv", "fuel", "v"),
    ("cgv", "ccl", "fuel", "v"), ("tt", "gtv", "fuel", "v"), ("gtv", "itl", "fuel", "v"), ("fqp", "fcs", "sig"),
    ("fcs", "avi", "sig", "v"), ("fqp", "tp", "sig"), ("itl", "jl", "fuel", "v"), ("rfp", "itr", "fuel", "v"),
    ("ccr", "jr", "fuel", "v")],
 "There is no centre tank. Trim transfer between the wings and the aft trim tank holds the centre of gravity.",
 [("LEFT WING", 0, 0, 2, 1), ("RIGHT WING", 0, 5, 2, 6), ("AFT CENTREBODY", 1, 2, 3, 3)])

# ---------------------------------------------------------------- 8 FTI
S("FTI", "Fuel Tank Inerting System", 6, {
    "bl":  X(0, 1, "BLEED AIR", "from ECS"),
    "ram": X(0, 0, "RAM AIR", "cooling"),
    "hx":  B(1, 1, "HEAT EXCHANGER", "temp control valve", zone="620"),
    "flt": B(2, 1, "FILTER, OZONE CONV", None, zone="620"),
    "asm": B(3, 1, "AIR SEPARATION", "membrane bundle", zone="620"),
    "oea": B(3, 0, "OEA OVERBOARD", "lower skin", zone="620"),
    "fcv": B(4, 1, "FLOW CONTROL VALVE", "high / med / low", zone="620"),
    "o2":  B(4, 2, "OXYGEN SENSOR", "DC bus 1", zone="620"),
    "cas": X(5, 2, "CAS, REC", None),
    "man": B(5, 1, "MANIFOLD", "check valves", zone="620/720"),
    "tl":  X(4, 3, "LEFT TANKS", "inner, outer, surge"),
    "tr":  X(5, 3, "RIGHT TANKS", "inner, outer, surge"),
    "tt":  X(5, 4, "AFT TRIM TANK", "zone 430"),
}, [("bl", "hx", "air"), ("ram", "hx", "air"), ("hx", "flt", "air"), ("flt", "asm", "air"), ("asm", "oea", "air", "v"),
    ("asm", "fcv", "air"), ("fcv", "man", "air"), ("o2", "cas", "sig"), ("fcv", "o2", "sig", "v"),
    ("man", "tl", "air"), ("man", "tr", "air", "v"), ("tr", "tt", "air", "v")],
 "One module, one manifold, every tank. Check valves at each tank inlet keep fuel vapour out of the manifold.")

# ---------------------------------------------------------------- 9 EPS
S("EPS", "Electrical Power System", 6, {
    "g1a": B(0, 0, "GEN 1A", "engine 1", zone="510"), "g1b": B(0, 1, "GEN 1B", "engine 1", zone="510"),
    "apg": B(0, 3, "APU GENERATOR", None, zone="450"), "ext": B(0, 4, "EXTERNAL POWER", "receptacle", zone="140"),
    "g2a": B(0, 5, "GEN 2A", "engine 2", zone="530"), "g2b": B(0, 6, "GEN 2B", "engine 2", zone="530"),
    "gcu": B(1, 3, "GEN CONTROL UNITS", "five, one per gen", zone="310"),
    "ac1": B(1, 0, "AC BUS 1", None, "res", "310"), "ac2": B(1, 1, "AC BUS 2", None, "res", "310"),
    "ac3": B(1, 5, "AC BUS 3", None, "res", "310"), "ac4": B(1, 6, "AC BUS 4", None, "res", "310"),
    "tie": B(2, 3, "BUS TIE", "left / right", "res", "310"),
    "bpc": B(2, 4, "BUS POWER CONTROL", "two units", zone="310"),
    "ace": B(2, 2, "AC ESSENTIAL", "from AC 1 or AC 3", "res", "310"),
    "tr":  B(3, 3, "TRANSFORMER RECT.", "four", zone="310"),
    "dc1": B(4, 1, "DC BUS 1", None, "res", "310"), "dc2": B(4, 5, "DC BUS 2", None, "res", "310"),
    "dce": B(4, 2, "DC ESSENTIAL", None, "res", "310"), "dcs": B(4, 4, "DC SERVICES", "ground service", "res", "310"),
    "ehl": B(3, 0, "270 V CONVERTER L", "from AC 2", zone="370"), "ehr": B(3, 6, "270 V CONVERTER R", "from AC 4", zone="370"),
    "eha": X(4, 0, "INBOARD ELEVON EHAs", "FCS"), "ehb": X(4, 6, "INBOARD ELEVON EHAs", "FCS"),
    "emp": X(5, 2, "EMP", "takes over essentials"),
    "use": X(5, 4, "USERS", "shed in three stages"),
}, [("g1a", "ac1", "ac"), ("g1b", "ac2", "ac"), ("g2a", "ac3", "ac"), ("g2b", "ac4", "ac"), ("apg", "gcu", "ac"),
    ("ext", "bpc", "ac"), ("gcu", "tie", "ac"), ("ac1", "ace", "ac"), ("ac3", "ace", "ac"), ("ac2", "tie", "ac"),
    ("ac4", "tie", "ac"), ("tie", "tr", "ac"), ("bpc", "tie", "sig", "v"), ("tr", "dc1", "dc"), ("tr", "dc2", "dc"),
    ("tr", "dce", "dc"), ("tr", "dcs", "dc"), ("ac2", "ehl", "ac"), ("ac4", "ehr", "ac"), ("ehl", "eha", "hv"),
    ("ehr", "ehb", "hv"), ("dce", "emp", "dc"), ("dcs", "use", "dc")],
 "Left side AC 1 and 2 from engine 1, right side AC 3 and 4 from engine 2. The tie lets one engine or the APU feed both sides.",
 [("LEFT SIDE", 0, 0, 1, 1), ("RIGHT SIDE", 0, 5, 1, 6), ("MAIN EQUIPMENT BAY 310", 1, 2, 4, 5)])

# ---------------------------------------------------------------- 10 EMP
S("EMP", "Emergency Power System", 6, {
    "bpc": X(0, 0, "BUS POWER CONTROL", "loss of AC signal"),
    "hdl": B(0, 1, "RAT HANDLE", "overhead panel", "crew", "120"),
    "dpl": B(1, 0, "DEPLOYMENT ACT.", "spring, lock", zone="375"),
    "rat": B(2, 0, "RAM AIR TURBINE", "variable pitch", zone="375"),
    "rg":  B(3, 0, "RAT GENERATOR", None, zone="375"),
    "ace": B(4, 0, "AC ESSENTIAL BUS", None, "res", "310"),
    "hyc": X(5, 0, "HYC PUMP 2", "HYC"),
    "use": X(5, 1, "ESSENTIAL AC LOADS", "probe heat, radios"),
    "mb":  B(1, 2, "MAIN BATTERY", "NiCd, charger", zone="320"),
    "inv": B(3, 2, "STATIC INVERTER", None, zone="310"),
    "dce": B(4, 3, "DC ESSENTIAL BUS", None, "res", "310"),
    "apu": X(5, 3, "APU START", "APU"),
    "fb1": B(1, 4, "FC BATTERY 1", "Li-ion, own charger", zone="320"),
    "fb2": B(1, 5, "FC BATTERY 2", "Li-ion, own charger", zone="320"),
    "acea": X(4, 4, "ACE A, FCC 1", "FCS"),
    "aceb": X(4, 5, "ACE B, FCC 3, BACKUP", "FCS"),
    "dc12": X(0, 4, "DC BUS 1 / DC BUS 2", "charging"),
}, [("bpc", "dpl", "sig"), ("hdl", "dpl", "mech"), ("dpl", "rat", "mech"), ("rat", "rg", "mech"), ("rg", "ace", "ac"),
    ("ace", "hyc", "ac"), ("ace", "use", "ac"), ("mb", "inv", "dc"), ("inv", "ace", "ac"), ("mb", "dce", "dc"),
    ("dce", "apu", "dc"), ("fb1", "acea", "dc"), ("fb2", "aceb", "dc"), ("dc12", "fb1", "dc"), ("dc12", "fb2", "dc")],
 "The flight control batteries each feed one flight control channel, separately from the main battery.",
 [("BATTERY BAY 320", 1, 2, 1, 5)])

# ---------------------------------------------------------------- 11 HYD
S("HYD", "Hydraulic Power System", 6, {
    "e1":  X(0, 0, "ENGINE 1", "PPL"), "e2": X(0, 2, "ENGINE 2", "PPR"),
    "ac":  X(0, 4, "AC BUSES", "EPS"), "rat": X(0, 5, "RAT GENERATOR", "EMP"),
    "a":   B(1, 0, "SYSTEM A", "EDP + electric|5,000 psi", zone="360"),
    "b":   B(1, 2, "SYSTEM B", "EDP + electric|5,000 psi", zone="360"),
    "c":   B(1, 4, "SYSTEM C", "two electric|5,000 psi", zone="370"),
    "pva": B(2, 0, "PRIORITY VALVE A", None, zone="360"),
    "pvb": B(2, 2, "PRIORITY VALVE B", None, zone="360"),
    "pvc": B(2, 4, "PRIORITY VALVE C", None, zone="330"),
    "fca": X(3, 0, "FLIGHT CONTROLS", "left, outboard"),
    "fcb": X(3, 2, "FLIGHT CONTROLS", "right, outboard"),
    "fcc": X(3, 4, "FLIGHT CONTROLS", "inboard, centre"),
    "oa":  X(4, 1, "GEAR, BRAKES, SLATS", "left side"),
    "ob":  X(4, 3, "GEAR, BRAKES", "right side"),
    "oc":  X(4, 5, "NOSE GEAR, STEERING", None),
    "trd": B(5, 2, "TRANSDUCERS", "P, Q, T per system", zone="360/370"),
    "gsp": B(5, 0, "GROUND SERVICE", "panel", zone="390"),
    "syn": X(5, 4, "AVI, CAS, REC", "synoptic"),
}, [("e1", "a", "mech"), ("e2", "b", "mech"), ("ac", "c", "ac"), ("rat", "c", "ac", "v"), ("a", "pva", "hyd"),
    ("b", "pvb", "hyd"), ("c", "pvc", "hyd"), ("pva", "fca", "hyd"), ("pvb", "fcb", "hyd"), ("pvc", "fcc", "hyd"),
    ("pva", "oa", "hyd"), ("pvb", "ob", "hyd"), ("pvc", "oc", "hyd"), ("trd", "syn", "sig", "v"), ("gsp", "trd", "sig", "v")],
 "Three fluid separate systems. Priority valves close to non flight control users first. System C has no engine driven pump.")

# ---------------------------------------------------------------- 12/13 HYA, HYB


def _hab(code, name, n, side, zn, zp, bus, gearz, tez, hxz, extra):
    boxes = {
        "edp": B(0, 0, "ENGINE DRIVEN PUMP", "engine %d, var. disp." % n, zone=zn),
        "fsv": B(1, 0, "FIRE SHUT OFF VALVE", "fire handle %d" % n, zone=zp),
        "ep":  B(0, 2, "ELECTRIC PUMP", bus, zone="360"),
        "res": B(1, 2, "RESERVOIR", "bleed pressurised", "res", "360"),
        "man": B(2, 1, "PRESSURE MANIFOLD", "priority valve", zone="360"),
        "hx":  B(1, 3, "RETURN HEAT EXCH.", "fuel cooled", zone=hxz),
        "gr":  X(3, 0, "%s MAIN GEAR" % side, "zone " + gearz),
        "br":  X(4, 0, "%s NORMAL BRAKES" % side, "and accumulator"),
        "ob":  X(3, 1, "%s OUTBOARD ELEVON" % side, "zone " + tez),
        "sp":  X(4, 1, "%s SPOILERS" % side, "zone " + tez),
        "rd":  X(3, 2, "WINGLET RUDDERS", "one actuator each"),
    }
    links = [("edp", "fsv", "hyd"), ("fsv", "man", "hyd"), ("ep", "man", "hyd"), ("res", "ep", "hyd"),
             ("man", "gr", "hyd"), ("gr", "br", "hyd"), ("man", "ob", "hyd"), ("ob", "sp", "hyd"), ("man", "rd", "hyd"),
             ("rd", "hx", "ret"), ("hx", "res", "ret", "v")]
    for k, v in extra.items():
        boxes[k] = v[0]
        links.append(v[1])
    S(code, name, 6, boxes, links,
      "%s side users, on routing R-3 down pylon %s and along the %s side below the cabin floor." % (side.title(), zp, side.lower()),
      [("HYDRAULIC BAY 360", 0, 1, 2, 2)])


_hab("HYA", "Hydraulic System A", 1, "LEFT", "510", "520", "AC bus 2", "380", "640", "620",
     {"sl": (X(4, 2, "SLAT DRIVE", "hydraulic motor"), ("man", "sl", "hyd"))})
_hab("HYB", "Hydraulic System B", 2, "RIGHT", "530", "540", "AC bus 3", "390", "740", "720",
     {"alt": (X(4, 2, "ALTERNATE BRAKE ACC.", "BRK"), ("man", "alt", "hyd"))})

# ---------------------------------------------------------------- 14 HYC
S("HYC", "Hydraulic System C", 6, {
    "ac1": X(0, 0, "AC BUS 1", "EPS"), "ac4": X(0, 1, "AC BUS 4", "EPS"), "rat": X(0, 2, "RAT GENERATOR", "EMP"),
    "p1":  B(1, 0, "ELECTRIC PUMP 1", "fixed displacement", zone="370"),
    "p2":  B(1, 1, "ELECTRIC PUMP 2", "fixed displacement", zone="370"),
    "res": B(1, 3, "RESERVOIR", "nitrogen bootstrap", "res", "370"),
    "man": B(2, 1, "PRESSURE MANIFOLD", None, zone="370"),
    "apw": B(3, 0, "AFT PRESSURE WALL", "penetration", "zone", "410"),
    "ibl": X(4, 0, "INBOARD ELEVONS", "one actuator each"),
    "cen": X(5, 0, "CENTRE ELEVON", "two actuators"),
    "drg": X(5, 1, "SPLIT DRAG RUDDERS", None),
    "pv":  B(3, 2, "PRIORITY VALVE", "nose branch", zone="330"),
    "ng":  X(4, 2, "NOSE GEAR", "retraction"),
    "nws": X(5, 2, "NOSE WHEEL STEERING", None),
    "hx":  B(2, 3, "RETURN HEAT EXCH.", "trim tank fuel", zone="430"),
}, [("ac1", "p1", "ac"), ("ac4", "p2", "ac"), ("rat", "p2", "ac"), ("p1", "man", "hyd"), ("p2", "man", "hyd"),
    ("res", "p2", "hyd", "v"), ("man", "apw", "hyd"), ("apw", "ibl", "hyd"), ("ibl", "cen", "hyd"), ("cen", "drg", "hyd", "v"),
    ("man", "pv", "hyd"), ("pv", "ng", "hyd"), ("ng", "nws", "hyd"), ("pv", "hx", "ret"), ("hx", "res", "ret")],
 "No engine driven pump. Routing R-4 runs forward in the systems tunnel and aft through the aft pressure wall, never into a pylon.",
 [("AFT EQUIPMENT BAY 370", 1, 0, 2, 3)])

# ---------------------------------------------------------------- 15 LDG
S("LDG", "Landing Gear System", 6, {
    "lev": B(0, 0, "GEAR LEVER", "ground interlock", "crew", "120"),
    "ff":  B(0, 2, "FREE FALL HANDLE", "cables", "crew", "120"),
    "gc1": B(1, 0, "GEAR CONTROL UNIT 1", "DC bus 1", zone="130"),
    "gc2": B(1, 1, "GEAR CONTROL UNIT 2", "DC bus 2", zone="130"),
    "sv":  B(2, 0, "SELECTOR VALVES", "one per gear", zone="140/380/390"),
    "ng":  B(3, 0, "NOSE GEAR", "HYC actuator", zone="140"),
    "lm":  B(3, 1, "LEFT MAIN GEAR", "HYA actuator", zone="380"),
    "rm":  B(3, 2, "RIGHT MAIN GEAR", "HYB actuator", zone="390"),
    "upl": B(2, 2, "UPLOCKS, DOOR LOCKS", "three gears", zone="140/380/390"),
    "drs": B(4, 0, "GEAR DOORS", "sequenced", zone="140/380/390"),
    "prx": B(4, 2, "PROXIMITY SENSORS", "about 40", zone="140/380/390"),
    "ind": B(5, 0, "GEAR INDICATION", "independent panel", zone="120"),
    "out": X(5, 1, "GROUND / AIR STATE", "FCS, BRK, NWS, PRP..."),
    "avi": X(5, 2, "AVI, CAS", "three greens"),
}, [("lev", "gc1", "sig"), ("lev", "gc2", "sig"), ("gc1", "sv", "sig"), ("sv", "ng", "hyd"), ("sv", "lm", "hyd", "v"),
    ("ff", "upl", "mech"), ("upl", "rm", "mech"), ("ng", "drs", "struct"), ("rm", "prx", "sig"), ("prx", "gc2", "sig"),
    ("gc1", "ind", "sig"), ("gc2", "out", "sig"), ("prx", "avi", "sig")],
 "Each control unit computes the ground and air state from its own sensors; receiving systems compare the two.")

# ---------------------------------------------------------------- 16 BRK
S("BRK", "Wheels and Brakes System", 6, {
    "ped": B(0, 0, "BRAKE PEDALS", "on rudder pedals", "crew", "120"),
    "ab":  B(0, 1, "AUTOBRAKE SELECTOR", None, "crew", "120"),
    "pk":  B(0, 4, "PARKING BRAKE", "lever", "crew", "120"),
    "bcu": B(1, 0, "BRAKE CONTROL UNIT", "channels 1 and 2", zone="130"),
    "hya": X(1, 2, "HYA", "left normal"),
    "hyb": X(1, 3, "HYB", "right normal"),
    "svl": B(2, 2, "SERVO VALVES L", "six", zone="380"),
    "svr": B(2, 3, "SERVO VALVES R", "six", zone="390"),
    "acc": B(1, 4, "ALT. ACCUMULATOR", "charged by HYB", "res", "390"),
    "abv": B(2, 4, "DUAL ALT. VALVE", "pedals by cable", zone="330"),
    "pbv": B(2, 5, "PARKING BRAKE VALVE", None, zone="330"),
    "bl":  B(3, 2, "LEFT BRAKES", "six carbon", zone="380"),
    "br":  B(3, 3, "RIGHT BRAKES", "six carbon", zone="390"),
    "ws":  B(4, 2, "WHEEL SPEED", "12 transducers", zone="380/390"),
    "tmp": B(4, 3, "BRAKE TEMP, WEAR", "per brake", zone="380/390"),
    "tp":  B(4, 4, "TYRE PRESSURE", "14 sensors", zone="140/380/390"),
    "avi": X(5, 3, "AVI, CAS", "wheel synoptic"),
}, [("ped", "bcu", "sig"), ("ab", "bcu", "sig"), ("bcu", "svl", "sig"), ("bcu", "svr", "sig"), ("hya", "svl", "hyd"),
    ("hyb", "svr", "hyd"), ("svl", "bl", "hyd"), ("svr", "br", "hyd"), ("acc", "abv", "hyd"), ("abv", "br", "hyd"),
    ("pk", "pbv", "mech"), ("acc", "pbv", "hyd", "v"), ("bl", "ws", "sig"), ("ws", "bcu", "sig"), ("br", "tmp", "sig"),
    ("tmp", "avi", "sig"), ("tp", "avi", "sig")],
 "Normal braking by side with anti skid per wheel. Alternate braking from the accumulator, metered by the pedals, anti skid in pairs.")

# ---------------------------------------------------------------- 17 NWS
S("NWS", "Nose Wheel Steering System", 6, {
    "til": B(0, 0, "TILLERS", "both side consoles", "crew", "120"),
    "ped": B(0, 1, "PEDALS", "speed scheduled", "crew", "120"),
    "ldg": X(0, 2, "LDG", "weight on wheels"),
    "gs":  X(0, 3, "ADR / NAV", "groundspeed"),
    "scu": B(1, 1, "STEERING CONTROL", "two channels", zone="130"),
    "dc":  X(1, 3, "DC BUS 1 / DC BUS 2", "EPS"),
    "hyc": X(2, 3, "HYC", "via priority valve"),
    "srv": B(2, 1, "STEERING SERVO VALVE", None, zone="140"),
    "act": B(3, 1, "STEERING ACTUATOR", "rack and pinion", zone="140"),
    "fb":  B(3, 0, "FEEDBACK SENSOR", None, zone="140"),
    "byp": B(3, 2, "TOWING BYPASS", "with indication", zone="140"),
    "ng":  X(4, 1, "NOSE WHEELS", "LDG"),
    "cas": X(5, 1, "CAS", "steering state"),
}, [("til", "scu", "sig"), ("ped", "scu", "sig"), ("ldg", "scu", "sig"), ("gs", "scu", "sig"), ("dc", "scu", "dc", "v"),
    ("scu", "srv", "sig"), ("hyc", "srv", "hyd", "v"), ("srv", "act", "hyd"), ("act", "fb", "sig", "v"),
    ("fb", "scu", "sig"), ("byp", "act", "struct", "v"), ("act", "ng", "mech"), ("ng", "cas", "sig")],
 "Without steering the nose wheels castor and the crew steer with differential braking and thrust.",
 [("NOSE GEAR BAY 140", 2, 0, 3, 2)])

# ---------------------------------------------------------------- 18 AVI
S("AVI", "Avionics and Displays", 6, {
    "c1":  B(0, 0, "CABINET 1", "DC 1 + DC ESS", zone="130"),
    "c2":  B(0, 3, "CABINET 2", "DC 2 + DC ESS", zone="130"),
    "sa1": B(1, 0, "SWITCH A1", None, zone="130"), "sa2": B(1, 1, "SWITCH A2", None, zone="310"),
    "sb1": B(1, 3, "SWITCH B1", None, zone="130"), "sb2": B(1, 4, "SWITCH B2", None, zone="310"),
    "pa":  B(2, 0, "PLANE A", "left side", "res"),
    "pb":  B(2, 3, "PLANE B", "right side", "res"),
    "rdc": B(2, 2, "DATA CONCENTRATORS", "eight", zone="various"),
    "pfd": B(3, 0, "PFD x2", None, zone="120"),
    "nd":  B(3, 1, "ND x2", None, zone="120"),
    "ewd": B(3, 3, "ENGINE / SYS DISPLAY", None, zone="120"),
    "ld":  B(3, 4, "LOWER DISPLAY", "synoptics", zone="120"),
    "dcp": B(4, 0, "DISPLAY CONTROLS", "two panels", "crew", "120"),
    "mkb": B(4, 1, "KEYBOARDS", "two", "crew", "120"),
    "sys": X(4, 2, "CONNECTED SYSTEMS", "network ports"),
    "leg": X(4, 3, "LEGACY SYSTEMS", "discretes, analogue"),
    "stb": B(5, 0, "STANDBY INSTRUMENT", "own sensors|own battery", zone="120"),
    "fcc": X(5, 3, "FCC CROSS LINKS", "not on the network"),
}, [("c1", "sa1", "net"), ("sa1", "pa", "net"), ("c1", "sa2", "net"), ("sa2", "pa", "net"), ("c2", "sb1", "net"),
    ("sb1", "pb", "net"), ("c2", "sb2", "net"), ("sb2", "pb", "net"), ("pa", "pfd", "net"), ("pa", "nd", "net"),
    ("pb", "ewd", "net"), ("pb", "ld", "net"), ("pa", "rdc", "net", "v"), ("pb", "rdc", "net", "v"), ("rdc", "sys", "net"),
    ("rdc", "leg", "sig"), ("pfd", "dcp", "sig"), ("nd", "mkb", "sig")],
 "Every connected system reports on both planes. The standby instrument depends on neither cabinet nor either plane.",
 [("PLANE A, LEFT", 0, 0, 2, 1), ("PLANE B, RIGHT", 0, 3, 2, 4)])

# ---------------------------------------------------------------- 19 ADR
S("ADR", "Air Data and Inertial System", 6, {
    "pl":  B(0, 0, "LEFT PROBE SET", "pitot, static, AoA", zone="150"),
    "pr":  B(0, 1, "RIGHT PROBE SET", "pitot, static, AoA", zone="150"),
    "pc":  B(0, 2, "LOWER PROBE SET", "pitot, static, AoA", zone="110"),
    "ss":  B(0, 3, "SIDESLIP VANES", "two", zone="110"),
    "tat": B(0, 4, "TAT PROBES", "two", zone="150"),
    "stb": B(0, 5, "STANDBY PITOT/STATIC", None, zone="110"),
    "u1":  B(1, 0, "ADIRU 1", "DC bus 1", zone="130"),
    "u2":  B(1, 1, "ADIRU 2", "DC bus 2", zone="130"),
    "u3":  B(1, 2, "ADIRU 3", "DC essential", zone="370"),
    "ph":  X(2, 4, "PROBE HEAT", "IPS, one per probe"),
    "vote": B(2, 1, "VOTE IN FCCs", "synthetic fallback", zone="130/370"),
    "fcs": X(3, 0, "FCS", "control laws"),
    "afs": X(3, 1, "AFS", None),
    "avi": X(3, 2, "AVI, CPC, SUR", None),
    "si":  X(1, 5, "STANDBY INSTRUMENT", "AVI"),
    "res": X(3, 3, "AoA SECOND RESOLVER", "direct to FCCs"),
}, [("pl", "u1", "sig"), ("pr", "u2", "sig"), ("pc", "u3", "sig"), ("ss", "u1", "sig"), ("tat", "u2", "sig"),
    ("stb", "si", "sig"), ("u1", "vote", "sig"), ("u2", "vote", "sig"), ("u3", "vote", "sig"), ("vote", "fcs", "sig"),
    ("u1", "afs", "sig"), ("u3", "avi", "sig"), ("ph", "tat", "ac"), ("pc", "res", "sig")],
 "Three probe sets on the nose of the centrebody, left, right and lower, each on its own pneumatic line to its own unit.")

# ---------------------------------------------------------------- 20 NAV
S("NAV", "Navigation System", 6, {
    "g1": B(0, 0, "SATNAV RECEIVER 1", "SBAS, integrity", zone="130"),
    "g2": B(0, 1, "SATNAV RECEIVER 2", "SBAS, integrity", zone="130"),
    "m1": B(0, 2, "MMR 1", "ILS, GLS, VOR", zone="130"),
    "m2": B(0, 3, "MMR 2", "ILS, GLS, VOR", zone="130"),
    "dm": B(0, 4, "DME 1, 2", None, zone="130"),
    "r1": B(0, 5, "RADIO ALTIMETER 1", "own antenna pair", zone="310"),
    "r2": B(1, 5, "RADIO ALTIMETER 2", "own antenna pair", zone="310"),
    "r3": B(2, 5, "RADIO ALTIMETER 3", "own antenna pair", zone="310"),
    "ir": X(1, 3, "ADR", "inertial position"),
    "fm": B(2, 1, "FLIGHT MANAGEMENT", "both cabinets|nav database", zone="130"),
    "nd": X(4, 0, "NAVIGATION DISPLAYS", "AVI"),
    "afs": X(4, 2, "AFS", "lateral, vertical"),
    "fcs": X(4, 4, "FCS", "flare, ground logic"),
    "sur": X(4, 5, "SUR", "terrain awareness"),
    "mcdu": B(4, 1, "KEYBOARDS", "flight plan entry", "crew", "120"),
}, [("g1", "fm", "sig"), ("g2", "fm", "sig"), ("dm", "fm", "sig"), ("ir", "fm", "sig"), ("m1", "afs", "sig"),
    ("m2", "afs", "sig"), ("fm", "nd", "sig"), ("fm", "afs", "sig"), ("mcdu", "fm", "sig"), ("r1", "fcs", "sig"),
    ("r2", "fcs", "sig"), ("r3", "sur", "sig")],
 "Each side's displays and autopilot channel use their own side's receivers and can be switched to the other side.")

# ---------------------------------------------------------------- 21 CAS
S("CAS", "Crew Alerting System", 6, {
    "s1": X(0, 0, "ENGINES, FUEL", "PRP, FUE"), "s2": X(0, 1, "FLIGHT CONTROLS", "FCS, HLS"),
    "s3": X(0, 2, "POWER, HYDRAULICS", "EPS, HYD"), "s4": X(0, 3, "AIR, PRESSURE, FIRE", "ECS, CPC, FPR"),
    "s5": X(0, 4, "DOORS, GEAR", "DRS, LDG"),
    "net": B(1, 2, "NETWORK A AND B", None, "res"),
    "f1": B(2, 1, "ALERTING FUNCTION 1", "cabinet 1", zone="130"),
    "f2": B(2, 3, "ALERTING FUNCTION 2", "cabinet 2", zone="130"),
    "db": B(3, 2, "ALERTING DATABASE", "levels, inhibits", zone="130"),
    "tcc": B(3, 4, "TAKEOFF CONFIG CHECK", "slats, trim, CG, doors", zone="130"),
    "ewd": X(4, 0, "ENGINE / SYS DISPLAY", "messages"),
    "ecl": X(4, 1, "LOWER DISPLAY", "electronic checklist"),
    "ml": B(5, 0, "MASTER LIGHTS", "two pairs", "crew", "120"),
    "aw1": B(4, 3, "AURAL GENERATOR 1", "DC bus 1", zone="130"),
    "aw2": B(4, 4, "AURAL GENERATOR 2", "DC essential", zone="130"),
    "spk": B(5, 3, "SPEAKERS", "flight deck", "crew", "120"),
}, [("s1", "net", "net"), ("s2", "net", "net"), ("s3", "net", "net"), ("s4", "net", "net"), ("s5", "net", "net"),
    ("net", "f1", "net"), ("net", "f2", "net"), ("db", "f1", "sig"), ("f2", "tcc", "sig"), ("f1", "ewd", "sig"),
    ("f1", "ecl", "sig"), ("ewd", "ml", "sig"), ("f2", "aw1", "sig"), ("f2", "aw2", "sig"), ("aw1", "spk", "sig"),
    ("aw2", "spk", "sig")],
 "Either cabinet carries the whole alerting function. The level of each message is set in the alerting database.")

# ---------------------------------------------------------------- 22 SUR
S("SUR", "Surveillance System", 6, {
    "wxa": B(0, 0, "RADAR ANTENNA", "auto tilt", zone="110"),
    "wxt": B(1, 0, "RADAR TRANSCEIVER", "AC bus 1", zone="110"),
    "x1": B(0, 2, "TRANSPONDER 1", "ext. squitter", zone="130"),
    "x2": B(0, 3, "TRANSPONDER 2", "ext. squitter", zone="130"),
    "ant": B(0, 4, "ANTENNAS", "upper and lower", zone="130/310"),
    "tdb": B(1, 4, "TERRAIN DATABASE", None, zone="130"),
    "nav": X(1, 2, "NAV, ADR", "position, radio height"),
    "isu": B(2, 2, "SURVEILLANCE UNIT", "channels 1 and 2|traffic, terrain, wx", zone="130"),
    "pfd": X(4, 0, "PRIMARY FLIGHT DISPLAYS", "resolution advisories"),
    "nd": X(4, 1, "NAVIGATION DISPLAYS", "traffic, terrain, wx"),
    "cas": X(4, 3, "CAS", "aural alerts"),
    "cp": B(4, 4, "SURVEILLANCE PANEL", "modes", "crew", "120"),
}, [("wxa", "wxt", "sig"), ("wxt", "isu", "sig"), ("x1", "isu", "sig"), ("x2", "isu", "sig"), ("ant", "x2", "sig", "v"),
    ("tdb", "isu", "sig"), ("nav", "isu", "sig"), ("isu", "pfd", "sig"), ("isu", "nd", "sig"), ("isu", "cas", "sig"),
    ("cp", "isu", "sig")],
 "Weather, traffic and terrain are combined in one unit with two channels; the transponders are separate units.")

# ---------------------------------------------------------------- 23 AFS
S("AFS", "Automatic Flight System", 6, {
    "gp": B(0, 0, "GUIDANCE PANEL", "modes, targets", "crew", "120"),
    "dis": B(0, 1, "DISCONNECT BUTTONS", "side sticks, levers", "crew", "120"),
    "fm": X(0, 3, "FLIGHT MANAGEMENT", "lateral, vertical path"),
    "sen": X(0, 4, "ADR, NAV", "incl. 3 radio alts"),
    "a1": B(2, 0, "AP / FD CHANNEL 1", "in FCC 1", zone="130"),
    "a2": B(2, 3, "AP / FD CHANNEL 2", "in FCC 3", zone="370"),
    "law": X(4, 1, "NORMAL CONTROL LAWS", "FCS, demand only"),
    "at": X(4, 3, "AUTOTHRUST", "PRP thrust management"),
    "fma": X(4, 0, "FLIGHT MODE ANNUNC.", "AVI"),
    "lnd": B(4, 4, "AUTOLAND", "both channels|flare, rollout", zone="130/370"),
}, [("gp", "a1", "sig"), ("dis", "a1", "sig"), ("fm", "a2", "sig"), ("sen", "a2", "sig"), ("a1", "law", "sig"),
    ("a2", "law", "sig"), ("a2", "at", "sig"), ("a1", "fma", "sig"), ("a2", "lnd", "sig")],
 "The autopilot demands through the normal control laws and disconnects when the laws leave normal law.")

# ---------------------------------------------------------------- 24 ECS
S("ECS", "Air Conditioning System", 6, {
    "e1": X(0, 0, "ENGINE 1 BLEED", "pylon 520"), "apu": X(0, 2, "APU BLEED", "zone 450"),
    "e2": X(0, 4, "ENGINE 2 BLEED", "pylon 540"),
    "xb": B(1, 2, "CROSSBLEED VALVE", "DC ESS", zone="420"),
    "fv1": B(1, 0, "PACK FLOW VALVE 1", None, zone="340"),
    "fv2": B(1, 4, "PACK FLOW VALVE 2", None, zone="350"),
    "p1": B(2, 0, "PACK 1", "air cycle machine", zone="340"),
    "p2": B(2, 4, "PACK 2", "air cycle machine", zone="350"),
    "ram1": X(2, 1, "RAM AIR 1", "belly inlet"),
    "ram2": X(2, 3, "RAM AIR 2", "belly inlet"),
    "mix": B(3, 2, "MIXING UNIT", None, zone="330"),
    "rf": B(3, 1, "RECIRC FANS 1, 2", "filters", zone="330"),
    "trim": B(3, 3, "TRIM AIR VALVES", "six", zone="330"),
    "dmp": B(4, 2, "SMOKE DAMPERS", "one per bay", zone="240"),
    "fd": X(5, 0, "FLIGHT DECK", "zone 120"),
    "bays": X(5, 2, "CABIN BAYS 1 TO 5", "221 to 225"),
    "fti": X(5, 4, "FTI", "bleed tap"),
    "avc": B(4, 4, "AVIONICS COOLING", "two fans|skin heat exch.", zone="130"),
}, [("e1", "fv1", "air"), ("e2", "fv2", "air"), ("apu", "xb", "air"), ("xb", "fv1", "air", "v"), ("xb", "fv2", "air", "v"),
    ("fv1", "p1", "air"), ("fv2", "p2", "air"), ("ram1", "p1", "air", "v"), ("ram2", "p2", "air", "v"), ("p1", "mix", "air"),
    ("p2", "mix", "air"), ("rf", "mix", "air", "v"), ("trim", "dmp", "air"), ("mix", "dmp", "air"), ("dmp", "fd", "air"),
    ("dmp", "bays", "air"), ("p2", "fti", "air"), ("bays", "rf", "air")],
 "Each bay's supply has its own smoke shut off damper at the bay boundary. Recirculated air is drawn from the cabin crown.")

# ---------------------------------------------------------------- 25 CPC
S("CPC", "Cabin Pressure Control System", 6, {
    "fm": X(0, 0, "FLIGHT MANAGEMENT", "landing elevation"), "adr": X(0, 1, "ADR", "altitude"),
    "ldg": X(0, 2, "LDG, DRS", "ground, doors"),
    "c1": B(1, 0, "CONTROLLER 1", "DC bus 1", zone="340"),
    "c2": B(1, 2, "CONTROLLER 2", "DC bus 2", zone="350"),
    "man": B(1, 4, "MANUAL PANEL", "DC essential", "crew", "120"),
    "ofa": B(3, 0, "FORWARD OUTFLOW", "two motors", zone="340"),
    "ofb": B(3, 2, "AFT OUTFLOW", "two motors", zone="410"),
    "sv": B(3, 3, "SAFETY VALVES", "pneumatic, two", zone="410"),
    "npr": B(3, 4, "NEG. RELIEF VALVE", "pneumatic", zone="410"),
    "ves": B(5, 2, "PRESSURE VESSEL", "PVS, max 8.6 psi", "zone"),
    "sen": B(4, 0, "CABIN PRESS SENSOR", "separate", zone="130"),
    "avi": X(5, 0, "AVI, CAS", "cabin alt, rate"),
}, [("fm", "c1", "sig"), ("adr", "c2", "sig"), ("ldg", "c2", "sig"), ("c1", "ofa", "sig"), ("c1", "ofb", "sig"),
    ("c2", "ofa", "sig"), ("c2", "ofb", "sig"), ("man", "ofb", "sig"), ("ofb", "ves", "air"), ("ofa", "ves", "air"),
    ("sv", "ves", "air"), ("npr", "ves", "air"), ("sen", "avi", "sig")],
 "One controller active, one standby, alternating each flight. The safety and relief valves work without electrical power.")

# ---------------------------------------------------------------- 26 OXY
S("OXY", "Oxygen System", 6, {
    "cy1": B(0, 0, "CREW CYLINDER 1", None, zone="130"),
    "cy2": B(0, 1, "CREW CYLINDER 2", None, zone="130"),
    "man": B(1, 0, "MANIFOLD", "check valves", "res", "130"),
    "reg": B(2, 0, "REGULATOR, TRANSDUCER", "relief to overboard", zone="130"),
    "m1": B(3, 0, "CAPTAIN MASK", "smoke goggles", "crew", "120"),
    "m2": B(4, 0, "F/O MASK", "smoke goggles", "crew", "120"),
    "m3": B(5, 0, "OBSERVER MASK", None, "crew", "120"),
    "cpc": X(0, 3, "CPC", "cabin altitude"),
    "sw": B(0, 4, "MASK RELEASE", "flight deck", "crew", "120"),
    "rel": B(1, 3, "RELEASE CIRCUIT", "DC essential", zone="240"),
    "pa": B(2, 2, "PASSENGER UNITS", "bays 1 and 2", zone="221/222"),
    "pb": B(2, 3, "PASSENGER UNITS", "bay 3", zone="223"),
    "pc": B(2, 4, "PASSENGER UNITS", "bays 4 and 5", zone="224/225"),
    "pd": B(2, 5, "UNITS, CROSS AISLES", "crew seats, lavs", zone="210/230"),
    "pm": B(3, 3, "MASKS DROP", "per row + spares"),
    "port": B(4, 4, "PORTABLE CYLINDERS", "ten", zone="bays"),
    "avi": X(3, 1, "AVI, CAS", "crew pressure"),
}, [("cy1", "man", "ox"), ("cy2", "man", "ox"), ("man", "reg", "ox"), ("reg", "m1", "ox"), ("m1", "m2", "ox"),
    ("m2", "m3", "ox"), ("reg", "avi", "sig"), ("cpc", "rel", "sig"), ("sw", "rel", "sig"), ("rel", "pa", "sig"),
    ("rel", "pb", "sig"), ("rel", "pc", "sig"), ("rel", "pd", "sig"), ("pb", "pm", "ox")],
 "Crew oxygen from two cylinders; passenger units are self contained chemical generators, so the loss of one affects only its row.")

# ---------------------------------------------------------------- 27 PVS
S("PVS", "Pressure Vessel and Bay Venting", 7, {
    "h1": B(0, 0, "LEFT HOLD", None, "zone", "250"), "b1": B(1, 0, "BAY 1", None, "zone", "221"),
    "b2": B(2, 0, "BAY 2", None, "zone", "222"), "b3": B(3, 0, "BAY 3", None, "zone", "223"),
    "b4": B(4, 0, "BAY 4", None, "zone", "224"), "b5": B(5, 0, "BAY 5", None, "zone", "225"),
    "h2": B(6, 0, "RIGHT HOLD", None, "zone", "260"),
    "w0": B(0, 1, "HOLD WALL L", "full pressure"), "w1": B(1, 1, "WALL 1-2", "carries bending"),
    "w2": B(2, 1, "WALL 2-3", None), "w3": B(4, 1, "WALL 3-4", None), "w4": B(5, 1, "WALL 4-5", "carries bending"),
    "w5": B(6, 1, "HOLD WALL R", "full pressure"),
    "dp": B(3, 1, "DECOMP PANELS", "about 40|frangible retainers"),
    "skin": B(1, 2, "UPPER AND LOWER SKIN", "tied by bay walls", span=5),
    "fpw": B(0, 3, "FORWARD WALL", "flat, stiffened", zone="110/120"),
    "apw": B(2, 3, "AFT PRESSURE WALL", "flat, stiffened", zone="410"),
    "pen": B(4, 3, "PENETRATIONS", "R-1 to R-8 grouped", zone="410"),
    "ub": B(6, 3, "UNPRESSURISED BOXES", "ECS, gear, RAT bays", "ext", "3xx"),
    "cpc": X(0, 4, "CPC", "differential"),
    "ecs": X(2, 4, "ECS", "fills the vessel"),
}, [("h1", "w0", "struct", "v"), ("b1", "w1", "struct", "v"), ("b2", "w2", "struct", "v"), ("b3", "dp", "air", "v"),
    ("b4", "w3", "struct", "v"), ("b5", "w4", "struct", "v"), ("h2", "w5", "struct", "v"), ("w2", "dp", "air"),
    ("w3", "dp", "air"), ("apw", "pen", "struct"), ("cpc", "fpw", "sig", "v"), ("ecs", "apw", "air", "v")],
 "Seen from the front, top row; walls and panels below. A hole in one bay vents through the decompression panels into its neighbours.")

# ---------------------------------------------------------------- 28 FPR
S("FPR", "Fire Protection System", 6, {
    "l1": B(0, 0, "ENGINE 1 LOOPS", "two", zone="510"), "l2": B(0, 1, "ENGINE 2 LOOPS", "two", zone="530"),
    "la": B(0, 2, "APU LOOPS", "two", zone="450"),
    "csd": B(0, 4, "CARGO SMOKE DET.", "eight, in pairs", zone="250/260"),
    "lav": B(0, 5, "LAVATORY SMOKE DET.", "and bin extinguishers", zone="210/230"),
    "det": B(1, 1, "DETECTION CONTROLLER", "DC essential", zone="130"),
    "cas": X(2, 5, "CAS", "fire, smoke"),
    "fh": B(2, 0, "FIRE HANDLES", "engine 1, 2, APU", "crew", "120"),
    "cfp": B(2, 3, "CARGO FIRE PANEL", None, "crew", "120"),
    "eb1": B(3, 0, "ENGINE BOTTLE 1", "two heads", zone="420"),
    "eb2": B(3, 1, "ENGINE BOTTLE 2", "two heads", zone="420"),
    "ab": B(3, 2, "APU BOTTLE", None, zone="450"),
    "so": X(5, 0, "SHUT OFFS", "fuel, bleed, hyd, gen"),
    "n1": X(4, 0, "NACELLE 1", "zone 510"), "n2": X(4, 1, "NACELLE 2", "zone 530"),
    "apu": X(4, 2, "APU BAY", "zone 450"),
    "hr": B(3, 3, "HIGH RATE BOTTLES", "two", zone="330"),
    "met": B(3, 4, "METERED BOTTLES", "two", zone="330"),
    "sel": B(4, 4, "SELECTOR VALVE", None, zone="330"),
    "hl": X(5, 3, "LEFT HOLD", "zone 250"), "hrh": X(5, 4, "RIGHT HOLD", "zone 260"),
    "vent": X(5, 5, "HOLD VENTILATION", "ECS, shut off"),
}, [("l1", "det", "sig"), ("l2", "det", "sig"), ("la", "det", "sig"), ("csd", "det", "sig"), ("lav", "cas", "sig"),
    ("det", "fh", "sig"), ("det", "cas", "sig"), ("fh", "eb1", "sig"), ("fh", "eb2", "sig"), ("fh", "ab", "sig"),
    ("eb1", "n1", "air"), ("eb1", "n2", "air"), ("eb2", "n2", "air"), ("eb2", "n1", "air"), ("ab", "apu", "air"),
    ("fh", "so", "sig"), ("cfp", "hr", "sig"), ("cfp", "met", "sig"), ("hr", "sel", "air"), ("met", "sel", "air"),
    ("sel", "hl", "air"), ("sel", "hrh", "air"), ("det", "vent", "sig")],
 "Either engine bottle can be discharged into either engine. The cargo bottles serve either hold through one selector valve.")

# ---------------------------------------------------------------- 29 IPS
S("IPS", "Ice and Rain Protection System", 6, {
    "det": B(0, 0, "ICE DETECTORS", "two", zone="150"),
    "sw": B(0, 1, "ANTI ICE PANEL", None, "crew", "120"),
    "ac": X(0, 2, "AC BUS 1 / AC BUS 4", "EPS"),
    "c1": B(1, 0, "CONTROLLER 1", "odd segments", zone="310"),
    "c2": B(1, 2, "CONTROLLER 2", "even segments", zone="310"),
    "wl": B(2, 0, "WING / SLAT MATS L", "12 segments", zone="630"),
    "wr": B(2, 1, "WING / SLAT MATS R", "12 segments", zone="730"),
    "up": B(2, 2, "UPPER SURFACE MATS", "8, ahead of inlets", zone="420"),
    "bl1": X(0, 4, "ENGINE 1 BLEED", "PPL"), "bl2": X(0, 5, "ENGINE 2 BLEED", "PPR"),
    "iv1": B(1, 4, "INLET VALVE 1", "spring open", zone="510"),
    "iv2": B(1, 5, "INLET VALVE 2", "spring open", zone="530"),
    "in1": X(2, 4, "INLET LIP 1", None), "in2": X(2, 5, "INLET LIP 2", None),
    "ph": B(4, 0, "PROBE HEAT CTRL", "twelve", zone="130"),
    "prb": X(5, 0, "PROBES AND VANES", "ADR"),
    "wh": B(4, 2, "WINDSHIELD HEAT", "four controllers", zone="120"),
    "wip": B(4, 3, "WIPERS", "two, + coating", zone="120"),
    "ace": X(3, 1, "AC ESSENTIAL", "probe heat"),
    "cas": X(5, 2, "CAS", None),
}, [("det", "c1", "sig"), ("sw", "c2", "sig"), ("ac", "c2", "ac"), ("c1", "wl", "ac"), ("c1", "up", "ac"),
    ("c2", "wr", "ac"), ("c2", "up", "ac"), ("bl1", "iv1", "air"), ("bl2", "iv2", "air"), ("iv1", "in1", "air"),
    ("iv2", "in2", "air"), ("ace", "ph", "ac"), ("ph", "prb", "ac"), ("ace", "wh", "ac"), ("wh", "cas", "sig")],
 "Each controller heats alternate segments, so the loss of one leaves every other segment heated.")

# ---------------------------------------------------------------- 30 LHP
S("LHP", "Lightning and HIRF Protection", 6, {
    "nose": B(0, 0, "NOSE, RADOME", "attachment", "zone", "110"),
    "wt": B(0, 1, "WINGLET TIPS", "attachment", "zone", "650/750"),
    "nac": B(0, 2, "NACELLES, PYLONS", "metallic", "zone", "510/530"),
    "div": B(1, 0, "DIVERTER STRIPS", "eight", zone="110"),
    "foil": B(1, 1, "SKIN FOIL", "expanded metal"),
    "crn": B(2, 1, "CURRENT RETURN", "spar caps, floor|beams, raceways"),
    "jmp": B(3, 0, "BONDING JUMPERS", "panel joints"),
    "bs": B(3, 1, "BONDING STRAPS", "every conductive part"),
    "shd": B(3, 2, "HARNESS SHIELDS", "bonded both ends"),
    "tank": B(3, 3, "TANK FASTENERS", "seals, gaskets", zone="620/720/430"),
    "exit": B(4, 1, "EXIT AREAS", "trailing edges", "zone"),
    "eq": X(4, 2, "EQUIPMENT", "every system"),
}, [("nose", "div", "struct"), ("div", "crn", "struct"), ("wt", "foil", "struct"), ("foil", "crn", "struct"),
    ("nac", "crn", "struct"), ("crn", "jmp", "struct"), ("crn", "bs", "struct"), ("crn", "exit", "struct"),
    ("bs", "shd", "struct", "v"), ("shd", "eq", "struct"), ("bs", "tank", "struct")],
 "The skin is largely carbon composite, so the current paths are designed in rather than provided by the skin.")

# ---------------------------------------------------------------- 31 APU
S("APU", "Auxiliary Power Unit", 6, {
    "fue": X(0, 0, "LEFT FEED", "FUE, zone 420"),
    "bat": X(0, 2, "MAIN BATTERY", "EMP, start"),
    "pnl": B(0, 3, "APU PANEL", "start, bleed", "crew", "120"),
    "fsv": B(1, 0, "APU FUEL VALVE", "fire handle", zone="420"),
    "ecu": B(1, 2, "APU CONTROL", "speed, protection", zone="450"),
    "st": B(1, 3, "STARTER", None, zone="450"),
    "id": B(2, 1, "INTAKE DOOR", "upper tail cone", zone="450"),
    "gt": B(2, 0, "GAS TURBINE", "single shaft", zone="450"),
    "gb": B(3, 0, "GEARBOX", None, zone="450"),
    "gen": B(4, 0, "GENERATOR", None, zone="450"),
    "lc": B(3, 2, "LOAD COMPRESSOR", None, zone="450"),
    "bv": B(4, 2, "APU BLEED VALVE", None, zone="450"),
    "eps": X(5, 0, "EPS", "bus tie"),
    "ecs": X(5, 2, "CROSSBLEED", "ECS, engine start"),
    "fpr": X(3, 3, "FPR", "loops, bottle"),
}, [("fue", "fsv", "fuel"), ("fsv", "gt", "fuel", "v"), ("bat", "ecu", "dc"), ("pnl", "ecu", "sig"), ("ecu", "st", "sig", "v"),
    ("st", "gb", "mech"), ("ecu", "id", "sig"), ("gt", "gb", "mech"), ("gb", "gen", "mech"), ("gb", "lc", "mech", "v"),
    ("lc", "bv", "air"), ("gen", "eps", "ac"), ("bv", "ecs", "air"), ("fpr", "ecu", "sig")],
 "One APU in a fire proof bay between and below the engine exhausts; it shuts down on fire, overspeed, low oil pressure or high temperature.",
 [("APU BAY 450", 1, 0, 4, 3)])

# ---------------------------------------------------------------- 32 COM
S("COM", "Communications System", 6, {
    "v1": B(0, 0, "VHF 1", "DC essential", zone="130"), "v2": B(0, 1, "VHF 2", "DC bus 2", zone="130"),
    "v3": B(0, 2, "VHF 3", "datalink", zone="130"),
    "h1": B(0, 3, "HF 1 + COUPLER", "AC bus 1", zone="130/750"), "h2": B(0, 4, "HF 2 + COUPLER", "AC bus 4", zone="130/750"),
    "sat": B(0, 5, "SATCOM", "conformal antenna", zone="240"),
    "dl": B(1, 4, "DATALINK FUNCTION", "ATS, operator", zone="130"),
    "amu": B(2, 1, "AUDIO MANAGEMENT", "channels 1 and 2", zone="130"),
    "acp": B(3, 0, "AUDIO PANELS", "three", "crew", "120"),
    "hs": B(4, 0, "HEADSETS, SPEAKERS", None, "crew", "120"),
    "cab": X(3, 2, "CABIN INTERPHONE, PA", "CAB"),
    "rec": X(4, 2, "VOICE RECORDING", "REC"),
    "avi": X(3, 4, "AVI", "messages on display"),
}, [("v1", "amu", "sig"), ("v2", "amu", "sig"), ("v3", "dl", "sig"), ("h1", "amu", "sig"), ("h2", "dl", "sig"),
    ("sat", "dl", "sig"), ("dl", "avi", "sig"), ("amu", "acp", "sig"), ("acp", "hs", "sig"), ("amu", "cab", "sig"),
    ("cab", "rec", "sig")],
 "One VHF radio and one audio channel are on the essential bus.")

# ---------------------------------------------------------------- 33 CAB
S("CAB", "Cabin Systems", 6, {
    "eps": X(0, 0, "AC BUS 2 / AC BUS 3", "galley feeders"),
    "dce": X(0, 3, "DC ESSENTIAL", "emergency lighting"),
    "ap1": B(0, 1, "ATTENDANT PANEL FWD", None, "crew", "210"),
    "ap2": B(0, 2, "ATTENDANT PANEL AFT", None, "crew", "230"),
    "cms": B(1, 1, "CABIN MANAGEMENT", "DC 1, DC ESS", zone="230"),
    "gal": B(2, 0, "GALLEYS", "four", zone="210/230"),
    "lt": B(2, 1, "CABIN LIGHTING", "reading lights", zone="221-225"),
    "pa": B(2, 2, "PASSENGER ADDRESS", "emergency channel", zone="all"),
    "el": B(2, 3, "EMERGENCY LIGHTING", "about 30 units", zone="210-230"),
    "seat": B(3, 1, "SEATS", "250, five bays", zone="221-225"),
    "temp": X(3, 2, "ECS", "bay temp selection"),
    "lav": B(3, 0, "LAVATORIES", "six, vacuum waste", zone="210/230"),
    "wat": B(4, 0, "POTABLE WATER TANK", None, zone="330"),
    "com": X(3, 3, "COM", "PA source"),
    "cpc": X(4, 2, "CPC", "seat belt, oxygen signs"),
}, [("eps", "gal", "ac"), ("ap1", "cms", "sig"), ("ap2", "cms", "sig"), ("cms", "lt", "sig"), ("cms", "pa", "sig"),
    ("cms", "temp", "sig"), ("dce", "el", "dc"), ("lt", "seat", "sig"), ("gal", "lav", "sig"), ("lav", "wat", "sig"),
    ("com", "pa", "sig"), ("cpc", "cms", "sig")],
 "Emergency lighting units each carry their own battery, charged from the essential bus.")

# ---------------------------------------------------------------- 34 DRS
S("DRS", "Doors System", 6, {
    "d1l": B(0, 0, "DOOR 1L", "plug, assist bottle", zone="210"), "d1r": B(0, 1, "DOOR 1R", "plug, assist bottle", zone="210"),
    "d2l": B(0, 2, "DOOR 2L", "plug, assist bottle", zone="230"), "d2r": B(0, 3, "DOOR 2R", "plug, assist bottle", zone="230"),
    "cdl": B(0, 4, "CARGO DOOR L", "8 latches, 4 locks", zone="250"), "cdr": B(0, 5, "CARGO DOOR R", "8 latches, 4 locks", zone="260"),
    "hat": B(0, 6, "SERVICE HATCHES", "six", zone="various"),
    "act": B(1, 4, "LATCH, LOCK ACTS", "AC 2, AC 3", zone="250/260"),
    "vd": B(1, 5, "VENT DOORS", "close on all locks", zone="250/260"),
    "sa": B(2, 1, "SENSOR SETS A", "every door", zone="doors"),
    "sb": B(2, 4, "SENSOR SETS B", "every door", zone="doors"),
    "m1": B(3, 1, "MONITOR UNIT 1", "DC bus 1", zone="130"),
    "m2": B(3, 4, "MONITOR UNIT 2", "DC bus 2", zone="130"),
    "cas": X(5, 1, "CAS, AVI", "door synoptic"),
    "cpc": X(5, 4, "CPC", "no pressurisation|if not locked"),
    "evc": X(1, 0, "EVC SLIDES", "on doors 1 and 2"),
}, [("d1l", "sa", "sig"), ("d1r", "sa", "sig"), ("d2l", "sa", "sig"), ("d2r", "sb", "sig"), ("cdl", "act", "mech"),
    ("cdr", "act", "mech", "v"), ("act", "sb", "sig"), ("vd", "sb", "sig"), ("hat", "sb", "sig"), ("sa", "m1", "sig"),
    ("sb", "m2", "sig"), ("m1", "cas", "sig"), ("m2", "cpc", "sig"), ("d1l", "evc", "struct")],
 "Every door has two sensor sets read by different monitoring units. A cargo door's vent door closes only when every lock is in.")

# ---------------------------------------------------------------- 35 EVC
S("EVC", "Evacuation System", 6, {
    "sigfd": B(0, 0, "EVAC SIGNAL", "flight deck", "crew", "120"),
    "sigc": B(0, 1, "EVAC SIGNAL", "cross aisles", "crew", "210/230"),
    "dce": X(0, 3, "DC ESSENTIAL", "charging"),
    "hrn": B(1, 0, "HORNS, LIGHTS", "crew stations", zone="210/230"),
    "d1": X(1, 2, "DOORS 1L, 1R", "armed mode"),
    "d2": X(1, 4, "DOORS 2L, 2R", "armed mode"),
    "s1": B(2, 2, "SLIDE RAFTS FWD", "double lane, bottles", zone="210"),
    "s2": B(2, 4, "SLIDE RAFTS AFT", "double lane, bottles", zone="230"),
    "fpm": B(2, 3, "FLOOR PATH MARKING", "photoluminescent", zone="all bays"),
    "ex": B(2, 1, "EXIT SIGNS", "about 20, own batt.", zone="all bays"),
    "out": B(4, 3, "GROUND OR WATER", "sills above|static waterline", "zone"),
}, [("sigfd", "hrn", "sig"), ("sigc", "hrn", "sig", "v"), ("dce", "ex", "dc"), ("d1", "s1", "mech"), ("d2", "s2", "mech"),
    ("s1", "out", "struct"), ("s2", "out", "struct"), ("fpm", "out", "struct")],
 "The doors are at the two ends of a wide cabin, so some seats are a long way from a door.")

# ---------------------------------------------------------------- 36 CRG
S("CRG", "Cargo Handling and Restraint", 6, {
    "acl": X(0, 0, "AC BUS 2", "left hold"), "acr": X(0, 3, "AC BUS 3", "right hold"),
    "cpl": B(1, 0, "CONTROL PANEL L", "by the door", zone="250"),
    "cpr": B(1, 3, "CONTROL PANEL R", "by the door", zone="260"),
    "pdl": B(2, 0, "DRIVE UNITS L", "twelve", zone="250"),
    "pdr": B(2, 3, "DRIVE UNITS R", "twelve", zone="260"),
    "rfl": B(3, 0, "ROLLER FLOOR L", "6 positions", zone="250"),
    "rfr": B(3, 3, "ROLLER FLOOR R", "6 positions", zone="260"),
    "lkl": B(4, 0, "RESTRAINT LOCKS L", "24", zone="250"),
    "lkr": B(4, 3, "RESTRAINT LOCKS R", "24", zone="260"),
    "nl": B(3, 1, "BULK NET L", None, zone="250"),
    "nr": B(3, 4, "BULK NET R", None, zone="260"),
    "wb": X(5, 1, "WEIGHT AND BALANCE", "AVI load control"),
    "cg": X(5, 2, "FCS, FUE", "centre of gravity"),
    "fpr": X(1, 1, "LINER, SMOKE DET.", "FPR"),
}, [("acl", "cpl", "ac"), ("acr", "cpr", "ac"), ("cpl", "pdl", "sig"), ("cpr", "pdr", "sig"), ("pdl", "rfl", "mech"),
    ("pdr", "rfr", "mech"), ("rfl", "lkl", "mech"), ("rfr", "lkr", "mech"), ("lkl", "wb", "sig"), ("lkr", "wb", "sig"),
    ("wb", "cg", "sig", "v")],
 "Cargo position matters to trim on a tailless aircraft with a narrow centre of gravity range.",
 [("LEFT HOLD 250", 1, 0, 4, 1), ("RIGHT HOLD 260", 1, 3, 4, 4)])

# ---------------------------------------------------------------- 37 LGT
S("LGT", "Exterior Lighting", 6, {
    "pnl": B(0, 0, "LIGHT SWITCHES", "overhead panel", "crew", "120"),
    "ac1": X(0, 1, "AC BUS 1 / AC BUS 4", "EPS"), "ac2": X(0, 3, "AC BUS 2 / AC BUS 3", "EPS"),
    "ldg": X(0, 4, "LDG", "taxi light logic"),
    "nav": B(2, 0, "NAVIGATION LIGHTS", "six", zone="650/750/450"),
    "ac": B(2, 1, "ANTI COLLISION", "six strobes", zone="650/750/450"),
    "land": B(2, 2, "LANDING LIGHTS", "four", zone="140/150"),
    "taxi": B(2, 3, "TAXI, TURNOFF", "three", zone="140"),
    "scan": B(2, 4, "WING / ENGINE SCAN", "two", zone="120"),
    "logo": B(2, 5, "LOGO LIGHTS", "two", zone="650/750"),
}, [("pnl", "nav", "sig"), ("ac1", "nav", "ac"), ("ac1", "ac", "ac"), ("ac1", "land", "ac"), ("ac2", "taxi", "ac"),
    ("ac2", "scan", "ac"), ("ac2", "logo", "ac"), ("ldg", "taxi", "sig")],
 "Each light is a separate LED unit; navigation and anti collision lights are duplicated at each position.")

# ---------------------------------------------------------------- 38 REC
S("REC", "Recording and Maintenance System", 6, {
    "sys": X(0, 0, "ALL SYSTEMS", "both network planes"),
    "aud": X(0, 2, "AUDIO", "COM audio management"),
    "fda1": B(1, 0, "DATA ACQUISITION 1", "cabinet 1", zone="130"),
    "fda2": B(1, 1, "DATA ACQUISITION 2", "cabinet 2", zone="130"),
    "r1": B(3, 0, "RECORDER FORWARD", "25 h data + audio", zone="130"),
    "rips": B(4, 0, "INDEPENDENT SUPPLY", None, zone="130"),
    "r2": B(3, 2, "RECORDER AFT", "25 h data + audio", zone="450"),
    "ulb": B(4, 2, "LOCATOR BEACONS", "one each", zone="130/450"),
    "cmf": B(2, 3, "CENTRAL MAINTENANCE", "fault history", zone="130"),
    "dl": X(4, 3, "DATALINK", "COM"),
    "md": X(4, 4, "FLIGHT DECK, GATE", "reports"),
    "dce": X(2, 1, "DC ESSENTIAL", "forward recorder"),
    "dc2": X(2, 2, "DC BUS 2", "aft recorder"),
}, [("sys", "fda1", "net"), ("sys", "fda2", "net", "v"), ("fda1", "r1", "sig"), ("fda2", "r2", "sig"), ("aud", "r2", "sig"),
    ("r1", "rips", "dc"), ("r2", "ulb", "sig"), ("fda2", "cmf", "sig"), ("cmf", "dl", "sig"), ("cmf", "md", "sig"),
    ("dce", "r1", "dc"), ("dc2", "r2", "dc")],
 "Each recorder records the full set; the forward recorder has its own independent power supply.")
