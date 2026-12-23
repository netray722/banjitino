# Adding an app

Follow the [workspace layout](../architecture/apps.md#repository-layout). Keep it manual until repeated additions show which steps would benefit from a generator.

The example uses a hypothetical `garden` app at `/garden/`. Substitute the real name throughout.

1. **Choose a path and an owner.** Check existing routes, redirects, assets and API paths for collisions. Confirm the app can safely share the [site's browser origin](../architecture/apps.md#public-urls). Decide which data and permissions belong to it.
2. **Create the workspace.** Add `apps/garden/package.json` with the name `garden`, mark it private and declare its dependencies and `dev`, `build` and `test` scripts. Verify the root workspace configuration includes it. Run `npm install` from the root and include the updated lockfile. Keep framework configuration, assets, tests and documentation in the app. Never import another app's source.
3. **Connect the app to the site.** Configure the public base path and register the build output in [site assembly](../../scripts/assemble-site.mjs). If the app has a backend, add a root Pages route that delegates to the app's server. If it stores data, give it a dedicated binding and migration directory. Configure local and production resources separately. Keep previews away from production data.
4. **Verify both modes.** Run `npm run dev -w garden`, `npm run build -w garden` and `npm test -w garden`. Run the [site checks](deployment.md#pull-request-checks) and `npm start`. Visit the app directly, refresh a deep link and check its assets. Verify that the homepage and Pickup Five still work. Check that any service worker stays within the app's path.
5. **Make the app discoverable.** Add its URL and guide to the root README. Document local setup, commands, required configuration names, data ownership and recovery in the app. Add app-specific agent instructions and document domain terms and decisions where relevant.
