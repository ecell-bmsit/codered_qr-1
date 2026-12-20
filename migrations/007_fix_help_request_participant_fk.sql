-- The participant session and the help queue both use public.participants.id.
-- Existing requests may still refer to legacy users. Keep those rows intact.
BEGIN;

ALTER TABLE public.help_requests
  DROP CONSTRAINT IF EXISTS help_requests_user_id_fkey,
  DROP CONSTRAINT IF EXISTS help_requests_category_check,
  DROP CONSTRAINT IF EXISTS help_requests_priority_check;

ALTER TABLE public.help_requests
  ADD CONSTRAINT help_requests_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.participants(id) ON DELETE CASCADE NOT VALID,
  ADD CONSTRAINT help_requests_category_check
    CHECK (category IN ('general','technical','food','supplies','accommodation','medical')) NOT VALID,
  ADD CONSTRAINT help_requests_priority_check
    CHECK (priority IN ('low','medium','high','urgent')) NOT VALID;

-- Refresh the relationship used by the PostgREST help queue.
NOTIFY pgrst, 'reload schema';
COMMIT;
