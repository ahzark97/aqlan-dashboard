# The kos on the landing page, cut open like a doll's house. The rooms match the
# sample rooms in src/app/landing/demo.tsx: same codes, same statuses.
import math
from kit import at, arch, ball, box, cat, cyl, lamp, lathe, laundry, logo, mailbox, part, path, person, pot, rod, rounded, scooter, slab, street_lamp, tree, water_tank

W, D, H = 8.8, 2.5, 1.62      # house width, depth, height of one floor
T, P = 0.14, 0.1              # outer walls and slabs, walls between rooms
BAY = (W - 2 * T - 3 * P) / 4  # inner width of a room
FRONT, BACK = -D / 2, D / 2
TOP = 3 * H

# code: (status, wall colour, who or what is inside)
ROOMS = {
    "3-1": ("terisi", "teal_soft", dict(top="gold", blanket="coral", extra="books")),
    "3-2": ("terisi", "teal_mid", dict(top="pink", blanket="gold_soft", scarf="violet", flip=True, extra="plant")),
    "3-3": ("kosong", "cream_dark", None),
    "3-4": ("dipesan", "gold_soft", None),
    "2-1": ("terisi", "teal_mid", dict(top="blue", blanket="cream", skin="skin_tan", extra="frame", partner="coral")),
    "2-2": ("terisi", "teal_soft", dict(top="coral", blanket="teal", flip=True, extra="guitar")),
    "2-3": ("perbaikan", "coral_soft", None),
    "2-4": ("terisi", "teal_mid", dict(top="gold_soft", blanket="violet", skin="skin_tan", extra="books")),
    "1-1": ("terisi", "teal_soft", dict(top="violet", blanket="gold", scarf="cream", extra="plant")),
    "1-2": ("kosong", "cream_dark", None),
    "1-3": ("keluarga", "sage", None),
}


def bay_x(n):
    return -W / 2 + T + BAY / 2 + (n - 1) * (BAY + P)


def floor_z(n):
    return (n - 1) * H + T


def window(x, z, w=0.62, h=0.62):
    box((x, BACK - T - 0.02, z), (w + 0.12, 0.06, h + 0.12), "cream", 0.02)
    box((x, BACK - T - 0.045, z), (w, 0.03, h), "window", 0.005, 1)
    box((x, BACK - T - 0.065, z), (0.035, 0.03, h), "cream", 0.005, 1)
    box((x, BACK - T - 0.065, z), (w, 0.03, 0.035), "cream", 0.005, 1)


def pendant(glow="bulb", shade="gold", x=0.0, y=0.0):
    z = H - T
    rod((x, y, z), (x, y, z - 0.28), 0.012, "ink", 6, ends=False)
    lathe([(0.03, 0.16), (0.07, 0.15), (0.17, 0), (0.145, 0), (0, 0.08)], shade, (x, y, z - 0.42), 14)
    ball((x, y, z - 0.4), 0.075, glow, 2)


def bed(blanket, bare=False):
    # along the back wall; the pillow end is on the left
    box((0, 0, 0.13), (1.3, 0.72, 0.16), "wood", 0.03)
    box((-0.64, 0, 0.3), (0.07, 0.74, 0.5), "wood", 0.03)
    box((0.02, 0, 0.27), (1.22, 0.66, 0.16), "white", 0.05, 3)
    if bare:
        return
    box((-0.42, 0, 0.385), (0.3, 0.46, 0.11), "cream", 0.05, 3)
    box((0.22, -0.01, 0.315), (0.84, 0.72, 0.16), blanket, 0.05, 3)
    box((-0.17, -0.01, 0.4), (0.13, 0.725, 0.05), "white", 0.02)


def desk():
    box((0, 0, 0.55), (0.62, 0.4, 0.05), "wood", 0.015)
    for x in (-0.27, 0.27):
        for y in (-0.16, 0.16):
            rod((x, y, 0), (x, y, 0.53), 0.02, "wood_dark", 6, ends=False)
    box((0.02, -0.02, 0.585), (0.3, 0.2, 0.02), "steel", 0.006, 1)
    box((0.02, 0.09, 0.68), (0.3, 0.02, 0.2), "ink", 0.008, 1, (-14, 0, 0))
    box((0.02, 0.078, 0.68), (0.26, 0.012, 0.16), "screen", 0.003, 1, (-14, 0, 0))


def books(x, z):
    box((x, BACK - T - 0.11, z), (0.56, 0.2, 0.035), "wood", 0.01)
    for k, (m, h) in enumerate((("coral", 0.2), ("gold", 0.24), ("cream", 0.18), ("teal", 0.23), ("violet", 0.2))):
        box((x - 0.19 + k * 0.075, BACK - T - 0.12, z + 0.02 + h / 2), (0.055, 0.15, h), m, 0.008, 1)


def rug(m, x=0.0, y=-0.55, r=0.52):
    cyl((x, y, 0.012), r, 0.024, m, seg=26)
    cyl((x, y, 0.02), r * 0.72, 0.022, "cream", seg=24)
    cyl((x, y, 0.028), r * 0.6, 0.02, m, seg=24)


def lived_in(code, top, blanket, extra, skin="skin", scarf=None, flip=False, partner=None):
    with at(flip=flip):
        with at(-0.3, BACK - T - 0.4):
            bed(blanket)
        window(-0.28, 0.98)
        with at(0.62, BACK - T - 0.28):
            desk()
        rug("coral" if blanket != "coral" else "teal", 0.05)
        if extra == "books":
            books(0.62, 1.02)
        elif extra == "plant":
            with at(0.8, -0.75):
                pot("leaf", 0.5, "gold")
        elif extra == "frame":
            box((0.62, BACK - T - 0.02, 1.05), (0.4, 0.04, 0.32), "gold", 0.01)
            box((0.62, BACK - T - 0.045, 1.05), (0.32, 0.02, 0.24), "cream", 0.004, 1)
            for x, m in ((0.56, "blue"), (0.68, "coral")):
                ball((x, BACK - T - 0.05, 1.04), 0.05, m, 2, (1, 0.3, 1.2))
        elif extra == "guitar":
            with at(0.8, -0.35, 0.0, 10):
                ball((0, 0, 0.2), 0.17, "wood", 2, (1, 0.35, 1.1))
                ball((0, 0, 0.42), 0.12, "wood", 2, (1, 0.35, 1.1))
                ball((0, -0.045, 0.27), 0.05, "ink", 1, (1, 0.4, 1))
                box((0, 0, 0.72), (0.05, 0.035, 0.5), "wood_dark", 0.008, 1)
        pendant("bulb", "gold", 0.05, -0.3)
    side = -1 if flip else 1
    lamp((0.05 * side, -0.35, 0.98), "ffe2bd", 7, 36)
    if partner:
        with at(-0.22, -0.62, 0.03, -8), part("p" + code):
            person(top, skin, "hair")
        with at(0.27, -0.6, 0.03, 10), part("q" + code):
            person(partner, "skin", "wood_dark")
    else:
        with at(0.12 * side, -0.6, 0.03, 8 * side), part("p" + code):
            person(top, skin, "hair", scarf)


def empty_room():
    with at(-0.3, BACK - T - 0.4):
        bed("", bare=True)
    window(-0.28, 0.98)
    pendant("bulb_off", "cream", 0.05, -0.3)


def booked_room():
    with at(-0.3, BACK - T - 0.4):
        bed("cream")
    window(-0.28, 0.98)
    pendant("bulb_soft", "gold", 0.05, -0.3)
    lamp((0.05, -0.35, 0.98), "ffe0b0", 5, 18)
    # the new tenant's things are already here
    with at(0.42, -0.42, 0, -14):
        box((0, 0, 0.33), (0.44, 0.24, 0.56), "teal", 0.06, 3)
        for z in (0.2, 0.33, 0.46):
            box((0, -0.123, z), (0.3, 0.02, 0.03), "teal_soft", 0.008, 1)
        path([(-0.1, 0, 0.6), (-0.1, 0, 0.8), (0.1, 0, 0.8), (0.1, 0, 0.6)], 0.018, "steel", 6)
        for x in (-0.15, 0.15):
            cyl((x, 0, 0.04), 0.04, 0.05, "ink", seg=10, axis="x")
    box((-0.42, -0.6, 0.17), (0.48, 0.4, 0.34), "wood", 0.02)
    box((-0.42, -0.6, 0.345), (0.08, 0.405, 0.012), "cream", 0.003, 1)
    box((-0.38, -0.56, 0.45), (0.34, 0.3, 0.2), "gold", 0.02)


def repair_room():
    window(-0.42, 0.98)
    pendant("bulb_red", "coral", 0.05, -0.3)
    lamp((0.05, -0.35, 0.98), "ff9a80", 5, 10)
    # ladder
    with at(0.42, 0.05, 0, 6):
        for y, lean in ((-0.26, 1), (0.26, -1)):
            for x in (-0.2, 0.2):
                rod((x, y, 0), (x * 0.72, 0.02 * lean, 1.12), 0.024, "gold", 6)
        for k in range(1, 5):
            z = k * 0.22
            w = 0.2 - 0.056 * k * 0.22
            box((0, -0.26 * (1 - z / 1.12), z), (w * 2, 0.07, 0.03), "gold_soft", 0.008, 1)
        box((0, 0, 1.13), (0.34, 0.2, 0.04), "gold", 0.012)
    # leaking pipe, bucket and puddle
    path([(-0.78, BACK - T - 0.06, 1.42), (-0.78, BACK - T - 0.06, 0.62), (-0.62, BACK - T - 0.06, 0.62), (-0.62, BACK - T - 0.2, 0.62)], 0.035, "steel", 8)
    for z in (0.5, 0.38):
        ball((-0.62, BACK - T - 0.2, z), 0.028, "sky", 1, (1, 1, 1.4))
    with at(-0.62, BACK - T - 0.28):
        lathe([(0, 0), (0.13, 0), (0.17, 0.24), (0.15, 0.24), (0, 0.19)], "blue", seg=14)
        cyl((0, 0, 0.19), 0.145, 0.01, "sky", seg=14)
    cyl((-0.42, -0.28, 0.008), 0.3, 0.012, "sky", seg=18)
    cyl((-0.66, -0.42, 0.008), 0.18, 0.012, "sky", seg=16)
    # toolbox and cone
    with at(-0.3, -0.78, 0, 12):
        box((0, 0, 0.1), (0.4, 0.2, 0.2), "red", 0.02)
        path([(-0.12, 0, 0.2), (-0.12, 0, 0.3), (0.12, 0, 0.3), (0.12, 0, 0.2)], 0.016, "ink", 6)
    with at(0.34, -0.85):
        box((0, 0, 0.02), (0.3, 0.3, 0.04), "coral", 0.01)
        cyl((0, 0, 0.23), 0.11, 0.4, "coral", 0.02, 14)
        cyl((0, 0, 0.22), 0.083, 0.08, "white", 0.066, 14)


def family_room():
    window(0.5, 0.98)
    rug("teal_soft", 0.1, -0.35, 0.58)
    with at(-0.28, BACK - T - 0.42):
        box((0, 0.04, 0.17), (1.16, 0.6, 0.22), "coral", 0.07, 3)
        box((0, 0.24, 0.42), (1.16, 0.2, 0.5), "coral", 0.08, 3)
        for x in (-0.56, 0.56):
            box((x, 0.0, 0.3), (0.18, 0.62, 0.36), "coral", 0.07, 3)
        box((-0.28, 0.06, 0.42), (0.28, 0.14, 0.26), "gold_soft", 0.06, 3, (16, 0, 12))
    box((0.1, -0.4, 0.2), (0.56, 0.34, 0.05), "wood", 0.02)
    for x in (-0.12, 0.32):
        rod((x, -0.4, 0.03), (x, -0.4, 0.18), 0.025, "wood_dark", 6, ends=False)
    lathe([(0, 0), (0.05, 0), (0.055, 0.09), (0.04, 0.09), (0, 0.07)], "cream", (0.05, -0.4, 0.225), 12)
    with at(0.76, 0.4):
        pot("leaf", 0.62, "teal")
    box((-0.45, BACK - T - 0.02, 1.06), (0.34, 0.04, 0.42), "wood", 0.01)
    box((-0.45, BACK - T - 0.045, 1.06), (0.26, 0.02, 0.34), "gold_soft", 0.004, 1)
    pendant("bulb", "cream", 0.05, -0.3)
    lamp((0.05, -0.35, 0.98), "ffe6c6", 6, 27)
    with at(0.62, -0.72, 0.0, -20), part("cat"):
        cat("cream_dark", "wood_dark")


def entrance(x):
    z = T
    y = FRONT + 0.42
    wall = [(-BAY / 2 - 0.02, 0), (-0.42, 0)] + [(-px, pz) for px, pz in arch(0.84, 1.22)[2:]] + [(0.42, 0), (BAY / 2 + 0.02, 0), (BAY / 2 + 0.02, H - T + 0.02), (-BAY / 2 - 0.02, H - T + 0.02)]
    with at(x, y, z):
        slab(wall, 0.12, "cream", (0, 0, 0))
        slab(arch(0.98, 1.3, 14), 0.06, "gold", (0, 0.05, 0), 0.02)
        slab(arch(0.8, 1.2, 14), -0.05, "wood", (0, 0.05, 0), 0.02)
        for side in (-1, 1):
            box((0.17 * side, -0.005, 0.46), (0.24, 0.03, 0.56), "wood_dark", 0.02)
        ball((0.27, -0.03, 0.6), 0.04, "gold", 2)
        for side in (-1, 1):
            with at(0.76 * side, -0.05, 1.02):
                box((0, 0.02, 0), (0.1, 0.08, 0.05), "teal", 0.01)
                ball((0, -0.03, 0.09), 0.075, "street", 2)
        lamp((0, -0.35, 1.15), "ffd793", 1.5, 17)
        box((0, -0.42, -0.05), (1.1, 0.5, 0.1), "cream_dark", 0.02)
        box((0, -0.4, 0.012), (0.66, 0.36, 0.03), "coral", 0.01, 1)
        with at(-0.72, -0.24):
            pot("leaf", 0.52, "teal_mid")


def house():
    # shell: back wall per room in the room's own colour, outer walls, floors
    for n in range(1, 4):
        z = (n - 1) * H
        box((0, 0, z + T / 2), (W, D, T), "cream", 0.025)
        for b in range(1, 5):
            code = f"{n}-{b}"
            colour = ROOMS[code][1] if code in ROOMS else "cream_dark"
            x = bay_x(b)
            box((x, BACK - T / 2, z + T + (H - T) / 2), (BAY + 0.02, T, H - T + 0.02), colour, 0, 1)
            box((x, -0.02, z + T + 0.004), (BAY, D - 0.06, 0.012), "floor", 0, 1)
            for side in (-1, 1):  # painted side walls
                box((x + side * (BAY / 2 - 0.006), 0, z + T + (H - T) / 2), (0.014, D - 0.05, H - T), colour, 0, 1)
            if b < 4:
                box((x + BAY / 2 + P / 2, 0, z + T + (H - T) / 2), (P, D, H - T + 0.02), "cream", 0.02, 1)
        for side in (-1, 1):
            box((side * (W / 2 - T / 2), 0, z + H / 2), (T, D, H), "cream", 0.025)
    box((0, 0, TOP + T / 2), (W + 0.16, D + 0.12, T), "cream", 0.03)

    for code, (status, _, kw) in ROOMS.items():
        n, b = map(int, code.split("-"))
        with at(bay_x(b), 0, floor_z(n) + 0.01):
            if status == "terisi":
                lived_in(code, **kw)
            else:
                {"kosong": empty_room, "dipesan": booked_room, "perbaikan": repair_room, "keluarga": family_room}[status]()
    entrance(bay_x(4))

    # windows on the left wall, seen when the house turns
    for n in (1, 2, 3):
        for y in (-0.5, 0.45):
            z = floor_z(n) + 0.8
            box((-W / 2 - 0.01, y, z), (0.07, 0.62, 0.7), "gold", 0.02)
            box((-W / 2 - 0.03, y, z), (0.05, 0.5, 0.58), "bulb_soft" if (n, y) != (2, 0.45) else "window", 0.01, 1)
            box((W / 2 + 0.01, y, z), (0.07, 0.62, 0.7), "gold", 0.02)
            box((W / 2 + 0.03, y, z), (0.05, 0.5, 0.58), "bulb_soft" if n != 1 else "window", 0.01, 1)

    # roof: a gable with a gold line
    base, rise, half = TOP + T, 1.95, W / 2 + 0.42
    slab([(-half, 0), (half, 0), (0, rise)], D + 0.1, "teal", (0, FRONT - 0.06, base))
    slab([(-half + 1.05, 0.14), (half - 1.05, 0.14), (0, rise - 0.3)], -0.04, "teal_mid", (0, FRONT - 0.055, base), 0.012)
    for y in (FRONT - 0.13, BACK + 0.08):
        for side in (-1, 1):
            rod((side * (half + 0.16), y, base - 0.02), (0, y, base + rise + 0.09), 0.115, "gold", 12)
    slope = math.degrees(math.atan2(rise + 0.1, half + 0.16))
    for side in (-1, 1):
        for k in range(1, 9):  # rows of roof tiles
            f = k / 9
            box((side * (half + 0.1) * (1 - f), 0, base + (rise + 0.05) * f + 0.02), (0.5, D + 0.12, 0.07), "teal" if k % 2 else "teal_mid", 0.02, 1, (0, side * slope, 0))
    with at(0, FRONT - 0.14, base + 0.24, size=0.98):
        logo()
    lamp((0, FRONT - 0.75, base + 0.75), "ffe0b0", 0, 16, 0.25)
    for side in (-1, 1):  # warms the gold line at night
        lamp((side * 2.7, FRONT - 1.0, base + 1.3), "ffdca6", 0, 34, 0.4)

    # little lights along the roof line and the floors
    for k in range(1, 8):
        for side in (-1, 1):
            f = k / 8
            ball((side * (half + 0.1) * (1 - f), FRONT - 0.27, base + (rise + 0.05) * f - 0.05), 0.045, "fairy", 1)


def garden():
    # A front yard deep enough that everything in it stands free: at least its
    # own width of grass around each thing, and nothing right behind the road.
    slab(rounded(11.5, 6.75, 1.2), 0.42, "soil", (0, -1.13, -0.62), 0.08, flat=True)
    slab(rounded(11.7, 6.95, 1.3), 0.2, "grass", (0, -1.13, -0.2), 0.07, flat=True)
    # path to the door, pavement and a strip of road
    box((bay_x(4), -2.3, 0.0), (1.0, 2.2, 0.05), "path", 0.02)
    slab(rounded(10.9, 0.95, 0.42), 0.05, "road", (0, -3.82, -0.01), 0.015, flat=True)
    for k in range(7):
        box((-4.2 + k * 1.4, -3.82, 0.045), (0.6, 0.07, 0.012), "gold_soft", 0.004, 1)
    # low green against the wall only
    for x, y, r in ((-4.0, -1.55, 0.2), (0.75, -1.55, 0.2)):
        ball((x, y, 0.08), r, "leaf_light", 2, (1.25, 0.9, 0.85))
        ball((x + r * 1.2, y + 0.08, 0.06), r * 0.8, "leaf", 2, (1.2, 0.9, 0.85))
    for x, y, m in ((-1.75, -1.6, "pink"), (-1.5, -1.5, "gold"), (1.35, -1.6, "white"), (1.6, -1.5, "pink")):
        rod((x, y, 0), (x, y, 0.17), 0.012, "leaf", 5, ends=False)
        ball((x, y, 0.2), 0.055, m, 1)

    with at(-5.0, -1.9):
        tree(1.12, "tree1")
    with at(5.0, 1.15):
        tree(1.5, "tree2")
    with at(-5.12, 0.55, size=1.08):
        water_tank()
    with at(5.1, -2.65):
        street_lamp()
    with at(-3.1, -2.75, 0.02, 0, 0.92):
        scooter()
    with at(-0.45, -2.3, 0, 6, 0.86):
        laundry("laundry")
    with at(4.2, -2.95, 0, 0, 0.72):
        mailbox()
    with at(1.9, -2.7, 0.02, 14), part("cat2"):
        cat()


def build():
    house()
    garden()


def spots():
    """Where each room's opening is, for the buttons on the page."""
    out = {}
    for code, (status, _, _) in ROOMS.items():
        n, b = map(int, code.split("-"))
        out[code] = [round(bay_x(b), 3), round(floor_z(n) + (H - T) / 2, 3), round(BAY, 3), round(H - T, 3)]
    return out
