---
version: 1
slug: "client-src-pages-adminhome-jsx"
primary_target: "client/src/pages/AdminHome.jsx"
related_targets: ["client/src/pages/Dashboard.jsx", "client/src/pages/AdminOverview.jsx", "client/src/volunteer.css", "client/src/pages/ParticipantRoster.jsx", "client/src/pages/StaffManagement.jsx", "client/src/pages/BadgeRegistry.jsx", "client/src/pages/RepositoryAudit.jsx", "client/src/pages/ParticipantDetail.jsx"]
---

# Admin desk (main page)

Scope: admin `/`. Mode: Operate. Audience: organizers on a laptop at the control table, sometimes a phone in the hall. Job: read every live event number, create resources, find a participant, and open the job that needs work.

Constraints: keep staff auth, create resource, inventory, participant search, roster, staff accounts, NFC tags, quest review, resource tracking, repository audit, winter timer, radio/help, and existing routes. Inner admin pages keep a BACK control. Participant cabinet and volunteer desk stay as they are.

## Direction contract

THESIS: Admin `/` is the live control desk. Event numbers, waiting work, stock, and create-resource sit on the first screens. A card menu of destinations is the refused default.

OWN-WORLD: Staff cream panels, ink borders, yellow selection, red primary keys, blue checker ground. Hard offset shadows stay because this staff world already uses them. Inter for working text. No participant cabinet, no Bowlby lettering.

STORY: Sign in, read the live counts, create a resource or find a participant, then open roster, proofs, badges, staff, tracking, repositories, or the timer. Other jobs stay one tap away as navigation, not as the page itself.

FIRST VIEWPORT: Header with Admin desk and the signed-in name. A ruled status rail for participants, badges written, stock left, proofs waiting, help open, setup pending, repository conflicts, and event status. Event numbers sit under that rail. Named sections follow in order: Create resource, Find participant, Proofs waiting, Help open, Repositories, then Inventory with Food, Sleeping bag, and Coffee. Desktop pairs the first sections; phone stacks every section.

FORM: User-specified Operate dashboard inside the established staff world. Code-led. Concept-seed skipped because the user named admin `/`, the live-operations job, the incumbent staff world, and confirmed replace-home, BACK on inner pages, and the staff look. Signature move: every live count stays on the home desk so an organizer can act without opening a menu first.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
