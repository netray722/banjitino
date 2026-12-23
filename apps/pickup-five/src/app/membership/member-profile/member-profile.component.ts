import { SectionMemory } from '../../navigation/section-memory.directive';

import { PlayerCard } from '../../player-card/player-card.component';
import { CardStudio } from '../../player-card/card-studio/card-studio.component';
import {
  BASE,
  REWARDS,
  SEASON_REWARDS,
  GOAL_REWARDS,
  tier,
  ALL_REWARDS,
  seasonGrant,
  withEffect,
  seasonBadges,
  unlocked,
  type Reward,
} from '../../../../domain/player-face/card';
import { BackStack } from '../../navigation/back-stack';
import { AvatarEditor } from '../avatar-editor/avatar-editor.component';
import type { CardProgress } from '../../../../domain/player-face/card.types';
import { DEFAULT_LOOK } from '../../../../domain/player-face/catalog.constants';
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
  imports: [SectionMemory, SignIn, Reviews, PlayerCard, AvatarEditor, CardStudio],
  templateUrl: './member-profile.component.html',
  styleUrl: './member-profile.component.scss',
})
export class MemberProfile implements OnInit {
  protected readonly p = inject(Pickup);
  private readonly stack = inject(BackStack);
  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected readonly positions = POSITIONS;
  protected readonly progress = computed<CardProgress>(
    () =>
      this.p.member()?.cardProgress ?? {
        nights: this.p.member()?.directory?.[this.player()?.id ?? 0]?.nights ?? 0,
        feed: [],
        accepting: true,
      },
  );
  protected readonly feedTotal = computed(() =>
    this.progress().feed.reduce((n, r) => n + r.total, 0),
  );
  protected readonly pending = computed(() => {
    const p = this.progress(),
      grant = seasonGrant(p);
    return !!grant && grant.nights >= 9 && !grant.animation;
  });
  protected readonly next = computed(() => {
    const p = this.progress();
    const count = seasonGrant(p)?.nights ?? 0;
    const seasonal =
      p.season && !p.season.ended ? SEASON_REWARDS.find((r) => r[4] > count) : undefined;
    const career = REWARDS.find((r) => !unlocked(r, p));
    if (seasonal && (!career || seasonal[4] - count <= career[4] - p.nights)) {
      return {
        item: seasonal,
        count,
        label: seasonal[1] === 'motion' ? 'Roster animation' : seasonal[0],
        period: 'Season',
      };
    }
    return career
      ? { item: career, count: p.nights, label: career[0], period: 'Career' }
      : undefined;
  });
  protected readonly tab = signal('avatar');
  protected readonly archive = linkedSignal({ source: this.stack.context, computation: () => 0 });
  protected readonly seasons = computed(() => {
    const p = this.progress();
    return [...new Set([...Object.keys(p.grants ?? {}), ...Object.keys(p.archives ?? {})])]
      .map(Number)
      .filter((id) => id !== p.season?.id)
      .reverse()
      .map((id) => ({
        id,
        name:
          p.grants?.[id]?.name ??
          this.p.league().seasons.find((s) => s.id === id)?.name ??
          'Season ' + id,
      }));
  });
  protected readonly past = computed(() => this.progress().grants?.[this.archive()]);
  protected readonly archiveName = computed(
    () => this.seasons().find((s) => s.id === this.archive())?.name,
  );
  protected readonly archivedItems = computed(() => {
    const g = this.past();
    return g
      ? SEASON_REWARDS.filter(
          (r) => r[4] <= g.nights && (r[1] !== 'motion' || r[2] === g.animation),
        )
      : [];
  });
  protected readonly completion = computed(() => {
    const p = this.progress();
    const count = ALL_REWARDS.filter((r) => unlocked(r, p)).length;
    return Math.round((count * 100) / (ALL_REWARDS.filter((r) => r[1] !== 'motion').length + 1));
  });
  protected readonly trial = linkedSignal({
    source: this.stack.context,
    computation: (): Reward | undefined => undefined,
  });
  protected readonly compare = signal(false);
  protected readonly history = signal<Appearance[]>([]);
  protected readonly intro = signal(0);
  protected readonly cardView = viewChild(PlayerCard);
  private readonly studioTitle = viewChild<ElementRef<HTMLElement>>('studioTitle');
  protected previewItem(item?: Reward) {
    this.compare.set(false);
    this.trial.set(this.trial()?.[2] === item?.[2] ? undefined : item);
    if (item?.[1] === 'celebration') requestAnimationFrame(() => this.cardView()?.celebrate());
  }
  protected readonly reveals = signal<string[]>([]);
  protected showReward(item?: Reward) {
    this.begin();
    this.tab.set(!item ? 'motion' : item[1] === 'frame' ? 'border' : item[1]);
    if (item) this.previewItem(item);
  }
  private tryItem(item: Reward) {
    const source = this.look();
    const [, field, value] = item;
    let d = { ...(source.design ?? BASE) };
    const season = this.progress().season?.id;
    if (field === 'frame' || field === 'motion' || field === 'lighting') {
      if (field === 'lighting' && !value) delete d.glow;
      return { ...source, design: withEffect(d, field, value, season) };
    }
    if (field === 'border') d = withEffect(d, 'frame', '', season);
    if (field === 'glow') d = withEffect(d, 'lighting', '', season);
    if (field === 'badges') {
      d.badges = d.badges.includes(value)
        ? d.badges.filter((b) => b !== value)
        : [...d.badges.slice(0, 2), value];
    } else Object.assign(d, { [field]: value });
    return { ...source, design: d };
  }
  protected equip(item: Reward) {
    if (!unlocked(item, this.progress())) return;
    const badges = this.look().design?.badges ?? [];
    if (
      item[1] === 'badges' &&
      badges.length === 3 &&
      !badges.includes(item[2]) &&
      !confirm('Replace ' + badges[2] + ' with ' + item[2] + '?')
    )
      return;
    this.change(this.tryItem(item));
    if (item[1] === 'celebration') requestAnimationFrame(() => this.cardView()?.celebrate());
  }
  protected change(next: Appearance) {
    this.trial.set(undefined);
    this.history.update((items) => [...items.slice(-29), this.look()]);
    this.compare.set(false);
    this.look.set(next);
  }
  protected undo() {
    this.trial.set(undefined);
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
    const id = this.archive();
    if (id && v && this.p.can('ownProfile') && !this.p.preview()) {
      const saved = this.progress().archives?.[id];
      const g = this.past();
      const season = this.p.league().seasons.find((s) => s.id === id);
      const clean = { ...(v.design ?? BASE) };
      delete clean.motion;
      delete clean.lighting;
      delete clean.frame;
      delete clean.season;
      const past = saved ?? {
        ...v,
        design: clean,
        edition: {
          layout: season?.layout ?? 'Arena',
          season: id,
          emblem: g?.nights ? tier(g.nights) : undefined,
        },
      };
      if (!trial) return past;
      const field = trial[1];
      if (field === 'lighting' || field === 'frame' || field === 'motion')
        return { ...past, design: withEffect(past.design ?? BASE, field, trial[2], id) };
      return past;
    }
    if (!v || !this.editing() || this.compare()) return v;
    const grant = seasonGrant(this.progress());
    return {
      ...v,
      nickname: this.editing() ? this.nickname().trim() : v.nickname,
      positions: this.editing() ? this.chosen() : v.positions,
      edition: {
        layout: v.edition?.layout ?? 'Arena',
        season: v.edition?.season,
        emblem: grant?.nights && !look.design?.hideEmblem ? tier(grant.nights) : undefined,
      },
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
    });
  }
  ngOnInit() {
    if (!this.player()) return;
    if (this.p.can('ownProfile') && !this.p.preview()) {
      const state = this.progress();
      const key = 'pf-card-seen-' + this.player()!.id;
      try {
        const current = [
          ...(this.pending() ? ['Season animation ready'] : []),
          ...[...REWARDS, ...GOAL_REWARDS].filter((r) => unlocked(r, state)).map((r) => r[0]),
          ...SEASON_REWARDS.filter((r) => unlocked(r, state)).map((r) =>
            [state.season?.name, r[0]].join(' · '),
          ),
          ...seasonBadges(state),
        ];
        const prior: string[] = JSON.parse(localStorage.getItem(key + '-rewards') ?? '[]');
        const fresh = current.filter((label) => !prior.includes(label));
        if (fresh.length)
          this.reveals.set([
            fresh.length === 1
              ? 'Unlocked ' + fresh[0]
              : fresh.length + ' new rewards in Customize',
          ]);
        localStorage.setItem(key + '-rewards', JSON.stringify(current));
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
  protected begin() {
    if (this.editing()) return;
    this.reveals.set([]);
    const v = this.player();
    if (!v || this.p.preview() || !this.p.can('ownProfile')) return;
    this.saveError.set('');
    this.history.set([]);
    this.compare.set(false);
    this.trial.set(undefined);
    this.tab.set('avatar');
    this.archive.set(0);
    this.intro.set(0);
    this.nickname.set(v.nickname ?? '');
    this.chosen.set([...v.positions]);
    this.look.set(this.p.member()?.appearance ?? DEFAULT_LOOK);
    this.baseline = JSON.stringify(this.payload());
    this.editing.set(true);
    this.release = this.stack.push(() => this.cancel());
    requestAnimationFrame(() => {
      if (this.studio() || document.activeElement !== document.body) return;
      const title = this.studioTitle()?.nativeElement;
      title?.focus({ preventScroll: true });
    });
  }
  protected changePosition(position: string) {
    this.chosen.update((a) =>
      a.includes(position) ? a.filter((p) => p !== position) : [...a, position],
    );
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
    this.trial.set(undefined);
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
        'Delete your login, email, avatar, saved looks, collection, reactions, favorites, recent choices, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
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
