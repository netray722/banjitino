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
    if (role === 'player') {
      // A Player receives a personal line separately from the shared game.
      const first = league.nights[0].games[0];
      first.roster = first.published?.roster;
      delete first.published;
      league.players[0].jersey = 23;
      league.players[0].nickname = 'Nickname';
      league.nights[0].games.push({ ...first, id: 7, score: undefined, roster: undefined });
      league.nights.push({
        ...league.nights[0],
        name: 'Community',
        id: 8,
        date: '2025-01-03',
        season: 0,
        games: [{ ...first, id: 9, teams: [[4], [5]], roster: undefined }],
      });
    }
    const pending = p.refresh(true);
    http
      .match((r) => r.method === 'GET')
      .at(-1)!
      .flush({
        league,
        revision: 1,
        role: role === 'player' ? 'player' : 'admin',
        ...(role === 'player'
          ? {
              subject: 3,
              membership: {
                games: [
                  { id: 6, won: true, published: true, stats: { pts: 8, reb: 7, ast: 1, stl: 0 } },
                  { id: 7, won: true, published: false, stats: {} },
                ],
              },
            }
          : {}),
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
    const press = (selector: string) => {
      const trigger = el.querySelector<HTMLButtonElement>(selector)!;
      if (trigger.hasAttribute('aria-haspopup')) {
        const dialog = trigger.parentElement!.querySelector('dialog')!;
        dialog.showModal = () => {
          dialog.open = true;
        };
      }
      trigger.click();
      fixture.detectChanges();
    };
    return { el, p, http, button, click, press };
  }
  let component: History;
  let fixture: ComponentFixture<History>;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
    await TestBed.configureTestingModule({
      imports: [History],
      providers: [provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(History);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('offers Studio import only to scorers and reads the chosen game', async () => {
    const { click, http, press, button } = await renderRole('owner', true);
    press('.scorecard');
    expect(button('Import Studio JSON')).toBeDefined();
    click('Game report');
    expect(http.expectOne((r) => r.method === 'POST').request.body).toMatchObject({
      id: 6,
      type: 'studioRead',
      revision: 1,
    });
  });
  it('hides Studio drafts and imports for personal history', async () => {
    const { press, button } = await renderRole('player', true);
    press('.scorecard');
    expect(button('Import Studio JSON')).toBeUndefined();
    expect(button('Game report')).toBeUndefined();
  });
  it('shows managers title and game order controls', async () => {
    const { el, click, http, press } = await renderRole('owner');
    press('.scorecard');
    press('[aria-label="Game 1 actions"]');
    click('Edit game');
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
    const { el, click, http, press } = await renderRole('owner');
    press('[aria-label="Friday actions"]');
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
    expect(el.querySelector('app-history-controls')).toBeNull();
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
    const { el, click, p, press, http } = await renderRole('admin', true);
    press('.scorecard');
    expect(el.querySelector('table')).toBeNull();
    click('Box Score');
    const audit = http.expectOne((r) => r.method === 'POST');
    expect(audit.request.body).toMatchObject({ type: 'viewGame', id: 6 });
    expect(el.querySelector('table')).toBeNull();
    audit.flush({
      role: 'admin',
      revision: 2,
      league: p.league(),
      access: DEFAULT_ROLES.find((r) => r.id === 'admin'),
    });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(el.querySelector('table')).not.toBeNull();
    });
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

  it('keeps personal lines private, preserves zero, and expands games independently', async () => {
    const { el, press, button } = await renderRole('player', true);
    expect(el.querySelector('.record')?.textContent).toContain('2W 0L');
    expect(el.querySelector('.scorecard')?.textContent).toContain('Game 2');
    expect(el.textContent).toContain('Score not recorded');
    press('#history-game-7');
    expect(el.querySelector('dl, a')).toBeNull();
    press('#history-game-6');
    expect(el.querySelectorAll('.lineups')).toHaveLength(2);
    expect(el.querySelector('.personal a')?.getAttribute('href')).toBe('#progress/6');
    expect(
      Array.from(el.querySelectorAll('.personal h3,dt,dd'), (e) => e.textContent).join(' '),
    ).toBe('Your stats PTS 8 REB 7 AST 1 STL 0 BLK —');
    expect(el.querySelector('.teammate.you')?.textContent).toContain('#23');
    expect(el.querySelector('.teammate.you')?.textContent).toContain('You');
    expect(el.textContent).not.toContain('Nickname');
    expect(el.textContent).toContain('Subs');
    expect(el.querySelector('.lineups button,.lineups a,.status,app-history-controls')).toBeNull();
    expect(button('Box Score')).toBeUndefined();
  });

  it('filters nights independently of participation, date and multiple expansions', async () => {
    const { el, click, press } = await renderRole('player', true);
    expect(el.textContent).toContain('Season Night · Winter');
    expect(el.querySelectorAll('.night')).toHaveLength(2);
    press('.night + .night h2 button');
    expect(el.querySelectorAll('.scorecard')).toHaveLength(3);
    press('#history-game-9');
    const otherNight = el.querySelector('.night + .night')!;
    expect(otherNight.querySelector('.lineups')).not.toBeNull();
    expect(otherNight.querySelector('.personal,.result,.record')).toBeNull();
    const change = (selector: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    press('.calendar');
    change('input[type=date]', '2025-01-03');
    expect(el.textContent).not.toContain('Friday');
    expect(el.textContent).toContain('Community');
    click('Clear');
    click('My games');
    expect(el.textContent).not.toContain('Community');
    change('select[aria-label="Filter nights"]', '0');
    expect(el.textContent).toContain('No games match these filters.');
    click('All games');
    expect(el.textContent).toContain('Community');
    expect(el.textContent).not.toContain('Friday');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
