BEGIN;
ALTER TABLE public.participants
  ADD COLUMN IF NOT EXISTS village_theme text NOT NULL DEFAULT 'default'
  CHECK (village_theme IN ('dune','doom','default'));

-- Enforce the first completed player card even for concurrent writes.
CREATE OR REPLACE FUNCTION public.lock_village_theme() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.onboarding_completed IS TRUE AND
     (NEW.village_theme IS DISTINCT FROM OLD.village_theme OR NEW.onboarding_completed IS NOT TRUE)
  THEN
    RAISE EXCEPTION 'Village selection is permanent' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS lock_village_theme ON public.participants;
CREATE TRIGGER lock_village_theme BEFORE UPDATE OF village_theme, onboarding_completed
  ON public.participants FOR EACH ROW EXECUTE FUNCTION public.lock_village_theme();
NOTIFY pgrst, 'reload schema';
COMMIT;
