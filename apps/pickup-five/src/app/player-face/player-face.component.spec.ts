import { TestBed } from '@angular/core/testing';
import { startingAvatar } from '../../../domain/player-face/card';
import { PlayerFace } from './player-face.component';
import { CUTS, PALETTE } from './portraits.constants';

it('uses the same hair and skin on the portrait and the full figure', () => {
  const fixture = TestBed.createComponent(PlayerFace);
  const avatar = { ...startingAvatar(7), hair: 3, jersey: 4 };
  fixture.componentRef.setInput('id', 7);
  fixture.componentRef.setInput('avatar', avatar);
  fixture.detectChanges();
  const face = fixture.nativeElement;
  const hair = () => face.querySelector('path[d="' + CUTS[3] + '"]');
  expect(hair()).toBeTruthy();
  expect(face.querySelector('path[fill="' + PALETTE[4] + '"]')).toBeTruthy();
  const portrait = face.querySelector('svg').innerHTML;
  fixture.componentRef.setInput('headOnly', true);
  fixture.detectChanges();
  expect(hair()).toBeTruthy();
  expect(face.querySelector('rect')).toBeNull();
  expect(portrait).toContain(face.querySelector('svg').innerHTML.trim());
});
