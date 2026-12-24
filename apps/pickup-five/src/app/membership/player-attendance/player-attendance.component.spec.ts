import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { PlayerAttendance } from './player-attendance.component';

it('keeps totals visible and only shows the selected player’s authorized dates', () => {
  const dates = signal(false);
  const p = {
    member: () => ({
      directory: { 2: { nights: 1, games: 6, seasons: 1 } },
      attendance: ['2026-02-10'],
    }),
    subject: () => 1,
    can: (key: string) => key === 'attendance' && dates(),
    league: () => ({
      nights: [
        { date: '2026-02-11', attendance: [2] },
        { date: '2026-02-12', attendance: [1] },
      ],
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: Pickup, useValue: p }] });
  const fixture = TestBed.createComponent(PlayerAttendance);
  fixture.componentRef.setInput('playerId', 2);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('details')).toBeNull();
  expect(el.textContent).toContain('6');
  expect(el.textContent).not.toContain('2026');
  dates.set(true);
  fixture.detectChanges();
  expect(el.textContent).toContain('2026-02-11');
  expect(el.textContent).not.toContain('2026-02-10');
  expect(el.textContent).not.toContain('2026-02-12');
  dates.set(false);
  fixture.detectChanges();
  expect(el.textContent).not.toContain('2026');
});
