BEGIN;

ALTER TABLE public.qr_badges DROP CONSTRAINT IF EXISTS qr_badges_badge_number_check;
ALTER TABLE public.qr_badges ADD CONSTRAINT qr_badges_badge_number_check CHECK (
  badge_number ~ '^CR26(00[1-9]|0[1-9][0-9]|[12][0-9]{2}|300)$'
  OR badge_number ~ '^VX26(00[1-9]|0[1-9][0-9]|1[0-2][0-9]|130)$'
);

INSERT INTO public.qr_badges(badge_number,event_id)
SELECT 'CR26'||lpad(n::text,3,'0'),id
FROM public.events CROSS JOIN generate_series(251,300) n
WHERE event_key='codered26'
ON CONFLICT (badge_number) DO NOTHING;

COMMIT;
