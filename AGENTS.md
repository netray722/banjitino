## Git workflow

- Use native `git` commands for repository status, diffs, staging, commits, and pushes.
- Do not require or use GitHub CLI (`gh`) for Git operations.
- Do not push code changes directly to `main`.
- For each new code change, create a branch named `{type}/{simple-description}` before committing or pushing, such as `fix/nba-score-refresh` or `feature/world-cup-filters`.
- Stage only files that belong to the requested change; preserve unrelated worktree changes.

## Workspace rules

- Read [App architecture](docs/architecture/apps.md) before changing workspace layout or routing. Use npm workspaces and one root lockfile. Run commands from the repository root.
- Keep each app’s frontend, server, data migrations, tests and domain documentation in its own workspace. Do not import another app’s source. Extract a shared package only when two apps need it.
- Keep Pages entry points in `functions/` thin. Assemble app outputs through `scripts/assemble-site.mjs`. Preserve public paths, binding names and migration histories.
- Run the affected workspace’s tests during development. Verify the whole site with `npm run build` and `npm test` before handoff. See [deployment checks](docs/guides/deployment.md).

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues for `netray722/banjitino`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default five-role triage vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Read the instructions and domain docs for the app being changed. See `docs/agents/domain.md`.
