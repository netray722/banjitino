import { SectionMemory } from '../../navigation/section-memory.directive';

import { PlayerCard } from '../../player-card/player-card.component';
import { CardStudio } from '../../player-card/card-studio/card-studio.component';
import { CardCollection } from '../../player-card/card-collection/card-collection.component';
import { FreeThrow } from '../../player-card/free-throw/free-throw.component';
import {
  BASE,
  EMPTY_RECORD,
  REWARDS,
  unlocked,
  available,
  type Reward,
} from '../../../../domain/player-face/card';
import { STARTER } from '../../../../domain/player-face/catalog.constants';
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
  imports: [
    SectionMemory,
    SignIn,
    Reviews,
    PlayerCard,
    AvatarEditor,
    CardStudio,
    CardCollection,
    FreeThrow,
  ],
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
  protected readonly cards = [...CARD_STYLES, 'Arcade'];
  protected readonly progress = computed(
    () =>
      this.p.member()?.cardProgress ?? {
        ...EMPTY_RECORD,
        nights: this.p.member()?.directory?.[this.player()?.id ?? 0]?.nights ?? 0,
        feed: [],
        accepting: true,
      },
  );
  protected readonly feedTotal = computed(() =>
    this.progress().feed.reduce((n, r) => n + r.total, 0),
  );
  protected readonly next = computed(() =>
    REWARDS.find((r) => r[3] === 'nights' && !unlocked(r, this.progress())),
  );
  protected readonly view = linkedSignal({
    source: this.stack.context,
    computation: (): 'home' | 'collection' | 'play' => 'home',
  });
  protected readonly trial = linkedSignal({
    source: this.stack.context,
    computation: (): Reward | undefined => undefined,
  });
  protected readonly compare = signal(false);
  protected readonly history = signal<Appearance[]>([]);
  protected readonly intro = signal(0);
  protected readonly canUse = available;
  protected readonly cardView = viewChild(PlayerCard);
  private readonly studioTitle = viewChild<ElementRef<HTMLElement>>('studioTitle');
  protected previewItem(item: Reward) {
    this.trial.set(item);
    this.cardView()?.showBack(item[1] === 'badges');
    if (item[1] === 'celebration') requestAnimationFrame(() => this.cardView()?.celebrate());
  }
  protected readonly reveals = signal<string[]>([]);
  private releaseView?: () => void;
  protected show(tab: 'collection' | 'play') {
    this.reveals.set([]);
    this.trial.set(undefined);
    this.view.set(tab);
    this.releaseView ??= this.stack.push(() => this.home());
  }
  protected home() {
    this.trial.set(undefined);
    this.view.set('home');
    this.cardView()?.showBack(false);
    this.releaseView?.();
    this.releaseView = undefined;
    return true;
  }
  private tryItem(item: Reward) {
    const source = this.p.member()?.appearance ?? DEFAULT_LOOK;
    const [, field, value] = item;
    if (field === 'card') return { ...source, card: value };
    const d = source.design ?? BASE;
    const custom = ['shoes', 'ball'].includes(field)
      ? { key: 'custom', character: source.character ?? STARTER }
      : {};
    return {
      ...source,
      ...custom,
      design: {
        ...d,
        [field]:
          field === 'badges' ? [value, ...d.badges.filter((x) => x !== value)].slice(0, 3) : value,
      },
    };
  }
  protected equip(item: Reward) {
    if (!unlocked(item, this.progress())) return;
    this.home();
    this.begin();
    this.change(this.tryItem(item));
    this.cardView()?.showBack(item[1] === 'badges');
  }
  protected change(next: Appearance) {
    this.history.update((items) => [...items.slice(-29), this.look()]);
    this.compare.set(false);
    this.look.set(next);
  }
  protected undo() {
    const last = this.history().at(-1);
    if (last) {
      this.look.set(last);
      this.history.update((items) => items.slice(0, -1));
      this.compare.set(false);
    }
  }
  protected resetLook() {
    this.change(this.p.member()?.appearance ?? DEFAULT_LOOK);
  }
  protected reactionName(sender: number) {
    const v = this.p.player(sender);
    return v?.nickname || v?.name || 'Teammate';
  }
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
      trial = this.trial(),
      look = trial ? this.tryItem(trial) : this.look();
    if (!v || (!this.editing() && !trial) || this.compare()) return v;
    return {
      ...v,
      nickname: trial ? v.nickname : this.nickname().trim(),
      positions: trial ? v.positions : this.chosen(),
      design: look.design,
      card: look.card,
      avatar: {
        key: look.key,
        initials: trial ? v.avatar?.initials : this.initials(),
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
      this.releaseView?.();
    });
  }
  ngOnInit() {
    if (!this.player()) return;
    if (this.p.can('ownProfile') && !this.p.preview()) {
      const state = this.progress();
      const key = 'pf-card-seen-' + this.player()!.id;
      try {
        const previous = Number(localStorage.getItem(key + '-milestone'));
        const earned = REWARDS.filter(
          (r) => r[3] === 'nights' && r[4] > previous && unlocked(r, state),
        );
        if (earned.length) {
          this.reveals.set(earned.map((r) => 'Unlocked ' + r[0]));
          localStorage.setItem(key + '-milestone', String(earned.at(-1)![4]));
        }
        const last = Number(localStorage.getItem(key));
        const latest = state.feed[0];
        if (latest && latest.sent > last)
          this.reveals.set([
            ...this.reveals(),
            this.reactionName(latest.sender) + ' · ' + latest.kind,
          ]);
        if (latest) localStorage.setItem(key, String(latest.sent));
      } catch {
        /* The private feed is available without browser storage. */
      }
    }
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
  protected begin(identity = false) {
    if (this.editing()) return;
    this.reveals.set([]);
    const v = this.player();
    if (!v || this.p.preview() || !this.p.can('ownProfile')) return;
    this.saveError.set('');
    this.history.set([]);
    this.compare.set(false);
    this.intro.set(0);
    this.nickname.set(v.nickname ?? '');
    this.chosen.set([...v.positions]);
    this.look.set(this.p.member()?.appearance ?? DEFAULT_LOOK);
    this.baseline = JSON.stringify(this.payload());
    this.editing.set(true);
    this.release = this.stack.push(() => this.cancel());
    requestAnimationFrame(() => {
      if (this.studio()) return;
      const field = identity ? this.nicknameField() : this.studioTitle();
      field?.nativeElement.focus({ preventScroll: true });
      if (identity) field?.nativeElement.scrollIntoView?.({ block: 'nearest' });
    });
  }
  protected changePosition(position: string) {
    this.chosen.update((a) =>
      a.includes(position) ? a.filter((p) => p !== position) : [...a, position],
    );
  }
  protected background(card: string) {
    this.change({ ...this.look(), card });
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
        'Delete your login, email, avatar, saved looks, collection, reactions, Free Throw history, favorites, recent choices, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
      )
    ) {
      const key = 'pf-card-seen-' + this.player()?.id;
      if (await this.p.send({ type: 'deleteAccount' })) {
        try {
          localStorage.removeItem(key);
          localStorage.removeItem(key + '-milestone');
        } catch {}
        location.hash = 'court';
      }
    }
  }
}
