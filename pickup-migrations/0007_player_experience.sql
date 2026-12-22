-- Invalidate sessions created before automatic role activation.
DELETE FROM member_sessions;
ALTER TABLE invitations ADD COLUMN recipient TEXT;
ALTER TABLE members ADD COLUMN avatar INTEGER CHECK(avatar BETWEEN 1 AND 40);
UPDATE members SET avatar=1+abs(random()%40);
-- Only first claims with a recorded verification and an active roster match qualify.
-- Operators can mark disputes in unclaimed_history before running this migration.
CREATE TABLE initial_claim_upgrades AS
SELECT player FROM members WHERE status='pending' AND role='player' AND temporary IS NULL
AND player NOT IN (SELECT player FROM unclaimed_history)
AND EXISTS(SELECT 1 FROM court_activity WHERE summary='Requested claim for player ' || members.player)
AND player IN (
 SELECT json_extract(value,'$.id') FROM json_each(
 (SELECT group_concat(CAST(body AS TEXT),'') FROM (SELECT body FROM court_parts ORDER BY part)), '$.players')
 WHERE coalesce(json_extract(value,'$.archived'),0)=0
);
UPDATE members SET status='claimed' WHERE player IN (SELECT player FROM initial_claim_upgrades);
UPDATE court_version SET roles=(SELECT json_group_array(json(CASE WHEN json_extract(value,'$.id')='player' AND json_extract(value,'$.permissions') LIKE '%"history"%' AND json_extract(value,'$.permissions') NOT LIKE '%"lineups"%' THEN json_insert(value,'$.permissions[#]','lineups') ELSE value END)) FROM json_each(roles)) WHERE roles IS NOT NULL;
UPDATE court_version SET revision=revision+1;
INSERT INTO court_activity(id,actor,summary,time)
SELECT revision,'Migration','Verified first claims upgraded: ' || coalesce((SELECT group_concat(player) FROM initial_claim_upgrades),'none'),unixepoch()*1000 FROM court_version;
DROP TABLE initial_claim_upgrades;
