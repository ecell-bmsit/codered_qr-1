-- Run after 016. Reuse the existing atomic inventory action only after proving
-- that badge, participant, resource, and acting volunteer belong to one event.
CREATE OR REPLACE FUNCTION process_event_resource_action(
  p_event_id UUID,
  p_tag_hash TEXT,
  p_resource_id UUID,
  p_volunteer_id UUID,
  p_action TEXT,
  p_request_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_tag_id UUID;
BEGIN
  SELECT t.id INTO v_tag_id
  FROM participant_tags t
  JOIN participants p ON p.id=t.participant_id
  JOIN qr_badges b ON b.tag_id=t.id
  WHERE t.public_token_hash=p_tag_hash AND t.status='active'
    AND p.event_id=p_event_id AND b.event_id=p_event_id;
  IF v_tag_id IS NULL THEN RAISE EXCEPTION 'Badge is not active in this event'; END IF;
  IF NOT EXISTS (SELECT 1 FROM resources WHERE id=p_resource_id AND event_id=p_event_id) THEN
    RAISE EXCEPTION 'Resource is not in this event';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM staff_event_access
    WHERE staff_id=p_volunteer_id AND staff_role='volunteer' AND event_id=p_event_id
  ) THEN RAISE EXCEPTION 'Volunteer is not assigned to this event'; END IF;
  RETURN process_nfc_resource_action(p_tag_hash,p_resource_id,p_volunteer_id,p_action,p_request_id);
END $$;
REVOKE ALL ON FUNCTION process_event_resource_action(UUID,TEXT,UUID,UUID,TEXT,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION process_event_resource_action(UUID,TEXT,UUID,UUID,TEXT,UUID) TO service_role;
