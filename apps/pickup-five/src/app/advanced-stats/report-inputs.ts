import { DEFAULT_LIMITS } from '../../../domain/advanced/advanced.constants';
import type { Snapshot } from '../../../domain/pickup.types';

// The activity log advances the league revision even for a read. Compare the
// selected results instead, including personal lines when sheets are private.
export function reportInputs(snapshot: Snapshot, night: number, season: number) {
  const { league, membership } = snapshot;
  const { box, adjusted, clutch, small, large } = league.advancedMinimums ?? DEFAULT_LIMITS;
  const limits = [box, adjusted, clutch, small, large];
  // Published Open Night changes already invalidate and reload the shared report.
  if (night && league.nights.some((n) => n.id === night && n.season === 0))
    return JSON.stringify(limits);

  const nights = league.nights
    .filter((n) => (!night || n.id === night) && (!season || n.season === season))
    .filter((n) => n.games.length)
    .map((n) => [
      n.id,
      n.date,
      n.free,
      n.games.map(({ draft, recordingStatus, name, ...result }) => result),
    ]);
  const personal = membership?.games
    .filter((g) => (!night || g.night === night) && (!season || g.season === season))
    .map(({ pending, ...result }) => result);
  return JSON.stringify([limits, nights, personal]);
}
