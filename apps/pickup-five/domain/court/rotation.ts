import type { LineupChange, League, Night, Side, Score, Spot, Teams, Play } from '../pickup.types';
import { lineup, participants, requireRule } from '../scorebook/box-score';
import { splits, evaluator } from './balance';

export function ordered(spots: Spot[]) {
  return [...spots].sort(
    (a, b) =>
      // A player coming off court goes behind even those resting after two games.
      Number(a.queue === 'back') - Number(b.queue === 'back') ||
      (a.queue === 'back' ? a.ticket - b.ticket : 0) ||
      Number(a.streak >= 2) - Number(b.streak >= 2) ||
      (a.streak >= 2 ? a.streak - b.streak : 0) ||
      Number(!!a.played) - Number(!!b.played) ||
      a.ticket - b.ticket,
  );
}
export function waiting(n: Night) {
  const busy = n.active
    ? lineup(n.active.teams, n.active.changes).flat()
    : (n.proposal?.flat() ?? []);
  return ordered(n.spots.filter((p) => !busy.includes(p.id)));
}
export function select(n: Night) {
  const lock = n.stay.filter((id) => n.spots.some((p) => p.id === id && p.streak < 2));
  const others = ordered(n.spots.filter((p) => !lock.includes(p.id))).map((p) => p.id);
  return { lock, ids: [...lock, ...others].slice(0, 10) };
}
function same(a: number[], b: number[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}
export function options(l: League, n: Night) {
  const { lock, ids } = select(n);
  if (ids.length < 10) return [];
  if (lock.length) {
    const fixed = ids.slice(0, 5),
      free = ids.slice(5);
    return [n.color === 0 ? ([fixed, free] as Teams) : ([free, fixed] as Teams)];
  }
  return rankedSplits(l, n, ids);
}
function rankedSplits(l: League, n: Night, ids: number[]) {
  const last = n.games.at(-1);
  const previous = last && lineup(last.teams, last.changes)[last.winner];
  const score = evaluator(l, n);
  return splits(ids)
    .filter((pair) => !previous || !pair.some((team) => same(team, previous)))
    .map(score)
    .sort((a, b) => b.value - a.value)
    .map((p) => p.teams);
}
function rememberLineup(n: Night, kind: LineupChange['kind'], spots: Spot[] = []) {
  const review = (n.review ??= { history: [] });
  review.history.push({
    kind,
    teams: n.proposal!,
    stay: n.stay,
    positions: spots.map(({ id, ticket, queue }) => ({ id, ticket, queue })),
  });
}

export function undoSwap(n: Night) {
  const prior = n.review?.history.at(-1);
  requireRule(n.proposal && !n.active && prior, 'No lineup change to undo.');
  for (const position of prior.positions) {
    const spot = n.spots.find((p) => p.id === position.id)!;
    spot.ticket = position.ticket;
    spot.queue = position.queue;
  }
  n.proposal = prior.teams;
  n.stay = prior.stay;
  n.review!.history.pop();
}

function fillVacancies(n: Night) {
  const review = n.review!;
  const teams = n.proposal ?? review.held!;
  const present = new Set(n.spots.map((p) => p.id));
  const retained: Teams = [
    teams[0].filter((id) => present.has(id)),
    teams[1].filter((id) => present.has(id)),
  ];
  const extras = ordered(n.spots.filter((p) => !retained.flat().includes(p.id)));
  for (const team of retained) {
    while (team.length < 5 && extras.length) {
      const ready = extras.findIndex((p) => p.queue !== 'warming');
      const [spot] = extras.splice(Math.max(0, ready), 1);
      delete spot.queue;
      team.push(spot.id);
    }
  }
  if (retained.flat().length === 10) {
    n.proposal = retained;
    delete review.held;
  } else {
    review.held = retained;
    delete n.proposal;
  }
}

export function prepare(l: League, n: Night, again = false) {
  if (again) {
    const current = n.proposal;
    requireRule(current && !n.active && !n.closed, 'Review the proposed teams first.');
    const choices = rankedSplits(
      l,
      n,
      current.flat().sort((a, b) => a - b),
    );
    const index = choices.findIndex((t) => t.some((team) => same(team, current[0])));
    rememberLineup(n, 'rebalance');
    n.proposal = choices[(index + 1) % choices.length];
    n.stay = n.stay.filter((id) => n.proposal![n.color].includes(id));
    return;
  }
  if (n.active || n.closed) return;
  if (n.review) return fillVacancies(n);
  n.proposal = options(l, n)[0];
}

export function swap(n: Night, a: number, b: number) {
  const teams = n.proposal;
  requireRule(teams && !n.active && !n.closed, 'Review the proposed teams first.');
  const side = teams[0].includes(a) ? 0 : 1;
  const outgoing = n.spots.find((p) => p.id === a);
  const incoming = n.spots.find((p) => p.id === b);
  requireRule(
    outgoing && incoming && teams[side].includes(a) && !teams[side].includes(b),
    'Choose a starter and an opponent or waiting player.',
  );
  const fromQueue = !teams[1 - side].includes(b);
  rememberLineup(n, 'swap', fromQueue ? [outgoing, incoming] : []);
  if (fromQueue) {
    outgoing.ticket = ++n.serial;
    outgoing.queue = outgoing.played ? 'back' : 'warming';
    delete incoming.queue;
  }
  n.stay = n.stay.filter((id) => id !== a && id !== b);
  const exchange = (id: number) => (id === a ? b : id === b ? a : id);
  n.proposal = [teams[0].map(exchange), teams[1].map(exchange)];
}
export function checkIn(n: Night, id: number) {
  requireRule(!n.spots.some((p) => p.id === id), 'Already checked in.');
  if (n.review) n.review.history = [];
  if (!n.attendance.includes(id)) n.attendance.push(id);
  const old = n.departed.find((p) => p.id === id);
  n.departed = n.departed.filter((p) => p.id !== id);
  if (old && n.active) (n.active.rejoined ??= []).push(id);
  n.spots.push({
    id,
    played: old?.played ?? 0,
    streak: old?.streak ?? 0,
    returns: old?.returns ?? 0,
    ticket: ++n.serial,
  });
}
export function start(n: Night) {
  requireRule(n.proposal && !n.active, 'Ten available players are required.');
  n.active = {
    teams: n.proposal,
    changes: [],
    original: structuredClone(n.spots),
    out: [],
    protected: [],
    staying: n.stay,
  };
  delete n.review;
  delete n.undo;
  delete n.proposal;
}
function depart(n: Night, id: number) {
  const p = n.spots.find((p) => p.id === id);
  requireRule(p, 'Player is not checked in.');
  if (n.review) n.review.history = [];
  n.departed.push(p);
  n.spots = n.spots.filter((p) => p.id !== id);
  n.stay = n.stay.filter((v) => v !== id);
}
export function substitute(n: Night, id: number, leave: boolean, score?: Score) {
  const live = n.active;
  const active = live && lineup(live.teams, live.changes);
  if (!live || !active?.flat().includes(id)) {
    requireRule(leave, 'Select a player on court.');
    depart(n, id);
    return;
  }
  const side = active[0].includes(id) ? 0 : 1;
  const past = participants(live.teams, live.changes);
  const eligible = waiting(n).filter((p) => !past[1 - side].includes(p.id));
  const candidates = eligible.filter((p) => p.id !== Math.abs(id));
  const next =
    candidates.find((p) => p.queue !== 'warming') ??
    candidates[0] ??
    (id < 0 ? eligible[0] : undefined);
  requireRule(id > 0 || next, 'No eligible replacement yet.');
  if (next) {
    live.protected = live.protected.filter((p) => p.id !== next.id);
    live.protected.push({ ...next });
    delete next.queue;
  }
  if (id > 0) {
    n.stay = n.stay.filter((winner) => winner !== id);
    live.out.push(id);
    live.protected = live.protected.filter((p) => p.id !== id);
    const outgoing = n.spots.find((p) => p.id === id)!;
    outgoing.ticket = ++n.serial;
    outgoing.played++;
    outgoing.queue = 'back';
    if (leave) depart(n, id);
  }
  const event: Play = { kind: 'sub', player: id, other: next?.id, score };
  live.changes.push(event);
}
export function cancel(n: Night) {
  const live = n.active;
  requireRule(live, 'No game in progress.');
  for (const p of [...n.spots, ...n.departed]) {
    delete p.queue;
    const old = live.original.find((v) => v.id === p.id);
    if (old) {
      p.played = old.played;
      if (live.out.includes(p.id) && n.spots.includes(p) && !live.rejoined?.includes(p.id))
        p.ticket = old.ticket;
    } else if (live.out.includes(p.id)) p.played = 0;
  }
  n.stay = live.staying.filter(
    (id) => n.spots.some((p) => p.id === id) && !live.rejoined?.includes(id),
  );
  delete n.active;
}
export function finish(l: League, n: Night, winner: Side, score?: Score, random = Math.random) {
  const live = n.active;
  requireRule(live, 'No game in progress.');
  requireRule(!score || score[winner] > score[1 - winner], 'Score must agree with the winner.');
  const teams = lineup(live.teams, live.changes);
  const all = participants(live.teams, live.changes).flat();
  n.undo = structuredClone({
    spots: n.spots,
    departed: n.departed,
    stay: n.stay,
    color: n.color,
    active: live,
  });
  const outgoing: Spot[] = [];
  for (const p of [...n.spots, ...n.departed]) {
    delete p.queue;
    p.streak = all.includes(p.id) ? p.streak + 1 : 0;
    if (!teams.flat().includes(p.id)) continue;
    if (teams[1 - winner].includes(p.id) && live.protected.some((s) => s.id === p.id)) continue;
    p.played++;
    outgoing.push(p);
  }
  for (let i = outgoing.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [outgoing[i], outgoing[j]] = [outgoing[j], outgoing[i]];
  }
  // Only use repeat history to break ties when a team cannot be replaced in full.
  if (n.spots.length < 15) outgoing.sort((a, b) => a.streak - b.streak || a.returns - b.returns);
  for (const p of outgoing) p.ticket = ++n.serial;
  for (const p of n.spots.filter(
    (p) => live.teams.flat().includes(p.id) && live.original.find((o) => o.id === p.id)?.streak,
  ))
    p.returns++;
  if (live.tracker) n.setup = { mode: live.tracker.mode, basket: live.tracker.basket };
  n.color = winner;
  n.stay = teams[winner].filter((id) => n.spots.some((p) => p.id === id && p.streak < 2));
  n.games.push({ id: ++l.serial, teams: live.teams, changes: live.changes, winner, score });
  delete n.active;
  prepare(l, n);
}
