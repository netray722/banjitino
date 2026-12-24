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

it.each([12, 15, 16, 20])('shows search only for long lists (%i options)', async (count) => {
  vi.spyOn(TestBed.inject(BackStack), 'push').mockReturnValue(vi.fn());
  const fixture = TestBed.createComponent(ChoiceMenu);
  const root: HTMLElement = fixture.nativeElement;
  root.classList.add('shell');
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Metric');
  for (let i = 1; i <= count; i++) select.add(new Option('Metric ' + i));
  select.selectedIndex = 2;
  root.append(select);
  await fixture.whenStable();
  const dialog = root.querySelector('dialog')!;
  dialog.showModal = vi.fn();
  select.click();
  await fixture.whenStable();
  expect(!!dialog.querySelector('input[type=search]')).toBe(count >= 16);
  expect(dialog.querySelectorAll('button[aria-pressed=true]')).toHaveLength(1);
  expect(dialog.querySelector('[aria-pressed=true]')?.textContent).toContain('Metric 3');
});
