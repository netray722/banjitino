import { apply } from './league';
import { leagueView } from '../server/member-privacy';
import { participation } from './membership/participation';
import type { LeagueViewer } from './membership/membership.types';
const playerView: LeagueViewer = {
  role: 'player',
  subject: 1,
  owner: false,
  can: (...keys) => keys.includes('history') || keys.includes('court'),
};
import { EMPTY, BLANK } from './pickup.constants';
import { ordered, waiting } from './court/rotation';
import { splits } from './court/balance';
import { lineup } from './scorebook/box-score';
import { board } from './leaders/standings';
import type { Side } from './pickup.types';
function setup(count: number) {
  const l = structuredClone(EMPTY);
  const send = (type: string, params: Record<string, unknown> = {}) =>
    apply(l, { type, ...params }, 'admin');
  send('season', { name: 'A', date: '2026-01-01' });
  send('night', { name: 'B', season: 1, date: '2026-02-01', historical: false, free: false });
  const join = () => {
    send('register', { player: { name: 'Player ' + l.serial, positions: [], rating: 3 } });
    send('checkIn', { id: l.serial });
    return l.serial;
  };
  for (let i = 0; i < count; i++) join();
  const n = l.nights[0];
  const play = (winner: Side) => {
    send('start');
    send('finish', { winner });
  };
  return { l, n, send, join, play };
}
it('assigns one permanent card edition per season, starting at the current season', () => {
  const league = structuredClone(EMPTY);
  const start = (year: number) =>
    apply(league, { type: 'season', name: String(year), date: year + '-01-01' }, 'admin');
  start(2025);
  expect(league.seasons[0].cardEdition).toBe(1);
  // A pre-redesign season can have a legacy layout and no edition.
  delete league.seasons[0].cardEdition;
  league.seasons[0].layout = 'Blacktop';
  for (const year of [2026, 2027, 2028]) {
    apply(
      league,
      { type: 'closeSeason', id: league.seasons.at(-1)!.id, date: year - 1 + '-12-31' },
      'admin',
    );
    start(year);
  }
  expect(leagueView(league, playerView).seasons.map((s) => s.cardEdition ?? 1)).toEqual([
    1, 2, 3, 4,
  ]);
});

describe('Lineup review', () => {
  it('lets an organizer swap protected winners from either side and undo each change', () => {
    const { n, send, play, l } = setup(18);
    play(1);
    const original = structuredClone(n.proposal!);
    const queue = waiting(n).map((p) => p.id);
    const [a, b] = original[1];
    send('swap', { a, b: original[0][0] });
    expect(n.stay).not.toContain(a);
    expect(n.proposal![0][0]).toBe(a);
    expect(waiting(n).map((p) => p.id)).toEqual(queue);
    send('swap', { a: b, b: queue.at(-1) });
    expect(waiting(n).map((p) => p.id)).toEqual([...queue.slice(0, -1), b]);
    expect(n.stay).not.toContain(b);
    expect(leagueView(l, playerView).nights[0].review).toBeUndefined();
    const restored = send('restore', { data: structuredClone(l) });
    expect(restored.nights[0].proposal).toEqual(n.proposal);
    apply(restored, { type: 'undoSwap' }, 'admin');
    expect(waiting(restored.nights[0]).map((p) => p.id)).toEqual(queue);
    send('undoSwap');
    expect(n.stay).toContain(b);
    send('undoSwap');
    expect(n.proposal).toEqual(original);
    expect(n.stay).toEqual(original[1]);
    expect(waiting(n).map((p) => p.id)).toEqual(queue);
    expect(() => send('undoSwap')).toThrow();
  });
  it('keeps the chosen ten through rebalance and preserves the other nine through attendance changes', () => {
    const { n, send, play, join } = setup(16);
    play(0);
    const a = n.proposal![1][0],
      b = waiting(n).at(-1)!.id;
    send('swap', { a, b });
    const manual = structuredClone(n.proposal!);
    const queue = waiting(n).map((p) => p.id);
    send('rebalance');
    expect(new Set(n.proposal!.flat())).toEqual(new Set(manual.flat()));
    expect(waiting(n).map((p) => p.id)).toEqual(queue);
    expect(n.stay.length).toBeLessThan(5);
    send('undoSwap');
    expect(n.proposal).toEqual(manual);
    join();
    expect(n.proposal).toEqual(manual);
    expect(() => send('undoSwap')).toThrow();
    const next = waiting(n)[0].id;
    send('checkout', { id: manual[0][2] });
    expect(n.proposal![1]).toEqual(manual[1]);
    expect(n.proposal![0]).toEqual([...manual[0].filter((id) => id !== manual[0][2]), next]);
  });
  it('retains a manual split when attendance drops below ten', () => {
    const { n, send, join } = setup(10);
    send('swap', { a: n.proposal![1][1], b: n.proposal![0][4] });
    const [white, black] = structuredClone(n.proposal!);
    send('checkout', { id: black.pop() });
    expect(n.proposal).toBeUndefined();
    expect(() => send('start')).toThrow();
    const id = join();
    expect(n.proposal).toEqual([white, [...black, id]]);
    expect(() => send('undoSwap')).toThrow();
  });
  it('holds a warm-up player behind newcomers, skips them for a ready sub and resets after play', () => {
    const { n, send, play } = setup(18);
    play(0);
    const a = n.proposal![1][0],
      q = waiting(n);
    send('swap', { a, b: q.at(-1)!.id });
    expect(waiting(n).map((p) => p.id)).toEqual([
      q[0].id,
      q[1].id,
      q[2].id,
      a,
      ...q.slice(3, -1).map((p) => p.id),
    ]);
    for (const spot of q.slice(0, 3)) send('checkout', { id: spot.id });
    send('start', { mode: 'Live', basket: 1 });
    expect(n.review).toBeUndefined();
    const out = n.active!.teams[0][0];
    send('sub', { id: out });
    expect(n.active!.changes[0].other).toBe(q[3].id);
    expect(waiting(n).at(-1)!.id).toBe(out);
    send('score', { event: { kind: 'two', side: 1, substitutions: 1 } });
    send('finish', { winner: 1 });
    expect(n.proposal!.flat()).toContain(a);
    expect(n.spots.find((p) => p.id === a)?.queue).toBeUndefined();
    expect(n.setup).toEqual({ mode: 'Live', basket: 1 });
  });
  it('falls back to a warming newcomer and retains their queue credit after a substitute loss', () => {
    const { n, send, l } = setup(11);
    const a = n.proposal![0][0];
    send('swap', { a, b: waiting(n)[0].id });
    send('start');
    send('sub', { id: n.active!.teams[1][0] });
    expect(n.active!.changes[0].other).toBe(a);
    send('finish', { winner: 0 });
    expect(board(l.nights).find((r) => r.id === a)?.gp).toBe(1);
    expect(n.spots.find((p) => p.id === a)?.played).toBe(0);
    expect(n.proposal![1]).toContain(a);
  });
  it('rejects invalid starters, teammates, unauthorized edits and changes during play', () => {
    const { n, send, l } = setup(12);
    const [a, b] = n.proposal![0],
      id = waiting(n)[0].id;
    for (const pair of [
      { a, b },
      { a, b: 999 },
      { a: id, b: a },
      { a, b: a },
    ])
      expect(() => send('swap', pair)).toThrow();
    for (const type of ['swap', 'rebalance', 'undoSwap'])
      expect(() => apply(l, { type, a, b: id }, 'player')).toThrow(/permitted/);
    send('start');
    for (const type of ['swap', 'rebalance', 'undoSwap'])
      expect(() => send(type, { a, b: id })).toThrow();
  });
});

describe('Court rotation', () => {
  it('keeps a newly arrived waiter when a result is undone', () => {
    const { n, join, play, send } = setup(10);
    play(0);
    const id = join();
    send('undo');
    expect(waiting(n).map((s) => s.id)).toEqual([id]);
  });
  it('protects a returning player’s history and uses the next waiter to replace a winner', () => {
    const { n, send, play } = setup(16);
    play(1);
    const first = n.proposal![0][0],
      winner = n.proposal![1][0];
    send('checkout', { id: winner });
    expect(n.proposal![1]).toContain(first);
    send('checkIn', { id: winner });
    expect(waiting(n).at(-1)).toMatchObject({ id: winner, played: 1 });
  });
  it('qualifies complete records and refreshes a closed season archive after corrections', () => {
    const { l, n, send, play } = setup(10);
    for (let i = 0; i < 5; i++) {
      play(0);
      const g = n.games.at(-1)!;
      send('sheet', {
        id: g.id,
        publish: true,
        sheet: {
          ...BLANK,
          fullLog: true,
          complete: true,
          events: [{ kind: 'three', player: g.teams[0][0] }],
        },
      });
    }
    send('closeNight');
    send('closeSeason', { id: 1, date: '2026-03-01' });
    const archived = l.seasons[0].archive!;
    expect(archived.every((r) => r.eligible && Number.isFinite(r.mvp))).toBe(true);
    send('result', { id: n.games[0].id, winner: 1, score: [0, 3] });
    expect(l.seasons[0].archive).not.toEqual(archived);
    send('archive', { id: 1 });
    expect(l.seasons[0].archive!.some((r) => r.eligible)).toBe(false);
  });
  it('stops at nine, takes the first ten and evaluates 126 unique splits', () => {
    const { n, join, l } = setup(9);
    expect(n.proposal).toBeUndefined();
    while (l.players.length < 18) join();
    expect(new Set(n.proposal!.flat())).toEqual(new Set(l.players.slice(0, 10).map((p) => p.id)));
    expect(splits(n.proposal!.flat())).toHaveLength(126);
    expect(waiting(n).map((p) => p.id)).toEqual(l.players.slice(10).map((p) => p.id));
  });
  it('gives one and ten games the same priority', () => {
    const spot = { played: 10, streak: 0, returns: 0, ticket: 1, id: 1 };
    expect(
      ordered([
        spot,
        { ...spot, ticket: 2, id: 2, played: 1 },
        { ...spot, ticket: 3, id: 3, played: 0 },
      ]).map((p) => p.id),
    ).toEqual([3, 1, 2]);
  });
  it('keeps White once and gives all three waiters a place with thirteen', () => {
    const { n, play } = setup(13);
    const first = n.proposal!;
    const queue = waiting(n);
    play(0);
    expect(n.proposal![0]).toEqual(first[0]);
    expect(n.proposal![1]).toEqual(expect.arrayContaining(queue.map((p) => p.id)));
    expect(n.proposal![1].filter((id) => first[1].includes(id))).toHaveLength(2);
  });
  it('rests repeat winners at fifteen and remixes at ten', () => {
    for (const size of [10, 15]) {
      const { n, play } = setup(size);
      const black = n.proposal![1];
      play(1);
      play(1);
      expect(n.proposal!.some((team) => team.every((id) => black.includes(id)))).toBe(false);
      if (size === 15) expect(new Set(waiting(n).map((p) => p.id))).toEqual(new Set(black));
    }
  });
  it('credits a losing substitute without erasing their newcomer ticket', () => {
    const { n, l, join, send } = setup(12);
    send('start');
    const first = waiting(n)[0];
    const id = n.active!.teams[1][0];
    send('sub', { id, score: [2, 0] });
    join();
    send('finish', { winner: 0, score: [9, 7] });
    expect(n.spots.find((s) => s.id === first.id)).toMatchObject({
      ticket: first.ticket,
      played: 0,
      streak: 1,
    });
    expect(board(l.nights).find((r) => r.id === first.id)).toMatchObject({ gp: 1, wins: 0 });
    expect(n.proposal![1][0]).toBe(first.id);
    expect(n.spots.find((s) => s.id === id)?.played).toBe(1);
  });
  it('splits a partial winning lineup without granting a third consecutive appearance', () => {
    const { n, send, play } = setup(18);
    play(0);
    send('start');
    const id = n.active!.teams[0][0],
      next = waiting(n)[0].id;
    send('sub', { id });
    send('finish', { winner: 0 });
    expect(n.stay).toEqual([next]);
    expect(n.proposal![0]).toContain(next);
  });
  it('pauses, refills and cancels while retaining new arrivals and departures', () => {
    const { n, send, join } = setup(10);
    send('start');
    const id = n.active!.teams[0][2];
    send('checkout', { id });
    expect(lineup(n.active!.teams, n.active!.changes)[0]).toContain(-id);
    const replacement = join();
    send('sub', { id: -id });
    expect(lineup(n.active!.teams, n.active!.changes)[0]).toContain(replacement);
    send('cancel');
    expect(n.spots.map((s) => s.id)).not.toContain(id);
    expect(n.spots.map((s) => s.id)).toContain(replacement);
    expect(n.games).toHaveLength(0);
  });
  it('undo restores the live game and exact spots, then expires at start', () => {
    const { n, send } = setup(15);
    send('start');
    const before = structuredClone(n.spots),
      active = structuredClone(n.active);
    send('finish', { winner: 1 });
    send('undo');
    expect(n.spots).toEqual(before);
    expect(n.active).toEqual(active);
    send('finish', { winner: 1 });
    send('start');
    expect(() => send('undo')).toThrow();
  });
  it('round trips an active backup and blocks an invalid restore', () => {
    const { l, send } = setup(12);
    send('start');
    expect(send('restore', { data: JSON.parse(JSON.stringify(l)) })).toEqual(l);
    expect(() => send('restore', { data: { ...l, players: [] } })).toThrow();
  });
  it('protects organizer operations and removes private data from ordinary member reads', () => {
    const { l, n, play, send } = setup(10);
    play(0);
    send('sheet', { id: n.games[0].id, sheet: BLANK, publish: false });
    const view = leagueView(l, playerView);
    expect(view.players[0].rating).toBeUndefined();
    expect(view.nights[0].undo).toBeUndefined();
    expect(view.nights[0].games[0].draft).toBeUndefined();
    expect(() => apply(l, { type: 'start' }, 'player')).toThrow();
    expect(() => apply(l, { type: 'checkIn', id: 1 }, 'public')).toThrow();
  });
});

describe('Player management', () => {
  it('preserves #00 alongside #0 through registration and backup restore', () => {
    const { send, l } = setup(1);
    const player = { name: 'Double Zero', positions: [], jersey: '00' };
    send('register', { player });
    expect(() => send('register', { player })).toThrow(/unavailable/);
    expect(() => send('register', { player: { ...player, jersey: '000' } })).toThrow();
    const restored = send('restore', { data: structuredClone(l) });
    expect(restored.players.map((p) => p.jersey)).toEqual([0, '00']);
  });
  it('registers and checks in atomically and accepts jersey zero', () => {
    const { send, n, l } = setup(0);
    const player = { name: 'Zero', positions: [], jersey: 0 };
    send('register', { player, checkIn: true });
    expect(n.spots[0].id).toBe(l.players[0].id);
    expect(l.players[0].jersey).toBe(0);
    expect(() => send('register', { player })).toThrow(/unavailable/);
    send('register', { player: { name: 'Later', positions: [] } });
    expect(n.spots).toHaveLength(1);
    send('closeNight');
    expect(() =>
      send('register', { checkIn: true, player: { name: 'Late', positions: [] } }),
    ).toThrow();
    expect(l.players).toHaveLength(2);
  });
  it('protects live players, archives history and requires a free jersey to restore', () => {
    const { l, n, send, play } = setup(10);
    const { id, jersey } = l.players[0];
    expect(() => send('deletePlayer', { id })).toThrow(/out/);
    play(0);
    send('checkout', { id });
    send('deletePlayer', { id });
    expect(l.players[0].archived).toBe(true);
    expect(n.games[0].teams.flat()).toContain(id);
    expect(() => send('checkIn', { id })).toThrow(/Restore/);
    send('register', { player: { name: 'New', jersey, positions: [] } });
    expect(() => send('restorePlayer', { id })).toThrow();
    send('restorePlayer', { id, jersey: '00' });
    expect(l.players[0].jersey).toBe('00');
    expect(l.players[0].archived).toBeUndefined();
    expect(send('restore', { data: l })).toEqual(l);
  });
  it('removes attendance-only players without leaving references in a backup', () => {
    const { l, n, send } = setup(1);
    const id = l.players[0].id;
    send('checkout', { id });
    send('deletePlayer', { id });
    expect(n.attendance).toEqual([]);
    expect(n.departed).toEqual([]);
    expect(l.players).toEqual([]);
    expect(send('restore', { data: l })).toEqual(l);
  });
  it('enforces separate registration, check-in, score and edit permissions', () => {
    const { l, n, play } = setup(10);
    const player = { name: 'New', positions: [] };
    expect(() =>
      apply(l, { type: 'register', player, checkIn: true }, 'admin', ['register']),
    ).toThrow();
    expect(() =>
      apply(l, { type: 'profile', id: l.players[0].id, player }, 'admin', ['register']),
    ).toThrow();
    play(0);
    const draft = { type: 'sheet', id: n.games[0].id, sheet: BLANK, publish: false };
    apply(l, draft, 'admin', ['recordStats']);
    expect(() => apply(l, draft, 'admin', ['recordStats'])).toThrow();
    expect(() => apply(l, { ...draft, publish: true }, 'admin', ['editStats'])).toThrow();
    expect(() =>
      apply(l, { ...draft, publish: true, sheet: { ...BLANK, fullLog: true } }, 'admin', [
        'publishStats',
      ]),
    ).toThrow();
  });
});

describe('Live court scoring', () => {
  it('allows a one-point win at 17 and keeps the score when undoing a result', () => {
    const { n, send } = setup(10);
    send('start', { mode: 'Live' });
    for (const side of [0, 1])
      for (let i = 0; i < 8; i++) send('score', { event: { side, kind: 'two', substitutions: 0 } });
    send('correctPlay', { direction: 'undo' });
    send('score', { event: { side: 1, kind: 'three', substitutions: 0 } });
    expect(() => send('score', { event: { side: 0, kind: 'two', substitutions: 0 } })).toThrow();
    expect(() => send('finish', { winner: 1, score: [16, 18] })).toThrow();
    send('finish', { winner: 1 });
    expect(n.games[0].score).toEqual([16, 17]);
    send('undo');
    expect(n.active?.tracker?.events).toHaveLength(16);
  });
  it('retains a winning three from 16 and enforces record and finish permissions', () => {
    const { l, n, send } = setup(10);
    send('start', { mode: 'Live' });
    const play = { type: 'score', event: { side: 0, kind: 'two', substitutions: 0 } };
    expect(() => apply(l, play, 'player')).toThrow();
    for (let i = 0; i < 8; i++) apply(l, play, 'admin', ['recordStats']);
    send('score', { event: { side: 0, kind: 'three', substitutions: 0 } });
    send('correctPlay', { direction: 'undo' });
    send('correctPlay', { direction: 'redo' });
    expect(() => apply(l, { type: 'finish', winner: 0 }, 'admin', ['recordStats'])).toThrow();
    send('finish', { winner: 0 });
    expect(n.games[0].score).toEqual([19, 0]);
  });
  it('builds an unpublished player draft with substitutions and rejects wrong-team entries', () => {
    const { l, n, send } = setup(11);
    send('start', { mode: 'Advanced', basket: 1 });
    const player = n.active!.teams[0][0];
    const event = { player, side: 0, kind: 'three', substitutions: 0 };
    expect(() => send('score', { event: { ...event, side: 1 } })).toThrow();
    expect(() => send('score', { event: { ...event, kind: 'free' } })).toThrow();
    send('score', { event });
    send('sub', { id: player });
    expect(() => send('correctPlay', { direction: 'undo' })).toThrow();
    const next = n.active!.changes[0].other!;
    send('score', { event: { ...event, player: next, kind: 'block', substitutions: 1 } });
    send('score', { event: { ...event, player: next, kind: 'two', substitutions: 1 } });
    send('finish', { winner: 0 });
    const game = n.games[0];
    expect(game.score).toEqual([3, 0]);
    expect(game.draft?.events.map((e) => e.kind)).toEqual(['three', 'sub', 'block', 'two']);
    expect(leagueView(l, playerView).nights[0].games[0].draft).toBeUndefined();
    send('sheet', { id: game.id, sheet: game.draft, publish: true });
    expect(board([n]).find((r) => r.id === next)?.totals).toMatchObject({ pts: 1, blk: 1 });
  });
});

it('limits positive Chemistry and challenging Rivals to three, counting games without stats', () => {
  const { l, n } = setup(12);
  n.attendance = [1];
  n.games = [];
  const pair = (id: number, wins: number, total: number, against: boolean) => {
    for (let i = 0; i < total; i++)
      n.games.push({
        id: n.games.length + 1,
        teams: against ? [[1], [id]] : [[1, id], [99]],
        winner: i < wins ? 0 : 1,
        changes: [],
      });
  };
  for (const against of [false, true]) {
    for (let i = 0; i < 4; i++) pair(2 + i, against ? i : 10 - i, 10, against);
    pair(6, 2, 4, against);
    pair(7, 5, 10, against);
  }
  const data = participation(l, 1);
  expect(data.chemistry.map((m) => m.id)).toEqual([2, 3, 4]);
  expect(data.rivals.map((m) => m.id)).toEqual([2, 3, 4]);
  expect(data.directory[1]).toEqual({ games: 108, nights: 1, seasons: 1 });
});
