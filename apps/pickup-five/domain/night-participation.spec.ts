import { apply } from './league';
import { EMPTY } from './pickup.constants';
import { participation } from './membership/participation';
import { seasonBoard } from './leaders/standings';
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
      playerStatistics(league, viewer, { type: 'viewBoard', night: 8, ranked: true }).find(
        (r) => r.id === 6,
      ),
    ).toMatchObject({ wins: 1, gp: 1 });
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
