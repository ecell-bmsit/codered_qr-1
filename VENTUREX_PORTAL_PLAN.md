# CodeRed 26 and VentureX 26 in one portal

Status: in progress. The portal is a Vite frontend plus Vercel serverless API functions, now deployed at `https://ecell-bmsit-events.vercel.app`. Live schema includes migrations 014–020: CodeRed and VentureX are `open`, with 250 CodeRed badges, 130 VentureX badges, and 70 volunteer cards. `CR26111` is unassigned. Printed `CR26`, `VX26`, and `vol` URLs resolve on the shared domain. `/venturex/qr/:code`, `/venturex/volunteer`, `/volunteer/qr/:code`, `/venturex/wifi`, `/venturex/map`, `/venturex/seating`, `/venturex/challenges`, and their APIs exist with event checks. VentureX OTP creates a VentureX-specific participant and session only when its event status is `open`. VentureX sessions are denied at legacy CodeRed APIs and the CodeRed UI redirects them to `/venturex`. Staff login selects an event and checks `staff_event_access`; VentureX admins can grant or revoke that access through `/api/venturex/staff/access`. CodeRed reads and writes filter by the CodeRed event. New CodeRed meal, inventory, pass, and volunteer desk screens resolve printed `CR26` numbers through `/api/qr/:number` instead of decrypting NFC tokens. Lost CodeRed printed badges stay bound to their inactive identity; VentureX lost badges free the number. VentureX networking includes friend requests scoped to that event. VentureX registration was opened at the operator’s request. Live status returned `registrationOpen:true`; assigned-card and real-phone checks are still pending.

## Event boundaries and URLs

Use `https://ecell-bmsit-events.vercel.app` for both events. The login chooser is `/login`; CodeRed uses `/login?event=codered` and VentureX will use `/login?event=venturex`. Keep a return URL only when it belongs to the same event and is a local path. A person may use the same email for both events; signing in to one must not grant access to the other.

CodeRed keeps `/qr/CR26001` through `/qr/CR26250`. VentureX uses `/venturex/qr/VX26001` through `/venturex/qr/VX26130`. Volunteer cards `vol001` through `vol070` use `/volunteer/qr/:code` and identify a staff member; they are never login credentials. An unassigned QR must show an unassigned message. Assigned scans require authentication before participant details or actions are returned.

All event APIs should have explicit event context, for example `/api/events/:eventKey/...`, and the server must verify the event against the session and database record. Existing `/api/nfc/*` and `/nfc/t/:token` routes stay available for CodeRed compatibility, but the new UI should use QR. Do not allow a VentureX badge to resolve to a CodeRed participant or resource.

## Event database foundation

Run migrations 014, 015, 016, 017, 018, 019, then 020 in order. Migration 016 creates the event rows, marks existing participant/resource/badge rows as CodeRed, gives existing admins access to both events and existing volunteers access to CodeRed, and seeds 130 unassigned VentureX badges. It guards badge prefixes against the wrong event. Migration 017 adds an event-checked inventory action. Migration 018 scopes announcements and help requests. Migration 019 isolates remaining participant and resource records, volunteer cards, and event-scoped claim counting. Migration 020 adds VentureX Wi-Fi, the VentureX challenge timer, and VentureX tasks. Review and run these in staging first. Live production schema must not change without explicit approval.

## Proposed additional SQL (review before running)

Create a new numbered migration after 015. Confirm the exact current Supabase schema first; the SQL below is a design specification, not a migration already applied.

```sql
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE CHECK (event_key IN ('codered26','venturex26')),
  name TEXT NOT NULL,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'preparing'
    CHECK (status IN ('preparing','open','closed'))
);
INSERT INTO events(event_key,name) VALUES
  ('codered26','CodeRed 26'),('venturex26','VentureX 26')
ON CONFLICT (event_key) DO NOTHING;

ALTER TABLE participants ADD COLUMN event_id UUID REFERENCES events(id);
UPDATE participants SET event_id=(SELECT id FROM events WHERE event_key='codered26')
WHERE event_id IS NULL;
ALTER TABLE participants ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX participants_event_team_idx ON participants(event_id,team_id);
-- Replace the global email uniqueness with per-event uniqueness, preserving
-- the original email normalization rule used by the login API.
-- Inspect/drop the actual existing unique constraint name before applying:
-- ALTER TABLE participants DROP CONSTRAINT participants_email_key;
CREATE UNIQUE INDEX participants_event_email_uq ON participants(event_id,lower(email));

ALTER TABLE resources ADD COLUMN event_id UUID REFERENCES events(id);
UPDATE resources SET event_id=(SELECT id FROM events WHERE event_key='codered26')
WHERE event_id IS NULL;
ALTER TABLE resources ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX resources_event_idx ON resources(event_id);

ALTER TABLE qr_badges ADD COLUMN event_id UUID REFERENCES events(id);
UPDATE qr_badges SET event_id=(SELECT id FROM events WHERE event_key='codered26')
WHERE event_id IS NULL;
ALTER TABLE qr_badges ALTER COLUMN event_id SET NOT NULL;
-- The existing CodeRed-only badge_number CHECK must be replaced with a CHECK
-- accepting both CR26 and VX26 ranges, or split badges into event-specific
-- tables. Keep badge_number globally unique.
INSERT INTO qr_badges(badge_number,event_id)
SELECT 'VX26'||lpad(n::text,3,'0'),id
FROM events CROSS JOIN generate_series(1,130) n
WHERE event_key='venturex26'
ON CONFLICT (badge_number) DO NOTHING;

-- Staff may work one or both events. Authorization must check this table.
CREATE TABLE staff_event_access (
  staff_id UUID NOT NULL,
  staff_role TEXT NOT NULL CHECK (staff_role IN ('admin','volunteer')),
  event_id UUID NOT NULL REFERENCES events(id),
  PRIMARY KEY (staff_id,staff_role,event_id)
);
```

Add `event_id` or an enforced event join to `participant_tags`, `transactions`, `winter_submissions`, `profile_scans`, `participant_connections`, `help_requests`, `announcements`, game scores, and any other participant or resource records. Backfill existing rows to CodeRed only after checking foreign keys. Composite foreign keys or database triggers should reject cross-event participant/resource combinations. Rework the current resource RPC so it locks and counts claims within the event; preserve request-ID idempotency. Keep RLS enabled on new tables and grant only the service/API paths required. Do not expose the Supabase service key to the browser.

## Authentication

CodeRed OTP uses `/api/auth/otp/*`; VentureX OTP uses `/api/venturex/auth/otp/*`. On verification, look up `(event_id, lower(email))`; create a participant only in the selected event when that event allows open registration. VentureX now puts `eventId` in the signed session and `/api/auth/me` returns it. The server rejects VentureX sessions at legacy CodeRed APIs; the UI also redirects VentureX sessions away from CodeRed screens. Reject cross-event return URLs, QR scans, profile requests, and writes. Staff login still needs event selection and `staff_event_access`; an admin can be allowed both. Logout and switching events should clear the current event session. Existing CodeRed sessions need a migration rule or forced re-login after rollout.

## Routes and features

| Area | CodeRed | VentureX implementation |
| --- | --- | --- |
| Login/onboarding/profile | Existing `/login`, `/profile`, `/api/auth/*`, `/api/participants/*` | Event-specific login and onboarding; separate participant record even for the same email |
| QR/pass/scanner | `/qr/:code`, `/scan`, `/api/qr/:code` | `/venturex/qr/:code`, VentureX scanner/pass and badge assignment; display `VX26` number |
| Volunteer inventory | `/volunteer/inventory/*`, `/api/operations/resources`, resource action RPC | Event-scoped resources and claims; scan, show name and QR ID, accept/reject, keep camera open |
| Networking/player cards | `/network`, `/p/:username`, `/api/network/*` | Separate profiles, scans, requests, connections, and leaderboard counts by event |
| Games/challenges | `/games`, `/game`, `/winter-challenges`, `/api/games`, `/api/winter` | Copy the feature framework, configure VentureX tasks/theme/timer/points separately; no CodeRed submissions shown |
| Event information | `/event`, `/campus-map`, `/seating`, `/wifi` | VentureX schedule, map, seating, Wi-Fi and announcements scoped to its event |
| Help/operations | `/operations`, `/api/operations/help` | VentureX help queue, announcements and volunteer access with event filtering |
| Admin | `/admin/participants`, `/admin/staff`, `/staff/resources`, `/timer/control` | Event-filtered roster, badge assignment, stock, staff access, challenge review and settings |
| Repository/GitHub | `/repository`, `/admin/repositories`, repository API | **Exclude entirely for VentureX.** Hide navigation and return 404/403 from the server for VentureX sessions. Do not collect or require GitHub links. |

Do not merely change navigation labels. Existing handlers contain unfiltered queries across participants, resources, transactions, and leaderboard data. Refactor every read and write to enforce event scope on the server before enabling VentureX login. The profile username may need uniqueness per event; use an event-prefixed public route or event-aware lookup. The 70 volunteer QR cards should be assigned to staff records, with event access determined by `staff_event_access`, never by possession of the card.

## Rollout and acceptance checks

1. Live schema already has 014–020. `CR26111` was unassigned at operator request; after deploy, confirm `/qr/CR26111` shows unassigned.
2. The live portal uses a Vite frontend plus Vercel serverless API functions. VentureX registration is open at the operator's request; complete the remaining rollout checks before distributing assigned badges.
3. Seed exactly 130 unassigned VentureX badges. Assign one test badge, verify its printed URL and revoke/reissue behavior.
4. Test one email registered in both events. Login, profile, team, QR, resources, networking, help, and leaderboard must remain separate.
5. Test a VentureX participant hitting each CodeRed API and vice versa: every cross-event read or write must fail. Test staff with one-event and two-event access.
6. Confirm the VentureX UI has no repository/GitHub prompts, fields, links or writable API. Keep CodeRed's existing repository feature.
7. Test meal scanning and repeat-claim prevention, camera tab switching, stock updates, duplicate requests, lost badges, and unassigned QR scans on mobile.
8. Deploy to the shared events domain. Keep the printed QR paths stable; verify representative `CR26`, `VX26`, and `vol` URLs end to end before distribution.

Read-only production check: `GET /api/qr/CR26001`, `GET /api/venturex/qr/VX26001`, and `GET /api/volunteer/qr/vol001` each returned `unassigned` on the shared domain. Their corresponding page paths returned HTTP 200. This confirms routing and unassigned-state responses for those examples; it does not verify camera scanning, assignment, event access, or inventory actions.

Additional rollout evidence: the live frontend served the same generated asset as the local production build; unauthenticated `PATCH /api/volunteer/qr/vol001/unassign` returned 401, confirming the new backend route is live. All 450 final PNG QR codes decoded to the shared domain and their correct event paths with zero mismatches. The live `/api/venturex/status` response is now `open` with `registrationOpen:true`. Before opening registration, verify one assigned VentureX badge and participant session, a CodeRed/VentureX same-email pair, and a volunteer issue flow on a real phone. Registration was opened at the event operator's request.
