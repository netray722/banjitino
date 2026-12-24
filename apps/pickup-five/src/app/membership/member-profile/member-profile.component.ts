import { SectionMemory } from '../../navigation/section-memory.directive';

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
  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected readonly positions = POSITIONS;
  protected readonly playstyles = PLAYSTYLES;
  private readonly editorTitle = viewChild<ElementRef<HTMLElement>>('editorTitle');
  protected readonly saveError = signal('');
  protected readonly saving = signal(false);
  protected readonly editing = linkedSignal({
    source: this.stack.context,
    computation: (): boolean => false,
  });
  protected readonly chosen = signal<string[]>([]);
  protected readonly avatar = signal(startingAvatar(0));
  protected readonly playstyle = signal<Appearance['playstyle']>('All-around');
  protected readonly card = computed(() => {
    const player = this.player();
    return player && this.editing()
      ? { ...player, ...this.payload().appearance, positions: this.chosen() }
      : player;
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
    this.chosen.set(draft.positions);
    this.avatar.set(draft.appearance.avatar);
    this.playstyle.set(draft.appearance.playstyle);
    this.p.error.set('Connection restored. Review your unsaved profile and try again.');
  }
  private payload() {
    return {
      positions: this.chosen(),
      appearance: { avatar: this.avatar(), playstyle: this.playstyle() },
    };
  }
  private dirty() {
    return this.editing() && JSON.stringify(this.payload()) !== this.baseline;
  }
  protected beforeLeave(e: BeforeUnloadEvent) {
    if (this.dirty()) e.preventDefault();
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
    const v = this.player();
    if (!v || this.p.preview() || !this.p.can('ownProfile')) return;
    this.saveError.set('');
    this.chosen.set([...v.positions]);
    this.avatar.set(v.avatar ?? startingAvatar(v.id));
    this.playstyle.set(v.playstyle ?? 'All-around');
    this.baseline = JSON.stringify(this.payload());
    this.editing.set(true);
    this.release = this.stack.push(() => this.cancel());
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const title = this.editorTitle()?.nativeElement;
      title?.focus({ preventScroll: true });
    });
  }
  protected changePosition(position: string) {
    this.chosen.update((a) =>
      a.includes(position) ? a.filter((p) => p !== position) : [...a, position],
    );
  }
  protected cancel() {
    if (this.p.busy() || (this.dirty() && !confirm('Discard unsaved profile changes?')))
      return false;
    this.finish();
    return true;
  }
  private finish() {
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
        'Delete your login, email, avatar, playstyle, nickname and access? Your registered name, jersey, positions, internal rating and basketball history will stay in the league. A new invitation is required to return.',
      )
    ) {
      const key = 'pf-card-seen-' + this.player()?.id;
      if (await this.p.send({ type: 'deleteAccount' })) {
        try {
          localStorage.removeItem(key);
          localStorage.removeItem(key + '-milestone');
          localStorage.removeItem(key + '-rewards');
        } catch {}
        location.hash = 'court';
      }
    }
  }
}
