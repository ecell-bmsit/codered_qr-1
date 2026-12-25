# CodeRed portal testing report

Date: 25 December 2026  
Local site: `http://127.0.0.1:5176` (Vite) + `http://127.0.0.1:5000` (Express)  
Deployment: `https://ecell-bmsit-events.vercel.app`  
Database: the local API and the deployment share the same Supabase project.

This report records what was executed. Authenticated browser sessions used signed cookies against existing accounts. Live write actions such as meal claims, help-ticket creation, badge assignment, and OTP email delivery were left unrun so event data stayed unchanged.

## Verdict

The deployed portal is up and serving the React app plus the same-project API. Public pages, role-based screens, and the main read APIs worked on both the local site and the deployment.

**500 people opening the site at the same time is supported for read traffic.** On the deployment, 500 simultaneous requests succeeded for the HTML shell, `/api/health`, public QR lookup, authenticated `/api/auth/me`, and authenticated `/api/participants/me`. A mixed 500-visitor read run also completed with 500/500 successes.

Authenticated profile reads at 500 concurrency were slower: live p95 was **3.4 seconds**. That is usable for a simultaneous login wave, and it is above a 2-second read target. This run did **not** prove 500 simultaneous meal claims, OTP sends, or a 15-minute mixed write peak.

One live feature is broken for participants: **GitHub repository status returns HTTP 500** because `participants.github_link` is missing. Admin repository audit still loads because that route falls back to `github_profile`.

Printed CodeRed, VentureX, and volunteer QR cards currently resolve as **unassigned**. Scan-to-desk and connect flows that need an assigned printed badge could not be completed on live data.

## How testing was done

| Layer | What ran |
| --- | --- |
| Automated | `backend`: `npm run check`, `npm test` → 86/86 pass. `client`: `node --test test/games.test.js test/security.test.js` → 7/7 pass. `client`: `npm run build` succeeded, with a chunk-size warning. |
| API probe | Public and authenticated GET routes on local Express and the deployment. |
| Browser | Login chooser, CodeRed OTP form, VentureX OTP form, staff login, QR pages, seating, timer, campus-map redirect, and signed-in participant / volunteer / admin / VentureX journeys. |
| Stress | Burst concurrency 50 → 100 → 250 → 500 on health, HTML, QR, and authenticated reads. Mixed 500-visitor read pass. |

`scripts/check-react-deployment.js` reported 3 failures against the live site. Those checks are stale: the HTML title is now `Participant Portal`, and OTP validation now returns `A valid email is required`. The live pages and API themselves responded correctly.

## Current event data observed during testing

| Item | Observed value |
| --- | --- |
| CodeRed event | `open` |
| VentureX event | `open`, registration open |
| CodeRed participants on admin desk | 39 |
| Printed CodeRed QR badges | 250, **0 assigned** |
| Printed VentureX QR badges | 130, **0 assigned** |
| Volunteer cards sampled | `vol001` unassigned |
| NFC tag rows | 12 total, 8 active |
| Admin stock left | 1434 |
| Open help requests on volunteer desk | 6 |

## Feature results

Pass means the screen or API returned the expected successful or correctly rejected result. Blocked means the feature exists, and live data or missing credentials prevented a full happy-path run.

### Public and login

| Feature | Local | Deployment | Notes |
| --- | --- | --- | --- |
| Event chooser `/login` | Pass | Pass | CodeRed ’26 and VentureX ’26 buttons render. |
| CodeRed OTP form | Pass | Pass | Email field and Send login code render. |
| VentureX OTP form | Pass | Pass | Registration is open; form renders. |
| OTP generate with empty body | Pass | Pass | HTTP 400, `A valid email is required`. |
| OTP verify with bad payload | Pass | Pass | HTTP 400. |
| Real OTP email + code entry | Not run | Not run | Needs a reachable inbox. |
| Staff login page | Pass | Pass | Event and role switches render. |
| Staff login with wrong password | Pass | Pass | UI and API return `Invalid credentials`. |
| Staff login with a real password | Not run | Not run | Passwords were not used. |
| Unauthenticated `/api/auth/me` | Pass | Pass | HTTP 401. |
| Campus map while logged out | Pass | Pass | Redirects to `/login`. |
| Public seating `/seating` | Pass | Pass | Hall map and team search render. |
| Public timer `/timer` | Pass | Pass | Display loads; current value `00:00:00`. |
| Unknown API route | Pass | Pass | HTTP 404 JSON. |

### Printed badges

| Feature | Local | Deployment | Notes |
| --- | --- | --- | --- |
| `/qr/CR26001` | Pass | Pass | Unassigned message and login link. |
| `/qr/CR26111` | Pass | Pass | Unassigned. |
| Invalid badge API | Pass | Pass | HTTP 400 for a bad number. |
| `/venturex/qr/VX26001` | Pass | Pass | Unassigned. |
| `/volunteer/qr/vol001` | Pass | Pass | Unassigned volunteer card. |
| Invalid volunteer card | Pass | Pass | HTTP 400. |
| Assigned badge profile / desk | Blocked | Blocked | No printed badge currently has `tag_id`. Volunteer desk for `CR26001` returns HTTP 409. |
| Camera QR scan | Screen loads | Screen loads | Camera hardware was not exercised. Headless VentureX scan showed a camera-start error, which is expected without a camera. |
| NFC `GET /api/nfc/my-tag` for a tagged participant | Pass | Pass | Tag URL returned. |
| Public NFC resolve while logged out | Pass | Pass | HTTP 200 with `authenticated: false` and no participant card. |
| `GET /api/winter/public` | Pass | Pass | HTTP 200. |

### CodeRed participant

Signed-in participant journeys were opened locally and on the deployment.

| Feature | Local | Deployment | Notes |
| --- | --- | --- | --- |
| Home / player card | Pass | Pass | |
| Menu, pass, profile, welcome, portal guide | Pass | Pass | Pass shows awaiting badge. |
| Network | Pass | Pass | |
| Wi-Fi | Pass | Pass | |
| Event checkpoint | Pass | Pass | |
| Winter leaderboard and challenges | Pass | Pass | |
| Gaming Corner | Pass | Pass | Snake, Ping Pong, Brick Breaker, Meteor Dodge, Memory Match listed. |
| Winter village `/game` | Pass | Not rechecked after settle | Local page loaded with a Back control. |
| Operations / radio / help | Pass | Pass | Announcements load. Creating a help ticket was not submitted. |
| Campus map | Pass | Pass | Floors 2–4 render. |
| Scan page | Pass | Pass | Start camera control present. |
| Repository page | **Fail** | **Fail** | UI shows `Unexpected server error`. `GET /api/participants/repository` → HTTP 500. Server log: `column participants.github_link does not exist`. |
| Participant blocked from admin/resources | Pass | Pass | HTTP 403. |

### CodeRed volunteer and admin

| Feature | Local | Deployment | Notes |
| --- | --- | --- | --- |
| Volunteer desk | Pass | Pass | Scan, inventory, help, timer links present. |
| Inventory and food days | Pass | Pass | Food, sleeping bag, coffee sections load. |
| Resource tracking | Pass | Pass | |
| Timer control and proof review | Pass | Pass | Timer currently ended. |
| Volunteer badge desk for unassigned QR | Pass | Pass | Correctly reports unassigned. |
| Volunteer blocked from admin roster | Pass | Pass | HTTP 403. |
| Admin desk | Pass | Pass | Counts load after the page settles. |
| Badge registry `/admin/tags` | Pass | Pass | 250 unassigned of 250. |
| Staff accounts | Pass | Pass | |
| Participant roster | Pass | Pass | 39 rows. |
| Repository audit | Pass | Pass | Page loads. |
| Admin APIs: stats, roster, staff, NFC tags, QR list, resources, submissions setting, winter review | Pass | Pass | HTTP 200. |

### VentureX

| Feature | Local | Deployment | Notes |
| --- | --- | --- | --- |
| `/api/venturex/status` | Pass | Pass | `registrationOpen: true`. |
| VentureX participant home, menu, profile, pass, scan, network, event, wifi, challenges, seating, map, games, operations | Pass | API pass; UI sampled on login/QR | Pass reports no badge assigned. |
| VentureX participant blocked from CodeRed `/api/participants/me` | Pass | Pass | HTTP 403. |
| VentureX participant blocked from volunteer resources | Pass | Pass | HTTP 403. |
| VentureX admin desk | Pass | API pass | Roster, resources, badges, staff access APIs returned 200 locally. |
| VentureX volunteer desk | Blocked | Blocked | No VentureX volunteer with event access was found for a signed-in UI run. |

## Automated tests

Backend `npm test`: **86 passed, 0 failed**. Coverage includes health, CORS, OTP validation, QR/NFC access control, VentureX isolation, rate limits, Wi-Fi, winter houses, badges, and profile updates.

Client unit tests: **7 passed**. Games rules and printed-QR origin checks passed.

Backend `npm run check`: passed.

Client production build: passed in 1.70s. Largest JS chunks after minify: `three.module` 525 kB, `index` 468 kB, plus a 369 kB ESM chunk. The older 1.68 MB single-chunk warning is gone; chunks above 500 kB still warn.

## Stress testing

All stress traffic was read-only. Pass rule used here: every request returns the expected 2xx/HTML success, with no 5xx.

### Local Express, already running on port 5000

| Test | Concurrency | Success | p95 | Notes |
| --- | ---: | ---: | ---: | --- |
| `GET /api/health` | 500 | 500/500 | 278 ms | |
| `GET /api/qr/CR26001` | 500 | 500/500 | 1981 ms | Hits the database. |
| `GET /api/auth/me` authenticated | 500 | 500/500 | 5963 ms | Single Node process queues DB work. |
| `GET /api/participants/me` authenticated | 250 | 250/250 | 3241 ms | |
| `GET /api/participants/me` authenticated | 500, first burst | 279/500 | — | 221 client `TypeError` failures. |
| `GET /api/participants/me` authenticated | 500, retry | 500/500 | 6865 ms | Retry succeeded; first burst was not stable. |
| Vite `GET /` | 500 | 500/500 | 860 ms | Dev server only. |
| Mixed 500 visitors, concurrency 80 | 80 | 500/500 | 2451 ms | `/`, `/login`, health, QR, VentureX status. |

The older script `backend/scripts/load-local-health.js` still reports **232/500** with `ECONNREFUSED` on this Windows machine. That script opens 500 raw sockets with `agent: false`. The later `fetch` burst against the same health route succeeded 500/500, so the old script is a local socket-limit result, not the deployed capacity result.

`backend/scripts/demo-500-users.js` completed 500 visitors × 8 modules at concurrency 40. Seven modules matched. The quests scenario failed 500/500 because `/api/quests` now returns 404; winter challenges replaced that route. The script still expects 401.

### Deployment `https://ecell-bmsit-events.vercel.app`

| Test | Concurrency | Success | Wall time | p50 | p95 | p99 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `GET /api/health` | 50 | 50/50 | 598 ms | 401 ms | 454 ms | 489 ms |
| `GET /api/health` | 100 | 100/100 | 1039 ms | 350 ms | 959 ms | 1004 ms |
| `GET /api/health` | 250 | 250/250 | 1077 ms | 489 ms | 525 ms | 574 ms |
| `GET /api/health` | 500 | 500/500 | 1382 ms | 1003 ms | 1042 ms | 1064 ms |
| `GET /` HTML shell | 500 | 500/500 | 862 ms | 560 ms | 718 ms | 730 ms |
| `GET /api/qr/CR26001` | 50 | 50/50 | 2019 ms | 1435 ms | 1867 ms | 1890 ms |
| `GET /api/qr/CR26001` | 500 | 500/500 | 2502 ms | 1455 ms | 2036 ms | 2209 ms |
| `GET /api/participants/me` | 100 | 100/100 | 2782 ms | 1474 ms | 2169 ms | 2317 ms |
| `GET /api/participants/me` | 250 | 250/250 | 3200 ms | 2008 ms | 2473 ms | 2625 ms |
| `GET /api/participants/me` | 500 | 500/500 | 4140 ms | 2907 ms | 3372 ms | 3566 ms |
| `GET /api/auth/me` | 500 | 500/500 | 4323 ms | 2343 ms | 3101 ms | 3311 ms |
| Mixed 500 visitors, concurrency 100 | 100 | 500/500 | 3204 ms | 452 ms | 1097 ms | 1467 ms |

After the live bursts, `/api/health` still returned `{"status":"ok","database":"supabase"}`.

## Will the deployment work if 500 people use the app at the same time?

**Yes for simultaneous reads and page loads. Not fully proven for a 500-person write peak.**

Evidence for yes:

- The live site accepted 500 concurrent homepage loads with 500/500 HTTP 200 and p95 718 ms.
- The live API accepted 500 concurrent health checks with 500/500 HTTP 200 and p95 1.0 s.
- 500 concurrent public QR lookups succeeded, p95 2.0 s.
- 500 concurrent authenticated session and profile reads succeeded, p95 3.1–3.4 s.
- A mixed 500-visitor read pass succeeded 500/500.

Limits of that yes:

- 500 people each loading the full JS bundle is heavier than fetching the HTML shell. The HTML burst passed; a full asset waterfall for 500 browsers was not simulated.
- Authenticated reads at 500 concurrency slow to about 3–3.5 seconds p95.
- OTP email, meal claim, return, help create, proof upload, and badge assignment were not load-tested. Those writes share Supabase and, for claims, resource row locks.
- Venue Wi-Fi, phone cameras, and NFC hardware were not part of this run.
- Rate limiting is in-memory per serverless instance. The configured IP ceiling is 1000 requests / 15 minutes, which is sized for a shared venue IP, and it was not exhausted by this read test.
- Local `node server.js` is a weaker stand-in for Vercel. One local 500-wide profile burst dropped connections; the deployment burst did not.

Practical reading: 500 people can open the deployed portal together and load participant/staff read screens. If those 500 people also claim meals or request OTPs in the same seconds, run a separate write-load test on disposable data before treating that peak as proven.

## Defects and follow-ups

1. **Participant repository API 500** on local and deployment: `participants.github_link` does not exist. The repository page is unusable until the column is added or the route falls back the way admin audit already does.
2. **Printed badges are all unassigned**, so registration-desk assignment and assigned-badge scan flows are not live-ready on current data.
3. **`scripts/check-react-deployment.js` is stale** against the current title and OTP error text.
4. **`backend/scripts/demo-500-users.js` still calls retired `/api/quests`.**
5. Full OTP login, real staff password login, camera scanning, physical NFC taps, and claim/return writes remain for a credentialed pilot. API-level NFC recovery and logged-out resolve did pass.
6. A 15-minute mixed write load with disposable accounts is still the right next capacity test if 500 people will also issue resources at once.

## Commands used

```powershell
cd backend
npm run check
npm test
npm start

cd ..\client
npx vite --host 127.0.0.1 --port 5176
npm run build
node --test test/games.test.js test/security.test.js
```

Health after testing:

```text
GET /api/health → {"status":"ok","database":"supabase"}
```
