"""Draws the pixel art for the Doomsday and Desert skins of the /timer cabinet.

Everything is original and drawn from code, one art pixel at a time, on the grid
the cabinet's moving character uses. Run: python scripts/draw-timer-skins.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'client/public/assets/timer'
W, H = 193, 149
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32
rng = np.random.default_rng(26)


def rgb(code):
    return tuple(int(code[i:i + 2], 16) for i in (0, 2, 4))


def grid(w, h):
    y, x = np.mgrid[0:h, 0:w]
    return x, y, BAYER[y % 4, x % 4]


def ramp(value, colours, dither):
    """Pick from a short palette by value (0-1), dithering between neighbours."""
    v = np.clip(value, 0, 1) * (len(colours) - 1)
    index = np.clip(np.floor(v + dither), 0, len(colours) - 1).astype(int)
    return np.array([rgb(c) for c in colours], np.uint8)[index]


def ridge(w, points):
    xs, ys = zip(*points)
    # Cosine easing keeps crests rounded and troughs soft.
    x = np.arange(w)
    i = np.clip(np.searchsorted(xs, x, 'right') - 1, 0, len(xs) - 2)
    xs, ys = np.array(xs, float), np.array(ys, float)
    t = (x - xs[i]) / (xs[i + 1] - xs[i])
    return ys[i] + (ys[i + 1] - ys[i]) * (1 - np.cos(np.pi * t)) / 2


def save(name, pixels, alpha=None):
    if alpha is not None:
        pixels = np.dstack([pixels, alpha.astype(np.uint8) * 255])
    Image.fromarray(pixels.astype(np.uint8)).save(OUT / name, optimize=True)


def clock_face(img, cx, cy, r, open_sides, hands=False):
    h, w = img.shape[:2]
    x, y, d = grid(w, h)
    dx, dy = x - cx, y - cy
    dist, ang = np.hypot(dx, dy), np.degrees(np.arctan2(dy, dx)) % 360
    face = dist < r
    light = .5 - (dx + dy) / (r * 3.4)
    img[face] = ramp(light * .75, ['06231a', '0a3325', '0e4231', '14533d'], d)[face]
    side = (np.abs(dy) < 13) if open_sides else np.zeros_like(face)
    ring = (dist < r) & (dist >= r - max(2, r * .08)) & ~side
    lit = ramp(light + .15, ['17613f', '2b9560', '4fcf86', 'b4f7c9'], d)
    img[ring] = lit[ring]
    img[(dist >= r) & (dist < r + 1.3) & ~side] = rgb('020c08')
    inner = (np.abs(dist - r * .82) < .5) & ~side
    img[inner] = rgb('1f7550')
    for k in range(12):
        a = np.radians(k * 30)
        if open_sides and k in (0, 6):
            continue
        along, across = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        major = k % 3 == 0
        tick = (along > r * (.66 if major else .73)) & (along < r * .86) & (np.abs(across) < (1.6 if major else .8))
        img[tick] = rgb('a6f0bf' if major else '4fbd80')
    # Cracks wander inwards from the rim, with a lit edge below each one.
    for start, length in ((-52, .55), (148, .5), (66, .42)):
        a, px, py = np.radians(start), cx + r * np.cos(np.radians(start)), cy + r * np.sin(np.radians(start))
        for step in range(int(r * length)):
            a2 = a + np.pi + .9 * np.sin(step * .55) + rng.uniform(-.4, .4)
            px, py = px + np.cos(a2), py + np.sin(a2)
            i, j = int(round(py)), int(round(px))
            if 0 <= i < h - 1 and 0 <= j < w:
                img[i + 1, j] = rgb('2b9560')
                img[i, j] = rgb('010705')
    if hands:
        for deg, size, wide in ((-112, .5, 1.3), (-95, .74, .8)):
            a = np.radians(deg)
            along, across = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
            img[(along > -2) & (along < r * size) & (np.abs(across) < wide)] = rgb('f0bd4f')
        img[dist < 2.4] = rgb('fff0b8')


def tower(img, left, right, top, spire, shade, windows=()):
    """A stone tower: lit from the clock side, coursed brickwork, a slate spire."""
    h, w = img.shape[:2]
    x, y, d = grid(w, h)
    mid, half = (left + right) / 2, (right - left) / 2
    toward = (x - left) / (right - left) if mid < w / 2 else (right - x) / (right - left)
    stone = ['010604', '04120d', '08211a', '0e3327', '1a4d3a']
    body = (x >= left) & (x <= right) & (y >= top)
    img[body] = ramp(toward ** 2 * .85 * shade, stone, d)[body]
    brick = body & ((y % 5 == 0) | ((x + (y // 5 % 2) * 4) % 8 == 0)) & (d > .3)
    img[brick] = rgb('020906')
    edge = body & (toward > 1 - 1.01 / (right - left))
    img[edge] = rgb('3f9a6c' if shade > .8 else '1f5c42')
    lip = (x >= left - 2) & (x <= right + 2) & (y >= top - 2) & (y <= top)
    img[lip] = rgb('0b2a20')
    img[lip & (y == top - 2)] = rgb('3f9a6c' if shade > .8 else '1f5c42')
    if spire:
        reach = (y - (top - 2 - spire)) / spire
        roof = (y < top - 2) & (reach >= 0) & (np.abs(x - mid) <= (half + 2) * np.maximum(reach, 0) ** 1.25)
        side = (x - mid) * (1 if mid < w / 2 else -1)
        img[roof] = ramp(.35 + side / (half * 2.6), ['010604', '061a14', '0d3326', '1f5c42'], d)[roof]
        img[roof & (y % 4 == 0) & (d > .5)] = rgb('010604')
        img[roof & (side > (half + 2) * np.maximum(reach, 0) ** 1.25 - 1.2)] = rgb('3f9a6c' if shade > .8 else '1f5c42')
        img[top - 8 - spire:top - 2 - spire, int(mid)] = rgb('0d3326')
    else:
        teeth = (x >= left - 2) & (x <= right + 2) & (y >= top - 5) & (y < top - 2) & ((x - left) % 6 < 3)
        img[teeth] = rgb('08211a')
    for wx, wy in windows:
        img[wy:wy + 6, wx:wx + 3] = rgb('ffcf6a')
        img[wy + 3:wy + 6, wx:wx + 3] = rgb('d98a33')
        img[wy, [wx, wx + 2]] = rgb('04120d')
        img[wy:wy + 6, wx + 1] = rgb('ffeeb0')


def warden(img, cx, cy, r):
    """The Hour Warden as a giant: a gear for a crown and a violet greatcoat."""
    x, y, d = grid(W, H)
    dx, dy = x - cx, y - cy
    dist, ang = np.hypot(dx, dy), np.degrees(np.arctan2(-dy, dx))
    brass = ['3a2110', '7a4a1c', 'b97a2a', 'f0bd4f', 'ffe9a6']
    # Gear teeth over the top of the head, tallest in the middle.
    tall = 4 + 5 * np.clip(1 - np.abs(ang - 90) / 62, 0, 1)
    tooth = (dist >= r) & (dist < r + tall) & (np.abs(ang - 90) < 64) & ((ang + 5) % 20 < 11)
    band = (dist >= r) & (dist < r + 3) & (np.abs(ang - 90) < 68)
    img[tooth | band] = ramp(.62 - dx / 110 - (dist - r) / 30, brass, d)[tooth | band]
    # Coat: broad shoulders, a standing collar and a brass clasp.
    coat = ['0d0818', '1d1235', '33225a', '513a86', '7b62b4']
    slope = ridge(W, [(0, 149), (30, 146), (52, 124), (76, 112), (116, 112), (140, 124), (162, 146), (192, 149)])
    body = (y >= slope) & (x > 30) & (x < 162)
    fold = np.sin(x / 3.1 + np.sin(y / 9)) * .13
    img[body] = ramp(.5 - dx / 120 - (y - slope) / 80 + fold, coat, d)[body]
    img[body & (y < slope + 1.2)] = rgb('a48fd6')
    for s in (-1, 1):
        lean = 30 + (118 - y) * .35
        collar = (dx * s > 14) & (dx * s < lean) & (y > 104 - (dx * s - 14) * .55) & (y < 128 - (dx * s - 14) * .4)
        img[collar] = ramp(.6 - dx / 90 + (118 - y) / 60, coat, d)[collar]
        img[collar & (y < 105.5 - (dx * s - 14) * .55)] = rgb('f0bd4f')


def glare(img, cx, cy):
    """Two furnace-bright eyes under heavy lids, above the countdown."""
    x, y, _ = grid(W, H)
    for s in (-1, 1):
        ex, ey = (x - cx) * s - 16, y - cy + 19
        socket = (np.abs(ex) < 9) & (ey > -5 - ex * .42) & (ey < 5)
        img[socket] = rgb('03100b')
        eye = (np.abs(ex) < 7) & (ey > -2 - ex * .42) & (ey < 3)
        img[eye] = rgb('f0912c')
        img[eye & (np.abs(ex) < 5) & (ey > -.5 - ex * .3) & (ey < 2)] = rgb('ffe08a')


def grip(img, left, top, flip):
    """A gauntlet closed over the castle wall."""
    x, y, d = grid(W, H)
    for k in range(4):
        fx = left + k * 5
        lift = (1, 0, 0, 2)[k if not flip else 3 - k]
        finger = (x >= fx) & (x < fx + 5) & (y >= top + lift) & (y < top + 12 + lift)
        img[finger] = ramp(.72 - (x - fx) / 9 - (y - top) / 34, ['2a170c', '6b3f18', 'b97a2a', 'f0bd4f', 'ffe9a6'], d)[finger]
        img[finger & ((x == fx + 4) | (y == top + 6 + lift) | (y == top + 11 + lift))] = rgb('1a0d08')


def doomsday():
    x, y, d = grid(W, H)
    # Cloud banks: sums of sines, brightest around the clock.
    cloud = sum(np.sin(x / a + y / b + c) for a, b, c in ((19, 7, 0), (11, -5, 2), (31, 4, 4), (7, 9, 1))) / 4
    near = 1 - np.hypot((x - 96) / 105, (y - 74) / 80)
    img = ramp(.2 + near * .55 + cloud * .15 + np.clip((y - 60) / 130, 0, .4), ['020b08', '05190f', '08291c', '0d3d2a', '15573b', '217a50'], d)
    warden(img, 96, 74, 43)
    clock_face(img, 96, 74, 43, True)
    glare(img, 96, 74)
    for points in ([(33, 14), (27, 26), (34, 30), (28, 41), (31, 44), (24, 58)], [(161, 18), (168, 31), (161, 35), (167, 47), (163, 51), (170, 63)],
                   [(34, 30), (40, 37), (39, 43)], [(161, 35), (155, 41), (156, 47)]):
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            for t in np.linspace(0, 1, 24):
                i, j = int(round(ay + (by - ay) * t)), int(round(ax + (bx - ax) * t))
                img[i, j - 1:j + 2] = np.maximum(img[i, j - 1:j + 2], rgb('2f8f62'))
                img[i, j] = rgb('eafff0')
    # Far keep, then the near walls.
    for left, right, top, spire in ((48, 58, 118, 0), (134, 144, 118, 0)):
        tower(img, left, right, top, spire, .55)
    tower(img, 33, 48, 112, 0, .8, ((39, 117),))
    tower(img, 145, 160, 112, 0, .8, ((151, 117),))
    tower(img, 20, 34, 86, 22, 1, ((26, 92), (26, 106)))
    tower(img, 159, 173, 86, 22, 1, ((165, 92), (165, 106)))
    tower(img, 2, 15, 98, 18, .9, ((8, 104),))
    tower(img, 178, 191, 98, 18, .9, ((183, 104),))
    grip(img, 40, 108, False)
    grip(img, 133, 108, True)
    # Mist in flat drifting banks, so the walls stay readable above it.
    for level, colour in ((126, '0c3325'), (133, '114332'), (141, '175440')):
        bank = level + np.sin(x / 15 + level) * 3 + np.sin(x / 6.3 + level * 2) * 1.2
        img[y > bank + (d - .5) * 2] = rgb(colour)
    save('doomsday.png', img)

    icon = np.zeros((44, 44, 3), np.uint8)
    clock_face(icon, 21.5, 21.5, 20, False, True)
    gx, gy, _ = grid(44, 44)
    save('doomsday-matrix.png', icon, np.hypot(gx - 21.5, gy - 21.5) < 21.3)


def desert():
    x, y, d = grid(W, H)
    img = ramp(y / 112, ['e8a856', 'f0bb69', 'f7cf83', 'fce0a0', 'fff0c4'], d)
    sun = np.hypot(x - 96, y - 84)
    img[sun < 37] = ramp(1 - (sun[sun < 37] - 26) / 11, ['fce0a0', 'fff0c4', 'fffbe6'], d[sun < 37])
    img[sun < 29] = rgb('fffbe6')
    # Wind-cut mesas: strata, a lit left face and talus at the foot.
    for left, right, top, slope in ((10, 40, 88, .28), (142, 160, 95, .3), (166, 190, 84, .25)):
        spread = np.maximum(y - top, 0) * slope
        rock = (y >= top + (np.sin(x * 1.3) > .6)) & (x > left - spread) & (x < right + spread)
        face = (x - left + spread) / (right - left + 2 * spread)
        img[rock] = ramp(face * 1.1 + .06 * np.sin(y * 1.1), ['e2a062', 'cf8450', 'b56a42', '965239'], d)[rock]
        img[rock & ((y - top) % 7 == 5) & (d > .35)] = rgb('a35c3c')
        img[rock & (y == top)] = rgb('f2bd7c')

    def dune(points, crest, light, dark):
        """Sun side above the crest line, shade below it, with wind ripples."""
        top, line = ridge(W, points), ridge(W, crest)
        sand = y >= top
        shade = sand & (y > line + (d - .5) * 3)
        img[sand] = ramp((y - top) / 34, light, d)[sand]
        img[shade] = ramp((y - line) / 30, dark, d)[shade]
        ripple = sand & (np.sin((y - top) * 1.15 + np.sin(x / 9) * 1.6 + x / 40) > .93) & (d > .3)
        img[ripple & ~shade] = rgb(light[-1])
        img[sand & (y < top + 1)] = rgb('ffe4a8')

    dune([(0, 110), (38, 101), (84, 111), (130, 105), (193, 109)],
         [(0, 124), (38, 101), (70, 122), (112, 116), (130, 106), (165, 121), (193, 118)],
         ['efb469', 'e4a05a', 'd68d4d'], ['b8693f', 'a35a3a', '8f4c35'])
    save('desert.png', img)

    img = np.zeros((H, W, 3), np.uint8)
    points = [(0, 128), (48, 118), (104, 128), (150, 122), (193, 126)]
    dune(points, [(0, 140), (48, 118), (86, 137), (120, 140), (150, 123), (193, 141)],
         ['dc9650', 'cc8346', 'ba723f'], ['96502f', '84432c', '70372a'])
    save('desert-front.png', img, y >= ridge(W, points))


def sandfin(name, w, h, path, thick, plates, mirror=False, sand=False):
    """The Sandfin: overlapping plates, sail fins along the spine, a split wedge beak."""
    x, y, d = grid(w, h)
    img, alpha = np.zeros((h, w, 3), np.uint8), np.zeros((h, w), bool)
    p = np.array(path, float)
    t = np.linspace(0, 1, 500)[:, None]
    p0, p1, p2, p3 = p
    curve = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3
    step = np.gradient(curve, axis=0)
    length = np.hypot(*step.T)
    tangent = step / length[:, None]
    run = np.cumsum(length) / length.sum()
    normal = np.stack([tangent[:, 1], -tangent[:, 0]], 1)
    radius = thick * (.86 + .2 * np.sin(np.pi * np.clip(run * 1.05, 0, 1)))

    def paint(mask, colours):
        img[mask] = colours[mask] if isinstance(colours, np.ndarray) else rgb(colours)
        alpha[mask] = True

    def triangle(a, b, c):
        def side(p, q):
            return (x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0])
        s = np.stack([side(a, b), side(b, c), side(c, a)])
        return (s >= -.5).all(0) | (s <= .5).all(0)

    # Fins first, so the plates overlap their roots.
    for k in np.linspace(.12, .86, plates // 2):
        i = int(np.searchsorted(run, k))
        root, n, along, r = curve[i], normal[i], tangent[i], radius[i]
        tall = r * (.75 + .5 * np.sin(np.pi * k))
        a, b, c = root + along * r * .5 + n * r * .8, root - along * r * .6 + n * r * .8, root + n * (r + tall) - along * r * .7
        fin = triangle(a, b, c)
        paint(fin, ramp(((x - root[0]) * n[0] + (y - root[1]) * n[1] - r) / tall, ['0f4f55', '1f8a85', '5fd0bd'], d))
    near = ((x[..., None] - curve[:, 0]) ** 2 + (y[..., None] - curve[:, 1]) ** 2).argmin(-1)
    dx, dy = x - curve[near, 0], y - curve[near, 1]
    across = (dx * normal[near, 0] + dy * normal[near, 1]) / radius[near]
    body = np.hypot(dx, dy) <= radius[near]
    # Light falls from the upper left; each plate lifts at its front edge.
    lit = -(normal[near, 0] * .45 + normal[near, 1] * .9) * across
    cell = (run[near] * plates + across ** 2 * .45) % 1
    lift = np.where(cell > .72, .16, 0) - np.where(cell < .16, .34, 0)
    rough = np.sin(x * 2.1 + y * 3.7) * .05
    paint(body, ramp(.47 + lit * .42 + lift + rough, ['2c1012', '521f19', '7d3524', 'a65030', 'cc7a42', 'eba95f'], d))
    belly = body & (across < -.45)
    img[belly] = ramp(.45 + lit[belly] * .3 + lift[belly], ['4a2218', '8a5433', 'c08a55', 'e2b67a'], d[belly])
    # Beak: two wedges, the lower one hanging open.
    end, f, n, r = curve[-1], tangent[-1], normal[-1], radius[-1]
    low = triangle(end - n * r * .95 - f * r * .2, end + n * r * .1, end + f * r * 1.7 - n * r * 1.15)
    paint(low, ramp(.3 + d * .5, ['4a2218', '8a5433', 'c08a55'], d))
    gap = triangle(end - n * r * .55, end + n * r * .3, end + f * r * 1.5 - n * r * .5)
    paint(gap, '240a10')
    top = triangle(end + n * r * 1.05 - f * r * .5, end - n * r * .3, end + f * r * 2.5 + n * r * .05)
    paint(top, ramp(.35 + ((x - end[0]) * n[0] + (y - end[1]) * n[1]) / r * .5, ['521f19', '7d3524', 'a65030', 'cc7a42', 'eba95f'], d))
    crest = triangle(end + n * r * .9 - f * r * .2, end + n * r * .8 + f * r * .8, end + n * r * 2 - f * r * 1.5)
    paint(crest, ramp(.5 + lit * .3, ['0f4f55', '1f8a85', '5fd0bd'], d))
    eye = np.hypot(x - (end + f * r * .55 + n * r * .4)[0], y - (end + f * r * .55 + n * r * .4)[1])
    paint(eye < max(1.6, r * .26), '240a10')
    paint(eye < max(.9, r * .15), 'ffd45c')
    pad = np.pad(alpha, 1)
    rim = (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]) & ~alpha
    img[rim] = rgb('240a10')
    alpha |= rim
    if sand:
        # Sand still running off the plates after it broke the surface.
        for k in np.linspace(.1, .8, 26):
            i = int(np.searchsorted(run, k))
            sx = int(curve[i, 0] + rng.uniform(-1, 1) * thick)
            sy = int(curve[i, 1] + thick * .8)
            for step in range(rng.integers(4, 15)):
                if sy + step < h and 0 <= sx < w and rng.random() > step / 18 and not alpha[sy + step, sx]:
                    img[sy + step, sx], alpha[sy + step, sx] = rgb('f7cf83' if step % 3 else 'dc9650'), True
    if mirror:
        img, alpha = img[:, ::-1], alpha[:, ::-1]
    save(name, img, alpha)


OUT.mkdir(parents=True, exist_ok=True)
doomsday()
desert()
# Rears up beside the countdown and leans over it, leaving the digits clear.
sandfin('sandfin.png', W, H, [(15, 146), (-3, 30), (38, 26), (82, 41)], 9, 21, mirror=True, sand=True)
sandfin('sandfin-far.png', 40, 34, [(9, 38), (5, 7), (26, 3), (30, 19)], 4.6, 9)
