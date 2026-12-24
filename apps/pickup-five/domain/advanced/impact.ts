import type { BoxSample, ModelGame, Estimate, Validation } from './advanced.types';
import { sum } from './performance';

// Each observation is one full game. Fit the conversion from raw production
// to points separately by scoring format, then shrink the lineup fit toward it.
function fit(games: ModelGame[], boxes: BoxSample[]) {
  const values = new Map<number, number[]>(),
    contexts = new Map<number, Set<number>>(),
    opponents = new Map<number, Set<number>>();
  const totals = [0, 0, 0],
    counts = [0, 0, 0],
    cross = [0, 0, 0],
    squares = [0, 0, 0];
  const index = new Map<number, number[]>();
  // Complete box scores support the prior even when a substitution makes
  // the team's final margin unsuitable for the lineup regression.
  for (const { scores, basket } of boxes)
    for (const [id, score] of scores) {
      totals[basket] += score;
      counts[basket]++;
      const stats = values.get(id) ?? [0, 0, 0, 0, 0];
      stats[basket] += score;
      stats[basket + 2]++;
      values.set(id, stats);
    }
  for (const [n, g] of games.entries()) {
    let diff = 0;
    for (const [i, side] of g.teams.entries())
      for (const id of side) {
        const entries = index.get(id) ?? [];
        entries.push((n + 1) * (i ? -1 : 1));
        index.set(id, entries);
        const fixed = contexts.get(id) ?? new Set(side);
        for (const teammate of fixed) if (!side.includes(teammate)) fixed.delete(teammate);
        contexts.set(id, fixed);
        const against = opponents.get(id) ?? new Set<number>();
        for (const rival of g.teams[1 - i]) against.add(rival);
        opponents.set(id, against);
        const score = g.scores.get(id);
        if (score == null) continue;
        diff += i ? -score : score;
      }
    if (g.scores.size === 10) {
      cross[g.basket] += g.margin * diff;
      squares[g.basket] += diff * diff;
    }
  }
  const estimates = new Map<number, Estimate>();
  const prior = new Map<number, number>();
  for (const id of new Set([...index.keys(), ...values.keys()])) {
    const entries = index.get(id) ?? [];
    let total = 0,
      count = 0;
    for (const b of [1, 2]) {
      const v = values.get(id);
      if (!v?.[b + 2] || !squares[b] || cross[b] <= 0) continue;
      total += ((v[b] - (v[b + 2] * totals[b]) / counts[b]) * cross[b]) / squares[b];
      count += v[b + 2];
    }
    const box = count ? total / count : undefined;
    prior.set(id, box ?? 0);
    estimates.set(id, {
      box,
      adjusted: entries.length ? (box ?? 0) : undefined,
      games: entries.length,
      boxGames: count,
      varied: contexts.get(id)?.size === 1 && opponents.get(id)!.size > 5,
      stable: false,
      components: [],
    });
  }
  // Coordinate descent on squared margin error + 12 * squared departures
  // from the prior. Keep residuals so each sweep is linear in appearances.
  const residual = games.map((g) => g.margin - predict(g, estimates, 'adjusted')!);
  for (let pass = 0; pass < 30; pass++) {
    let change = 0;
    for (const [id, entries] of index) {
      const e = estimates.get(id)!;
      let gradient = 12 * (prior.get(id)! - e.adjusted!);
      for (const entry of entries) gradient += Math.sign(entry) * residual[Math.abs(entry) - 1];
      const delta = gradient / (entries.length + 12);
      e.adjusted! += delta;
      change = Math.max(change, Math.abs(delta));
      for (const entry of entries) residual[Math.abs(entry) - 1] -= Math.sign(entry) * delta;
    }
    if (change < 0.0001) break;
  }
  // Margin alone cannot distinguish offense from defense. Separately fit
  // each player's effect on the mean of the two teams' scores, regardless
  // of side. A positive shift raises offense and reduces points prevented.
  const centers = [0, 0, 0],
    frequencies = [0, 0, 0];
  for (const g of games) {
    centers[g.basket] += g.meanScore;
    frequencies[g.basket]++;
  }
  for (const b of [1, 2]) centers[b] /= Math.max(1, frequencies[b]);
  const offsets = games.map((g) => g.meanScore - centers[g.basket]);
  const shifts = new Map<number, number>();
  for (let pass = 0; pass < 20; pass++) {
    let change = 0;
    for (const [id, entries] of index) {
      const shift = shifts.get(id) ?? 0;
      let gradient = -20 * shift;
      for (const entry of entries) gradient += offsets[Math.abs(entry) - 1];
      const delta = gradient / (entries.length + 20);
      shifts.set(id, shift + delta);
      change = Math.max(change, Math.abs(delta));
      for (const entry of entries) offsets[Math.abs(entry) - 1] -= delta;
    }
    if (change < 0.0001) break;
  }
  for (const [id, e] of estimates) {
    if (!e.games) continue;
    e.offense = e.adjusted! / 2 + shifts.get(id)!;
    e.defense = e.adjusted! / 2 - shifts.get(id)!;
  }
  return { estimates, centers };
}

function predict(g: ModelGame, estimates: Map<number, Estimate>, key: 'box' | 'adjusted') {
  let margin = 0;
  for (const [i, team] of g.teams.entries())
    for (const id of team) {
      const value = estimates.get(id)?.[key];
      if (value == null) return undefined;
      margin += i ? -value : value;
    }
  return margin;
}

export function impacts(games: ModelGame[], boxes: BoxSample[] = games) {
  const dates = [...new Set(games.map((g) => g.date))];
  const errors: {
    g: ModelGame;
    baseline: number;
    box: number;
    adjusted: number;
    predicted: number;
    block: number;
    splitError: number;
    centerError: number;
    reliable: boolean;
  }[] = [];
  const validation: Validation = {
    games: 0,
    baseline: 0,
    box: 0,
    adjusted: 0,
    boxReady: false,
    adjustedReady: false,
    splitReady: false,
    formats: [],
    checkpoints: 0,
    stablePlayers: 0,
    variedPlayers: 0,
  };
  let previous = new Map<number, Estimate>();
  // Expanding chronological windows. Never split games from one date.
  for (let block = 1; block < 5; block++) {
    const start = Math.floor((dates.length * block) / 5),
      end = Math.floor((dates.length * (block + 1)) / 5);
    if (!start || end <= start) continue;
    const train = games.filter((g) => g.date < dates[start]);
    const model = fit(
      train,
      boxes.filter((b) => b.date < dates[start]),
    );
    previous = model.estimates;
    for (const g of games) {
      if (g.date < dates[start] || (end < dates.length && g.date >= dates[end])) continue;
      const box = predict(g, previous, 'box'),
        adjusted = predict(g, previous, 'adjusted');
      if (box == null || adjusted == null) continue;
      const ids = g.teams.flat();
      const reliable = ids.every((id) => previous.get(id)!.varied && previous.get(id)!.games >= 20);
      const shift = sum(
        ids.map((id) => {
          const p = previous.get(id)!;
          return (p.offense! - p.defense!) / 2;
        }),
      );
      const center = g.meanScore - model.centers[g.basket];
      errors.push({
        g,
        baseline: Math.abs(g.margin),
        box: Math.abs(g.margin - box),
        adjusted: Math.abs(g.margin - adjusted),
        predicted: adjusted,
        block,
        centerError: Math.abs(center),
        splitError: Math.abs(center - shift),
        reliable,
      });
    }
  }
  const { estimates } = fit(games, boxes);
  for (const [id, e] of estimates) {
    const prior = previous.get(id);
    e.stable =
      !!prior &&
      e.box != null &&
      prior.box != null &&
      Math.abs(e.box - prior.box) <= 1 &&
      Math.abs(e.adjusted! - prior.adjusted!) <= 1;
  }
  validation.games = errors.length;
  validation.checkpoints = new Set(errors.map((e) => e.block)).size;
  for (const k of ['baseline', 'box', 'adjusted'] as const)
    validation[k] = sum(errors.map((e) => e[k])) / Math.max(1, errors.length);
  const eligible = [...estimates.values()].filter((e) => e.games >= 20 && e.varied);
  validation.stablePlayers = eligible.filter((e) => e.stable).length;
  validation.variedPlayers = eligible.length;
  const stable = eligible.length >= 10 && validation.stablePlayers >= 0.8 * eligible.length;
  const enough = stable && errors.length >= 50 && validation.checkpoints >= 3;
  validation.boxReady = enough;
  validation.adjustedReady = enough;
  validation.splitReady = enough;
  for (const basket of new Set(games.map((g) => g.basket))) {
    const sample = errors.filter((e) => e.g.basket === basket);
    const mean = (k: 'baseline' | 'box' | 'adjusted' | 'splitError' | 'centerError') =>
      sum(sample.map((e) => e[k])) / Math.max(1, sample.length);
    const box = mean('box'),
      adj = mean('adjusted'),
      base = mean('baseline');
    validation.formats.push(
      basket +
        's & ' +
        (basket + 1) +
        's · ' +
        sample.length +
        ' tested' +
        (sample.length
          ? ' · even ' +
            base.toFixed(2) +
            ' / box ' +
            box.toFixed(2) +
            ' / adjusted ' +
            adj.toFixed(2)
          : ''),
    );
    validation.boxReady &&= sample.length >= 20 && box < base;
    validation.adjustedReady &&= validation.boxReady && adj < box;
    validation.splitReady &&= validation.adjustedReady && mean('splitError') < mean('centerError');
  }
  return { estimates, validation, errors };
}
