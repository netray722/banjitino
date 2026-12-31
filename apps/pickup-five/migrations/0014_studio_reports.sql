CREATE TABLE IF NOT EXISTS studio_reports (
 game INTEGER NOT NULL,
 night INTEGER NOT NULL,
 revision INTEGER NOT NULL,
 author INTEGER NOT NULL,
 created INTEGER NOT NULL,
 published INTEGER,
 report TEXT NOT NULL,
 scorebook TEXT NOT NULL,
 PRIMARY KEY(game,night,revision)
);
