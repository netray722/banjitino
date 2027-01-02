import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { Reviews } from './reviews.component';
it('shows only personal requests outside the reviewer queue', async () => {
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
          owner: () => false,
          label: String,
          busy: () => false,
          preview: () => false,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(Reviews);
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Player 1');
  expect(fixture.nativeElement.textContent).not.toContain('Player 2');
  expect(fixture.nativeElement.querySelector('button')).toBeNull();
});

it('lets reviewers approve and reject without notes, and preserves a supplied note', async () => {
  const send = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: { send, label: String, busy: () => false, preview: () => false },
      },
    ],
  });
  const fixture = TestBed.createComponent(Reviews);
  fixture.componentRef.setInput('queue', [
    { id: 7, player: 2, details: { kind: 'profile', name: 'Lee' } },
  ]);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  const input = el.querySelector('input')!;
  expect(input.required).toBe(false);
  expect(input.labels![0].textContent).toContain('optional');
  const [approve, reject] = el.querySelectorAll('button');
  approve.click();
  input.value = '  ';
  reject.click();
  input.value = '  Confirmed  ';
  approve.click();
  expect(send.mock.calls.map(([action]) => action)).toEqual([
    { type: 'reviewRequest', id: 7, approve: true, reason: '' },
    { type: 'reviewRequest', id: 7, approve: false, reason: '' },
    { type: 'reviewRequest', id: 7, approve: true, reason: 'Confirmed' },
  ]);
});

it('offers Apply and Dismiss only on the owner’s own pending requests', async () => {
  const send = vi.fn();
  const pending = { id: 8, player: 1, details: { kind: 'profile', name: 'Liam', jersey: 12 } };
  const requests = [
    pending,
    { ...pending, id: 9, decision: 'approved' },
    { ...pending, id: 10, player: 2 },
  ];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          send,
          label: String,
          member: () => ({ requests }),
          subject: () => 1,
          owner: () => true,
          busy: () => false,
          preview: () => false,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(Reviews);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('input')).toBeNull();
  const actions = Array.from(el.querySelectorAll('button'));
  expect(actions.map((button) => button.textContent.trim())).toEqual(['Apply', 'Dismiss']);
  actions.forEach((button) => button.click());
  expect(send.mock.calls.map(([action]) => action)).toEqual([
    { type: 'reviewRequest', id: 8, approve: true },
    { type: 'reviewRequest', id: 8, approve: false },
  ]);
});
