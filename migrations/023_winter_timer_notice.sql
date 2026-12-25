-- Run after 022. Admins can show a timed message on every /timer screen.
BEGIN;

ALTER TABLE public.winter_event ADD COLUMN IF NOT EXISTS notice_text TEXT;
ALTER TABLE public.winter_event ADD COLUMN IF NOT EXISTS notice_until TIMESTAMPTZ;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('winter-timer', 'winter-timer', FALSE, 8192, ARRAY['application/json'])
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
COMMIT;
