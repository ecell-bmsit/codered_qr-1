-- CODERED 4.0 sheet import, participant removal and volunteer badge station.
-- Run after 005_fix_transaction_participant_fk.sql.

ALTER TABLE participants
  ADD COLUMN IF NOT EXISTS team_role VARCHAR(20),
  ADD COLUMN IF NOT EXISTS mobile VARCHAR(20),
  ADD COLUMN IF NOT EXISTS gender VARCHAR(20),
  ADD COLUMN IF NOT EXISTS location VARCHAR(120),
  ADD COLUMN IF NOT EXISTS college VARCHAR(200);

ALTER TABLE participant_tags
  ADD COLUMN IF NOT EXISTS assigned_by_role VARCHAR(20),
  ADD COLUMN IF NOT EXISTS written_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS written_by UUID,
  ADD COLUMN IF NOT EXISTS written_by_role VARCHAR(20),
  ADD COLUMN IF NOT EXISTS write_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE nfc_events DROP CONSTRAINT IF EXISTS nfc_events_event_type_check;
ALTER TABLE nfc_events ADD CONSTRAINT nfc_events_event_type_check CHECK (event_type IN
  ('opened', 'profile_connected', 'resource_issued', 'resource_returned', 'rejected',
   'tag_issued', 'tag_written', 'tag_reissued'));

-- Removes participants and everything that belongs to them, then recomputes
-- resource counts from the transactions that remain. p_all removes every
-- participant and every participant-owned row, including legacy rows whose
-- foreign keys still point at the old users table.
CREATE OR REPLACE FUNCTION remove_participants(p_ids UUID[], p_all BOOLEAN DEFAULT FALSE)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_removed INTEGER;
BEGIN
  IF p_all THEN
    DELETE FROM nfc_events;
    DELETE FROM participant_connections;
    DELETE FROM profile_scans;
    DELETE FROM participant_tags;
    IF to_regclass('public.winter_submissions') IS NOT NULL THEN
      EXECUTE 'DELETE FROM winter_submissions';
    END IF;
    DELETE FROM submissions;
    DELETE FROM help_requests;
    DELETE FROM transactions;
    DELETE FROM otps;
    DELETE FROM participants;
    GET DIAGNOSTICS v_removed = ROW_COUNT;
  ELSE
    IF p_ids IS NULL OR cardinality(p_ids) = 0 THEN
      RETURN jsonb_build_object('removed', 0);
    END IF;
    DELETE FROM nfc_events
      WHERE actor_id = ANY(p_ids)
         OR tag_id IN (SELECT id FROM participant_tags WHERE participant_id = ANY(p_ids));
    DELETE FROM participant_connections
      WHERE participant_low_id = ANY(p_ids) OR participant_high_id = ANY(p_ids);
    DELETE FROM profile_scans WHERE profile_id = ANY(p_ids) OR scanner_id = ANY(p_ids);
    DELETE FROM participant_tags WHERE participant_id = ANY(p_ids);
    IF to_regclass('public.winter_submissions') IS NOT NULL THEN
      EXECUTE 'DELETE FROM winter_submissions WHERE user_id = ANY($1)' USING p_ids;
    END IF;
    DELETE FROM submissions WHERE user_id = ANY(p_ids);
    DELETE FROM help_requests WHERE user_id = ANY(p_ids);
    DELETE FROM transactions WHERE user_id = ANY(p_ids);
    DELETE FROM otps WHERE email IN (SELECT email FROM participants WHERE id = ANY(p_ids));
    DELETE FROM participants WHERE id = ANY(p_ids);
    GET DIAGNOSTICS v_removed = ROW_COUNT;
  END IF;

  UPDATE resources r SET distributed_quantity = GREATEST(0, COALESCE((
    SELECT SUM(CASE WHEN t.action = 'claim' THEN 1 WHEN t.action = 'return' THEN -1 ELSE 0 END)
    FROM transactions t WHERE t.resource_id = r.id), 0));

  RETURN jsonb_build_object('removed', v_removed);
END;
$$;

-- Records a verified tag write. Retries with the same request ID are no-ops.
CREATE OR REPLACE FUNCTION record_tag_written(
  p_tag_id UUID, p_actor_id UUID, p_actor_role TEXT, p_request_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tag participant_tags%ROWTYPE;
BEGIN
  IF EXISTS (SELECT 1 FROM nfc_events WHERE request_id = p_request_id) THEN
    SELECT * INTO v_tag FROM participant_tags WHERE id = p_tag_id;
    RETURN jsonb_build_object('duplicate', true, 'writtenAt', v_tag.written_at, 'writeCount', v_tag.write_count);
  END IF;
  UPDATE participant_tags
    SET written_at = now(), written_by = p_actor_id, written_by_role = p_actor_role,
        write_count = write_count + 1
    WHERE id = p_tag_id AND status = 'active'
    RETURNING * INTO v_tag;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tag is not active'; END IF;
  INSERT INTO nfc_events(tag_id, actor_id, actor_role, event_type, request_id, metadata)
    VALUES (p_tag_id, p_actor_id, p_actor_role, 'tag_written', p_request_id,
            jsonb_build_object('writeCount', v_tag.write_count));
  RETURN jsonb_build_object('duplicate', false, 'writtenAt', v_tag.written_at, 'writeCount', v_tag.write_count);
END;
$$;

-- Marks the active tag lost and assigns a new one in one transaction.
CREATE OR REPLACE FUNCTION reissue_participant_tag(
  p_tag_id UUID, p_token_hash TEXT, p_token_ciphertext TEXT, p_token_hint TEXT,
  p_actor_id UUID, p_actor_role TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_old participant_tags%ROWTYPE;
  v_new participant_tags%ROWTYPE;
BEGIN
  UPDATE participant_tags SET status = 'lost', revoked_at = now()
    WHERE id = p_tag_id AND status = 'active'
    RETURNING * INTO v_old;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tag is not active'; END IF;
  INSERT INTO participant_tags(participant_id, public_token_hash, public_token_ciphertext, token_hint,
                               assigned_by, assigned_by_role)
    VALUES (v_old.participant_id, p_token_hash, p_token_ciphertext, p_token_hint, p_actor_id, p_actor_role)
    RETURNING * INTO v_new;
  INSERT INTO nfc_events(tag_id, actor_id, actor_role, event_type, request_id, metadata)
    VALUES (v_new.id, p_actor_id, p_actor_role, 'tag_reissued', gen_random_uuid(),
            jsonb_build_object('replacedTagId', v_old.id));
  RETURN jsonb_build_object('id', v_new.id, 'participantId', v_new.participant_id,
                            'tokenHint', v_new.token_hint, 'assignedAt', v_new.assigned_at);
END;
$$;

REVOKE ALL ON FUNCTION remove_participants(UUID[], BOOLEAN) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION record_tag_written(UUID, UUID, TEXT, UUID) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION reissue_participant_tag(UUID, TEXT, TEXT, TEXT, UUID, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION remove_participants(UUID[], BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION record_tag_written(UUID, UUID, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION reissue_participant_tag(UUID, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;
