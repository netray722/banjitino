import { TestBed } from '@angular/core/testing';
import { BackStack } from '../../navigation/back-stack';
import { DEFAULT_LOOK, STARTER } from '../../../../domain/player-face/catalog.constants';
import { PORTRAITS } from '../../player-face/portraits.constants';
import { AvatarEditor } from './avatar-editor.component';

afterEach(() => vi.restoreAllMocks());
async function render() {
  const back = { push: vi.fn(() => vi.fn()) };
  TestBed.configureTestingModule({ providers: [{ provide: BackStack, useValue: back }] });
  const fixture = TestBed.createComponent(AvatarEditor);
  const root: HTMLElement = fixture.nativeElement;
  const dialog = root.querySelector('dialog')!;
  dialog.showModal = vi.fn();
  dialog.close = vi.fn();
  fixture.componentRef.setInput('jersey', 0);
  fixture.componentRef.setInput('initials', 'JP');
  fixture.componentRef.setInput('value', { ...DEFAULT_LOOK, character: STARTER });
  const use = vi.fn();
  fixture.componentInstance.use.subscribe(use);
  await fixture.whenStable();
  const click = async (name: string) => {
    Array.from(root.querySelectorAll('button'))
      .find((b) => b.getAttribute('aria-label') === name || b.textContent.trim() === name)!
      .click();
    await fixture.whenStable();
  };
  return { root, click, use, fixture };
}

it('ignores NBA filters in Roles and returns the preset without losing the character', async () => {
  const { root, click, use, fixture } = await render();
  const select = root.querySelector('select')!;
  select.value = 'Denver';
  select.dispatchEvent(new Event('change'));
  const search = root.querySelector<HTMLInputElement>('[type=search]')!;
  search.value = 'Jokic';
  search.dispatchEvent(new Event('input'));
  await fixture.whenStable();
  expect(root.querySelectorAll('.pick')).toHaveLength(1);
  expect(root.querySelector('.pick')?.textContent).toContain('Jokić');
  await click('Roles');
  await click('Dimer');
  await click('☆');
  await click('Favorites');
  await click('Use avatar');
  expect(use).toHaveBeenCalledWith({
    ...DEFAULT_LOOK,
    character: STARTER,
    key: 'dimer',
    favorites: ['dimer'],
    recent: ['dimer'],
  });
  expect(DEFAULT_LOOK.favorites).toEqual([]);
});

it('offers stars first and lets a member personalize a copy', async () => {
  const { root, click, use, fixture } = await render();
  expect(root.querySelector('.pick')?.textContent).toContain('LeBron James');
  await click('Stephen Curry');
  await click('Customize');
  expect(root.querySelector('[type=number]')).toBeNull();
  expect(root.textContent).toContain('Jersey #0');
  await click('Use avatar');
  expect(use).toHaveBeenCalledWith({
    ...DEFAULT_LOOK,
    key: 'custom',
    character: { ...PORTRAITS['stephen-curry'], number: 0 },
  });
  expect(PORTRAITS['stephen-curry'].number).toBe(30);
});

it('keeps the saved character when a member goes back to a preset', async () => {
  const { click, use } = await render();
  await click('LeBron James');
  await click('Customize');
  await click('Browse');
  await click('Use avatar');
  expect(use).toHaveBeenCalledWith({
    ...DEFAULT_LOOK,
    key: 'lebron-james',
    recent: ['lebron-james'],
    character: STARTER,
  });
});

it('keeps character edits private until applied and undoes a reset', async () => {
  const { root, click, use, fixture } = await render();
  await click('Create');
  const skin = Array.from(root.querySelectorAll('label'))
    .find((l) => l.textContent.includes('Skin tone'))!
    .querySelector('select')!;
  const selected = (STARTER.skin + 1) % skin.options.length;
  skin.value = String(selected);
  skin.dispatchEvent(new Event('change'));
  await fixture.whenStable();
  await click('Reset');
  expect(skin.value).toBe(String(STARTER.skin));
  await click('Undo');
  expect(skin.value).toBe(String(selected));
  expect(use).not.toHaveBeenCalled();
  await click('Use avatar');
  expect(use).toHaveBeenCalledWith({
    ...DEFAULT_LOOK,
    key: 'custom',
    character: { ...STARTER, skin: selected, number: 0 },
  });
});
