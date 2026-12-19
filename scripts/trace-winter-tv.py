"""Trace the TV in christmas-eve-wide-720p.mp4 into code, with a larger glass.

The video's pixel art sits on a 240x135 grid (one art pixel = 16/3 video px).
The TV and its antenna base cover art columns 99-125 and rows 65-85. Each cell
is read from the middle of its art pixel in the median of the frames where the
VCR clock is unlit, which removes the compression blur and noise of the video.
Near-identical colours are merged into one palette entry.

The traced case keeps its design and its thickness in art pixels, while the
glass is widened from 19x12 to 37x26 art pixels: the corners are kept as traced
and the edges between them are extended. Drawn with a smaller art pixel, the TV
then has a thinner border around a larger screen.

Writes client/src/artwork/winterSet.js and a preview in .impeccable/artwork.
Run from the repository root with Python, numpy and OpenCV.
"""
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
VIDEO = ROOT / 'client/public/assets/christmas-eve-wide-720p.mp4'
OUT = ROOT / 'client/src/artwork/winterSet.js'
PREVIEW = ROOT / '.impeccable/artwork/tv-trace-preview.png'

ART = 16 / 3                 # video px per art pixel
LEFT, TOP = 96, 65           # art-pixel origin of the traced area in the frame
COLS, ROWS = 33, 29          # traced area: the TV, and the VCR clock below it
# Traced TV: case columns 3-29, antenna base rows 0-1, case rows 2-20.
CASE_X, CASE_W = 3, 27
BASE_X, BASE_W = 13, 7
GLASS = {'x': 6, 'y': 5, 'width': 19, 'height': 12}
# The glass of the drawn TV, and so the size of the canvas.
WIDE, TALL = 37, 26
WIDTH = CASE_W - GLASS['width'] + WIDE
HEIGHT = 21 - GLASS['height'] + TALL
MERGE = 6                    # Lab distance under which two colours are the same


def cell_box(col, row):
    x, y = (LEFT + col) * ART, (TOP + row) * ART
    return round(y + 1), round(y + ART - 1), round(x + 1), round(x + ART - 1)


capture = cv2.VideoCapture(str(VIDEO))
x0, x1 = int(LEFT * ART), int((LEFT + COLS) * ART) + 1
y0, y1 = int(TOP * ART), int((TOP + ROWS) * ART) + 1
frames = []
while True:
    ok, frame = capture.read()
    if not ok:
        break
    frames.append(frame[y0:y1, x0:x1].copy())
frames = np.stack(frames)

# The clock digits are green; keep the frames where they are off.
t, b, l, r = cell_box(12, 24)[0], cell_box(12, 28)[1], cell_box(12, 24)[2], cell_box(30, 24)[3]
clock = frames[:, t - y0:b - y0, l - x0:r - x0].astype(int)
green = (clock[..., 1] - clock[..., 2]).mean(axis=(1, 2))
unlit = green < (green.min() + green.max()) / 2
still = np.median(frames[unlit], axis=0)

cells = np.zeros((21, COLS, 3))
for row in range(21):
    for col in range(COLS):
        t, b, l, r = cell_box(col, row)
        cells[row, col] = np.median(still[t - y0:b - y0, l - x0:r - x0].reshape(-1, 3), axis=0)


def source_col(x):
    """Traced column for a canvas column: both ends as traced, one plain column repeated between them."""
    left = GLASS['x'] - CASE_X
    if x < left:
        return CASE_X + x
    i, keep = x - left, GLASS['width'] // 2
    if i < keep:
        return GLASS['x'] + i
    if i >= WIDE - (GLASS['width'] - keep):
        return GLASS['x'] + GLASS['width'] - (WIDE - i)
    return GLASS['x'] + keep - 1


def source_row(y):
    """Traced row for a canvas row. The speaker grille repeats every two rows."""
    if y < GLASS['y']:
        return y
    j, keep = y - GLASS['y'], GLASS['height'] // 2
    if j < keep:
        return GLASS['y'] + j
    if j >= TALL - keep:
        return GLASS['y'] + GLASS['height'] - (TALL - j)
    return GLASS['y'] + keep - 1 + (j - keep + 1) % 2


def is_glass(x, y):
    i, j = x - (GLASS['x'] - CASE_X), y - GLASS['y']
    if not (0 <= i < WIDE and 0 <= j < TALL):
        return False
    return not (i in (0, WIDE - 1) and j in (0, TALL - 1))


base_x = (WIDTH - BASE_W) // 2
art = np.zeros((HEIGHT, WIDTH, 3))
kind = np.full((HEIGHT, WIDTH), 'c')
for y in range(HEIGHT):
    for x in range(WIDTH):
        if y < 2:
            if base_x <= x < base_x + BASE_W:
                art[y, x] = cells[y, BASE_X + x - base_x]
            else:
                kind[y, x] = '-'
        elif is_glass(x, y):
            kind[y, x] = '.'
        else:
            art[y, x] = cells[source_row(y), source_col(x)]

flat = art.reshape(-1, 3)
solid = (kind == 'c').reshape(-1)
lab = cv2.cvtColor(flat.astype(np.uint8)[None], cv2.COLOR_BGR2LAB)[0].astype(float)
palette, assigned = [], np.zeros(len(lab), int)
for i, colour in enumerate(lab):
    if not solid[i]:
        continue
    distance = [np.linalg.norm(colour - p) for p in palette]
    if palette and min(distance) < MERGE:
        assigned[i] = int(np.argmin(distance))
    else:
        palette.append(colour.copy())
        assigned[i] = len(palette) - 1
for _ in range(2):
    palette = [lab[solid & (assigned == k)].mean(axis=0) if (solid & (assigned == k)).any() else p for k, p in enumerate(palette)]
    assigned = np.array([int(np.argmin([np.linalg.norm(c - p) for p in palette])) for c in lab])

used = sorted(set(assigned[solid].tolist()), key=lambda k: -(solid & (assigned == k)).sum())
index = {k: i for i, k in enumerate(used)}
bgr = [np.median(flat[solid & (assigned == k)], axis=0).round().astype(int) for k in used]
hexes = [f'{c[2]:02x}{c[1]:02x}{c[0]:02x}' for c in bgr]
assert len(hexes) <= 36 * 36

DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
GLASS_COLOUR = '06110b'
rows = []
preview = np.zeros((HEIGHT, WIDTH, 3), np.uint8)
preview[:] = (70, 40, 60)
for y in range(HEIGHT):
    line = ''
    for x in range(WIDTH):
        if kind[y, x] == '-':
            line += '--'
        elif kind[y, x] == '.':
            line += '..'
            preview[y, x] = (0x0b, 0x11, 0x06)
        else:
            i = index[int(assigned[y * WIDTH + x])]
            line += DIGITS[i // 36] + DIGITS[i % 36]
            preview[y, x] = bgr[i]
    rows.append(line)
cv2.imwrite(str(PREVIEW), cv2.resize(preview, None, fx=16, fy=16, interpolation=cv2.INTER_NEAREST))

glass_x, glass_y = GLASS['x'] - CASE_X, GLASS['y']
palette_lines = [' ' + ' '.join(hexes[i:i + 12]) for i in range(0, len(hexes), 12)]
OUT.write_text(f"""// Generated by scripts/trace-winter-tv.py. Do not edit by hand.
// The TV of the Christmas Eve scene, traced art pixel by art pixel from
// christmas-eve-wide-720p.mp4 and drawn from code so it stays sharp at any size.
// The case is as traced; the glass is widened so the countdown on it can be large.
export const SET = {{width: {WIDTH}, height: {HEIGHT}}};
// The TV glass, in art pixels. The countdown is shown on it.
export const SCREEN = {{x: {glass_x}, y: {glass_y}, width: {WIDE}, height: {TALL}}};

const PALETTE = `
{chr(10).join(palette_lines)}
`.trim().split(/\\s+/);

// Two base-36 digits per art pixel index the palette; '..' is TV glass, '--' is transparent.
const ROWS = [
{chr(10).join(f" '{line}'," for line in rows)}
];
const GLASS = '#{GLASS_COLOUR}';

/** Paint the TV onto a {WIDTH}x{HEIGHT} canvas context, merging runs of one colour. */
export function drawSet(ctx) {{
  ctx.clearRect(0, 0, SET.width, SET.height);
  for (let y = 0; y < SET.height; y++) {{
    const row = ROWS[y];
    for (let x = 0, run = 1; x < SET.width; x += run) {{
      const cell = row.substr(x * 2, 2);
      for (run = 1; x + run < SET.width && row.substr((x + run) * 2, 2) === cell; run++);
      if (cell === '--') continue;
      ctx.fillStyle = cell === '..' ? GLASS : `#${{PALETTE[parseInt(cell, 36)]}}`;
      ctx.fillRect(x, y, run, 1);
    }}
  }}
}}
""", encoding='utf-8')
print(f'{OUT.relative_to(ROOT)}: {WIDTH}x{HEIGHT} art pixels, {len(hexes)} colours, {int(unlit.sum())} of {len(frames)} frames')
