-- Permanent printed badge numbers. Assignment is separate from participant IDs.
CREATE TABLE IF NOT EXISTS qr_badges (
  badge_number TEXT PRIMARY KEY CHECK (badge_number ~ '^[0-9]{3}$' AND badge_number BETWEEN '001' AND '255'),
  tag_id UUID UNIQUE REFERENCES participant_tags(id) ON DELETE RESTRICT,
  assigned_at TIMESTAMPTZ,
  assigned_by UUID,
  CHECK ((tag_id IS NULL) = (assigned_at IS NULL))
);
ALTER TABLE qr_badges ENABLE ROW LEVEL SECURITY;
INSERT INTO qr_badges(badge_number)
SELECT lpad(n::text,3,'0') FROM generate_series(1,255) n
ON CONFLICT DO NOTHING;
