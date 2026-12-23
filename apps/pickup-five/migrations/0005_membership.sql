-- Keep league snapshots intact. Quarantine legacy assignments without retaining login digests.
CREATE TABLE prior_assignments AS SELECT player, role FROM organizers;
CREATE TABLE prior_roles AS SELECT roles FROM court_version;
DELETE FROM organizers;
DELETE FROM court_sessions;
UPDATE court_version SET roles=NULL, revision=revision+1, lockdown=1;

CREATE TABLE members (
  player INTEGER PRIMARY KEY CHECK(player > 0),
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  google TEXT UNIQUE,
  password TEXT,
  status TEXT NOT NULL CHECK(status IN ('pending','claimed','suspended')),
  role TEXT NOT NULL DEFAULT 'player',
  temporary TEXT, until_ms INTEGER, night INTEGER, season INTEGER
);
CREATE UNIQUE INDEX sole_owner ON members(role) WHERE role='owner';

CREATE TABLE member_sessions (
  token TEXT PRIMARY KEY, player INTEGER NOT NULL,
  expires INTEGER NOT NULL, elevated INTEGER NOT NULL DEFAULT 0, kiosk INTEGER
);
CREATE INDEX sessions_by_player ON member_sessions(player);
CREATE TABLE invitations (
  player INTEGER PRIMARY KEY, digest TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL
);
CREATE TABLE verification (
  address TEXT PRIMARY KEY, digest TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL, recipient TEXT NOT NULL
);
CREATE TABLE unclaimed_history (player INTEGER PRIMARY KEY);
CREATE TABLE member_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, player INTEGER NOT NULL,
  details TEXT NOT NULL, decision TEXT, reason TEXT, reviewer INTEGER
);
CREATE TABLE photo_uploads (
  photo TEXT PRIMARY KEY, actor INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE photo_removals (photo TEXT PRIMARY KEY);
CREATE TABLE code_delivery (day TEXT PRIMARY KEY, sent INTEGER NOT NULL);
