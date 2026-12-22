import { apply } from '../league';
import { leagueView } from '../../../server/member-privacy';
import { EMPTY, BLANK } from '../pickup.constants';
import { board } from '../leaders/standings';
import { box } from '../scorebook/box-score';
import { DEFAULT_ROLES } from '../organizer/access.constants';

function setup() {
  const l = structuredClone(EMPTY);
  const send = (type: string, props: Record<string, unknown> = {}) =>
    apply(l, { type, ...props }, 'admin');
  send('season', { name: 'Now', date: '2026-01-01' });
  send('pastSeason', { name: 'Then', start: '2025-01-01', end: '2025-12-31' });
  send('night', { name: 'Friday', season: 2, historical: true, date: '2025-02-07', free: true });
  for (const name of ['A', 'B', 'C', 'D', 'E'])
    send('register', { player: { name, positions: [] } });
  const add = () =>
    send('backfill', {
      name: 'Final',
      id: 3,
      winner: 0,
      teams: [[4, 5], [6]],
      subs: [[7], []],
      score: [1, 0],
    });
  add();
  const n = l.nights[0],
    g = n.games[0],
    s = l.seasons[0];
  return { l, n, g, s, add, send };
}

describe('History management', () => {
  it('preserves the current season, checks dates and protects open records', () => {
    const { l, s, send } = setup();
    expect(l.seasons.at(-1)?.id).toBe(1);
    expect(() =>
      send('editSeason', { id: s.id, name: 'Too short', start: s.start, end: '2025-01-31' }),
    ).toThrow(/within/);
    expect(() =>
      send('editNight', { id: 3, name: 'Friday', date: '2024-01-01', season: 2 }),
    ).toThrow(/within/);
    send('night', {
      season: 1,
      name: 'Tonight',
      date: '2026-02-01',
      historical: false,
      free: false,
    });
    expect(() => send('removeHistory', { id: 1 })).toThrow(/Close/);
    expect(() => send('removeHistory', { id: l.serial })).toThrow(/closed/);
    send('editNight', { id: l.serial, season: 1, name: 'Monday', date: '2026-02-01' });
    expect(l.nights.at(-1)?.name).toBe('Monday');
  });
  it('moves and reorders games while keeping titles, free throws and official results', () => {
    const { n, l, g, add, send, s } = setup();
    send('sheet', {
      id: g.id,
      publish: true,
      sheet: { ...BLANK, events: [{ kind: 'free', player: 4, made: 1, attempts: 1 }] },
    });
    add();
    send('editGame', { id: g.id, index: 1, night: 3, name: 'Overtime' });
    expect(n.games[1].name).toBe('Overtime');
    send('night', {
      name: 'Tuesday',
      season: 1,
      date: '2026-03-03',
      historical: true,
      free: false,
    });
    const other = l.nights[1];
    send('editGame', { id: g.id, night: other.id, name: g.name });
    expect(box(g, g.published, other.free).score).toEqual([1, 0]);
    expect(other.attendance).toEqual([4, 5, 7, 6]);
    expect(s.archive?.find((r) => r.id === 4)?.gp).toBe(1);
    send('editNight', { id: other.id, season: 2, name: 'Monday', date: '2025-03-03' });
    expect(s.archive?.find((r) => r.id === 4)?.gp).toBe(2);
  });
  it('recovers independently trashed parents and children with drafts after backup restore', () => {
    const { n, l, g, s, send } = setup();
    send('sheet', { id: g.id, publish: true, sheet: { ...BLANK, totals: { 4: { pts: 1 } } } });
    send('sheet', { id: g.id, publish: false, sheet: { ...BLANK, totals: { 5: { ast: 1 } } } });
    send('removeHistory', { id: g.id });
    expect(s.archive?.some((r) => r.gp)).toBe(false);
    send('removeHistory', { id: n.id });
    send('removeHistory', { id: s.id });
    expect(
      leagueView(l, { subject: -1, role: 'public', owner: false, can: () => false }).trash,
    ).toBeUndefined();
    expect(
      leagueView(l, {
        subject: 1,
        role: 'admin',
        owner: false,
        can: (...keys) =>
          keys.some((k) => ['manageHistory', 'allStats', 'lineups', 'attendance'].includes(k)),
      }).trash?.[0],
    ).not.toHaveProperty('game.draft');
    const restored = apply(
      structuredClone(EMPTY),
      { type: 'restore', data: JSON.parse(JSON.stringify(l)) },
      'admin',
    );
    apply(restored, { type: 'restoreHistory', id: g.id }, 'admin');
    expect(restored.trash).toEqual([]);
    expect(restored.nights[0].games[0]).toEqual(g);
    expect(restored.seasons[0].archive?.find((r) => r.id === 4)?.totals.pts).toBe(1);
  });
  it('restores game order even when several games return in a different order', () => {
    const { n, send, add } = setup();
    add();
    add();
    const ids = n.games.map((g) => g.id);
    for (const id of ids) send('removeHistory', { id });
    for (const id of [ids[1], ids[0], ids[2]]) send('restoreHistory', { id });
    expect(n.games.map((g) => g.id)).toEqual(ids);
  });
  it('limits management to granted roles and permanent deletion to the owner', () => {
    const { l, g, send } = setup();
    expect(
      DEFAULT_ROLES.filter((r) => r.permissions.includes('manageHistory')).map((r) => r.id),
    ).toEqual(['owner']);
    expect(() => apply(l, { type: 'removeHistory', id: g.id }, 'admin', ['result'])).toThrow(
      /permitted/,
    );
    send('removeHistory', { id: 2 });
    expect(l.nights).toHaveLength(0);
    expect(() => send('purgeHistory', { id: 2 })).toThrow(/Owner/);
    apply(l, { type: 'purgeHistory', id: 2 }, 'admin', ['manageHistory'], true);
    expect(l.trash).toEqual([]);
  });
  it('keeps a flexible roster private until publication and retains it after score correction', () => {
    const { l, g, n, s, send } = setup();
    const sheet = {
      ...BLANK,
      roster: { starters: [[8], [6, 5]], subs: [[], [7]] },
      totals: { 8: { pts: 1 } },
    };
    apply(l, { type: 'sheet', id: g.id, sheet, publish: false }, 'admin', ['recordStats']);
    expect(board([n]).some((r) => r.id === 8)).toBe(false);
    expect(n.attendance).not.toContain(8);
    expect(() =>
      apply(l, { type: 'sheet', id: g.id, sheet, publish: true }, 'admin', ['editStats']),
    ).toThrow(/permitted/);
    apply(l, { type: 'sheet', id: g.id, sheet, publish: true }, 'admin', ['publishStats']);
    expect(n.attendance).toEqual(expect.arrayContaining([4, 8]));
    expect(s.archive?.find((r) => r.id === 8)?.wins).toBe(1);
    send('result', { id: g.id, winner: 1, score: [1, 2] });
    expect(box(g, g.published, n.free).all).toEqual([[8], [6, 5, 7]]);
    expect(s.archive?.find((r) => r.id === 8)?.wins).toBe(0);
    expect(g.draft).toBeDefined();
  });
  it('rejects duplicate players and empty teams', () => {
    const { send, g } = setup();
    for (const teams of [
      [[4], [4]],
      [[4], []],
    ]) {
      expect(() => send('backfill', { id: 3, winner: 0, teams })).toThrow();
      expect(() =>
        send('sheet', {
          id: g.id,
          sheet: { ...BLANK, roster: { starters: teams, subs: [[], []] } },
          publish: true,
        }),
      ).toThrow();
    }
  });
});
