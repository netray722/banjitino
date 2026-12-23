import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProgressChart } from './progress-chart.component';

describe('ProgressChart', () => {
  let component: ProgressChart;
  let fixture: ComponentFixture<ProgressChart>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProgressChart],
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
  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
