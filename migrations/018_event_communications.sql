-- Run after 016. Existing communication records belong to CodeRed.
BEGIN;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE announcements SET event_id=(SELECT id FROM events WHERE event_key='codered26') WHERE event_id IS NULL;
ALTER TABLE announcements ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS announcements_event_created_idx ON announcements(event_id,created_at DESC);

ALTER TABLE help_requests ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE help_requests SET event_id=(SELECT id FROM events WHERE event_key='codered26') WHERE event_id IS NULL;
ALTER TABLE help_requests ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS help_requests_event_status_idx ON help_requests(event_id,status);

CREATE OR REPLACE FUNCTION check_help_request_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.user_id AND event_id=NEW.event_id) THEN
    RAISE EXCEPTION 'Help request participant belongs to another event';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS help_request_event_guard ON help_requests;
CREATE TRIGGER help_request_event_guard BEFORE INSERT OR UPDATE OF user_id,event_id
ON help_requests FOR EACH ROW EXECUTE FUNCTION check_help_request_event();
COMMIT;
