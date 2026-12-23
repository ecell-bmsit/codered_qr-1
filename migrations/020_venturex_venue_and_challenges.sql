-- Run after 019. VentureX gets its own Wi-Fi row, challenge timer, and tasks.
BEGIN;

ALTER TABLE event_wifi DROP CONSTRAINT IF EXISTS event_wifi_id_check;
ALTER TABLE event_wifi ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE event_wifi SET event_id=(SELECT id FROM events WHERE event_key='codered26') WHERE id=1 AND event_id IS NULL;
INSERT INTO event_wifi(id,ssid,password,event_id)
SELECT 2,'VENTUREX-26','venturex26',id FROM events WHERE event_key='venturex26'
ON CONFLICT (id) DO NOTHING;
CREATE UNIQUE INDEX IF NOT EXISTS event_wifi_event_uq ON event_wifi(event_id);

CREATE TABLE IF NOT EXISTS venturex_timer (
  id INTEGER PRIMARY KEY CHECK (id=1),
  started_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  finalized_at TIMESTAMPTZ
);
INSERT INTO venturex_timer(id) VALUES (1) ON CONFLICT DO NOTHING;
ALTER TABLE venturex_timer ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON venturex_timer FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON venturex_timer TO service_role;

-- VentureX proofs use the VentureX timer. CodeRed review stays on CodeRed rows.
CREATE OR REPLACE FUNCTION public.winter_submission_window() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE e winter_event; v venturex_timer; vx UUID;
BEGIN
  SELECT id INTO vx FROM events WHERE event_key='venturex26';
  IF NEW.event_id IS NOT NULL AND NEW.event_id=vx THEN
    SELECT * INTO v FROM venturex_timer WHERE id=1 FOR SHARE;
    IF v.started_at IS NULL OR now()<v.started_at OR now()>=v.ends_at OR v.finalized_at IS NOT NULL THEN
      RAISE EXCEPTION 'Challenge submissions are closed';
    END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO e FROM winter_event WHERE id=1 FOR SHARE;
  IF e.started_at IS NULL OR now()<e.started_at OR now()>=e.ends_at OR e.finalized_at IS NOT NULL THEN
    RAISE EXCEPTION 'Challenge submissions are closed';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.winter_action(action text, actor uuid, submission uuid default null, note text default null)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e winter_event; s winter_submissions; cr UUID;
BEGIN
  SELECT id INTO cr FROM events WHERE event_key='codered26';
  SELECT * INTO e FROM winter_event WHERE id=1 FOR UPDATE;
  IF action='start' THEN
    IF e.started_at IS NOT NULL THEN RAISE EXCEPTION 'Event already started'; END IF;
    UPDATE winter_event SET started_at=now(),ends_at=now()+interval '24 hours' WHERE id=1;
  ELSIF action='finalize' THEN
    IF e.ends_at IS NULL OR now()<e.ends_at THEN RAISE EXCEPTION 'The countdown must finish first'; END IF;
    IF EXISTS(SELECT 1 FROM winter_submissions WHERE status='pending' AND (cr IS NULL OR event_id=cr)) THEN
      RAISE EXCEPTION 'Review all pending proofs first';
    END IF;
    UPDATE winter_event SET finalized_at=coalesce(finalized_at,now()) WHERE id=1;
  ELSIF action IN ('approved','rejected') THEN
    IF e.finalized_at IS NOT NULL THEN RAISE EXCEPTION 'Results are final'; END IF;
    SELECT * INTO s FROM winter_submissions WHERE id=submission AND status='pending' AND (cr IS NULL OR event_id=cr) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Proof already reviewed or missing'; END IF;
    UPDATE winter_submissions SET status=action,review_note=note,verified_by=actor,verified_at=now(),
      points=CASE WHEN action='approved' THEN greatest(0,coalesce((SELECT points FROM tasks WHERE id=s.task_id),0)) ELSE 0 END
      WHERE id=submission;
  ELSE RAISE EXCEPTION 'Unknown action'; END IF;
END $$;

INSERT INTO tasks(id,title,description,points,category,proof_type,requires_proof,is_active,event_id)
SELECT v.id,v.title,v.description,v.points,v.category,'text',true,true,e.id
FROM events e
CROSS JOIN (VALUES
  ('d0260000-0000-4000-8000-000000000001'::uuid,'Meet a VentureX founder','Meet a participant from another team. Share their participant ID and one thing you learned about their venture.',50,'social'),
  ('d0260000-0000-4000-8000-000000000002'::uuid,'Ship a customer interview','Talk to a potential user and submit the problem, the quote, and what you will change.',100,'technical'),
  ('d0260000-0000-4000-8000-000000000003'::uuid,'Give useful pitch feedback','Watch another team pitch. Submit their team name and two specific improvements.',75,'general')
) AS v(id,title,description,points,category)
WHERE e.event_key='venturex26'
ON CONFLICT (id) DO NOTHING;

COMMIT;
