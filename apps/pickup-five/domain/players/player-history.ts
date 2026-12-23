import type { League, Game } from '../pickup.types';
import { deletedGames } from '../history/history-records';
import { participants } from '../scorebook/box-score';
export function gameIncludes(g: Game, id: number) {
  return (
    participants(g.teams, g.changes).flat().includes(id) ||
    [g.roster, g.draft?.roster, g.published?.roster].some(
      (r) => r && [...r.starters.flat(), ...r.subs.flat()].includes(id),
    ) ||
    [g.draft, g.published].some((s) => s?.events.some((e) => e.kind === 'sub' && e.other === id))
  );
}
export function hasGameHistory(l: League, id: number) {
  return (
    l.nights.some((n) => n.games.some((g) => gameIncludes(g, id))) ||
    !!l.trash?.some((t) => deletedGames(t).some((g) => gameIncludes(g, id))) ||
    l.seasons.some((s) => s.archive?.some((row) => row.id === id && row.gp > 0))
  );
}
