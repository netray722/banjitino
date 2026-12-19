import { action } from './league-schema';
import type { League, Night, Role, Player } from './pickup.types';
import { box, participants, requireRule, publish, lineup } from './scorebook/box-score';
import { seasonBoard } from './leaders/standings';
import {
  cancel,
  prepare,
  checkIn,
  start,
  finish,
  substitute,
  swap,
  select,
} from './court/rotation';

export function publicLeague(source: League) {
  const copy = structuredClone(source);
  for (const p of copy.players) delete p.rating;
  for (const n of copy.nights) {
    delete n.undo;
    for (const g of n.games) delete g.draft;
  }
  return copy;
}
function validate(l: League) {
  const ids = l.players.map((p) => p.id);
  const keys = [
    ...ids,
    ...l.seasons.map((s) => s.id),
    ...l.nights.flatMap((n) => [n.id, ...n.games.map((g) => g.id)]),
  ];
  requireRule(
    new Set(keys).size === keys.length && keys.every((id) => id <= l.serial),
    'Duplicate or invalid record ID.',
  );
  requireRule(
    l.nights.filter((n) => !n.closed).length <= 1 && l.seasons.filter((s) => !s.end).length <= 1,
    'Multiple active nights or seasons.',
  );
  for (const n of l.nights) {
    const season = l.seasons.find((s) => s.id === n.season);
    requireRule(season && (!season.end || n.closed), 'Invalid season.');
    const members = [...n.spots, ...n.departed].map((p) => p.id);
    requireRule(
      members.every((id) => n.attendance.includes(id)) &&
        new Set(members).size === members.length &&
        n.attendance.every((id) => ids.includes(id)),
      'Invalid attendance.',
    );
    if (n.active) {
      requireRule(
        !n.closed &&
          lineup(n.active.teams, n.active.changes)
            .flat()
            .every((id) => id < 0 || n.spots.some((p) => p.id === id)),
        'Invalid active lineup.',
      );
      participants(n.active.teams, n.active.changes);
    }
    if (n.proposal)
      requireRule(
        n.proposal.flat().every((id) => select(n).ids.includes(id)),
        'Invalid proposed lineup.',
      );
    for (const g of n.games) {
      requireRule(!g.score || g.score[g.winner] > g.score[1 - g.winner], 'Invalid game result.');
      for (const sheet of [undefined, g.draft, g.published]) {
        const { all } = box(g, sheet, n.free, sheet !== undefined);
        requireRule(
          all.flat().every((id) => ids.includes(id)),
          'Unknown player in game.',
        );
      }
      if (g.published) publish({ ...g }, g.published, n.free);
    }
  }
}
function merge(l: League, id: number, dup: number) {
  requireRule(
    id !== dup && [id, dup].every((v) => l.players.some((p) => p.id === v)),
    'Choose two players.',
  );
  const map = (v: number) => (v === dup ? id : v);
  const list = (values: number[]) => [...new Set(values.map(map))];
  for (const n of l.nights) {
    requireRule(!n.active || !n.attendance.includes(dup), 'Finish this game before merging.');
    requireRule(!n.spots.some((p) => p.id === dup), 'Check the duplicate out before merging.');
    for (const g of n.games) {
      const players = participants(g.teams, g.changes).flat();
      for (const s of [g.published, g.draft])
        if (s) players.push(...participants(g.teams, s.events).flat());
      requireRule(
        !(players.includes(dup) && players.includes(id)),
        'Both profiles appear in the same game.',
      );
      for (const team of g.teams) team.forEach((v, i) => (team[i] = map(v)));
      for (const e of [...g.changes, ...(g.published?.events ?? []), ...(g.draft?.events ?? [])]) {
        e.player = e.player === -dup ? -id : map(e.player);
        for (const k of ['other', 'rebound', 'blocker', 'foul'] as const)
          if (e[k] === dup) e[k] = id;
      }
      for (const s of [g.published, g.draft])
        if (s?.totals[dup]) {
          s.totals[id] = s.totals[dup];
          delete s.totals[dup];
        }
    }
    if (n.attendance.includes(dup)) {
      delete n.undo;
      n.attendance = list(n.attendance);
      const old = n.departed.find((p) => p.id === dup),
        current = [...n.spots, ...n.departed].find((p) => p.id === id);
      if (old && current) {
        current.played += old.played;
        n.departed = n.departed.filter((p) => p !== old);
      } else if (old) old.id = id;
    }
  }
  l.players = l.players.filter((p) => p.id !== dup);
  for (const s of l.seasons)
    if (s.archive)
      for (const row of s.archive) {
        row.id = map(row.id);
        for (const g of row.games) {
          g.id = map(g.id);
          g.teammates = list(g.teammates);
          g.rivals = list(g.rivals);
        }
      }
}
export function apply(l: League, raw: unknown, role: Role) {
  const parsed = action.safeParse(raw);
  requireRule(parsed.success, 'Check the form values, dates and required fields.');
  const a = parsed.data;
  requireRule(
    role === 'admin' || (role === 'kiosk' && ['register', 'checkIn', 'checkout'].includes(a.type)),
    'Organizer access required.',
  );
  const night = l.nights.find((n) => !n.closed);
  const player = (id: number) => {
    const p = l.players.find((p) => p.id === id);
    requireRule(p, 'Unknown player.');
    return p;
  };
  const season = (id: number) => {
    const s = l.seasons.find((s) => s.id === id);
    requireRule(s, 'Unknown season.');
    return s;
  };
  function remember(n: Night) {
    l.previous[n.season] = seasonBoard(l, n.season).map((r) => r.id);
  }
  switch (a.type) {
    case 'restore':
      validate(a.data);
      return a.data;
    case 'register': {
      const p: Player = { ...a.player, id: ++l.serial };
      if (role === 'kiosk') {
        delete p.rating;
        delete p.photo;
      }
      l.players.push(p);
      return l;
    }
    case 'profile':
      Object.assign(player(a.id), { rating: undefined, nickname: undefined }, a.player);
      break;
    case 'merge':
      merge(l, a.id, a.duplicate);
      break;
    case 'season':
      requireRule(
        l.seasons.every((s) => s.end),
        'Close the current season first.',
      );
      l.seasons.push({ id: ++l.serial, name: a.name, start: a.date });
      return l;
    case 'closeSeason':
    case 'archive': {
      const s = season(a.id);
      if (a.type === 'closeSeason') {
        requireRule(
          !s.end && a.date >= s.start && night?.season !== s.id,
          'Close the active night and check the end date.',
        );
        s.end = a.date;
      }
      requireRule(s.end, 'Close the season first.');
      s.archive = seasonBoard(l, s.id);
      return l;
    }
    case 'night': {
      const s = season(a.season);
      requireRule(a.historical || (!s.end && !night), 'Only one night can be open.');
      l.nights.push({
        id: ++l.serial,
        name: a.name,
        date: a.date,
        free: a.free,
        season: a.season,
        closed: a.historical,
        serial: 0,
        attendance: [],
        games: [],
        spots: [],
        departed: [],
        stay: [],
        color: 0,
      });
      return l;
    }
    case 'minimums':
      l.minimums = a.minimums;
      return l;
    case 'backfill': {
      const n = l.nights.find((n) => n.id === a.id);
      requireRule(n?.closed, 'Select a past night.');
      requireRule(
        !a.score || a.score[a.winner] > a.score[1 - a.winner],
        'Score disagrees with winner.',
      );
      remember(n);
      for (const id of a.teams.flat()) {
        player(id);
        if (!n.attendance.includes(id)) n.attendance.push(id);
      }
      n.games.push({
        id: ++l.serial,
        teams: a.teams,
        winner: a.winner,
        score: a.score,
        changes: [],
      });
      return l;
    }
    case 'result':
    case 'sheet': {
      const n = l.nights.find((n) => n.games.some((g) => g.id === a.id));
      requireRule(n, 'Unknown game.');
      const g = n.games.find((g) => g.id === a.id)!;
      if (a.type === 'result') {
        requireRule(!a.score || a.score[a.winner] > a.score[1 - a.winner], 'Check the score.');
        requireRule(
          !(night === n && n.undo && n.games.at(-1) === g && a.winner !== g.winner),
          'Use Undo result on Court before changing this winner.',
        );
        remember(n);
        g.winner = a.winner;
        g.score = a.score;
        if (g.published) {
          g.draft ??= g.published;
          delete g.published;
        }
      } else {
        const all = box(g, a.sheet, n.free, true).all;
        for (const id of all.flat()) player(id);
        if (a.publish) {
          remember(n);
          publish(g, a.sheet, n.free);
          for (const id of all.flat()) if (!n.attendance.includes(id)) n.attendance.push(id);
        } else g.draft = a.sheet;
      }
      return l;
    }
    default: {
      requireRule(night, 'Open a night first.');
      const n = night;
      switch (a.type) {
        case 'start':
          start(n);
          return l;
        case 'finish':
          remember(n);
          finish(l, n, a.winner, a.score);
          return l;
        case 'rebalance':
          prepare(l, n, true);
          return l;
        case 'swap':
          swap(n, a.a, a.b);
          return l;
        case 'cancel':
          cancel(n);
          break;
        case 'closeNight':
          requireRule(!n.active, 'Finish or cancel the current game.');
          remember(n);
          n.closed = true;
          delete n.proposal;
          delete n.undo;
          return l;
        case 'undo':
          requireRule(n.undo && !n.active, 'Undo unavailable.');
          n.games.pop();
          // Keep new arrivals since the whistle when reverting the game result.
          const originalIds = new Set([...n.undo.spots, ...n.undo.departed].map((p) => p.id));
          n.undo.spots.push(...n.spots.filter((p) => !originalIds.has(p.id)));
          n.undo.departed.push(...n.departed.filter((p) => !originalIds.has(p.id)));
          delete n.proposal;
          Object.assign(n, n.undo);
          delete n.undo;
          return l;
        case 'checkIn':
          player(a.id);
          checkIn(n, a.id);
          break;
        case 'sub':
        case 'checkout':
          requireRule(a.id > 0 || a.type === 'sub', 'Choose a checked-in player.');
          if (role === 'kiosk')
            requireRule(
              n.spots.some((p) => p.id === a.id) &&
                !n.active?.teams.flat().includes(-a.id) &&
                a.id > 0,
              'Invalid checkout.',
            );
          substitute(n, a.id, a.type === 'checkout', role === 'admin' ? a.score : undefined);
          break;
      }
    }
  }
  if (night) prepare(l, night);
  return l;
}
