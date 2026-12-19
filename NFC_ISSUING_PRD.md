# PRD: Participant import, portal access and volunteer badge-writing station

Status: draft v2 (decisions from review applied)
Scope: 60 teams of 3–4 members (180–240 participants, about 265 tags including spares)
Builds on: `NFC_PRIMARY_IMPLEMENTATION.md`, `migrations/004_nfc_primary.sql`

## 1. Problem

We have a Google Sheet of teams and members and a box of blank NFC tags. The day before the event every participant needs a tag that opens their own profile link, and only the people in that sheet should be able to use the portal.

Today the repo can issue a link for one participant at a time and display it, but:

- There is no import from the sheet; earlier events were seeded by one-off scripts.
- Participants from earlier events are still in the `participants` table and can still log in.
- Issuing is admin-only (`/admin/nfc`, `/api/admin/nfc/*`). Volunteers, who will do the work, cannot use it.
- The page does not write tags. The operator has to copy the URL into a separate app.
- The page only sees the first 50 participants (`GET /api/admin/participants` is capped at 50 and the page filters that list locally).
- The database records that a link was issued, not that it was written to a physical tag.

## 2. Decisions made

| Topic | Decision |
| --- | --- |
| Existing participants | Removed entirely. The sheet is the only source of participants |
| Who issues and writes tags | Volunteers, in a separate module on the volunteer dashboard. Admins can also open it |
| When | All tags are written the day before the event |
| Writing device | Android phone with NFC, Chrome |
| Hosting | Vercel deployment; tags point at its production URL |
| Participant IDs | `CR-001`, `CR-002`, … with no track in the ID |
| College | Not shown on the profile card |
| Tag link when logged out | Fully private: no participant data before login |

## 3. Goals

1. Replace all participant data with the sheet in one repeatable, validated step.
2. Restrict the portal to the emails in that sheet.
3. Let a volunteer write and verify about 240 tags in under an hour with one Android phone: tap participant, hold tag, move on.
4. Know at any moment which participants have a written, verified tag.
5. Replace a lost or faulty tag at the desk in under two minutes.

## 4. Non-goals

- Writing tags from an iPhone (Safari has no Web NFC).
- Reading tag UIDs or any anti-cloning protection.
- Changing the connect or volunteer resource flows behind `/nfc/t/<token>`.
- Self-registration or walk-in sign-up.

## 5. Users

| User | Needs |
| --- | --- |
| Admin | Run the import, see overall tag progress, create volunteer accounts |
| Volunteer (badge writer) | Write tags quickly the day before without mixing people up |
| Volunteer (registration desk) | Hand the right tag to the right person, replace a bad one |
| Participant | Log in with the email from the sheet; tag opens their profile |

## 6. Current system (what we reuse)

| Piece | Where | Behaviour |
| --- | --- | --- |
| Token creation, hashing, encryption | `backend/src/nfc.js` | 32-character random token; hash for lookup, encrypted copy so the URL can be shown again |
| Issue / get / revoke link | `/api/admin/nfc/tags` (admin only) | One active tag per participant |
| Tag landing | `GET /api/nfc/tags/:token`, `/nfc/t/:token` | Resolves the token to a profile |
| Login | `POST /api/auth/otp/generate`, `/otp/verify` | Sends a code only if the email is in `participants`; no route creates participants |
| Volunteer dashboard | `VolunteerHome` in `client/src/pages/Dashboard.jsx` | Cards for badge scan (resource desk), quest verification, resource tracking |
| Staff route guard | `StaffGuard` in `client/src/main.jsx` | Allows volunteer and admin |

Tag URL format: `<PUBLIC_APP_URL>/nfc/t/<token>`. With a `*.vercel.app` domain this is about 70 bytes, well inside an NTAG213 (144 bytes).

## 7. Part A: Clean slate and import from the Google Sheet

### 7.1 Input

One row per member, with these columns:

`Team Name | Track | Role | Member Name | Email | Mobile | Gender | Location | College`

The sheet is exported as CSV (File → Download → CSV) and passed to an import script.

### 7.2 Removing existing participants

The first apply deletes every row in `participants`. This also removes everything that belongs to those participants: tags, connections, NFC events, resource transactions, help requests, quest submissions and game progress.

- A database backup is taken before the first apply.
- `resources.distributed_quantity` is reset to 0, because the transactions it counted are gone.
- Supabase Auth users for the removed emails are deleted too.
- Admin and volunteer accounts are not touched.
- The wipe requires an explicit `--wipe-existing` flag and a typed confirmation.

### 7.3 Column mapping

| Sheet column | `participants` column | Notes |
| --- | --- | --- |
| Team Name | `team_id` | Trimmed; existing code uses the team name as the team key |
| Track | `track` | Stored as given for roster filtering; not used in IDs |
| Role | `team_role` (new) | `leader` or `member` |
| Member Name | `name` | Trimmed, inner whitespace collapsed |
| Email | `email` | Trimmed and lower-cased; the login identity |
| Mobile | `mobile` (new) | Private, admin only |
| Gender | `gender` (new) | Private, admin only |
| Location | `location` (new) | Private, admin only |
| College | `college` (new) | Private, admin only; not on the profile card |
| (generated) | `participant_id` | `CR-001`, `CR-002`, … in sheet order (teams in order, leader first) |
| (generated) | `qr_code` | Required and unique in the schema; set equal to `participant_id` |

Participant IDs are assigned once. On a later re-import an existing email keeps its ID and new people get the next free number, so IDs printed on badges never shift.

### 7.4 Validation (the dry run fails if any of these fail)

- Every row has team, name and a syntactically valid email.
- No email appears twice.
- Every team has 3–4 members and exactly one leader.
- Team count is reported (expected 60); a mismatch is a warning.
- Team names differing only by case or spacing are flagged as probable duplicates.

### 7.5 Behaviour

- Dry run is the default. It prints rows to insert, rows to update, rows in the database but not in the sheet, and all validation errors.
- `--apply` upserts by email. Re-running with an unchanged sheet changes nothing.
- After the first import, people in the database but missing from the sheet are only removed with `--prune`, and the dry run lists them by name first.
- A changed email is an explicit "change email" edit, not delete-and-insert, so the person's tag stays valid.
- Apart from the first wipe and `--prune`, the import never touches tags, connections or transactions.

## 8. Part B: Only seeded emails can use the portal

### 8.1 What already holds

- `otp/generate` looks the email up in `participants` and silently does nothing if it is missing.
- `otp/verify` also requires a `participants` row before issuing a session.
- No API route inserts into `participants`.

Once old participants are removed (Part A), only emails from the sheet can log in.

### 8.2 Gaps to close

| Gap | Requirement |
| --- | --- |
| A session stays valid for 24 hours after a participant is removed (`requireAuth` only checks the session token) | Participant requests check that the participant still exists; if not, clear the cookie and return 401 |
| `GET /api/nfc/tags/:token` returns name, team and social links to anyone with the link, logged in or not | Return profile data only to a logged-in participant, volunteer or admin. Logged-out callers get `authenticated: false` and nothing else, and are sent to login with `returnTo` |
| A participant's email is wrong in the sheet | Admin "change email" action on the participant detail page; rejected if the new email is already in use |

Staff continue to log in with passwords and are unaffected.

### 8.3 Acceptance

- An email not in the sheet receives no code and gets the same generic message as a valid one.
- A removed participant with a live session is logged out on their next request.
- Opening a tag link while logged out shows a login prompt and no participant data.

## 9. Part C: Badge-writing station (volunteer module)

### 9.1 Where it lives

A new, separate module on the volunteer dashboard. It is not part of the existing "Scan a participant badge" resource desk and shares no screen with it.

- New card on `VolunteerHome`: **Badge writing station – Issue and write participant NFC tags →**
- New route: `/volunteer/badges`, behind `StaffGuard` (volunteers and admins).
- New page: `client/src/pages/BadgeStation.jsx`.
- New API router: `/api/badges`, allowing the `volunteer` and `admin` roles.
- The admin home card "NFC administration" points at the same station. The old `/admin/nfc` page and its 50-row participant call are retired.

It uses Web NFC (`NDEFReader`) in Chrome on Android, served over HTTPS from the production URL. On any other browser the page explains that writing needs Chrome on Android and offers the URL, QR and copy fallback.

### 9.2 Preconditions

- `PUBLIC_APP_URL` is the Vercel **production** URL (the stable project domain, not a per-deployment or preview URL). It is baked into every tag, so it must not change after writing starts.
- `NFC_TOKEN_ENCRYPTION_KEY` is set in Vercel and will not change.
- The import (Part A) has been applied and the sheet is frozen.
- Volunteer accounts for the writers exist (created by an admin under Staff accounts).
- Tags are NDEF-formatted NTAG213 or NTAG215.

### 9.3 Volunteer flow

1. Log in as a volunteer on the Android phone and open **Badge writing station** from the dashboard.
2. Tap **Start station** once. This grants the NFC permission and starts scanning.
3. The page lists teams in sheet order with progress, for example `Kairos 2/4`, and an overall counter (`143 / 228 written`). Filters: all, not finished, finished. Search by team, member name or `CR-` ID.
4. Open a team. Members are listed with a state chip (section 9.4).
5. Tap a member. The page issues their link (or fetches the existing one) and shows a full-screen prompt: **Hold a tag to the phone for `<name>` · `<CR-ID>` · `<team>`**.
6. On tag detection the page:
   1. Reads the tag. If it already holds one of our `/nfc/t/` links belonging to someone else, it stops and asks for confirmation before overwriting.
   2. Writes one NDEF URL record.
   3. Reads it back and compares it with the expected URL.
   4. Reports the result to the server.
7. Success gives a tone, vibration and green screen showing the name, then auto-advances to the next unwritten member of the team. After the last member it shows **Team complete – bag these tags** and moves to the next unfinished team on confirm.
8. Failure (tag moved away, write error, mismatch) keeps the same member selected with **Try again**. The link does not change between attempts.

Target: under 10 seconds per tag, including handling.

### 9.4 Tag states per participant

| State | Meaning | Stored as |
| --- | --- | --- |
| Not issued | No active tag row | no row |
| Issued | Link exists, not yet on a tag | row, `written_at` null |
| Written | Written and read back correctly | `written_at`, `written_by` set |
| Lost / revoked | Deactivated; participant returns to Not issued | existing `status` |

### 9.5 Data changes

New migration:

```sql
ALTER TABLE participant_tags
  ADD COLUMN IF NOT EXISTS assigned_by_role VARCHAR(20),
  ADD COLUMN IF NOT EXISTS written_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS written_by UUID,
  ADD COLUMN IF NOT EXISTS written_by_role VARCHAR(20),
  ADD COLUMN IF NOT EXISTS write_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE participants
  ADD COLUMN IF NOT EXISTS team_role VARCHAR(20),
  ADD COLUMN IF NOT EXISTS mobile VARCHAR(20),
  ADD COLUMN IF NOT EXISTS gender VARCHAR(20),
  ADD COLUMN IF NOT EXISTS location VARCHAR(120),
  ADD COLUMN IF NOT EXISTS college VARCHAR(200);
```

### 9.6 API (`/api/badges`, volunteer or admin)

| Endpoint | Purpose |
| --- | --- |
| `GET /api/badges/station` | All teams with members and each member's tag state, in one response |
| `POST /api/badges/issue` | Body `{ participantId }`. Issue-or-get: creates the link, or returns the existing active one with its URL. Never 409 |
| `POST /api/badges/:tagId/written` | Records a verified write: sets `written_at`, `written_by`, increments `write_count`. Idempotent |
| `POST /api/badges/:tagId/overwritten` | After a confirmed overwrite, returns the tag's previous owner to Issued so they get a new tag |
| `POST /api/badges/:tagId/reissue` | Marks the current tag lost and issues a new link in one step |
| `GET /api/badges/resolve?url=` | Given a URL read from a tag, returns the owner's name, `CR-` ID and team. Used by the overwrite guard and "Whose tag is this?" |

Rules:

- Responses contain only name, `CR-` ID, team, team role and tag state. Email, mobile, gender, location and college are never sent to volunteers.
- Every issue, write and reissue records which staff member did it and their role.
- The existing `/api/admin/nfc/tags` routes stay admin-only for oversight; `GET /api/admin/roster` and `GET /api/admin/stats` gain written counts (`nfcWritten`, `writtenTags`).

Giving volunteers access means any volunteer can obtain any participant's tag link. This is acceptable because a tag link only locates a profile; every action behind it still requires a login. Volunteer accounts should still be limited to people running the event.

### 9.7 Screens

- **Team list:** progress per team, overall counter, filters, search.
- **Team view:** members with state chips; per-member actions **Write**, **Rewrite** (same link, new tag), **Mark lost and reissue** (new link).
- **Write prompt / result:** full screen, large text, name and `CR-` ID always visible.
- **Whose tag is this?:** hold any tag, see the owner. Used at the desk to sort loose tags.
- Built for one-handed phone use: large tap targets, no typing in the main loop.

### 9.8 Error handling

| Situation | Behaviour |
| --- | --- |
| Tag removed mid-write | "Hold the tag still" and retry; nothing recorded |
| Tag is read-only or not NDEF | "This tag cannot be written – use another" |
| Tag already holds someone else's link | Show the other owner's name; require explicit overwrite |
| Read-back does not match | Treated as failure; not marked written |
| Network drops after a successful write | Result is queued and retried; the member shows "Written – syncing" until confirmed |
| Two volunteers on the same participant | Both get the same link; last write wins; `write_count` shows it |
| Volunteer session expires mid-run (sessions last 24 hours) | Return to staff login with `returnTo=/volunteer/badges`; progress is on the server |

### 9.9 Physical process (day before the event)

- Write one team at a time and put that team's tags straight into an envelope or onto badges labelled with team, member name and `CR-` ID.
- Do not lock tags. Locking is permanent and prevents reuse and correction.
- Spot-check one tag per team with "Whose tag is this?" and open at least a few on an iPhone.
- Keep about 10% spare blank tags for the registration desk, with an Android phone logged in as a volunteer.
- Backup: each participant's portal already shows their own badge QR (`GET /api/nfc/my-tag`), which encodes the same URL.

### 9.10 Replacement at the desk (event day)

1. Volunteer opens the station and searches the participant.
2. **Mark lost and reissue** deactivates the old link and creates a new one.
3. Write a spare tag and verify. The old tag now shows "This badge is inactive".

## 10. Timeline

| When | What |
| --- | --- |
| Two or more days before | Deploy to Vercel production; set `PUBLIC_APP_URL` and the encryption key; run migration; dry-run the import; write and test 5 tags |
| Day before | Freeze the sheet; apply the import with the wipe; volunteers write all tags team by team; spot-check; bag by team |
| Event day | Hand out at registration; replacements at the desk |

## 11. Success measures

- 100% of imported participants in state Written by the end of the day before.
- Median time per tag under 10 seconds; full run under 60 minutes on one phone.
- Zero tags that open the wrong person's profile.
- Zero logins from emails outside the sheet.

## 12. Acceptance criteria

1. After the first apply, `participants` contains exactly the sheet's rows, IDs run `CR-001` upward, and no earlier participant, tag or transaction remains.
2. Re-running the import with the same sheet makes no changes and no ID moves.
3. An email outside the sheet cannot obtain a session.
4. A volunteer sees a separate **Badge writing station** card on their dashboard; a participant cannot open `/volunteer/badges` or call `/api/badges/*`.
5. The station lists every team and member.
6. Station responses contain no email, mobile, gender, location or college.
7. Tapping a member and holding a blank tag results in state Written and advances to the next member.
8. The written tag opens that member's profile on an iPhone and an Android phone after login.
9. Holding a tag that belongs to someone else triggers the overwrite warning.
10. Pulling the tag away mid-write leaves the member not Written and allows a retry with the same link.
11. Mark lost and reissue makes the old tag inactive and the new one work.
12. A logged-out visitor opening a tag link sees no participant data.
13. College does not appear on any participant-facing profile.

## 13. Risks

| Risk | Mitigation |
| --- | --- |
| Wipe run against the wrong database or too early | Backup first; explicit flag and typed confirmation; dry run shows counts |
| Vercel production URL changes after writing (project rename, custom domain added later) | Fix the URL before writing; a change means rewriting every tag |
| Encryption key changes | Tags keep working, but links can no longer be shown again for rewrite or QR; treat the key as permanent |
| Only one day to write everything | Test 5 tags earlier in the week; a second Android phone halves the time since the station supports several volunteers |
| Tags handed to the wrong person | Team-by-team bagging plus "Whose tag is this?" at hand-out |
| Sheet edited after import | Import is re-runnable; the dry run shows the diff first |

## 14. Still needed

1. The exact Vercel production URL to set as `PUBLIC_APP_URL`.
2. The sheet, exported as CSV.

## 15. Run-book (implemented)

| Piece | Location |
| --- | --- |
| Migration | `migrations/006_badge_station_and_import.sql` |
| Import logic / script | `backend/src/participantImport.js`, `backend/scripts/import_participants.js` |
| Badge API | `backend/src/routes/badges.js` (`/api/badges`) |
| Station UI | `client/src/pages/BadgeStation.jsx` (`/volunteer/badges`) |
| Tests | `backend/test/badges.test.js` |

1. Run `006_badge_station_and_import.sql` in the Supabase SQL editor, and take a Supabase backup.
2. In Vercel, set `PUBLIC_APP_URL` to the production URL and `NFC_TOKEN_ENCRYPTION_KEY` to a long random secret; redeploy.
3. Download the sheet as CSV (it contains personal data: keep it out of the repository).
4. From `backend/`, dry run: `npm run import:participants -- path/to/sheet.csv`. Fix any errors in the sheet.
5. First real import: `npm run import:participants -- path/to/sheet.csv --apply --wipe-existing`. Type the confirmation phrase. A JSON copy of the removed data is saved in `backend/backups/`.
6. Later corrections: re-run with `--apply` (add `--prune` to remove people deleted from the sheet).
7. Create volunteer accounts under Admin → Staff accounts.
8. On an Android phone in Chrome: log in as a volunteer → Badge writing station → Start station.

Behaviour notes:

- A removed participant's session stops working within one minute (existence checks are cached for 60 seconds per server instance).
- If Chrome does not re-read the tag straight after writing, the station asks the volunteer to lift the tag and tap it again to verify.
- On browsers without Web NFC the station shows the link and QR with a **Mark written (checked)** button, so tags written with another app can still be tracked.
