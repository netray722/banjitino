import { CORE } from '../pickup.constants';
import type { Game, Key, Line, Lines, Play, Score, Sheet, Side, Teams } from '../pickup.types';

export function requireRule(valid: unknown, reason: string): asserts valid {
  if (!valid) throw new Error(reason);
}
export function replace(teams: Teams, event: Play) {
  const side: Side = teams[0].includes(event.player) ? 0 : 1;
  const slot = teams[side].indexOf(event.player);
  requireRule(
    slot >= 0 && (!event.other || !teams.flat().includes(event.other)),
    'Check the substitution lineup.',
  );
  teams[side][slot] = event.other || -event.player;
}
export function lineup(start: Teams, events: Play[]) {
  const teams = structuredClone(start);
  for (const event of events) if (event.kind === 'sub') replace(teams, event);
  return teams;
}
export function participants(start: Teams, events: Play[]) {
  const active = structuredClone(start);
  const all = structuredClone(start);
  for (const e of events)
    if (e.kind === 'sub') {
      const side: Side = active[0].includes(e.player) ? 0 : 1;
      if (e.other) {
        requireRule(!all[1 - side].includes(e.other), 'Players cannot switch teams during a game.');
        if (!all[side].includes(e.other)) all[side].push(e.other);
      }
      replace(active, e);
    }
  return all;
}
function add(line: Line, key: Key, n = 1) {
  line[key] = (line[key] ?? 0) + n;
}
export function record(lines: Lines, active: Teams, e: Play, free: boolean, basket: number) {
  const side: Side = active[0].includes(e.player) ? 0 : 1;
  const team = active[side],
    opponents = active[1 - side];
  const p = lines[e.player];
  requireRule(
    !e.attempts || ['free', 'shooting', 'two', 'three'].includes(e.kind),
    'Check the free throw sequence.',
  );
  requireRule(!e.made || !!e.attempts, 'Enter free throw attempts.');
  requireRule(team.includes(e.player) && e.player > 0, 'Choose a player on court.');
  const same = e.other && e.other !== e.player && team.includes(e.other);
  const opposing = e.other && opponents.includes(e.other);
  if (e.foul) {
    requireRule(opponents.includes(e.foul), 'Choose an opposing defender.');
    add(lines[e.foul], 'pf');
  }
  const three = e.kind === 'three' || e.kind === 'miss3';
  const made = e.kind === 'two' || e.kind === 'three';
  if (made || e.kind === 'miss2' || e.kind === 'miss3') {
    add(p, 'fga');
    if (three) add(p, 'tpa');
    if (made) {
      add(p, 'pts', three ? basket + 1 : basket);
      add(p, 'fgm');
      if (three) add(p, 'tpm');
      if (e.other) {
        requireRule(same, 'Choose an active teammate for the assist.');
        add(lines[e.other], 'ast');
      }
    } else {
      if (e.blocker) {
        requireRule(opponents.includes(e.blocker), 'Choose an active opponent.');
        add(lines[e.blocker], 'blk');
      }
      if (e.rebound) {
        requireRule(active.flat().includes(e.rebound), 'Choose an active rebounder.');
        const r = lines[e.rebound];
        add(r, 'reb');
        add(r, team.includes(e.rebound) ? 'oreb' : 'dreb');
      }
    }
  } else
    switch (e.kind) {
      case 'block':
        add(p, 'blk');
        break;
      case 'assist':
        add(p, 'ast');
        break;
      case 'rebound':
        add(p, 'reb');
        if (e.note === 'Offensive') add(p, 'oreb');
        if (e.note === 'Defensive') add(p, 'dreb');
        break;
      case 'steal':
      case 'turnover':
        requireRule(
          !e.other || !['Traveling', 'Out of bounds'].includes(e.note ?? ''),
          'That turnover cannot have a steal.',
        );
        add(p, e.kind === 'steal' ? 'stl' : 'tov');
        if (e.other) {
          requireRule(opposing, 'Choose an active opponent.');
          add(lines[e.other], e.kind === 'steal' ? 'tov' : 'stl');
        }
        break;
      case 'offensive':
        add(p, 'pf');
        add(p, 'tov');
        break;
      case 'foul':
        add(p, 'pf');
        break;
      case 'shooting':
        requireRule(e.foul, 'Select the player who committed the foul.');
        break;
      case 'free':
        requireRule(e.attempts, 'Enter free throw attempts.');
        break;
    }
  if (e.attempts) {
    requireRule(free && (e.made ?? 0) <= e.attempts, 'Check free throws.');
    add(p, 'fta', e.attempts);
    add(p, 'ftm', e.made ?? 0);
    add(p, 'pts', e.made ?? 0);
  }
  return side;
}
export function shooting(l: Line) {
  return [
    [l.fgm, l.fga],
    [l.tpm, l.tpa],
    [l.ftm, l.fta],
    [l.fgm != null && l.tpm != null ? l.fgm + 0.5 * l.tpm : undefined, l.fga],
  ].map(([m, a]) => (m != null && a ? m / a : undefined));
}
export function validateLine(line: Line) {
  const { fgm, fga, tpm, tpa, ftm, fta, reb, oreb, dreb } = line;
  for (const [a, b] of [
    [fgm, fga],
    [tpm, tpa],
    [tpm, fgm],
    [tpa, fga],
    [ftm, fta],
    [oreb, reb],
    [dreb, reb],
  ]) {
    requireRule(
      a == null || b == null || a <= b,
      'A made or split total exceeds its parent total.',
    );
  }
  requireRule(
    fgm == null || fga == null || tpm == null || tpa == null || fgm - tpm <= fga - tpa,
    'Two-point makes exceed attempts.',
  );
}
// Complete sheets used to omit optional counts. Normalize the calculated copy only.
export function completeCounts(line: Line) {
  line.pf ??= 0;
  if (line.reb == null) line.reb = (line.oreb ?? 0) + (line.dreb ?? 0);
  if (line.reb === 0 && line.oreb == null && line.dreb == null) {
    line.oreb = line.dreb = 0;
  } else if (line.dreb != null && line.dreb <= line.reb) {
    line.oreb ??= line.reb - line.dreb;
  } else if (line.oreb != null && line.oreb <= line.reb) {
    line.dreb ??= line.reb - line.oreb;
  }
  for (const key of CORE) line[key] ??= 0;
}

export function box(game: Game, sheet: Sheet | undefined, free: boolean, check = false) {
  free = game.free ?? free;
  const roster = sheet?.roster ?? game.roster;
  const events = sheet?.events ?? (roster ? [] : game.changes);
  const starters = roster?.starters ?? game.teams;
  if (sheet?.roster) {
    const players = [...starters.flat(), ...sheet.roster.subs.flat()];
    for (const e of events)
      if (e.kind === 'sub' && e.other)
        requireRule(players.includes(e.other), 'Choose a substitute on the roster.');
  }
  const all = participants(starters, events);
  roster?.subs.forEach((team, side) => {
    for (const id of team) {
      requireRule(!all[1 - side].includes(id), 'Players cannot switch teams during a game.');
      if (!all[side].includes(id)) all[side].push(id);
    }
  });
  const active = structuredClone(starters);
  const lines: Lines = {};
  const invalid = new Set<number>();
  const running: Score = [0, 0],
    timeline: Score[] = [];
  let boundary: Score | undefined = [0, 0];
  const stint = (end?: Score) => {
    active.forEach((team, i) =>
      team
        .filter((id) => id > 0)
        .forEach((id) => {
          if (!end || !boundary) invalid.add(id);
          else add(lines[id], 'pm', (i ? -1 : 1) * (end[0] - end[1] - boundary[0] + boundary[1]));
        }),
    );
    boundary = end;
  };
  for (const id of all.flat())
    lines[id] = sheet?.fullLog ? Object.fromEntries(CORE.map((k) => [k, 0])) : {};
  for (const e of events) {
    if (e.kind === 'sub') {
      const current = sheet?.fullLog ? ([...running] as Score) : e.score;
      if (check && current && boundary)
        requireRule(
          current[0] >= boundary[0] && current[1] >= boundary[1],
          'Substitution scores must increase.',
        );
      stint(current);
      replace(active, e);
    } else {
      requireRule(
        active.flat().every((id) => id > 0),
        'Fill all open spots before recording another play.',
      );
      const prev = lines[e.player]?.pts ?? 0;
      const side = record(lines, active, e, free, game.basket ?? 2);
      running[side] += (lines[e.player].pts ?? 0) - prev;
    }
    timeline.push([...running]);
  }
  const eventLines = structuredClone(lines);
  const score: Score = [0, 0];
  if (check)
    requireRule(
      Object.keys(sheet?.totals ?? {}).every((id) => !!lines[+id]),
      'Remove totals for players outside this game.',
    );
  all.forEach((team, side) =>
    team.forEach((id) => {
      const totals = sheet?.totals[id] ?? {};
      const l = lines[id];
      Object.assign(l, totals);
      if (!free) {
        l.ftm = 0;
        l.fta = 0;
      }
      if (l.oreb != null && l.dreb != null) l.reb = l.oreb + l.dreb;
      if (l.fgm != null && l.tpm != null && l.ftm != null)
        l.pts = l.fgm * (game.basket ?? 2) + l.tpm + l.ftm;
      if (check) {
        validateLine(l);
        requireRule(
          totals.pts == null || totals.pts === l.pts,
          'Points disagree with shooting. Clear the direct points override.',
        );
        requireRule(
          totals.reb == null || totals.reb === l.reb,
          'Rebounds disagree with the splits.',
        );
        requireRule(
          !sheet?.complete || CORE.every((k) => l[k] != null),
          'Complete every core field or save a draft.',
        );
      }
      if (sheet?.complete) completeCounts(l);
      score[side] += l.pts ?? 0;
    }),
  );
  const final = game.score ?? (sheet?.fullLog ? score : undefined);
  const mismatch = !!final && (score[0] !== final[0] || score[1] !== final[1]);
  if (check && final && boundary)
    requireRule(
      boundary[0] <= final[0] && boundary[1] <= final[1],
      'A substitution score exceeds the final score.',
    );
  stint(final);
  const conflict = sheet?.fullLog && (running[0] !== score[0] || running[1] !== score[1]);
  for (const id of all.flat()) {
    const l = lines[id];
    if (invalid.has(id)) {
      if (
        final &&
        starters.flat().includes(id) &&
        !events.some((e) => e.kind === 'sub' && e.player === id)
      ) {
        l.pm = (all[0].includes(id) ? 1 : -1) * (final[0] - final[1]);
      } else delete l.pm;
    }
    if (((sheet?.complete || sheet?.fullLog) && mismatch) || conflict) delete l.pm;
  }
  return { lines, eventLines, active, all, score, timeline, mismatch, conflict };
}
export function publish(game: Game, sheet: Sheet, free: boolean) {
  const result = box(game, sheet, free, true);
  if (sheet.complete || sheet.fullLog) {
    requireRule(
      result.score[game.winner] > result.score[1 - game.winner],
      'Resolve the winner conflict before publishing.',
    );
    requireRule(
      !(result.mismatch || result.conflict) || sheet.acknowledged,
      'Acknowledge the score difference before publishing.',
    );
    if (sheet.fullLog && !game.score) game.score = result.score;
  }
  if (sheet.roster || game.roster) {
    const starters = sheet.roster?.starters ?? game.roster!.starters;
    game.roster = {
      starters,
      subs: [
        result.all[0].filter((id) => !starters[0].includes(id)),
        result.all[1].filter((id) => !starters[1].includes(id)),
      ],
    };
  }
  game.published = sheet;
  delete game.draft;
}
