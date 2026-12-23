import { Component, computed, input, output, linkedSignal } from '@angular/core';
import type { Appearance, Character } from '../../../../domain/player-face/appearance.types';
import {
  BASE,
  type Reward,
  tier,
  seasonGrant,
  OPTIONS,
  available,
  type Choice,
  type Progress,
} from '../../../../domain/player-face/card';
import { CardCollection } from '../card-collection/card-collection.component';
import { TABS } from './card-studio.constants';
import { cardCharacter } from '../../player-face/card-character';
import { PARTS, CARD_STYLES } from '../../../../domain/player-face/catalog.constants';
@Component({
  selector: 'pf-card-studio',
  imports: [CardCollection],
  templateUrl: './card-studio.component.html',
  styleUrl: './card-studio.component.scss',
})
export class CardStudio {
  readonly look = input.required<Appearance>();
  readonly progress = input.required<Progress>();
  readonly changeLook = output<Appearance>();
  readonly choose = output<void>();
  readonly tab = input('avatar');
  readonly trial = input<Reward>();
  readonly preview = output<Reward | undefined>();
  readonly wear = output<Reward>();
  protected readonly tabs = TABS;
  protected readonly active = linkedSignal(() => this.tab());
  protected readonly parts = PARTS;
  protected readonly grant = computed(() => seasonGrant(this.progress()));
  protected readonly tier = tier;
  protected readonly characterFields = [
    ['hair', 'Hairstyle'],
    ['color', 'Hair color'],
    ['skin', 'Skin tone'],
    ['jersey', 'Jersey color'],
  ] as const;
  protected readonly features = ['body', 'pose', 'shorts', 'shoes', 'ball'] as const;
  protected readonly personality = ['playstyle', 'move'] as const;
  protected readonly options = OPTIONS;
  protected tabTo(name: string) {
    this.active.set(name);
    this.preview.emit(undefined);
  }
  protected readonly d = computed(() => this.look().design ?? BASE);
  protected readonly c = computed(() =>
    cardCharacter(this.look().key, this.look().character, this.jersey()),
  );
  readonly jersey = input<number>(5);
  protected readonly backgrounds = [...CARD_STYLES, 'Arcade'];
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
  protected toggleEmblem() {
    this.update({ design: { ...this.d(), hideEmblem: !this.d().hideEmblem } });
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
    for (const group of [
      this.features,
      ['style', 'border', 'finish', 'lettering', 'celebration'] as const,
    ])
      for (const k of group) d[k] = random(OPTIONS[k].filter((v) => this.enabled(k, v)));
    for (const k of Object.keys(PARTS) as (keyof typeof PARTS)[])
      c[k] = Math.floor(Math.random() * PARTS[k].length);
    this.update({ design: d, key: 'custom', character: c });
  }
}
