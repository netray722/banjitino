import { TestBed } from '@angular/core/testing';
import { startingAvatar } from '../../../../domain/player-face/card';
import { AvatarEditor } from './avatar-editor.component';

it('offers all five free choices inline and updates only the chosen part', () => {
  const fixture = TestBed.createComponent(AvatarEditor);
  const original = { ...startingAvatar(3), shoes: 0 };
  fixture.componentRef.setInput('avatar', original);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  expect(
    [...root.querySelectorAll('fieldset')].map((group) => group.querySelectorAll('button').length),
  ).toEqual([8, 8, 5, 8, 4]);
  root.querySelector<HTMLButtonElement>('[aria-label="Sneakers Electric"]')!.click();
  fixture.detectChanges();
  expect(fixture.componentInstance.avatar()).toEqual({ ...original, shoes: 3 });
  expect(original.shoes).toBe(0);
  expect(root.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(5);
});
