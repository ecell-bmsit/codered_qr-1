BEGIN;

ALTER TABLE public.volunteer_resource_logs
  ADD COLUMN IF NOT EXISTS roster_volunteer_id TEXT REFERENCES public.volunteer_checkin_roster(volunteer_id);

UPDATE public.volunteer_resource_logs l
SET roster_volunteer_id = c.roster_volunteer_id
FROM public.volunteer_qr_cards c
WHERE l.card_code = c.card_code AND l.roster_volunteer_id IS NULL AND l.created_at >= c.roster_assigned_at;

UPDATE public.volunteer_resource_logs l
SET roster_volunteer_id = b.roster_volunteer_id
FROM public.qr_badges b
WHERE l.shared_badge_number = b.badge_number AND l.roster_volunteer_id IS NULL AND l.created_at >= b.roster_assigned_at;

CREATE INDEX IF NOT EXISTS volunteer_resource_logs_roster_resource_idx
  ON public.volunteer_resource_logs(roster_volunteer_id, resource_id) WHERE roster_volunteer_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.unlink_roster_volunteer_card(p_code TEXT, p_volunteer_id TEXT, p_event_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF p_code LIKE 'CR26%' THEN
    UPDATE public.qr_badges SET roster_volunteer_id = NULL, roster_assigned_at = NULL
    WHERE badge_number = p_code AND event_id = p_event_id AND roster_volunteer_id = p_volunteer_id;
  ELSE
    UPDATE public.volunteer_qr_cards SET roster_volunteer_id = NULL, roster_assigned_at = NULL
    WHERE card_code = p_code AND roster_volunteer_id = p_volunteer_id;
  END IF;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.unlink_roster_volunteer_card(TEXT,TEXT,UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unlink_roster_volunteer_card(TEXT,TEXT,UUID) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
