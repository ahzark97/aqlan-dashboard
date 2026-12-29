# The icons of the landing page and the things standing beside its road. Each
# function draws one object on the ground at 0,0, facing the viewer.
import math
from steps import STEPS, STEP_SHAPE
from kit import at, arch, ball, bench, bicycle, box, cart, cat, cyl, gallon, gas, lathe, laundry, mailbox, path, person, pot, rack, rod, scooter, signpost, slab, street_lamp, tree, tube


def rooms():
    # a little cut-open room with its tenant
    box((0, 0.42, 0.62), (1.7, 0.1, 1.24), "teal_soft", 0.03)
    box((-0.8, 0, 0.62), (0.1, 0.94, 1.24), "teal_mid", 0.03)
    box((0, 0, 0.0), (1.8, 1.05, 0.12), "cream", 0.04)
    box((0, 0, 0.065), (1.6, 0.9, 0.02), "floor", 0.004, 1)
    slab([(-1.02, 0), (1.02, 0), (0, 0.62)], 0.95, "teal", (0, -0.42, 1.24), 0.03)
    for y in (-0.5, 0.5):
        for s in (-1, 1):
            rod((1.1 * s, y, 1.23), (0, y, 1.92), 0.07, "gold", 10)
    box((-0.28, 0.12, 0.2), (0.8, 0.5, 0.16), "wood", 0.03)
    box((-0.2, 0.12, 0.3), (0.62, 0.48, 0.14), "coral", 0.05, 3)
    box((-0.58, 0.12, 0.32), (0.16, 0.36, 0.1), "cream", 0.04, 3)
    box((0.35, 0.36, 0.8), (0.42, 0.04, 0.42), "cream", 0.02)
    box((0.35, 0.335, 0.8), (0.32, 0.03, 0.32), "window", 0.01, 1)
    with at(0.42, -0.2, 0.07, 10, 1.05):
        person("gold")


def bills():
    # a chat bubble with a bill in it, ticked off
    outline = [(-0.95, 0.45), (-0.95, 1.5), (-0.7, 1.75), (0.7, 1.75), (0.95, 1.5), (0.95, 0.45), (0.7, 0.2), (-0.35, 0.2), (-0.72, -0.12), (-0.66, 0.2)]
    slab(outline, 0.42, "teal_mid", (0, -0.21, 0), 0.1)
    paper = [(-0.5, 1.5), (0.42, 1.5), (0.42, 0.52), (0.27, 0.42), (0.115, 0.52), (-0.04, 0.42), (-0.195, 0.52), (-0.35, 0.42), (-0.5, 0.52)]
    slab(paper, -0.09, "white", (0, -0.2, 0), 0.015)
    for z, w, m in ((1.3, 0.62, "teal"), (1.08, 0.5, "cream_dark"), (0.9, 0.58, "cream_dark"), (0.72, 0.4, "cream_dark")):
        box((-0.4 + w / 2, -0.3, z), (w, 0.03, 0.075), m, 0.02)
    with at(0.62, -0.36, 0.42):
        cyl((0, 0, 0), 0.33, 0.12, "gold", seg=28, axis="y", b=0.03)
        path([(-0.15, -0.08, 0.0), (-0.04, -0.08, -0.12), (0.17, -0.08, 0.13)], 0.045, "white", 8)
        for p in ((-0.15, -0.08, 0.0), (0.17, -0.08, 0.13)):
            ball(p, 0.045, "white", 2)


def prices():
    # two price tags on one string
    tag = [(-0.42, 0), (0.42, 0), (0.42, 0.95), (0.2, 1.25), (-0.2, 1.25), (-0.42, 0.95)]
    with at(0.28, 0.16, 0.24, -8):
        slab(tag, 0.13, "gold", (0, 0, 0), 0.05)
        cyl((0, 0.0, 1.05), 0.085, 0.06, "cream", seg=16, axis="y")
        cyl((0, -0.03, 1.05), 0.045, 0.03, "ink", seg=14, axis="y")
    with at(-0.3, -0.2, 0.0, 10):
        slab(tag, 0.14, "teal_mid", (0, 0, 0), 0.05)
        cyl((0, 0.0, 1.05), 0.085, 0.06, "cream", seg=16, axis="y")
        cyl((0, -0.03, 1.05), 0.045, 0.03, "ink", seg=14, axis="y")
        for x, z in ((-0.15, 0.68), (0.15, 0.3)):  # percent sign
            cyl((x, -0.01, z), 0.105, 0.07, "white", seg=18, axis="y", b=0.015)
            cyl((x, -0.05, z), 0.05, 0.03, "teal_mid", seg=14, axis="y")
        rod((-0.17, -0.02, 0.22), (0.17, -0.02, 0.76), 0.04, "white", 8)
    tube([(-0.42, -0.2, 1.05), (-0.36, -0.12, 1.45), (-0.12, 0, 1.72), (0.12, 0.1, 1.7), (0.26, 0.16, 1.5), (0.24, 0.18, 1.29)], 0.028, "teal_soft", 10)


def profit():
    # rising bars, a gold line and a small pile of coins
    box((0, 0, 0.05), (1.95, 0.9, 0.12), "cream", 0.05, 3)
    for k, (h, m) in enumerate(((0.42, "teal_soft"), (0.68, "teal_mid"), (0.95, "teal_soft"), (1.32, "teal"))):
        box((-0.68 + k * 0.42, 0.14, 0.1 + h / 2), (0.31, 0.31, h), m, 0.05, 3)
    pts = [(-0.68, -0.1, 0.78), (-0.26, -0.1, 1.04), (0.16, -0.1, 1.28), (0.58, -0.1, 1.72)]
    path(pts, 0.045, "gold", 8)
    for p in pts:
        ball(p, 0.085, "gold", 2)
    for x, y, n in ((0.72, -0.26, 4), (0.4, -0.34, 2)):
        for k in range(n):
            cyl((x + 0.012 * (k % 2), y, 0.15 + k * 0.085), 0.17, 0.075, "gold_soft" if k % 2 else "gold", seg=22, b=0.018)


def repairs():
    # a dripping tap and a wrench
    with at(-0.12, 0.12):
        cyl((-0.62, 0, 1.2), 0.28, 0.1, "cream", seg=24, axis="x", b=0.03)
        tube([(-0.6, 0, 1.2), (-0.2, 0, 1.2), (0.1, 0, 1.2), (0.27, 0, 1.13), (0.33, 0, 0.98), (0.33, 0, 0.84)], 0.125, "steel", 20)
        cyl((0.33, 0, 0.82), 0.155, 0.1, "steel", seg=18, b=0.02)
        cyl((-0.1, 0, 1.4), 0.07, 0.22, "steel", seg=12)
        rod((-0.36, 0, 1.55), (0.16, 0, 1.55), 0.075, "teal", 12)
        lathe([(0, 0.27), (0.04, 0.17), (0.095, 0.05), (0.08, -0.03), (0, -0.07)], "teal_soft", (0.33, 0, 0.47), 16)
        cyl((0.33, 0, 0.03), 0.42, 0.05, "mint", seg=26, b=0.015)
        cyl((0.33, 0, 0.055), 0.24, 0.03, "teal_soft", seg=22, b=0.01)
    with at(-0.5, -0.34, 0.04, 0):
        # wrench lying at an angle
        rod((-0.34, 0, 0.16), (0.36, 0, 0.62), 0.085, "gold", 12)
        jaw = [(-0.2, -0.05), (0.02, -0.16), (0.2, -0.05), (0.24, 0.16), (0.1, 0.27), (0.1, 0.07), (-0.07, 0.07), (-0.07, 0.27), (-0.22, 0.17)]
        with at(0.45, 0, 0.66):
            slab([(0.83 * x + 0.55 * z, 0.83 * z - 0.55 * x) for x, z in jaw], 0.15, "gold", (0, -0.075, 0), 0.03)
        cyl((-0.38, 0, 0.13), 0.16, 0.14, "gold", seg=20, axis="y", b=0.03)
        cyl((-0.38, -0.05, 0.13), 0.075, 0.08, "ink", seg=16, axis="y")


def safe():
    # a padlock with the caretaker beside it
    with at(-0.22, 0.1):
        tube([(-0.32, 0, 0.85), (-0.32, 0, 1.18), (-0.23, 0, 1.41), (0, 0, 1.51), (0.23, 0, 1.41), (0.32, 0, 1.18), (0.32, 0, 0.85)], 0.09, "steel", 20)
        box((0, 0, 0.5), (1.05, 0.46, 0.92), "gold", 0.13, 4)
        cyl((0, -0.24, 0.56), 0.13, 0.05, "teal", seg=20, axis="y", b=0.012)
        slab([(-0.06, 0.54), (0.06, 0.54), (0.09, 0.26), (-0.09, 0.26)], -0.05, "teal", (0, -0.215, 0), 0.012)
    with at(0.62, -0.26, 0, -10, 1.5):
        person("teal_soft", "skin_tan", "hair")
        cyl((0, 0.02, 0.735), 0.165, 0.07, "teal", 0.14, 18)
        box((0, -0.15, 0.71), (0.22, 0.13, 0.02), "teal", 0.008, 1)

# ---- small ones: the tabs, the notes beside the demo, "in every plan", contact

def panel():
    # the dashboard: a board of tiles
    box((0, 0, 0.8), (1.7, 0.2, 1.6), "teal", 0.14, 4)
    for x, z, w, h, m in ((-0.4, 1.1, 0.66, 0.72, "gold"), (0.4, 1.28, 0.66, 0.36, "cream"), (0.4, 0.72, 0.66, 0.6, "teal_soft"), (-0.4, 0.42, 0.66, 0.48, "teal_mid")):
        box((x, -0.12, z), (w, 0.16, h), m, 0.05, 3)


def wallet():
    box((0.1, 0.02, 0.98), (1.25, 0.05, 0.6), "teal_soft", 0.02)
    cyl((-0.42, 0.02, 1.2), 0.3, 0.09, "gold", seg=28, axis="y", b=0.025)
    box((0, 0, 0.55), (1.75, 0.44, 1.1), "wood_dark", 0.14, 4)
    box((0, -0.05, 0.5), (1.6, 0.44, 0.94), "wood", 0.12, 4)
    box((0.62, -0.24, 0.55), (0.62, 0.16, 0.4), "wood_dark", 0.07, 4)
    cyl((0.52, -0.33, 0.55), 0.085, 0.06, "gold", seg=20, axis="y", b=0.015)


def receipt():
    paper = [(-0.6, 1.8), (0.6, 1.8), (0.6, 0.1), (0.4, 0), (0.2, 0.1), (0, 0), (-0.2, 0.1), (-0.4, 0), (-0.6, 0.1)]
    slab(paper, 0.14, "white", (0, -0.07, 0), 0.03)
    for z, w, m in ((1.5, 0.75, "teal"), (1.18, 0.9, "cream_dark"), (0.94, 0.6, "cream_dark"), (0.7, 0.8, "cream_dark")):
        box((-0.45 + w / 2, -0.08, z), (w, 0.05, 0.12), m, 0.02)
    box((0.22, -0.08, 0.38), (0.46, 0.06, 0.2), "gold", 0.04, 3)


def key():
    tube([(0.33 * math.cos(a), 0, 1.35 + 0.33 * math.sin(a)) for a in (2 * math.pi * k / 16 for k in range(17))], 0.115, "gold", 18, 3)
    # its tag: every room has its own key
    rod((-0.2, -0.05, 1.12), (-0.42, -0.08, 0.86), 0.03, "teal", 10)
    box((-0.52, -0.08, 0.6), (0.42, 0.1, 0.56), "teal_mid", 0.06, 3, (0, 14, 0))
    cyl((-0.47, -0.14, 0.76), 0.055, 0.03, "cream", seg=14, axis="y")
    rod((0, 0, 0.92), (0, 0, 0.06), 0.1, "gold", 16)
    for z, w in ((0.14, 0.42), (0.42, 0.32)):
        box((w / 2 + 0.05, 0, z), (w, 0.17, 0.15), "gold", 0.035, 3)


def calendar():
    # the 17th: every tenant has a day of their own
    box((0, 0, 0.72), (1.5, 0.26, 1.44), "white", 0.12, 4)
    box((0, -0.02, 1.28), (1.52, 0.28, 0.4), "teal_mid", 0.11, 4)
    for x in (-0.4, 0.4):
        rod((x, -0.08, 1.32), (x, -0.08, 1.62), 0.055, "gold", 12)
    rod((-0.24, -0.15, 0.82), (-0.24, -0.15, 0.28), 0.062, "teal", 12)
    rod((-0.36, -0.15, 0.72), (-0.24, -0.15, 0.82), 0.062, "teal", 12)
    rod((0.02, -0.15, 0.82), (0.38, -0.15, 0.82), 0.062, "teal", 12)
    rod((0.38, -0.15, 0.82), (0.16, -0.15, 0.28), 0.062, "teal", 12)


def door():
    # an open door: ready for the next tenant
    slab([(-0.6, 0), (-0.44, 0)] + [(-x, z) for x, z in arch(0.88, 1.5)[2:]] + [(0.44, 0), (0.6, 0)] + arch(1.2, 1.68)[2:], 0.24, "cream", (0, -0.12, 0), 0.02)
    slab(arch(0.88, 1.5), 0.03, "bulb_soft", (0, 0.08, 0))
    with at(-0.43, -0.1, 0, -52):
        slab([(x + 0.43, z) for x, z in arch(0.86, 1.48)], 0.08, "teal_mid", (0, -0.04, 0), 0.02)
        box((0.43, -0.05, 0.42), (0.5, 0.03, 0.46), "teal", 0.015)
        ball((0.74, -0.09, 0.72), 0.06, "gold", 3)
    box((0, -0.2, -0.03), (1.4, 0.5, 0.08), "gold", 0.03)


def discount():
    # a round badge with a percent sign
    pts = []
    for k in range(48):
        a, r = 2 * math.pi * k / 48, 0.86 + 0.065 * math.cos(2 * math.pi * k / 48 * 12)
        pts.append((r * math.cos(a), 0.9 + r * math.sin(a)))
    slab(pts, 0.28, "gold", (0, -0.14, 0), 0.05)
    for x, z in ((-0.28, 1.2), (0.28, 0.6)):
        tube([(x + 0.13 * math.cos(a), -0.16, z + 0.13 * math.sin(a)) for a in (2 * math.pi * k / 10 for k in range(11))], 0.055, "white", 12, 3)
    rod((-0.27, -0.16, 0.56), (0.27, -0.16, 1.24), 0.058, "white", 12)


def piggy():
    # deposits, kept apart
    with at(turn=66):
        ball((0, 0, 0.72), 0.62, "teal_soft", 4, (1.18, 0.92, 0.9))
        for x in (-0.38, 0.36):
            for y in (-0.26, 0.26):
                cyl((x, y, 0.16), 0.13, 0.32, "teal_soft", 0.115, 18, b=0.03)
        cyl((-0.74, 0, 0.7), 0.2, 0.18, "teal_mid", seg=24, axis="x", b=0.04)
        for y in (-0.07, 0.07):
            ball((-0.835, y, 0.71), 0.034, "ink", 2)
        for y in (-0.3, 0.3):
            ball((-0.5, y, 0.93), 0.055, "ink", 2)
            slab([(-0.12, 0), (0.12, 0), (-0.08, 0.26)], 0.07, "teal_mid", (-0.3, y * 1.05 - 0.035, 1.14), 0.02)
        box((0.05, 0, 1.275), (0.42, 0.1, 0.03), "ink", 0.01)
        cyl((0.05, 0, 1.46), 0.25, 0.07, "gold", seg=28, axis="y", b=0.02)
        tube([(0.7, 0, 0.8), (0.82, 0.05, 0.86), (0.84, 0.0, 0.74), (0.93, -0.03, 0.8)], 0.035, "teal_soft", 10)


def shield():
    pts = [(0, 1.75), (0.36, 1.6), (0.76, 1.52), (0.76, 0.92), (0.6, 0.46), (0.3, 0.16), (0, 0), (-0.3, 0.16), (-0.6, 0.46), (-0.76, 0.92), (-0.76, 1.52), (-0.36, 1.6)]
    slab(pts, 0.26, "teal_mid", (0, -0.13, 0), 0.05)
    slab([(0.8 * x, 0.8 * z + 0.18) for x, z in pts], 0.06, "teal_soft", (0, -0.18, 0), 0.03)
    tube([(-0.28, -0.22, 0.88), (-0.06, -0.22, 0.64), (0.32, -0.22, 1.16)], 0.075, "white", 14, 1)
    ball((-0.06, -0.22, 0.64), 0.075, "white", 3)


def mail():
    box((0, 0, 0.62), (1.8, 0.28, 1.24), "cream", 0.1, 4)
    slab([(-0.86, 1.2), (0.86, 1.2), (0.1, 0.5), (-0.1, 0.5)], 0.08, "gold_soft", (0, -0.2, 0), 0.035)
    cyl((0, -0.22, 0.56), 0.17, 0.08, "teal_mid", seg=26, axis="y", b=0.025)


def gear():
    # settings
    pts = []
    for k in range(8):
        for da, r in ((-14, 0.68), (-10, 0.9), (10, 0.9), (14, 0.68), (22.5, 0.68)):
            a = math.radians(k * 45 + da)
            pts.append((r * math.cos(a), 0.92 + r * math.sin(a)))
    slab(pts, 0.36, "teal_mid", (0, -0.18, 0), 0.06)
    cyl((0, -0.2, 0.92), 0.46, 0.1, "teal_soft", seg=32, axis="y", b=0.03)
    cyl((0, -0.27, 0.92), 0.27, 0.12, "gold", seg=30, axis="y", b=0.03)


def tenant():
    # someone who lives here
    cyl((0, 0, 0.05), 0.78, 0.12, "gold", seg=36, b=0.035)
    with at(0, 0, 0.1, 0, 1.95):
        person("teal_mid", "skin", "hair")


def house():
    slab([(-0.95, 0), (0.95, 0), (0.95, 1.0), (0, 1.7), (-0.95, 1.0)], 1.0, "cream", (0, -0.5, 0), 0.02)
    for y in (-0.56, 0.56):
        for s in (-1, 1):
            rod((1.12 * s, y, 0.92), (0, y, 1.78), 0.09, "gold", 12)
    for s in (-1, 1):
        box((0.55 * s, 0, 1.37), (1.36, 1.1, 0.07), "teal", 0.02, 1, (0, 37.6 * s, 0))
    slab(arch(0.5, 0.72), -0.05, "gold", (0, -0.5, 0), 0.02)
    ball((0.14, -0.57, 0.34), 0.035, "cream", 1)
    for s in (-1, 1):
        box((0.6 * s, -0.51, 0.62), (0.36, 0.05, 0.36), "gold", 0.02)
        box((0.6 * s, -0.53, 0.62), (0.27, 0.05, 0.27), "bulb_soft", 0.01, 1)
    box((0.55, 0.25, 1.62), (0.22, 0.22, 0.42), "coral", 0.03)


def sandals():
    # a pair of flip-flops, left at the door as at every Indonesian home
    for x, turn in ((-0.21, 7), (0.23, -11)):
        with at(x, 0.02 if x > 0 else -0.04, 0, turn):
            sole = [(0.16 * math.cos(a) * (1.0 if math.sin(a) < 0 else 0.86), 0.42 * math.sin(a)) for a in (2 * math.pi * k / 28 for k in range(28))]
            slab(sole, 0.07, "teal", (0, 0, 0.0), 0.02, flat=True)
            slab([(px * 0.86, py * 0.93) for px, py in sole], 0.03, "cream", (0, 0, 0.065), 0.01, flat=True)
            for side in (-1, 1):
                tube([(0, -0.2, 0.09), (0.07 * side, -0.1, 0.17), (0.15 * side, 0.1, 0.09)], 0.026, "gold", 10)


def parcel():
    # delivered while nobody was home
    with at(0, 0, 0, 14):
        box((0, 0, 0.27), (0.86, 0.6, 0.54), "wood", 0.03)
        box((0, 0, 0.545), (0.16, 0.606, 0.012), "cream", 0.004, 1)
        box((0, -0.302, 0.42), (0.16, 0.012, 0.24), "cream", 0.004, 1)
        box((0.27, -0.303, 0.2), (0.2, 0.012, 0.14), "white", 0.004, 1)
    with at(-0.08, 0.02, 0.555, -8):
        box((0, 0, 0.12), (0.46, 0.36, 0.24), "gold", 0.025)
        box((0, 0, 0.245), (0.09, 0.366, 0.01), "teal", 0.003, 1)


FEATURES = dict(rooms=rooms, bills=bills, prices=prices, profit=profit, repairs=repairs, safe=safe)
ROADSIDE = dict(lamp=street_lamp, scooter=lambda: scooter(), tree=lambda: tree(1.0), laundry=lambda: laundry(), sign=signpost, mailbox=mailbox, house=house, bicycle=bicycle, rack=rack, gallon=gallon, pot=lambda: pot("leaf", 0.5, "gold"), cat=cat, cart=cart, bench=bench, gas=gas, sandals=sandals, parcel=parcel)
SMALL = dict(panel=panel, wallet=wallet, receipt=receipt, home=house, key=key, calendar=calendar, door=door, discount=discount, piggy=piggy, shield=shield, mail=mail, gear=gear, person=tenant)
ALL = {**FEATURES, **SMALL, **STEPS, **{"road-" + k: v for k, v in ROADSIDE.items()}}
