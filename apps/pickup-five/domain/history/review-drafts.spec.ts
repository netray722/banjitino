import { apply } from '../league';
import { EMPTY } from '../pickup.constants';
import { reviewFile } from './review-file';
import { reviewDrafts } from './review-drafts';

function setup() {
  const league = structuredClone(EMPTY);
  const date = '2027-01-10';
  apply(
    league,
    { type: 'night', season: 0, free: false, name: 'Friday', date, historical: true },
    'admin',
  );
  const starters = [
    ['A', 'B', 'C', 'D', 'E'],
    ['F', 'G', 'H', 'I', 'J'],
  ];
  for (const name of [...starters.flat(), '安'])
    apply(league, { type: 'register', player: { name, positions: [] } }, 'admin');
  const night = league.nights[0];
  apply(
    league,
    {
      type: 'backfill',
      id: night.id,
      winner: 0,
      score: [2, 0],
      teams: [
        [2, 3, 4, 5, 6],
        [7, 8, 9, 10, 11],
      ],
    },
    'admin',
  );
  const game = night.games[0];
  const file = reviewFile.parse({
    format: 'pickup-five-review-v1',
    date,
    games: [
      {
        number: 1,
        starters,
        subs: [['安'], []],
        durationMs: 18000,
        reviewedScore: [2, 0],
        events: [
          { atMs: 50, kind: 'miss2', player: 'G', blocker: 'A', rebound: 'B' },
          { atMs: 100, kind: 'sub', player: 'A', other: '安' },
          { atMs: 300, kind: 'two', player: '安', other: 'B' },
        ],
      },
    ],
  });
  const command = {
    type: 'importDrafts',
    id: night.id,
    file,
    targets: [{ id: game.id, replace: false }],
  };
  return {
    league,
    night,
    game,
    file,
    entry: file.games[0],
    command,
    preview: () => reviewDrafts(night, league.players, file),
  };
}

describe('Reviewed play-by-play', () => {
  it('previews without writing and saves only under the appropriate permissions', () => {
    const { league, game, command, preview } = setup();
    expect(preview()[0]).toMatchObject({ changed: false, mismatch: false, winnerConflict: false });
    expect(game.draft).toBeUndefined();
    expect(() => apply(league, command, 'player', ['history', 'recordStats'])).toThrow(/permitted/);
    expect(() => apply(league, command, 'player', ['history', 'lineups', 'editStats'])).toThrow(
      /permitted/,
    );
    apply(league, command, 'player', ['history', 'lineups', 'recordStats']);
    expect(game.draft?.events[2]).toEqual({ kind: 'two', player: 12, other: 3 });
    command.targets[0].replace = true;
    expect(() => apply(league, command, 'player', ['history', 'lineups', 'recordStats'])).toThrow(
      /permitted/,
    );
    apply(league, command, 'player', ['history', 'lineups', 'editStats']);
  });
  it('warns on a lineup or winner difference without changing official results', () => {
    const { entry, game, preview } = setup();
    entry.starters[0][4] = 'J';
    entry.starters[1][4] = 'E';
    game.score = [0, 3];
    game.winner = 1;
    expect(preview()[0]).toMatchObject({ changed: true, mismatch: true, winnerConflict: true });
    expect(game.score).toEqual([0, 3]);
  });
  it('rejects conflicting names and wrong nights or targets', () => {
    const { league, command, file, entry, preview } = setup();
    command.targets[0].id++;
    expect(() => apply(league, command, 'admin')).toThrow(/changed/);
    file.games.push(entry);
    expect(preview).toThrow(/Duplicate Game/);
    file.games.pop();
    league.players.push({ ...league.players[0], id: 80 });
    expect(preview).toThrow(/Ambiguous/);
    file.date = '2027-01-11';
    expect(preview).toThrow(/night dated/);
  });
  it('validates substitutions, event order, roles, scores and roster uniqueness', () => {
    const { entry, preview } = setup();
    const e = entry.events[2];
    e.other = 'A';
    expect(preview).toThrow(/teammate/);
    e.other = 'G';
    expect(preview).toThrow(/teammate/);
    e.other = 'B';
    e.atMs = 99;
    expect(preview).toThrow(/order/);
    e.atMs = 18001;
    expect(preview).toThrow(/duration/);
    e.atMs = 18000;
    e.rebound = 'E';
    expect(preview).toThrow(/miss/);
    delete e.rebound;
    entry.reviewedScore = [3, 0];
    expect(preview).toThrow(/total/);
    entry.subs[1].push('A');
    expect(preview).toThrow(/distinct/);
  });
  it('rejects draft markers, backups and empty games', () => {
    const { file, entry } = setup();
    expect(reviewFile.safeParse({ league: {} }).success).toBe(false);
    expect(reviewFile.safeParse({ ...file, publish: true }).success).toBe(false);
    expect(reviewFile.safeParse({ ...file, games: [{ ...entry, events: [] }] }).success).toBe(
      false,
    );
    expect(
      reviewFile.safeParse({
        ...file,
        games: [{ ...entry, events: [{ ...entry.events[0], confirmed: false }] }],
      }).success,
    ).toBe(false);
  });
  it('rejects double-counted events and attempts on a substitution', () => {
    const { entry, preview } = setup();
    entry.events.unshift({ ...entry.events[0] });
    expect(preview).toThrow(/Duplicate play/);
    entry.events.shift();
    entry.events[1].attempts = 1;
    entry.events[1].made = 0;
    expect(preview).toThrow(/free throw sequence/);
  });
});
