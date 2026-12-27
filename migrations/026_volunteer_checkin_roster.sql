-- CodeRed volunteer badge recipients who do not need staff accounts.
BEGIN;
CREATE TABLE IF NOT EXISTS public.volunteer_checkin_roster (
  volunteer_id TEXT PRIMARY KEY CHECK (volunteer_id ~ '^VOL[0-9]{2,}$'),
  name TEXT NOT NULL CHECK (BTRIM(name) <> '')
);
ALTER TABLE public.volunteer_checkin_roster ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.volunteer_checkin_roster FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.volunteer_checkin_roster TO service_role;

ALTER TABLE public.volunteer_qr_cards
  ADD COLUMN IF NOT EXISTS roster_volunteer_id TEXT REFERENCES public.volunteer_checkin_roster(volunteer_id),
  ADD COLUMN IF NOT EXISTS roster_assigned_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS volunteer_qr_cards_roster_volunteer_uidx
  ON public.volunteer_qr_cards (roster_volunteer_id) WHERE roster_volunteer_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.volunteer_qr_cards'::regclass
      AND conname = 'volunteer_qr_cards_one_holder'
  ) THEN
    ALTER TABLE public.volunteer_qr_cards ADD CONSTRAINT volunteer_qr_cards_one_holder CHECK (
      (roster_volunteer_id IS NULL OR staff_id IS NULL)
      AND ((roster_volunteer_id IS NULL) = (roster_assigned_at IS NULL))
    );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
