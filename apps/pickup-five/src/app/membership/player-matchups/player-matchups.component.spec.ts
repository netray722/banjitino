import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { PlayerMatchups } from './player-matchups.component';

it('requires both shared results and lineups, and clears the lists when access changes', () => {
  const grants = signal(['history', 'lineups']);
  const p = {
    member: () => ({ chemistry: [], rivals: [] }),
    subject: () => 1,
    can: (key: string) => grants().includes(key),
    league: () => ({ nights: [] }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: Pickup, useValue: p }] });
  const fixture = TestBed.createComponent(PlayerMatchups);
  fixture.componentRef.setInput('playerId', 2);
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Chemistry');
  expect(fixture.nativeElement.textContent).toContain('Rivals');
  for (const allowed of [['history'], ['lineups'], []]) {
    grants.set(allowed);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.matchups')).toBeNull();
  }
});
