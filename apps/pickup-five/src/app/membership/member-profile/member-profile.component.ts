import { SectionMemory } from '../../navigation/section-memory.directive';

import { PlayerCard } from '../../player-card/player-card.component';
import { BackStack } from '../../navigation/back-stack';
import { AvatarEditor } from '../avatar-editor/avatar-editor.component';
import { CARD_STYLES, DEFAULT_LOOK } from '../../../../domain/player-face/catalog.constants';
import type { Appearance } from '../../../../domain/player-face/appearance.types';
import {
  Component,
  inject,
  computed,
  DestroyRef,
  signal,
  viewChild,
  ElementRef,
  linkedSignal,
  OnInit,
} from '@angular/core';
import { Pickup } from '../../pickup.service';
import { POSITIONS } from '../../../../domain/pickup.constants';
import { SignIn } from '../sign-in/sign-in.component';
import { Reviews } from '../reviews/reviews.component';

@Component({
  host: { '(window:beforeunload)': 'beforeLeave($event)' },
  selector: 'app-member-profile',
  imports: [SectionMemory, SignIn, Reviews, PlayerCard, AvatarEditor],
  templateUrl: './member-profile.component.html',
  styleUrl: './member-profile.component.scss',
})
export class MemberProfile implements OnInit {
  protected readonly p = inject(Pickup);
  private readonly stack = inject(BackStack);
  private readonly nicknameField = viewChild<ElementRef<HTMLInputElement>>('nicknameField');
  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected readonly positions = POSITIONS;
  protected readonly cards = CARD_STYLES;
  protected readonly saveError = signal('');
  protected readonly saving = signal(false);
  protected readonly editing = linkedSignal({
    source: this.stack.context,
    computation: (): boolean => false,
  });
  protected readonly studio = linkedSignal({
    source: this.stack.context,
    computation: (): boolean => false,
  });
  protected readonly nickname = signal('');
  protected readonly chosen = signal<string[]>([]);
  protected readonly look = signal<Appearance>(DEFAULT_LOOK);
  protected readonly cardIndex = computed(() =>
    this.cards.findIndex((c) => c === this.look().card),
  );
  protected readonly initials = computed(() =>
    (this.nickname().trim() || this.player()?.name || '')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => Array.from(w)[0])
      .join('')
      .toUpperCase(),
  );
  protected readonly card = computed(() => {
    const v = this.player(),
      look = this.look();
    if (!v || !this.editing()) return v;
    return {
      ...v,
      nickname: this.nickname().trim(),
      positions: this.chosen(),
      card: look.card,
      avatar: {
        key: look.key,
        initials: this.initials(),
        character: look.key === 'custom' ? look.character : undefined,
      },
    };
  });
  private release?: () => void;
  private baseline = '';
  constructor() {
    const guard = (e: MouseEvent) => this.guardLink(e);
    document.addEventListener('click', guard, true);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('click', guard, true);
      this.release?.();
    });
  }
  ngOnInit() {
    if (!this.player()) return;
    const draft = this.p.resumeProfile();
    if (!draft) return;
    this.begin();
    this.nickname.set(draft.nickname);
    this.chosen.set(draft.positions);
    this.look.set(draft.appearance);
    this.p.error.set('Connection restored. Review your unsaved profile and try again.');
  }
  private payload() {
    return { nickname: this.nickname(), positions: this.chosen(), appearance: this.look() };
  }
  private dirty() {
    return this.editing() && JSON.stringify(this.payload()) !== this.baseline;
  }
  protected beforeLeave(e: BeforeUnloadEvent) {
    if (this.dirty() || this.studio()) e.preventDefault();
  }
  protected guardLink(e: MouseEvent) {
    const node = e.target as Element;
    if (!this.editing() || !node.closest?.('#accountMenu button[data-leave]')) return;
    if (!this.cancel()) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  protected begin() {
    const v = this.player();
    if (!v || this.p.preview() || !this.p.can('ownProfile')) return;
    this.saveError.set('');
    this.nickname.set(v.nickname ?? '');
    this.chosen.set([...v.positions]);
    this.look.set(this.p.member()?.appearance ?? DEFAULT_LOOK);
    this.baseline = JSON.stringify(this.payload());
    this.editing.set(true);
    this.release = this.stack.push(() => this.cancel());
    requestAnimationFrame(() => {
      if (!this.studio()) this.nicknameField()?.nativeElement.focus({ preventScroll: true });
    });
  }
  protected changePosition(position: string) {
    this.chosen.update((a) =>
      a.includes(position) ? a.filter((p) => p !== position) : [...a, position],
    );
  }
  protected background(card: string) {
    this.look.update((d) => ({ ...d, card }));
  }
  protected open() {
    if (!this.editing()) this.begin();
    this.studio.set(this.editing());
  }
  protected cancel() {
    if (this.p.busy() || (this.dirty() && !confirm('Discard unsaved profile changes?')))
      return false;
    this.finish();
    return true;
  }
  private finish() {
    this.studio.set(false);
    this.editing.set(false);
    this.release?.();
    this.release = undefined;
    requestAnimationFrame(() => this.editButton()?.nativeElement.focus({ preventScroll: true }));
  }
  protected async save() {
    if (this.p.busy()) return;
    this.saving.set(true);
    this.saveError.set('');
    const saved = await this.p.saveProfile(this.payload());
    this.saving.set(false);
    if (saved) this.finish();
    else this.saveError.set(this.p.takeError('Could not save your profile. Try again.'));
  }
  protected async remove() {
    if (
      confirm(
        'Delete your login, email, avatar, saved character, favorites, recent choices, card background, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
      )
    ) {
      if (await this.p.send({ type: 'deleteAccount' })) location.hash = 'court';
    }
  }
}
