import { Component, computed, input, output, signal } from '@angular/core';
import type { Appearance, Character } from '../../../../domain/player-face/appearance.types';
import {
  BASE,
  FRAMES,
  LIGHTS,
  FREE_BADGES,
  seasonBadges,
  seasonGrant,
  withEffect,
  OPTIONS,
  available,
  type Choice,
  type Progress,
} from '../../../../domain/player-face/card';
import { cardCharacter } from '../../player-face/card-character';
import { PARTS, CARD_STYLES } from '../../../../domain/player-face/catalog.constants';
@Component({
  selector: 'pf-card-studio',
  templateUrl: './card-studio.component.html',
  styleUrl: './card-studio.component.scss',
})
export class CardStudio {
  readonly look = input.required<Appearance>();
  readonly progress = input.required<Progress>();
  readonly changeLook = output<Appearance>();
  readonly choose = output<void>();
  readonly showReverse = output<boolean>();
  protected readonly groups = ['Character', 'Outfit', 'Design', 'Effects', 'Personality'];
  protected readonly parts = PARTS;
  protected readonly active = signal(0);
  protected readonly d = computed(() => this.look().design ?? BASE);
  protected readonly c = computed(() =>
    cardCharacter(this.look().key, this.look().character, this.jersey()),
  );
  readonly jersey = input<number>(5);
  protected readonly backgrounds = [...CARD_STYLES, 'Arcade'];
  protected readonly badges = computed(() => [
    ...FREE_BADGES,
    'Rookie',
    ...seasonBadges(this.progress()),
  ]);
  protected readonly effects = computed(() => {
    const motion = seasonGrant(this.progress())?.animation;
    return [
      { key: 'frame', name: 'Season border', options: FRAMES },
      { key: 'lighting', name: 'Lighting', options: LIGHTS },
      { key: 'motion', name: 'Roster animation', options: motion ? [motion] : [] },
    ] as const;
  });
  protected effect(key: 'frame' | 'lighting' | 'motion', v: string) {
    this.update({ design: withEffect(this.d(), key, v, this.progress().season?.id) });
  }
  protected readonly fields: Choice[][] = [
    ['body', 'pose'],
    ['shorts', 'shoes', 'ball'],
    ['style', 'lettering'],
    ['border', 'finish'],
    ['playstyle', 'move', 'celebration'],
  ];
  protected readonly options = OPTIONS;
  protected readonly characterFields: (keyof typeof PARTS)[][] = [
    ['skin', 'hair', 'expression', 'gear'],
    ['jersey', 'kit', 'accessory'],
  ];
  protected enabled(k: string, v: string) {
    return available(k, v, this.progress());
  }
  protected update(patch: Partial<Appearance>) {
    this.changeLook.emit({ ...this.look(), ...patch });
  }
  protected design(k: Choice | 'favorite' | 'badges', v: string | string[]) {
    const character = ['body', 'pose', 'shorts', 'shoes', 'ball'].includes(k)
      ? { key: 'custom', character: this.c() }
      : {};
    this.update({ ...character, design: { ...this.d(), [k]: v } });
  }
  protected part(k: keyof Character, value: number) {
    this.update({ key: 'custom', character: { ...this.c(), [k]: value } });
  }
  protected badge(b: string) {
    const selected = this.d().badges;
    this.design(
      'badges',
      selected.includes(b) ? selected.filter((x) => x !== b) : [...selected, b],
    );
  }
  protected duplicate() {
    const { favorites, recent, saved = [], ...look } = this.look();
    if (saved.length >= 4) return;
    this.update({
      name: 'Look ' + (saved.length + 2),
      saved: [...saved, { ...look, name: look.name || 'My look' }],
    });
  }
  protected swap(i: number) {
    const { favorites, recent, saved = [], ...current } = this.look();
    const next = saved[i];
    this.changeLook.emit({
      ...next,
      favorites,
      recent,
      saved: saved.map((x, j) => (j === i ? { ...current, name: current.name || 'My look' } : x)),
    });
  }
  protected remove(i: number) {
    if (confirm('Remove this saved look?'))
      this.update({ saved: this.look().saved?.filter((_, j) => j !== i) });
  }
  protected shuffle() {
    const random = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
    const d = { ...this.d() },
      c = { ...this.c() };
    for (const group of this.fields)
      for (const k of group) d[k] = random(OPTIONS[k].filter((v) => this.enabled(k, v)));
    for (const k of Object.keys(PARTS) as (keyof typeof PARTS)[])
      c[k] = Math.floor(Math.random() * PARTS[k].length);
    this.update({ design: d, key: 'custom', character: c });
  }
}
