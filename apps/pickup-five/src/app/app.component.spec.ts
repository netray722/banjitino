import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Pickup } from './pickup.service';
import { EMPTY } from '../../domain/pickup.constants';
import { startingAvatar } from '../../domain/player-face/card';
import { DEFAULT_ROLES } from '../../domain/organizer/access.constants';
import { TestBed } from '@angular/core/testing';
import { App } from './app.component';

describe('App', () => {
  const originalUrl = location.href;

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    history.replaceState(null, '', originalUrl);
    localStorage.removeItem('pf-public');
  });

  async function refresh(role: string, owner = false, lockdown = true) {
    const pending = TestBed.inject(Pickup).refresh(true);
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.method === 'GET' && r.params.get('since') === '-1')
      .flush({
        league: EMPTY,
        revision: 1,
        role,
        owner,
        lockdown,
        access: { name: 'Member', permissions: ['court', 'history', 'ownStats'] },
      });
    await pending;
  }

  beforeEach(async () => {
    // Drive refreshes explicitly without racing the automatic court poll.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClientTesting()],
    }).compileComponents();
  });

  async function playerSession(preview: boolean) {
    const p = TestBed.inject(Pickup);
    p.preview.set(preview);
    const pending = p.refresh(true);
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.method === 'GET')
      .flush({
        role: 'player',
        subject: 3,
        revision: 1,
        lockdown: false,
        access: DEFAULT_ROLES.find((r) => r.id === 'player'),
        membership: { requests: [], games: [], members: [], directory: {}, attendance: [] },
        league: {
          ...EMPTY,
          players: [
            {
              id: 3,
              name: 'Alex',
              jersey: 12,
              positions: [],
              avatar: startingAvatar(3),
              playstyle: 'All-around',
            },
          ],
        },
      });
    await pending;
    p.route.set('profile');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { p, fixture, el: fixture.nativeElement as HTMLElement };
  }

  it.each([false, true])(
    'shows the personal editor without Members or Reviews (preview %s)',
    async (preview) => {
      const { p, fixture, el } = await playerSession(preview);
      expect(el.querySelector('pf-avatar-editor')).toBeTruthy();
      expect(el.querySelector('nav')?.textContent).not.toContain('Settings');
      for (const path of ['settings', 'settings/membership']) {
        p.route.set(path);
        await fixture.whenStable();
        expect(el.querySelector('app-organizer, app-member-management')).toBeNull();
        expect(el.textContent).not.toContain('Reviews (');
      }
    },
  );

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('PICKUP FIVE');
  });

  it.each(['public', 'player', 'admin'])(
    'locks the entire app for %s sessions by default',
    async (role) => {
      await refresh(role);
      const p = TestBed.inject(Pickup);
      p.route.set('settings/players');
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('app-sign-in')).toBeTruthy();
      expect(el.textContent).not.toContain('Owner recovery');
      expect(
        el.querySelector('header, nav, footer, app-organizer, app-check-in, app-court'),
      ).toBeNull();
      expect(localStorage.getItem('pf-public')).toBeNull();
    },
  );

  it('unlocks the court only after verifying the owner and locks again on expiry', async () => {
    await refresh('public');
    const p = TestBed.inject(Pickup);
    history.replaceState(null, '', '#owner-recovery');
    p.route.set('owner-recovery');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    for (const owner of [false, true]) {
      const input = el.querySelector('input')!;
      input.value = 'test-password';
      input.dispatchEvent(new Event('input'));
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      const login = http.expectOne('/api/pickup');
      expect(login.request.body).toMatchObject({ type: 'login', password: 'test-password' });
      login.flush({ role: 'admin' });
      await Promise.resolve();
      http
        .expectOne((r) => r.params.get('role') === 'admin')
        .flush({
          league: EMPTY,
          revision: 1,
          role: 'admin',
          owner,
        });
      await fixture.whenStable();
      if (!owner) {
        expect(el.querySelector('[role=alert]')?.textContent).toContain('owner password');
        expect(el.querySelector('nav')).toBeNull();
      }
    }
    expect(el.querySelector('app-court')).toBeTruthy();
    await refresh('public');
    await fixture.whenStable();
    expect(el.querySelector('app-court')).toBeNull();
    expect(el.querySelector('app-owner-login')).toBeTruthy();
  });

  it('hides cached data on disconnect and resumes a verified owner session', async () => {
    localStorage.setItem('pf-public', JSON.stringify({ ...EMPTY, serial: 42 }));
    const p = TestBed.inject(Pickup);
    const pending = p.refresh(true);
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url === '/api/pickup')
      .error(new ProgressEvent('error'));
    await pending;
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Reconnecting');
    expect(p.league().serial).toBe(0);
    await refresh('admin', true);
    await fixture.whenStable();
    expect(el.querySelector('nav')).toBeTruthy();
  });

  it('uses the redesigned court for an empty night without showing sample games', async () => {
    await refresh('player', false, false);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('pf-jersey')).toHaveLength(2);
    expect(el.textContent).toContain('No active night');
    expect(el.textContent).not.toContain('Saturday Run');
    expect(Array.from(el.querySelectorAll('nav button'), (b) => b.textContent?.trim())).toEqual([
      'Court',
      'Players',
      'History',
    ]);
    expect(el.querySelector('a[href="#check-in"]')).toBeNull();
  });

  it('closes an open court on a lockdown response, keeps login available and reopens on the next verified player snapshot', async () => {
    await refresh('player', false, false);
    const fixture = TestBed.createComponent(App);
    const p = TestBed.inject(Pickup);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-court')).toBeTruthy();
    const pending = p.refresh();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url === '/api/pickup')
      .flush({ lockdown: true }, { status: 403, statusText: 'Forbidden' });
    await pending;
    await fixture.whenStable();
    expect(p.online()).toBe(true);
    expect(el.querySelector('app-court')).toBeNull();
    expect(el.querySelector('app-sign-in')).toBeTruthy();
    expect(el.textContent).not.toContain('Owner recovery');
    await refresh('player', false, false);
    await fixture.whenStable();
    expect(el.querySelector('app-court')).toBeTruthy();
  });

  it('requires membership even outside lockdown and blocks legacy deep links', async () => {
    await refresh('public', false, false);
    const fixture = TestBed.createComponent(App);
    const p = TestBed.inject(Pickup);
    p.route.set('leaders');
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-sign-in')).toBeTruthy();
    expect(el.querySelector('nav,app-leaders,app-court')).toBeNull();
    await refresh('player', false, false);
    for (const page of ['leaders', 'settings/roles']) {
      p.route.set(page);
      await fixture.whenStable();
      expect(el.querySelector('app-leaders,app-players,app-organizer')).toBeNull();
    }
    p.route.set('players');
    await fixture.whenStable();
    expect(el.querySelector('app-players')).toBeTruthy();
    expect(el.querySelector('app-statistics,app-leaders')).toBeNull();
  });
  it('keeps lockdown owner-only and confirms before ending other sessions', async () => {
    await refresh('admin', false, false);
    const p = TestBed.inject(Pickup);
    p.route.set('settings/lockdown');
    const fixture = TestBed.createComponent(App);
    const el: HTMLElement = fixture.nativeElement;
    const action = () => el.querySelector<HTMLButtonElement>('.lockdown > button');
    await fixture.whenStable();
    expect(action()).toBeNull();
    await refresh('admin', true);
    await fixture.whenStable();
    expect(action()?.textContent).toContain('Turn off lockdown');
    action()!.click();
    const change = TestBed.inject(HttpTestingController).expectOne('/api/pickup');
    expect(change.request.body).toEqual({ type: 'setLockdown', enabled: false, revision: 1 });
    change.flush({ league: EMPTY, revision: 2, role: 'admin', owner: true, lockdown: false });
    await fixture.whenStable();
    expect(action()?.textContent).toContain('Enable lockdown');
    const dialog = el.querySelector<HTMLDialogElement>('.lockdown dialog')!;
    const show = vi.fn();
    dialog.showModal = show;
    dialog.close = vi.fn();
    action()!.click();
    expect(show).toHaveBeenCalledOnce();
    dialog.querySelector('button')!.click();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone('/api/pickup');
    action()!.click();
    dialog.querySelector<HTMLButtonElement>('button.danger')!.click();
    const enable = http.expectOne('/api/pickup');
    expect(enable.request.body).toEqual({ type: 'setLockdown', enabled: true, revision: 2 });
    enable.flush({ league: EMPTY, revision: 3, role: 'admin', owner: true, lockdown: true });
  });
});
