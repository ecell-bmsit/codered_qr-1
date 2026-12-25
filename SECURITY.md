# Portal security review

Reviewed: 24 December 2026. Scope: the current repository working tree, including the Express API, React portal, migrations, scripts, deployment configuration, and tracked artifacts. This is a source review; deployed settings and live database contents were not tested. Existing uncommitted changes were preserved.

## Findings

### 1. Needs validation: direct database RPC may bypass staff authorization

`migrations/004_nfc_primary.sql` creates `process_nfc_resource_action` as `SECURITY DEFINER` but never revokes the default `EXECUTE` privilege from `PUBLIC`. `migrations/019_event_record_isolation.sql` replaces it without adding a revoke. The function accepts a badge hash, resource ID, volunteer ID, action, and request ID; it does not authenticate the caller or check that the supplied volunteer is allowed to act. It changes inventory and transactions. The Express route does check staff access before calling it, but a direct database RPC call does not pass through Express. In contrast, `process_event_resource_action` explicitly revokes `PUBLIC` execution in migration 017. This finding depends on the deployed database's actual function grants and whether an untrusted client has the project's public API key; neither is established by the repository alone.

**Safe check:** In a disposable database with the migrations applied, inspect `pg_proc` privileges for `process_nfc_resource_action` and test only an authorization-denied call as `anon` or `authenticated`. Do not mutate inventory. If executable, revoke it immediately.

**Fix:** `REVOKE ALL ON FUNCTION public.process_nfc_resource_action(text,uuid,uuid,text,uuid) FROM PUBLIC, anon, authenticated;` and grant `EXECUTE` only to `service_role`. Verify the grants after every migration and keep the function's own event and volunteer checks as defense in depth.

### 2. High: removed staff can keep using an issued session

`backend/src/auth.js` verifies the signed cookie but checks database existence only for participants (`sessionUser`, lines 15–20). Staff role and event are taken from the 24-hour JWT. `backend/src/routes/admin.js` accepts `req.user.role === 'admin'` for the whole admin router (line 2). Its later event check reads `staff_event_access`, but that table has no foreign key to the staff tables (`migrations/016_event_foundation.sql`, lines 89–94), so deleting a staff row does not remove its grant. A former administrator with the cookie can continue to read or change CodeRed data until expiry. `/api/auth/me` checks staff existence, but other endpoints do not call it.

**Safe check:** In a local test database, sign in as an admin, remove that staff row while leaving its event grant, then request `/api/admin/participants` with the original cookie. The expected response is 401 or 403. Do not use a production account for this check.

**Fix:** Resolve staff identity and active event grant in the shared authentication middleware on every request, or use a server-side session/version that is invalidated when staff access changes. Ensure all admin routes use the same check. Add a revocation regression test.

### 3. High: CodeRed staff authorization fails open when the grant table is absent

`backend/src/event.js` `staffAllowed` returns `true` for `42P01` and `PGRST205` (lines 27–34). These errors mean the `staff_event_access` table is missing or unavailable through PostgREST. `requireCoderedAccess` then permits any signed admin or volunteer account to CodeRed routes, including `/api/operations`, `/api/badges`, and `/api/admin` through their event middleware. This defeats event assignment during a partial or incorrectly migrated deployment. VentureX's `allowed` helper fails closed, so the behavior is inconsistent.

**Safe check:** In an isolated database without `staff_event_access`, use a valid staff session lacking CodeRed assignment and call a CodeRed staff endpoint. It should reject the request; current source returns authorized from `staffAllowed`.

**Fix:** Return `false` or a 503 configuration error for missing grant infrastructure. Require the migration before enabling staff routes; remove legacy permissive fallback after migration.

### 4. Needs validation: participant registration data and badge material are tracked in Git

`git ls-files` confirms the registration master CSV, `scripts/participants_qr_export.csv`, `seating_arrangements.xlsx`, both `migrations/email_qrcode_mapping.json` copies, badge ZIP archives, and generated QR images under `output/` are tracked. The mapping files and registration export contain identity data. Anyone who can read a clone or published source archive can access them, independent of portal authentication. Whether this crosses a security boundary depends on repository visibility and the intended audience for those records. Badge URLs should be treated as bearer material if they resolve to active tags or identity workflows. The current Vercel `outputDirectory` points to `client/dist`, so these files are not shown to be web served by that configuration.

**Fix:** Restrict repository and archive access immediately. Classify the records, remove them from the current tree and future commits, and evaluate history cleanup and notification. Reissue any active badge token contained in a distributed artifact. Keep test fixtures synthetic. Do not print the data into issue reports or CI logs.

### 5. Needs validation: authenticated users can read participant identity from any assigned CodeRed badge

`backend/src/routes/qr.js` `GET /:number` (lines 54–76) returns the assigned participant's name, participant ID, and team ID to any authenticated CodeRed user. Badge numbers are a small sequential range (`CR26001`–`CR26250`), so a participant can enumerate the roster without scanning badges. If the intended boundary is that a badge must be physically presented, the endpoint does not enforce it. The same route returns `unassigned` publicly, also exposing assignment state.

**Fix:** Decide whether this roster information is intentionally public to every participant. If not, require possession of a nonenumerable badge token for participant lookup, and reserve numeric badge lookup for authorized staff. Limit unauthenticated responses to a generic state.

### 6. Needs validation: fallback event queries can drop tenant filtering

`backend/src/event.js` `runEventQuery` retries a query without `event_id` after SQL error `42703` (lines 11–15). `writeWithEvent` similarly retries a write without event scoping (lines 21–25). During a partial schema migration, a request scoped to one event can read or write a shared table across events. The concrete impact depends on which tables lack `event_id` in the deployed database; it cannot be confirmed from repository source alone.

**Fix:** Fail closed when an event-scoped table lacks the event column. Run required migrations before enabling the corresponding route. Add an integration check with two events and a deliberately incomplete schema.

## Validation and coverage

- Reviewed route registration and authorization patterns in `backend/src/routes`, shared authentication and event helpers, portal source, deployment headers, migrations, and tracked data inventory.
- A route inventory found 116 `router` method registrations. The public entry points reviewed include OTP generation and verification, staff login, badge and NFC landing routes, public profiles, event status, and the timer feed. Authorization is applied in individual handlers or router middleware; this inventory is not a complete role-by-role execution test.
- `npm test` in `backend` passed 86 tests; `npm run check` passed. The existing tests do not cover staff deletion with an outstanding JWT or direct database RPC grants.
- `npm audit --offline --omit=dev --json` reported zero advisories in each of the five package locks (root, backend, client, Winter Village game, and Sprout Lands portfolio). Offline advisory data can be incomplete and this run omitted development dependencies.
- No production requests, secret values, or participant records were included in this report. The source paths in findings 2 and 3 are confirmed. The direct RPC grant, repository exposure, badge privacy rule, and fallback impact each need the specific validation described above.
- This review did not execute the full security audit workflow or test every route and dependency. A full route by role matrix, online dependency advisory scan across all lockfiles, database grant inspection, and staging verification remain useful before release.
- The existing uppercase `SECURITY.md` contains earlier frontend and disclosure notes. Its claims about CSP should be rechecked against the current `vercel.json`, which now defines a CSP header.

## Previous frontend review (23 December 2026)

# Security review and disclosure

Reviewed: 23 December 2026. Scope: repository source, React UI routes, browser-visible assets, and the Express API wiring. This is a static review, not a production penetration test. Do not send credentials or personal records in an issue; report suspected vulnerabilities privately to the repository maintainers and include the affected URL, reproduction steps, and impact. Rotate any exposed credential before discussing it publicly.

## What a browser can inspect

The deployment builds `client` with Vite and serves `client/dist` through Vercel. Vite copies every file in `client/public` to the site root unchanged. The browser can also read the built JavaScript, CSS, HTML, network requests and responses, browser storage, and any source maps that are deployed. UI route guards hide screens but cannot protect data or operations; the API must authorize every request.

| Surface | Observed behavior | Risk / action |
| --- | --- | --- |
| `/login`, `/staff-login`, QR/NFC badge pages, public profiles, `/timer`, `/demo/seating` | Routes render without a UI guard (`client/src/main.jsx`). | Treat page code and any data fetched by these pages as public. Verify each backing API returns only intended fields to an unauthenticated caller. |
| Participant pages (`/`, `/profile`, `/network`, `/wifi`, `/event`, `/game`, `/venturex/*`) | React guards call `/api/auth/me` and check role, event and onboarding. | Keep equivalent checks in each API handler. Do not rely on navigation or hidden buttons. |
| Staff pages (`/volunteer/*`, `/staff/resources`, `/admin/*`, `/venturex/admin`) | React role and event guards exist. | Test anonymous, participant, wrong event and wrong staff role against every API operation and exported file. |
| `/sprout-village/`, `/winter-village/`, `/assets/`, `/email/` | `client/public` contains standalone HTML, JavaScript, JSON, images, fonts and video. Vite publishes these as public files. | Inventory the generated game bundles and art for embedded credentials, personal data, internal URLs and obsolete code before each deploy. Remove unused builds from `public`. |
| `VITE_*` variables | `client/src/api.js` uses `VITE_API_URL`. | Build-time `VITE_*` values are readable in browser JavaScript. Use them only for public configuration. Keep service role keys, JWT secrets and mail credentials on the server. |
| Browser storage | `auth.jsx` keeps a role hint; `homeCache.js` and `venturexCache.js` persist API response snapshots in `sessionStorage`; `BadgeStation.jsx` persists a queue in `localStorage`. | A person using the same browser profile and any same-origin script can inspect these values. Minimize cached fields, clear on logout/account change, and assess the badge queue for participant data and retention. Storage values must never confer authority. |
| External profile and repository links | Profile links are rendered into anchors. Participant profile and VentureX update handlers accept only HTTP(S) URLs. | Keep server-side URL validation and output allowlists for all link sources, including imported records and repository links. |

## Findings and priorities

1. **High — tracked participant data outside the frontend.** Git tracks a registration master CSV, two `email_qrcode_mapping.json` files, QR badge archives and other `output/` files. These are not automatically served by the current Vercel output directory, but anyone with repository access or a published archive can inspect them. Confirm data classification and retention, restrict repository/archive access, move required records to controlled storage, remove sensitive files from future commits, and assess whether history cleanup and notification are required. `.gitignore` does not remove already tracked files. Avoid publishing badge mappings if they can be used to claim identities.
2. **Medium — no Content Security Policy in the API app.** `backend/src/app.js` explicitly disables Helmet CSP. The React HTML is served by Vercel rather than this Express app, so set and test a CSP on the actual frontend responses as well as API responses where relevant. Start with a report-only policy, account for game frames, images, fonts and external font hosts, then enforce it. A CSP reduces damage from script injection; it does not replace input validation.
3. **Medium — same-origin game iframe is unsandboxed.** `/game` loads `/sprout-village/index.html` in an iframe without `sandbox`. The parent verifies `postMessage` origin and source, which is good, but scripts in a same-origin iframe share the origin's browser privileges. If the game does not need same-origin access, host it on a separate origin or use a tested sandbox with only necessary permissions. Review the bundled game code as application code.
4. **Medium — cached data and badge workflow state remain inspectable.** Session and local storage contain response snapshots and a badge queue. Verify the exact fields at runtime, limit them to display needs, clear on logout and after badge issuance, and avoid long-lived local storage for names or identifiers where feasible. `httpOnly`, `secure` in production, and `SameSite=Lax` are set for the authentication cookie in `backend/src/auth.js`; no session token was found in browser storage.
5. **Medium — cookie-authenticated writes need a CSRF review.** The API uses a cookie and allows credentialed CORS for approved origins. `SameSite=Lax` helps, but it is not a complete CSRF design. Review all state-changing routes, especially form-compatible requests and login/logout; reject unexpected `Origin`/`Referer` and add an anti-CSRF token or equivalent defense where needed. Test with actual deployment domains and redirects.
6. **Low — build and deployment exposure should be checked continuously.** No `*.map` files were found in tracked `client/public`, and the Vite config does not enable source maps. Verify the deployed output after every build. Ensure `backend/.env.local`, repository exports, uploads, migration scripts and `output/` are absent from the public site. The existing `uploads/` proof images and exports require separate access and retention review even when not web-served.

The current API wiring applies authentication and event checks in route modules, and existing backend tests cover several anonymous and wrong-event cases. This review did not establish complete authorization coverage for every route. The API's `/api/health` reports `database: supabase` without querying it, so it is process health, not a database assurance.

## Release verification

1. Build the client and list `client/dist` recursively. Check all `.html`, `.js`, `.json`, `.map`, `.csv`, archives and hidden files against the approved public asset list. Search built text for secret names and actual credential patterns without printing values into CI logs.
2. In staging, use a clean browser and DevTools Network, Sources, Application and Storage panels. Visit every public page listed above. Confirm that responses contain only intended public fields and no source map or private file is available by direct URL.
3. Repeat API requests as anonymous, participant, volunteer, admin and wrong-event users. Verify both read and write authorization and object ownership. Direct URLs and copied requests matter more than UI visibility.
4. Test logout, account switching and shared-device use. Confirm caches and badge queues are cleared appropriately, browser back navigation cannot reveal sensitive data, and authenticated responses have suitable cache headers.
5. Check production response headers on the frontend host: CSP, HSTS, `X-Content-Type-Options`, referrer policy, frame policy and cache control. Verify origin and CSRF behavior using the real deployment domains.
6. Review dependency advisories and the generated game bundles before release. Run the backend security tests and deployment smoke checks after remediation.

## Research basis

- [Vite static asset handling](https://vite.dev/guide/assets.html) and [Vite environment variables](https://vite.dev/guide/env-and-mode.html)
- [OWASP Web Security Testing Guide: page content leakage](https://wstg.owasp.org/latest/05-Information_Gathering/05-Review_Web_Page_Content_for_Information_Leakage/)
- [OWASP Web Frontend Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Web_Frontend_Security_Cheat_Sheet.html)
- [OWASP ASVS access control](https://github.com/OWASP/ASVS/blob/master/4.0/en/0x12-V4-Access-Control.md) and [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
