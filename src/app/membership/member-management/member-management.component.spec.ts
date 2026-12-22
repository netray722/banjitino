import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { MemberManagement } from './member-management.component';
it('requires owner review for returning members and separates claims from invitations', async () => {
  const members = [
    { player: 1, status: 'unclaimed', reclaim: true },
    { player: 2, status: 'pending', email: 'test@example.test' },
  ];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          member: () => ({ members, requests: [] }),
          subject: () => 5,
          player: () => ({ name: 'Taylor', nickname: 'T' }),
          owner: () => false,
          can: () => true,
          label: String,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MemberManagement);
  await fixture.whenStable();
  const text = fixture.nativeElement.textContent;
  expect(text).toContain('owner handles returning accounts');
  expect(text).not.toContain('Approve claim');
  expect(text).toContain('Taylor');
  expect(text).not.toContain('Suspend');
});
