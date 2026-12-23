-- Apply after 013. These five badges must be unassigned before removal.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM qr_badges WHERE badge_number BETWEEN '251' AND '255' AND tag_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Badges 251-255 are assigned; move them before limiting the range';
  END IF;
END $$;
DELETE FROM qr_badges WHERE badge_number BETWEEN '251' AND '255';
ALTER TABLE qr_badges DROP CONSTRAINT IF EXISTS qr_badges_badge_number_check;
ALTER TABLE qr_badges ADD CONSTRAINT qr_badges_badge_number_check
  CHECK (badge_number ~ '^[0-9]{3}$' AND badge_number BETWEEN '001' AND '250');
