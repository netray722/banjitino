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
    raw: [],
    weights: [],
    percentiles: [],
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

it('shows six season honors with shared ranks, independent minimums and no provisional MVPs', () => {
  const { root, result, fixture } = render();
  expect(root.querySelectorAll('.mvp-card .lead')).toHaveLength(2);
  expect(root.querySelectorAll('.honor-roster button')).toHaveLength(2);
  expect(root.querySelectorAll('.awards details')).toHaveLength(5);
  expect(result('Defensive Player')).toBe('Alex');
  expect(result('Clutch Player')).toBe('Alex, Jay');
  expect(result('Scoring Champion')).toBe('Alex, Jay');
  expect(result('Most Improved')).toBe('Jay');
  expect(result('Iron Man')).toBe('Jay');
  expect(root.querySelector('.mvp-card .tag')?.textContent).toBe('Current Leaders');
  fixture.componentRef.setInput('season', { id: 1, end: '2026-04-01' });
  fixture.detectChanges();
  expect(root.querySelector('.mvp-card .tag')?.textContent).toBe('Winners');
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
  expect(root.querySelectorAll('.mvp-card button, .honor-roster button, .place')).toHaveLength(0);
  expect(result('Clutch Player')).toBe('Pending');
  expect(result('Defensive Player')).toBe('Pending');
  expect(result('Most Improved')).toBe('Pending');
});
