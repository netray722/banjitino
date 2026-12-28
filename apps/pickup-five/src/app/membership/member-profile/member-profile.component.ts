import { PlayerCard } from '../../player-card/player-card.component';
import { PLAYSTYLES } from '../../../../domain/player-face/catalog.constants';
import { startingAvatar } from '../../../../domain/player-face/card';
import { BackStack } from '../../navigation/back-stack';
import { AvatarEditor } from '../avatar-editor/avatar-editor.component';
import type { Appearance } from '../../../../domain/player-face/appearance.types';
import {
  Component,
  inject,
  computed,
  signal,
  viewChild,
  ElementRef,
  effect,
  afterNextRender,
  DestroyRef,
  OnInit,
} from '@angular/core';
import { Pickup } from '../../pickup.service';
import { POSITIONS } from '../../../../domain/pickup.constants';
@Component({
  selector: 'app-member-profile',
  imports: [PlayerCard, AvatarEditor],
  templateUrl: './member-profile.component.html',
  styleUrl: './member-profile.component.scss',
})
export class MemberProfile implements OnInit {
  protected readonly p = inject(Pickup);
  protected readonly stack = inject(BackStack);
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected readonly allowed = computed(() => !!this.player() && this.p.can('ownProfile'));
  protected readonly positions = POSITIONS;
  protected readonly playstyles = PLAYSTYLES;
  protected readonly saveError = signal('');
  protected readonly saving = signal(false);
  protected readonly showPreview = signal(false);
  protected readonly offscreen = signal(false);
  private readonly showcase = viewChild<ElementRef<HTMLElement>>('showcase');
  private readonly baseline = signal('');
  protected readonly chosen = signal<string[]>([]);
  protected readonly avatar = signal(startingAvatar(0));
  protected readonly playstyle = signal<Appearance['playstyle']>('All-around');
  protected readonly showComparison = signal(true);
  protected readonly comparisonPending = computed(() => {
    const player = this.player();
    if (!player || !this.allowed() || !this.showComparison()) return false;
    return (
      player.shadesOf === null ||
      (!!player.shadesOf &&
        (this.chosen().length !== player.positions.length ||
          this.chosen().some((position) => !player.positions.includes(position))))
    );
  });
  protected readonly card = computed(() => {
    const player = this.player();
    return player && this.allowed()
      ? {
          ...player,
          ...this.payload().appearance,
          positions: this.chosen(),
          shadesOf: this.showComparison() ? (player.shadesOf ?? undefined) : null,
        }
      : player;
  });

  protected readonly dirty = computed(
    () => this.allowed() && JSON.stringify(this.payload()) !== this.baseline(),
  );
  constructor() {
    effect((cleanup) => {
      if (this.dirty() && !this.p.preview())
        cleanup(this.stack.watchDraft(() => this.reset(), 'Discard unsaved profile changes?'));
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.showcase()?.nativeElement;
      if (!el || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(([entry]) =>
        this.offscreen.set(!entry.isIntersecting),
      );
      observer.observe(el);
      destroy.onDestroy(() => observer.disconnect());
    });
  }
  ngOnInit() {
    if (!this.allowed()) return;
    this.reset();
    if (this.p.preview()) return;
    const draft = this.p.resumeProfile();
    if (!draft) return;

    this.chosen.set(draft.positions);
    this.avatar.set(draft.appearance.avatar);
    this.playstyle.set(draft.appearance.playstyle);
    this.showComparison.set(draft.appearance.showComparison !== false);
    this.p.error.set('Connection restored. Review your unsaved profile and try again.');
  }
  private payload() {
    return {
      positions: this.chosen(),
      appearance: {
        avatar: this.avatar(),
        playstyle: this.playstyle(),
        ...(this.showComparison() ? {} : { showComparison: false }),
      },
    };
  }

  private reset() {
    const v = this.player();
    if (!v) return;
    this.saveError.set('');
    this.chosen.set([...v.positions]);
    this.avatar.set(v.avatar ?? startingAvatar(v.id));
    this.playstyle.set(v.playstyle ?? 'All-around');
    this.showComparison.set(v.shadesOf !== null);
    this.baseline.set(JSON.stringify(this.payload()));
  }
  protected changePosition(position: string) {
    this.chosen.update((a) =>
      a.includes(position) ? a.filter((p) => p !== position) : [...a, position],
    );
  }

  protected cancel() {
    if (this.p.preview()) this.reset();
    else this.stack.discardDrafts();
  }

  protected async save() {
    if (this.p.preview() || !this.dirty() || this.saving() || this.p.busy()) return;
    this.saving.set(true);
    this.saveError.set('');
    const saved = await this.p.saveProfile(this.payload());
    this.saving.set(false);
    if (saved) this.baseline.set(JSON.stringify(this.payload()));
    else this.saveError.set(this.p.takeError('Could not save your profile. Try again.'));
  }
}
