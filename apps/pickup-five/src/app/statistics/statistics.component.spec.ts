import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pickup } from '../pickup.service';
import type { BoardRow } from '../../../domain/pickup.types';
import { Statistics } from './statistics.component';

function row(
  id: number,
  gp: number,
  wins: number,
  points: number | undefined,
  recorded: number,
  rate?: number,
): BoardRow {
  return {
    id,
    gp,
    wins,
    rank: id,
    mvp: 100 - id,
    eligible: true,
    averages: { pts: points, reb: id },
    totals: { pts: points == null ? undefined : points * recorded, reb: id * gp },
    coverage: { pts: recorded },
    advanced: { 'FG%': rate, '3P%': undefined, 'FT%': undefined, PRA: id + 10, 'FG attempts': gp },
    raw: [],
    percentiles: [],
    weights: [],
    games: [],
    complete: 0,
    movement: 0,
    attendance: 0,
  };
}

describe('Statistics', () => {
  let fixture: ComponentFixture<Statistics>;
  let el: HTMLElement;
  let rows: BoardRow[];
  const names = ['', 'Zoe', 'Ana', 'Ben', 'Cam'];
  const header = (label: string) =>
    Array.from(el.querySelectorAll('th')).find(
      (th) => th.querySelector('button')?.firstChild?.textContent?.trim() === label,
    )!;
  function sort(label: string) {
    header(label).querySelector('button')!.click();
    fixture.detectChanges();
  }
  function mode(label: string) {
    Array.from(el.querySelectorAll<HTMLButtonElement>('.view-options button'))
      .find((b) => b.textContent.trim() === label)!
      .click();
    fixture.detectChanges();
  }
  const order = () => Array.from(el.querySelectorAll('tbody button'), (b) => b.textContent.trim());
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Statistics],
      providers: [{ provide: Pickup, useValue: { name: (id: number) => names[id] } }],
    });
    fixture = TestBed.createComponent(Statistics);
    el = fixture.nativeElement;
    rows = [
      row(1, 8, 2, 6, 4, 0.5003),
      row(2, 4, 2, 10, 2, 0.5001),
      row(3, 2, 2, 6, 2, 0),
      row(4, 5, 3, undefined, 0),
    ];
    fixture.componentRef.setInput('rows', rows);
    fixture.detectChanges();
  });

  it('puts points next to games played in each scoring table', () => {
    for (const tab of ['Per game', 'Totals', 'Coverage']) {
      mode(tab);
      expect(header('GP').nextElementSibling).toBe(header('PTS'));
    }
  });

  it('places each shooting percentage immediately after its attempts', () => {
    for (const tab of ['Per game', 'Totals', 'Coverage']) {
      mode(tab);
      for (const prefix of ['FG', '3P', 'FT']) {
        expect(header(prefix + 'A').nextElementSibling).toBe(header(prefix + '%'));
      }
    }
  });

  it('cycles numeric columns, preserves missing values last and restores official order', () => {
    sort('PTS');
    expect(order()).toEqual(['Ana', 'Ben', 'Zoe', 'Cam']);
    expect(header('PTS').getAttribute('aria-sort')).toBe('descending');
    expect(Array.from(el.querySelectorAll('td.rank'), (cell) => cell.textContent.trim())).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
    sort('PTS');
    expect(order()).toEqual(['Ben', 'Zoe', 'Ana', 'Cam']);
    expect(header('PTS').getAttribute('aria-sort')).toBe('ascending');
    sort('PTS');
    expect(el.querySelector('[aria-sort]')).toBeNull();
    expect(order()).toEqual(names.slice(1));
    expect(rows.map((r) => [r.id, r.rank])).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
    ]);
  });

  it('sorts by display name A–Z first, then reverses', () => {
    sort('Player');
    expect(order()).toEqual(['Ana', 'Ben', 'Cam', 'Zoe']);
    sort('Player');
    expect(order()).toEqual(['Zoe', 'Cam', 'Ben', 'Ana']);
    sort('Player');
    expect(order()).toEqual(names.slice(1));
  });

  it('sorts W–L by wins then fewest losses and uses full precision for percentages', () => {
    sort('W–L');
    expect(order()).toEqual(['Cam', 'Ben', 'Ana', 'Zoe']);
    sort('FG%');
    expect(order()).toEqual(['Zoe', 'Ana', 'Ben', 'Cam']);
    sort('FG%');
    expect(order()).toEqual(['Ben', 'Ana', 'Zoe', 'Cam']);
    expect(el.querySelectorAll('[aria-sort]')).toHaveLength(1);
    mode('Advanced metrics');
    expect(header('FG%').getAttribute('aria-sort')).toBe('ascending');
    expect(el.textContent).toContain('field goal attempts made');
    expect(order()).toEqual(['Ben', 'Ana', 'Zoe', 'Cam']);
  });

  it('preserves sorting through mode and period changes and resets unavailable columns', () => {
    sort('PTS');
    mode('Totals');
    expect(order()).toEqual(['Zoe', 'Ana', 'Ben', 'Cam']);
    fixture.componentRef.setInput('rows', [rows[1], rows[3], rows[0]]);
    fixture.detectChanges();
    expect(order()).toEqual(['Zoe', 'Ana', 'Cam']);
    mode('Per game');
    expect(order()).toEqual(['Ana', 'Zoe', 'Cam']);
    mode('Advanced metrics');
    expect(order()).toEqual(['Ana', 'Cam', 'Zoe']);
    expect(el.querySelector('[aria-sort]')).toBeNull();
    sort('PRA');
    expect(order()).toEqual(['Cam', 'Ana', 'Zoe']);
    mode('Totals');
    expect(el.querySelector('[aria-sort]')).toBeNull();
  });

  it('sorts Coverage by fraction then recorded games', () => {
    mode('Coverage');
    sort('PTS');
    expect(order()).toEqual(['Ben', 'Zoe', 'Ana', 'Cam']);
  });

  it('provides a sort control for every data column and leaves profile summaries unranked', () => {
    for (const label of ['Per game', 'Totals', 'Coverage', 'Advanced metrics']) {
      mode(label);
      const buttons = Array.from(el.querySelectorAll('th button'));
      expect(buttons.length).toBe(el.querySelectorAll('tbody tr:first-child td').length - 1);
      for (const button of buttons) {
        (button as HTMLButtonElement).click();
        fixture.detectChanges();
        expect(button.closest('th')?.hasAttribute('aria-sort')).toBe(true);
      }
    }
    fixture.componentRef.setInput('summary', true);
    fixture.componentRef.setInput('rows', [rows[2]]);
    fixture.detectChanges();
    expect(el.querySelector('th button, .rank')).toBeNull();
  });
});
