import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { ProgressChart } from './progress-chart.component';

describe('ProgressChart', () => {
  let component: ProgressChart;
  let fixture: ComponentFixture<ProgressChart>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProgressChart],
      providers: [
        {
          provide: Pickup,
          useValue: {
            league: () => ({
              seasons: [{ id: 1, name: 'Winter', start: '2026-12-01' }],
              nights: [],
            }),
            season: () => ({ id: 1 }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProgressChart);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('shows exact game and reference values on focus, with a zero baseline', async () => {
    fixture.componentRef.setInput(
      'games',
      [4, 4, 2, 7, 8, 0].map((pts, id) => ({
        id,
        night: 1,
        season: 1,
        date: '2026-12-19',
        published: true,
        stats: { pts },
      })),
    );
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const select = el.querySelector<HTMLSelectElement>('select[aria-label="Statistic"]')!;
    select.value = 'pts';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.readout button')!.click();
    await fixture.whenStable();
    el.querySelectorAll<HTMLButtonElement>('.plot button')[4].focus();
    await fixture.whenStable();
    const readout = el.querySelector('.readout')!.textContent;
    expect(readout).toContain('Game 5');
    expect(readout).toContain('PTS 8');
    expect(readout).toContain('4.17');
    expect(readout).toContain('+3.83');
    expect(el.querySelector('.axis span:last-child')!.textContent.trim()).toBe('0');
  });
  it('shows cumulative win rate in game order against the final result, including unpublished games', async () => {
    const games = [true, true, false, true, false, true].map((won, order) => ({
      id: 10 - order,
      order,
      night: 1,
      season: 1,
      date: '2026-12-19',
      published: false,
      pending: true,
      won,
      stats: {},
    }));
    fixture.componentRef.setInput('games', games.reverse());
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const select = el.querySelector<HTMLSelectElement>('select[aria-label="Statistic"]')!;
    expect(select.value).toBe('EFF');
    select.value = 'Win%';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(el.textContent).toContain('6 games with results');
    expect(el.querySelector('.readout b')!.textContent).toContain('Win rate 66.7%');
    el.querySelector<HTMLButtonElement>('.readout button')!.click();
    await fixture.whenStable();
    const points = el.querySelectorAll<HTMLButtonElement>('.plot button');
    expect(Array.from(points, (p) => p.ariaLabel?.split(' ').at(-1))).toEqual([
      '100%',
      '100%',
      '66.7%',
      '75%',
      '60%',
      '66.7%',
    ]);
    points[3].focus();
    await fixture.whenStable();
    const readout = el.querySelector('.readout')!.textContent;
    expect(readout).toContain('Cumulative win rate 75%');
    expect(readout).toContain('Final win rate 66.7%');
    expect(readout).toContain('+8.33 pp');
    expect(el.querySelectorAll('.trend').length).toBe(5);
  });
  it('weights period results by games, trends by night and includes Open Nights only in Career', async () => {
    const nights = [[true], [true, false, false], [false], [true], [true]];
    fixture.componentRef.setInput(
      'games',
      nights.flatMap((results, i) =>
        results.map((won, id) => ({
          id: i * 10 + id,
          night: i + 1,
          date: '2026-12-1' + i,
          season: i < 3 ? 1 : 0,
          won,
          published: false,
          stats: {},
        })),
      ),
    );
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const change = async (name: string, value: string) => {
      const select = el.querySelector<HTMLSelectElement>('select[aria-label="' + name + '"]')!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    await change('Statistic', 'Win%');
    expect(el.querySelectorAll('.plot button')).toHaveLength(3);
    expect(el.querySelector('.row + .row h2')?.textContent).toBe('40%');
    expect(el.querySelector('.readout')?.textContent).toContain('3-night average 44.4%');
    await change('Period', '-1');
    expect(el.querySelectorAll('.plot button')).toHaveLength(5);
    expect(el.querySelector('.row + .row h2')?.textContent).toBe('57.1%');
    expect(el.querySelector('.readout')?.textContent).toContain('5-night average 66.7%');
    expect(el.querySelector('.readout')?.textContent).toContain('Open Night');
    expect(el.querySelectorAll('line.reference')).toHaveLength(3);
  });
  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
