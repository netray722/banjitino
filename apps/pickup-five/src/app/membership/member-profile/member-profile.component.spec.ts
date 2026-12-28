import { TestBed } from '@angular/core/testing';
import { BackStack } from '../../navigation/back-stack';
import { startingAvatar } from '../../../../domain/player-face/card';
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

async function profile(preview = false, ownProfile = true, shadesOf?: string) {
  const saveProfile = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const player = {
    shadesOf,
    id: 3,
    jersey: 12,
    name: 'Test Player',
    positions: ['Wing'],
    avatar: startingAvatar(3),
    nickname: 'Alias',
    playstyle: 'All-around',
    border: 'Gold',
    level: 22,
  };
  const p = {
    player: () => player,
    subject: () => 3,
    season: () => undefined,
    preview: () => preview,
    busy: () => false,
    can: (key: string) => key === 'ownProfile' && ownProfile,
    member: () => ({ requests: [] }),
    loginOptions: async () => ({}),
    resumeProfile: () => undefined,
    saveProfile,
    takeError: (fallback: string) => fallback,
  };
  TestBed.configureTestingModule({ providers: [{ provide: Pickup, useValue: p }] });
  const stack = TestBed.inject(BackStack);
  vi.spyOn(stack, 'push').mockReturnValue(vi.fn());
  const fixture = TestBed.createComponent(MemberProfile);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const click = async (title: string) => {
    Array.from(root.querySelectorAll('button'))
      .find((b) => b.textContent.trim() === title)!
      .click();
    await fixture.whenStable();
  };
  return { fixture, root, click, saveProfile, player };
}

it('opens directly in editing mode, keeps a failed draft and retries without editing the shared record', async () => {
  const { fixture, root, click, saveProfile, player } = await profile();
  expect(root.querySelector('[name=nickname]')).toBeNull();
  expect(root.querySelector('pf-avatar-editor')).not.toBeNull();
  await click('Defender');
  await click('Guard');
  root.querySelector<HTMLButtonElement>('[aria-label="Jersey color Violet"]')!.click();
  await fixture.whenStable();
  const card = root.querySelector('.player-card')!;
  expect(card.textContent).toContain('Test Player');
  expect(card.textContent).not.toContain('Alias');
  expect(card.querySelector('.level b')?.textContent).toBe('22');
  expect(card.querySelector('.level span')?.textContent).toBe('LV.');
  expect(card.querySelector('.tier')).toBeNull();
  expect(card.textContent).toContain('Defender');
  expect(card.getAttribute('data-border')).toBe('Gold');
  expect(player.playstyle).toBe('All-around');
  expect(player.positions).toEqual(['Wing']);
  await click('Save');
  expect(root.querySelector('[role=alert]')?.textContent).toContain('Could not save your profile');
  expect(saveProfile).toHaveBeenCalledWith({
    positions: ['Wing', 'Guard'],
    appearance: { avatar: { ...player.avatar, jersey: 5 }, playstyle: 'Defender' },
  });
  await click('Save');
  expect(saveProfile).toHaveBeenCalledTimes(2);
  expect(root.querySelector('pf-avatar-editor')).not.toBeNull();
  expect(root.textContent).not.toContain('Save');
});

it('leaves a previous match out of the draft until new positions are saved', async () => {
  const { root, click } = await profile(false, true, 'Scottie Pippen');
  expect(root.querySelector('.shades b')?.textContent).toBe('Scottie Pippen');
  await click('Wing');
  await click('Guard');
  expect(root.querySelector('.shades b')?.textContent).toBe('Updates on save');
  await click('Guard');
  await click('Wing');
  expect(root.querySelector('.shades b')?.textContent).toBe('Scottie Pippen');
});

it('defaults to showing the comparison and previews, cancels and saves an opt-out', async () => {
  const { root, fixture, click, saveProfile } = await profile();
  const toggle = root.querySelector<HTMLInputElement>('[name=showComparison]')!;
  expect(toggle.checked).toBe(true);
  expect(root.querySelector('.mystery')).not.toBeNull();
  toggle.click();
  await fixture.whenStable();
  expect(root.querySelector('.shades')?.getAttribute('aria-hidden')).toBe('true');
  expect(root.querySelector('.mystery')).toBeNull();
  vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
  await click('Cancel');
  expect(toggle.checked).toBe(true);
  toggle.click();
  await fixture.whenStable();
  await click('Save');
  expect(saveProfile.mock.calls[0][0].appearance.showComparison).toBe(false);
});

it('lets the owner try and discard profile changes in preview without saving', async () => {
  const { root, fixture, click, player, saveProfile } = await profile(true);
  const jersey = root.querySelector<HTMLButtonElement>('[aria-label="Jersey color Violet"]')!;
  expect(jersey.matches(':disabled')).toBe(false);
  jersey.click();
  await click('Defender');
  await click('Guard');
  expect(root.querySelector('.player-card')?.textContent).toContain('Defender');
  expect(jersey.getAttribute('aria-pressed')).toBe('true');
  expect(root.querySelector('button[type=submit]:disabled')).not.toBeNull();
  root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  await fixture.whenStable();
  expect(saveProfile).not.toHaveBeenCalled();
  expect(player.playstyle).toBe('All-around');
  expect(player.positions).toEqual(['Wing']);
  await click('Cancel');
  expect(root.querySelector('.player-card')?.textContent).toContain('All-around');
  expect(root.querySelector('button[type=submit]')).toBeNull();
});

it.each([true, false])(
  'hides customization without personal access (preview %s)',
  async (preview) => {
    const { root } = await profile(preview, false);
    expect(root.querySelector('.player-card')).toBeTruthy();
    expect(root.querySelector('pf-avatar-editor')).toBeNull();
  },
);

it('discards a draft only after confirmation and restores the published character', async () => {
  const { root, click, saveProfile } = await profile();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  expect(root.querySelector('pf-avatar-editor')).not.toBeNull();
  await click('Slasher');
  await click('Cancel');
  expect(root.querySelector('.player-card')?.textContent).toContain('Slasher');
  await click('Cancel');
  expect(root.querySelector('.player-card')?.textContent).toContain('All-around');
  expect(saveProfile).not.toHaveBeenCalled();
  confirm.mockRestore();
});
