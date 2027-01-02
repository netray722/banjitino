import { TestBed } from '@angular/core/testing';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { CheckIn } from './check-in.component';
import { Pickup } from '../pickup.service';
import { EMPTY } from '../../../domain/pickup.constants';
import { DEFAULT_ROLES } from '../../../domain/organizer/access.constants';
import { apply } from '../../../domain/league';

async function render(management: boolean, open: boolean, role = 'admin', linked = false) {
  TestBed.configureTestingModule({ imports: [CheckIn], providers: [provideHttpClientTesting()] });
  const pickup = TestBed.inject(Pickup);
  const http = TestBed.inject(HttpTestingController);
  const league = structuredClone(EMPTY);
  apply(
    league,
    { type: 'register', player: { name: 'Taylor', positions: [], jersey: 42 } },
    'admin',
  );
  if (open) {
    apply(league, { type: 'season', date: '2026-01-01', name: 'Winter' }, 'admin');
    apply(
      league,
      {
        type: 'night',
        season: league.serial,
        date: '2026-01-01',
        name: 'Friday',
        free: false,
        historical: false,
      },
      'admin',
    );
  }
  const pending = pickup.refresh(true);
  http
    .expectOne((r) => r.url === '/api/pickup')
    .flush({
      league,
      revision: 1,
      role: 'admin',
      owner: role === 'owner',
      subject: linked ? league.players[0].id : undefined,
      access:
        role === 'organizer'
          ? { id: role, name: 'Custom organizer', permissions: ['register', 'checkIn', 'checkout'] }
          : DEFAULT_ROLES.find((r) => r.id === role),
    });
  await pending;
  const fixture = TestBed.createComponent(CheckIn);
  fixture.componentRef.setInput('management', management);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  const button = (label: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent.trim() === label);
  return { el, button, http, league, fixture };
}
describe('Check-in', () => {
  it.each([0, '00'])('saves jersey #%s on the owner’s own roster row', async (jersey) => {
    const { el, button, fixture, http, league } = await render(true, false, 'owner', true);
    button('Edit')!.click();
    await fixture.whenStable();
    const editor = el.querySelector<HTMLFormElement>('app-player-editor form')!;
    const player = {
      name: 'Taylor Smith',
      nickname: 'T',
      jersey,
      positions: ['Wing'],
      rating: 4,
    };
    editor.querySelector<HTMLInputElement>('[name=name]')!.value = player.name;
    editor.querySelector<HTMLInputElement>('[name=nickname]')!.value = player.nickname;
    editor.querySelector<HTMLSelectElement>('[name=jersey]')!.value = String(jersey);
    editor.querySelector<HTMLInputElement>('[value=Wing]')!.checked = true;
    editor.querySelector<HTMLInputElement>('[name=rating]')!.value = '4';
    button('Save profile')!.click();
    const post = http.expectOne((r) => r.method === 'POST');
    expect(post.request.body).toEqual({
      type: 'profile',
      id: league.players[0].id,
      player,
      revision: 1,
    });
    Object.assign(league.players[0], player);
    post.flush({
      league,
      role: 'admin',
      owner: true,
      subject: league.players[0].id,
      access: DEFAULT_ROLES.find((r) => r.id === 'owner'),
      revision: 2,
    });
    await fixture.whenStable();
    expect(el.querySelector('app-player-editor')).toBeNull();
    expect(button('Edit')).toBeDefined();
  });
  it('keeps roster editing off an admin’s own row', async () => {
    const { button } = await render(true, false, 'admin', true);
    expect(button('Edit')).toBeUndefined();
  });
  it('keeps check-in visible and explains how to start a night', async () => {
    const { el, button } = await render(true, false);
    expect(button('Check in')?.disabled).toBe(true);
    expect(el.textContent).toContain('Check-in is closed');
    expect(el.textContent).toContain('Start a night');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('#settings/games');
    expect(button('Edit')).toBeDefined();
    expect(button('Delete')).toBeUndefined();
  });
  it('keeps a roster draft until its editor is explicitly discarded', async () => {
    const { button, el, fixture } = await render(true, false, 'owner');
    button('Edit')!.click();
    await fixture.whenStable();
    const field = el.querySelector<HTMLInputElement>('app-player-editor input[name=nickname]')!;
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    try {
      field.value = 'Test draft';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      button('Close')!.click();
      await fixture.whenStable();
      expect(field.isConnected).toBe(true);
      expect(field.value).toBe('Test draft');
      button('Close')!.click();
      await fixture.whenStable();
      expect(el.querySelector('app-player-editor')).toBeNull();
    } finally {
      confirm.mockRestore();
    }
  });
  it('reserves archiving for users with explicit access', async () => {
    const { button } = await render(true, false, 'owner');
    expect(button('Delete')).toBeDefined();
  });
  it('only offers profile controls in Settings to authorized roles', async () => {
    const { button } = await render(false, true);
    expect(button('Edit')).toBeUndefined();
    expect(button('Delete')).toBeUndefined();
    expect(button('Check in')?.disabled).toBe(false);
  });
  it('keeps organizer profile management hidden by default', async () => {
    const { button } = await render(true, true, 'organizer');
    expect(button('Edit')).toBeUndefined();
    expect(button('Delete')).toBeUndefined();
    expect(button('Register only')).toBeDefined();
  });
  it.each([0, '00'])('submits jersey #%s and attendance as a check-in helper', async (jersey) => {
    const { el, button, http, league } = await render(false, true, 'organizer');
    const picker = el.querySelector<HTMLDialogElement>(
      'dialog[aria-label="Preferred jersey number"]',
    )!;
    picker.close = vi.fn();
    expect(button('42')!.disabled).toBe(true);
    button(String(jersey))!.click();
    expect(picker.close).toHaveBeenCalled();
    el.querySelector<HTMLInputElement>('[name=name]')!.value = 'Casey';
    button('Register & check in')!.click();
    const request = http.expectOne((r) => r.method === 'POST');
    expect(request.request.body).toMatchObject({
      type: 'register',
      checkIn: true,
      player: { name: 'Casey', jersey },
    });
    request.flush({ league, role: 'admin', revision: 2 });
    await Promise.resolve();
    http.expectNone((r) => r.method === 'POST');
  });
});
