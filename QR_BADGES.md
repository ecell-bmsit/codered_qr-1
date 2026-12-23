# Preprinted badges 001-255

Printed destination: `https://codered-portal.vercel.app/qr/001` through `/qr/255`.
Numbers identify physical badges, not accounts or guaranteed physical seating positions.
No placeholder participant accounts are created.

## Deployment

Apply `migrations/013_preprinted_qr_badges.sql` after the existing migrations, then deploy the backend and client. The migration seeds all 255 slots without changing existing assignments when rerun. The generated images alone do not activate the live routes.

## Assign the final roster

Import participant details using the existing roster importer. Keep badge numbers as text when editing `output/qr-badges-001-255/badge-mapping.csv`.
For each participant, using an authenticated administrator session:

1. POST `/api/badges/issue` with `{ "participantId": "participant UUID" }` to obtain their active tag ID.
2. PUT `/api/qr/001/assignment` with `{ "tagId": "returned tag UUID" }` for the chosen printed badge number.
3. Verify the printed URL while signed in, before handing out the badge.

The API prevents overwriting a used slot and assigning one identity to multiple slots. Repeating the same assignment is safe. Participant names, team IDs, and transaction history remain in existing participant records.

If a badge is lost, revoke/reissue its identity using the existing badge tools and assign the new identity to a spare number. The old numbered URL stays attached to its inactive identity. Assigned tag records are protected against deletion so a roster wipe cannot silently recycle printed badges; use updates rather than destructive roster replacement after assignment.

Existing NFC routes remain intact. Numbered QR destinations resolve to the existing authenticated profile/resource pages. The participant scanner defaults to its camera and accepts numbered QR URLs. Volunteer fast-issue and badge-writing interfaces still retain their existing NFC workflows; their full QR UI conversion is separate from this print batch.

## Generate artwork

Run `node scripts/generate-numbered-qr.cjs` from the repository root after installing root and client dependencies. This produces 255 PNGs (1024 square), 255 SVGs, a blank participant mapping CSV, and printing notes. Keep the white quiet zone intact. Test a printed sample before bulk printing.
