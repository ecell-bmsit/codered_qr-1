-- Player handles are generated from the participant name as first_middle_last.
ALTER TABLE participants
  ALTER COLUMN username TYPE VARCHAR(80);
