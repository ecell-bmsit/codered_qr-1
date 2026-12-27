BEGIN;

ALTER TABLE public.qr_badges DROP CONSTRAINT IF EXISTS qr_badges_badge_number_check;

-- Keep assigned badges safe. If any extra badge is linked, the restored
-- constraint fails and the transaction rolls back.
DELETE FROM public.qr_badges
WHERE badge_number BETWEEN 'CR26251' AND 'CR26300'
  AND tag_id IS NULL AND roster_volunteer_id IS NULL;

ALTER TABLE public.qr_badges ADD CONSTRAINT qr_badges_badge_number_check CHECK (
  badge_number ~ '^CR26(00[1-9]|0[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|250)$'
  OR badge_number ~ '^VX26(00[1-9]|0[1-9][0-9]|1[0-2][0-9]|130)$'
);

COMMIT;
