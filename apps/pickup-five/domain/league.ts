import { liveScore, recordPlay, liveDraft } from './court/live-score';
import { reviewDrafts } from './history/review-drafts';
import {
  changeHistory,
  checkDate,
  deletedGames,
  deletedNights,
  refreshArchive,
  restoreItem,
} from './history/history-records';
import { hasGameHistory, gameIncludes } from './players/player-history';
import { assignLegacyNumbers, jerseyNumber } from './jersey-numbers';
import type { Permission } from './organizer/access.types';
import { PERMISSIONS } from './organizer/access.constants';
import { authorize } from './organizer/authorize';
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
  undoSwap,
} from './court/rotation';

function validate(l: League) {
  if (l.trash?.length) {
    const expanded = structuredClone(l);
    while (expanded.trash?.length) restoreItem(expanded, expanded.trash.at(-1)!);
    validate(expanded);
    return;
  }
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
    if (n.season) {
      requireRule(season && (!season.end || n.closed), 'Invalid season.');
      checkDate(season, n.date);
    }
    const members = [...n.spots, ...n.departed].map((p) => p.id);
    requireRule(
      members.every((id) => n.attendance.includes(id)) &&
        new Set(members).size === members.length &&
        n.attendance.every((id) => ids.includes(id)) &&
        (n.closed || n.spots.every((s) => !l.players.find((p) => p.id === s.id)?.archived)),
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
    if (n.proposal || n.review) {
      const present = new Set(n.spots.map((p) => p.id));
      const valid = (teams: number[][]) => teams.flat().every((id) => present.has(id));
      requireRule(
        !n.closed &&
          !n.active &&
          (n.proposal ? valid(n.proposal) : !!n.review?.held && valid(n.review.held)) &&
          (!n.review ||
            n.review.history.every(
              (change) =>
                valid(change.teams) &&
                change.positions.every((p) => present.has(p.id)) &&
                change.stay.every((id) => present.has(id)),
            )),
        'Invalid proposed lineup.',
      );
    }
    for (const g of n.games) {
      requireRule(
        participants(g.teams, g.changes)
          .flat()
          .every((id) => ids.includes(id)),
        'Unknown player in original lineup.',
      );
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
    !l.trash?.some(
      (t) =>
        deletedNights(t).some((n) => n.attendance.includes(dup)) ||
        deletedGames(t).some((g) => gameIncludes(g, dup)),
    ),
    'Restore removed history involving this player before merging.',
  );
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
      requireRule(
        !(gameIncludes(g, dup) && gameIncludes(g, id)),
        'Both profiles appear in the same game.',
      );
      if (g.composition?.[dup]) {
        g.composition[id] = g.composition[dup];
        delete g.composition[dup];
      }
      for (const roster of [g.roster, g.draft?.roster, g.published?.roster])
        if (roster)
          for (const team of [...roster.starters, ...roster.subs])
            team.forEach((v, i) => (team[i] = map(v)));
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
function removePlayer(l: League, p: Player) {
  const night = l.nights.find((n) => !n.closed);
  requireRule(!night?.active, 'Finish the active game before deleting a player.');
  requireRule(!night?.spots.some((s) => s.id === p.id), 'Check this player out first.');
  if (
    night?.undo?.spots.some((s) => s.id === p.id) ||
    night?.undo?.departed.some((s) => s.id === p.id)
  )
    delete night.undo;
  if (
    hasGameHistory(l, p.id) ||
    l.trash?.some((t) => deletedNights(t).some((n) => n.attendance.includes(p.id)))
  ) {
    p.archived = true;
    return;
  }
  for (const n of l.nights) {
    n.attendance = n.attendance.filter((id) => id !== p.id);
    n.spots = n.spots.filter((s) => s.id !== p.id);
    n.departed = n.departed.filter((s) => s.id !== p.id);
    n.stay = n.stay.filter((id) => id !== p.id);
  }
  for (const s of l.seasons) if (s.archive) s.archive = s.archive.filter((row) => row.id !== p.id);
  for (const key of Object.keys(l.previous))
    l.previous[key] = l.previous[key].filter((id) => id !== p.id);
  l.players = l.players.filter((v) => v.id !== p.id);
}

export function apply(
  l: League,
  raw: unknown,
  role: Role,
  permissions: Permission[] = role === 'admin' ? PERMISSIONS : [],
  owner = false,
) {
  const parsed = action.safeParse(raw);
  requireRule(parsed.success, 'Check the form values, dates and required fields.');
  const a = parsed.data;
  authorize(l, a, permissions);
  if (a.type === 'purgeHistory') requireRule(owner, 'Owner access required.');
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
    if (n.season) l.previous[n.season] = seasonBoard(l, n.season).map((r) => r.id);
  }
  switch (a.type) {
    case 'pastSeason':
    case 'editSeason':
    case 'editNight':
    case 'editGame':
    case 'removeHistory':
    case 'restoreHistory':
    case 'purgeHistory':
      changeHistory(l, a);
      return l;
    case 'restore':
      assignLegacyNumbers(a.data.players);
      validate(a.data);
      return a.data;
    case 'register': {
      if (a.checkIn) requireRule(night, 'Start a night first.');
      const jersey = jerseyNumber(l.players, a.player.jersey);
      const p: Player = { ...a.player, jersey, id: ++l.serial };
      if (!permissions.includes('profile')) {
        delete p.rating;
        delete p.photo;
      }
      l.players.push(p);
      if (!a.checkIn) return l;
      checkIn(night!, p.id);
      break;
    }
    case 'profile': {
      const p = player(a.id);
      requireRule(!p.archived, 'Restore this player first.');
      const jersey = jerseyNumber(l.players, a.player.jersey ?? p.jersey, p.id);
      const rebalance =
        p.rating !== a.player.rating || p.positions.join() !== a.player.positions.join();
      Object.assign(p, { rating: undefined, nickname: undefined }, a.player, { jersey });
      if (!rebalance) return l;
      break;
    }
    case 'deletePlayer': {
      const p = player(a.id);
      requireRule(!p.archived, 'Already archived.');
      removePlayer(l, p);
      return l;
    }
    case 'restorePlayer': {
      const p = player(a.id);
      requireRule(p.archived, 'Player is already active.');
      p.jersey = jerseyNumber(l.players, a.jersey ?? p.jersey, p.id);
      delete p.archived;
      return l;
    }
    case 'merge':
      requireRule(
        !player(a.id).archived && !player(a.duplicate).archived,
        'Restore archived players first.',
      );
      merge(l, a.id, a.duplicate);
      break;
    case 'season':
      requireRule(
        l.seasons.every((s) => s.end),
        'Close the current season first.',
      );
      l.seasons.push({
        id: ++l.serial,
        name: a.name,
        start: a.date,
        // The season already in play at rollout starts the new series at edition 1.
        cardEdition: l.seasons.length ? (l.seasons.at(-1)?.cardEdition ?? 1) + 1 : 1,
      });
      return l;
    case 'closeSeason':
    case 'archive': {
      const s = season(a.id);
      if (a.type === 'closeSeason') {
        requireRule(
          !s.end && a.date >= s.start && night?.season !== s.id,
          'Close the active night and check the end date.',
        );
        for (const n of [...l.nights, ...(l.trash ?? []).flatMap(deletedNights)])
          if (n.season === s.id) checkDate({ ...s, end: a.date }, n.date);
        s.end = a.date;
      }
      requireRule(s.end, 'Close the season first.');
      s.archive = seasonBoard(l, s.id);
      return l;
    }
    case 'night': {
      const s = a.season ? season(a.season) : undefined;
      requireRule(a.historical || (!s?.end && !night), 'Only one night can be in progress.');
      if (s) checkDate(s, a.date);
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
      if (s) refreshArchive(l, s.id);
      return l;
    }
    case 'minimums':
      if (a.mvpMinimums) l.mvpMinimums = a.mvpMinimums;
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
      const all = [...a.teams.flat(), ...(a.subs?.flat() ?? [])];
      requireRule(new Set(all).size === all.length, 'Choose distinct players.');
      for (const id of all) {
        player(id);
        if (!n.attendance.includes(id)) n.attendance.push(id);
      }
      n.games.push({
        name: a.name,
        roster: a.subs ? { starters: a.teams, subs: a.subs } : undefined,
        id: ++l.serial,
        teams: a.teams,
        winner: a.winner,
        score: a.score,
        changes: [],
      });
      refreshArchive(l, n.season);
      return l;
    }
    case 'importDrafts': {
      const n = l.nights.find((item) => item.id === a.id);
      requireRule(n, 'Select an existing night.');
      const drafts = reviewDrafts(n, l.players, a.file);
      requireRule(drafts.length === a.targets.length, 'Check selected games.');
      // Validate the whole selection before changing any draft.
      drafts.forEach(({ game }, i) => {
        const target = a.targets[i];
        requireRule(
          game.id === target.id && !!game.draft === target.replace,
          'The night changed. Preview the file again.',
        );
        requireRule(!game.published, 'Published games cannot be imported.');
      });
      for (const { game, sheet } of drafts) game.draft = sheet;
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
        if (a.publish && a.useRecorded) {
          const score = box(g, a.sheet, n.free).score;
          requireRule(
            score[g.winner] > score[1 - g.winner],
            'Resolve the winner in Results before changing the score.',
          );
          g.score = score;
        }
        const all = box(g, a.sheet, n.free, true).all;
        for (const id of all.flat()) player(id);
        if (a.publish) {
          remember(n);
          publish(g, a.sheet, n.free);
          for (const id of all.flat()) if (!n.attendance.includes(id)) n.attendance.push(id);
        } else g.draft = a.sheet;
      }
      if (a.type === 'result' || a.publish) refreshArchive(l, n.season);
      return l;
    }
    default: {
      requireRule(night, 'Start a night first.');
      const n = night;
      switch (a.type) {
        case 'start':
          start(n);
          n.active!.tracker = {
            mode: a.mode ?? 'Quick',
            basket: a.basket ?? 2,
            events: [],
            undone: [],
          };
          return l;
        case 'score':
        case 'correctPlay':
          recordPlay(n.active, a.type === 'score' ? a.event : a.direction, n.free);
          return l;
        case 'finish': {
          const live = n.active,
            tracker = live?.tracker;
          const tracked = tracker && tracker.mode !== 'Quick';
          const score = tracked ? liveScore(tracker) : a.score;
          requireRule(
            !tracked || !a.score || score!.every((v, i) => a.score![i] === v),
            'Refresh and review the current score.',
          );
          remember(n);
          finish(l, n, a.winner, score);
          const game = n.games.at(-1)!;
          if (tracker?.basket === 1) game.basket = 1;
          if (tracker?.mode === 'Live') {
            game.scoringRun = tracker.events.map(
              (e) =>
                (e.side ? -1 : 1) *
                (e.kind === 'free' ? 1 : tracker.basket + Number(e.kind === 'three')),
            );
          }
          if (tracker?.mode === 'Advanced' && live) {
            game.draft = liveDraft(live);
            box(game, game.draft, n.free, true);
          }
          return l;
        }
        case 'rebalance':
          prepare(l, n, true);
          return l;
        case 'undoSwap':
          undoSwap(n);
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
          delete n.review;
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
          delete n.review;
          Object.assign(n, n.undo);
          delete n.undo;
          return l;
        case 'checkIn':
          requireRule(!player(a.id).archived, 'Restore this player first.');
          checkIn(n, a.id);
          break;
        case 'sub':
        case 'checkout':
          requireRule(a.id > 0 || a.type === 'sub', 'Choose a checked-in player.');
          const tracker = n.active?.tracker;
          const count = n.active?.changes.length;
          substitute(
            n,
            a.id,
            a.type === 'checkout',
            tracker && tracker.mode !== 'Quick'
              ? liveScore(tracker)
              : role === 'admin'
                ? a.score
                : undefined,
          );
          if (tracker && count !== n.active?.changes.length) tracker.undone = [];
          break;
      }
    }
  }
  if (night) prepare(l, night);
  return l;
}
