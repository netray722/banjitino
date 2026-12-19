import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Pickup } from './pickup.service';
import { EMPTY } from './pickup.constants';
import { TestBed } from '@angular/core/testing';
import { App } from './app.component';

describe('App', () => {
  beforeEach(async () => {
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

  it('uses the redesigned court for an empty night without showing sample games', async () => {
    const pending = TestBed.inject(Pickup).refresh(true);
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url === '/api/pickup')
      .flush({ league: structuredClone(EMPTY), revision: 1, role: 'public' });
    await pending;
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('pf-jersey')).toHaveLength(2);
    expect(el.textContent).toContain('No active night');
    expect(el.textContent).not.toContain('Saturday Run');
    expect(el.querySelectorAll('nav button')).toHaveLength(5);
    expect(el.querySelector('a[href="#check-in"]')).toBeNull();
  });
});
