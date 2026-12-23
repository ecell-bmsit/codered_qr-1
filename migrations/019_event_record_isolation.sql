-- Run after 018. Remaining participant and resource records become event-scoped.
BEGIN;

DROP INDEX IF EXISTS idx_participants_username;
CREATE UNIQUE INDEX IF NOT EXISTS participants_event_username_uq
  ON participants(event_id, lower(username)) WHERE username IS NOT NULL;

CREATE OR REPLACE FUNCTION codered_event_id() RETURNS UUID
LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT id FROM events WHERE event_key='codered26'
$$;

-- participant_tags inherit the participant event.
ALTER TABLE participant_tags ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE participant_tags t SET event_id=p.event_id
FROM participants p WHERE t.participant_id=p.id AND t.event_id IS NULL;
UPDATE participant_tags SET event_id=codered_event_id() WHERE event_id IS NULL;
ALTER TABLE participant_tags ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS participant_tags_event_idx ON participant_tags(event_id);

CREATE OR REPLACE FUNCTION check_participant_tag_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.participant_id AND event_id=NEW.event_id) THEN
    RAISE EXCEPTION 'Tag participant belongs to another event';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS participant_tag_event_guard ON participant_tags;
CREATE TRIGGER participant_tag_event_guard BEFORE INSERT OR UPDATE OF participant_id,event_id
ON participant_tags FOR EACH ROW EXECUTE FUNCTION check_participant_tag_event();

-- Inventory claims stay inside one event.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE transactions t SET event_id=p.event_id
FROM participants p WHERE t.user_id=p.id AND t.event_id IS NULL;
UPDATE transactions SET event_id=codered_event_id() WHERE event_id IS NULL;
ALTER TABLE transactions ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS transactions_event_resource_idx ON transactions(event_id,resource_id);

CREATE OR REPLACE FUNCTION check_transaction_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.user_id AND event_id=NEW.event_id) THEN
    RAISE EXCEPTION 'Transaction participant belongs to another event';
  END IF;
  IF NEW.resource_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM resources WHERE id=NEW.resource_id AND event_id=NEW.event_id
  ) THEN
    RAISE EXCEPTION 'Transaction resource belongs to another event';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS transaction_event_guard ON transactions;
CREATE TRIGGER transaction_event_guard BEFORE INSERT OR UPDATE OF user_id,resource_id,event_id
ON transactions FOR EACH ROW EXECUTE FUNCTION check_transaction_event();

ALTER TABLE profile_scans ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE profile_scans s SET event_id=p.event_id
FROM participants p WHERE s.profile_id=p.id AND s.event_id IS NULL;
UPDATE profile_scans SET event_id=codered_event_id() WHERE event_id IS NULL;
ALTER TABLE profile_scans ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS profile_scans_event_idx ON profile_scans(event_id);

CREATE OR REPLACE FUNCTION check_profile_scan_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.profile_id AND event_id=NEW.event_id)
     OR NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.scanner_id AND event_id=NEW.event_id) THEN
    RAISE EXCEPTION 'Profile scan participants belong to another event';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profile_scan_event_guard ON profile_scans;
CREATE TRIGGER profile_scan_event_guard BEFORE INSERT OR UPDATE OF profile_id,scanner_id,event_id
ON profile_scans FOR EACH ROW EXECUTE FUNCTION check_profile_scan_event();

ALTER TABLE participant_connections ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE participant_connections c SET event_id=p.event_id
FROM participants p WHERE c.participant_low_id=p.id AND c.event_id IS NULL;
UPDATE participant_connections SET event_id=codered_event_id() WHERE event_id IS NULL;
ALTER TABLE participant_connections ALTER COLUMN event_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS participant_connections_event_idx ON participant_connections(event_id);

CREATE OR REPLACE FUNCTION check_connection_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.participant_low_id AND event_id=NEW.event_id)
     OR NOT EXISTS (SELECT 1 FROM participants WHERE id=NEW.participant_high_id AND event_id=NEW.event_id) THEN
    RAISE EXCEPTION 'Connection participants belong to another event';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS connection_event_guard ON participant_connections;
CREATE TRIGGER connection_event_guard BEFORE INSERT OR UPDATE OF participant_low_id,participant_high_id,event_id
ON participant_connections FOR EACH ROW EXECUTE FUNCTION check_connection_event();

ALTER TABLE nfc_events ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
UPDATE nfc_events e SET event_id=t.event_id
FROM participant_tags t WHERE e.tag_id=t.id AND e.event_id IS NULL;
UPDATE nfc_events SET event_id=codered_event_id() WHERE event_id IS NULL;
ALTER TABLE nfc_events ALTER COLUMN event_id SET NOT NULL;

DO $$ BEGIN
  IF to_regclass('public.game_scores') IS NOT NULL THEN
    ALTER TABLE game_scores ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
    UPDATE game_scores g SET event_id=p.event_id
    FROM participants p WHERE g.participant_id=p.id AND g.event_id IS NULL;
    UPDATE game_scores SET event_id=codered_event_id() WHERE event_id IS NULL;
    ALTER TABLE game_scores ALTER COLUMN event_id SET NOT NULL;
    CREATE INDEX IF NOT EXISTS game_scores_event_ranking ON game_scores(event_id,game_id,score DESC);
  END IF;
  IF to_regclass('public.winter_submissions') IS NOT NULL THEN
    ALTER TABLE winter_submissions ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
    UPDATE winter_submissions s SET event_id=p.event_id
    FROM participants p WHERE s.user_id=p.id AND s.event_id IS NULL;
    UPDATE winter_submissions SET event_id=codered_event_id() WHERE event_id IS NULL;
    ALTER TABLE winter_submissions ALTER COLUMN event_id SET NOT NULL;
    CREATE INDEX IF NOT EXISTS winter_submissions_event_idx ON winter_submissions(event_id,status);
  END IF;
  IF to_regclass('public.tasks') IS NOT NULL THEN
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
    UPDATE tasks SET event_id=codered_event_id() WHERE event_id IS NULL;
    ALTER TABLE tasks ALTER COLUMN event_id SET NOT NULL;
  END IF;
  IF to_regclass('public.submissions') IS NOT NULL THEN
    ALTER TABLE submissions ADD COLUMN IF NOT EXISTS event_id UUID REFERENCES events(id);
    UPDATE submissions SET event_id=codered_event_id() WHERE event_id IS NULL;
    ALTER TABLE submissions ALTER COLUMN event_id SET NOT NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION set_row_event_from_participant() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE owner UUID;
BEGIN
  IF TG_TABLE_NAME='game_scores' THEN
    owner:=NEW.participant_id;
  ELSIF TG_TABLE_NAME IN ('winter_submissions','submissions') THEN
    owner:=NEW.user_id;
  ELSIF TG_TABLE_NAME='participant_tags' THEN
    owner:=NEW.participant_id;
  END IF;
  IF NEW.event_id IS NULL AND owner IS NOT NULL THEN
    SELECT event_id INTO NEW.event_id FROM participants WHERE id=owner;
  END IF;
  RETURN NEW;
END $$;

DO $$ BEGIN
  IF to_regclass('public.game_scores') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS game_score_event_fill ON game_scores;
    CREATE TRIGGER game_score_event_fill BEFORE INSERT OR UPDATE OF participant_id,event_id
    ON game_scores FOR EACH ROW EXECUTE FUNCTION set_row_event_from_participant();
  END IF;
  IF to_regclass('public.winter_submissions') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS winter_submission_event_fill ON winter_submissions;
    CREATE TRIGGER winter_submission_event_fill BEFORE INSERT OR UPDATE OF user_id,event_id
    ON winter_submissions FOR EACH ROW EXECUTE FUNCTION set_row_event_from_participant();
  END IF;
END $$;

DROP TRIGGER IF EXISTS participant_tag_event_fill ON participant_tags;
CREATE TRIGGER participant_tag_event_fill BEFORE INSERT OR UPDATE OF participant_id,event_id
ON participant_tags FOR EACH ROW EXECUTE FUNCTION set_row_event_from_participant();

CREATE OR REPLACE FUNCTION set_transaction_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.event_id IS NULL THEN
    SELECT event_id INTO NEW.event_id FROM participants WHERE id=NEW.user_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS transaction_event_fill ON transactions;
CREATE TRIGGER transaction_event_fill BEFORE INSERT OR UPDATE OF user_id,event_id
ON transactions FOR EACH ROW EXECUTE FUNCTION set_transaction_event();

CREATE OR REPLACE FUNCTION set_scan_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.event_id IS NULL THEN
    SELECT event_id INTO NEW.event_id FROM participants WHERE id=NEW.profile_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profile_scan_event_fill ON profile_scans;
CREATE TRIGGER profile_scan_event_fill BEFORE INSERT OR UPDATE OF profile_id,event_id
ON profile_scans FOR EACH ROW EXECUTE FUNCTION set_scan_event();

CREATE OR REPLACE FUNCTION set_connection_event() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.event_id IS NULL THEN
    SELECT event_id INTO NEW.event_id FROM participants WHERE id=NEW.participant_low_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS connection_event_fill ON participant_connections;
CREATE TRIGGER connection_event_fill BEFORE INSERT OR UPDATE OF participant_low_id,event_id
ON participant_connections FOR EACH ROW EXECUTE FUNCTION set_connection_event();

-- Volunteer cards identify staff. They never authenticate a session.
CREATE TABLE IF NOT EXISTS volunteer_qr_cards (
  card_code TEXT PRIMARY KEY CHECK (card_code ~ '^vol0(0[1-9]|[1-6][0-9]|70)$'),
  staff_id UUID,
  staff_role TEXT CHECK (staff_role IN ('admin','volunteer')),
  assigned_at TIMESTAMPTZ,
  CHECK ((staff_id IS NULL) = (staff_role IS NULL) AND (staff_id IS NULL) = (assigned_at IS NULL))
);
ALTER TABLE volunteer_qr_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON volunteer_qr_cards FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON volunteer_qr_cards TO service_role;
INSERT INTO volunteer_qr_cards(card_code)
SELECT 'vol'||lpad(n::text,3,'0') FROM generate_series(1,70) n
ON CONFLICT (card_code) DO NOTHING;

-- Count claims inside the participant event and reject mixed-event resources.
CREATE OR REPLACE FUNCTION process_nfc_resource_action(
  p_tag_hash TEXT,
  p_resource_id UUID,
  p_volunteer_id UUID,
  p_action TEXT,
  p_request_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tag participant_tags%ROWTYPE;
  v_participant participants%ROWTYPE;
  v_resource resources%ROWTYPE;
  v_prior nfc_events%ROWTYPE;
  v_claims INTEGER;
  v_returns INTEGER;
  v_active INTEGER;
  v_max INTEGER := 1;
BEGIN
  IF p_action NOT IN ('claim', 'return') THEN RAISE EXCEPTION 'Unsupported action'; END IF;
  SELECT * INTO v_prior FROM nfc_events WHERE request_id = p_request_id;
  IF FOUND THEN RETURN v_prior.metadata || jsonb_build_object('duplicate', true); END IF;

  SELECT * INTO v_tag FROM participant_tags WHERE public_token_hash = p_tag_hash AND status = 'active';
  IF NOT FOUND THEN RAISE EXCEPTION 'Badge is inactive'; END IF;
  SELECT * INTO v_participant FROM participants WHERE id = v_tag.participant_id;
  SELECT * INTO v_resource FROM resources WHERE id = p_resource_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Resource not found'; END IF;
  IF v_participant.event_id IS DISTINCT FROM v_resource.event_id THEN
    RAISE EXCEPTION 'Resource is not in this event';
  END IF;

  IF lower(v_resource.name) LIKE '%coffee%' OR v_resource.category = 'coffee' THEN v_max := 3; END IF;
  IF v_participant.team_id IS NOT NULL AND (v_resource.category = 'accommodation' OR lower(v_resource.name) LIKE '%bag%') THEN
    SELECT count(*) INTO v_claims FROM transactions t JOIN participants p ON p.id=t.user_id
      WHERE p.team_id=v_participant.team_id AND p.event_id=v_participant.event_id
        AND t.resource_id=p_resource_id AND t.action='claim';
    SELECT count(*) INTO v_returns FROM transactions t JOIN participants p ON p.id=t.user_id
      WHERE p.team_id=v_participant.team_id AND p.event_id=v_participant.event_id
        AND t.resource_id=p_resource_id AND t.action='return';
  ELSE
    SELECT count(*) INTO v_claims FROM transactions WHERE user_id = v_participant.id AND resource_id = p_resource_id AND action = 'claim';
    SELECT count(*) INTO v_returns FROM transactions WHERE user_id = v_participant.id AND resource_id = p_resource_id AND action = 'return';
  END IF;
  v_active := v_claims - v_returns;

  IF p_action = 'claim' THEN
    IF v_claims >= v_max THEN RAISE EXCEPTION 'Claim limit reached'; END IF;
    IF v_resource.distributed_quantity >= v_resource.total_quantity THEN RAISE EXCEPTION 'Resource out of stock'; END IF;
    INSERT INTO transactions(user_id, resource_id, volunteer_id, action, event_id)
    VALUES(v_participant.id, p_resource_id, p_volunteer_id, 'claim', v_participant.event_id);
    UPDATE resources SET distributed_quantity = distributed_quantity + 1 WHERE id = p_resource_id;
  ELSE
    IF v_active <= 0 THEN RAISE EXCEPTION 'No active claim to return'; END IF;
    INSERT INTO transactions(user_id, resource_id, volunteer_id, action, event_id)
    VALUES(v_participant.id, p_resource_id, p_volunteer_id, 'return', v_participant.event_id);
    UPDATE resources SET distributed_quantity = GREATEST(0, distributed_quantity - 1) WHERE id = p_resource_id;
  END IF;

  INSERT INTO nfc_events(tag_id, actor_id, actor_role, event_type, resource_id, request_id, metadata, event_id)
  VALUES(v_tag.id, p_volunteer_id, 'volunteer', CASE WHEN p_action='claim' THEN 'resource_issued' ELSE 'resource_returned' END,
    p_resource_id, p_request_id, jsonb_build_object('participantName',v_participant.name,'resourceName',v_resource.name,'action',p_action),
    v_participant.event_id);
  RETURN jsonb_build_object('participantName',v_participant.name,'resourceName',v_resource.name,'action',p_action,'duplicate',false);
END;
$$;

DO $$ BEGIN
  IF to_regclass('public.game_scores') IS NOT NULL THEN
    CREATE OR REPLACE FUNCTION submit_game_score(p_participant_id uuid, p_game_id text, p_score integer)
    RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
    DECLARE v_event UUID;
    BEGIN
      IF p_game_id NOT IN ('snake','pong','bricks','dodge','memory') OR p_score < 0 OR p_score > 1000000 THEN
        RAISE EXCEPTION 'Invalid game score';
      END IF;
      SELECT event_id INTO v_event FROM participants WHERE id=p_participant_id;
      IF v_event IS NULL THEN RAISE EXCEPTION 'Participant not found'; END IF;
      INSERT INTO game_scores(participant_id,game_id,score,event_id) VALUES(p_participant_id,p_game_id,p_score,v_event)
      ON CONFLICT (participant_id,game_id) DO UPDATE SET score=excluded.score,updated_at=now()
      WHERE (p_game_id='memory' AND excluded.score<game_scores.score)
         OR (p_game_id<>'memory' AND excluded.score>game_scores.score);
    END $fn$;
  END IF;
END $$;

COMMIT;
