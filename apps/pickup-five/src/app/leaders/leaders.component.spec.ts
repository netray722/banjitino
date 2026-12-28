import { TestBed } from '@angular/core/testing';
import { Leaders } from './leaders.component';
import { Pickup } from '../pickup.service';
import { EMPTY } from '../../../domain/pickup.constants';

function render() {
  const pickup = TestBed.inject(Pickup);
  vi.spyOn(pickup, 'league').mockReturnValue(EMPTY);
  vi.spyOn(pickup, 'name').mockImplementation((id) => ['', 'Sam', 'Alex', 'Jay'][id]);
  const fixture = TestBed.createComponent(Leaders);
  fixture.componentRef.setInput('season', { id: 1 });
  const rows = [1, 2, 3].map((id) => ({
    id,
    gp: 5 + id,
    wins: 3,
    complete: 5,
    eligible: id !== 3,
    mvp: 90,
    rank: 1,
    raw: [15, 0.6, 0.5, 4, 95],
    weights: [40, 25, 15, 10, 10],
    percentiles: [90, 90, 90, 90, 90],
    attendance: 1,
    averages: { pts: 8 },
    coverage: { pts: id === 1 ? 4 : 5 },
    advanced: {},
    defense: { games: id === 1 ? 4 : 5, average: 10 - id },
    improvement: id - 2,
    awardStats: {
      appearances: id === 1 ? 0 : 20,
      clutch: id === 1 ? 9 : 4,
      winners: id === 1 ? 2 : 0,
    },
  }));
  fixture.componentRef.setInput('rows', rows);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const result = (name: string) =>
    Array.from(root.querySelectorAll('.awards details'))
      .find((a) => a.querySelector('.eyebrow')?.textContent.trim() === name)
      ?.querySelector('summary strong')
      ?.textContent.trim();
  return { fixture, root, rows, result };
}

it('keeps PPG leaders in the leaderboard and shows four distinct individual awards', () => {
  const { root, result, fixture } = render();
  expect(root.querySelector('.mvp-card summary strong')?.textContent).toBe('Sam, Alex');
  expect(root.querySelector('.mvp-card summary b')?.textContent).toBe('90');
  expect(root.querySelectorAll('.honor-roster button')).toHaveLength(2);
  expect(root.querySelectorAll('.awards details')).toHaveLength(4);
  expect(root.querySelector('.list-toggle')).toBeNull();
  expect(result('Defensive Player')).toBe('Alex');
  expect(root.querySelector('.awards .criteria')?.textContent).toContain('2 points per block');
  expect(result('Clutch Player')).toBe('Alex, Jay');
  expect(root.textContent).not.toContain('Scoring Champion');
  expect(root.querySelector('select')?.value).toBe('pts');
  expect(root.querySelectorAll('.place.first')).toHaveLength(2);
  expect(result('Most Improved')).toBe('Jay');
  expect(result('Iron Man')).toBe('Jay');
  expect(root.querySelector('.mvp-card summary small')?.textContent).toBe('Leading score');
  fixture.componentRef.setInput('season', { id: 1, end: '2026-04-01' });
  fixture.detectChanges();
  expect(root.querySelector('.mvp-card summary small')?.textContent).toBe('Winning score');
});

it('expands each MVP breakdown in its own row without opening a profile', () => {
  const { root, fixture } = render();
  const visit = vi.spyOn(TestBed.inject(Pickup), 'visit').mockResolvedValue(undefined);
  const race = root.querySelector<HTMLDetailsElement>('.race > details.mvp-card')!;
  expect(root.querySelectorAll('.race > details')).toHaveLength(1);
  expect(race.querySelector('summary')?.textContent).toContain('Most Valuable Player');
  race.querySelector('summary')!.click();
  fixture.detectChanges();
  expect(race.open).toBe(true);
  expect(race.querySelector('h3')?.textContent).toBe('How MVP scores work');
  const players = race.querySelectorAll<HTMLDetailsElement>('.standings details');
  expect(players).toHaveLength(3);
  expect(race.querySelector('.standings [open], .standings button, .standings a')).toBeNull();
  const row = players[2];
  const toggle = row.querySelector('summary')!;
  expect(toggle.textContent).toContain('Provisional');
  toggle.click();
  expect(row.open).toBe(true);
  expect(players[0].open).toBe(false);
  expect(row.querySelector('table')?.getAttribute('aria-label')).toBe('Jay MVP score breakdown');
  expect(row.querySelector('tbody tr td:last-child')?.textContent).toBe('36');
  toggle.click();
  expect(row.open).toBe(false);
  expect(race.open).toBe(true);
  expect(visit).not.toHaveBeenCalled();
});

it('limits each ranking independently to ten players and resets on a new season', () => {
  const { root, rows, fixture } = render();
  const players = Array.from({ length: 12 }, (_, i) => ({
    ...rows[1],
    id: i + 1,
    rank: i + 1,
    mvp: 90 - i,
    averages: { pts: 20 - i },
    improvement: 12 - i,
    defense: { games: 5, average: 15 - i },
  }));
  fixture.componentRef.setInput('rows', players);
  fixture.detectChanges();
  const count = (selector: string) => root.querySelectorAll(selector).length;
  const toggle = (selector: string) => {
    root.querySelector<HTMLButtonElement>(selector + ' .list-toggle')!.click();
    fixture.detectChanges();
  };
  const defense = '.awards details:first-of-type';
  expect(count('.standings summary')).toBe(10);
  expect(count('.place')).toBe(10);
  expect(count(defense + ' .player')).toBe(10);
  expect(count('.awards .player')).toBe(40);
  toggle(defense);
  expect(count(defense + ' .player')).toBe(12);
  expect(count('.awards .player')).toBe(42);
  expect(count('.standings summary')).toBe(10);
  toggle('.standings');
  expect(count('.standings summary')).toBe(12);
  expect(count('.place')).toBe(10);
  toggle('.podium');
  expect(count('.place')).toBe(12);
  expect(root.querySelectorAll('.place')[11].textContent).toContain('#12');
  toggle('.standings');
  expect(count('.standings summary')).toBe(10);
  fixture.componentRef.setInput('season', { id: 2 });
  fixture.detectChanges();
  expect(count('.place')).toBe(10);
  expect(count(defense + ' .player')).toBe(10);
  fixture.componentRef.setInput('rows', players.slice(0, 10));
  fixture.detectChanges();
  expect(root.querySelector('.list-toggle')).toBeNull();
});

it('leaves unavailable awards pending and retains game winners in the metric selector', () => {
  const { root, fixture, rows, result } = render();
  const field = root.querySelector('select')!;
  field.value = 'winners';
  field.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(root.querySelectorAll('.place')).toHaveLength(1);
  fixture.componentRef.setInput(
    'rows',
    rows.map((r) => ({
      ...r,
      awardStats: undefined,
      defense: undefined,
      improvement: 0,
      eligible: false,
    })),
  );
  fixture.detectChanges();
  expect(root.querySelectorAll('.honor-roster button, .place')).toHaveLength(0);
  expect(root.querySelector('.mvp-card summary strong')?.textContent).toBe('Pending');
  expect(root.querySelector('.mvp-card summary b')).toBeNull();
  expect(root.querySelectorAll('.standings summary')).toHaveLength(3);
  expect(result('Clutch Player')).toBe('Pending');
  expect(result('Defensive Player')).toBe('Pending');
  expect(result('Most Improved')).toBe('Pending');
});
