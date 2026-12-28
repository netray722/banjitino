import { TestBed } from '@angular/core/testing';
import { RoleSettings } from './role-settings.component';
import { Pickup } from '../../pickup.service';
import { DEFAULT_ROLES } from '../../../../domain/organizer/access.constants';

async function render() {
  const role = { id: 'test', name: 'Assistant', permissions: ['checkIn'] };
  const settings = {
    roles: [...DEFAULT_ROLES, role],
    assignments: [
      { player: 4, role: role.id },
      { player: 5, role: 'owner' },
      { player: 6, role: 'player' },
    ],
  };
  const send = vi.fn();
  TestBed.configureTestingModule({
    imports: [RoleSettings],
    providers: [
      {
        provide: Pickup,
        useValue: {
          settings: () => settings,
          send,
          member: () => ({
            members: [
              { player: 4, status: 'claimed' },
              { player: 5, status: 'claimed' },
              { player: 6, status: 'suspended' },
            ],
          }),
          player: () => ({ archived: false }),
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
  const select = (id: string) => {
    const field = el.querySelector<HTMLSelectElement>('[aria-label="Role to edit"]')!;
    field.value = id;
    field.dispatchEvent(new Event('change'));
  };
  return { el, button, fixture, select, send };
}
it('distinguishes personal editing from access to other players and Reviews', async () => {
  const { el, fixture, select } = await render();
  select('player');
  await fixture.whenStable();
  const own = el.querySelector<HTMLInputElement>('[value=ownProfile]')!;
  const roster = el.querySelector<HTMLInputElement>('[value=profile]')!;
  expect(own.checked).toBe(true);
  expect(roster.checked).toBe(false);
  expect(own.closest('label')?.textContent).toContain('My Profile');
  expect(roster.closest('label')?.textContent).toContain('other players');
  expect(roster.closest('label')?.textContent).toContain('Settings → Members → Reviews');
});

it('protects built-in roles and prevents deletion of assigned roles', async () => {
  const { el, button, fixture, select } = await render();
  expect(button('Delete role')).toBeUndefined();
  select('owner');
  await fixture.whenStable();
  expect(el.querySelector('[name=permission]')).toBeNull();
  expect(button('Save permissions')).toBeUndefined();
  select('test');
  await fixture.whenStable();
  expect(button('Delete role')?.disabled).toBe(true);
  expect(el.querySelector<HTMLInputElement>('[value=checkIn]')?.checked).toBe(true);
  expect(el.querySelector<HTMLInputElement>('[value=profile]')?.checked).toBe(false);
});
it('protects draft role edits while switching roles and restores the saved fields on discard', async () => {
  const { el, fixture, select } = await render();
  const name = el.querySelector<HTMLInputElement>('input[name=name]')!;
  const picker = el.querySelector<HTMLSelectElement>('[aria-label="Role to edit"]')!;
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  try {
    name.value = 'Unsaved name';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    select('test');
    await fixture.whenStable();
    expect(picker.value).toBe('admin');
    expect(name.value).toBe('Unsaved name');
    select('test');
    await fixture.whenStable();
    expect(picker.value).toBe('test');
    expect(el.querySelector<HTMLInputElement>('input[name=name]')!.value).toBe('Assistant');
    expect(confirm).toHaveBeenCalledTimes(2);
  } finally {
    confirm.mockRestore();
  }
});

it('requires statistics, confirms revocation and never silently grants rankings', async () => {
  const { el, fixture } = await render();
  const stats = el.querySelector<HTMLInputElement>('[value=allStats]')!;
  const ranks = el.querySelector<HTMLInputElement>('[value=viewRankings]')!;
  expect(stats.checked).toBe(true);
  expect(ranks.checked).toBe(false);
  ranks.click();
  await fixture.whenStable();
  const prompt = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  stats.click();
  await fixture.whenStable();
  expect(stats.checked && ranks.checked).toBe(true);
  stats.click();
  await fixture.whenStable();
  expect(ranks.disabled).toBe(true);
  expect(ranks.checked).toBe(false);
  expect(el.querySelector('#rankings-note')?.textContent).toContain('Requires');
  stats.click();
  await fixture.whenStable();
  expect(ranks.checked || ranks.disabled).toBe(false);
  expect(prompt).toHaveBeenCalledTimes(2);
  prompt.mockRestore();
});

it('offers one confirmed ownership handoff only to other claimed members', async () => {
  const { el, send } = await render();
  expect(el.textContent).not.toContain('Player access');
  expect(el.querySelector('[name=duration]')).toBeNull();
  const handoff = el.querySelector('details')!;
  expect(handoff.open).toBe(false);
  const target = handoff.querySelector('select')!;
  expect(Array.from(target.options, (o) => o.value)).toEqual(['', '4']);
  target.value = '4';
  const prompt = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  try {
    handoff.querySelector('button')!.click();
    expect(send).not.toHaveBeenCalled();
    handoff.querySelector('button')!.click();
    expect(send).toHaveBeenCalledWith({ type: 'transfer', id: 4 });
  } finally {
    prompt.mockRestore();
  }
});
