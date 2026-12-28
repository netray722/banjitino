import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Pickup } from '../../pickup.service';
import { AbilityRatings } from './ability-ratings.component';
import { abilityReport } from '../../../../domain/leaders/standings';
import { EMPTY } from '../../../../domain/pickup.constants';
import { apply } from '../../../../domain/league';
import { DEFAULT_ROLES } from '../../../../domain/organizer/access.constants';

afterEach(() => {
  vi.useRealTimers();
});

async function setup(owner = true, includeNineGames = false) {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
  const pickup = TestBed.inject(Pickup);
  const http = TestBed.inject(HttpTestingController);
  const league = structuredClone(EMPTY);
  for (const [name, rating] of [
    ['Ali', 5],
    ['Bo', 1],
    ['Cal', 3],
  ] as const)
    apply(league, { type: 'register', player: { name, rating, positions: [] } }, 'admin');
  apply(
    league,
    {
      type: 'night',
      season: 0,
      date: '2026-12-01',
      name: 'Pickup',
      free: false,
      historical: false,
    },
    'admin',
  );
  apply(league, { type: 'checkIn', id: 2 }, 'admin');
  league.players.push({ id: 4, name: 'Former', positions: [], archived: true });
  if (includeNineGames) league.players.push({ id: 5, name: 'Dee', positions: [], rating: 5 });
  league.nights[0].games = Array.from({ length: 10 }, (_, i) => ({
    id: i + 10,
    teams: [[2], [i ? (includeNineGames ? 5 : 4) : 3]],
    changes: [],
    winner: 0,
  }));
  const access = owner
    ? DEFAULT_ROLES.find((r) => r.id === 'owner')
    : { id: 'helper', name: 'Scout', permissions: ['ratings'] };
  const snapshot = (revision: number) => ({
    role: 'admin',
    owner,
    subject: 1,
    access,
    league: structuredClone(league),
    revision,
  });
  const refresh = pickup.refresh(true);
  http.expectOne((r) => r.method === 'GET').flush(snapshot(1));
  await refresh;
  const fixture = TestBed.createComponent(AbilityRatings);
  const root: HTMLElement = fixture.nativeElement;
  await fixture.whenStable();
  const reply = async (type: string, revision: number) => {
    http
      .expectOne((r) => r.method === 'POST' && r.body.type === type)
      .flush({ role: 'admin', abilities: abilityReport(league) });
    await Promise.resolve();
    http.expectOne((r) => r.method === 'GET').flush(snapshot(revision));
    await vi.waitFor(() => expect(pickup.busy()).toBe(false));
    await fixture.whenStable();
  };
  await reply('viewRatings', 2);
  const rows = () => Array.from(root.querySelectorAll<HTMLButtonElement>('button.player'));
  const select = async (label: string, value: string) => {
    const el = root.querySelector<HTMLSelectElement>('select[aria-label="' + label + '"]')!;
    el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
  };
  const edit = async () => {
    root.querySelector<HTMLButtonElement>('.initial button')!.click();
    await fixture.whenStable();
  };
  return { fixture, root, pickup, rows, select, http, snapshot, league, reply, edit };
}

it('sorts within stages and marks scores through game nine in either direction', async () => {
  const { fixture, root, rows } = await setup(true, true);
  const names = () => rows().map((button) => button.querySelector('strong')!.textContent);
  const stars = () =>
    Array.from(root.querySelectorAll('.score'), (el) => !!el.querySelector('sup'));
  const descending = names();
  expect(descending[0]).toBe('Bo');
  expect(descending.at(-1)).toBe('Ali');
  expect(stars()).toEqual([false, true, true, true]);
  root.querySelector<HTMLButtonElement>('th:last-child button')!.click();
  await fixture.whenStable();
  expect(names()).toEqual(['Bo', descending[2], descending[1], 'Ali']);
  expect(stars()).toEqual([false, true, true, true]);
});

it('opens and closes from any cell and keeps one explanation outside the table', async () => {
  const { fixture, root, rows } = await setup();
  const guide = root.querySelector('details')!;
  expect(guide.open).toBe(false);
  expect(guide.querySelector('summary')?.textContent).toBe('How points are calculated');
  guide.open = true;
  const cells = root.querySelectorAll<HTMLElement>('tr.entry:first-child td');
  for (const cell of cells) {
    cell.click();
    await fixture.whenStable();
    expect(rows()[0].getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelectorAll('details')).toHaveLength(1);
    expect(root.querySelector('table details')).toBeNull();
    root.querySelector<HTMLElement>('.entry.open .score')!.click();
    await fixture.whenStable();
    expect(rows()[0].getAttribute('aria-expanded')).toBe('false');
  }
  expect(guide.open).toBe(true);
});

it('keeps a provisional 100 last in the same list and explains incomplete records', async () => {
  const { fixture, root, rows, select } = await setup();
  expect(rows()).toHaveLength(3);
  expect(rows().at(-1)?.textContent).toContain('Ali');
  expect(root.querySelector('.entry:last-child .score')?.textContent).toContain('100*');
  expect(root.querySelectorAll('tbody')).toHaveLength(1);
  for (const label of ['Ability', 'Games', 'Player', 'Initial', 'Form']) {
    const button = Array.from(root.querySelectorAll('th button')).find((b) =>
      b.textContent?.includes(label),
    ) as HTMLButtonElement;
    for (let i = 0; i < 2; i++) {
      button.click();
      await fixture.whenStable();
      expect(rows()[0].textContent).toContain('Established');
      expect(rows()[1].textContent).toContain('Developing');
      expect(rows().at(-1)?.textContent).toContain('Ali');
    }
  }
  await select('Filter players', 'Fewer than 10 games');
  expect(rows()).toHaveLength(2);
  expect(rows()[0].textContent).toContain('Developing');
  await select('Filter players', 'Checked in tonight');
  expect(rows()).toHaveLength(1);
  expect(rows()[0].textContent).toContain('Established');
  rows()[0].click();
  await fixture.whenStable();
  expect(root.textContent).toContain('Limited coverage');
  expect(root.querySelector('.initial')).toBeNull();
  expect(root.querySelector('.total')?.textContent).not.toContain('*');
  await select('Filter players', 'No games played');
  expect(rows()).toHaveLength(1);
  expect(rows()[0].textContent).toContain('Unplayed');
});

it('previews before saving and sends only the selected player and rating', async () => {
  const { fixture, root, rows, select, league, reply, http, edit } = await setup();
  rows().at(-1)!.click();
  await fixture.whenStable();
  expect(root.querySelector('form')).toBeNull();
  await edit();
  await select('Initial rating', '2');
  expect(root.textContent).toContain('Ability 100* → 25*');
  http.expectNone((r) => r.method === 'POST');
  root.querySelector<HTMLButtonElement>('form button')!.click();
  http.expectNone(
    (r) => r.method === 'POST' && (r.body.id !== 1 || r.body.rating !== 2 || r.body.player),
  );
  league.players[0].rating = 2;
  await reply('setInitialRating', 3);
  expect(root.querySelector('.entry.open .score')?.textContent).toContain('25*');
  expect(root.querySelector('form')).toBeNull();
  http.verify();
});

it('previews a developing score, cancels edits and hides the editor at 10 games', async () => {
  const { fixture, root, rows, select, league, edit } = await setup();
  const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
  search.value = '#' + league.players[2].jersey;
  search.dispatchEvent(new Event('input'));
  await fixture.whenStable();
  expect(rows()).toHaveLength(1);
  expect(rows()[0].textContent).toContain('Cal');
  rows()[0].click();
  await fixture.whenStable();
  expect(root.querySelector('.total')?.textContent).toContain('49.55*');
  await edit();
  await select('Initial rating', '5');
  expect(root.textContent).toContain('Ability 49.55* → 94.55*');
  await edit();
  expect(root.querySelector('form')).toBeNull();
  await edit();
  expect(root.querySelector<HTMLSelectElement>('form select')!.value).toBe('3');
  search.value = 'Bo';
  search.dispatchEvent(new Event('input'));
  await fixture.whenStable();
  rows()[0].click();
  await fixture.whenStable();
  expect(root.querySelector('.initial')).toBeNull();
  expect(root.querySelector('.total')?.textContent).toContain('75');
});

it('shows the complete breakdown with the ratings grant alone and clears it on revocation', async () => {
  const { fixture, root, rows, pickup, http, snapshot } = await setup(false);
  rows()[1].click();
  await fixture.whenStable();
  expect(root.querySelector('.detail')?.textContent).toContain('Adjusted wins');
  expect(root.querySelector('.initial')?.textContent).toContain('90%');
  expect(root.querySelector('.initial button')).toBeNull();
  expect(root.querySelector('form')).toBeNull();
  const pending = pickup.refresh(true);
  http
    .expectOne((r) => r.method === 'GET')
    .flush({ ...snapshot(3), access: { id: 'helper', name: 'Scout', permissions: [] } });
  await pending;
  await fixture.whenStable();
  expect(pickup.abilities()).toBeUndefined();
  expect(root.textContent?.trim()).toBe('');
});
