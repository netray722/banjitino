import { DEFAULT_ROLES } from '../../../../domain/organizer/access.constants';
import { TestBed } from '@angular/core/testing';
import { Pickup } from '../../pickup.service';
import { MemberManagement } from './member-management.component';
it('requires owner review for returning members and separates claims from invitations', async () => {
  const members = [
    { player: 1, status: 'unclaimed', reclaim: true },
    { player: 2, status: 'pending', email: 'test@example.test' },
    { player: 3, status: 'invited', roleName: 'Scorekeeper', presetRole: 'custom' },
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
  const elevated = fixture.nativeElement.querySelectorAll('article')[2];
  expect(elevated.textContent).toMatch(/Scorekeeper\s+\(preset\)/);
  expect(elevated.querySelector('button')).toBeNull();
  expect(text).not.toContain('Suspend');
});

async function directory(owner = true) {
  const send = vi.fn().mockResolvedValue(true);
  const members = [
    { player: 1, status: 'claimed', roleName: 'Owner' },
    { player: 2, status: 'claimed', roleName: 'Admin', temporary: true, expires: 'End of night' },
    { player: 3, status: 'suspended', roleName: 'Player' },
    {
      player: 4,
      status: 'pending',
      email: 'claim@example.test',
      roleName: 'Player',
      reclaim: true,
    },
  ];
  const requests = [
    { id: 1, player: 1, details: { kind: 'profile', name: 'Self' } },
    { id: 2, player: 2, details: { kind: 'profile', name: 'Taylor', jersey: 7 } },
    { id: 3, player: 3, details: { kind: 'stat', game: 2, stat: 'ast' } },
    { id: 4, player: 3, details: { kind: 'profile', name: 'Done' }, decision: 'approved' },
  ];
  const assignments = [
    { player: 1, role: 'owner' },
    { player: 2, role: 'player', temporary: 'admin' },
    { player: 3, role: 'player' },
  ];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: Pickup,
        useValue: {
          member: () => ({ members, requests }),
          subject: () => 1,
          owner: () => owner,
          settings: () => (owner ? { roles: DEFAULT_ROLES, assignments } : undefined),
          player: (id: number) => ({ name: 'Name ' + id, archived: id === 3 }),
          label: (id: number) => 'Player ' + id,
          can: (...keys: string[]) => owner || keys.includes('profile'),
          busy: () => false,
          preview: () => false,
          night: () => undefined,
          league: () => ({ seasons: [] }),
          send,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MemberManagement);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  const click = async (selector: string) => {
    el.querySelector<HTMLElement>(selector)!.click();
    await fixture.whenStable();
  };
  return { fixture, el, click, send };
}

it('uses the permanent role in the editor and validates a custom expiry before saving directly', async () => {
  const { fixture, el, click, send } = await directory();
  expect(el.textContent).toContain('Normally Player');
  await click('.role-toggle');
  expect(el.querySelector<HTMLSelectElement>('[name=role]')!.value).toBe('player');
  expect(el.querySelector<HTMLOptionElement>('[value=tonight]')!.disabled).toBe(true);
  const term = el.querySelector<HTMLSelectElement>('[name=duration]')!;
  term.value = 'date';
  term.dispatchEvent(new Event('change', { bubbles: true }));
  await fixture.whenStable();
  await click('.assignment .primary');
  expect(el.textContent).toContain('Choose a future date');
  expect(send).not.toHaveBeenCalled();
  const date = el.querySelector<HTMLInputElement>('[name=until]')!;
  date.value = '2099-01-01T12:30';
  el.querySelector<HTMLSelectElement>('[name=role]')!.value = 'admin';
  await click('.assignment .primary');
  expect(send).toHaveBeenCalledWith(
    { type: 'assign', id: 2, role: 'admin', duration: 'date', until: Date.parse(date.value) },
    'Assignment saved',
  );
  expect(el.querySelector('.assignment')).toBeNull();
});

it('keeps archived accounts opt-in, cancels edits and ends temporary access separately', async () => {
  const { el, click, send } = await directory();
  expect(el.textContent).not.toContain('Player 3');
  await click('.filters input[type=checkbox]');
  expect(el.textContent).toContain('Player 3');
  await click('[aria-label^="Edit role for Player 3"]');
  await click('.assignment [type=button]');
  expect(send).not.toHaveBeenCalled();
  await click('[aria-label="More actions for Player 2"]');
  await click('.more button');
  expect(send).toHaveBeenCalledWith(
    { type: 'assign', id: 2, role: 'player', duration: 'cancel' },
    'Temporary access ended',
  );
});

it('counts pending claims and other players’ unresolved reviews only, preserving search across tabs', async () => {
  const { el, click } = await directory();
  const search = el.querySelector<HTMLInputElement>('[type=search]')!;
  search.value = 'Name 2';
  search.dispatchEvent(new Event('input'));
  await click('.views button:last-child');
  expect(el.textContent).toContain('Reviews (3)');
  expect(el.textContent).toContain('claim@example.test');
  expect(el.textContent).toContain('Taylor');
  expect(el.textContent).toContain('Game 2');
  expect(el.textContent).not.toMatch(/Self|Done/);
  await click('.views button:first-child');
  expect(el.querySelector<HTMLInputElement>('[type=search]')!.value).toBe('Name 2');
  expect(el.querySelectorAll('article')).toHaveLength(1);
});

it('opens only authorized requests for a profile-only reviewer', async () => {
  const { el } = await directory(false);
  expect(el.textContent).toContain('Reviews (1)');
  expect(el.textContent).toContain('Taylor');
  expect(el.textContent).not.toMatch(/Self|Game 2|claim@example|Done/);
  expect(el.querySelector('.filters')).toBeNull();
});
