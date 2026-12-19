import type { League } from '../pickup.types';
import { participants } from '../scorebook/box-score';
export function hasGameHistory(l: League, id: number) {
  return (
    l.nights.some((n) =>
      n.games.some((g) =>
        [g.changes, g.draft?.events, g.published?.events].some(
          (events) => events && participants(g.teams, events).flat().includes(id),
        ),
      ),
    ) || l.seasons.some((s) => s.archive?.some((row) => row.id === id && row.gp > 0))
  );
}
