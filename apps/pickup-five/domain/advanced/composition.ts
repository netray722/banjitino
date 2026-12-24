import { deletedGames } from '../history/history-records';
import type { League } from '../pickup.types';

export function forgetPlaystyle(league: League, id: number) {
  const games = league.nights
    .flatMap((n) => n.games)
    .concat((league.trash ?? []).flatMap(deletedGames));
  for (const game of games) if (game.composition?.[id]) delete game.composition[id].playstyle;
}
