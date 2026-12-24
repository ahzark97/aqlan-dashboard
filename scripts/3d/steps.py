# The four little scenes under "Get started in 4 steps". Each stands on the
# same plate, so the four read as one set. The page puts a real Kozin card
# below them, and a message beside the phone of the third.
import math
from kit import at, arch, ball, box, cyl, lathe, path, person, rod, rounded, slab, tube

STEP_SHAPE = 1.62  # width against height of the pictures


def plate():
    slab(rounded(4.3, 1.9, 0.6), -0.16, "teal_mid", (0, 0, -0.04), 0.05, flat=True)
    slab(rounded(4.12, 1.72, 0.52), -0.08, "cream", (0, 0, 0), 0.02, flat=True)


def room(wall="teal_soft", frame="cream", bed="teal"):
    """One open room, 0.84 wide and 0.7 high."""
    box((0, 0.36, 0.35), (0.84, 0.06, 0.7), wall, 0.015)
    for s in (-1, 1):
        box((0.4 * s, 0, 0.35), (0.06, 0.78, 0.7), frame, 0.015)
    for z in (0.03, 0.68):
        box((0, 0, z), (0.86, 0.8, 0.06), frame, 0.015)
    box((0, 0, 0.065), (0.74, 0.7, 0.02), "floor", 0.004, 1)
    box((-0.14, 0.1, 0.14), (0.42, 0.42, 0.1), "wood", 0.02)
    box((-0.1, 0.1, 0.21), (0.34, 0.4, 0.08), bed, 0.03, 3)
    box((-0.29, 0.1, 0.22), (0.1, 0.3, 0.07), "white", 0.03, 3)
    box((0.2, 0.325, 0.42), (0.2, 0.02, 0.24), "window", 0.008, 1)


def tag():
    """A price tag with a percent sign, hanging from its string."""
    shape = [(-0.2, 0), (0.2, 0), (0.2, 0.42), (0.1, 0.56), (-0.1, 0.56), (-0.2, 0.42)]
    slab(shape, 0.07, "teal", (0, 0, 0), 0.025)
    cyl((0, 0, 0.45), 0.04, 0.03, "cream", seg=14, axis="y")
    for x, z in ((-0.075, 0.3), (0.075, 0.12)):
        cyl((x, -0.005, z), 0.045, 0.03, "white", seg=14, axis="y")
    rod((-0.08, -0.01, 0.08), (0.08, -0.01, 0.34), 0.018, "white", 8)


def setup():
    # rooms as building blocks; the special one is just being put in place
    plate()
    with at(-0.62, 0.12, 0.0):
        for f in range(2):
            for k in range(3):
                if (f, k) != (1, 2):
                    with at((k - 1) * 0.88, 0, f * 0.72):
                        room(bed="gold" if (f + k) % 2 else "teal")
        for k in (0, 1):  # a bit of roof over the finished rooms
            box(((k - 1) * 0.88, 0, 1.47), (0.92, 0.92, 0.09), "teal", 0.03)
    with at(0.42, 0.1, 1.12):
        with at(turn=-10):
            room(wall="gold_soft", frame="gold", bed="teal_mid")
            rod((0.4, -0.38, 0.62), (0.56, -0.44, 0.5), 0.014, "teal", 8)
            with at(0.58, -0.46, -0.02):
                tag()
    for x in (-0.24, 0.0, 0.24):  # where it goes
        rod((0.26 + x, -0.34, 0.86), (0.26 + x, -0.34, 0.98), 0.022, "gold", 8)
    with at(1.62, -0.22, 0, -28, 1.5):  # the owner, plan in hand
        person("gold", "skin_tan", "hair")
        box((0, -0.24, 0.24), (0.34, 0.03, 0.26), "white", 0.01, 1, (-24, 0, 0))
        box((0, -0.262, 0.245), (0.2, 0.02, 0.1), "teal_soft", 0.004, 1, (-24, 0, 0))


def tenant():
    # a new tenant at the open door, with the papers beside
    plate()
    with at(-1.18, 0.3, 0, 8, 1.06):
        slab([(-0.95, 0), (-0.44, 0)] + [(-x, z) for x, z in arch(0.88, 1.5)[2:]] + [(0.44, 0), (0.95, 0), (0.95, 1.92), (-0.95, 1.92)], 0.2, "cream_dark", (0, -0.1, 0), 0.02)
        slab(arch(0.88, 1.5), 0.03, "bulb_soft", (0, 0.07, 0))
        with at(-0.43, -0.1, 0, -58):
            slab([(x + 0.43, z) for x, z in arch(0.86, 1.48)], 0.08, "teal_mid", (0, -0.04, 0), 0.02)
            box((0.43, -0.05, 0.42), (0.5, 0.03, 0.46), "teal", 0.015)
            ball((0.74, -0.09, 0.72), 0.055, "gold", 3)
        for s in (-1, 1):
            rod((1.08 * s, 0, 1.86), (0, 0, 2.3), 0.09, "teal", 12)
        slab([(-0.95, 1.9), (0.95, 1.9), (0, 2.26)], 0.18, "cream_dark", (0, -0.09, 0))
        box((0, -0.36, 0.02), (0.9, 0.42, 0.05), "gold", 0.02)
    with at(0.1, -0.22, 0, 16, 1.75):
        person("teal_mid", "skin", "hair")
        box((0, 0.2, 0.28), (0.26, 0.14, 0.3), "gold", 0.05, 3)  # backpack
    with at(0.62, -0.42, 0.0, 10):  # suitcase
        box((0, 0, 0.36), (0.42, 0.24, 0.56), "gold", 0.07, 4)
        for x in (-0.1, 0.1):
            box((x, -0.02, 0.36), (0.035, 0.24, 0.57), "wood_dark", 0.008)
            rod((x, 0.02, 0.62), (x, 0.02, 0.82), 0.016, "steel", 8)
        rod((-0.1, 0.02, 0.82), (0.1, 0.02, 0.82), 0.022, "ink", 8)
        for x in (-0.14, 0.14):
            cyl((x, 0, 0.05), 0.05, 0.06, "ink", seg=14, axis="x")
    with at(1.42, 0.2, 0.52, -12):  # the ID card
        box((0, 0, 0.42), (1.22, 0.07, 0.84), "white", 0.05, 3)
        box((0, -0.03, 0.75), (1.1, 0.04, 0.1), "teal_mid", 0.015)
        box((-0.34, -0.035, 0.38), (0.36, 0.03, 0.48), "mint", 0.02)
        ball((-0.34, -0.05, 0.46), 0.1, "skin", 3, (1, 0.35, 1))
        ball((-0.34, -0.04, 0.5), 0.11, "hair", 3, (1, 0.3, 0.9))
        ball((-0.34, -0.05, 0.22), 0.15, "teal", 3, (1, 0.3, 0.55))
        for z, w in ((0.56, 0.52), (0.42, 0.4), (0.28, 0.48)):
            box((-0.04 + w / 2, -0.035, z), (w, 0.03, 0.055), "cream_dark", 0.012)
        with at(0.52, -0.09, 0.06):  # checked
            cyl((0, 0, 0), 0.19, 0.08, "gold", seg=28, axis="y", b=0.02)
            path([(-0.085, -0.05, 0.0), (-0.02, -0.05, -0.065), (0.1, -0.05, 0.08)], 0.026, "white", 8)
    for x in (1.0, 1.72):  # its two pegs
        rod((x, 0.24, 0), (x, 0.24, 0.6), 0.03, "gold", 10)


def send():
    # a phone with the chat open; the message itself is real text on the page
    plate()
    with at(-1.18, 0.06, 0.04, 10):
        box((0, 0, 1.16), (1.2, 0.16, 2.3), "teal", 0.13, 4)
        box((0, -0.065, 1.16), (1.06, 0.06, 2.12), "cream", 0.06, 3)
        box((0, -0.085, 2.05), (1.02, 0.04, 0.28), "teal_mid", 0.03, 3)
        cyl((-0.34, -0.11, 2.05), 0.09, 0.03, "gold", seg=22, axis="y")
        box((0.08, -0.105, 2.05), (0.5, 0.03, 0.07), "cream", 0.015)
        for x, z, w, h, m in ((0.12, 1.6, 0.68, 0.42, "teal_soft"), (-0.2, 1.12, 0.52, 0.24, "white"), (0.16, 0.74, 0.6, 0.3, "teal_soft")):
            box((x, -0.115, z), (w, 0.06, h), m, 0.05, 3)
        for x, z, w in ((0.08, 1.68, 0.48), (0.02, 1.54, 0.36), (0.12, 0.78, 0.4)):
            box((x, -0.15, z), (w, 0.02, 0.05), "white", 0.01)
        box((-0.22, -0.15, 1.12), (0.32, 0.02, 0.05), "cream_dark", 0.01)
        box((-0.08, -0.1, 0.3), (0.72, 0.04, 0.17), "white", 0.05, 3)
        cyl((0.4, -0.11, 0.3), 0.105, 0.05, "gold", seg=22, axis="y", b=0.012)
    with at(0.12, -0.2, 0.0, -6):  # the bill
        paper = [(-0.36, 1.02), (0.36, 1.02), (0.36, 0.06), (0.24, 0), (0.12, 0.06), (0, 0), (-0.12, 0.06), (-0.24, 0), (-0.36, 0.06)]
        slab(paper, 0.08, "white", (0, -0.04, 0), 0.015)
        for z, w, m in ((0.84, 0.42, "teal"), (0.66, 0.54, "cream_dark"), (0.52, 0.38, "cream_dark")):
            box((-0.27 + w / 2, -0.045, z), (w, 0.03, 0.065), m, 0.01)
        box((0.08, -0.045, 0.28), (0.4, 0.04, 0.14), "gold", 0.025, 3)
    for x, y, n in ((0.92, 0.02, 6), (1.26, -0.24, 4), (0.82, -0.42, 2)):  # rent coming in
        for k in range(n):
            cyl((x + 0.018 * math.sin(k * 2.1), y, 0.05 + k * 0.1), 0.2, 0.088, "gold_soft" if k % 2 else "gold", seg=26, b=0.02)
    with at(1.72, 0.1, 0.42, -8):  # paid
        cyl((0, 0, 0), 0.36, 0.14, "teal_mid", seg=34, axis="y", b=0.035)
        path([(-0.16, -0.08, 0.0), (-0.04, -0.08, -0.125), (0.19, -0.08, 0.15)], 0.045, "white", 10)
        for p in ((-0.16, -0.08, 0.0), (0.19, -0.08, 0.15)):
            ball(p, 0.045, "white", 2)
    # keeps the room above the bill free for the message
    rod((1.9, 0.6, 2.3), (1.9, 0.6, 2.301), 0.001, "cream", 6)


def run():
    # the rest of the month: a room being fixed, costs written down, profit up
    plate()
    with at(-1.36, 0.16, 0.0, 6, 1.32):
        room(bed="gold")
        box((0, 0, 0.75), (0.92, 0.92, 0.09), "teal", 0.03)
    with at(-0.62, -0.5, 0.0, 8, 0.95):  # the wrench, leaning on the room
        rod((-0.3, 0, 0.14), (0.16, 0, 0.72), 0.085, "gold", 12)
        jaw = [(-0.2, -0.05), (0.02, -0.16), (0.2, -0.05), (0.24, 0.16), (0.1, 0.27), (0.1, 0.07), (-0.07, 0.07), (-0.07, 0.27), (-0.22, 0.17)]
        with at(0.24, 0, 0.82):
            slab([(0.79 * x + 0.61 * z, 0.79 * z - 0.61 * x) for x, z in jaw], 0.15, "gold", (0, -0.075, 0), 0.03)
        cyl((-0.32, 0, 0.16), 0.15, 0.14, "gold", seg=20, axis="y", b=0.03)
        cyl((-0.32, -0.05, 0.16), 0.07, 0.08, "ink", seg=16, axis="y")
    with at(0.42, 0.3, 0.0, -4):  # the report, bars going up
        box((0, 0, 0.98), (1.62, 0.09, 1.72), "white", 0.05, 3)
        box((0, -0.03, 1.72), (1.5, 0.05, 0.13), "teal_mid", 0.015)
        for k, h in enumerate((0.42, 0.62, 0.54, 0.86, 1.08)):
            box((-0.54 + k * 0.27, -0.09, 0.34 + h / 2), (0.17, 0.1, h), "gold" if k == 4 else "teal", 0.02)
        rod((-0.68, -0.09, 0.32), (0.68, -0.09, 0.32), 0.018, "cream_dark", 8)
        for x in (-0.6, 0.6):
            rod((x, 0.05, 0), (x, 0.05, 0.4), 0.035, "wood_dark", 10)
    for x, y, n in ((0.3, -0.5, 2), (0.72, -0.44, 4)):  # what is left over
        for k in range(n):
            cyl((x + 0.018 * math.sin(k * 2.1), y, 0.05 + k * 0.1), 0.2, 0.088, "gold_soft" if k % 2 else "gold", seg=26, b=0.02)
    with at(1.62, -0.24, 0, -26, 1.6):  # the owner, notes in hand
        person("teal_mid", "skin_tan", "hair")
        box((0, -0.24, 0.24), (0.28, 0.03, 0.32), "wood", 0.01, 1, (-24, 0, 0))
        box((0, -0.262, 0.24), (0.22, 0.02, 0.24), "white", 0.004, 1, (-24, 0, 0))


STEPS = {"step-setup": setup, "step-tenant": tenant, "step-send": send, "step-run": run}
