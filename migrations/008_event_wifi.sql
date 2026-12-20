-- A single shared event network. The backend checks the signed-in user's role.
BEGIN;
CREATE TABLE IF NOT EXISTS public.event_wifi (
  id smallint PRIMARY KEY CHECK (id = 1),
  ssid text NOT NULL CHECK (octet_length(ssid) BETWEEN 1 AND 32),
  password text NOT NULL CHECK (char_length(password) BETWEEN 1 AND 64)
);
ALTER TABLE public.event_wifi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_wifi FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.event_wifi TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
