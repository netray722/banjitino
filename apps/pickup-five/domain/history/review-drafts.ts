import { box, requireRule } from '../scorebook/box-score';
import type { Night, Player, Play, Sheet, Teams } from '../pickup.types';
import type { ReviewFile, ReviewedGame } from './review-file';

function draftSheet(game: ReviewedGame, lookup: (name: string) => number): Sheet {
  const teams = ([white, black]: string[][]): Teams => [white.map(lookup), black.map(lookup)];
  const starters = teams(game.starters),
    subs = teams(game.subs);
  const ids = [...starters.flat(), ...subs.flat()];
  requireRule(new Set(ids).size === ids.length, 'Choose distinct starters and substitutes.');
  let last = -1;
  const recorded = new Set<string>();
  const events = game.events.map((e, index): Play => {
    const { atMs, kind, player, other, rebound, blocker, foul, ...details } = e;
    const check = (valid: boolean, reason: string) =>
      requireRule(valid, 'Play ' + (index + 1) + ' · ' + reason);
    check(atMs >= last && atMs <= game.durationMs, 'Check play order and game duration.');
    const key = JSON.stringify(e);
    check(!recorded.has(key), 'Duplicate play at the same time.');
    recorded.add(key);
    last = atMs;
    const made = kind === 'two' || kind === 'three';
    const miss = kind === 'miss2' || kind === 'miss3';
    check(
      !other || made || ['turnover', 'steal', 'sub'].includes(kind),
      'Unexpected linked player.',
    );
    check(kind !== 'sub' || !!other, 'Choose an incoming player.');
    check(miss || (!rebound && !blocker), 'Link rebounds and blocks to a miss.');
    check(!foul || made || kind === 'shooting', 'Check the foul assignment.');
    check(
      !details.attempts || made || kind === 'shooting' || kind === 'free',
      'Check free throw sequence.',
    );
    check(details.made === undefined || !!details.attempts, 'Enter free throw attempts.');
    check(!details.attempts || details.made !== undefined, 'Confirm free throws made.');
    const play: Play = { kind, player: lookup(player), ...details };
    if (other) play.other = lookup(other);
    if (rebound) play.rebound = lookup(rebound);
    if (blocker) play.blocker = lookup(blocker);
    if (foul) play.foul = lookup(foul);
    return play;
  });
  return {
    roster: { starters, subs },
    events,
    totals: {},
    complete: false,
    fullLog: true,
    acknowledged: false,
  };
}

// The preview and server both resolve registered names against their own current roster.
export function reviewDrafts(night: Night, players: Player[], file: ReviewFile) {
  requireRule(file.date === night.date, 'Select the night dated ' + file.date + '.');
  const names = new Map<string, number>();
  for (const p of players) names.set(p.name, names.has(p.name) ? 0 : p.id);
  const lookup = (name: string) => {
    const id = names.get(name);
    requireRule(id !== undefined, 'Unknown registered name “' + name + '”.');
    requireRule(id > 0, 'Ambiguous registered name “' + name + '”.');
    return id;
  };
  const seen = new Set<number>();
  return file.games.map((entry) => {
    const number = entry.number;
    const game = night.games[number - 1];
    requireRule(game, 'Game ' + number + ' is missing from this night.');
    requireRule(!seen.has(number), 'Duplicate Game ' + number + '.');
    seen.add(number);
    try {
      const sheet = draftSheet(entry, lookup);
      const result = box(game, sheet, night.free, true);
      requireRule(
        result.score.every((v, i) => v === entry.reviewedScore[i]),
        'Plays total ' +
          result.score.join('–') +
          ' but the file says ' +
          entry.reviewedScore.join('–') +
          '.',
      );
      const starters = game.draft?.roster?.starters ?? game.roster?.starters ?? game.teams;
      const changed = starters.some(
        (team, i) =>
          team.length !== 5 || team.some((id) => !sheet.roster!.starters[i].includes(id)),
      );
      const winnerConflict = result.score[game.winner] <= result.score[1 - game.winner];
      return { game, entry, sheet, changed, winnerConflict, mismatch: result.mismatch };
    } catch (error) {
      throw new Error('Game ' + number + ' · ' + (error as Error).message);
    }
  });
}
