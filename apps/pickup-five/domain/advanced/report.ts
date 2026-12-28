import type { League, Line, Night } from '../pickup.types';
import type { LeagueViewer } from '../membership/membership.types';
import { requireRule } from '../scorebook/box-score';
import { DEFAULT_LIMITS } from './advanced.constants';
import type {
  AdvancedReport,
  BoxSample,
  ClutchLog,
  ModelGame,
  PlayerStats,
  TeamResult,
} from './advanced.types';
import { components, efficiency, spread, sum } from './performance';
import { combinations, comparisons } from './combinations';
import { clutchSummary, evidence } from './game-evidence';
import { impacts } from './impact';

function accumulator() {
  return {
    games: 0,
    complete: 0,
    stats: [] as number[][],
    logs: [] as ClutchLog[],
    eff: [] as { team: number[]; eff: number; date: string }[],
    shares: { pts: [0, 0, 0], ast: [0, 0, 0], reb: [0, 0, 0] },
  };
}
function playerRow(id: number, p: ReturnType<typeof accumulator>): PlayerStats {
  const logs = p.logs.filter((l) => l.played);
  const count = (k: keyof Line) => sum(logs.map((l) => l.line[k] ?? 0));
  const share = (k: keyof typeof p.shares) =>
    p.shares[k][1] ? (100 * p.shares[k][0]) / p.shares[k][1] : undefined;
  const values = p.eff.map((g) => g.eff);
  const dates = new Map<string, number[]>();
  for (const g of p.eff) {
    const list = dates.get(g.date) ?? [];
    list.push(g.eff);
    dates.set(g.date, list);
  }
  const trend = [...dates].map(([date, list]) => ({
    date,
    eff: sum(list) / list.length,
    games: list.length,
  }));
  return {
    id,
    games: p.games,
    complete: p.complete,
    boxGames: p.stats.length,
    logs: p.logs,
    trend,
    effGames: values.length,
    consistency: spread(values),
    shareGames: { pts: p.shares.pts[2], ast: p.shares.ast[2], reb: p.shares.reb[2] },
    efficiency: values.length ? sum(values) / values.length : undefined,
    pts: share('pts'),
    ast: share('ast'),
    reb: share('reb'),
    ...clutchSummary(p.logs),
    verifiedGames: p.logs.length,
    assists: p.logs.filter((l) => l.assist).length,
    shooting: count('fga') ? (100 * count('fgm')) / count('fga') : undefined,
    shots: count('fga'),
    steals: count('stl'),
    blocks: count('blk'),
  };
}

export function advancedReport(
  league: League,
  nights: Night[],
  viewer: LeagueViewer,
  personal = false,
  requestedNight = 0,
): AdvancedReport {
  const { subject, can } = viewer;
  const owner = viewer.owner && !personal;
  // A Career report can also happen to contain just one Open Night.
  const open =
    requestedNight > 0 &&
    nights.length === 1 &&
    nights[0].id === requestedNight &&
    nights[0].season === 0;
  const ranked = !open && (owner || (!personal && can('allStats') && can('viewRankings')));
  requireRule(
    viewer.role !== 'public' && (open || ranked || (subject > 0 && can('ownStats'))),
    'Private access not permitted.',
  );
  const names = can('history') && can('lineups');
  const lineupComparisons = ranked || (open && names);
  const groups = combinations();
  const limits = league.advancedMinimums ?? DEFAULT_LIMITS;
  const people = new Map<number, ReturnType<typeof accumulator>>();
  const boxes: BoxSample[] = [];
  const teams: TeamResult[] = [],
    samples: ModelGame[] = [];
  const coverage = [
    ['Results', 'No recorded winner'],
    ['Full fives', 'Substitutions or incomplete teams'],
    ['Scored games', 'Missing final score'],
    ['Complete boxes', 'Unpublished or incomplete'],
    ['Play-by-play', 'Missing, incomplete or conflicting events'],
    ['Adjusted Impact', 'Requires a scored, unchanged 5v5 to 17'],
    ['Position mix', 'Missing preferences or no full five'],
    ['Playstyle mix', 'Missing styles or no full five'],
    ['Scoring runs', 'Missing or inconsistent sequence'],
  ].map(([label, reason]) => ({ label, reason, count: 0 }));
  for (const n of [...nights].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id))
    for (const g of n.games) {
      if (open && !g.published) continue;
      const data = evidence(g, n.free, n.date);
      const { full, all, lines } = data;
      const complete = !!g.published?.complete;
      const fives =
        full.every((team) => team.length === 5) && all.every((team) => team.length === 5);
      const eligible =
        fives &&
        g.score &&
        Math.max(...g.score) >= 17 &&
        Math.min(...g.score) < 17 &&
        Math.max(...g.score) <= 17 + (g.basket ?? 2);
      const position = full.some(
        (team) => team.length === 5 && team.every((id) => g.composition?.[id]?.positions.length),
      );
      const style = full.some(
        (team) => team.length === 5 && team.every((id) => g.composition?.[id]?.playstyle),
      );
      [
        true,
        fives,
        g.score,
        complete,
        data.consistent,
        eligible,
        position,
        style,
        data.teams.length,
      ].forEach((ok, i) => {
        if (ok) coverage[i].count++;
      });
      if (ranked || names) groups.add(g, data);
      if (lineupComparisons) teams.push(...data.teams);
      const scores = new Map<number, number>();
      for (const [i, team] of all.entries()) {
        const totals = (k: keyof Line) => sum(team.map((id) => lines[id][k] ?? NaN));
        const totalsByKey = { pts: totals('pts'), ast: totals('ast'), reb: totals('reb') };
        for (const id of team) {
          const p = people.get(id) ?? accumulator();
          people.set(id, p);
          p.games++;
          const l = lines[id],
            log = data.logs.get(id);
          if (log) p.logs.push(log);
          if (!g.published) continue;
          const eff = efficiency(l);
          if (eff != null) p.eff.push({ eff, team, date: n.date });
          for (const k of ['pts', 'ast', 'reb'] as const)
            if (Number.isFinite(totalsByKey[k])) {
              p.shares[k][0] += l[k]!;
              p.shares[k][1] += totalsByKey[k];
              p.shares[k][2]++;
            }
          if (!complete) continue;
          p.complete++;
          const weights = components(l);
          if (weights && !data.conflict) {
            p.stats.push(weights);
            scores.set(id, sum(weights));
          }
        }
      }
      if (scores.size) boxes.push({ date: n.date, basket: g.basket ?? 2, scores });
      if (eligible && g.score)
        samples.push({
          teams: full,
          margin: g.score[0] - g.score[1],
          meanScore: (g.score[0] + g.score[1]) / 2,
          date: n.date,
          basket: g.basket ?? 2,
          scores,
          id: g.id,
        });
    }
  const { validation, estimates, errors } = impacts(samples, boxes);
  const { boxReady, adjustedReady } = validation;
  if (lineupComparisons && adjustedReady)
    for (const { g, predicted, reliable } of errors)
      if (reliable) groups.residual(g.teams, g.margin - predicted);
  const players: PlayerStats[] = [];
  for (const [id, p] of people) {
    if (!ranked && !open && id !== subject) continue;
    const row = playerRow(id, p);
    const estimate = estimates.get(id);
    if (estimate && (owner || boxReady)) {
      row.impact = {
        ...estimate,
        adjusted: owner || adjustedReady ? estimate.adjusted : undefined,
        offense:
          validation.splitReady && estimate.stable && estimate.varied
            ? estimate.offense
            : undefined,
        defense:
          validation.splitReady && estimate.stable && estimate.varied
            ? estimate.defense
            : undefined,
        components: p.stats.length
          ? p.stats[0].map((_, i) => sum(p.stats.map((s) => s[i])) / p.stats.length)
          : [],
      };
    }
    if (!can('history') && !owner) row.logs = [];
    players.push(row);
  }
  const records = groups.finish();
  const highlights = records
    .filter(
      (g) =>
        g.ids.includes(subject) &&
        g.games >= (g.ids.length <= 3 ? limits.small : limits.large) &&
        g.wins * 2 > g.games,
    )
    .sort((a, b) => b.wins / b.games - a.wins / a.games || b.games - a.games)
    .slice(0, 3);
  return {
    ranked,
    ...(open ? { openNight: requestedNight } : {}),
    lineupComparisons,
    players,
    groups: lineupComparisons ? records : names ? highlights : [],
    limits,
    teams,
    mixes: lineupComparisons ? [...groups.mixes.values()] : [],
    comparisons: lineupComparisons
      ? comparisons(new Map([...people].map(([id, p]) => [id, p.eff])))
      : [],
    boxReady,
    adjustedReady,
    ...(owner
      ? { games: coverage[0].count, coverage, validation, experimental: !adjustedReady }
      : {}),
  };
}
