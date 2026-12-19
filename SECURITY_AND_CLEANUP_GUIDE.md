# Security concerns and cleanup guide

Date: 19 December 2026. This is a repository review, not a penetration test.

## Concerns to address

1. `backend/src/rateLimit.js` stores counters in process memory. Serverless instances do not share limits; use a shared store and verify venue Wi-Fi behavior at 500 users. Its IP ceiling is 1,000 requests per 15 minutes per scope.
2. `backend/src/app.js` disables Content Security Policy. Add a tested CSP for the React app and review the relaxed cross-origin resource policy.
3. The health route returns `database: supabase` without querying the database. Treat it as process health only; add a separate dependency check for operators.
4. Repository includes participant exports and proof images (`*.csv`, migration JSON, `uploads/`). Inventory whether these contain personal data, restrict access, set retention, and remove them from distribution after verified archival. Do not delete event records blindly.
5. Quest images are checked by MIME type and size in `backend/src/routes/quests.js`. Add file-signature validation and malware scanning if untrusted uploads will be retained or served.
6. The production build warns of a 1.68 MB main JavaScript chunk. Split large game/map routes to reduce first-load cost for venue networks.

## Cleanup sequence

1. Back up Supabase data and storage; document owner, retention period and recovery procedure.
2. Confirm `.env.local` is ignored and absent from tracked files. Rotate credentials if any were previously committed. Keep secrets in deployment secret storage.
3. Review `uploads/`, migration exports, CSVs and spreadsheets for personal data. Move required records to controlled storage; delete local copies only after retention approval.
4. Separate one-time migration, seed, debug, and destructive scripts from routine deployment. Label their required environment and add dry-run behavior to cleanup scripts.
5. Remove generated `client/dist` and dependency directories from commits; keep lockfiles. Review duplicate root and backend migration/script copies before consolidation.
6. Re-run `npm test`, `npm run check`, and the client build; then run staging smoke tests and the 500-user scenario described in `TEST_REPORT_500_USERS.md`.
