import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { SignIn } from './sign-in.component';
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
