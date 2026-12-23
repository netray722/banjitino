import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
  afterNextRender,
  DestroyRef,
} from '@angular/core';
import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { PORTRAITS } from '../../player-face/portraits.constants';
import { PlayerFace } from '../../player-face/player-face.component';
import { CATALOG, STARTER, PARTS } from '../../../../domain/player-face/catalog.constants';
import { BackStack } from '../../navigation/back-stack';
import type {
  Appearance,
  Character,
  Avatar,
} from '../../../../domain/player-face/appearance.types';

@Component({
  selector: 'pf-avatar-editor',
  imports: [PlayerFace, ChoiceSegments],
  templateUrl: './avatar-editor.component.html',
  styleUrl: './avatar-editor.component.scss',
})
export class AvatarEditor {
  readonly value = input.required<Appearance>();
  readonly jersey = input<number>();
  readonly initials = input.required<string>();
  readonly use = output<Appearance>();
  readonly dismiss = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly back = inject(BackStack);
  private release?: () => void;
  protected readonly draft = linkedSignal(() => this.value());
  protected readonly creating = linkedSignal(() => this.value().key === 'custom');
  protected readonly character = computed(() => ({
    ...(this.draft().character ?? STARTER),
    number: this.jersey() ?? this.draft().character?.number ?? STARTER.number,
  }));
  protected readonly selectedStar = computed(() => PORTRAITS[this.draft().key]);
  protected readonly preview = computed<Avatar>(() => ({
    key: this.creating() ? 'custom' : this.draft().key,
    character: this.creating() || this.draft().key === 'custom' ? this.character() : undefined,
    initials: this.initials(),
    jersey: this.jersey(),
  }));
  protected readonly labels = {
    skin: 'Skin tone',
    face: 'Face',
    expression: 'Expression',
    hair: 'Hairstyle',
    color: 'Hair color',
    beard: 'Facial hair',
    gear: 'Headwear',
    frames: 'Glasses',
    accessory: 'Accessory',
    kit: 'Jersey style',
    jersey: 'Jersey color',
    backdrop: 'Background',
    pattern: 'Pattern',
  };
  protected readonly fields = Object.keys(PARTS) as (keyof typeof PARTS)[];
  protected readonly options = PARTS;
  protected readonly groups = ['NBA', 'Roles', 'Special', 'Favorites', 'Recent'];
  protected readonly group = signal('NBA');
  protected readonly query = signal('');
  protected readonly filters = ['team', 'era', 'position'] as const;
  protected readonly filter = signal({ team: '', era: '', position: '' });
  protected readonly choices = Object.fromEntries(
    this.filters.map((field) => [
      field,
      Array.from(new Set(CATALOG.map((v) => v[field]).filter(Boolean))).sort(),
    ]),
  );
  protected readonly undoStack = signal<Character[]>([]);
  protected readonly selection = computed(() =>
    this.creating()
      ? 'Custom character'
      : (CATALOG.find((v) => v.key === this.draft().key)?.name ??
        (this.draft().key === 'custom' ? 'Custom character' : 'Pickup Five default')),
  );
  protected readonly results = computed(() => {
    const group = this.group(),
      look = this.draft(),
      filters = this.filter(),
      query = this.normalize(this.query().trim());
    const matches = CATALOG.filter(
      (v) =>
        (group === 'Favorites'
          ? look.favorites.includes(v.key)
          : group === 'Recent'
            ? look.recent.includes(v.key)
            : v.group === group) &&
        (group !== 'NBA' || this.filters.every((k) => !filters[k] || v[k] === filters[k])) &&
        this.normalize(v.name).includes(query),
    );
    return group === 'Recent'
      ? matches.sort((a, b) => look.recent.indexOf(a.key) - look.recent.indexOf(b.key))
      : matches;
  });
  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal();
      this.release = this.back.push(() => this.cancel());
    });
    inject(DestroyRef).onDestroy(() => this.release?.());
  }
  private normalize(text: string) {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f'’]/g, '');
  }
  protected changeGroup(g: string) {
    this.group.set(g);
    this.query.set('');
  }
  protected changeFilter(k: string, v: string) {
    this.filter.update((f) => ({ ...f, [k]: v }));
  }
  protected choose(key: string) {
    this.draft.update((d) => ({ ...d, key }));
  }
  protected favorite(key: string) {
    this.draft.update((d) => ({
      ...d,
      favorites: d.favorites.includes(key)
        ? d.favorites.filter((k) => k !== key)
        : [key, ...d.favorites],
    }));
  }
  protected customizeStar() {
    const star = this.selectedStar();
    if (!star) return;
    this.edit({ ...star });
    this.creating.set(true);
  }
  protected edit(c: Character) {
    this.undoStack.update((a) => [...a.slice(-29), this.character()]);
    this.draft.update((d) => ({ ...d, character: c }));
  }
  protected part(k: keyof Character, v: number) {
    this.edit({
      ...this.character(),
      [k]: v,
    });
  }
  protected undo() {
    const last = this.undoStack().at(-1);
    if (last) {
      this.draft.update((d) => ({ ...d, character: last }));
      this.undoStack.update((a) => a.slice(0, -1));
    }
  }
  protected reset() {
    this.edit({ ...STARTER });
  }
  protected random() {
    if (!this.creating()) {
      const pool = this.results().filter((p) => p.key !== this.draft().key);
      if (pool.length) this.choose(pool[Math.floor(Math.random() * pool.length)].key);
      return;
    }
    const c = { ...this.character(), number: this.character().number };
    for (const k of this.fields) c[k] = Math.floor(Math.random() * PARTS[k].length);
    this.edit(c);
  }
  protected cancel() {
    if (
      JSON.stringify(this.draft()) !== JSON.stringify(this.value()) &&
      !confirm('Discard avatar changes?')
    )
      return false;
    this.release?.();
    this.dialog().nativeElement.close();
    this.dismiss.emit();
    return true;
  }
  protected apply() {
    const d = this.draft(),
      key = this.preview().key;
    const recent = CATALOG.some((v) => v.key === key)
      ? [key, ...d.recent.filter((k) => k !== key)].slice(0, 12)
      : d.recent;
    this.release?.();
    this.dialog().nativeElement.close();
    this.use.emit({
      ...d,
      key,
      recent,
      character: key === 'custom' ? this.character() : this.value().character,
    });
  }
}
