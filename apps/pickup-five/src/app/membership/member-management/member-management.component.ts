import { DraftGuard } from '../../navigation/draft-guard.directive';
import { BackStack } from '../../navigation/back-stack';
import { ChoiceSegments } from '../../navigation/choice-segments.component';
import {
  Component,
  computed,
  inject,
  signal,
  DestroyRef,
  ElementRef,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { Pickup } from '../../pickup.service';
import type { MemberSummary } from '../../../../domain/membership/membership.types';
import { isAssignableRole } from '../../../../domain/organizer/authorize';
import { PlayerFace } from '../../player-face/player-face.component';
import { Reviews } from '../reviews/reviews.component';
@Component({
  selector: 'app-member-management',
  imports: [DraftGuard, ChoiceSegments, Reviews, PlayerFace],
  templateUrl: './member-management.component.html',
  styleUrl: './member-management.component.scss',
})
export class MemberManagement {
  private readonly stack = inject(BackStack);
  protected readonly p = inject(Pickup);
  protected readonly query = signal('');
  protected readonly status = signal('');
  protected readonly role = signal('');
  protected readonly open = signal(0);
  protected readonly editor = signal<'role' | 'actions' | 'invite'>('invite');
  protected readonly archived = signal(false);
  protected readonly reviewing = signal(false);
  protected readonly showReviews = computed(
    () => !this.p.can('invite') || (this.reviewing() && this.p.can('profile', 'review')),
  );
  protected readonly requests = computed(
    () =>
      this.p
        .member()
        ?.requests.filter(
          (request) =>
            !request.decision &&
            request.player !== this.p.subject() &&
            this.p.can(request.details.kind === 'profile' ? 'profile' : 'review'),
        ) ?? [],
  );
  protected readonly claims = computed(() =>
    this.p.owner()
      ? (this.p
          .member()
          ?.members.filter((m) => m.status === 'pending' && m.player !== this.p.subject()) ?? [])
      : [],
  );
  protected readonly reviewCount = computed(() => this.requests().length + this.claims().length);
  protected readonly assignments = computed(
    () => new Map(this.p.settings()?.assignments.map((a) => [a.player, a])),
  );
  protected readonly hasArchived = computed(
    () => this.p.owner() && this.p.member()?.members.some((m) => this.p.player(m.player)?.archived),
  );
  protected readonly duration = signal('permanent');
  protected readonly dateError = signal('');
  protected readonly activeSeason = computed(() => this.p.league().seasons.some((s) => !s.end));

  protected readonly roles = computed(
    () => new Set(this.p.member()?.members.map((m) => m.roleName ?? 'Unassigned')),
  );
  private readonly destroyRef = inject(DestroyRef);
  private readonly copyButton = viewChild<ElementRef<HTMLButtonElement>>('copyButton');
  private readonly privateLink = viewChild<ElementRef<HTMLInputElement>>('privateLink');
  private releaseLink?: () => void;
  protected readonly creating = signal(false);
  protected readonly issueError = signal('');
  protected readonly editingPreset = signal(false);
  protected readonly preset = signal('player');
  protected readonly hasEmail = signal(false);
  protected readonly canPreset = computed(
    () =>
      this.p.owner() &&
      (!this.p.member()?.recovery ||
        this.p.settings()?.assignments.some((a) => a.role === 'owner')),
  );
  protected readonly presetName = computed(
    () => this.assignable().find((r) => r.id === this.preset())?.name,
  );
  protected readonly link = signal('');
  protected readonly qr = signal('');
  protected readonly copied = signal(false);
  protected readonly copyHint = signal('');
  protected readonly members = computed(() =>
    (this.p.member()?.members ?? []).filter(
      (m) => this.matches(m) || (m.player === this.open() && (this.creating() || !!this.link())),
    ),
  );
  protected readonly assignable = computed(
    () => this.p.settings()?.roles.filter(isAssignableRole) ?? [],
  );
  constructor() {
    this.destroyRef.onDestroy(() => this.hide());
  }

  private matches(m: MemberSummary) {
    return (
      (!this.p.player(m.player)?.archived || (this.p.owner() && this.archived())) &&
      (!this.status() || m.status === this.status()) &&
      (!this.role() || (m.roleName ?? 'Unassigned') === this.role()) &&
      (this.p.label(m.player) + ' ' + this.p.player(m.player)?.name)
        .toLowerCase()
        .includes(this.query().toLowerCase().trim())
    );
  }

  protected filter(value: WritableSignal<string>, field: HTMLInputElement | HTMLSelectElement) {
    const previous = value();
    value.set(field.value);
    const current = this.p.member()?.members.find((m) => m.player === this.open());
    if (!current || this.matches(current)) return;
    if (this.creating() || !this.stack.discardDrafts()) {
      value.set(previous);
      field.value = previous;
      return;
    }
    this.open.set(0);
    this.issueError.set('');
  }

  protected expiry(value: string) {
    return value.includes('T') && value.endsWith('Z') ? new Date(value).toLocaleString() : value;
  }
  protected reviewTab(reviews: boolean) {
    if (reviews === this.showReviews() || this.creating() || !this.stack.discardDrafts()) return;
    this.open.set(0);
    this.reviewing.set(reviews);
  }

  protected toggleArchived(field: HTMLInputElement) {
    if (!field.checked && this.open() && this.p.player(this.open())?.archived) {
      if (!this.stack.discardDrafts()) {
        field.checked = true;
        return;
      }
      this.open.set(0);
    }
    this.archived.set(field.checked);
  }

  protected permanentName(id: string) {
    return this.assignable().find((role) => role.id === id)?.name;
  }

  protected async assign(id: number, role: string, date: HTMLInputElement, guard: DraftGuard) {
    const duration = this.duration();
    const until = duration === 'date' ? Date.parse(date.value) : undefined;
    if (duration === 'date' && (!until || until <= Date.now())) {
      this.dateError.set('Choose a future date and time.');
      date.focus();
      return;
    }
    if (await this.p.send({ type: 'assign', id, role, duration, until }, 'Assignment saved')) {
      guard.saved();
      if (this.open() === id) this.open.set(0);
    }
  }

  protected async endTemporary(id: number, role: string) {
    if (
      await this.p.send({ type: 'assign', id, role, duration: 'cancel' }, 'Temporary access ended')
    )
      this.open.set(0);
  }

  protected toggle(m: MemberSummary, editor: 'role' | 'actions' | 'invite' = 'invite') {
    if (this.creating() || !this.stack.discardDrafts()) return;
    this.open.set(this.open() === m.player && this.editor() === editor ? 0 : m.player);
    this.editor.set(editor);
    this.duration.set('permanent');
    this.dateError.set('');
    this.resetInvite(m);
  }

  protected resetInvite(m: MemberSummary, edit = false) {
    this.editingPreset.set(edit);
    this.preset.set(m.presetRole ?? 'player');
    this.hasEmail.set(edit && !!m.emailBound);
    this.issueError.set('');
  }

  protected switchEditor(m: MemberSummary) {
    if (!this.creating() && this.stack.discardDrafts()) this.resetInvite(m, !this.editingPreset());
  }

  protected hide() {
    this.releaseLink?.();
    this.releaseLink = undefined;
    this.link.set('');
    this.qr.set('');
    this.copied.set(false);
    this.copyHint.set('');
  }

  protected async copy() {
    const link = this.link();
    this.copyHint.set('');
    try {
      await navigator.clipboard.writeText(link);
      if (this.link() === link) this.copied.set(true);
    } catch {
      if (this.link() !== link) return;
      this.privateLink()?.nativeElement.select();
      this.copyHint.set('Select and copy the invitation manually.');
    }
  }

  protected async saveInvite(m: MemberSummary, guard: DraftGuard, form: HTMLFormElement) {
    if (this.creating() || this.p.busy()) return;
    const id = m.player;
    const role = this.canPreset() ? this.preset() : 'player';
    if (this.editingPreset()) {
      if (!this.canPreset() || m.status !== 'invited') {
        this.issueError.set(
          'This invitation is no longer available. Close the editor and try again.',
        );
        return;
      }
      this.issueError.set('');
      const saved = await this.p.send({ type: 'editInviteRole', id, role }, 'Preset role saved');
      if (this.destroyRef.destroyed || this.open() !== id) return;
      if (saved) {
        guard.saved();
        this.open.set(0);
      } else {
        this.issueError.set(this.p.takeError('Could not save the role. Try again.'));
      }
      return;
    }
    const email = String(new FormData(form).get('email') ?? '').trim();
    if (
      m.status === 'invited' &&
      !confirm('Replace this invitation? The previous link and QR code will stop working.')
    )
      return;
    this.creating.set(true);
    this.issueError.set('');
    let key = '';
    const saved = await this.p.send(
      { type: 'invite', id, email: email || undefined, role },
      '',
      (value) => (key = value),
    );
    this.creating.set(false);
    if (this.destroyRef.destroyed || this.open() !== id) return;
    if (!saved || !key) {
      this.issueError.set(this.p.takeError('Could not create an invitation. Try again.'));
      return;
    }
    guard.saved();
    this.hasEmail.set(false);
    this.hide();
    const link = location.origin + location.pathname + '#claim/' + key;
    this.link.set(link);
    this.releaseLink = this.stack.watchDraft(
      () => this.hide(),
      'Hide this private invitation? You cannot display this link again. Copy or scan it before leaving.',
    );
    requestAnimationFrame(() => this.copyButton()?.nativeElement.focus());
    try {
      const { default: code } = await import('qrcode');
      const url = await code.toDataURL(link, { width: 240 });
      if (this.link() === link) this.qr.set(url);
    } catch {
      if (this.link() === link)
        this.copyHint.set('QR preview unavailable. Copy the invitation link instead.');
    }
  }

  protected async act(type: string, id: number) {
    const action = type === 'cancelInvite' ? 'Revoke invitation' : type;
    if (!confirm(action + ' · ' + this.p.label(id) + '?')) return;
    if (await this.p.send({ type, id }, 'Updated')) {
      this.hide();
      this.open.set(0);
    }
  }
}
