-- Old Pages deployments look up court_sessions before every league request.
-- Remove that lookup path even after lockdown ends. Current clients use member_sessions.
ALTER TABLE court_sessions RENAME TO retired_court_sessions;
