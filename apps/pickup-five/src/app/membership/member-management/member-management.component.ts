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
  protected readonly roles = computed(
    () => new Set(this.p.member()?.members.map((m) => m.roleName ?? 'Unassigned')),
  );
  private readonly destroyRef = inject(DestroyRef);
  private readonly copyButton = viewChild<ElementRef<HTMLButtonElement>>('copyButton');
  private readonly privateLink = viewChild<ElementRef<HTMLInputElement>>('privateLink');
  private releaseLink?: () => void;
  protected readonly creating = signal(false);
  protected readonly issueError = signal('');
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
    () =>
      this.p.settings()?.roles.filter((r) => !['owner', 'public', 'kiosk'].includes(r.id)) ?? [],
  );
  constructor() {
    this.destroyRef.onDestroy(() => this.hide());
  }

  private matches(m: MemberSummary) {
    return (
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
  protected async assign(id: number, role: string, duration: string, guard: DraftGuard) {
    if (!confirm('Change access for ' + this.p.label(id) + '?')) return;
    if (await this.p.send({ type: 'assign', id, role, duration }, 'Assignment saved'))
      guard.saved();
  }
  protected toggle(id: number) {
    if (this.creating() || !this.stack.discardDrafts()) return;
    this.open.update((current) => (current === id ? 0 : id));
    this.issueError.set('');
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

  protected async create(id: number, email: string, guard: DraftGuard, replace: boolean) {
    if (this.creating() || this.p.busy()) return;
    if (
      replace &&
      !confirm('Replace this invitation? The previous link and QR code will stop working.')
    )
      return;
    this.creating.set(true);
    this.issueError.set('');
    let key = '';
    const saved = await this.p.send(
      { type: 'invite', id, email: email.trim() || undefined },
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
    if (await this.p.send({ type, id }, 'Updated')) this.hide();
  }
}
