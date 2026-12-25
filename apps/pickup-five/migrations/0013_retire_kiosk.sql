-- A shared device must never inherit the operator's personal session.
DELETE FROM member_sessions WHERE kiosk IS NOT NULL;
ALTER TABLE member_sessions DROP COLUMN kiosk;

UPDATE court_version SET
  roles = (
    SELECT json_group_array(json(value)) FROM json_each(roles)
    WHERE json_extract(value, '$.id') <> 'kiosk'
  ),
  revision = revision + 1
WHERE roles IS NOT NULL;

-- The new session lookup requires this migration, even on an out-of-order deployment.
CREATE VIEW member_session_access AS
SELECT s.token, s.expires, s.player, s.elevated,
       m.status, m.role, m.temporary, m.until_ms, m.night, m.season
FROM member_sessions s LEFT JOIN members m ON s.player = m.player;
