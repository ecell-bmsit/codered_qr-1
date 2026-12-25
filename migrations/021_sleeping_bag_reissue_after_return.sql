-- Run after 020. One person from a team can hold a sleeping bag at a time.
-- After that bag is returned, another teammate can take it.
-- Lifetime claim counts still apply to food and coffee.
BEGIN;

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
  v_reusable BOOLEAN := false;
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
  IF v_resource.category = 'accommodation' OR lower(v_resource.name) LIKE '%bag%' THEN v_reusable := true; END IF;
  IF v_participant.team_id IS NOT NULL AND v_reusable THEN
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
  v_active := GREATEST(0, v_claims - v_returns);

  IF p_action = 'claim' THEN
    IF v_reusable THEN
      IF v_active >= v_max THEN RAISE EXCEPTION 'Claim limit reached'; END IF;
    ELSE
      IF v_claims >= v_max THEN RAISE EXCEPTION 'Claim limit reached'; END IF;
    END IF;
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

COMMIT;
