# Frontend security review

## Scope and method

Reviewed the route table in `client/src/main.jsx` (all CodeRed, VentureX, participant, staff, admin, public badge, display, game, and demo pages), their shared API/auth code, the shipped `client/dist` assets, and the two standalone village pages under `client/public`. This is a static source and bundle review; it does not claim authenticated browser testing or a deployed header scan. Route guards are UI controls, so server authorization was checked where relevant.

## Findings

Status: the three items below have fixes in the working tree. Deployment header behavior still needs verification on the hosted app.

Local verification: `npm run build` succeeded, all 86 backend tests passed, and `node --test client/test/security.test.js` passed its two origin and cache tests. The new CSP has not been verified on the deployed host.

### 1. Content Security Policy is disabled (medium)

The initial review found `backend/src/app.js:15` configured Helmet with `contentSecurityPolicy:false`, while `vercel.json` had no CSP for static responses. This is addressed by enabling Helmet's API CSP and adding a CSP to Vercel responses. The iframe game in `client/src/pages/WinterVillageGame.jsx:34` remains same origin and unsandboxed; isolate it only after validating its `postMessage` and asset behavior in a browser. Verify the deployed CSP response header and check browser violations before treating this item as closed in production.

### 2. Scanner accepts profile paths from unrelated origins (low)

`client/src/pages/QrScanner.jsx`, `client/src/pages/Network.jsx`, and `client/src/pages/VenturexPages.jsx` previously used the pathname from arbitrary full URLs. The scanner and both network entry forms now reject unrelated origins. `client/src/printedQr.js` now requires the current origin for full badge URLs. Local paths, badge IDs, and handles remain accepted.

### 3. Stored participant profile remains in session storage after browser refresh (low)

`client/src/venturexCache.js` previously persisted the VentureX participant profile in `sessionStorage`. The home page now keeps the profile in memory and refetches it after reload; only network statistics remain cached. Reading a prior cache entry removes its stored profile. This was local exposure, not a remote authentication bypass.

## Controls observed

- Session cookies are `HttpOnly` and `SameSite=Lax` (`backend/src/auth.js:6`); the frontend does not store an auth token in local or session storage.
- React renders profile and announcement text as text. No application `dangerouslySetInnerHTML`, `eval`, or `new Function` sink was found in `client/src`.
- Profile links returned by the CodeRed API pass through an HTTP(S) URL filter (`backend/src/nfc.js:10`), and CodeRed profile updates validate URL schemes (`backend/src/routes/participants.js:32`). Repository submissions are restricted to verified GitHub URLs (`backend/src/submissions.js:14-25`).
- Staff return paths reject external URL forms (`client/src/pages/StaffLogin.jsx:7-10`). API requests use cookie credentials and role checks are implemented on API routes; the route guards alone are not relied on for server access.

## Page coverage and limits

The static review covered every route declared at `client/src/main.jsx:46-108`, including `/login`, `/staff-login`, `/`, `/profile`, `/network`, `/scan`, `/p/:username`, QR/NFC badge pages, `/repository`, `/event`, `/leaderboard`, `/operations`, `/wifi`, `/welcome`, `/portal-guide`, `/pass`, `/menu`, `/winter-challenges`, `/games/:id?`, `/game`, `/timer`, `/timer/control`, `/campus-map`, `/demo/seating`, all `/volunteer/*` and `/admin/*` paths, and all `/venturex/*` paths. It also covered the static `/sprout-village/index.html` and `/winter-village/index.html` bundles. The audit did not log in as each role, exercise live mutations, or inspect production response headers. These findings should be verified against the deployed app before closing them.
