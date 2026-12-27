BEGIN;

ALTER TABLE public.qr_badges
  ADD COLUMN IF NOT EXISTS roster_volunteer_id TEXT REFERENCES public.volunteer_checkin_roster(volunteer_id),
  ADD COLUMN IF NOT EXISTS roster_assigned_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS qr_badges_roster_volunteer_uidx
  ON public.qr_badges (roster_volunteer_id) WHERE roster_volunteer_id IS NOT NULL;

ALTER TABLE public.qr_badges DROP CONSTRAINT IF EXISTS qr_badges_one_holder;
ALTER TABLE public.qr_badges ADD CONSTRAINT qr_badges_one_holder CHECK (
  (roster_volunteer_id IS NULL OR (tag_id IS NULL AND badge_number LIKE 'CR26%'))
  AND ((roster_volunteer_id IS NULL) = (roster_assigned_at IS NULL))
);

ALTER TABLE public.volunteer_resource_logs
  ALTER COLUMN card_code DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS shared_badge_number TEXT REFERENCES public.qr_badges(badge_number);

ALTER TABLE public.volunteer_resource_logs DROP CONSTRAINT IF EXISTS volunteer_resource_logs_one_card;
ALTER TABLE public.volunteer_resource_logs ADD CONSTRAINT volunteer_resource_logs_one_card CHECK (
  (card_code IS NULL) <> (shared_badge_number IS NULL)
);

CREATE INDEX IF NOT EXISTS volunteer_resource_logs_shared_badge_idx
  ON public.volunteer_resource_logs(shared_badge_number, resource_id, created_at DESC)
  WHERE shared_badge_number IS NOT NULL;

NOTIFY pgrst, 'reload schema';
COMMIT;
