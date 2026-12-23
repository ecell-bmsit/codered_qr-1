-- Apply after 014. Existing assignments remain attached to their badge rows.
ALTER TABLE qr_badges DROP CONSTRAINT IF EXISTS qr_badges_badge_number_check;
UPDATE qr_badges SET badge_number = 'CR26' || badge_number
WHERE badge_number ~ '^[0-9]{3}$';
ALTER TABLE qr_badges ADD CONSTRAINT qr_badges_badge_number_check
  CHECK (badge_number ~ '^CR26(00[1-9]|0[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|250)$');
