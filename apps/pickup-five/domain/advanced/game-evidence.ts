import type { Game, Lines, Night, Score, Teams } from '../pickup.types';
import { CORE } from '../pickup.constants';
import { box, record, replace } from '../scorebook/box-score';
import type { ClutchLog, TeamResult } from './advanced.types';
import { clutchValue } from './performance';

export function clutchSummary(logs: ClutchLog[]) {
  const played = logs.filter((log) => log.played);
  // Each event is worth a whole number of tenths. Sum in tenths so tied
  // performances stay tied regardless of the order of the games.
  const tenths = played.reduce((n, log) => n + Math.round(log.value! * 10), 0);
  return {
    appearances: played.length,
    clutch: played.length ? tenths / (10 * played.length) : undefined,
    winners: logs.filter((log) => log.winner).length,
    total: tenths / 10,
  };
}

export function clutchAwards(nights: Night[]) {
  const logs = new Map<number, ClutchLog[]>();
  for (const n of nights)
    for (const game of n.games) {
      if (!game.published?.events.length) continue;
      for (const [id, log] of evidence(game, n.free, n.date).logs) {
        const player = logs.get(id) ?? [];
        player.push(log);
        logs.set(id, player);
      }
    }
  return new Map([...logs].map(([id, games]) => [id, clutchSummary(games)]));
}

export function teamResults(game: Game, date: string, teams: Teams, run: number[]): TeamResult[] {
  const score = [0, 0],
    runs = [0, 0],
    best = [0, 0],
    behind = [0, 0];
  for (const value of run) {
    if (!value) continue;
    const i = value > 0 ? 0 : 1;
    score[i] += Math.abs(value);
    runs[i] += Math.abs(value);
    runs[1 - i] = 0;
    best[i] = Math.max(best[i], runs[i]);
    behind[1 - i] = Math.max(behind[1 - i], score[i] - score[1 - i]);
  }
  if (!game.score?.every((v, i) => v === score[i])) return [];
  return teams.map((ids, i) => ({
    id: game.id,
    date,
    ids,
    run: best[i],
    deficit: behind[i],
    win: game.winner === i,
    comeback: game.winner === i && behind[i] >= 5,
  }));
}

export function evidence(game: Game, free: boolean, date: string) {
  const sheet = game.published,
    roster = sheet?.roster ?? game.roster;
  const start = roster?.starters ?? game.teams;
  const result = box(game, sheet, free);
  const events = sheet?.events ?? (roster ? [] : game.changes);
  const subs = events.filter((e) => e.kind === 'sub');
  const confirmed = start.map(
    (team, side) =>
      !roster?.subs[side].some((id) => !subs.some((e) => e.other === id)) &&
      !(
        sheet &&
        !roster &&
        game.changes.some(
          (e) => team.includes(e.player) && !subs.some((s) => s.player === e.player),
        )
      ),
  );
  const full = start.map((team, i) =>
    confirmed[i] ? team.filter((id) => !subs.some((e) => e.player === id)) : [],
  ) as Teams;
  const active: Teams = [[...start[0]], [...start[1]]];
  const stints: { teams: Teams; delta: number }[] = [];
  // History can publish complete play-by-play without the optional fullLog
  // checkbox. Verify the running score independently of manual box totals.
  const end = result.timeline.at(-1);
  const verifiedScore =
    !!(sheet?.complete || sheet?.fullLog) &&
    !!game.score &&
    !!end &&
    end[0] === game.score[0] &&
    end[1] === game.score[1] &&
    !result.conflict &&
    !result.mismatch;
  const reliableSubstitutions =
    sheet?.fullLog ||
    events.every(
      (event, index) =>
        event.kind !== 'sub' ||
        !event.score ||
        event.score.every((value, side) => value === result.timeline[index][side]),
    );
  const consistent =
    verifiedScore &&
    reliableSubstitutions &&
    confirmed.every(Boolean) &&
    result.all
      .flat()
      .every((id) =>
        CORE.every((key) => (result.eventLines[id][key] ?? 0) === (result.lines[id][key] ?? 0)),
      );
  const clutch: Lines = {},
    run: number[] = [];
  let winner = 0,
    helper = 0,
    previous: Score | undefined = [0, 0];
  const boundary = (end?: Score) => {
    if (previous && end && previous.every((v, i) => v <= end[i])) {
      stints.push({
        teams: [[...active[0]], [...active[1]]],
        delta: end[0] - end[1] - previous[0] + previous[1],
      });
    }
    previous = end;
  };
  let hitTarget = false;
  for (const [i, event] of events.entries()) {
    const before: Score = result.timeline[i - 1] ?? [0, 0],
      after = result.timeline[i];
    if (event.kind === 'sub') {
      boundary(
        verifiedScore && reliableSubstitutions ? before : sheet?.fullLog ? undefined : event.score,
      );
      replace(active, event);
      continue;
    }
    if (!verifiedScore) continue;
    const delta = after[0] - before[0] - (after[1] - before[1]);
    if (delta) run.push(delta);
    if (!consistent || hitTarget) continue;
    if (Math.max(...before) >= 14 && Math.abs(before[0] - before[1]) <= 3) {
      for (const id of active.flat()) clutch[id] ??= {};
      record(clutch, active, event, game.free ?? free, game.basket ?? 2);
    }
    if (Math.max(...after) >= 17) {
      hitTarget = true;
      if (active[game.winner].includes(event.player)) {
        winner = event.player;
        if (
          (event.kind === 'two' || event.kind === 'three') &&
          before[game.winner] + (game.basket ?? 2) + Number(event.kind === 'three') >= 17
        )
          helper = event.other ?? 0;
      }
    }
  }
  boundary(game.score);
  if (result.conflict || (result.mismatch && sheet?.complete)) stints.length = 0;
  const logs = new Map<number, ClutchLog>();
  if (consistent)
    for (const id of result.all.flat()) {
      const line = clutch[id];
      logs.set(id, {
        id: game.id,
        date,
        score: game.score,
        value: line ? clutchValue(line) : undefined,
        winner: id === winner,
        assist: id === helper,
        line: line ?? {},
        played: !!line,
      });
    }
  const teams = teamResults(game, date, result.all, verifiedScore ? run : (game.scoringRun ?? []));
  return {
    full,
    confirmed,
    stints,
    logs,
    teams,
    all: result.all,
    lines: result.lines,
    consistent,
    conflict: result.conflict || result.mismatch,
  };
}
