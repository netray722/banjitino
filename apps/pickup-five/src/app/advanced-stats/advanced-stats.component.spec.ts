import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AdvancedStats } from './advanced-stats.component';
import { Pickup } from '../pickup.service';
import { EMPTY } from '../../../domain/pickup.constants';
import type { AdvancedReport } from '../../../domain/advanced/advanced.types';
import { advancedReport } from '../../../domain/advanced/report';
import type { Night, Teams } from '../../../domain/pickup.types';

describe('Advanced Stats', () => {
  for (const personal of [true, false]) {
    it(
      'renders ' +
        (personal ? 'private highlights without rankings' : 'ranked groups and owner readiness'),
      async () => {
        const teams: Teams = [
          [1, 2, 3, 4, 5],
          [6, 7, 8, 9, 10],
        ];
        const games = Array.from({ length: 5 }, (_, id) => ({
          id,
          teams,
          winner: 0 as const,
          changes: [],
        }));
        const nights: Night[] = [
          {
            games,
            date: '2026-01-01',
            id: 1,
            season: 0,
            name: 'Friday',
            closed: true,
            free: true,
            attendance: teams.flat(),
            serial: 6,
            departed: [],
            spots: [],
            stay: [],
            color: 0,
          },
        ];
        const advanced = signal<AdvancedReport | undefined>(undefined);
        const mock = {
          advanced,
          season: () => undefined,
          league: () => ({ ...EMPTY, nights }),
          busy: () => false,
          owner: () => true,
          player: (id: number) => ({ name: 'Player ' + id }),
          send: async (data: { personal: boolean }) => {
            expect(data.personal).toBe(personal);
            advanced.set(
              advancedReport(
                EMPTY,
                nights,
                { owner: true, role: 'admin', subject: 1, can: () => true },
                personal,
              ),
            );
            return true;
          },
        };
        TestBed.configureTestingModule({
          imports: [AdvancedStats],
          providers: [{ provide: Pickup, useValue: mock }],
        });
        const fixture = TestBed.createComponent(AdvancedStats);
        fixture.componentRef.setInput('personal', personal);
        fixture.detectChanges();
        await fixture.whenStable();
        const el: HTMLElement = fixture.nativeElement;
        el.querySelectorAll<HTMLButtonElement>('.modes button')[2].click();
        fixture.detectChanges();
        expect(el.textContent).toContain('100.0%');
        expect(!!el.querySelector('.readiness')).toBe(!personal);
        expect(!!el.querySelector('.rank')).toBe(!personal);
        advanced.set(undefined);
        fixture.detectChanges();
        expect(el.textContent).not.toContain('Player 1');
      },
    );
  }
});
