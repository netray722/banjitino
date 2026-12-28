import { KEYS, WEIGHTS, MVP_MINIMUMS } from '../pickup.constants';
import type {
  AbilityRating,
  AbilityReport,
  Appearance,
  BoardRow,
  League,
  Line,
  Night,
  Side,
} from '../pickup.types';
import { box } from '../scorebook/box-score';

export const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined;
export function ratio(a?: number, b?: number) {
  return a != null && b ? a / b : undefined;
}
export function production(s: Line) {
  return (
    s.pts! +
    1.2 * s.reb! +
    1.5 * s.ast! +
    2 * s.stl! +
    2 * s.blk! -
    1.5 * s.tov! -
    0.5 * (s.fga! - s.fgm! + s.fta! - s.ftm!)
  );
}
export function appearances(nights: Night[]) {
  const rows: Appearance[] = [];
  for (const n of [...nights].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id))
    for (const g of n.games) {
      const shared = n.season === 0 ? g.sharedBox : undefined;
      const { lines, all } = shared ?? box(g, g.published, n.free);
      all.forEach((team, index) =>
        team.forEach((id) =>
          rows.push({
            id,
            night: n.id,
            game: g.id,
            side: index as Side,
            won: index === g.winner,
            stats: shared || g.published ? lines[id] : {},
            complete: !!(shared ?? g.published)?.complete,
            teammates: team.filter((p) => p !== id),
            rivals: all[1 - index],
            margin: g.score ? g.score[index] - g.score[1 - index] : undefined,
          }),
        ),
      );
    }
  return rows;
}
export function percentile(n: number | null, values: (number | null)[]) {
  const valid = values.filter((v) => v != null);
  if (n === null || valid.length <= 1) return 50;
  const below = valid.filter((v) => v < n).length,
    tied = valid.filter((v) => v === n).length;
  return (
    (100 * (below + Math.max(0, tied - 1) / 2)) /
    (valid.includes(n) ? valid.length - 1 : valid.length)
  );
}
function summarize(
  id: number,
  games: Appearance[],
  attendance: number,
  limits: typeof MVP_MINIMUMS,
): BoardRow {
  const totals: Line = {},
    averages: Line = {},
    coverage: Line = {};
  const data = games.map((g) => g.stats);
  for (const k of KEYS) {
    const values = data.map((l) => l[k]).filter((v) => v != null);
    if (values.length) {
      totals[k] = values.reduce((a, b) => a + b, 0);
      averages[k] = mean(values);
      coverage[k] = values.length;
    }
  }
  const complete = games.filter((g) => g.complete).map((g) => g.stats);
  const wins = games.filter((g) => g.won).length;
  const fraction = (a: (s: Line) => number, b: (s: Line) => number, lines = data) => {
    const match = lines.filter((l) => Number.isFinite(a(l)) && Number.isFinite(b(l)));
    return ratio(
      match.reduce((t, l) => t + a(l), 0),
      match.reduce((t, l) => t + b(l), 0),
    );
  };
  const effective = (l: Line) => l.fgm! + 0.5 * l.tpm!;
  const doubles = data.map(
    (l) => [l.pts, l.reb, l.ast, l.stl, l.blk].filter((v) => v != null && v >= 10).length,
  );
  const avg = (fn: (s: Line) => number) => mean(data.map(fn).filter(Number.isFinite));
  const advanced: BoardRow['advanced'] = {
    'FG%': fraction(
      (l) => l.fgm!,
      (l) => l.fga!,
    ),
    '3P%': fraction(
      (l) => l.tpm!,
      (l) => l.tpa!,
    ),
    'FT%': fraction(
      (l) => l.ftm!,
      (l) => l.fta!,
    ),
    'eFG%': fraction(effective, (l) => l.fga!),
    '2P%': fraction(
      (l) => l.fgm! - l.tpm!,
      (l) => l.fga! - l.tpa!,
    ),
    'TS%': fraction(
      (l) => l.pts!,
      (l) => 2 * (l.fga! + 0.44 * l.fta!),
    ),
    'AST/TO': fraction(
      (l) => l.ast!,
      (l) => l.tov!,
    ),
    STOCKS: avg((l) => l.stl! + l.blk!),
    PRA: avg((l) => l.pts! + l.reb! + l.ast!),
    PPS: fraction(
      (l) => l.pts!,
      (l) => l.fga!,
    ),
    EFF: avg(
      (l) =>
        l.pts! + l.reb! + l.ast! + l.stl! + l.blk! - l.tov! - l.fga! + l.fgm! - l.fta! + l.ftm!,
    ),
    DD: doubles.filter((n) => n >= 2).length,
    TD: doubles.filter((n) => n >= 3).length,
    'EFF games': data.filter((l) =>
      [l.pts, l.reb, l.ast, l.stl, l.blk, l.tov, l.fga, l.fgm, l.fta, l.ftm].every(
        (n) => n != null,
      ),
    ).length,
    'FT attempts': data.reduce((n, l) => n + (l.ftm == null ? 0 : (l.fta ?? 0)), 0),
    'FG attempts': data.reduce((n, l) => n + (l.fgm == null ? 0 : (l.fga ?? 0)), 0),
    '3P attempts': data.reduce((n, l) => n + (l.tpm == null ? 0 : (l.tpa ?? 0)), 0),
  };
  return {
    id,
    gp: games.length,
    wins,
    attendance,
    totals,
    averages,
    coverage,
    advanced,
    games,
    complete: complete.length,
    raw: [
      mean(complete.map(production)) ?? null,
      (wins + 5) / (games.length + 10),
      fraction(effective, (l) => l.fga!, complete) ?? null,
      averages.pm ?? null,
      0,
    ],
    eligible:
      complete.length >= limits.games &&
      attendance >= limits.attendance / 100 &&
      complete.length * 100 >= games.length * limits.coverage,
    percentiles: [],
    weights: [],
    rank: 0,
    movement: 0,
    mvp: 0,
  };
}
export function mvpScore(percentiles: number[], weights: number[]) {
  return percentiles.reduce((s, v, i) => s + (v * weights[i]) / 100, 0);
}
export function statisticsRows(nights: Night[], limits = MVP_MINIMUMS) {
  const games = appearances(nights);
  const closed = nights.filter((n) => n.closed);
  return [...new Set(games.map((g) => g.id))].map((id) =>
    summarize(
      id,
      games.filter((g) => g.id === id),
      closed.filter((n) => n.attendance.includes(id)).length / (closed.length || 1),
      limits,
    ),
  );
}
export function board(nights: Night[], previous: number[] = [], limits = MVP_MINIMUMS) {
  const rows = statisticsRows(nights, limits);
  const eligible = rows.filter((r) => r.eligible);
  const pool = eligible.length ? eligible : rows;
  for (const r of rows)
    r.raw[4] =
      (100 * r.attendance +
        percentile(
          r.gp,
          pool.map((p) => p.gp),
        )) /
      2;
  const weights = WEIGHTS.map((w, i) => (pool.some((r) => r.raw[i] != null) ? w : 0));
  for (const r of rows) {
    r.weights = weights.map((w) => (100 * w) / weights.reduce((a, b) => a + b));
    r.percentiles = r.raw.map((v, i) =>
      percentile(
        v,
        pool.map((p) => p.raw[i]),
      ),
    );
    r.mvp = mvpScore(r.percentiles, r.weights);
  }
  rows.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.mvp - a.mvp);
  rows.forEach((r, i) => {
    r.rank = rows.findIndex((p) => p.eligible === r.eligible && p.mvp === r.mvp) + 1;
    r.movement = previous.includes(r.id) ? previous.indexOf(r.id) - i : 0;
  });
  return rows;
}
export function performanceShare(games: number) {
  return Math.min(games / 10, 1);
}
export function initialAbility(rating = 3) {
  return (rating - 1) * 25;
}
export function blend(initial: number, calculated: number, games: number) {
  return initial + (calculated - initial) * performanceShare(games);
}
export function ratings(league: League) {
  const rows = board(league.nights);
  const recent = rows.map(
    (r) =>
      mean(
        r.games
          .slice(-10)
          .filter((g) => g.complete)
          .map((g) => production(g.stats)),
      ) ?? null,
  );
  const map: Record<number, AbilityRating> = {};
  for (const p of league.players) {
    const initial = initialAbility(p.rating);
    const i = rows.findIndex((r) => r.id === p.id);
    const r = rows[i];
    if (!r) {
      map[p.id] = { ability: initial, form: 50, gp: 0, complete: 0, calculated: 0, components: [] };
      continue;
    }
    const adjusted = (v: number | null, values: (number | null)[], n: number) =>
      v == null ? null : 50 + ((percentile(v, values) - 50) * n) / (n + 10);
    const form = adjusted(recent[i], recent, r.games.slice(-10).filter((g) => g.complete).length);
    const scores = [
      adjusted(
        r.raw[0],
        rows.map((x) => x.raw[0]),
        r.complete,
      ),
      100 * r.raw[1]!,
      form,
      adjusted(
        r.raw[3],
        rows.map((x) => x.raw[3]),
        r.coverage.pm ?? 0,
      ),
    ];
    const weights = [35, 30, 20, 15].map((w, j) => (scores[j] == null ? 0 : w));
    const total = weights.reduce((a, b) => a + b);
    const calculated = scores.reduce<number>((s, v, j) => s + (v ?? 0) * weights[j], 0) / total;
    map[p.id] = {
      ability: blend(initial, calculated, r.gp),
      form: form ?? 50,
      gp: r.gp,
      complete: r.complete,
      calculated,
      components: scores.map((score, j) => ({
        score,
        points: (((score ?? 0) * weights[j]) / total) * performanceShare(r.gp),
      })),
    };
  }
  return map;
}
export function abilityReport(league: League): AbilityReport {
  // Archived players still contribute historical comparisons, but have no active roster row.
  const all = ratings(league);
  for (const player of league.players) if (player.archived) delete all[player.id];
  return {
    ratings: all,
    checkedIn: league.nights.find((n) => !n.closed)?.spots.map((spot) => spot.id) ?? [],
  };
}
export function seasonBoard(league: League, id: number) {
  return board(
    league.nights.filter((n) => id > 0 && n.season === id),
    league.previous[id],
    league.mvpMinimums,
  );
}
