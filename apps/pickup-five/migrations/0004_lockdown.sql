ALTER TABLE court_version ADD COLUMN lockdown INTEGER NOT NULL DEFAULT 1 CHECK (lockdown IN (0, 1));
