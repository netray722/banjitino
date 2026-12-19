# Pickup Five design preview

The production build publishes the demo at `/pickup-five-preview/` and its phone view at `/pickup-five-preview/?mobile`. This separate path keeps both views outside the live app's `/pickup-five/` service worker scope.

Run `npm run preview:pickup` and open `dist/Pickup-Five.html` in a browser. Add `?mobile` to the URL to review the phone layout on a desktop. The preview has its own Angular entry point and uses bundled fonts. It makes no requests to the league API.

## Review the prototype

1. On Court, use **Score game**. White starts at 12. Tap +2 twice and +3 once. Confirm the 19–9 win and check History. Reload and try a 17–16 finish.
2. Choose **Check in → Register player**. Choose a free number or leave it blank. Try registering with or without joining the queue.
3. Select a player to see the profile, sample stats and ten-game chart. **That's me** identifies a profile on this device and grants no permissions.
4. Try **Game actions → Game setup → Advanced** to record plays by player. Switching modes restarts the sample game. After a confirmed result, review or swap players and try Quick mode.
5. Use the sun or moon for a theme change. Settings includes the system theme, text size, spacing, motion and vibration preferences.

Reloading restores the sample players, scores and lineups. Appearance preferences and identification of a sample player stay on the device. Statistics and standings are illustrative. The demo has no shared storage, permissions enforcement, publication workflow or offline reconciliation.

## Implementation after design review

1. **Theme and navigation** — Apply the charcoal and orange palette, high-contrast light theme, live indicators, bottom navigation, touch targets and safe areas. Carry device preferences into the app shell and refresh install icons and update handling.
2. **Court and players** — Connect the queue and side-by-side rosters to real attendance. Preserve role-based profile management in Settings. Include jersey availability, check-in, checkout, player identity, statistics grouped for phones, sortable desktop tables, comparison, leaders and MVPs. Keep missing statistics distinct from zero.
3. **Game flow** — Review lineup changes, balance and rotation. Offer Quick winner entry with optional scores, Live team scoring and Advanced player tracking. Default to 2s and 3s with free throws off. The first team to reach or pass 17 wins immediately, including by one point. Preserve the full score. Configure rules before play and lock them at tipoff. Support early finishes and confirmation.
4. **Live operations** — Add event review and corrections with audit history, offline recovery, deduplication, device takeover and organizer conflict resolution. Allow owner takeover immediately and another authorized scorer after 60 seconds offline. Require sync before finalization. Keep unofficial live stats separate from published standings. Finish the courtside display and wake lock behavior.
