-- Give repository submissions their own field and enable database-backed timer messages.
BEGIN;

ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS github_link VARCHAR(500);

-- Preserve repository URLs previously stored in the legacy profile field.
-- Leave profile-only links, existing submissions and VentureX data intact.
UPDATE public.participants AS p
SET github_link = BTRIM(p.github_profile)
FROM public.events AS e
WHERE p.event_id = e.id
  AND e.event_key = 'codered26'
  AND NULLIF(BTRIM(p.github_link), '') IS NULL
  AND CHAR_LENGTH(BTRIM(p.github_profile)) <= 500
  AND BTRIM(p.github_profile) ~* '^https://(www[.])?github[.]com/[a-z0-9][a-z0-9-]*/[a-z0-9_.-]+/?([?#].*)?$'
  AND LOWER(SUBSTRING(BTRIM(p.github_profile) FROM '(?i)^https://(?:www[.])?github[.]com/([^/]+)/'))
      NOT IN ('about','apps','collections','events','explore','features','issues','marketplace','orgs','pricing','pulls','search','settings','sponsors','topics','trending','users');

ALTER TABLE public.winter_event ADD COLUMN IF NOT EXISTS notice_text TEXT;
ALTER TABLE public.winter_event ADD COLUMN IF NOT EXISTS notice_until TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';
COMMIT;
