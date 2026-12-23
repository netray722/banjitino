import { TestBed } from '@angular/core/testing';
import { CATALOG, PARTS, STARTER } from '../../../domain/player-face/catalog.constants';
import { PORTRAITS, SIGNATURES } from './portraits.constants';
import { BADGES } from './badges.constants';
import { PlayerFace } from './player-face.component';

it('renders every approved preset with distinct fixed artwork', async () => {
  expect(new Set(CATALOG.map((v) => v.key)).size).toBe(40);
  expect(new Set(CATALOG.map((v) => v.name)).size).toBe(40);
  const nba = CATALOG.filter((v) => v.group === 'NBA');
  expect(nba).toHaveLength(20);
  expect(Object.keys(PORTRAITS).sort()).toEqual(nba.map((v) => v.key).sort());
  expect(Object.keys(SIGNATURES).sort()).toEqual(Object.keys(PORTRAITS).sort());
  expect(CATALOG.filter((v) => v.group === 'Roles')).toHaveLength(15);
  expect(CATALOG.filter((v) => v.group === 'Special')).toHaveLength(5);
  for (const { key } of nba) {
    expect(SIGNATURES[key]).toBeDefined();
    const portrait = PORTRAITS[key];
    for (const k of Object.keys(PARTS) as (keyof typeof PARTS)[])
      expect(PARTS[k][portrait[k]]).toBeDefined();
  }
  const fixture = TestBed.createComponent(PlayerFace);
  fixture.componentRef.setInput('id', 1);
  const art = new Set<string>();
  for (const { key, group } of CATALOG) {
    if (group !== 'NBA') expect(BADGES[key]).toBeDefined();
    fixture.componentRef.setInput('avatar', { key });
    fixture.detectChanges();
    art.add(fixture.nativeElement.querySelector('svg').innerHTML);
  }
  expect(art.size).toBe(40);
});

it('keeps the guest illustration separate from initials, presets and custom parts', () => {
  const fixture = TestBed.createComponent(PlayerFace);
  fixture.componentRef.setInput('id', 7);
  const draw = (avatar?: object) => {
    fixture.componentRef.setInput('avatar', avatar);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('svg').innerHTML;
  };
  const guest = draw();
  expect(draw({ key: 'default', initials: 'JP' })).toContain('JP');
  const fixed = draw({ key: 'stephen-curry' });
  expect(draw({ key: 'stephen-curry', character: STARTER })).toBe(fixed);
  expect(draw({ key: 'custom', character: STARTER })).not.toBe(fixed);
  const base = draw({ key: 'custom', character: STARTER });
  for (const option of [{ gear: 4 }, { accessory: 4 }, { expression: 4 }]) {
    expect(draw({ key: 'custom', character: { ...STARTER, ...option } })).not.toBe(base);
  }
  expect(draw()).toBe(guest);
});
