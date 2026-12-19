# Module tests and 500-user readiness

Date: 19 December 2026. Scope: local React client and Express API. No production database or deployed load target was used.

## Executed checks

| Area | Result | Evidence |
| --- | --- | --- |
| API routing, health, CORS, auth boundaries, NFC, quests, operations, roster, resources, repository | Pass: 21 tests | `cd backend; npm test` |
| Login and OTP throttling, including many users behind one IP | Pass: 4 tests | `backend/test/ratelimit.test.js` |
| Backend syntax | Pass | `cd backend; npm run check` |
| React production build | Pass, with a 1.68 MB main JS chunk warning | `cd client; npm run build` |
| 500 simultaneous local health connections | Fail: 232 HTTP 200, 268 `ECONNREFUSED` | `cd backend; node scripts/load-local-health.js` |
| 500-visitor module demo | Pass: 4,000/4,000 expected responses across eight scenarios | `cd backend; node scripts/demo-500-users.js` |

All 25 automated tests passed. These tests cover access control and request validation; they do not exercise full authenticated database workflows or browser journeys.

## Functional module inventory and gaps

| Module | Implemented path | Next end-to-end test |
| --- | --- | --- |
| Participant auth and profile | OTP, session, onboarding | Issue OTP in staging, sign in, edit profile, sign out |
| Staff auth/admin | Staff login, account management | Create volunteer; verify role isolation and revocation |
| Identity and NFC/QR | Badge resolution, connection, resource action | Scan active, revoked, duplicate and own badges |
| Quests/game | Town, proof upload, review | Submit each proof type; approve/reject; check points |
| Operations | Announcements, help, resource inventory | Create, resolve, claim and return with reconciliation |
| Event and repositories | Schedule, map, leaderboard, GitHub submission | Verify links, locked state, ranking and mobile map |

## 500-person traffic result

### Self-contained demo

`backend/scripts/demo-500-users.js` simulates 500 visitors making one request each to health, auth, participants, NFC, network, quests, admin and operations. It uses 40 concurrent local connections and no database writes. In the observed run, all 4,000 responses matched expectations in 2,534 ms; each scenario's p95 was 36 ms. The seven protected-module scenarios expect HTTP 401 because the simulated visitors have no sessions. This demonstrates routing and access-control behavior under a moderate local queue, not successful participant workflows or production capacity.

Run it with `cd backend; node scripts/demo-500-users.js`. The script prints per-module success counts and p95 latency. It requires installed backend dependencies but no staging URL or real accounts.

### Immediate-connection burst

**Local burst measured; full user capacity not measured.** The reproducible script `backend/scripts/load-local-health.js` opened 500 HTTP connections at once to a local Express `/api/health` endpoint. Two runs returned 232 HTTP 200 and 268 `ECONNREFUSED`; the first finished in 635 ms with p95 of 584 ms across all attempts. Raising the local listen backlog to 511 produced the same count, so the cause is not established. This endpoint makes no database query, so the result is a local connection baseline, not a deployed 500-user test or evidence about Supabase capacity. The in-memory limiter allows 1,000 requests per IP per 15 minutes per process; 500 people making two login or OTP requests can reach that ceiling. Serverless instances each have separate counters. Database capacity, authenticated latency, errors and cold starts remain unknown.

To certify a 500-person event, use a staging deployment with test accounts and disposable data. Run 500 virtual users for 15 minutes with realistic arrival rates: 60% participant reads, 20% profile/network/quest reads, 10% scans or claims, 10% login/OTP and submissions. Include a burst of 500 arrivals over one minute and a shared venue IP. Record p50/p95/p99 latency, 4xx/5xx rates, database connections, function concurrency, OTP delivery, duplicate claims, and stock reconciliation. Set pass thresholds before the run (suggested: p95 reads under 2 seconds, writes under 3 seconds, server errors under 1%, zero duplicate claims or lost writes). Do not send this workload to the live event database.
