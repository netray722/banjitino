import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pickup } from '../pickup.service';
import { PlayerListState } from './player-list-state';
import { Players } from './players.component';
import { EMPTY } from '../../../domain/pickup.constants';
import { apply } from '../../../domain/league';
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

it('lists only Season Nights for authorized nightly leaderboards', () => {
  const { pickup, state, send } = nightFixture();
  vi.spyOn(pickup, 'can').mockReturnValue(true);
  pickup.playersView.set('Leaderboards');
  TestBed.inject(PlayerListState).filters().period.set('Night');
  const fixture = TestBed.createComponent(Players);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  expect(root.querySelectorAll('select[aria-label="Night"] option')).toHaveLength(1);
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({ ranked: true, night: state().nights[1].id }),
  );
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
