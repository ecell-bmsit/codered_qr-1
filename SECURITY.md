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
