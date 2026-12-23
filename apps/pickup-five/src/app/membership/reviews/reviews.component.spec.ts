import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { Reviews } from './reviews.component';
it('removes personal requests from the reviewer queue', async () => {
  const requests = [1, 2].map((player) => ({
    player,
    id: player,
    details: { kind: 'profile', name: 'Player ' + player, jersey: player },
  }));
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          member: () => ({ requests }),
          subject: () => 1,
          label: String,
          busy: () => false,
          preview: () => false,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(Reviews);
  fixture.componentRef.setInput('manage', true);
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Player 2');
  expect(fixture.nativeElement.textContent).not.toContain('Player 1');
});
