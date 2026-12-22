import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Pickup } from './pickup.service';
import { EMPTY } from './pickup.constants';
import { TestBed } from '@angular/core/testing';
import { App } from './app.component';

describe('App', () => {
  const root = document.documentElement;
  const originalUrl = location.href;

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete root.dataset['pickupPrivate'];
    history.replaceState(null, '', originalUrl);
    localStorage.removeItem('pf-public');
  });

  async function refresh(role: string, owner = false) {
    const pending = TestBed.inject(Pickup).refresh(true);
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.method === 'GET' && r.params.get('since') === '-1')
      .flush({ league: EMPTY, revision: 1, role, owner, canLock: true });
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

  it.each(['public', 'kiosk', 'admin'])(
    'locks the entire app for %s sessions by default',
    async (role) => {
      await refresh(role);
      const p = TestBed.inject(Pickup);
      p.route.set('settings/players');
      const fixture = TestBed.createComponent(App);
      await fixture.whenStable();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('input[type=password]')).toBeTruthy();
      expect(
        el.querySelector('header, nav, footer, app-organizer, app-check-in, app-court'),
      ).toBeNull();
      expect(localStorage.getItem('pf-public')).toBeNull();
    },
  );

  it('unlocks the court only after verifying the owner and locks again on expiry', async () => {
    await refresh('public');
    const p = TestBed.inject(Pickup);
    p.route.set('history');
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
          canLock: true,
        });
      await fixture.whenStable();
      if (!owner) {
        expect(el.querySelector('[role=alert]')?.textContent).toContain('owner password');
        expect(el.querySelector('nav')).toBeNull();
      }
    }
    expect(el.querySelector('app-court')).toBeTruthy();
    expect(p.canLock()).toBe(false);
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
    root.dataset['pickupPrivate'] = 'false';
    await refresh('public');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('pf-jersey')).toHaveLength(2);
    expect(el.textContent).toContain('No active night');
    expect(el.textContent).not.toContain('Saturday Run');
    expect(el.querySelectorAll('nav button')).toHaveLength(5);
    expect(el.querySelector('a[href="#check-in"]')).toBeNull();
    await refresh('admin', true);
    expect(TestBed.inject(Pickup).canLock()).toBe(true);
  });
});
