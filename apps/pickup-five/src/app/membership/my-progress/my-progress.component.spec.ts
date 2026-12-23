import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { MyProgress } from './my-progress.component';

it('shows the heading before published game stats and links to that game', async () => {
  const games = [
    { id: 7, winner: 0, published: true, stats: { pts: 3, reb: 7, ast: 1, stl: 0 } },
    { id: 8, winner: 1, published: false, stats: {} },
  ];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          section: () => '',
          league: () => ({
            seasons: [{ id: 9, name: 'Winter' }],
            nights: [
              { id: 1, season: 9, name: 'Friday', date: '2026-12-19', games },
              {
                id: 2,
                season: 0,
                date: '2026-12-01',
                name: 'Community',
                games: [{ id: 10, winner: 0 }],
              },
            ],
          }),
          member: () => ({ games }),
          can: () => false,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MyProgress);
  fixture.componentRef.setInput('history', true);
  await fixture.whenStable();

  const root: HTMLElement = fixture.nativeElement;
  const [published, pending] = root.querySelectorAll('details');
  expect(published.querySelector('a')?.getAttribute('href')).toBe('#progress/7');
  const stats = published.querySelectorAll('h3, dt, dd');
  expect(Array.from(stats, (node) => node.textContent).join(' ')).toBe(
    'Your stats PTS 3 REB 7 AST 1 STL 0 BLK —',
  );
  expect(pending.querySelector('dl, a')).toBeNull();
  const select = root.querySelector<HTMLSelectElement>('select[aria-label="Filter nights"]')!;
  expect(root.textContent).toContain('Season Night · Winter');
  select.value = '0';
  select.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  expect(root.textContent).toContain('Community');
  expect(root.textContent).not.toContain('Friday');
  root.querySelectorAll('button')[1].click();
  await fixture.whenStable();
  expect(root.textContent).toContain('No results yet.');
});

it('omits missing values while counting a recorded zero in personal averages', async () => {
  const games = [
    { id: 1, stats: { pts: 0 } },
    { id: 2, stats: { pts: 8 } },
    { id: 3, stats: {} },
  ];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          section: () => '',
          season: () => undefined,
          league: () => ({ nights: [], seasons: [] }),
          subject: () => 1,
          name: () => 'Jamie',
          member: () => ({
            games: games.map((g) => ({
              ...g,
              night: 1,
              season: 1,
              date: '2026-02-01',
              published: true,
            })),
            requests: [],
            attendance: [],
          }),
          can: () => false,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MyProgress);
  await fixture.whenStable();
  const points = fixture.nativeElement.querySelector('.metrics article');
  expect(points.querySelector('h2').textContent.trim()).toBe('4');
  expect(points.textContent).toContain('2 recorded');
  expect(points.textContent).toContain('Best 8');
});
