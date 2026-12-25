-- Restore the settings from 011 on databases that skipped that migration.
-- Existing windows and participant repository links are preserved.
BEGIN;

CREATE TABLE IF NOT EXISTS public.event_settings (
  id smallint PRIMARY KEY CHECK (id = 1),
  submissions_open boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.event_settings (id, submissions_open)
VALUES (1, false) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.event_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.event_settings TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
