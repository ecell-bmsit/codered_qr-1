# Preprinted badges CR26001-CR26250

Printed destination: `https://ecell-bmsit-events.vercel.app/qr/CR26001` through `/qr/CR26250`.
Numbers identify physical badges, not accounts or guaranteed physical seating positions.
No placeholder participant accounts are created.

## Deployment

Apply migrations 013, 014 and 015 in order, then deploy the backend and client. Migration 014 removes unused badges 251-255; migration 015 renames the remaining badges CR26001-CR26250. The generated images alone do not activate the live routes.

## Linking during onboarding

Give each team a packet of printed QRs. While creating their player card (`/profile`), each participant must scan any free QR from the packet and it is linked to their profile (`POST /api/qr/:number/claim`). A QR belongs to one person, and a person has one QR. The portal does not know which packet belongs to which team, so any free QR can be linked.

Fix a wrong scan with **Unlink badge** on `/admin/tags`. To free every CodeRed badge before handing packets out, run `node scripts/unlink_qr_badges.js` in `backend` for a dry run, then add `--confirm`. It saves a backup in `backend/backups/`; undo with `--restore <file>`.

VentureX works the same way: on `/venturex/profile`, each participant scans any free `VX26001`–`VX26130` QR (`POST /api/venturex/qr/:code/claim`). To fix a wrong scan, an administrator marks that badge lost on `/venturex/admin`, which frees the number.

## Assign the final roster manually

Import participant details using the existing roster importer. Keep badge numbers as text when editing `output/qr-badges-CR26001-CR26250/badge-mapping.csv`.
For each participant, using an authenticated administrator session:

1. POST `/api/badges/issue` with `{ "participantId": "participant UUID" }` to obtain their active tag ID.
2. PUT `/api/qr/CR26001/assignment` with `{ "tagId": "returned tag UUID" }` for the chosen printed badge number.
3. Verify the printed URL while signed in, before handing out the badge.

The API prevents overwriting a used slot and assigning one identity to multiple slots. Repeating the same assignment is safe. Participant names, team IDs, and transaction history remain in existing participant records.

If a badge is lost, revoke/reissue its identity using the existing badge tools and assign the new identity to a spare number. The old numbered URL stays attached to its inactive identity. Assigned tag records are protected against deletion so a roster wipe cannot silently recycle printed badges; use updates rather than destructive roster replacement after assignment.

Existing NFC routes remain intact. Numbered QR destinations stay on `/qr/CR26…` for participants and `/volunteer/badge/CR26…` for volunteers. Meal, inventory, pass, and volunteer desk screens resolve printed `CR26` numbers through `/api/qr/:number`. If a printed badge is lost, mark it lost with `PATCH /api/qr/CR26001/revoke`; the number stays bound to the inactive identity.

## Generate artwork

Run `node scripts/generate-numbered-qr.cjs` from the repository root after installing root and client dependencies. This produces 250 PNGs (1024 square), 250 SVGs, a blank participant mapping CSV, and printing notes. Keep the white quiet zone intact. Test a printed sample before bulk printing.
