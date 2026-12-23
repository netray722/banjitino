-- Preserve outstanding links, recipient restrictions and expiration times.
ALTER TABLE invitations ADD COLUMN role TEXT NOT NULL DEFAULT 'player'
  CHECK (role NOT IN ('owner', 'public', 'kiosk'));
