import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { MemberProfile } from './member-profile.component';
it('keeps the emergency session separate from a personal account', async () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          preview: () => false,
          member: () => ({ recovery: true, elevated: 'Owner' }),
          subject: () => 0,
          player: () => undefined,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MemberProfile);
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Owner recovery session');
  expect(fixture.nativeElement.textContent).not.toContain('Delete account');
});
