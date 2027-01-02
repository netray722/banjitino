import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EMPTY } from '../../../../domain/pickup.constants';
import { DEFAULT_ROLES } from '../../../../domain/organizer/access.constants';
import { Pickup } from '../../pickup.service';
import { MyAccount } from './my-account.component';

async function account(owner: boolean) {
  TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
  const pickup = TestBed.inject(Pickup);
  const pending = pickup.refresh(true);
  TestBed.inject(HttpTestingController)
    .expectOne((r) => r.url === '/api/pickup')
    .flush({
      role: 'admin',
      owner,
      subject: 1,
      revision: 1,
      lockdown: false,
      access: DEFAULT_ROLES.find((r) => r.id === (owner ? 'owner' : 'admin')),
      membership: { requests: [] },
      league: {
        ...EMPTY,
        players: [
          { id: 1, name: 'Alex', positions: [], jersey: 0 },
          { id: 2, name: 'Lee', positions: [], jersey: 12 },
        ],
      },
    });
  await pending;
  const send = vi.spyOn(pickup, 'send').mockResolvedValue(true);
  const fixture = TestBed.createComponent(MyAccount);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement.querySelector('details');
  return { el, send };
}

it('keeps the jersey shortcut and directs the owner to the full roster editor', async () => {
  const { el, send } = await account(true);
  const select = el.querySelector('select')!;
  expect(select.value).toBe('0');
  expect(select.querySelector('option[value="12"]')).toBeNull();
  expect(el.textContent).toContain('Manage roster');
  expect(el.textContent).not.toContain('approval');
  const name = el.querySelector<HTMLInputElement>('input[name=name]')!;
  name.value = 'Alex Jones';
  name.form!.requestSubmit();
  expect(send).toHaveBeenCalledWith(
    { type: 'requestProfile', name: 'Alex Jones' },
    'Registered name saved',
  );
  select.value = '23';
  select.form!.requestSubmit();
  expect(send).toHaveBeenCalledWith({ type: 'setOwnJersey', jersey: 23 }, 'Jersey number saved');
  select.value = '00';
  select.form!.requestSubmit();
  expect(send).toHaveBeenCalledWith({ type: 'setOwnJersey', jersey: '00' }, 'Jersey number saved');
});

it.each([0, '00', 23])('keeps approval for other members requesting #%s', async (jersey) => {
  const { el, send } = await account(false);
  expect(el.querySelector('app-owner-jersey')).toBeNull();
  const field = el.querySelector<HTMLInputElement>('input[name=jersey]')!;
  field.value = String(jersey);
  field.form!.requestSubmit();
  expect(send).toHaveBeenCalledWith(
    { type: 'requestProfile', name: 'Alex', jersey },
    'Request submitted',
  );
});
