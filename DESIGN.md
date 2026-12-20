---
name: CodeRed participant cabinet
description: The participant portal uses the supplied arcade cabinet as a frame for live controls and a single changing CRT program.
colors:
  primary: "#a81759"
  primary-hover: "#8d104a"
  key: "#392662"
  mint: "#98fec4"
  mint-hi: "#e4ffd8"
  readout: "#89ffbf"
  void: "#211535"
  ground: "#4a2665"
  cream: "#fff7de"
  glass: "#ddfbd6"
  field: "#f6ffe9"
typography:
  display:
    fontFamily: "'Bowlby One','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(20px,min(8.2cqw,13cqh),56px)"
    fontWeight: 400
    lineHeight: 1.13
    letterSpacing: "0.01em"
  headline:
    fontFamily: "'Bowlby One','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(22px,5cqi,34px)"
    fontWeight: 400
    lineHeight: 1.2
  screen-key:
    fontFamily: "'Bowlby One','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(13px,3.6cqw,20px)"
    fontWeight: 400
    lineHeight: 1.15
  body:
    fontFamily: "'Rubik Variable',system-ui,sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.48
  label:
    fontFamily: "'Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(13px,3.2cqw,17px)"
    fontWeight: 700
    lineHeight: 1.25
  input:
    fontFamily: "'Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(16px,3.8cqw,20px)"
    fontWeight: 500
  navigation:
    fontFamily: "'Rubik Variable',system-ui,sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.15
rounded:
  badge: "4px"
  key: "5px"
  program: "6px"
spacing:
  compact: "4px"
  control: "8px"
  menu: "12px"
  section: "24px"
components:
  screen-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.cream}"
    typography: "{typography.screen-key}"
    rounded: "{rounded.key}"
    padding: "7px 10px"
  screen-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  screen-secondary:
    backgroundColor: "{colors.key}"
    textColor: "{colors.cream}"
    typography: "{typography.screen-key}"
    rounded: "{rounded.key}"
    padding: "7px 10px"
  login-input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.void}"
    typography: "{typography.input}"
    rounded: "{rounded.key}"
    height: "clamp(44px,16cqh,60px)"
    padding: "8px 12px"
  toolbar-key:
    textColor: "{colors.void}"
    typography: "{typography.navigation}"
    rounded: "{rounded.key}"
    padding: "0 12px"
  toolbar-key-current:
    backgroundColor: "{colors.void}"
    textColor: "{colors.mint-hi}"
  rank:
    backgroundColor: "{colors.void}"
    textColor: "{colors.mint-hi}"
    rounded: "{rounded.badge}"
    padding: "5px 8px"
  program-screen:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.void}"
    rounded: "{rounded.program}"
---

# Design System: CodeRed participant cabinet

## Overview

**Creative North Star: "One cabinet, changing programs"**

The participant stays at one arcade cabinet. Code draws the angular purple and fuchsia paint, blue instruments and curved mint glass. Piece carries the CR mark and Menu, Signal opens announcements and help, and Matrix provides Pass, Scan, Map and Village on desktop or Pass, Home, Back and Village on phones.

Opening Menu or a tool replaces the character and blocks inside the same curved glass. Only the content below navigation scrolls. Winter Village and the countdown leave the cabinet: it collapses to a line, goes dark, and reopens on the full-viewport game or the Christmas room. Back reverses the switch. Reduced motion uses a brief fade. Staff screens have separate rules.

**Key Characteristics:**
- Two native compositions with controls aligned to the artwork.
- Bowlby One for cabinet lettering and Rubik for working text.
- A pixel cursor for Home and a ruled, two-section index for Menu.

## Colors

### Primary
- **Raspberry** marks the login action and Winter Village tasks. It darkens on hover.

### Secondary
- **Violet ink** carries the second player action and event essentials. **Mint** marks the active instrument. **Readout green** lights the cabinet instruments on blue.

### Neutral
- **Ink** (`void`) defines text, key outlines and the active Menu link. **Plum** (`ground`) picks out supporting labels and links.
- **Cream** letters sit on dark keys. **Pale mint** (`mint-hi`) labels ranks. **Glass** is the program surface; the lighter **field** distinguishes editable areas.

## Typography

Use uppercase Bowlby One (400) for the player name and login title (20–56px), screen keys (13–20px) and program headings (22–34px). The name fits one line with an ellipsis. Keep assignment values tabular.

Rubik Variable carries login labels (700, 13–17px), input values (500, 16–20px), toolbar controls (700, 16px) and program copy (400, 16px/1.48, up to 70ch). Size the opening title against both dimensions of the glass.

## Layout

Landscape uses a 1024×500 drawing space with the interactive area inset inside the curved glass. At aspect ratios of 1:1 or narrower, switch to the 576×866 drawing with the three usable instruments below the glass.

Center the login form (up to 406px) and home action stack. On short glass hide routine network counts before compromising the actions. Keep alerts and retries available.

The screen uses 44% × 79.6% of the landscape cabinet and 76.2% × 59.1% of the portrait cabinet. The menu switches from two columns to one at 480px of screen width; program grids collapse at 610px of content width. The countdown is not a program inside the tube; it fills the viewport with the Christmas room.

## Elevation & Depth

The opening screen layers a pale radial wash and fine scanlines over the art. A slight pink and green fringe belongs to the display lettering. Programs keep the curved grid, fine grain, side reflections and inner glow, with the moving pieces removed for reading.

**The Single Glass Rule.** Give depth to the bezel, keys and recessed fields. Keep program lists on the glass with thin rules between rows.

## Shapes

Keep the angular paint and rounded tube distinct. The bezel uses the same SVG path across programs. Keys and login fields have dark 2px outlines and small 5px corners. Rank badges and program fields use 4px corners.

## Components

### Cabinet and glass

CodeRed and the motion switch sit in the glass header. After onboarding, Profile joins them above the player name and the surrounding instrument shortcuts become available. Keep the email and code steps inside the screen.

`ArcadeCabinet.jsx` draws the machine, grid and blocks. The player uses the first two 48px idle cells from the existing Winter Village sprite (`client/public/sprout-village/assets/characters/player.png`). Only the portal adds violet ink, mint highlights, pink cheeks and a raspberry scarf synchronized with those frames. `TubeFinish.jsx` adds procedural Three.js grain and reflections. The cabinet references are visual guides only: no reference video, frames or hands. The motion switch pauses the player and block together. Reduced motion starts paused.

### Keys and fields

Stack Winter Village tasks above Meet other players. Keep the login submit key and field 44–60px high. Channel keys depress 2px when pressed. Use a visible 3px focus outline on the glass.

Show one labeled field at a time: email, then a centered code with spaced digits and a Change email action. An error replaces the title with an alert above the field. Disable submission while waiting.

### Program navigation

Keep Back and Home above the scroll area on desktop and in Matrix on phones. Menu stays on Piece. Focus new programs at the top. Back restores the chosen menu entry and scroll offset. On small screens Player tools jumps past Event essentials. Keep the event pass and its backup QR accessible through Menu and Matrix.

## Do's and Don'ts

### Do:
- **Do** align live controls to the matching landscape or portrait artwork.
- **Do** keep actions and recovery messages available when the glass gets short.

### Don't:
- **Don't** crop the landscape cabinet to manufacture a phone layout.
- **Don't** bake participant data or the local clock into the artwork.

# Winter timer
## Reference fidelity
The desktop /timer surface uses a lossless canvas trace of main-inspo.png. The original room is preserved at its native aspect ratio, including tree decorations, curtains, snowy window, wreath, fireplace, stockings, rug, cat, and console. Only screenshot chrome is cropped. Timber and floor samples extend the scene to desktop aspect ratios. Santa and reindeer are cut out and traced from timer-inspo2.jpg with original RGB values preserved in all opaque pixels.

## Rendering
client/public/assets/winter-traced contains run-length encoded RGBA traces. scripts/trace-winter-references.py regenerates these from the supplied references without palette reduction. Canvas decodes and caches these layers once. It is not a schematic redraw or a CSS approximation.

## Presentation
Only HH:MM:SS appears, inside the reference television. The baked-in clock digits are removed. The surface fills the desktop viewport; double-click or the hover/focus icon enables browser fullscreen. Snow and lights animate, and reduced motion freezes the artwork. Staff controls remain at /timer/control. Desktop is the supported target for this surface.

## Full desktop composition
The reference is split into full-detail object layers: tree and presents along the left edge, snowy window centered, fireplace and wreath along the right edge. The television is enlarged 2.6 times and centered, with Santa and the reindeer spread to either side. Tree bulb positions are sampled from the original artwork and blink independently. Flame texture columns move at different rates inside the hearth with rising embers. The source colors remain intact in the traced data; object placement is adapted to the full desktop width.
