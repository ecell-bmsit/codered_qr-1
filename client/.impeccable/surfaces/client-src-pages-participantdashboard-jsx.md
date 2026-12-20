---
version: 1
slug: "client-src-pages-participantdashboard-jsx"
primary_target: "client/src/pages/ParticipantDashboard.jsx"
related_targets: ["client/src/pages/Login.jsx"]
---

# Participant portal (dashboard and login)

Scope: `/login`, `/` and every participant destination inside PortalTV. Mode: Operate. Audience: hackathon participants on phones in a busy hall, and on laptops at their desks. Job: see who I am and where I sit, start the Winter Village task, meet other players, reach event tools fast.

Constraints: keep participant auth, badge/QR, retry and empty states, and all existing routes. Direction is pinned by the user's arcade-cabinet reference image; no concept roll was run.

## Direction contract

THESIS: The participant stays at one cabinet. Tools replace the CRT program rather than opening a dashboard of cards.

OWN-WORLD: Preserve the angular purple and fuchsia paint, blue displays, mint glow and grain in the two supplied references. Bowlby One for lettering, Rubik for working text.

STORY: Sign in with a code. Meet players, edit the profile or open the event menu. Destinations replace the blocks and village character. Back and Home stay above the scrolling content on desktop and move to Matrix on phones. Only Winter Village switches to a full-viewport game, with a whole-page CRT transition on entry and return, or a fade with reduced motion.

FIRST VIEWPORT: Inside the taller mint CRT, place Profile and the motion switch above the player name, assignment details, Winter Village tasks and Meet other players. Keep both steps of login on the same glass. No joystick or deck. After onboarding, Piece pairs the CR logo with Menu, Signal opens updates and Matrix provides Pass, Scan, Map and Village shortcuts. In portrait, the instruments sit below the CRT and Matrix provides Pass, Home, Back and Village.

FORM: User-pinned, code-led. Use portal-inspo-video.mp4 and portal-inspo.jpg for visual comparison only. Code draws the cabinet and animated glass in both compositions. Use the existing Sprout Village idle frames with portal-only colors and a raspberry scarf. No hands, reference playback, frame textures or preview mode. Reduced motion starts paused.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
