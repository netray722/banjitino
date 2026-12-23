-- Account-owned grants and selections. Never store these on the shared roster.
ALTER TABLE members ADD COLUMN card_rewards TEXT NOT NULL DEFAULT '{}'
  CHECK(json_valid(card_rewards));
