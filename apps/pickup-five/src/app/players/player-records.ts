import type { BoardRow, Key } from '../../../domain/pickup.types';
import { mean, production } from '../../../domain/leaders/standings';
import { LABELS } from '../../../domain/pickup.constants';
export function records(r: BoardRow) {
  const keys: Key[] = ['pts', 'reb', 'ast', 'stl', 'blk', 'tpm'];
  let streak = 0,
    longest = 0;
  for (const g of r.games) {
    streak = g.won ? streak + 1 : 0;
    longest = Math.max(longest, streak);
  }
  const best = (v: (number | undefined)[]) =>
    v.some((n) => n != null) ? Math.max(...v.filter((n) => n != null)) : undefined;
  return [
    ...keys.map((k) => ({ title: LABELS[k], value: best(r.games.map((g) => g.stats[k])) })),
    {
      title: 'Performance',
      value: best(r.games.filter((g) => g.complete).map((g) => production(g.stats))),
    },
    { title: 'Win streak', value: longest },
  ];
}
export function chemistry(row: BoardRow, group: 'teammates' | 'rivals') {
  return [...new Set(row.games.flatMap((g) => g[group]))]
    .map((id) => {
      const games = row.games.filter((g) => g[group].includes(id));
      return {
        id,
        gp: games.length,
        win: games.filter((g) => g.won).length / games.length,
        margin: mean(games.map((g) => g.margin).filter((v) => v != null)),
      };
    })
    .sort((a, b) => (a.gp >= 5 && b.gp >= 5 ? b.win - a.win || b.gp - a.gp : b.gp - a.gp));
}
