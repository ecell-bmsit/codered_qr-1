-- Apply after 015. Backfill existing records to CodeRed before VentureX opens.
BEGIN;

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key TEXT NOT NULL UNIQUE CHECK (event_key IN ('codered26','venturex26')),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'preparing' CHECK (status IN ('preparing','open','closed')),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ
);
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON events TO service_role;
INSERT INTO events(event_key,name,status) VALUES
  ('codered26','CodeRed 26','open'),('venturex26','VentureX 26','preparing')
ON CONFLICT (event_key) DO NOTHING;

ALTER TABLE participants ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE participants SET event_id=(SELECT id FROM events WHERE event_key='codered26') WHERE event_id IS NULL;
ALTER TABLE participants ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS participants_event_team_idx ON participants(event_id,team_id);
CREATE UNIQUE INDEX IF NOT EXISTS participants_event_email_uq ON participants(event_id,lower(email));
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid=c.conrelid
    WHERE t.relname='participants' AND c.contype IN ('u','p')
      AND pg_get_constraintdef(c.oid) ILIKE '%email%'
      AND pg_get_constraintdef(c.oid) NOT ILIKE '%event_id%'
  LOOP
    EXECUTE format('ALTER TABLE participants DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
  FOR r IN
    SELECT i.relname AS index_name
    FROM pg_index x
    JOIN pg_class t ON t.oid=x.indrelid
    JOIN pg_class i ON i.oid=x.indexrelid
    WHERE t.relname='participants' AND x.indisunique
      AND pg_get_indexdef(x.indexrelid) ILIKE '%email%'
      AND pg_get_indexdef(x.indexrelid) NOT ILIKE '%event_id%'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS %I', r.index_name);
  END LOOP;
END $$;

ALTER TABLE resources ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE resources SET event_id=(SELECT id FROM events WHERE event_key='codered26') WHERE event_id IS NULL;
ALTER TABLE resources ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS resources_event_idx ON resources(event_id);

ALTER TABLE qr_badges ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE qr_badges SET event_id=(SELECT id FROM events WHERE event_key='codered26') WHERE event_id IS NULL;
ALTER TABLE qr_badges ALTER COLUMN event_id SET NOT NULL;
ALTER TABLE qr_badges DROP CONSTRAINT IF EXISTS qr_badges_badge_number_check;
ALTER TABLE qr_badges ADD CONSTRAINT qr_badges_badge_number_check CHECK (
  badge_number ~ '^CR26(00[1-9]|0[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|250)$'
  OR badge_number ~ '^VX26(00[1-9]|0[1-9][0-9]|1[0-2][0-9]|130)$'
);
CREATE OR REPLACE FUNCTION check_qr_badge_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE expected_key TEXT;
BEGIN
  expected_key:=CASE WHEN NEW.badge_number LIKE 'CR26%' THEN 'codered26' ELSE 'venturex26' END;
  IF NOT EXISTS (SELECT 1 FROM events WHERE id=NEW.event_id AND event_key=expected_key) THEN
    RAISE EXCEPTION 'Badge event does not match its prefix';
  END IF;
  IF NEW.tag_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM participant_tags t
    JOIN participants p ON p.id=t.participant_id
    WHERE t.id=NEW.tag_id AND p.event_id=NEW.event_id
  ) THEN
    RAISE EXCEPTION 'Badge assignment does not match participant event';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS qr_badge_event_guard ON qr_badges;
CREATE TRIGGER qr_badge_event_guard BEFORE INSERT OR UPDATE OF badge_number,event_id,tag_id
ON qr_badges FOR EACH ROW EXECUTE FUNCTION check_qr_badge_event();
INSERT INTO qr_badges(badge_number,event_id)
SELECT 'VX26'||lpad(n::text,3,'0'),id
FROM events CROSS JOIN generate_series(1,130) n
WHERE event_key='venturex26'
ON CONFLICT (badge_number) DO NOTHING;

CREATE TABLE IF NOT EXISTS staff_event_access (
  staff_id UUID NOT NULL,
  staff_role TEXT NOT NULL CHECK (staff_role IN ('admin','volunteer')),
  event_id UUID NOT NULL REFERENCES events(id),
  PRIMARY KEY (staff_id,staff_role,event_id)
);
ALTER TABLE staff_event_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON staff_event_access FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON staff_event_access TO service_role;
INSERT INTO staff_event_access(staff_id,staff_role,event_id)
SELECT admins.id,'admin',e.id FROM admins CROSS JOIN events e
ON CONFLICT DO NOTHING;
INSERT INTO staff_event_access(staff_id,staff_role,event_id)
SELECT volunteers.id,'volunteer',e.id FROM volunteers CROSS JOIN events e WHERE e.event_key='codered26'
ON CONFLICT DO NOTHING;

COMMIT;
