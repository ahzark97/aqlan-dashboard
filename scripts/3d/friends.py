# The company beside the questions on the landing page: a little house that
# asks, and a cat that answers. Each stands on its own round base. What moves
# on the page is a "part", often hanging on another part: an ear on the head,
# the head on the body (see src/app/landing/faq-friends.tsx).
import math
from kit import arch, at, ball, box, cyl, lamp, lathe, part, person, pot, rod, slab, tube

DOOR = 70  # degrees the door stands open while the light is painted


def heart(m="coral"):
    pts = []
    for k in range(28):
        a = 2 * math.pi * k / 28
        pts.append((0.0105 * 16 * math.sin(a) ** 3, 0.0105 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))))
    slab(pts, 0.1, m, (0, -0.05, 0), 0.025)


def home():
    cyl((0, 0, -0.17), 1.3, 0.16, "soil", 1.34, 48, b=0.03)
    cyl((0, 0, -0.05), 1.36, 0.12, "grass", 1.34, 48, b=0.03)
    slab([(-0.3, -1.22), (0.3, -1.22), (0.27, -0.5), (-0.27, -0.5)], 0.02, "path", (0, 0, 0.005), flat=True)
    for x, y, r in ((-0.86, -0.72, 0.17), (-0.66, -0.8, 0.12), (1.02, 0.3, 0.2), (0.98, 0.02, 0.13)):
        ball((x, y, r * 0.55), r, "leaf", 3, (1, 1, 0.8))
    for x, y, m in ((-0.94, -0.42, "pink"), (0.5, -0.98, "gold_soft"), (0.68, -0.9, "pink")):
        rod((x, y, 0), (x, y, 0.13), 0.012, "leaf", 6)
        ball((x, y, 0.15), 0.045, m, 2)
    # sandals by the door: this is a kos
    for x in (0.4, 0.55):
        box((x, -0.72, 0.03), (0.1, 0.22, 0.035), "teal_soft", 0.015, 3)
        rod((x - 0.04, -0.74, 0.055), (x + 0.04, -0.74, 0.055), 0.014, "cream", 6)

    with part("home", away=(0, 0, 0.45)):
        w, h, top = 0.9, 0.98, 1.68
        frame = [(-w, 0), (-0.26, 0)] + [(-x, z) for x, z in arch(0.52, 0.74)[2:]] + [(0.26, 0), (w, 0), (w, h), (0, top), (-w, h)]
        slab(frame, 0.55, "cream", (0, -0.5, 0), 0.0)
        slab([(-w, 0), (w, 0), (w, h), (0, top), (-w, h)], 0.5, "cream", (0, 0.05, 0), 0.0)
        box((0, 0.03, 0.4), (0.6, 0.03, 0.8), "gold_soft", 0, 1)
        lamp((0, -0.3, 0.66), "ffd793", 3.0, 7.0, 0.05)
        box((0, -0.02, 0.0), (1.9, 1.1, 0.06), "cream_dark", 0.02)
        for s in (-1, 1):
            a = math.degrees(math.atan2(top - h, w))
            box((0.53 * s, 0.02, 1.365), (1.38, 1.2, 0.08), "teal", 0.03, 2, (0, a * s, 0))
            for y in (-0.62, 0.66):
                rod((1.1 * s, y, 0.92), (0, y, 1.765), 0.085, "gold", 16)
        rod((0, -0.62, 1.765), (0, 0.66, 1.765), 0.093, "gold", 16)
        cyl((0, -0.5, 1.28), 0.12, 0.05, "gold", seg=24, axis="y", b=0.015)
        cyl((0, -0.53, 1.28), 0.08, 0.02, "bulb_soft", seg=20, axis="y")
        # the two windows look like eyes
        for s, name in ((-1, "eye1"), (1, "eye2")):
            box((0.57 * s, -0.51, 0.62), (0.42, 0.06, 0.42), "gold", 0.05, 3)
            box((0.57 * s, -0.53, 0.62), (0.32, 0.05, 0.32), "bulb_soft", 0.04, 3)
            with at(0.57 * s, -0.565, 0.62), part(name):
                ball((0, 0, 0), 0.085, "ink", 2, (0.85, 0.35, 1.05))
                ball((0.028, -0.025, 0.035), 0.022, "white", 2)
        # a tenant waits behind the door
        with at(0, -0.2, 0.02, size=0.9), part("tenant"):
            person("coral", "skin_tan")
        with at(-0.25, -0.5, 0.03, -DOOR), part("door"):
            slab([(x + 0.25, z) for x, z in arch(0.5, 0.7)], 0.05, "gold", (0, -0.02, 0), 0.012)
            slab([(x + 0.25, z + 0.33) for x, z in arch(0.28, 0.26)], -0.014, "wood", (0, -0.018, 0), 0.004)
            box((0.25, -0.025, 0.18), (0.28, 0.016, 0.18), "wood", 0.006, 1)
            ball((0.42, -0.045, 0.32), 0.03, "cream", 2)
        # a lamp over the door for the night
        rod((0, -0.5, 0.9), (0, -0.6, 0.93), 0.02, "teal", 8)
        ball((0, -0.63, 0.92), 0.05, "bulb", 2)
        lamp((0, -0.95, 0.95), "ffd793", 0, 16, 0.12)
        box((0.55, 0.3, 1.66), (0.24, 0.24, 0.5), "coral", 0.03)
        box((0.55, 0.3, 1.92), (0.3, 0.3, 0.07), "cream", 0.02)
        for k in range(3):
            with at(0.55 + 0.05 * k, 0.3, 2.06 + 0.17 * k), part(f"smoke{k + 1}"):
                r = 0.06 + 0.014 * k
                ball((0, 0, 0), r, "smoke", 3)
                ball((r * 0.8, 0, -r * 0.15), r * 0.7, "smoke", 3)
                ball((-r * 0.8, 0, -r * 0.1), r * 0.65, "smoke", 3)
    lamp((-1.6, -2.4, 1.9), "ffe0b0", 0, 90, 0.5)


HEAD = (0.45, 0.385, 0.375)  # half width, depth and height of the cat's head


def on_head(x, z, out=0.0):
    """A point on the front of the head."""
    y = -HEAD[1] * math.sqrt(max(0.0, 1 - (x / HEAD[0]) ** 2 - (z / HEAD[2]) ** 2))
    return (x, y - out, z)


def cat():
    cyl((0, 0, -0.06), 1.16, 0.1, "teal_mid", 1.16, 56, b=0.03)
    lathe([(0.9, -0.012), (0.9, 0.004), (0.98, 0.004), (0.98, -0.012)], "cream", seg=56)
    lathe([(0.0, 0.002), (0.72, 0.002), (0.72, -0.012)], "teal_soft", seg=48)
    # its bowl
    with at(0.66, -0.56, 0):
        lathe([(0, 0), (0.24, 0), (0.26, 0.03), (0.2, 0.15), (0.17, 0.15), (0.15, 0.1), (0, 0.1)], "coral", seg=28)
        for k in range(9):
            a, r = k * 2.4, 0.032 * math.sqrt(k + 0.5) * 1.1
            ball((r * math.cos(a), r * math.sin(a), 0.125), 0.04, "wood_dark", 2, (1, 1, 0.7))
    # its phone, leaning on a small stand
    with at(-0.62, -0.5, 0.0, 24):
        box((0, 0.02, 0.03), (0.2, 0.18, 0.05), "gold_soft", 0.02)
        box((0, 0, 0.29), (0.29, 0.045, 0.5), "ink", 0.04, 3, (-14, 0, 0))
        box((0, -0.026, 0.285), (0.245, 0.012, 0.44), "screen", 0.004, 1, (-14, 0, 0))
        for k, (x, w, m) in enumerate(((-0.03, 0.15, "white"), (0.03, 0.15, "green"), (-0.045, 0.12, "white"))):
            box((x, -0.034 + 0.024 * (1 - k), 0.39 - k * 0.1), (w, 0.012, 0.06), m, 0.004, 1, (-14, 0, 0))

    with part("body"):
        lathe([(0, 0.0), (0.34, 0.0), (0.42, 0.09), (0.42, 0.22), (0.36, 0.42), (0.27, 0.62), (0.2, 0.78), (0, 0.84)], "gold", seg=32)
        ball((0, -0.17, 0.36), 0.28, "cream", 3, (0.86, 0.8, 1.15))
        for s in (-1, 1):
            ball((0.27 * s, -0.06, 0.18), 0.21, "gold", 3, (0.85, 1.15, 0.95))
            ball((0.26 * s, -0.36, 0.065), 0.1, "gold_soft", 3, (0.95, 1.35, 0.68))
            for z, r in ((0.5, 0.31), (0.38, 0.36)):  # stripes round the back
                tube([(r * math.cos(a) * s, r * math.sin(a), z + 0.03 * math.sin(a)) for a in (-0.1, 0.25, 0.6)], 0.02, "wood", 8, 4)
        tube([(0.13, -0.2, 0.56), (0.15, -0.31, 0.32), (0.13, -0.36, 0.07)], 0.078, "gold", 14)
        ball((0.13, -0.39, 0.06), 0.088, "gold_soft", 2, (1, 1.25, 0.72))
        lathe([(0.2, 0.69), (0.275, 0.7), (0.285, 0.74), (0.265, 0.785), (0.2, 0.79)], "teal_soft", seg=32)
        ball((0, -0.29, 0.695), 0.06, "gold_soft", 2)
        rod((-0.035, -0.345, 0.69), (0.035, -0.345, 0.69), 0.009, "ink", 6)

        # the paw that taps the phone
        with at(-0.17, -0.18, 0.56), part("paw"):
            tube([(0, 0, 0), (-0.1, -0.16, -0.1), (-0.25, -0.29, -0.08)], 0.076, "gold", 14)
            ball((-0.29, -0.325, -0.07), 0.088, "gold_soft", 2, (1.1, 1.1, 0.9))

        with at(0.22, 0.24, 0.1), part("tail1"):
            tube([(0, 0, 0), (0.17, 0.07, -0.02), (0.34, 0.05, 0.01)], 0.086, "gold", 14)
            with at(0.34, 0.05, 0.01), part("tail2", away=(0.4, 0, 0.12)):
                tube([(0, 0, 0), (0.13, -0.03, 0.08), (0.17, -0.05, 0.26)], 0.079, "gold", 14)
                with at(0.17, -0.05, 0.26), part("tail3", away=(0, 0, 0.4)):
                    tube([(0, 0, 0), (0.0, -0.01, 0.12), (-0.06, -0.02, 0.24)], 0.072, "gold", 14)
                    tube([(-0.05, -0.02, 0.22), (-0.08, -0.02, 0.29), (-0.13, -0.02, 0.34)], 0.08, "gold_soft", 14)

        with at(0, -0.02, 0.8), part("head", away=(0, 0, 0.5)), at(0, -0.02, 0.27):
            ball((0, 0, 0), 1, "gold", 3, HEAD)
            ball((0, -0.29, -0.115), 0.17, "cream", 3, (1.2, 0.75, 0.75))
            ball((0, -0.425, -0.055), 0.034, "coral", 2, (1.2, 0.7, 0.8))
            for s in (-1, 1):
                tube([(0, -0.42, -0.095), (0.035 * s, -0.417, -0.135), (0.085 * s, -0.4, -0.125)], 0.011, "ink", 8, 5)
                ball(on_head(0.275 * s, -0.1, -0.03), 0.06, "pink", 2, (1, 0.8, 0.7))
                for dz in (0.03, -0.035):
                    rod((0.26 * s, -0.33, -0.09 + dz * 0.4), (0.56 * s, -0.33, -0.08 + dz * 2.2), 0.007, "wood", 5)
                with at(0.25 * s, 0, 0.25), part("ear1" if s < 0 else "ear2"):
                    tip = [(-0.165 * s, 0.03), (0.13 * s, -0.12), (0.12 * s, 0.27)]
                    slab(tip, 0.14, "gold", (0, -0.09, 0), 0.045)
                    slab([(0.62 * x + 0.02 * s, 0.62 * z + 0.02) for x, z in tip], 0.05, "pink", (0, -0.108, 0), 0.015)
            for x, z0, z1 in ((0, 0.17, 0.34), (-0.1, 0.19, 0.31), (0.1, 0.19, 0.31)):
                tube([on_head(x, z0 + (z1 - z0) * k / 3, -0.004) for k in range(4)], 0.021, "wood", 8, 4)
            with at(0, -0.35, 0.035), part("eyes", away=(7, 0, 3)):
                for s in (-1, 1):
                    x, y, z = on_head(0.165 * s, 0.035)
                    ball((x, y + 0.35, 0), 0.075, "ink", 3, (0.82, 0.42, 1.12))
                    ball((x + 0.022, y + 0.35 - 0.028, 0.032), 0.022, "white", 2)
            with at(0, -0.35, 0.035), part("happy", away=(7, 0, 5)):
                for s in (-1, 1):
                    tube([(on_head(0.165 * s + d, 0)[0], on_head(0.165 * s + d, 0.03, 0.022)[1] + 0.35, z) for d, z in ((-0.075, -0.02), (-0.04, 0.03), (0, 0.045), (0.04, 0.03), (0.075, -0.02))], 0.017, "ink", 8, 4)

    for k, (x, z) in enumerate(((-0.42, 1.5), (0.46, 1.44), (0.06, 1.66))):
        with at(x, -0.25, z), part(f"heart{k + 1}", away=(7, 0, 0)):
            heart()
    lamp((-1.3, -2.3, 1.9), "ffdcae", 0, 190, 0.6)
    with at(-0.62, -0.5, 0.0, 24):
        lamp((0.02, -0.25, 0.4), "9fe8dc", 0, 1.4, 0.1)


# what the still picture shows: the door shut, the cat with open eyes
REST = dict(home=dict(turn=dict(door=DOOR), hide=[]), cat=dict(turn={}, hide=["happy", "heart1", "heart2", "heart3"]))
