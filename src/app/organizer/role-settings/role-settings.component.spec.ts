import { TestBed } from '@angular/core/testing';
import { RoleSettings } from './role-settings.component';
import { Pickup } from '../../pickup.service';
import { DEFAULT_ROLES } from '../access.constants';

async function render() {
  const role = { id: 'test', name: 'Assistant', permissions: ['checkIn'] };
  const settings = { roles: [...DEFAULT_ROLES, role], assignments: [{ player: 4, role: role.id }] };
  TestBed.configureTestingModule({
    imports: [RoleSettings],
    providers: [
      {
        provide: Pickup,
        useValue: {
          settings: () => settings,
          activePlayers: () => [],
          busy: () => false,
          label: () => 'Taylor',
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(RoleSettings);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  const button = (title: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent.trim() === title);
  return { el, button, fixture };
}
it('protects built-in roles and prevents deletion of assigned roles', async () => {
  const { el, button, fixture } = await render();
  expect(button('Delete role')).toBeUndefined();
  button('Owner')!.click();
  await fixture.whenStable();
  expect(el.querySelector('form')).toBeNull();
  button('Assistant')!.click();
  await fixture.whenStable();
  expect(button('Delete role')?.disabled).toBe(true);
  expect(el.querySelector<HTMLInputElement>('[value=checkIn]')?.checked).toBe(true);
  expect(el.querySelector<HTMLInputElement>('[value=profile]')?.checked).toBe(false);
});
it('limits kiosk permissions to registration and attendance', async () => {
  const { el, button, fixture } = await render();
  button('Kiosk')!.click();
  await fixture.whenStable();
  expect(
    Array.from(el.querySelectorAll<HTMLInputElement>('input[type=checkbox]')).map((e) => e.value),
  ).toEqual(['register', 'checkIn', 'checkout']);
});
