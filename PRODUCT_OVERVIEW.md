# CodeRed — Event Operations and Participant Experience Platform

> A web platform that brings participant identity, QR-based resource tracking, volunteer workflows, and organizer visibility into one event system. The product was used at **CodeRed 3.0 for 3,000 participants** and is evolving toward NFC-enabled networking and a richer participant experience.

**Document date:** 11 October 2026  
**Purpose:** Comprehensive product overview for portfolios, stakeholder discussions, technical handover, and future event planning.  
**Evidence basis:** Repository implementation and documentation, plus the event usage figure supplied by the product owner.

## Contents

1. [Executive overview](#1-executive-overview)
2. [Deployment and numbers](#2-deployment-and-numbers)
3. [Problem and product value](#3-problem-and-product-value)
4. [Users and responsibilities](#4-users-and-responsibilities)
5. [Capability inventory](#5-capability-inventory)
6. [End-to-end workflows](#6-end-to-end-workflows)
7. [Resource rules and integrity](#7-resource-rules-and-integrity)
8. [Architecture](#8-architecture)
9. [Data model](#9-data-model)
10. [API surface](#10-api-surface)
11. [Security and privacy](#11-security-and-privacy)
12. [Scale and capacity planning](#12-scale-and-capacity-planning)
13. [Measurement framework](#13-measurement-framework)
14. [Event operations playbook](#14-event-operations-playbook)
15. [Development and deployment](#15-development-and-deployment)
16. [Limitations and roadmap](#16-limitations-and-roadmap)
17. [Product positioning and reusable copy](#17-product-positioning-and-reusable-copy)
18. [Evidence and documentation references](#18-evidence-and-documentation-references)

## 1. Executive overview

CodeRed is an event operations and participant experience platform designed around the practical demands of running a large hackathon. It gives participants a digital identity and gives volunteers a way to identify the person in front of them, check eligibility, and record an operational action. Organizers can inspect participant records, track resource distribution, review activity, and coordinate event support.

The product was used at **CodeRed 3.0 for 3,000 participants**. This is the central historical adoption figure supplied by the product owner. It demonstrates real event use at a meaningful scale; it does not establish concurrent users, transaction volume, uptime, or the number of people who completed every digital workflow.

The repository captures an evolution from QR-led logistics to a broader event hub. Newer code includes NFC badge resolution, participant profiles, professional links, networking connections, quests with proof review, team leaderboards, campus navigation, repository submissions, and dedicated staff administration.

The product connects three operational layers:

- **Identity:** who the participant is, which team and track they belong to, and where they are assigned.
- **Operations:** which resources have been issued, what remains available, and which actions staff have recorded.
- **Experience:** how participants find information, meet peers, complete activities, submit projects, and request help.

## 2. Deployment and numbers

### 2.1 Historical adoption

| Metric | Number | Meaning and evidence |
| --- | ---: | --- |
| Event edition | CodeRed 3.0 | Historical event identified by the product owner |
| Participants served at the event | **3,000** | Product-owner-supplied deployment figure |
| Primary user roles in the current implementation | **3** | Participant, volunteer, administrator |
| Badge access channels in the newer implementation | **2** | NFC URL and QR fallback |
| Professional link fields | **3** | GitHub, LinkedIn, portfolio |
| Campus floors represented in the current map | **3** | Floors 2, 3, and 4 |
| Quest proof formats | **3** | Image, link, text |
| Quest review states | **3** | Pending, approved, rejected |

### 2.2 Concrete implementation numbers

These describe the inspected React/Express implementation. They are configuration or code facts, not CodeRed 3.0 performance results.

| Setting or behavior | Current value |
| --- | --- |
| Application session lifetime | 1 day / 24 hours |
| Accepted participant OTP input length | 6–8 digits |
| Profile username length | 3–30 characters |
| Maximum quest proof upload | 2 MiB, described as 2 MB in the UI |
| Image proof MIME types | JPEG, PNG, WebP |
| Staff proof review batch limit | 100 submissions |
| Signed proof image link lifetime | 300 seconds / 5 minutes |
| Team leaderboard response limit | Top 50 teams |
| Leaderboard private cache duration | 15 seconds |
| Resource activity response limit | 3,000 transaction rows per resource |
| Admin tag listing limit | 1,000 tags per response |
| GitHub repository verification timeout | 5 seconds |
| Default resource claim allowance | 1 claim, subject to resource rules |
| Coffee claim allowance | Up to 3 claims per participant |

Response limits are ceilings on individual queries. A 3,000-row activity response or 1,000-tag list does not prove complete reporting for a 3,000-person event; pagination and reconciliation matter.

### 2.3 Numbers that are not yet established

This document does not claim a measured total for successful scans, issued meals, volunteer accounts, teams, networking connections, quest completions, peak concurrency, cost savings, uptime, or average processing time. Those should be added from historical exports or production telemetry.

## 3. Problem and product value

At a large event, logistics are repeated thousands of times. Participants need to find their team, seat, meals, facilities, and deadlines. Volunteers need to verify identity quickly while avoiding duplicate distribution. Organizers need a trustworthy view of inventory, unresolved issues, and participant activity.

When these workflows rely on disconnected spreadsheets and manual communication, each desk develops its own version of the event state. A participant may have already claimed a resource at another station, a borrowed item may have no recorded return, and organizers may struggle to reconcile distribution with remaining stock.

CodeRed provides a shared operational record tied to participant identity. The intended benefits are faster lookup, consistent eligibility checks, clearer resource accountability, and easier coordination. These benefits follow from the workflow design; their exact magnitude requires measurement.

| Operational problem | Product response | Intended benefit |
| --- | --- | --- |
| Repeated manual participant lookup | Digital identity with QR/NFC access | Less repeated searching at service desks |
| Duplicate resource requests | Claim history and server-side eligibility rules | More consistent distribution |
| Untracked borrowed items | Claim and return transactions | Better accountability for outstanding items |
| Unclear inventory position | Resource capacity and distribution counters | Earlier visibility into shortages |
| Scattered participant information | Profile, team, track, hall, and seat records | A shared source for event assignments |
| Fragmented support | Help requests with resolution state | A visible queue for participant issues |
| Informal activity judging | Proof submission and staff review | Traceable approval decisions |
| Networking without follow-up | Professional profiles and saved connections | Easier post-event contact discovery |

## 4. Users and responsibilities

### 4.1 Participants

Participants use the portal to authenticate, complete their profile, find event assignments, access their badge URL or QR, connect with peers, view quests and rankings, submit a repository, read announcements, and request help.

### 4.2 Volunteers

Volunteers use authenticated staff tools to identify badge owners, check resource eligibility, issue or accept returns, inspect resource activity, review quest evidence, and resolve help requests. Resource issuance in the current NFC API specifically requires the volunteer role.

### 4.3 Administrators

Administrators oversee participant records, staff accounts, resources, repository submissions, NFC tag assignment and revocation, event statistics, and operational exports. Administrative permission does not automatically imply access to every volunteer-only action.

## 5. Capability inventory

The table describes repository capabilities. It does not claim that every feature was available or used during CodeRed 3.0.

| Area | Capability | Product purpose |
| --- | --- | --- |
| Authentication | Participant email OTP | Access for registered participants |
| Staff access | Password login for volunteers and admins | Separate operational permissions |
| Onboarding | Username and professional link requirements | Establish a usable participant profile |
| Participant identity | Name, participant ID, team, track | Identify people consistently |
| Profiles | Bio, avatar selection, GitHub, LinkedIn, portfolio | Public-facing professional context |
| QR | Browser camera scanning and QR rendering | Badge access without NFC hardware |
| NFC | Opaque URL token linked to a participant | Physical badge entry point |
| Badge administration | Issue, recover URL, mark lost, revoke | Manage badge lifecycle |
| Networking | Saved participant connections and mutual state | Record peer discovery |
| Networking analytics | Profile scan and connection counts | Show recorded interaction activity |
| Resources | Capacity and distribution tracking | Monitor available event supplies |
| Resource actions | Claims and returns | Record operational handovers |
| Resource reporting | Participant activity, outstanding holdings, CSV exports | Reconcile distribution |
| Quests | Active tasks with points and evidence requirements | Structured event engagement |
| Proof review | Staff approval or rejection with notes | Validate completed activities |
| Leaderboard | Rankings from approved team submissions | Make quest progress visible |
| Event assignments | Team, track, hall, seat | Help participants reach the right place |
| Schedule | Configurable event schedule | Central event information |
| Campus map | Floor-specific rooms and facilities | Venue navigation |
| Projects | Public GitHub repository submission | Collect project links |
| Repository audit | Admin review of submitted links | Support project oversight |
| Announcements | Audience-oriented event messages | Communicate event changes |
| Help desk | Participant requests and staff resolution | Coordinate assistance |
| Staff management | Admin tools for staff accounts | Manage operational access |
| Admin overview | Participant, inventory, transaction, badge, proof counts | Event-level visibility |

### 5.1 QR and NFC identity

The historical product is rooted in QR-based event tracking. The newer badge design stores an HTTPS URL on a passive NFC tag. Opening the URL resolves a participant card, and the authenticated viewer's role determines the available workflow.

The QR fallback encodes the same URL as the NFC badge, allowing both channels to use the same backend logic. NFC is a URL-launch flow; the product does not require direct phone-to-phone NFC data exchange or a browser reader API.

### 5.2 Profiles and networking

Participants can create a public player card containing their name, team, track, bio, avatar, and professional links. The onboarding API requires a username and at least one professional link when completing onboarding.

The NFC connection model stores a unique participant pair and directional tap timestamps. A connection becomes mutual when both participants have recorded a tap. Self-connections are rejected. The separate profile-scan flow also records participant interactions.

### 5.3 Quests and team competition

Quests are tasks with descriptions, points, categories, and proof requirements. A participant submits evidence on behalf of their team. Staff review moves a submission from pending to approved or rejected, with a rejection note required by the current API.

The leaderboard sums task points from approved submissions by team. It returns up to 50 teams, with ranking tie-breaks based on the stored verification timestamps and team identifier. Pending and rejected submissions do not contribute points.

### 5.4 Resources and support

Resource management covers event supplies such as food, coffee, accommodation-related items, and other configured categories. Each resource has total and distributed quantities. Transactions record claims and returns with participant, resource, volunteer, and timestamp context.

Help requests capture a description, category, priority, and status. Staff can resolve pending requests, and the backend rejects an attempt to resolve an already resolved request.

### 5.5 Repository submissions

Participants can submit a public GitHub repository when the submission window is enabled. The API validates the repository through GitHub, rejects private or missing repositories, and stores the canonical repository URL. A repository link is evidence of submission; it does not itself establish code quality, originality, or judging results.

## 6. End-to-end workflows

### 6.1 Participant onboarding

1. Open the portal and enter the registered email address.
2. Receive and verify an OTP.
3. Establish an authenticated application session.
4. Choose an available username and add at least one professional link.
5. Complete the profile and enter the participant hub.
6. Access event details, badge/QR, quests, networking, and project submission.

### 6.2 Volunteer resource issuance

1. Sign in with a volunteer account.
2. Open a participant's NFC or equivalent QR badge URL.
3. Check the displayed participant identity and team.
4. Review available resources, claim counts, and eligibility.
5. Select the resource and claim action.
6. Submit the action with a unique request ID.
7. The database operation validates the badge, resource, allowance, and inventory.
8. Show the confirmed outcome or a specific error such as already recorded, claim limit reached, or out of stock.

### 6.3 Resource return

1. Identify the participant through the badge workflow.
2. Inspect active holdings.
3. Select the return action for an eligible resource.
4. Record the return through the resource action API.
5. Update the shared resource state and retain the transaction record.

### 6.4 Participant networking

1. Open another participant's badge or public player card.
2. Review their profile and professional links.
3. Explicitly submit a connection action while authenticated.
4. Store the connection without creating a duplicate participant pair.
5. Record the reverse tap if the other participant connects back.
6. View the saved connection and mutual state in the network screen.

### 6.5 Quest completion and review

1. Open active quests and inspect required evidence.
2. Submit an image, link, or text proof for the team.
3. Store the submission as pending.
4. Staff inspect evidence and approve or reject it.
5. Approved submissions contribute their task points to the team leaderboard.
6. Rejection feedback explains the decision; a resubmission policy should be explicit because the current team/task uniqueness rule can block another submission.

### 6.6 Organizer oversight

1. Check the overview for participant counts, resources, transactions, active tags, and pending proofs.
2. Search participant records and inspect individual histories.
3. Inspect resource activity and outstanding items.
4. Review repository submissions and operational support queues.
5. Export records where supported and reconcile them with event stock and desk activity.

## 7. Resource rules and integrity

### 7.1 Current claim rules

- Ordinary resources use a default allowance of one claim.
- Coffee resources allow up to three claims per participant.
- Accommodation resources and resources whose name contains “bag” are evaluated at team scope.
- A resource must have available capacity before issuance.
- A return requires an active claim.
- The allowance is based on claim count; returning an item should not be assumed to reset the lifetime claim allowance.

These are current implementation rules. Future editions should define an explicit resource policy rather than rely on resource names to select behavior.

### 7.2 Idempotency and transaction handling

The NFC resource action endpoint requires a UUID request ID and calls the PostgreSQL function `process_nfc_resource_action`. The migration includes a resource row lock and database-side validation. This design keeps eligibility, transaction insertion, resource updates, and action handling close to the authoritative data.

An idempotent retry with the same request ID can return the prior result rather than issue a second resource. This matters when a volunteer retries after a slow response. Actual concurrency behavior still needs testing against the deployed migrations and database.

The networking connection route uses a separate application-level sequence of reads, an upsert, and event insertion. It should not be described as having the same atomicity guarantees as the resource RPC.

## 8. Architecture

### 8.1 Current repository deployment configuration

The root `vercel.json` configures a React SPA and same-project Express serverless API:

```text
Participant / volunteer / administrator browser
                      |
                      v
             One public HTTPS origin
                      |
          +-----------+------------+
          |                        |
          v                        v
   React + Vite SPA           /api/* requests
     client/dist                   |
                                   v
                              api/index.js
                                   |
                                   v
                            Express backend/src
                                   |
                     +-------------+-------------+
                     |             |             |
                     v             v             v
                PostgreSQL    Supabase Auth   Supabase Storage
                     |
                     v
            Resource transaction RPC

Repository validation also calls the GitHub API from the backend.
```

### 8.2 Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Participant and staff UI | React 18, React Router | Portal screens and protected navigation |
| Client build | Vite | Development server and static bundle |
| Backend | Node.js, Express 5 | Authorization, validation, API workflows |
| Database | Supabase PostgreSQL | Identity, resources, transactions, connections, submissions |
| Participant OTP | Supabase Auth | Email verification flow |
| Proof storage | Supabase Storage | Private uploaded evidence |
| Application sessions | JWT in HTTP-only cookies | Browser authentication |
| Staff password verification | bcryptjs | Password hash comparison |
| QR tools | html5-qrcode, react-qr-code | Scanning and rendering |
| HTTP middleware | Helmet, CORS, compression | Headers, origin handling, response compression |
| File uploads | Multer | Upload validation and memory handling |
| Hosting configuration | Vercel | Static client and same-project serverless API routing |

### 8.3 Version and migration boundaries

The repository retains `frontend/`, a Next.js implementation, alongside the newer `client/` and `backend/src/` implementation. Older Express routes and migration documents also remain.

The React migration document describes the Next.js application as the production/rollback reference and says traffic cutover is pending. The checked-in configuration points to the React build. Therefore this document describes the configured target and implemented code; it does not independently confirm which version is currently serving production traffic.

Likewise, newer NFC, networking, and game-related work should not be retroactively attributed to CodeRed 3.0 without event-specific evidence.

## 9. Data model

| Entity | Typical contents | Product role |
| --- | --- | --- |
| Participants | Identity, email, participant ID, team, track, assignments, profile | Core participant record |
| Admins | Staff identity and password hash | Administrative access |
| Volunteers | Staff identity and password hash | Event desk access |
| Resources | Name, category, capacity, distributed quantity | Inventory configuration |
| Transactions | Participant, resource, volunteer, action, timestamp | Resource history |
| Participant tags | Token hash, encrypted token, participant, lifecycle status | Physical badge mapping |
| NFC events | Actor, tag, event type, request ID, metadata | Badge action records |
| Participant connections | Canonical participant pair and directional timestamps | Saved NFC relationships |
| Profile scans | Profile owner and scanner identity | Public-card interactions |
| Tasks | Title, description, points, proof requirements | Quest configuration |
| Submissions | Team, task, evidence, review state, reviewer | Quest completion evidence |
| Announcements | Message, priority, audience | Event communication |
| Help requests | Requester, description, category, priority, resolution | Support queue |

The migration history includes legacy users and OTP tables. Their existence in an older schema does not mean the newer API uses them for every workflow. The current participant OTP route delegates verification to Supabase Auth.

The `005_fix_transaction_participant_fk.sql` migration is relevant because resource transactions must reference the participant and volunteer tables expected by the current action flow.

## 10. API surface

Representative endpoints in `backend/src/`:

| Area | Endpoint examples | Access |
| --- | --- | --- |
| Health | `GET /api/health` | Public |
| Participant authentication | `POST /api/auth/otp/generate`, `POST /api/auth/otp/verify` | Login flow |
| Staff authentication | `POST /api/auth/staff/login` | Login flow |
| Sessions | `GET /api/auth/me`, `POST /api/auth/logout` | Session lookup/logout |
| Participant profile | `GET/PATCH /api/participants/me` | Participant |
| Assignments | `GET /api/participants/event` | Participant |
| Leaderboard | `GET /api/participants/leaderboard` | Participant |
| Repository submission | `GET/PUT /api/participants/repository` | Participant |
| Badge resolution | `GET /api/nfc/tags/:token` | Public, with role-aware response |
| Badge recovery | `GET /api/nfc/my-tag` | Participant |
| Badge connection | `POST /api/nfc/connect` | Participant |
| Resource action | `POST /api/nfc/volunteer-action` | Volunteer |
| Network | `GET /api/network/stats`, `GET /api/network/connections` | Participant |
| Public profiles | `GET /api/network/profiles/:username` | Public |
| Profile scan recording | `POST /api/network/profiles/:username/scan` | Participant |
| Quests | `GET /api/quests`, `POST /api/quests/submit` | Participant |
| Quest review | `GET /api/quests/submissions`, `PATCH /api/quests/submissions/:id` | Staff |
| Resource activity | `GET /api/operations/resources/:id/activity` | Staff |
| Participant oversight | `GET /api/admin/participants`, `GET /api/admin/participants/:id` | Admin |
| Badge administration | `GET/POST /api/admin/nfc/tags`, `PATCH /api/admin/nfc/tags/:id` | Admin |
| Overview | `GET /api/admin/stats` | Admin |

This is a functional map, not a complete API contract. Request and response schemas should be documented separately if external integrations are introduced.

## 11. Security and privacy

### 11.1 Implemented controls

- Server-side authentication and role checks on protected workflows.
- HTTP-only application cookies, with Secure enabled in production and SameSite=Lax.
- Signed sessions with a one-day lifetime.
- bcrypt verification of staff password hashes.
- Server-owned privileged Supabase access; the service-role key belongs in backend secrets.
- Origin allowlist and same-origin handling in the Express CORS configuration.
- Helmet security headers and bounded JSON request bodies.
- Opaque NFC tokens with hash-based lookup and encrypted recovery data.
- Lost and revoked badge states that prevent active use.
- Explicit POST actions for connections and resource mutations.
- Upload size and MIME validation for quest images.
- Private proof storage with short-lived signed review URLs.
- Input validation for usernames, identifiers, links, and operation types.

### 11.2 Privacy boundaries

Public profile and badge responses deliberately use selected profile fields rather than return the whole participant row. They still expose identifying information such as name, team, track, and participant ID. Organizers should make that visibility clear during onboarding and decide whether every public identifier is necessary.

Email addresses, staff credentials, privileged keys, and private proof files should not be published in documentation or public exports. Operational CSV exports need controlled access and a defined retention policy.

### 11.3 Practical security limitations

A passive NFC URL identifies a record; possession of the URL is not cryptographic proof of the badge holder's identity. Volunteers should compare the displayed participant identity with the person or badge before sensitive handovers.

The inspected code does not establish comprehensive rate limiting or a full CSRF protection layer across every mutation. CORS configuration alone should not be described as full CSRF protection. Review those controls before a wider production rollout.

The migration document records a previously exposed service-role key in repository history and calls for rotation. Confirm that remediation before deploying from this repository; do not copy historical credentials into a new environment.

## 12. Scale and capacity planning

### 12.1 Planning baseline

Use **3,000 participants** as the historical event population baseline. Distinguish that from the number of simultaneous sessions, peak desk traffic, and the workload of any future edition.

All examples below are calculated scenarios, not observed CodeRed 3.0 measurements.

### 12.2 Resource transaction scenarios

| Hypothetical usage | Calculation | Result |
| --- | --- | ---: |
| One recorded action per participant | 3,000 × 1 | 3,000 actions |
| Three meal claims per participant | 3,000 × 3 | 9,000 claims |
| Five operational actions per participant | 3,000 × 5 | 15,000 actions |
| Ten operational actions per participant | 3,000 × 10 | 30,000 actions |

These are business actions, not total HTTP requests. One user action can trigger multiple reads, writes, and asset requests.

### 12.3 Desk throughput examples

If every participant needs one service action during a two-hour window:

```text
Required aggregate throughput = 3,000 / 120 minutes
                              = 25 completed actions per minute

With 10 equally loaded desks  = 2.5 actions per minute per desk
Average time budget          = 24 seconds per action per desk
```

For a one-hour window, the same demand becomes 50 actions per minute across all desks. With 10 equally loaded desks, the average time budget becomes 12 seconds per action. Physical handover, identity checks, retries, and queue imbalance must fit within that budget.

### 12.4 Potential staff time benefit

For a hypothetical 15,000-action event:

| Assumed time saved per action | Calculation | Potential staff time saved |
| --- | --- | ---: |
| 5 seconds | 15,000 × 5 / 3,600 | 20.8 hours |
| 10 seconds | 15,000 × 10 / 3,600 | 41.7 hours |
| 15 seconds | 15,000 × 15 / 3,600 | 62.5 hours |

These estimates become defensible impact claims only after comparing actual before/after processing times on comparable workflows.

### 12.5 Networking and team scenarios

- At an assumed average of five outgoing connection actions per participant, 3,000 participants generate 15,000 directional actions. This is not necessarily 15,000 unique relationships because mutual taps can share a pair.
- The mathematical maximum number of unique pairs among 3,000 people is `3,000 × 2,999 / 2 = 4,498,500`. This is a theoretical bound, not an expected workload.
- At an assumed team size of four, 3,000 participants correspond to 750 teams. Actual team count depends on registration data and team-size variation.
- At ten quest submissions per hypothetical team, 750 teams would create 7,500 proofs. Review staffing and pagination would need to account for that queue.
- A future 3,000-person NFC rollout with a 10% spare allowance would require 3,300 tags. This is a procurement example, not the tag count used at CodeRed 3.0.

### 12.6 Capacity risks to validate

Resource row locking can serialize requests for a popular resource, so peak lunch-window behavior deserves testing. Fixed query limits can truncate activity reports. OTP delivery, database latency, GitHub availability, venue connectivity, and physical scanning conditions are separate dependencies.

A historical event population of 3,000 does not prove that the newer stack can sustain 3,000 concurrent users. Load-test the exact deployed version and expected peak workflows.

## 13. Measurement framework

| KPI | Definition | Why it matters |
| --- | --- | --- |
| Portal activation | Unique authenticated participants / registered participants | Measures actual adoption |
| Onboarding completion | Completed profiles / authenticated participants | Measures entry-flow completion |
| Badge coverage | Participants with an active badge / registered participants | Measures issuance readiness |
| Scan-to-confirmation time | Elapsed time from badge opening to server confirmation | Measures desk workflow speed |
| Resource action success | Confirmed successful actions / attempted actions | Measures workflow reliability |
| Duplicate attempts | Duplicate or limit-rejected requests by reason | Detects retries and distribution pressure |
| Inventory reconciliation | Physical remaining stock versus recorded remaining stock | Checks operational accuracy |
| Outstanding returnables | Claims minus returns at the applicable participant/team scope | Tracks borrowed inventory |
| Help resolution time | Resolution timestamp minus creation timestamp | Measures support responsiveness |
| Quest review time | Review timestamp minus submission timestamp | Measures review backlog |
| Networking participation | Participants with at least one recorded connection / active participants | Measures networking reach |
| Mutual connection rate | Mutual pairs / all stored NFC pairs | Measures reciprocal engagement |
| Repository completion | Eligible participants or teams with valid repositories / eligible total | Measures submission readiness |
| API latency | p50, p95, p99 by endpoint | Reveals tail latency during peaks |
| Availability | Successful monitored requests / monitored requests | Measures service availability |

Use explicit definitions when reporting these metrics. For example, current network statistics combine profile scans and directional NFC actions, so the displayed count should not automatically be treated as a deduplicated count of unique people met.

Recommended event report fields include the edition, date range, registered population, activated users, transaction counts by resource, unique recipients, rejected actions by reason, return completion, support backlog, and service latency during peak windows.

## 14. Event operations playbook

### 14.1 Before the event

1. Import and reconcile participant identities, emails, teams, tracks, halls, and seats.
2. Configure resources, quantities, scope, and claim policy.
3. Create staff accounts and confirm each role's permissions.
4. Configure event schedule and repository submission state.
5. Pilot the deployed OTP, profile, badge, resource, and proof workflows.
6. Verify report completeness beyond individual query limits.
7. If using NFC, encode the permanent HTTPS URL and test the actual badge holder and devices.
8. Brief volunteers on confirmation states, duplicate handling, returns, and lost badges.
9. Prepare QR and controlled manual lookup procedures for network or hardware problems.

### 14.2 During the event

1. Monitor the overview, inventory, support queue, and pending proof reviews.
2. Treat only server-confirmed actions as completed distribution records.
3. Inspect repeated failures and unusually high rejection rates.
4. Reconcile high-demand inventory periodically with physical stock.
5. Revoke lost badges before issuing a replacement.
6. Publish event changes through the configured communication workflow.
7. Retain an incident log for outages, manual actions, and reconciliation decisions.

### 14.3 After the event

1. Reconcile inventory and outstanding returnable items.
2. Export authorized operational records and check for truncation.
3. Close or review unresolved support requests and proof submissions.
4. Compile an event report using defined metrics.
5. Review staff access and disable event-only accounts as appropriate.
6. Apply retention decisions to participant records and proof uploads.
7. Feed observed bottlenecks into the next edition's roadmap.

## 15. Development and deployment

### 15.1 Repository layout

```text
codered_qr-1/
├── client/                  React/Vite portal
│   └── src/pages/           Participant, volunteer, admin screens
├── backend/
│   ├── src/                 Current Express application
│   │   └── routes/          Current API routes
│   ├── test/                Backend tests
│   └── scripts/             Verification and operations scripts
├── api/index.js             Serverless entry point
├── frontend/                Retained Next.js reference/rollback app
├── migrations/              Database schema and migration history
├── scripts/                 Import, export, and event utility scripts
└── vercel.json              Current root hosting configuration
```

### 15.2 Configuration

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Backend database/auth/storage project |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server-side database access |
| `JWT_SECRET` | Application session signing |
| `NFC_TOKEN_ENCRYPTION_KEY` | Stable encryption key for badge URL recovery |
| `PUBLIC_APP_URL` | Public origin encoded in badge URLs |
| `CLIENT_ORIGINS` | Allowed client origins |
| `NODE_ENV` | Runtime environment and production cookie behavior |
| `SUBMISSIONS_OPEN` | Enables repository submissions when set to `true` |
| `EVENT_SCHEDULE_JSON` | Event schedule data |

For same-origin deployment, the migration document instructs leaving `VITE_API_URL` empty. Privileged secrets must never be placed in client-exposed variables.

### 15.3 Local development commands

Run from the repository root in separate terminals after configuring environment files:

```powershell
npm install --prefix backend
npm install --prefix client
npm run dev --prefix backend
npm run dev --prefix client
```

The React development server normally runs on port 5173 and forwards local API requests to Express. The production configuration routes API requests within the same hosting project.

### 15.4 Verification commands

```powershell
npm run check --prefix backend
npm test --prefix backend
npm run build --prefix client
npm run verify:deployment -- https://your-portal-domain
```

These are documented verification steps, not a claim that they were executed while writing this product document. Production readiness also requires a deployed workflow pilot and event-specific concurrency testing.

## 16. Limitations and roadmap

### 16.1 Current boundaries

- Production cutover for the React migration is recorded as pending in repository documentation; live deployment status was not verified for this document.
- Fixed response limits need pagination before exports or dashboards can be assumed complete at event scale.
- NFC requires physical tag encoding and device validation; the repository alone cannot confirm reliable physical reads.
- Offline distribution with durable synchronization is not established by the inspected implementation.
- Resource policies partly depend on category and name matching rather than a fully configurable eligibility model.
- The leaderboard is team-based; a separate individual XP or level system should not be inferred from game planning documents.
- Campus maps are configured venue diagrams, not live positioning or turn-by-turn navigation.
- Repository validation checks public GitHub availability, not project quality or commit authenticity.
- Pixel-game components and CodeRed 4.0 planning artifacts exist, but their presence does not establish a released game or historical game adoption.
- Historical performance improvements and financial savings need telemetry or event records before publication as measured outcomes.

### 16.2 Recommended next milestones

| Milestone | Deliverable | Acceptance evidence |
| --- | --- | --- |
| Deployment verification | Confirm active stack and production cutover state | Deployed smoke checks and role-based pilot |
| Reporting completeness | Pagination and reliable full exports | Reconciliation against database totals |
| Operational policy | Explicit resource scope, allowances, return rules | Representative participant/team edge-case checks |
| Workflow integrity | Review idempotency and concurrency across mutations | Retry and concurrent-request tests |
| Access hardening | Rate limiting, origin/CSRF review, secret remediation | Deployment security review |
| Event observability | Latency, error, action, and queue metrics | Peak-window dashboard and report |
| NFC rollout | Encoding, assignment, revocation, recovery procedures | Physical device pilot with QR fallback |
| Quest feedback loop | Defined rejected-proof resubmission behavior | End-to-end rejected-and-resubmitted workflow |
| Larger-event readiness | Load test based on expected peaks | Measured latency and success rates under target demand |
| Experience expansion | Validate networking/game priorities | Participant usage and feedback data |

## 17. Product positioning and reusable copy

### 17.1 One-line description

**CodeRed is an event operations platform used at CodeRed 3.0 for 3,000 participants, combining digital participant identity, QR-based resource workflows, and organizer tools.**

### 17.2 Portfolio description

CodeRed is a web-based event operations and participant experience platform used at CodeRed 3.0 for 3,000 participants. It connects participant identity with volunteer resource distribution and organizer oversight, providing a shared system for event logistics. The repository's newer implementation extends the product with NFC badge access, professional profiles, participant networking, quest proof review, team leaderboards, campus maps, and public GitHub repository submissions through a React, Express, and Supabase architecture.

### 17.3 Stakeholder pitch

Running an event for thousands of people requires consistent identity checks, resource accountability, and clear information. CodeRed brings these workflows into one participant and staff portal. Its use at CodeRed 3.0 for 3,000 participants provides a concrete adoption milestone, while the newer NFC and engagement features create a foundation for future editions.

### 17.4 Numbers-first product summary

- **3,000 participants** at CodeRed 3.0, according to the product owner.
- **3 user roles:** participants, volunteers, and administrators.
- **2 badge access channels** in the newer implementation: NFC and QR.
- **3 professional profile links:** GitHub, LinkedIn, and portfolio.
- **3 quest proof formats:** image, link, and text.
- **3 mapped campus floors:** second, third, and fourth.
- **24-hour sessions** in the current application authentication flow.
- **Up to 3 coffee claims** per participant under current resource rules.

Use the historical event figure as an adoption claim. Treat newer capability counts as current implementation details and the calculations in Section 12 as planning examples.

## 18. Evidence and documentation references

| Source | What it supports |
| --- | --- |
| Product owner's request | CodeRed 3.0 use for 3,000 participants |
| `vercel.json` | React build output and same-project serverless API routing |
| `client/package.json` | Current client dependencies |
| `client/src/main.jsx` | Screens, navigation, and client role guards |
| `client/src/pages/CampusMap.jsx` | Three configured venue floors |
| `backend/package.json` | Backend dependencies and verification commands |
| `backend/src/app.js` | API mounting, middleware, health endpoint |
| `backend/src/auth.js` | Session lifetime and cookie behavior |
| `backend/src/config.js` | Runtime environment variables |
| `backend/src/routes/auth.js` | Participant OTP and staff password login |
| `backend/src/routes/participants.js` | Profiles, assignments, leaderboard, repository submission |
| `backend/src/routes/nfc.js` | Badge resolution, connections, resource action RPC |
| `backend/src/routes/network.js` | Public profiles, scans, and connection statistics |
| `backend/src/routes/quests.js` | Proof upload, review, limits, signed URLs |
| `backend/src/routes/operations.js` | Resource activity and support workflows |
| `backend/src/routes/admin.js` | Participant, tag, resource, and overview administration |
| `migrations/001_mongodb_to_supabase.sql` | Historical base relational schema |
| `migrations/004_nfc_primary.sql` | Badge/connection schema and resource action function |
| `migrations/005_fix_transaction_participant_fk.sql` | Transaction relationship compatibility |
| `MIGRATION_REACT_EXPRESS_SUPABASE.md` | Architecture evolution, rollout state, verification gates |
| `NFC_PRIMARY_IMPLEMENTATION.md` | NFC planning context; proposed values are not deployment metrics |

This document intentionally separates historical adoption, inspected implementation behavior, and hypothetical capacity calculations so it can be reused without turning estimates into measured claims.
