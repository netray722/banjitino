import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { SignIn } from './sign-in.component';

it('shows the preset role beside the profile before claiming', async () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          member: () => undefined,
          loginOptions: async () => ({ player: 'Taylor #12', roleName: 'Coach', lockdown: false }),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(SignIn);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  expect(root.querySelector('h2')?.textContent).toContain('Taylor #12');
  expect(root.querySelector('strong')?.textContent).toBe('Coach');
});

it('offers no claim form for an invalid invitation', async () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: { member: () => undefined, loginOptions: async () => ({ invalid: true }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(SignIn);
  fixture.detectChanges();
  await Promise.resolve();
  await fixture.whenStable();
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('expired or was replaced');
  expect(fixture.nativeElement.querySelector('form')).toBeNull();
});

it('focuses the invalid field, retains the email and clears the error on a mode change', async () => {
  const authenticate = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          member: () => undefined,
          loginOptions: async () => ({ lockdown: false }),
          authenticate,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(SignIn);
  fixture.detectChanges();
  await Promise.resolve();
  await fixture.whenStable();
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const email = root.querySelector<HTMLInputElement>('input[type=email]')!;
  const submit = () =>
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  submit();
  await fixture.whenStable();
  expect(document.activeElement).toBe(email);
  expect(email.getAttribute('aria-describedby')).toBe(root.querySelector('[role=alert]')!.id);
  email.value = 'casey@example.invalid';
  email.dispatchEvent(new Event('input', { bubbles: true }));
  submit();
  await fixture.whenStable();
  expect(document.activeElement).toBe(root.querySelector('input[type=password]'));
  expect(root.textContent).toContain('Enter a password.');
  Array.from(root.querySelectorAll('button'))
    .find((b) => b.textContent.includes('Forgot password'))!
    .click();
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')).toBeNull();
  expect(email.value).toBe('casey@example.invalid');
  expect(authenticate).not.toHaveBeenCalled();
});
