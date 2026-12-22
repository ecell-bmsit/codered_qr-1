-- Admin-controlled switch for project repository submissions.
BEGIN;
CREATE TABLE IF NOT EXISTS public.event_settings (
  id smallint PRIMARY KEY CHECK (id = 1),
  submissions_open boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.event_settings (id, submissions_open) VALUES (1, false) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.event_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.event_settings TO service_role;
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS team_role VARCHAR(20);
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS github_link VARCHAR(500);
NOTIFY pgrst, 'reload schema';
COMMIT;
