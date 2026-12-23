import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Pickup } from '../pickup.service';
import { DEFAULT_ROLES } from '../../../domain/organizer/access.constants';
import { BLANK, EMPTY } from '../../../domain/pickup.constants';
import { apply } from '../../../domain/league';
import { History } from './history.component';

describe('History', () => {
  async function renderRole(role: string, withStats = false) {
    const p = TestBed.inject(Pickup),
      http = TestBed.inject(HttpTestingController);
    const league = structuredClone(EMPTY);
    for (const command of [
      { type: 'pastSeason', name: 'Winter', start: '2025-01-01', end: '2025-03-31' },
      {
        type: 'night',
        name: 'Friday',
        season: 1,
        historical: true,
        date: '2025-01-10',
        free: false,
      },
      ...['A', 'B', 'C'].map((name) => ({ type: 'register', player: { name, positions: [] } })),
      { type: 'backfill', id: 2, teams: [[3], [4]], winner: 0, name: 'Final' },
    ])
      apply(league, command, 'admin');
    if (withStats) {
      apply(league, { type: 'result', id: 6, winner: 0, score: [17, 12] }, 'admin');
      apply(
        league,
        {
          type: 'sheet',
          id: 6,
          publish: true,
          sheet: {
            ...BLANK,
            roster: { starters: [[3], [4]], subs: [[5], []] },
            totals: { 3: { pts: 8, ast: 1, fgm: 4, fga: 6 }, 5: { pts: 6, fgm: 3, fga: 8 } },
          },
        },
        'admin',
      );
    }
    const pending = p.refresh(true);
    http
      .match((r) => r.method === 'GET')
      .at(-1)!
      .flush({
        league,
        revision: 1,
        role: 'admin',
        access:
          role === 'scorekeeper'
            ? {
                id: role,
                name: 'Custom scorekeeper',
                permissions: ['recordStats', 'editStats', 'lineups', 'history'],
              }
            : DEFAULT_ROLES.find((r) => r.id === role),
      });
    await pending;
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const button = (label: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent.trim() === label);
    const click = (label: string) => {
      expect(button(label), label).toBeDefined();
      button(label)!.click();
      fixture.detectChanges();
    };
    return { el, p, http, button, click };
  }
  let component: History;
  let fixture: ComponentFixture<History>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [History],
      providers: [provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(History);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('shows managers title and game order controls', async () => {
    const { el, click, http } = await renderRole('owner');
    click('⋯ Game');
    const title = el.querySelector<HTMLInputElement>('[name=name]')!;
    expect(title.value).toBe('Final');
    title.value = 'Rematch';
    click('Save');
    expect(http.expectOne((r) => r.method === 'POST').request.body).toMatchObject({
      type: 'editGame',
      name: 'Rematch',
      id: 6,
      night: 2,
      index: 0,
    });
  });
  it('adds a historical game with different team sizes', async () => {
    const { el, click, http } = await renderRole('owner');
    click('＋ Add');
    click('Add past game');
    const choose = (name: string) => {
      const player = Array.from(el.querySelectorAll<HTMLButtonElement>('.results button')).find(
        (b) => b.textContent.endsWith(name),
      )!;
      player.click();
      fixture.detectChanges();
    };
    choose('A');
    choose('B');
    click('＋ Black starter');
    choose('C');
    click('Save');
    expect(http.expectOne((r) => r.method === 'POST').request.body).toMatchObject({
      type: 'backfill',
      teams: [[3, 4], [5]],
    });
  });
  it('lets scorekeepers edit a draft roster in both modes without management or publishing', async () => {
    const { el, p, button, click, http } = await renderRole('scorekeeper');
    expect(button('＋ Add')).toBeUndefined();
    p.editing.set(6);
    fixture.detectChanges();
    click('Box score');
    click('＋ White sub');
    el.querySelector<HTMLButtonElement>('.results button')!.click();
    fixture.detectChanges();
    click('Play-by-play');
    expect(el.textContent).toContain('1 sub');
    expect(button('Publish partial')).toBeUndefined();
    click('Save draft');
    expect(http.expectOne((r) => r.method === 'POST').request.body).toMatchObject({
      type: 'sheet',
      publish: false,
      sheet: { roster: { starters: [[3], [4]], subs: [[5], []] } },
    });
  });
  it('keeps a live full-team total for a single-player filter, including subs', async () => {
    const { el, click, p } = await renderRole('admin', true);
    const footers = () => Array.from(el.querySelectorAll('tfoot'));
    expect(footers()).toHaveLength(2);
    expect(footers()[0].querySelector('td')?.textContent.trim()).toBe('14');
    expect(footers()[0].textContent).not.toContain('*');
    expect(footers()[0].textContent).toContain('1 of 2 players recorded');
    expect(footers()[0].textContent).toContain('50.0%');
    expect(footers()[0].textContent).toContain('+5');
    expect(footers()[1].textContent).toContain('-5');
    p.editing.set(6);
    fixture.detectChanges();
    click('Box score');
    expect(footers()[0].querySelector('input')).toBeNull();
    const filter = el.querySelector<HTMLSelectElement>('select[aria-label="Filter player"]')!;
    filter.value = '3';
    filter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(footers()).toHaveLength(1);
    const points = el.querySelector<HTMLInputElement>('tbody input')!;
    points.value = '10';
    points.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(footers()[0].querySelector('td')?.textContent).toContain('16');
  });

  it('keeps chronological play identities when editing, inserting, removing and undoing newest first', async () => {
    const { el, p, click, http } = await renderRole('scorekeeper');
    p.editing.set(6);
    fixture.detectChanges();
    const rows = () => Array.from(el.querySelectorAll('.timeline .row'));
    const action = (row: Element, label: string) => {
      Array.from(row.querySelectorAll('button'))
        .find((b) => b.textContent.trim() === label)!
        .click();
      fixture.detectChanges();
    };
    expect(el.querySelector('.last-play')).toBeNull();
    click('Add event');
    click('Rebound');
    click('Add event');
    expect(rows()[0].textContent).toContain('#2 · 2–0');
    expect(rows()[0].textContent).toContain('Rebound');
    expect(rows()[1].textContent).toContain('#1 · 2–0');
    action(el.querySelector('.last-play')!, 'Edit');
    click('Made shot');
    click('Update event');
    expect(rows()[0].textContent).toContain('#2 · 4–0');
    action(rows()[0], 'Insert before');
    click('Assist');
    click('Insert before #2');
    expect(rows()[0].textContent).toContain('#3 · 4–0');
    expect(rows()[1].textContent).toContain('Assist');
    action(rows()[2], 'Remove');
    expect(rows()[0].textContent).toContain('#2 · 2–0');
    action(el.querySelector('.last-play')!, 'Remove');
    expect(rows()).toHaveLength(1);
    expect(el.querySelector('.last-play')?.textContent).toContain('Assist');
    click('Undo · Z');
    expect(rows()).toHaveLength(2);
    click('Save draft');
    expect(http.expectOne((r) => r.method === 'POST').request.body.sheet.events).toMatchObject([
      { kind: 'assist' },
      { kind: 'two' },
    ]);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
