import type { Game, Sheet, Teams, Play, Roster } from '../../../domain/pickup.types';
import { box, participants } from '../../../domain/scorebook/box-score';

export function initialRoster(game: Game, sheet: Sheet): Roster {
  const starters = sheet.roster?.starters ?? game.roster?.starters ?? game.teams;
  const all = participants(starters, sheet.events);
  const extra = sheet.roster?.subs ?? game.roster?.subs;
  const subs = starters.map((team, i) => [
    ...new Set([...(extra?.[i] ?? []), ...all[i].filter((id) => !team.includes(id))]),
  ]) as Teams;
  return { starters, subs };
}

export function changePlayer(
  sheet: Sheet,
  old: number,
  id: number,
  side: number,
  group: 'starters' | 'subs',
) {
  const next = structuredClone(sheet);
  const roster = next.roster!;
  const team = roster[group][side];
  const index = team.indexOf(old);
  if (old)
    for (const list of [...roster.starters, ...roster.subs]) {
      const i = list.indexOf(old);
      if (i >= 0) list.splice(i, 1);
    }
  if (id) team.splice(index < 0 ? team.length : index, 0, id);
  if (old && old !== id) {
    if (id) {
      if (next.totals[old]) next.totals[id] = next.totals[old];
      for (const e of next.events) {
        if (e.player === -old) e.player = -id;
        for (const key of ['player', 'other', 'blocker', 'rebound', 'foul'] as const)
          if (e[key] === old) e[key] = id;
      }
    } else {
      // Keep linked plays for explicit review. Only isolated stats belong solely to this player.
      next.events = next.events.filter(
        (e) => e.player !== old || e.kind === 'sub' || e.other || e.blocker || e.rebound || e.foul,
      );
    }
    delete next.totals[old];
  }
  next.acknowledged = false;
  return next;
}

// A roster correction can temporarily invalidate a play. Keep its original position for editing.
export function preview(game: Game, sheet: Sheet, free: boolean) {
  const issues = new Map<number, string>();
  try {
    return { result: box(game, sheet, free), issues };
  } catch {
    const events: Play[] = [];
    sheet.events.forEach((e, i) => {
      try {
        box(game, { ...sheet, events: [...events, e] }, free);
        events.push(e);
      } catch (error) {
        issues.set(i, (error as Error).message);
      }
    });
    return { result: box(game, { ...sheet, events }, free), issues };
  }
}
