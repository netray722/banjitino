CREATE TABLE cover (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  message TEXT NOT NULL
);

INSERT INTO cover (id, message)
VALUES (1, 'I’m making room for new projects and apps. Check back soon.');
