ALTER TABLE members ADD COLUMN card_nights INTEGER NOT NULL DEFAULT 0;
ALTER TABLE members ADD COLUMN free_throw TEXT CHECK(free_throw IS NULL OR json_valid(free_throw));
ALTER TABLE members ADD COLUMN reactions_enabled INTEGER NOT NULL DEFAULT 1;
-- Keep the latest interaction and a lifetime count per pair.
CREATE TABLE card_reactions (
 recipient INTEGER NOT NULL REFERENCES members(player) ON DELETE CASCADE,
 sender INTEGER NOT NULL REFERENCES members(player) ON DELETE CASCADE,
 kind TEXT NOT NULL, sent INTEGER NOT NULL, total INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(recipient,sender), CHECK(recipient<>sender)
);
CREATE INDEX card_sender ON card_reactions(sender);
