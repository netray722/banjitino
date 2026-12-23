import type { CourtEvent, Live, Play, Score, ScoreTracker, Sheet } from '../pickup.types';
import { lineup, requireRule } from '../scorebook/box-score';

export function points(e: CourtEvent, basket: number) {
  return e.kind === 'two' ? basket : e.kind === 'three' ? basket + 1 : e.kind === 'free' ? 1 : 0;
}
export function liveScore(tracker?: ScoreTracker): Score {
  const score: Score = [0, 0];
  if (tracker) for (const e of tracker.events) score[e.side] += points(e, tracker.basket);
  return score;
}
export function recordPlay(
  live: Live | undefined,
  event: CourtEvent | 'undo' | 'redo',
  free: boolean,
) {
  const tracker = live?.tracker;
  requireRule(live && tracker && tracker.mode !== 'Quick', 'Live scoring is unavailable.');
  const { events, undone } = tracker;
  if (event === 'undo') {
    requireRule(
      events.length && events.at(-1)?.substitutions === live.changes.length,
      'Cannot undo across a substitution.',
    );
    undone.push(events.pop()!);
    return;
  }
  const e = event === 'redo' ? undone.at(-1) : event;
  requireRule(e && e.substitutions === live.changes.length, 'Check the current lineup.');
  requireRule(
    events.length < 1000 && Math.max(...liveScore(tracker)) < 17,
    'Finish this game or undo the last play.',
  );
  const teams = lineup(live.teams, live.changes);
  requireRule(
    teams.flat().every((id) => id > 0),
    'Refill the open spot first.',
  );
  requireRule(free || e.kind !== 'free', 'Free throws are disabled.');
  if (tracker.mode === 'Advanced')
    requireRule(
      e.player && teams[e.side].includes(e.player),
      'Choose an active player on this team.',
    );
  else requireRule(!e.player && points(e, tracker.basket) > 0, 'Choose a team basket.');
  events.push(e);
  if (event === 'redo') undone.pop();
  else tracker.undone = [];
}
export function liveDraft(live: Live): Sheet {
  const events: Play[] = [];
  let index = 0;
  for (const e of live.tracker!.events) {
    while (index < e.substitutions) events.push(live.changes[index++]);
    events.push({
      player: e.player!,
      kind: e.kind,
      ...(e.kind === 'free' ? { made: 1, attempts: 1 } : {}),
    });
  }
  events.push(...live.changes.slice(index));
  return { events, totals: {}, fullLog: true, complete: false, acknowledged: false };
}
