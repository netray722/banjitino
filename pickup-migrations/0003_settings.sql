ALTER TABLE organizers ADD COLUMN role TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE court_version ADD COLUMN roles TEXT;
CREATE TABLE court_activity (
  id INTEGER PRIMARY KEY,
  actor TEXT NOT NULL,
  summary TEXT NOT NULL,
  time INTEGER NOT NULL
);
