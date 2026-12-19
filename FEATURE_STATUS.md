# Feature status, stale pages and remaining work

Date: 19 December 2026. Status comes from route wiring and code inspection; live deployment behavior was not verified.

## Implemented in the current React/API code

Participant and staff sign-in; participant profile and pass; public/NFC profile; QR scan; participant networking; quests and single-player town; volunteer quest review and NFC actions; admin overview, NFC, staff, roster and participant detail; operations, help and announcements; resources; repository submission and audit; event info, campus map and leaderboard. The routes are mounted in `client/src/main.jsx` and API modules in `backend/src/app.js`.

## Stale or review-needed pages

`ParticipantDashboard.jsx` is active through `Dashboard.jsx` at `/`. `PixelTownGame.jsx` is active inside `/quests`; it is a component, not a standalone route. No unused page was proven by the route and import check. Older migration documents and duplicate scripts describe earlier architecture; verify them against the current React/Express/Supabase stack before using operationally. The repository submission page is intentionally locked while `submissionsOpen` is false; verify the event-specific setting before launch. No live URL audit was run, so deployed stale pages are unconfirmed.

## Remaining work

1. Complete authenticated browser and database workflow tests for each role and module.
2. Run and meet the 500-user staging load test; tune shared rate limiting and database capacity from measured results.
3. Add pagination to large admin and activity listings and reconcile totals beyond current per-query limits.
4. Tighten upload validation, CSP and personal-data retention as outlined in `SECURITY_AND_CLEANUP_GUIDE.md`.
5. Split the large client bundle and verify low-bandwidth/mobile performance.
6. Audit deployed URLs for stale pages and consolidate legacy scripts/docs after checking event operations dependencies.
