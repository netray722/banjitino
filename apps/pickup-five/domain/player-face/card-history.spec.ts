import { EMPTY } from '../pickup.constants';
import { apply } from '../league';
import { cardHistory } from './card-history';
import type { CardLedger } from './card.types';
import {
  BASE,
  hasAccess,
  seasonBadges,
  seasonGrant,
  GOAL_REWARDS,
  unlocked,
  SEASON_REWARDS,
} from './card';

function sample() {
  const league = structuredClone(EMPTY);
  const send = (type: string, data: Record<string, unknown> = {}) =>
    apply(league, { type, ...data }, 'admin');
  send('season', { name: 'Fall', date: '2026-01-01' });
  for (const name of ['Al', 'Jo', 'Kim', 'Gio', 'Ben', 'Mo', 'Lex'])
    send('register', { player: { name, positions: [] } });
  function night(season = 1, skip = false) {
    send('night', { name: 'Friday', season, free: true, historical: false, date: '2026-01-10' });
    for (const p of league.players) if (!skip || p.id !== 2) send('checkIn', { id: p.id });
    send('closeNight');
  }
  return { league, send, night };
}
it('counts once per closed night, skips open nights, and preserves earned goals after corrections', () => {
  const { league, night, send } = sample();
  const ledger: CardLedger = {};
  for (let i = 0; i < 8; i++) night();
  night(0, true);
  const p = cardHistory(league)(2, ledger);
  expect(p.season).toMatchObject({ attended: 8, streak: 8, checkIns: 56 });
  expect(GOAL_REWARDS.filter((r) => unlocked(r, p))).toHaveLength(4);
  expect(seasonGrant(p)?.perfect).toBeFalsy();
  send('closeSeason', { id: 1, date: '2026-01-10' });
  expect(seasonBadges(cardHistory(league)(2, ledger))).toContain('Perfect Attendance · Fall');
  league.nights[3].attendance.shift();
  const revised = cardHistory(league)(2, ledger);
  expect(revised.season?.streak).toBe(4);
  expect(GOAL_REWARDS.filter((r) => unlocked(r, revised))).toHaveLength(4);
  expect(seasonGrant(revised)?.perfect).toBe(true);
  expect(SEASON_REWARDS.filter((r) => unlocked(r, revised)).at(-1)?.[2]).toBe('Diamond');
});
it('counts each teammate pair once and gives late arrivals community grants', () => {
  const { league, send, night } = sample();
  for (let i = 0; i < 9; i++) night(1, true);
  const id = league.nights[0].id;
  for (let i = 0; i < 2; i++)
    send('backfill', {
      id,
      teams: [
        [3, 4],
        [5, 6],
      ],
      winner: 0,
    });
  expect(cardHistory(league)(3, {}).season).toMatchObject({ pairs: 2, teammates: 1, games: 2 });
  expect(seasonGrant(cardHistory(league)(2, {}))).toBeUndefined();
  night();
  expect(seasonGrant(cardHistory(league)(2, {}))?.earned).toEqual(['attendance']);
});

it('keeps nine and ten night rewards fixed in longer seasons without granting perfect attendance', () => {
  const { league, night, send } = sample();
  for (let i = 0; i < 10; i++) night();
  night(1, true);
  send('closeSeason', { id: 1, date: '2026-01-10' });
  const progress = cardHistory(league)(2, {});
  expect(seasonGrant(progress)?.perfect).toBeFalsy();
  expect(SEASON_REWARDS.filter((r) => unlocked(r, progress)).at(-1)?.[2]).toBe('Prismatic');
  expect(progress.season?.streak).toBe(0);
  expect(seasonGrant(cardHistory(league)(3, {}))?.perfect).toBe(true);
});
it('excludes unfinished nights, empty seasons and a newer historical import from active progress', () => {
  const { league, send } = sample();
  send('closeSeason', { id: 1, date: '2026-01-01' });
  expect(seasonBadges(cardHistory(league)(2, {}))).toEqual([]);
  send('season', { name: 'Winter', date: '2026-02-01' });
  const id = league.seasons.at(-1)!.id;
  send('night', { name: 'First', season: id, date: '2026-02-02', free: true, historical: false });
  send('checkIn', { id: 2 });
  league.seasons.unshift({ id: 90, name: 'Older', start: '2025-01-01', end: '2025-03-01' });
  expect(cardHistory(league)(2, {}).season).toMatchObject({ id, attended: 0, total: 0 });
});

it('maps each recorded milestone to one distinct permanent unlock without leaking seasonal access', () => {
  const { league, send, night } = sample();
  night();
  send('closeSeason', { id: 1, date: '2026-01-10' });
  send('season', { name: 'Spring', date: '2026-02-01', layout: 'Blacktop' });
  expect(league.seasons.at(-1)?.layout).toBe('Blacktop');
  for (const reward of GOAL_REWARDS) {
    const p = cardHistory(league)(2, {
      seasons: { 1: { name: 'Fall', nights: 1, earned: [reward[6]!] } },
    });
    expect(GOAL_REWARDS.filter((r) => unlocked(r, p))).toEqual([reward]);
    const design = { ...BASE, [reward[1]]: reward[1] === 'badges' ? [reward[2]] : reward[2] };
    expect(hasAccess({ card: 'Blacktop', design }, p)).toBe(true);
    expect(hasAccess({ card: 'Blacktop', design }, { nights: 200 })).toBe(false);
    expect(SEASON_REWARDS.some((r) => unlocked(r, p))).toBe(false);
  }
});
