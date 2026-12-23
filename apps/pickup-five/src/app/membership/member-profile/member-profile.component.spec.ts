import { TestBed } from '@angular/core/testing';
import { BackStack } from '../../navigation/back-stack';
import { DEFAULT_LOOK } from '../../../../domain/player-face/catalog.constants';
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

async function profile(preview = false) {
  const saveProfile = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const player = {
    id: 3,
    jersey: 12,
    name: 'Test Player',
    positions: ['Wing'],
    avatar: { key: 'default', initials: 'TP' },
  };
  const p = {
    player: () => player,
    subject: () => 3,
    preview: () => preview,
    busy: () => false,
    can: () => true,
    member: () => ({ appearance: DEFAULT_LOOK, requests: [] }),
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

it('opens in viewing mode, keeps a failed draft and retries without editing the shared record', async () => {
  const { fixture, root, click, saveProfile, player } = await profile();
  expect(root.querySelector('[name=nickname]')).toBeNull();
  await click('Customize');
  const nickname = root.querySelector<HTMLInputElement>('[name=nickname]')!;
  nickname.value = 'Flash';
  nickname.dispatchEvent(new Event('input'));
  await click('Background');
  const background = root.querySelector<HTMLSelectElement>('[aria-label="Card background"]')!;
  background.value = 'Blacktop';
  background.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  expect(root.querySelector('.player-card h2')?.textContent?.trim()).toBe('Flash');
  await click('Save profile');
  expect(root.querySelector('[name=nickname]')).toBe(nickname);
  expect(root.querySelector('[role=alert]')?.textContent).toContain('Could not save your profile');
  expect(player.name).toBe('Test Player');
  expect(saveProfile).toHaveBeenCalledWith({
    nickname: 'Flash',
    positions: ['Wing'],
    appearance: { ...DEFAULT_LOOK, card: 'Blacktop' },
  });
  await click('Save profile');
  expect(root.querySelector('[name=nickname]')).toBeNull();
  expect(saveProfile).toHaveBeenCalledTimes(2);
});

it('does not offer editing in Player preview', async () => {
  const { root } = await profile(true);
  expect(root.querySelector('.player-card')).not.toBeNull();
  expect(root.querySelector('.edit-avatar')).toBeNull();
  expect(root.textContent).not.toContain('Customize');
  expect(root.querySelector('.preview-guard:disabled')).not.toBeNull();
});

it('keeps an inactive look private in the draft and preserves both looks after a failed save', async () => {
  const { fixture, root, click, saveProfile } = await profile();
  await click('Customize');
  await click('Duplicate look');
  await click('Style');
  root.querySelector<HTMLButtonElement>('.reward:has([data-value="Classic"])')!.click();
  await fixture.whenStable();
  await click('Use My look');
  expect(root.querySelector('.player-card')?.getAttribute('data-style')).toBe('Premium');
  await click('Save profile');
  await click('Save profile');
  const data = saveProfile.mock.calls[0][0];
  expect(data.appearance.saved).toHaveLength(1);
  expect(data.appearance.saved[0].design.style).toBe('Classic');
  expect(saveProfile.mock.calls[1][0]).toEqual(data);
});

it('preserves a nickname draft across private Collection previews without publishing locked items', async () => {
  const { root, click, fixture, saveProfile } = await profile();
  await click('Customize');
  const input = root.querySelector<HTMLInputElement>('[name=nickname]')!;
  input.value = 'Sky';
  input.dispatchEvent(new Event('input'));
  await click('Border');
  const neon = Array.from(root.querySelectorAll<HTMLButtonElement>('.album button')).find((b) =>
    b.textContent.includes('Neon border'),
  )!;

  neon.focus();
  neon.click();
  await fixture.whenStable();
  expect(root.querySelector('.player-card')?.getAttribute('data-edge')).toBe('Neon');
  expect(document.activeElement).toBe(neon);
  expect(root.textContent).not.toContain('Equip in Studio');
  await click('Avatar');
  expect(root.querySelector<HTMLInputElement>('[name=nickname]')!.value).toBe('Sky');
  expect(root.querySelector('.player-card')?.getAttribute('data-edge')).toBe('Steel');
  expect(saveProfile).not.toHaveBeenCalled();
});

it('mixes unlocked elements into the draft without changing identity or shifting rarity order', async () => {
  const { root, click, fixture, saveProfile } = await profile();
  await click('Customize');
  await click('Randomize');
  await click('Border');
  const items = Array.from(root.querySelectorAll<HTMLButtonElement>('.reward'));
  expect(
    items.slice(0, 2).map((x) => x.querySelector('.sample')?.getAttribute('data-value')),
  ).toEqual(['Steel', 'Copper']);
  expect(items[2].textContent).toContain('Prismatic');
  items[1].click();
  await fixture.whenStable();
  expect(root.querySelector('.player-card')?.getAttribute('data-edge')).toBe('Copper');
  items.at(-1)!.click();
  await fixture.whenStable();
  await click('Save profile');
  expect(saveProfile.mock.calls[0][0].appearance.design).toMatchObject({
    border: 'Copper',
    playstyle: 'All-around',
    move: 'Crossover',
  });
  expect(saveProfile.mock.calls[0][0].appearance.character.number).toBe(12);
});
