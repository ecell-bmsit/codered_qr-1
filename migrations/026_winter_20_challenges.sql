-- Run in the Supabase SQL editor to replace the 4 starter Winter Village challenges
-- with 20 non-project challenges (4 houses, 5 sequential tasks per house).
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
      -- House 1 (Social): Tasks 1, 5, 9, 13, 17
      -- House 2 (Creative): Tasks 2, 6, 10, 14, 18
      -- House 3 (Riddles): Tasks 3, 7, 11, 15, 19
      -- House 4 (Explore): Tasks 4, 8, 12, 16, 20
      ('c0260000-0000-4000-8000-000000000001'::uuid, 'Meet a new neighbour', 'Start a conversation with a participant from another team. Share their participant ID, their hometown or favourite snack, and one hobby they enjoy.', 50, 'social'),
      ('c0260000-0000-4000-8000-000000000002'::uuid, 'Event haiku', 'Write an original 3-line haiku (5-7-5 syllables) about late-night snacks, sleepy eyes, or midnight campus vibes. Submit your poem.', 50, 'fun'),
      ('c0260000-0000-4000-8000-000000000003'::uuid, 'The silent echo', 'Solve this riddle: "I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?" Submit your answer and one sentence explaining why.', 50, 'general'),
      ('c0260000-0000-4000-8000-000000000004'::uuid, 'Village landmark check', 'Explore the village and list all three village worlds reachable through the stone portal, plus the final all-caps line written on the welcome town sign near spawn.', 50, 'general'),
      ('c0260000-0000-4000-8000-000000000005'::uuid, 'Birthday twin hunt', 'Find another participant who shares your birth month (or the closest date you can find). Share both birth dates, their participant ID, and one fun fact about them.', 60, 'social'),
      ('c0260000-0000-4000-8000-000000000006'::uuid, 'Snack food critic', 'Review the last drink or snack you had today like a five-star restaurant critic. Give it a rating out of 10 and write a 3-to-5 sentence tasting review.', 60, 'fun'),
      ('c0260000-0000-4000-8000-000000000007'::uuid, 'Three switches puzzle', 'Outside a closed room are three light switches, all off; inside is one standard incandescent bulb. You may flip switches freely, then open the door once. Explain how you know which switch controls the bulb.', 60, 'general'),
      ('c0260000-0000-4000-8000-000000000008'::uuid, 'Alphabet scavenger hunt', 'Without leaving your hall area, spot five real-world objects starting with C, O, D, E, and R. List each letter, the object you saw, and where it is located.', 60, 'fun'),
      ('c0260000-0000-4000-8000-000000000009'::uuid, 'Campus language exchange', 'Ask someone who speaks a different language or dialect than you to teach you a friendly greeting. Share their participant ID, the phrase, how to pronounce it, and what it means.', 75, 'social'),
      ('c0260000-0000-4000-8000-000000000010'::uuid, 'Six-word sci-fi story', 'Write a complete story set in the year 2126 in exactly six words, then add one sentence explaining the twist behind it.', 75, 'fun'),
      ('c0260000-0000-4000-8000-000000000011'::uuid, 'Pangram challenge', 'Write an original, grammatically sensible sentence that uses every letter of the English alphabet (A to Z) at least once—without reusing classic textbook examples like the brown fox.', 75, 'general'),
      ('c0260000-0000-4000-8000-000000000012'::uuid, 'Venue step count', 'Walk from the main hall entrance to the water or snack station and back. Share your step count each way, the difference between them, and one interesting sign or poster you passed.', 75, 'fun'),
      ('c0260000-0000-4000-8000-000000000013'::uuid, 'Three-team high-five chain', 'Meet three participants from three different teams outside your own. Share all three participant IDs and one movie, book, or song all four of you agree on.', 90, 'social'),
      ('c0260000-0000-4000-8000-000000000014'::uuid, 'Invent a ridiculous holiday', 'Create a brand-new annual holiday for students. Share its name, calendar date, one bizarre tradition, and the official holiday food.', 90, 'fun'),
      ('c0260000-0000-4000-8000-000000000015'::uuid, 'Missing number sequence', 'Find the next two numbers in this sequence and state the exact rule: 1, 11, 21, 1211, 111221, ?, ? (Hint: read each term out loud.)', 90, 'general'),
      ('c0260000-0000-4000-8000-000000000016'::uuid, 'Hidden geometry', 'Find three different real-world patterns or repeating shapes in the venue architecture (tiles, window grids, railings, or stairs). Describe each location and count the repeating units you see.', 90, 'general'),
      ('c0260000-0000-4000-8000-000000000017'::uuid, 'Hall of appreciation', 'Thank a volunteer, organizer, or venue staff member for something specific they did today. Share their name or role, what you appreciated, and one piece of advice they offered future participants.', 110, 'social'),
      ('c0260000-0000-4000-8000-000000000018'::uuid, 'Midnight broadcast script', 'Write a 60-to-120-word late-night radio announcer script hyping up tired participants without mentioning coding, laptops, or sleep. Include a catchy station sign-off.', 110, 'fun'),
      ('c0260000-0000-4000-8000-000000000019'::uuid, 'Create a village riddle', 'Write an original 4-line rhyming riddle whose answer is an everyday object you can carry in a backpack. Submit the riddle first, then write "Answer:" on the final line.', 110, 'general'),
      ('c0260000-0000-4000-8000-000000000020'::uuid, 'Time capsule postcard', 'Write a short postcard (4-to-6 sentences) to next year''s participants describing the atmosphere, sounds, and your favourite non-work moment at the venue today. Sign it with the current time and your hall.', 110, 'fun')
    ) AS t(id, title, description, points, category)
  LOOP
    IF has_event_id AND has_is_active THEN
      INSERT INTO public.tasks (id, title, description, points, category, proof_type, requires_proof, is_active, event_id)
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, 'text', true, false, v_event_id)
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
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, 'text', true, v_event_id)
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
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, 'text', true, false)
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
      VALUES (seed.id, seed.title, seed.description, seed.points, seed.category, 'text', true)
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
