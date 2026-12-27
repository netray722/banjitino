import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { MyProgress } from './my-progress.component';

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
  fixture.componentRef.setInput('logPeriod', { night: 2, label: 'Friday' });
  const section = fixture.nativeElement.querySelector('select[aria-label="Profile section"]');
  section.value = 'Game Log';
  section.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Game log · Friday');
  expect(fixture.nativeElement.textContent).toContain('No appearances yet.');
  fixture.componentRef.setInput('logPeriod', { season: 1, label: 'Winter' });
  await fixture.whenStable();
  expect(fixture.nativeElement.querySelectorAll('details')).toHaveLength(3);
});
