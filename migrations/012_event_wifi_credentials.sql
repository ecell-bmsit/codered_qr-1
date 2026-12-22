-- Set the shared event Wi-Fi credentials.
INSERT INTO public.event_wifi (id, ssid, password)
VALUES (1, 'CODE-RED-26', 'codered26')
ON CONFLICT (id) DO UPDATE SET ssid = EXCLUDED.ssid, password = EXCLUDED.password;
