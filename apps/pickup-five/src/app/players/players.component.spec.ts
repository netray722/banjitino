import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pickup } from '../pickup.service';
import { PlayerListState } from './player-list-state';
import { Players } from './players.component';
import { BLANK, EMPTY } from '../../../domain/pickup.constants';
import { apply } from '../../../domain/league';
import { statisticsRows } from '../../../domain/leaders/standings';
import { advancedReport } from '../../../domain/advanced/report';
import { signal } from '@angular/core';

function nightFixture() {
  const league = structuredClone(EMPTY);
  for (const command of [
    { type: 'season', name: 'Spring', date: '2026-01-01' },
    { type: 'register', player: { name: 'Alex', positions: [] } },
    { type: 'register', player: { name: 'Jules', positions: [] } },
  ])
    apply(league, command, 'admin');
  for (const season of [0, 1, 0]) {
    apply(
      league,
      { type: 'night', name: 'Pickup', season, date: '2026-02-01', free: false, historical: false },
      'admin',
    );
    apply(league, { type: 'closeNight' }, 'admin');
    apply(
      league,
      { type: 'backfill', id: league.nights.at(-1)!.id, teams: [[2], [3]], winner: 0 },
      'admin',
    );
  }
  const pickup = TestBed.inject(Pickup);
  const state = signal(league);
  vi.spyOn(pickup, 'league').mockImplementation(() => state());
  const send = vi.spyOn(pickup, 'send').mockResolvedValue(true);
  return { pickup, state, send };
}

it('uses the same table for personal periods and shared Open Nights', async () => {
  const { pickup, state, send } = nightFixture();
  vi.spyOn(pickup, 'subject').mockReturnValue(2);
  vi.spyOn(pickup, 'can').mockImplementation((...keys) => keys.includes('ownStats'));
  vi.spyOn(pickup, 'season').mockReturnValue(state().seasons[0]);
  const seasonNight = state().nights[1];
  send.mockImplementation(async (command) => {
    expect(command).toMatchObject({ type: 'viewBoard', personal: true, ranked: false });
    pickup.boardRows.set(command['night'] ? [] : statisticsRows([seasonNight]).slice(0, 1));
    return true;
  });
  const fixture = TestBed.createComponent(Players);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const select = async (label: string, value: string) => {
    const field = root.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!;
    field.value = value;
    field.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ season: 1, night: 0 }));
  expect(root.querySelectorAll('app-statistics tbody tr')).toHaveLength(1);
  expect(
    root.querySelector('app-statistics .sort, .period-summary, [aria-label="Search statistics"]'),
  ).toBeNull();
  await select('Statistics mode', 'Advanced metrics');
  const explain = Array.from(root.querySelectorAll<HTMLButtonElement>('.explain')).find(
    (b) => b.textContent.trim() === 'EFF',
  )!;
  explain.click();
  await fixture.whenStable();
  expect(root.textContent).toContain('Efficiency per game');
  await select('Period', 'Night');
  expect(root.querySelectorAll('select[aria-label="Night"] option')).toHaveLength(3);
  expect(root.querySelectorAll('app-statistics tbody tr')).toHaveLength(2);
  expect(root.querySelector('.period-summary')).toBeTruthy();
  await select('Night', String(seasonNight.id));
  expect(root.textContent).toContain("You didn't play this night");
  await select('Period', 'Career');
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ season: 0, night: 0 }));
  expect(root.querySelector('app-statistics .sort, .period-summary')).toBeNull();
});

it('opens the linked Open Night only and removes its rows after a type correction', async () => {
  const { pickup, state, send } = nightFixture();
  const first = state().nights[0];
  pickup.route.set('statistics/' + first.id);
  const fixture = TestBed.createComponent(Players);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const night = root.querySelector<HTMLSelectElement>('select[aria-label="Night"]')!;
  expect(night.options.length).toBe(2);
  expect(night.value).toBe(String(first.id));
  expect(root.querySelector('select[aria-label="Period"], .rank, app-leaders')).toBeNull();
  expect(root.querySelectorAll('app-statistics tbody tr')).toHaveLength(2);
  expect(root.textContent).not.toContain('Leaderboards');
  const corrected = structuredClone(state());
  corrected.nights[0].season = 1;
  state.set(corrected);
  fixture.detectChanges();
  expect(root.querySelector('app-statistics')).toBeNull();
  expect(send).not.toHaveBeenCalled();
});

it('carries the selected Open Night both ways and reloads only for published changes', async () => {
  const { pickup, state, send } = nightFixture();
  const [first, , latest] = state().nights;
  pickup.route.set('statistics/' + first.id);
  send.mockImplementation(async (command) => {
    const n = state().nights.find((n) => n.id === command['night'])!;
    pickup.advanced.set(
      advancedReport(
        state(),
        [n],
        {
          role: 'player',
          owner: false,
          subject: 99,
          can: () => false,
        },
        false,
        n.id,
      ),
    );
    return true;
  });
  const fixture = TestBed.createComponent(Players);
  const root: HTMLElement = fixture.nativeElement;
  await fixture.whenStable();
  const view = async (label: string) => {
    const field = root.querySelector<HTMLSelectElement>('select[aria-label="Player view"]')!;
    field.value = label;
    field.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };
  await view('Advanced Stats');
  await vi.waitFor(() =>
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'viewAdvanced', night: first.id, season: 0 }),
    ),
  );
  const night = root.querySelector<HTMLSelectElement>('select[aria-label="Advanced night"]')!;
  expect(night.options).toHaveLength(2);
  expect(night.value).toBe(String(first.id));
  expect(root.querySelector('[aria-label="Advanced period"]')).toBeNull();
  expect(root.textContent).toContain('No published games');
  expect(root.querySelector('app-advanced-stats .modes')?.textContent).not.toContain('Lineups');
  const update = structuredClone(state());
  update.nights[0].games[0].published = { ...BLANK, complete: true };
  state.set(update);
  await fixture.whenStable();
  expect(root.querySelectorAll('app-advanced-stats .table details')).toHaveLength(2);
  expect(root.querySelector('app-advanced-stats .rank')).toBeNull();
  state.set(structuredClone(update));
  await fixture.whenStable();
  expect(send).toHaveBeenCalledTimes(2);
  night.value = String(latest.id);
  night.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ night: latest.id }));
  await view('Statistics');
  expect(root.querySelector<HTMLSelectElement>('select[aria-label="Night"]')!.value).toBe(
    String(latest.id),
  );
});

it('shows Ability Ratings independently of statistics and ranking permissions', async () => {
  const { pickup } = nightFixture();
  const enabled = signal(false);
  vi.spyOn(pickup, 'can').mockImplementation((...keys) => enabled() && keys.includes('ratings'));
  const fixture = TestBed.createComponent(Players);
  await fixture.whenStable();
  const views = () =>
    (fixture.nativeElement as HTMLElement).querySelector('.views')?.textContent ?? '';
  expect(views()).not.toContain('Ability Ratings');
  enabled.set(true);
  await fixture.whenStable();
  expect(views()).toContain('Ability Ratings');
  expect(views()).not.toContain('Leaderboards');
  expect(views()).not.toContain('Awards');
});

it('combines rankings in one private season view even after selecting a night', async () => {
  const { pickup, state, send } = nightFixture();
  vi.spyOn(pickup, 'can').mockReturnValue(true);
  vi.spyOn(pickup, 'season').mockReturnValue(state().seasons[0]);
  pickup.playersView.set('Awards');
  TestBed.inject(PlayerListState).filters().period.set('Night');
  const fixture = TestBed.createComponent(Players);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const views = root.querySelector('.views')!.textContent;
  expect(views).toContain('Awards');
  expect(views).not.toMatch(/Leaderboards|MVP Race/);
  expect(root.querySelector('[aria-label="Night"], [aria-label="Period"]')).toBeNull();
  expect(root.querySelector('[aria-label="Season"]')).toBeTruthy();
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ ranked: true, awards: true, night: 0, season: 1 }),
  );
  await fixture.whenStable();
  const update = structuredClone(state());
  update.nights[0].games[0].published = { ...BLANK, complete: true };
  state.set(update);
  await fixture.whenStable();
  expect(send).toHaveBeenCalledTimes(1);
  const published = structuredClone(update);
  published.nights[1].games[0].published = { ...BLANK, complete: true };
  state.set(published);
  await fixture.whenStable();
  expect(send).toHaveBeenCalledTimes(2);
  state.set(structuredClone(published));
  await fixture.whenStable();
  expect(send).toHaveBeenCalledTimes(2);
});

describe('Players', () => {
  let component: Players;
  let fixture: ComponentFixture<Players>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Players],
    }).compileComponents();

    fixture = TestBed.createComponent(Players);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

it('keeps Awards season-only when a night was selected and no season exists', async () => {
  const pickup = TestBed.inject(Pickup);
  vi.spyOn(pickup, 'can').mockImplementation((...actions) =>
    actions.some((action) => action === 'allStats' || action === 'viewRankings'),
  );
  const send = vi.spyOn(pickup, 'send').mockResolvedValue(true);
  pickup.playersView.set('Awards');
  TestBed.inject(PlayerListState).filters().period.set('Night');
  const fixture = TestBed.createComponent(Players);
  await fixture.whenStable();

  const root: HTMLElement = fixture.nativeElement;
  expect(root.textContent).toContain('Awards will be available when the first season starts.');
  expect(root.querySelector('.filters, app-leaders, .refresh')).toBeNull();
  expect(send).not.toHaveBeenCalled();
});
