# The six feature icons and the things standing beside the road on the landing
# page. Each function draws one object on the ground at 0,0, facing the viewer.
from kit import at, arch, ball, box, cyl, lathe, laundry, mailbox, path, person, rod, scooter, signpost, slab, street_lamp, tree, tube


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
    slab(outline, 0.42, "green", (0, -0.21, 0), 0.1)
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
        slab(tag, 0.14, "violet", (0, 0, 0), 0.05)
        cyl((0, 0.0, 1.05), 0.085, 0.06, "cream", seg=16, axis="y")
        cyl((0, -0.03, 1.05), 0.045, 0.03, "ink", seg=14, axis="y")
        for x, z in ((-0.15, 0.68), (0.15, 0.3)):  # percent sign
            cyl((x, -0.01, z), 0.105, 0.07, "white", seg=18, axis="y", b=0.015)
            cyl((x, -0.05, z), 0.05, 0.03, "violet", seg=14, axis="y")
        rod((-0.17, -0.02, 0.22), (0.17, -0.02, 0.76), 0.04, "white", 8)
    tube([(-0.42, -0.2, 1.05), (-0.36, -0.12, 1.45), (-0.12, 0, 1.72), (0.12, 0.1, 1.7), (0.26, 0.16, 1.5), (0.24, 0.18, 1.29)], 0.028, "teal", 10)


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
        rod((-0.36, 0, 1.55), (0.16, 0, 1.55), 0.075, "coral", 12)
        lathe([(0, 0.27), (0.04, 0.17), (0.095, 0.05), (0.08, -0.03), (0, -0.07)], "blue", (0.33, 0, 0.47), 16)
        cyl((0.33, 0, 0.03), 0.42, 0.05, "sky", seg=26, b=0.015)
        cyl((0.33, 0, 0.055), 0.24, 0.03, "blue", seg=22, b=0.01)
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


FEATURES = dict(rooms=rooms, bills=bills, prices=prices, profit=profit, repairs=repairs, safe=safe)
ROADSIDE = dict(lamp=street_lamp, scooter=lambda: scooter(), tree=lambda: tree(1.0), laundry=lambda: laundry(), sign=signpost, mailbox=mailbox, house=house)
ALL = {**FEATURES, **{"road-" + k: v for k, v in ROADSIDE.items()}}
