import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EMPTY } from '../../domain/pickup.constants';
import { advancedReport } from '../../domain/advanced/report';
import { Pickup } from './pickup.service';

describe('Pickup', () => {
  let service: Pickup;
  let http: HttpTestingController;
  const owner = { role: 'admin' as const, owner: true, subject: 1, league: EMPTY };
  const report = advancedReport(EMPTY, [], { ...owner, can: () => true });
  const conflict = { status: 409, statusText: 'Conflict' };
  const snapshot = (revision: number, changes = {}) =>
    http.expectOne((r) => r.method === 'GET').flush({ ...owner, revision, ...changes });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
    service = TestBed.inject(Pickup);
    http = TestBed.inject(HttpTestingController);
    const initial = service.refresh(true);
    snapshot(1);
    await initial;
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('keeps an Open Night report current when others view stats before and after verification', async () => {
    const night = { id: 7, season: 0, games: [] };
    const league = { ...EMPTY, nights: [night] };
    const initial = service.refresh();
    snapshot(2, { league });
    await initial;
    const pending = service.send({ type: 'viewAdvanced', night: 7 });
    const advanced = { ...report, openNight: 7, ranked: false };
    http.expectOne('/api/pickup').flush({ role: 'admin', advanced });
    await Promise.resolve();
    snapshot(4, { league });
    expect(await pending).toBe(true);
    expect(service.advancedStale()).toBe(false);

    const poll = service.refresh();
    snapshot(5, { league: structuredClone(league) });
    await poll;
    expect(service.advanced()).toEqual(advanced);
    expect(service.advancedStale()).toBe(false);
  });

  it('only flags game changes in the selected season and clears the dot on refresh', async () => {
    const game = { id: 8, score: [17, 14], winner: 0 };
    const night = { id: 7, season: 1, games: [game] };
    const other = { id: 9, season: 2, games: [] };
    const league = { ...EMPTY, nights: [night, other] };
    const initial = service.refresh();
    snapshot(2, { league });
    await initial;
    const load = async (revision: number) => {
      const pending = service.send({ type: 'viewAdvanced', season: 1 });
      http.expectOne('/api/pickup').flush({ role: 'admin', advanced: report });
      await Promise.resolve();
      snapshot(revision, { league: structuredClone(league) });
      expect(await pending).toBe(true);
      expect(service.advancedStale()).toBe(false);
    };
    await load(3);
    const poll = service.refresh();
    snapshot(4, { league: { ...league, nights: [night, { ...other, games: [{ id: 10 }] }] } });
    await poll;
    expect(service.advancedStale()).toBe(false);
    night.games = [{ ...game, score: [17, 15] }];
    const correction = service.refresh();
    snapshot(5, { league: structuredClone(league) });
    await correction;
    expect(service.advancedStale()).toBe(true);
    await load(6);
  });

  it('detects personal stat corrections when the full scorebook is private', async () => {
    const membership = (pts: number) => ({ games: [{ id: 8, night: 7, stats: { pts } }] });
    const initial = service.refresh();
    snapshot(2, { membership: membership(3) });
    await initial;
    const pending = service.send({ type: 'viewAdvanced', personal: true });
    http.expectOne('/api/pickup').flush({ role: 'admin', advanced: { ...report, ranked: false } });
    await Promise.resolve();
    snapshot(3, { membership: membership(3) });
    expect(await pending).toBe(true);
    const read = service.refresh();
    snapshot(4, { membership: membership(3) });
    await read;
    expect(service.advancedStale()).toBe(false);
    const correction = service.refresh();
    snapshot(5, { membership: membership(5) });
    await correction;
    expect(service.advancedStale()).toBe(true);
  });

  it('retries a conflicting report once and detects changed minimums during verification', async () => {
    const query = { type: 'viewAdvanced', night: 7, personal: false };
    const pending = service.send(query);
    http.expectOne('/api/pickup').flush({ error: 'Another device made a change.' }, conflict);
    await Promise.resolve();
    snapshot(2);
    const retry = await vi.waitFor(() => http.expectOne('/api/pickup'));
    expect(retry.request.body).toEqual({ ...query, revision: 2 });
    retry.flush({ role: 'admin', advanced: report });
    await Promise.resolve();
    snapshot(4, { league: { ...EMPTY, advancedMinimums: { ...report.limits, box: 50 } } });
    expect(await pending).toBe(true);
    expect(service.advanced()).toEqual(report);
    expect(service.advancedStale()).toBe(true);
    expect(service.error()).toBe('');
  });

  it('keeps the last report after two conflicts without asking the viewer to review the court', async () => {
    service.advanced.set(report);
    const pending = service.send({ type: 'viewAdvanced' });
    for (const revision of [2, 3]) {
      const request = await vi.waitFor(() => http.expectOne('/api/pickup'));
      request.flush({ error: 'Another device made a change.' }, conflict);
      await Promise.resolve();
      snapshot(revision);
    }
    expect(await pending).toBe(false);
    expect(service.advanced()).toEqual(report);
    expect(service.error()).toBe('');
  });

  it('discards a successful response if ownership changes before verification', async () => {
    const pending = service.send({ type: 'viewAdvanced' });
    http.expectOne('/api/pickup').flush({ role: 'admin', advanced: report });
    await Promise.resolve();
    snapshot(2, { owner: false });
    expect(await pending).toBe(false);
    expect(service.advanced()).toBeUndefined();
  });

  it.each([{ owner: false }, { subject: 2 }, { permissionsKey: 'player' }])(
    'clears private data and stops the retry when access changes to %o',
    async (changes) => {
      service.advanced.set(report);
      const pending = service.send({ type: 'viewAdvanced' });
      http.expectOne('/api/pickup').flush({}, conflict);
      await Promise.resolve();
      snapshot(2, changes);
      expect(await pending).toBe(false);
      expect(service.advanced()).toBeUndefined();
    },
  );

  it('drops cached and in-flight shared results when a night is reassigned', async () => {
    const league = (season: number) => ({ ...EMPTY, nights: [{ id: 7, season, games: [] }] });
    const setup = service.refresh();
    snapshot(2, { league: league(0) });
    await setup;
    const shared = { ...report, openNight: 7, ranked: false };
    service.advanced.set(shared);
    const pending = service.send({ type: 'viewAdvanced', night: 7 });
    http.expectOne('/api/pickup').flush({ role: 'admin', advanced: shared });
    await Promise.resolve();
    snapshot(4, { league: league(1) });
    expect(await pending).toBe(false);
    expect(service.advanced()).toBeUndefined();
  });

  it('never retries a conflicting edit', async () => {
    const pending = service.send({ type: 'advancedMinimums', limits: report.limits });
    http.expectOne('/api/pickup').flush({ error: 'Another device made a change.' }, conflict);
    await Promise.resolve();
    snapshot(2);
    expect(await pending).toBe(false);
    expect(service.error()).toContain('Another device');
  });

  it('retries a conflicting background read without dropping the session', async () => {
    service.advanced.set(report);
    const pending = service.refresh();
    http.expectOne((r) => r.method === 'GET').flush({}, conflict);
    await vi.waitFor(() => snapshot(2));
    await pending;
    expect(service.online()).toBe(true);
    expect(service.advanced()).toEqual(report);
  });
});
