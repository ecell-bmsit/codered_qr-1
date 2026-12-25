-- Run in the Supabase SQL editor to upsert the 20 un-Googleable Winter Village challenges
-- (Houses 1–3 hold 7, 7, and 6 sequential tasks; House 4 opens Gaming Corner /games).
-- Safe to run before or after migration 019 (event isolation).
BEGIN;

DO $$
DECLARE
  v_event_id uuid;
  has_event_id boolean;
  has_is_active boolean;
  seed record;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tasks' AND column_name = 'event_id'
  ) INTO has_event_id;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tasks' AND column_name = 'is_active'
  ) INTO has_is_active;

  IF has_event_id AND to_regclass('public.events') IS NOT NULL THEN
    SELECT id INTO v_event_id FROM public.events WHERE event_key = 'codered26';
    IF v_event_id IS NULL THEN
      RAISE EXCEPTION 'CodeRed event row (codered26) not found in public.events';
    END IF;
  END IF;

  FOR seed IN
    SELECT * FROM (VALUES
      -- House 1 (Social, 7 tasks): 1, 4, 7, 10, 13, 16, 19
      -- House 2 (Creative, 7 tasks): 2, 5, 8, 11, 14, 17, 20
      -- House 3 (Action, 6 tasks): 3, 6, 9, 12, 15, 18
      -- House 4: Gaming Corner (/games)
      ('c0260000-0000-4000-8000-000000000001'::uuid, 'Fellow participant selfie', 'Take 1–2 selfies with a participant from another team (both faces clearly visible). Upload the photo(s) to Google Drive with link sharing on and submit the link along with their participant ID and one fun fact about them.', 50, 'social', 'link'),
      ('c0260000-0000-4000-8000-000000000002'::uuid, 'Desk mascot portrait', 'Pick any object on your table (water bottle, headphones, mug, or keychain), pose it next to your event badge, and give it a dramatic superhero nickname. Upload a photo to Google Drive (anyone with the link) and submit the link plus the nickname.', 50, 'fun', 'link'),
      ('c0260000-0000-4000-8000-000000000003'::uuid, 'Peace-sign desk check', 'Take a quick photo of your table or workspace right now with you making a peace sign and your badge or participant ID visible. Upload it to Google Drive (anyone with the link) and submit the link.', 50, 'fun', 'link'),
      ('c0260000-0000-4000-8000-000000000004'::uuid, 'Village landmark check', 'Explore the village and list all three village worlds reachable through the stone portal, plus the final all-caps line written on the welcome town sign near spawn.', 50, 'general', 'text'),
      ('c0260000-0000-4000-8000-000000000005'::uuid, 'Birthday twin hunt', 'Find another participant who shares your birth month (or the closest date you can find). Share both birth dates, their participant ID, and one fun fact about them.', 60, 'social', 'text'),
      ('c0260000-0000-4000-8000-000000000006'::uuid, 'Hand-drawn village mascot', 'Sketch an original CodeRed village mascot on paper (no digital or AI art) with your participant ID written beside the drawing. Upload a clear photo to Google Drive (view access on) and submit the link.', 60, 'fun', 'link'),
      ('c0260000-0000-4000-8000-000000000007'::uuid, 'Secret handshake clip', 'Film a 5–15 second video inventing a creative secret handshake with another participant (from your team or another). Upload it to Google Drive or unlisted YouTube and submit the link along with their participant ID.', 60, 'social', 'link'),
      ('c0260000-0000-4000-8000-000000000008'::uuid, 'C-O-D-E-R photo hunt', 'Spot five real-world objects in your hall starting with C, O, D, E, and R. Upload a photo showing at least three of them to Google Drive (anyone with the link) and submit the link plus all five object names and locations.', 60, 'fun', 'link'),
      ('c0260000-0000-4000-8000-000000000009'::uuid, 'Campus language exchange', 'Ask someone who speaks a different language or dialect than you to teach you a friendly greeting. Share their participant ID, the phrase, how to pronounce it, and what it means.', 75, 'social', 'text'),
      ('c0260000-0000-4000-8000-000000000010'::uuid, 'Table snack commercial', 'Record a fun 15–30 second mini-ad on your phone reviewing any snack or drink at your table like a TV host. Upload it to Google Drive or unlisted YouTube and submit the link.', 75, 'fun', 'link'),
      ('c0260000-0000-4000-8000-000000000011'::uuid, 'Build update video', 'Record a 30–60 second video on camera sharing what you are building, why you picked it, and what you are tackling next. Upload it to unlisted YouTube or Google Drive (link sharing on) and submit the link.', 75, 'technical', 'link'),
      ('c0260000-0000-4000-8000-000000000012'::uuid, 'Venue step count', 'Walk from the main hall entrance to the water or snack station and back. Share your step count each way, the difference between them, and one interesting sign or poster you passed.', 75, 'fun', 'text'),
      ('c0260000-0000-4000-8000-000000000013'::uuid, 'Three-team high-five selfie', 'Gather three participants from three different teams outside your own and snap a group selfie or high-five photo. Upload it to Google Drive (anyone with the link) and submit the link plus all three participant IDs.', 90, 'social', 'link'),
      ('c0260000-0000-4000-8000-000000000014'::uuid, 'Ask-a-stranger mini clip', 'Record a 15–30 second video asking another participant a fun non-tech question (like their weirdest midnight food combo or dream superpower) and capturing their answer. Upload to Google Drive or unlisted YouTube (link sharing on) and submit the link plus their participant ID.', 90, 'social', 'link'),
      ('c0260000-0000-4000-8000-000000000015'::uuid, 'Group cheer selfie', 'Take 1–2 selfies or a 10-second video with at least two fellow participants cheering together and holding up your event badges. Upload to Google Drive or unlisted YouTube and submit the link plus their participant IDs.', 90, 'social', 'link'),
      ('c0260000-0000-4000-8000-000000000016'::uuid, 'Hidden geometry snapshot', 'Find a repeating geometric pattern in the venue architecture (tiles, window grids, railings, or stairs). Take a photo with your hand in the frame, upload it to Google Drive, and submit the link plus the location and unit count.', 90, 'general', 'link'),
      ('c0260000-0000-4000-8000-000000000017'::uuid, 'Hall of appreciation', 'Thank a volunteer, organizer, or venue staff member for something specific they did today. Share their name or role, what you appreciated, and one piece of advice they offered future participants.', 110, 'social', 'text'),
      ('c0260000-0000-4000-8000-000000000018'::uuid, 'Midnight hype video', 'Record a 20–40 second video delivering a late-night pep talk or radio-style shoutout for everyone in your hall (say "CodeRed" and your hall name on camera). Upload to Google Drive or unlisted YouTube and submit the link.', 110, 'fun', 'link'),
      ('c0260000-0000-4000-8000-000000000019'::uuid, '60-second demo teaser', 'Record a 45–60 second video giving a sneak peek of one thing you are proud of from today (your build, sketch, or prototype). Upload it to unlisted YouTube or Google Drive (view access on) and submit the link.', 110, 'technical', 'link'),
      ('c0260000-0000-4000-8000-000000000020'::uuid, 'Video time capsule', 'Record a 20–40 second video message to next year''s participants describing the vibe, sounds, and your favourite moment at the venue today. Upload it to unlisted YouTube or Google Drive (link sharing on) and submit the link plus your hall.', 110, 'fun', 'link')
    ) AS t(id, title, description, points, category, proof_type)
  LOOP
    IF has_event_id AND has_is_active THEN
      INSERT INTO public.tasks (id, title, description, points, category, proof_type, requires_proof, is_active, event_id)
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, seed.proof_type, true, false, v_event_id)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        points = EXCLUDED.points,
        category = EXCLUDED.category,
        proof_type = EXCLUDED.proof_type,
        requires_proof = EXCLUDED.requires_proof,
        is_active = EXCLUDED.is_active,
        event_id = EXCLUDED.event_id;
    ELSIF has_event_id THEN
      INSERT INTO public.tasks (id, title, description, points, category, proof_type, requires_proof, event_id)
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, seed.proof_type, true, v_event_id)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        points = EXCLUDED.points,
        category = EXCLUDED.category,
        proof_type = EXCLUDED.proof_type,
        requires_proof = EXCLUDED.requires_proof,
        event_id = EXCLUDED.event_id;
    ELSIF has_is_active THEN
      INSERT INTO public.tasks (id, title, description, points, category, proof_type, requires_proof, is_active)
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, seed.proof_type, true, false)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        points = EXCLUDED.points,
        category = EXCLUDED.category,
        proof_type = EXCLUDED.proof_type,
        requires_proof = EXCLUDED.requires_proof,
        is_active = EXCLUDED.is_active;
    ELSE
      INSERT INTO public.tasks (id, title, description, points, category, proof_type, requires_proof)
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, seed.proof_type, true)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        points = EXCLUDED.points,
        category = EXCLUDED.category,
        proof_type = EXCLUDED.proof_type,
        requires_proof = EXCLUDED.requires_proof;
    END IF;
  END LOOP;
END $$;

COMMIT;
