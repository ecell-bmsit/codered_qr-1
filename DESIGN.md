# Winter timer
## Reference fidelity
The desktop /timer surface uses a lossless canvas trace of main-inspo.png. The original room is preserved at its native aspect ratio, including tree decorations, curtains, snowy window, wreath, fireplace, stockings, rug, cat, and console. Only screenshot chrome is cropped. Timber and floor samples extend the scene to desktop aspect ratios. Santa and reindeer are cut out and traced from timer-inspo2.jpg with original RGB values preserved in all opaque pixels.

## Rendering
client/public/assets/winter-traced contains run-length encoded RGBA traces. scripts/trace-winter-references.py regenerates these from the supplied references without palette reduction. Canvas decodes and caches these layers once. It is not a schematic redraw or a CSS approximation.

## Presentation
Only HH:MM:SS appears, inside the reference television. The baked-in clock digits are removed. The surface fills the desktop viewport; double-click or the hover/focus icon enables browser fullscreen. Snow and lights animate, and reduced motion freezes the artwork. Staff controls remain at /timer/control. Desktop is the supported target for this surface.

## Full desktop composition
The reference is split into full-detail object layers: tree and presents along the left edge, snowy window centered, fireplace and wreath along the right edge. The television is enlarged 2.6 times and centered, with Santa and the reindeer spread to either side. Tree bulb positions are sampled from the original artwork and blink independently. Flame texture columns move at different rates inside the hearth with rising embers. The source colors remain intact in the traced data; object placement is adapted to the full desktop width.
