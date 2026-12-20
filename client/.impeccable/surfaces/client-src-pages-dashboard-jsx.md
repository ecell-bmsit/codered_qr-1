---
version: 1
slug: "client-src-pages-dashboard-jsx"
primary_target: "client/src/pages/Dashboard.jsx"
related_targets: ["client/src/pages/VolunteerHome.jsx", "client/src/volunteer.css"]
---

# Volunteer desk (main page)

Scope: volunteer `/`. Mode: Operate. Audience: volunteers on a phone in the hall or a laptop at the desk. Job: see what is waiting, open a badge, check stock, and jump into the queue that needs work.

Constraints: keep staff auth, badge URL/token open, inventory sections, quest review, resource tracking, radio/help, and existing routes. Participant cabinet stays as it is. Admin `/` has its own desk brief.

## Direction contract

THESIS: Volunteer `/` is the live desk. Counts, waiting work, stock, and badge open sit on the first screen. A card menu of destinations is the refused default.

OWN-WORLD: Staff cream panels, ink borders, yellow selection, red primary keys, blue checker ground. Hard offset shadows stay because this staff world already uses them. Inter for working text. No participant cabinet, no Bowlby lettering.

STORY: Sign in, read the waiting numbers, open a badge or a stock section, then clear proofs or help. Other jobs stay one tap away as navigation, not as the page itself.

FIRST VIEWPORT: Header with Volunteer desk and the signed-in name. A ruled status rail for proofs waiting, help open, stock left, and badges written. Badge open sits under that rail. Desktop splits inventory remaining from the proof and help queues. Phone stacks badge, queues, then stock.

FORM: User-specified Operate dashboard inside the established staff world. Code-led. Concept-seed skipped because the user named volunteer `/`, the live-operations job, and the incumbent staff world. Signature move: waiting queues and remaining stock update on the home desk so a volunteer can act without opening a menu first.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
