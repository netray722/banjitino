import { signal } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdvancedStats } from './advanced-stats.component';
import { Pickup } from '../pickup.service';
import { BLANK, EMPTY } from '../../../domain/pickup.constants';
import type { AdvancedReport } from '../../../domain/advanced/advanced.types';
import { advancedReport } from '../../../domain/advanced/report';
import type { Night, Teams } from '../../../domain/pickup.types';

describe('Advanced Stats', () => {
  it('orders each metric within qualification groups and marks only provisional values', async () => {
    const teams: Teams = [
      [1, 2, 3, 4, 5],
      [6, 7, 8, 9, 10],
    ];
    const games = [{ id: 1, teams, winner: 0 as const, changes: [], published: BLANK }];
    const night: Night = {
      id: 1,
      season: 0,
      date: '2026-02-01',
      games,
      name: 'Friday',
      closed: true,
      free: true,
      attendance: teams.flat(),
      serial: 2,
      departed: [],
      spots: [],
      stay: [],
      color: 0,
    };
    const report = advancedReport(
      EMPTY,
      [night],
      {
        owner: false,
        role: 'player',
        subject: 1,
        can: () => true,
      },
      false,
      night.id,
    );
    const row = report.players[0];
    const player = (
      id: number,
      efficiency: number,
      consistency: number,
      clutch: number,
      appearances: number,
    ) => ({
      ...row,
      id,
      efficiency,
      consistency,
      clutch,
      appearances,
      verifiedGames: appearances,
      games: 10,
      effGames: 10,
    });
    report.players = [
      {
        ...player(1, 4, 1, 9, 1),
        impact: {
          box: 2,
          adjusted: 1,
          games: 10,
          boxGames: 10,
          varied: true,
          stable: true,
          components: [],
        },
      },
      player(2, 7, 3, 1, 5),
      player(3, 8, 2, 5, 2),
      player(4, 5, 0, 2, 10),
      { ...row, id: 5, efficiency: undefined, consistency: undefined, clutch: undefined },
    ];
    const group = report.groups[0];
    report.groups = [
      [1, 1],
      [4, 2],
      [2, 1],
      [4, 3],
      [0, 0],
    ].map(([games, wins], i) => ({
      ...group,
      ids: [1, 2, 3, 4, 5 + i],
      games,
      wins,
    }));
    TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
    const pickup = TestBed.inject(Pickup);
    vi.spyOn(pickup, 'league').mockReturnValue({ ...EMPTY, nights: [night] });
    vi.spyOn(pickup, 'send').mockImplementation(async () => {
      pickup.advanced.set(report);
      return true;
    });
    const fixture = TestBed.createComponent(AdvancedStats);
    fixture.componentRef.setInput('period', 'Night');
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const values = () =>
      Array.from(el.querySelectorAll('.table .value'), (v) => v.textContent.replace(/\s/g, ''));
    expect(el.querySelector('[aria-label="Sort order"]')).toBeNull();
    expect(values()).toEqual(['8.0', '7.0', '5.0', '4.0', '—']);
    const metric = el.querySelector<HTMLSelectElement>('[aria-label="Impact measure"]')!;
    for (const [measure, value] of [
      ['Box Impact', '+2.0'],
      ['Adjusted Impact', '+1.0'],
    ]) {
      metric.value = measure;
      metric.dispatchEvent(new Event('change'));
      fixture.detectChanges();
      expect(metric.value).toBe(measure);
      expect(values()[0]).toBe(value);
      expect(el.querySelector('.identity small')?.textContent).toContain('Experimental');
      expect(el.textContent).toContain('Insufficient data');
      expect(el.querySelector('.readiness')).toBeNull();
      expect(el.querySelector('.rank')).toBeNull();
    }
    metric.value = 'Consistency';
    metric.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(values()).toEqual(['0.0', '1.0', '2.0', '3.0', '—']);
    const modes = el.querySelectorAll<HTMLButtonElement>('.modes button');
    modes[1].click();
    fixture.detectChanges();
    expect(values()).toEqual(['2.0', '1.0', '9.0*', '5.0*', '—']);
    modes[2].click();
    fixture.detectChanges();
    expect(values()).toEqual(['75.0%', '50.0%', '100.0%*', '50.0%*', '—']);
    expect(el.querySelector('.rank')).toBeNull();
  });

  it('keeps the league report visible across a background court update', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
      const p = TestBed.inject(Pickup);
      const http = TestBed.inject(HttpTestingController);
      const owner = { role: 'admin', owner: true, subject: 1, league: EMPTY };
      const snapshot = (revision: number) =>
        http.expectOne((r) => r.method === 'GET').flush({ ...owner, revision });
      const initial = p.refresh(true);
      snapshot(1);
      await initial;
      const fixture = TestBed.createComponent(AdvancedStats);
      const el: HTMLElement = fixture.nativeElement;
      await fixture.whenStable();
      const advanced = advancedReport(
        EMPTY,
        [],
        { ...owner, role: 'admin', can: () => true },
        false,
      );
      http.expectOne((r) => r.body?.type === 'viewAdvanced').flush({ role: 'admin', advanced });
      await Promise.resolve();
      snapshot(2);
      await vi.waitFor(() => expect(el.querySelector('.readiness')).toBeTruthy());
      window.dispatchEvent(new Event('scroll'));
      const poll = p.refresh();
      snapshot(3);
      await poll;
      await fixture.whenStable();
      expect(el.textContent).toContain('League · Advanced Stats');
      expect(el.querySelector('.readiness')).toBeTruthy();
      expect(el.querySelector('button.updated')).toBeNull();
      expect(el.querySelector('[aria-label="Refresh"]')?.getAttribute('title')).toBe(
        'Refresh advanced stats',
      );
      expect(el.textContent).not.toContain('Refresh to load');
      el.querySelector<HTMLButtonElement>('[aria-label="Refresh"]')!.click();
      await fixture.whenStable();
      expect(el.querySelector('.readiness')).toBeTruthy();
      http.expectOne('/api/pickup').flush({}, { status: 500, statusText: 'Failed' });
      await vi.waitFor(() => expect(el.textContent).toContain('Results may be out of date'));
      expect(el.querySelector('.readiness')).toBeTruthy();
      http.verify();
    } finally {
      vi.useRealTimers();
    }
  });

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
          advancedStale: () => false,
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
