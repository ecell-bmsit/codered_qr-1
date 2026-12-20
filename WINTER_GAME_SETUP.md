# Winter competition setup
Apply backend/migrations/20261220_winter_game.sql in the connected Supabase SQL editor. This creates the event, individual submissions, atomic start/review/finalize operations, and three starter challenges (50, 100, and 75 points). House 4 offers Hunt a bug (75 points). The API registers it on the first proof submission without overwriting an existing task. Database connection credentials for running SQL directly were not available locally; this migration has not been applied by Codex.

Restart the backend after applying the migration. Open /timer/control as an admin to start the shared 24-hour countdown. Participants open /game and enter a building or use Winter challenges to reach /winter-challenges. Submit textual proof or a public demo link. Volunteers visit /timer/control to review proofs. Points update every five seconds. After the timer ends, clear the review queue and use Lock final leaderboard. No timer reset is exposed. Ties use earliest last approval, then participant ID. Merch quantities and collection are managed by organizers.

The winter competition is separate from legacy team quests. Rejected submissions are final for that challenge. Private proof text is visible only through the staff review endpoint.

Run `npm run build:portal --prefix sprout-lands-portfolio-main/sprout-lands-portfolio-main`, then `npm run build --prefix client`. Each door opens /winter-challenges?house=1 through 4. The village menu still links to the full list and timer.
