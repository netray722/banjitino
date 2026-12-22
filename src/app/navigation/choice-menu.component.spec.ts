import { TestBed } from '@angular/core/testing';
import { BackStack } from './back-stack';
import { ChoiceMenu } from './choice-menu.component';

it('applies a tapped choice once without focusing the native picker on dismissal', async () => {
  vi.spyOn(TestBed.inject(BackStack), 'push').mockReturnValue(vi.fn());
  const fixture = TestBed.createComponent(ChoiceMenu);
  const root: HTMLElement = fixture.nativeElement;
  root.classList.add('shell');
  const field = document.createElement('select');
  field.add(new Option('Roster'));
  field.add(new Option('Statistics'));
  root.append(field);
  const change = vi.fn();
  field.addEventListener('change', change);
  await fixture.whenStable();
  const dialog = root.querySelector('dialog')!;
  dialog.showModal = vi.fn();
  dialog.close = vi.fn();

  field.focus();
  field.click();
  await fixture.whenStable();
  expect(dialog.showModal).toHaveBeenCalledOnce();
  expect(document.activeElement).not.toBe(field);
  dialog.querySelector<HTMLButtonElement>('[aria-label="Statistics"]')!.click();
  await fixture.whenStable();

  expect(dialog.close).toHaveBeenCalledOnce();
  expect(field.value).toBe('Statistics');
  expect(change).toHaveBeenCalledOnce();
  expect(document.activeElement).not.toBe(field);
});
