-- Run after 021. Volunteer meal and resource issues are stored separately from participant transactions.
-- Unassigned volunteer cards can still be logged by card code; names appear after the card is assigned.
BEGIN;

CREATE TABLE IF NOT EXISTS volunteer_resource_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_code TEXT NOT NULL REFERENCES volunteer_qr_cards(card_code),
  resource_id UUID NOT NULL REFERENCES resources(id),
  scanner_id UUID NOT NULL REFERENCES volunteers(id),
  action TEXT NOT NULL CHECK (action IN ('claim','return')),
  request_id UUID NOT NULL UNIQUE,
  event_id UUID REFERENCES events(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS volunteer_resource_logs_card_resource_idx
  ON volunteer_resource_logs(card_code, resource_id, created_at DESC);
CREATE INDEX IF NOT EXISTS volunteer_resource_logs_resource_idx
  ON volunteer_resource_logs(resource_id, created_at DESC);
CREATE INDEX IF NOT EXISTS volunteer_resource_logs_event_idx
  ON volunteer_resource_logs(event_id, resource_id);

ALTER TABLE volunteer_resource_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON volunteer_resource_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON volunteer_resource_logs TO service_role;

COMMIT;
