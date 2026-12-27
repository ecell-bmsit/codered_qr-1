---
name: CodeRed
description: Participant cabinet and staff desk share one product and keep separate visual worlds.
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
  staff-primary: "#ee4e55"
  staff-select: "#ffcf33"
  staff-select-hover: "#ffe98a"
  staff-select-wash: "#fff3b8"
  staff-ink: "#172033"
  staff-cream: "#fff8d9"
  staff-cream-hi: "#fffdf3"
  staff-paper: "#ffffff"
  staff-ground: "#8fc9ff"
  staff-ground-lo: "#83bff5"
  staff-muted: "#3d4658"
  staff-alert: "#8d1725"
  staff-error: "#ffe3e3"
  staff-error-line: "#b62334"
  staff-low: "#ffe8e8"
  staff-ok: "#27955a"
  staff-ok-wash: "#e5f8ec"
  staff-written: "#c8f5d7"
  staff-issued: "#fff0ae"
  staff-wait: "#dff3ff"
  staff-success-wash: "#b9edcf"
typography:
  display:
    fontFamily: "'Portal Pixel','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(20px,min(8.2cqw,13cqh),56px)"
    fontWeight: 400
    lineHeight: 1.13
    letterSpacing: "0.01em"
  headline:
    fontFamily: "'Portal Pixel','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(22px,5cqi,34px)"
    fontWeight: 400
    lineHeight: 1.2
  screen-key:
    fontFamily: "'Portal Pixel','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(13px,3.6cqw,20px)"
    fontWeight: 400
    lineHeight: 1.15
  body:
    fontFamily: "'Portal','Rubik Variable',system-ui,sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.48
  label:
    fontFamily: "'Portal','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(13px,3.2cqw,17px)"
    fontWeight: 700
    lineHeight: 1.25
  input:
    fontFamily: "'Portal','Rubik Variable',system-ui,sans-serif"
    fontSize: "clamp(16px,3.8cqw,20px)"
    fontWeight: 500
  navigation:
    fontFamily: "'Portal','Rubik Variable',system-ui,sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.15
  staff-display:
    fontFamily: "'Inter Variable',Inter,ui-sans-serif,system-ui,sans-serif"
    fontSize: "clamp(28px,5vw,44px)"
    fontWeight: 700
    lineHeight: 1.15
  staff-headline:
    fontFamily: "'Inter Variable',Inter,ui-sans-serif,system-ui,sans-serif"
    fontSize: "clamp(24px,3vw,32px)"
    fontWeight: 700
  staff-title:
    fontFamily: "'Inter Variable',Inter,ui-sans-serif,system-ui,sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.2
  staff-body:
    fontFamily: "'Inter Variable',Inter,ui-sans-serif,system-ui,sans-serif"
    fontSize: "16px"
    fontWeight: 400
  staff-count:
    fontFamily: "'Inter Variable',Inter,ui-sans-serif,system-ui,sans-serif"
    fontSize: "clamp(22px,3.2vw,36px)"
    fontWeight: 700
    lineHeight: 1
  staff-label:
    fontFamily: "ui-monospace,monospace"
    fontSize: "12px"
    fontWeight: 800
    letterSpacing: "0.06em"
  staff-fact:
    fontFamily: "ui-monospace,monospace"
    fontSize: "11px"
    fontWeight: 800
    letterSpacing: "0.06em"
  staff-key:
    fontFamily: "'Inter Variable',Inter,ui-sans-serif,system-ui,sans-serif"
    fontSize: "16px"
    fontWeight: 900
rounded:
  badge: "4px"
  key: "5px"
  program: "6px"
  staff: "0px"
spacing:
  compact: "4px"
  control: "8px"
  menu: "12px"
  section: "24px"
  staff-gap: "10px"
  staff-grid: "20px"
  staff-panel: "28px"
  staff-shell: "24px"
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
  staff-primary:
    backgroundColor: "{colors.staff-primary}"
    textColor: "{colors.staff-paper}"
    typography: "{typography.staff-key}"
    rounded: "{rounded.staff}"
    padding: "13px 18px"
  staff-secondary:
    backgroundColor: "{colors.staff-cream}"
    textColor: "{colors.staff-ink}"
    typography: "{typography.staff-key}"
    rounded: "{rounded.staff}"
    padding: "13px 18px"
  staff-back:
    backgroundColor: "{colors.staff-cream}"
    textColor: "{colors.staff-ink}"
    typography: "{typography.staff-key}"
    rounded: "{rounded.staff}"
    padding: "8px 16px"
    height: "48px"
  staff-input:
    backgroundColor: "{colors.staff-paper}"
    textColor: "{colors.staff-ink}"
    rounded: "{rounded.staff}"
    padding: "13px"
  staff-panel:
    backgroundColor: "{colors.staff-cream}"
    textColor: "{colors.staff-ink}"
    rounded: "{rounded.staff}"
    padding: "28px"
  staff-nav:
    backgroundColor: "{colors.staff-cream}"
    textColor: "{colors.staff-ink}"
    rounded: "{rounded.staff}"
    padding: "8px 14px"
    height: "48px"
  staff-badge:
    backgroundColor: "{colors.staff-select}"
    textColor: "{colors.staff-ink}"
    typography: "{typography.staff-label}"
    rounded: "{rounded.staff}"
    padding: "6px 10px"
  staff-status:
    backgroundColor: "{colors.staff-cream}"
    textColor: "{colors.staff-ink}"
    rounded: "{rounded.staff}"
    padding: "14px 16px"
---

# Design System: CodeRed

## Overview

**Creative North Star: "One cabinet, changing programs"**

The participant stays at one arcade cabinet. Code draws the angular purple and fuchsia paint, blue instruments and curved mint glass. Piece carries the CR mark and Menu, Signal opens announcements and help, and Matrix provides Pass, Scan, Map and Village on desktop or Pass, Home, Back and Village on phones.

Opening Menu or a tool replaces the character and blocks inside the same curved glass. Only the content below navigation scrolls. Winter Village and the countdown leave the cabinet: it collapses to a line, goes dark, and reopens on the full-viewport game or the Christmas room. Back reverses the switch. Reduced motion uses a brief fade.

**Staff north star: "Live counts on a cream desk"**

Staff screens sit on a blue checker ground. Cream panels, ink borders, yellow selection, and red primary keys carry the working desk. Inter is the working face. Admin `/` keeps every live count on the first screens so an organizer can act without opening a menu first. Inner staff pages keep a BACK control. Participant cabinet materials stay on participant screens.

**Key Characteristics:**
- Two native compositions with controls aligned to the artwork.
- Jersey 10 for participant headings, keys, labels and numbers; Instrument Serif Italic for reading text. The public `/timer` keeps Bowlby One and Rubik.
- A pixel cursor for Home and a ruled, two-section index for Menu.
- Staff cream panels, 3px ink borders, hard offset shadows, and yellow selection.
- Inter for staff working text, with tabular live counts on the desk.

## Colors

Participant screens keep raspberry, violet ink, mint, and plum. Staff screens use a separate working palette.

### Primary
- **Raspberry** marks the login action and Winter Village tasks. It darkens on hover.
- **Staff red** is the staff primary key. Pressed keys shift down and keep the ink outline.

### Secondary
- **Violet ink** carries the second player action and event essentials. **Mint** marks the active instrument. **Readout green** lights the cabinet instruments on blue.
- **Staff yellow** marks selection, hover, badges, repository stat tiles, and text selection. A paler wash marks hovered rows. A lighter yellow is the role-switch hover.

### Tertiary
- **Staff green** marks clear tracking and written badges. **Staff alert** marks low stock, hot repository counts, and error copy.

### Neutral
- **Ink** (`void`) defines text, key outlines and the active Menu link. **Plum** (`ground`) picks out supporting labels and links.
- **Cream** letters sit on dark keys. **Pale mint** (`mint-hi`) labels ranks. **Glass** is the program surface; the lighter **field** distinguishes editable areas.
- **Staff ink** is staff text, borders, table heads, and offset shadows. **Staff cream** is the panel and key fill. **Staff paper** fills inputs, tiles, and the roster table. **Staff ground** and the darker checker square paint the page. **Staff muted** is supporting copy on volunteer-shell screens. Error, low-stock, issued, waiting, and written washes sit behind status.

### Named Rules (optional, powerful)
**The Two Worlds Rule.** Keep cabinet raspberry, mint, Jersey 10, and curved glass on participant screens. Keep staff cream, ink, yellow, red, and the blue checker on staff screens.

## Typography

**Display Font:** Jersey 10 (`Portal Pixel` in `fonts.css`) on the cabinet; Inter Variable on the staff desk
**Body Font:** `Portal` on the cabinet: Instrument Serif Italic up to weight 500, Jersey 10 from 600; Inter Variable on the staff desk
**Label/Mono Font:** ui-monospace on staff labels, fact keys, roster heads, and badge state chips

**Character:** Cabinet lettering is uppercase Jersey 10. Staff type is Inter for titles, counts, and keys, with compact monospace labels.

### Hierarchy
- **Display** (400, clamp(20px,min(8.2cqw,13cqh),56px), 1.13): Player name or login title, sized to the glass.
- **Headline** (400, clamp(22px,5cqi,34px), 1.2): Title inside the CRT program.
- **Title** (400, clamp(13px,3.6cqw,20px), 1.15): Uppercase cabinet screen keys.
- **Body** (400, 16px, 1.48): Program copy, up to 70ch.
- **Label** (700, clamp(13px,3.2cqw,17px), 1.25): Login labels.
- **Staff display** (700, clamp(28px,5vw,44px)): Page titles such as Admin desk, Event roster, and Badge writing.
- **Staff headline** (700, clamp(24px,3vw,32px)): Desk section titles. Inventory group titles use clamp(26px,4vw,36px).
- **Staff title** (700, 22px, 1.2): Tile names, queue rows, and tracking names.
- **Staff body** (400, 16px): Working copy, up to 70ch on desk sections.
- **Staff count** (700, clamp(22px,3.2vw,36px), 1, tabular): Status-rail numbers and the event clock.
- **Staff label** (800, 12px, 0.06em): Field labels. Fact keys are 11px uppercase.
- **Staff key** (900, 16px): Primary and secondary buttons.

Use uppercase Jersey 10 (400) for the player name and login title (20–56px), screen keys (13–20px) and program headings (22–34px). The name fits one line with an ellipsis. Keep assignment values tabular.

`Portal` carries login labels (700, 13–17px), input values (500, 16–20px), toolbar controls (700, 16px) and program copy (400, 16px/1.48, up to 70ch). Size the opening title against both dimensions of the glass.

Admin desk loads Inter Variable and sets that stack on the dash. Other volunteer-shell pages inherit the root Inter stack.

### Named Rules (optional)
**The Staff Face Rule.** Staff working text is Inter. Jersey 10 and Instrument Serif stay on participant screens.

## Layout

Landscape uses a 1024×500 drawing space with the interactive area inset inside the curved glass. At aspect ratios of 1:1 or narrower, switch to the 576×866 drawing with the three usable instruments below the glass.

Center the login form (up to 406px) and home action stack. On short glass hide routine network counts before compromising the actions. Keep alerts and retries available.

The screen uses 44% × 79.6% of the landscape cabinet and 76.2% × 59.1% of the portrait cabinet. The menu switches from two columns to one at 480px of screen width; program grids collapse at 610px of content width. The countdown is not a program inside the tube; it fills the viewport with the Christmas room.

Staff pages use a centered shell. The default shell is 1080px; volunteer-shell pages are 1180px; the admin and volunteer dashes are 1240px. Shell padding is 24px, then 16px at 700px. Panels pad 28px, then 20px at 700px. Volunteer-shell sections sit 24px apart.

Admin `/` opens with the title, signed-in name, Radio and help, and Log out. An eight-cell status rail follows: participants, badges written, stock left, proofs waiting, help open, setup pending, repository conflicts, and the event clock. Event numbers sit under that rail as a four-column fact grid. A wrapping section nav jumps to Create resource, Find participant, Proofs waiting, Help open, Repositories, and Inventory. Desktop pairs those sections in two columns; Repositories and Inventory span the full width. Inventory groups Food, Sleeping bag, and Coffee, then any later categories. Job links wrap under the desk. At 800px the status rail becomes two columns, the fact grid becomes two columns, and every section stacks.

Inner staff pages put BACK above the title. Roster tools sit in one cream panel; the roster table uses four columns until 850px. Repository audit uses four yellow stat tiles, then search and status. Staff accounts pair the create form with the current-staff list until 850px. Badge writing keeps BACK, a search and filter row, then team rows.

## Elevation & Depth

The opening screen layers a pale radial wash and fine scanlines over the art. A slight pink and green fringe belongs to the display lettering. Programs keep the curved grid, fine grain, side reflections and inner glow, with the moving pieces removed for reading.

Staff depth is structural. Cream panels, the status rail, inventory groups, and the roster table cast a hard ink offset. Keys and BACK use a shorter offset. Pressed buttons translate toward that shadow. Inventory tiles and tracking picks stay flat inside a bordered group.

**The Single Glass Rule.** Give depth to the bezel, keys and recessed fields. Keep program lists on the glass with thin rules between rows.

**The Hard Offset Rule.** Staff panels and keys keep a solid ink shadow with no blur. Phone inventory groups shorten the panel offset.

### Shadow Vocabulary (if applicable)
- **Staff panel** (`box-shadow: 8px 8px 0 #172033`): Default cream panels, the status rail, and inventory groups. Phone inventory groups use `5px 5px 0`.
- **Staff key** (`box-shadow: 4px 4px 0 #172033`): Primary buttons, BACK, section nav, and job links. Pressed buttons use `1px 1px 0`.
- **Staff table** (`box-shadow: 6px 6px 0 #172033`): Roster table. Fast-issue confirm uses the same offset.
- **Staff hub** (`box-shadow: 5px 5px 0 #172033`): Inventory hub tiles and yellow repository stats.

## Shapes

Keep the angular paint and rounded tube distinct. The bezel uses the same SVG path across programs. Keys and login fields have dark 2px outlines and small 5px corners. Rank badges and program fields use 4px corners.

Staff shapes are square. Panels, keys, inputs, badges, tiles, and the roster table use 0 radius. Panel and key borders are 3px ink. Inputs, selects, fact cells, and queue rules are 2px ink. Status-rail cells share 3px internal rules. Tracking and badge rows use a 10px left bar for state.

## Components

### Cabinet and glass

The motion switch sits in the glass header. After onboarding, Profile joins it above the player name and the surrounding instrument shortcuts become available. Keep the email and code steps inside the screen.

`ArcadeCabinet.jsx` draws the machine, grid and blocks. The player uses the first two 48px idle cells from the existing Winter Village sprite (`client/public/sprout-village/assets/characters/player.png`). Only the portal adds violet ink, mint highlights, pink cheeks and a raspberry scarf synchronized with those frames. `TubeFinish.jsx` adds procedural Three.js grain and reflections. The cabinet references are visual guides only: no reference video, frames or hands. The motion switch pauses the player and block together. Reduced motion starts paused.

### Keys and fields

Stack Winter Village tasks above Meet other players. Keep the login submit key and field 44–60px high. Channel keys depress 2px when pressed. Use a visible 3px focus outline on the glass.

Show one labeled field at a time: email, then a centered code with spaced digits and a Change email action. An error replaces the title with an alert above the field. Disable submission while waiting.

### Program navigation

Keep Back and Home above the scroll area on desktop and in Matrix on phones. Menu stays on Piece. Focus new programs at the top. Back restores the chosen menu entry and scroll offset. On small screens Player tools jumps past Event essentials. Keep the event pass and its backup QR accessible through Menu and Matrix.

### Staff keys
- **Shape:** Square corners (0), 3px ink border, 4px ink offset.
- **Primary:** Staff red fill, white 900-weight label, 13px 18px padding. Volunteer-shell keys keep a 48px minimum height.
- **Hover / Focus:** Yellow 4px outline, 2px offset. Pressed keys move 3px down and shorten the shadow. Disabled keys drop to 60% opacity.
- **Secondary / Ghost / Tertiary (if applicable):** Cream fill and ink label. Compact keys use 9px 13px padding. BACK is a cream key, at least 48px by 96px, and turns yellow on hover or focus.

### Staff fields
- **Style:** White fill, 2px ink border, square corners, 13px padding. Labels are 800-weight 12px monospace.
- **Focus:** 4px yellow outline, 2px offset. Caret is staff ink on volunteer-shell fields.
- **Error / Disabled:** Errors sit in a pale red wash with a 2px dark-red border.

### Staff panels
- **Corner Style:** Square (0).
- **Background:** Staff cream. Inventory groups on the admin desk use the lighter cream. Tiles inside a group are white.
- **Shadow Strategy:** Hard 8px ink offset on panels; see Elevation.
- **Border:** 3px staff ink.
- **Internal Padding:** 28px, 20px on small screens.

### Staff navigation
Inner staff pages keep BACK above the title. Desk section links and job links are cream keys with a 4px offset and turn yellow on hover or focus. The admin status rail is a ruled cream grid; a waiting count fills the cell with the low-stock wash, and hover still turns the cell yellow.

### Status rail
Eight live counts sit in one bordered cream rail. Each cell is a link or in-page jump with a tabular count and a bold label. Desktop uses four columns; phones use two.

### Roster table
A white table with a 3px ink border and 6px offset. The head is ink with white 11px monospace labels. Rows are links that wash yellow on hover. Below 850px the head hides and each row becomes two columns, then one at 520px.

### Inventory tiles
White tiles with a 3px ink border sit in a cream group. Used stock turns yellow. Low stock turns the pale red wash and shows a bold alert label.

### Badge write prompt
The sticky prompt is a cream panel. Waiting uses the pale blue wash, writing uses the issued wash, success uses the mint wash, and error or overwrite uses the error wash. Member rows keep a 10px left bar: green when written, yellow when issued, gray when not issued.

## Do's and Don'ts

### Do:
- **Do** align live controls to the matching landscape or portrait artwork.
- **Do** keep actions and recovery messages available when the glass gets short.
- **Do** keep staff panels on cream with 3px ink borders and a hard ink offset.
- **Do** keep every live admin count on the home desk, with yellow for selection and red for the primary key.
- **Do** keep BACK on inner staff pages, at least 48px high.

### Don't:
- **Don't** crop the landscape cabinet to manufacture a phone layout.
- **Don't** bake participant data or the local clock into the artwork.
- **Don't** put Jersey 10 lettering or the participant cabinet on staff screens.
- **Don't** round staff panels, keys, or fields.

# Winter timer
## Presentation
The public /timer display uses the same arcade cabinet as participant login. CodeRed ’26 sits at the top of the mint glass, and a large shared HH:MM:SS countdown fills the glass below it in the same WinterPixel face used on /timer/control. Login fields, keys, and the Christmas-room scene stay off this screen. The clock follows the admin start on /timer/control. An admin can also set the remaining hours, minutes, and seconds there. An admin can type a custom message, choose how many minutes and seconds it stays visible, and send it to every timer screen. The message sits under the CodeRed ’26 title until that time ends, or until the admin hides it. When a volunteer approves a challenge, a completion notice appears under the clock with the participant and points. Each notice stays for 8 seconds, then disappears. If several tasks are approved together, the notices wait in a queue and play one after another. Results lock automatically when the countdown ends. Double-click enables browser fullscreen. Staff controls remain at /timer/control.

The timer cabinet has three skins: the arcade original (default), Doomsday (green) and Desert (amber). Clicking the CR logo in the Piece panel steps through them, and each browser remembers its own choice. The cabinet's shape, layout, type and motion never change. A skin only repaints the case and swaps the picture on the glass, the moving character, the blocks and the Power, Signal and Matrix pictures. Skins live in artwork/timerSkins.jsx and timer-skins.css and are used only on /timer. Doomsday shows the small Hour Warden walking in front of a poster supplied by the organisers (doomsday-poster.webp, third-party artwork that needs the owner's permission for public use; doomsday.png is the original citadel scene to fall back to); Desert shows a kite walker on open dunes under a low sun (the Sandfin art is kept but unused). The scenes are pixel art drawn by scripts/draw-timer-skins.py into public/assets/timer, on the same grid as the moving character. Everything except that poster is original. The page inside the cabinet stays mounted, so changing the skin never restarts or shifts the countdown.
