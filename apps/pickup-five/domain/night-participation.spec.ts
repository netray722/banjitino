import { apply } from './league';
import { BLANK, EMPTY } from './pickup.constants';
import { participation } from './membership/participation';
import { seasonBoard, statisticsRows } from './leaders/standings';
import { leagueView } from '../server/member-privacy';
import { playerStatistics } from '../server/player-statistics';

const viewer = { role: 'admin' as const, owner: true, can: () => true, subject: 1 };
function setup() {
  const league = structuredClone(EMPTY);
  const send = (type: string, values: Record<string, unknown> = {}) =>
    apply(league, { type, ...values }, 'admin');
  const night = (season = 0, date = '2026-01-20') =>
    send('night', { season, name: 'Friday', date, historical: false, free: false });
  for (const name of ['Alex', 'Robin', 'Jules'])
    send('register', { player: { name, positions: [] } });
  return { league, send, night };
}
describe('Night participation', () => {
  it('shares calculated lines without drafts, substitution notes or play logs with nonparticipants', () => {
    const { league, send, night } = setup();
    night();
    send('closeNight');
    send('backfill', { id: 4, teams: [[1], [2]], winner: 0 });
    const game = league.nights[0].games[0];
    game.score = [2, 0];
    game.draft = { ...BLANK, totals: { 2: { pts: 11 } } };
    const member = { role: 'player' as const, subject: 3, owner: false, can: () => false };
    expect(leagueView(league, member).nights[0].games).toEqual([]);
    game.published = {
      ...BLANK,
      fullLog: true,
      complete: true,
      events: [{ kind: 'two', player: 1, note: 'private' }],
    };
    const visible = leagueView(league, member);
    const shared = visible.nights[0].games[0];
    expect(shared.sharedBox?.lines[1]).toMatchObject({ pts: 2, pm: 2 });
    expect(shared.sharedBox?.lines[2]).toMatchObject({ pts: 0, pm: -2 });
    expect(shared.draft).toBeUndefined();
    expect(shared.published).toBeUndefined();
    expect(JSON.stringify(shared)).not.toContain('private');
    expect(visible.nights[0].attendance).toEqual([]);
    const statistics = (nights: typeof league.nights) =>
      statisticsRows(nights).map(({ id, totals, averages, coverage, advanced }) => ({
        id,
        totals,
        averages,
        coverage,
        advanced,
      }));
    expect(statistics(visible.nights)).toEqual(statistics(league.nights));
  });
  it('runs between seasons without adding a season, then leaves an active season untouched', () => {
    const { league, send, night } = setup();
    night();
    send('register', { player: { name: 'Guest', positions: [] }, checkIn: true });
    send('closeNight');
    send('backfill', { id: 4, teams: [[1], [5]], winner: 0 });
    expect(participation(league, 5).directory[5]).toEqual({ nights: 1, games: 1, seasons: 0 });
    send('season', { name: 'Spring', date: '2026-01-21' });
    night(0, '2026-01-25');
    expect(() => night(7, '2026-01-25')).toThrow(/one night/);
    send('closeNight');
    expect(league.previous).toEqual({});
    expect(league.seasons[0].end).toBeUndefined();
    expect(send('restore', { data: league })).toEqual(league);
  });
  it('uses the same league roster for both night types without season signup', () => {
    const { league, send, night } = setup();
    send('season', { name: 'Winter', date: '2026-01-01' });
    night(4);
    apply(
      league,
      { type: 'register', player: { name: 'New', positions: [] }, checkIn: true },
      'admin',
      ['register', 'checkIn'],
    );
    send('closeNight');
    send('backfill', { id: 5, teams: [[1], [6]], winner: 0 });
    const before = seasonBoard(league, 4);
    night(0, '2026-01-21');
    send('checkIn', { id: 6 });
    send('closeNight');
    send('backfill', { id: 8, teams: [[1], [6]], winner: 1 });
    expect(seasonBoard(league, 4)).toEqual(before);
    expect(participation(league, 6).directory[6]).toEqual({ seasons: 1, nights: 2, games: 2 });
    expect(
      playerStatistics(league, viewer, { type: 'viewBoard', season: 4 }).find((r) => r.id === 6),
    ).toMatchObject({ wins: 0, gp: 1 });
    expect(
      playerStatistics(league, viewer, { type: 'viewBoard', season: 0 }).find((r) => r.id === 6),
    ).toMatchObject({ wins: 1, gp: 2 });
    expect(
      playerStatistics(league, viewer, { type: 'viewBoard', night: 8 }).find((r) => r.id === 6),
    ).toMatchObject({ wins: 1, gp: 1 });
    expect(() =>
      playerStatistics(league, viewer, { type: 'viewBoard', night: 8, ranked: true }),
    ).toThrow(/not permitted/);
  });
  it('corrects night type without changing the games', () => {
    const { league, send, night } = setup();
    send('season', { name: 'Winter', date: '2026-01-01' });
    night();
    send('closeNight');
    send('backfill', { id: 5, teams: [[1], [3]], winner: 0 });
    const edit = { id: 5, season: 4, name: 'Friday', date: '2026-01-20' };
    expect(() => send('editNight', { ...edit, date: '2025-12-20' })).toThrow(/within/);
    expect(league.nights[0].season).toBe(0);
    send('editNight', edit);
    expect(seasonBoard(league, 4)).toHaveLength(2);
    send('editNight', { ...edit, season: 0 });
    expect(seasonBoard(league, 4)).toHaveLength(0);
    expect(league.nights[0].games).toHaveLength(1);
    expect(send('restore', { data: league })).toEqual(league);
  });
  it('restores a deleted Open Night without a parent season and keeps it outside an archive', () => {
    const { league, send, night } = setup();
    send('season', { name: 'Winter', date: '2026-01-01' });
    night();
    send('closeNight');
    send('backfill', { id: 5, teams: [[1], [2]], winner: 0 });
    send('closeSeason', { id: 4, date: '2026-01-31' });
    send('removeHistory', { id: 5 });
    expect(send('restore', { data: league })).toEqual(league);
    send('restoreHistory', { id: 5 });
    expect(league.seasons[0].archive).toEqual([]);
    const edit = { id: 5, date: '2026-01-20', name: 'Winter pickup' };
    send('editNight', { ...edit, season: 4 });
    expect(league.seasons[0].archive).toHaveLength(2);
    send('editNight', { ...edit, season: 0 });
    expect(league.seasons[0].archive).toEqual([]);
    expect(participation(league, 1).directory[1]).toEqual({ games: 1, nights: 1, seasons: 0 });
  });
});
