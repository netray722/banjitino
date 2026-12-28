import type { Night } from '../../../domain/pickup.types';

// Report reads, check-ins and live court activity also advance the league revision.
// Refresh only when the selected night's published results change.
export function openNightResults(night?: Night) {
  if (night?.season !== 0) return;
  return JSON.stringify([
    night.id,
    night.date,
    night.free,
    night.games
      .filter((g) => g.published || g.sharedBox)
      .map((g) => [g.id, g.score, g.winner, g.basket, g.published ?? g.sharedBox]),
  ]);
}
