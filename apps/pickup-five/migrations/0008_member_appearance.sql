-- NULL represents the branded default. D1 records this migration once.
-- No legacy ID is reused as a new preset key.
ALTER TABLE members ADD COLUMN appearance TEXT CHECK (appearance IS NULL OR json_valid(appearance));
UPDATE members SET avatar=NULL WHERE avatar IS NOT NULL AND appearance IS NULL;
