# -*- coding: utf-8 -*-
"""Aircraft views for PET-SDD-0001 - Petrel BW-250.

Drawn 2D engineering views, vector, from one planform definition in metres
(x aft from the nose tip, y to the right, z up from the ground). There is no
isometric and no render: a drawn view is honest about being a drawing.
"""
from reportlab.graphics.shapes import (Drawing, Rect, Line, String, Polygon, PolyLine,
                                       Circle, Ellipse)
from reportlab.lib import colors

INK     = colors.HexColor("#1d2b3a")
HAIR    = colors.HexColor("#9aa8b6")
SKIN    = colors.HexColor("#e8edf2")
LABEL   = colors.HexColor("#41546a")
TITLE_C = colors.HexColor("#10263f")
NAC     = colors.HexColor("#d5dde6")

# ---- the aircraft, metres (section 1.2) -----------------------------------
LENGTH, SPAN, HALF, CB = 36.0, 58.0, 29.0, 12.5
ENGINES = [(-3.6, 24.0, 31.5), (3.6, 25.0, 32.5)]   # (y, x front, x rear): engine 2 staggered aft
ENG_Z, ENG_R = 8.0, 1.5


def xLE(y):
    a = abs(y)
    return 10 * (a / CB) ** 2.6 if a <= CB else 10 + 7 * (a - CB) / (HALF - CB)


def xTE(y):
    a = abs(y)
    if a <= 5:
        return 32.0
    if a <= CB:
        return 32 - 3.5 * (a - 5) / (CB - 5)
    return 28.5 - 7.5 * (a - CB) / (HALF - CB)


def thick(y):
    a = abs(y)
    if a <= CB:
        return 5.4 - 1.6 * (a / CB)
    if a <= 15:
        return 3.8 - 2.2 * (a - CB) / (15 - CB)
    return 1.6 - 1.1 * (a - 15) / (HALF - 15)


def zmid(y):
    return 4.0 if abs(y) <= CB else 4.1


def ys(n=116):
    return [-HALF + i * SPAN / n for i in range(n + 1)]


def txt(g, x, y, s, size=5.2, col=LABEL, anchor="start", bold=False):
    t = String(x, y, s, fontSize=size, fillColor=col,
               fontName="Helvetica-Bold" if bold else "Helvetica")
    t.textAnchor = anchor
    g.add(t)


def frame_title(d, w, title, subtitle=None):
    txt(d, 4, d.height - 9, title, 7.6, TITLE_C, bold=True)
    if subtitle:
        txt(d, 4, d.height - 17.5, subtitle, 5.0, LABEL)


def _bounds_ok(d, name, pad=2):
    try:
        x0, y0, x1, y1 = d.getBounds()
    except Exception:
        return
    if x0 < -pad or y0 < -pad or x1 > d.width + pad or y1 > d.height + pad:
        raise SystemExit("figure %s escapes its frame: bounds=(%.1f,%.1f)-(%.1f,%.1f) frame=%dx%d"
                         % (name, x0, y0, x1, y1, d.width, d.height))


def _frame(w, h, title, sub):
    d = Drawing(w, h)
    d.add(Rect(0, 0, w, h, fillColor=colors.HexColor("#fbfcfd"),
               strokeColor=colors.HexColor("#dfe4ea"), strokeWidth=.5))
    frame_title(d, w, title, sub)
    return d


# ---- plan view, nose up: page x = y (span), page y = -x (aft is down) --------
def _planform(P, fill=SKIN, width=.9):
    pts = []
    for y in ys():
        pts += P(xLE(y), y)
    for y in reversed(ys()):
        pts += P(xTE(y), y)
    return Polygon(pts, fillColor=fill, strokeColor=INK, strokeWidth=width)


def _tailcone(P):
    return Polygon(P(32, -1.2) + P(35.2, -0.8) + P(36, -0.3) + P(36, 0.3) + P(35.2, 0.8) + P(32, 1.2),
                   fillColor=SKIN, strokeColor=INK, strokeWidth=.7)


def _clip_box(P, x0, x1, y0, y1, n=24):
    """A zone box clipped to the planform, as a page polygon (or None)."""
    left, right = [], []
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n
        a, b = max(x0, xLE(y)), min(x1, xTE(y) if abs(y) > 1.2 else max(xTE(y), 36.0))
        if a < b:
            left.append((a, y))
            right.append((b, y))
    if len(left) < 2:
        return None
    pts = []
    for x, y in left:
        pts += P(x, y)
    for x, y in reversed(right):
        pts += P(x, y)
    return pts


def _plan(g, s, ox, oy, labels=True):
    def P(x, y): return [ox + y * s, oy - x * s]
    g.add(_planform(P))
    g.add(_tailcone(P))
    # cabin and holds, dashed
    for x0, x1, y0, y1 in ((8.5, 24, -9, 9), (10, 22, -12.5, -9), (10, 22, 9, 12.5)):
        q = _clip_box(P, x0, x1, y0, y1)
        g.add(Polygon(q, fillColor=None, strokeColor=HAIR, strokeWidth=.45, strokeDashArray=[2, 1.6]))
    for yb in (-5.4, -1.8, 1.8, 5.4):
        g.add(Line(*(P(10, yb) + P(22, yb)), strokeColor=HAIR, strokeWidth=.35, strokeDashArray=[1.2, 1.4]))
    # elevon hinge lines
    for sgn in (-1, 1):
        g.add(PolyLine(P(xTE(sgn * 1.5) - 1.5, sgn * 1.5) + P(xTE(sgn * CB) - 1.6, sgn * CB)
                       + P(xTE(sgn * 27.5) - 1.1, sgn * 27.5), strokeColor=HAIR, strokeWidth=.5))
        # slats
        g.add(PolyLine(P(xLE(sgn * 15) + 1.0, sgn * 15) + P(xLE(sgn * 28) + 0.9, sgn * 28),
                       strokeColor=HAIR, strokeWidth=.5))
        # winglet seen from above
        g.add(Polygon(P(17.2, sgn * 28.7) + P(21.4, sgn * 29.0) + P(21.0, sgn * 29.25) + P(17.6, sgn * 29.05),
                      fillColor=NAC, strokeColor=INK, strokeWidth=.6))
    # engines, above the body
    for ey, xf, xr in ENGINES:
        g.add(Polygon(P(xf, ey - ENG_R) + P(xr - 1.2, ey - ENG_R * .9) + P(xr, ey - .55)
                      + P(xr, ey + .55) + P(xr - 1.2, ey + ENG_R * .9) + P(xf, ey + ENG_R),
                      fillColor=NAC, strokeColor=INK, strokeWidth=.8))
    # flight deck windows
    g.add(PolyLine(P(2.6, -1.6) + P(2.1, 0) + P(2.6, 1.6), strokeColor=INK, strokeWidth=1.1))
    if labels:
        px, py = P(-0.6, -HALF)
        txt(g, px, py, "PLAN", 6.2, TITLE_C, bold=True)
        a = P(31, -HALF)[0], P(31, HALF)[0]
        yy = P(37.6, 0)[1]
        g.add(Line(a[0], yy, a[1], yy, strokeColor=HAIR, strokeWidth=.4))
        txt(g, (a[0] + a[1]) / 2, yy - 7, "span 58.0 m", 5.0, LABEL, anchor="middle")


def _profile(g, s, ox, oy):
    """Side view at the centreline. Ground at oy."""
    def X(m): return ox + m * s
    def Z(m): return oy + m * s
    g.add(Line(X(-0.5), Z(0), X(LENGTH + 0.5), Z(0), strokeColor=HAIR, strokeWidth=.6))
    # winglet behind
    g.add(Polygon([X(17.0), Z(4.3), X(20.8), Z(4.3), X(24.6), Z(8.6), X(22.8), Z(8.6)],
                  fillColor=colors.HexColor("#eef2f6"), strokeColor=HAIR, strokeWidth=.5))
    up, lo = [], []
    n = 40
    for i in range(n + 1):
        t = i / n
        k = min(1.0, (t ** .5) * (1 - t) / 0.385)
        x = 32.0 * t
        up += [X(x), Z(4.0 + 0.52 * 5.4 * k)]
        lo += [X(x), Z(4.0 - 0.48 * 5.4 * k)]
    pts = lo + [X(33.2), Z(3.8), X(36.0), Z(4.2), X(36.0), Z(4.7), X(33.0), Z(5.0)]
    for i in range(len(up) - 2, -1, -2):
        pts += [up[i], up[i + 1]]
    g.add(Polygon(pts, fillColor=SKIN, strokeColor=INK, strokeWidth=.9))
    # flight deck window
    g.add(Polygon([X(2.3), Z(5.15), X(4.2), Z(5.85), X(4.4), Z(5.35), X(2.6), Z(4.8)],
                  fillColor=colors.HexColor("#cfe0ee"), strokeColor=HAIR, strokeWidth=.4))
    # cabin floor and holds, dashed
    g.add(Line(X(8.5), Z(3.0), X(24), Z(3.0), strokeColor=HAIR, strokeWidth=.4, strokeDashArray=[2, 1.6]))
    g.add(Line(X(24.3), Z(1.7), X(24.3), Z(6.4), strokeColor=HAIR, strokeWidth=.6))
    txt(g, X(24.3), Z(1.2), "aft pressure wall", 4.4, LABEL, anchor="middle")
    # engine 1 (near side) on its pylon
    xf, xr = ENGINES[0][1], ENGINES[0][2]
    g.add(Polygon([X(xf + 1.5), Z(6.5), X(xr - 1.5), Z(6.5), X(xr - 1.0), Z(ENG_Z - ENG_R + .2),
                   X(xf + 2.0), Z(ENG_Z - ENG_R + .2)], fillColor=NAC, strokeColor=INK, strokeWidth=.6))
    g.add(Polygon([X(xf), Z(ENG_Z - ENG_R), X(xr - 1.4), Z(ENG_Z - ENG_R * .9), X(xr), Z(ENG_Z - .5),
                   X(xr), Z(ENG_Z + .5), X(xr - 1.4), Z(ENG_Z + ENG_R * .9), X(xf), Z(ENG_Z + ENG_R)],
                  fillColor=NAC, strokeColor=INK, strokeWidth=.8))
    # gear
    for gx, r in ((7.0, .45), (18.0, .6), (19.4, .6), (20.8, .6)):
        top = 1.6 if gx > 10 else 2.0
        g.add(Line(X(gx), Z(top), X(gx), Z(r), strokeColor=INK, strokeWidth=1.0))
        g.add(Circle(X(gx), Z(r), r * s, fillColor=colors.HexColor("#4a5568"), strokeColor=INK, strokeWidth=.5))
    txt(g, X(0), Z(9.6), "PROFILE", 6.2, TITLE_C, bold=True)
    txt(g, X(LENGTH), Z(-1.4), "length 36.0 m", 5.0, LABEL, anchor="end")
    txt(g, X(LENGTH) + 3, Z(9.0), "height 9.6 m", 5.0, LABEL)
    g.add(Line(X(LENGTH) + 1, Z(0), X(LENGTH) + 1, Z(9.6), strokeColor=HAIR, strokeWidth=.4))


def _front(g, s, ox, oy):
    """Front elevation. Centreline at ox, ground at oy."""
    def Y(m): return ox + m * s
    def Z(m): return oy + m * s
    g.add(Line(Y(-HALF - .5), Z(0), Y(HALF + .5), Z(0), strokeColor=HAIR, strokeWidth=.6))
    up, lo = [], []
    for y in ys():
        up += [Y(y), Z(zmid(y) + 0.52 * thick(y))]
        lo += [Y(y), Z(zmid(y) - 0.48 * thick(y))]
    pts = up
    for i in range(len(lo) - 2, -1, -2):
        pts += [lo[i], lo[i + 1]]
    for sgn in (-1, 1):
        g.add(Polygon([Y(sgn * 28.7), Z(4.3), Y(sgn * 29.3), Z(4.3), Y(sgn * 29.2), Z(8.6), Y(sgn * 28.9), Z(8.6)],
                      fillColor=NAC, strokeColor=INK, strokeWidth=.6))
    g.add(Polygon(pts, fillColor=SKIN, strokeColor=INK, strokeWidth=.9))
    for ey, _, _ in ENGINES:
        g.add(Rect(Y(ey - .45), Z(6.4), .9 * s, 0.6 * s, fillColor=NAC, strokeColor=INK, strokeWidth=.5))
        g.add(Circle(Y(ey), Z(ENG_Z), ENG_R * s, fillColor=NAC, strokeColor=INK, strokeWidth=.8))
        g.add(Circle(Y(ey), Z(ENG_Z), ENG_R * .62 * s, fillColor=colors.HexColor("#4a5568"), strokeColor=INK, strokeWidth=.4))
    for gy, r in ((-7.5, .6), (7.5, .6), (0, .45)):
        top = 1.6 if gy else 1.6
        g.add(Line(Y(gy), Z(top), Y(gy), Z(r), strokeColor=INK, strokeWidth=1.0))
        g.add(Rect(Y(gy) - 1.3 * s / 2, Z(0), 1.3 * s, 2 * r * s, fillColor=colors.HexColor("#4a5568"),
                   strokeColor=INK, strokeWidth=.5))
    txt(g, Y(-HALF), Z(9.6), "FRONT", 6.2, TITLE_C, bold=True)


def general_arrangement(w=470, h=462):
    d = _frame(w, h, "Petrel BW-250 General Arrangement",
               "Plan, front elevation and profile at one common scale. Dimensions per section 1.2.")
    s = 6.6
    _plan(d, s, ox=w / 2.0, oy=h - 34)
    _front(d, s, ox=w / 2.0, oy=96)
    _profile(d, s, ox=24, oy=18)
    _bounds_ok(d, "general_arrangement")
    return d


# ---- zonal model ----------------------------------------------------------
SERIES = {"1": "#cfe0ee", "2": "#d6e8dc", "3": "#efe2cc", "4": "#e2dcef", "5": "#f0dede",
          "6": "#f3e6d8", "7": "#f3e6d8"}

UPPER = [   # (zone, [(x0, x1, y0, y1), ...], clip to planform)
    ("110", [(0.0, 2.0, -1.5, 1.5)], True), ("120", [(2.0, 5.5, -2.2, 2.2)], True),
    ("150", [(0.0, 8.5, 2.2, 12.5), (0.0, 8.5, -12.5, -2.2), (5.5, 8.5, -2.2, 2.2)], True),
    ("210", [(8.5, 10, -9, 9)], True),
    ("221", [(10, 22, -9, -5.4)], True), ("222", [(10, 22, -5.4, -1.8)], True),
    ("223", [(10, 22, -1.8, 1.8)], True), ("224", [(10, 22, 1.8, 5.4)], True),
    ("225", [(10, 22, 5.4, 9)], True), ("230", [(22, 24, -9, 9)], True),
    ("250", [(8.5, 24, -12.5, -9)], True), ("260", [(8.5, 24, 9, 12.5)], True),
    ("410", [(24, 24.6, -12.5, 12.5)], True), ("420", [(24.6, 30, -12.5, 12.5)], True),
    ("440", [(30, 33, -12.5, 12.5)], True), ("450", [(32.6, 36, -1.2, 1.2)], False),
    ("610", [(8, 26, -15, -12.5)], True), ("620", [(14.5, 22.5, -28, -15)], True),
    ("630", [(0, 14.5, -28, -15)], True), ("640", [(22.5, 30, -28, -15)], True),
    ("710", [(8, 26, 12.5, 15)], True), ("720", [(14.5, 22.5, 15, 28)], True),
    ("730", [(0, 14.5, 15, 28)], True), ("740", [(22.5, 30, 15, 28)], True),
]
LOWER = [
    ("130", [(2.0, 5.5, -2.2, 2.2)]), ("140", [(5.5, 8.5, -1.0, 1.0)]),
    ("310", [(8.5, 12, -6, -1.2)]), ("320", [(8.5, 12, 1.2, 3.5)]),
    ("330", [(8.5, 24, -1.2, 1.2)]), ("340", [(12, 16, -6, -1.2)]),
    ("350", [(12, 16, 1.2, 6)]), ("360", [(16, 19, 1.2, 6)]),
    ("370", [(19, 24, -6, -1.2)]), ("375", [(19, 21.5, 1.2, 3.5)]),
    ("380", [(16, 21, -9, -6)]), ("390", [(16, 21, 6, 9)]),
    ("430", [(24.6, 30, -4, 4)]),
]
ROUTE_COLORS = {
    "R-1": "#2b6cb0", "R-2": "#7d5ba6", "R-3": "#1f9e8f", "R-4": "#0f766e",
    "R-5": "#b3272d", "R-6": "#d2691e", "R-7": "#a16207", "R-8": "#7b8794",
}
ROUTE_NAMES = {
    "R-1": "Flight control channel A, cabin crown", "R-2": "Flight control channel B, systems tunnel",
    "R-3": "Hydraulic systems A and B", "R-4": "Hydraulic system C",
    "R-5": "Main electrical feeders", "R-6": "Fuel feed, crossfeed, trim transfer",
    "R-7": "Bleed air", "R-8": "Avionics network planes A and B",
}
ROUTES_UPPER = {
    "R-1": [[(5.0, 0.5), (8.5, 0.5), (24.0, 0.5), (26.5, 0.5)], [(26.5, -14), (26.5, 14)]],
}
ROUTES_LOWER = {
    "R-2": [[(5.0, -0.5), (24.0, -0.5), (24.6, -0.9), (29.5, -0.9)]],
    "R-3": [[(27.5, -3.6), (24.6, -5.0), (24.0, -7.2), (13.0, -7.2), (12.0, -12.0)],
            [(27.5, 3.6), (24.6, 5.0), (24.0, 7.2), (13.0, 7.2), (12.0, 12.0)],
            [(17.5, 6.0), (17.5, 7.2)]],
    "R-4": [[(23.0, -1.8), (24.6, -1.8), (29.5, -1.8)], [(21.5, -1.8), (21.5, -0.9), (6.5, -0.9), (6.5, -0.2)]],
    "R-5": [[(28.5, -3.6), (24.6, -4.4), (11.5, -4.4)], [(28.5, 3.6), (24.6, 4.4), (10.5, 4.4), (10.5, -2.6)]],
    "R-6": [[(14.5, -12.3), (25.5, -6.0), (26.5, -3.6)], [(14.5, 12.3), (25.5, 6.0), (26.5, 3.6)],
            [(26.5, -3.6), (26.5, 3.6)], [(20.0, -12.3), (26.0, -2.5)], [(20.0, 12.3), (26.0, 2.5)]],
    "R-7": [[(29.0, -3.6), (24.6, -5.6), (16.5, -5.6), (15.0, -4.0)], [(29.0, 3.6), (24.6, 5.6), (16.5, 5.6), (15.0, 4.0)]],
    "R-8": [[(4.5, -1.9), (8.5, -8.0), (24.0, -8.0), (29.5, -9.5)], [(4.5, 1.9), (8.5, 8.0), (24.0, 8.0), (29.5, 9.5)]],
}


def _zone_poly(P, box, clip):
    x0, x1, y0, y1 = box
    if clip:
        return _clip_box(P, x0, x1, y0, y1)
    return P(x0, y0) + P(x0, y1) + P(x1, y1) + P(x1, y0)


def _centroid(pts):
    xs, yy = pts[0::2], pts[1::2]
    return sum(xs) / len(xs), sum(yy) / len(yy)


def _routes(d, P, routes):
    for rid, runs in routes.items():
        col = colors.HexColor(ROUTE_COLORS[rid])
        for run in runs:
            pts = []
            for x, y in run:
                pts += P(x, y)
            d.add(PolyLine(pts, strokeColor=col, strokeWidth=1.5))
        x, y = runs[0][-1]
        px, py = P(x, y)
        txt(d, px + 2.5, py - 6, rid, 5.0, col, bold=True)


def _legend(d, x, y, items, routes, cols=1, colw=150):
    txt(d, x, y, "ZONE-SPANNING ROUTINGS", 5.8, TITLE_C, bold=True)
    for i, rid in enumerate(routes):
        xx = x + (i % cols) * colw
        yy = y - 12 - (i // cols) * 11
        d.add(Line(xx, yy + 2, xx + 12, yy + 2, strokeColor=colors.HexColor(ROUTE_COLORS[rid]), strokeWidth=1.5))
        txt(d, xx + 16, yy, "%s  %s" % (rid, ROUTE_NAMES[rid]), 5.0, LABEL)


def zonal_upper(w=470, h=330):
    d = _frame(w, h, "Zonal Model, Main Deck and Above",
               "Zones of section 3 above the cabin floor, with the engines on their pylons. Routing R-1 runs in the cabin crown.")
    s = 7.2
    ox, oy = w / 2.0, h - 30
    def P(x, y): return [ox + y * s, oy - x * s]
    d.add(_planform(P, fill=colors.HexColor("#ffffff")))
    d.add(_tailcone(P))
    for code, boxes, clip in UPPER:
        col = colors.HexColor(SERIES[code[0]])
        first = None
        for b in boxes:
            q = _zone_poly(P, b, clip)
            if q:
                d.add(Polygon(q, fillColor=col, strokeColor=HAIR, strokeWidth=.4))
                first = first or q
        cx, cy = _centroid(first)
        if code not in ("410",):
            txt(d, cx, cy - 2, code, 5.4 if code != "450" else 4.6, TITLE_C, anchor="middle", bold=True)
    txt(d, P(24.3, 12.5)[0] + 3, P(24.3, 12.5)[1] - 2, "410", 5.0, TITLE_C, bold=True)
    for sgn, code in ((-1, "650"), (1, "750")):
        q = P(17.2, sgn * 28.7) + P(21.4, sgn * 29.0) + P(21.0, sgn * 29.25) + P(17.6, sgn * 29.05)
        d.add(Polygon(q, fillColor=colors.HexColor(SERIES[code[0]]), strokeColor=INK, strokeWidth=.5))
        px, py = P(23.5, sgn * 28.6)
        txt(d, px, py, code, 5.0, TITLE_C, anchor="middle", bold=True)
    for (ey, xf, xr), (nc, pc) in zip(ENGINES, (("510", "520"), ("530", "540"))):
        q = (P(xf, ey - ENG_R) + P(xr - 1.2, ey - ENG_R * .9) + P(xr, ey - .55)
             + P(xr, ey + .55) + P(xr - 1.2, ey + ENG_R * .9) + P(xf, ey + ENG_R))
        d.add(Polygon(q, fillColor=colors.HexColor(SERIES["5"]), strokeColor=INK, strokeWidth=.7))
        cx, cy = _centroid(q)
        txt(d, cx, cy - 2, nc + "/" + pc, 4.6, TITLE_C, anchor="middle", bold=True)
    d.add(Polygon(_clip_box(P, 8.5, 24, -9, 9), fillColor=None, strokeColor=colors.HexColor("#2b6cb0"),
                  strokeWidth=.6, strokeDashArray=[3, 2]))
    txt(d, P(8.0, -9)[0], P(8.0, -9)[1] + 2, "240 cabin crown, over 210 to 230", 4.6, colors.HexColor("#2b6cb0"))
    _routes(d, P, ROUTES_UPPER)
    _legend(d, 10, 44, None, ["R-1"])
    txt(d, 10, 18, "Below the cabin floor: Figure 6-2.", 5.0, LABEL)
    _bounds_ok(d, "zonal_upper")
    return d


def zonal_lower(w=470, h=400):
    d = _frame(w, h, "Zonal Model, Below the Cabin Floor",
               "Zones of section 3 below the cabin floor, on the plan of the centrebody, with routings R-2 to R-8.")
    s = 9.6
    ox, oy = 150, h - 30
    def P(x, y): return [ox + y * s, oy - x * s]
    # centrebody outline only
    pts = []
    yy = [-CB + i * 2 * CB / 50 for i in range(51)]
    for y in yy:
        pts += P(xLE(y), y)
    for y in reversed(yy):
        pts += P(xTE(y), y)
    d.add(Polygon(pts, fillColor=colors.HexColor("#ffffff"), strokeColor=INK, strokeWidth=.9))
    d.add(_tailcone(P))
    d.add(Line(*(P(24.3, -CB) + P(24.3, CB)), strokeColor=INK, strokeWidth=.6, strokeDashArray=[3, 1.5]))
    txt(d, P(24.3, CB)[0] + 3, P(24.3, CB)[1] - 2, "aft pressure wall", 4.6, LABEL)
    d.add(Polygon(_clip_box(P, 8.5, 24, -CB, CB), fillColor=None, strokeColor=HAIR, strokeWidth=.4,
                  strokeDashArray=[2, 1.6]))
    for code, boxes in LOWER:
        col = colors.HexColor(SERIES[code[0]])
        q = _zone_poly(P, boxes[0], False)
        d.add(Polygon(q, fillColor=col, strokeColor=HAIR, strokeWidth=.4))
        cx, cy = _centroid(q)
        txt(d, cx, cy - 2, code, 5.6, TITLE_C, anchor="middle", bold=True)
    for ey, xf, xr in ENGINES:
        d.add(Circle(*P(28.0, ey), 2.2, fillColor=colors.HexColor(SERIES["5"]), strokeColor=INK, strokeWidth=.5))
    _routes(d, P, ROUTES_LOWER)
    _legend(d, 300, 300, None, ["R-2", "R-3", "R-4", "R-5", "R-6", "R-7", "R-8"])
    txt(d, 300, 200, "Circles at the aft centrebody mark where each", 5.0, LABEL)
    txt(d, 300, 191, "pylon meets the upper skin. Routings that", 5.0, LABEL)
    txt(d, 300, 182, "serve the engines rise through the pylons", 5.0, LABEL)
    txt(d, 300, 173, "there (zones 520 and 540).", 5.0, LABEL)
    _bounds_ok(d, "zonal_lower")
    return d
