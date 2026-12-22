import { DraftGuard } from '../../navigation/draft-guard.directive';
import { BackStack } from '../../navigation/back-stack';
import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { Component, computed, inject, signal } from '@angular/core';
import { Pickup } from '../../pickup.service';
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
  protected readonly members = computed(() =>
    (this.p.member()?.members ?? []).filter(
      (m) =>
        m.player === this.open() ||
        ((!this.status() || m.status === this.status()) &&
          (!this.role() || (m.roleName ?? 'Unassigned') === this.role()) &&
          (this.p.label(m.player) + ' ' + this.p.player(m.player)?.name)
            .toLowerCase()
            .includes(this.query().toLowerCase().trim())),
    ),
  );
  protected readonly assignable = computed(
    () =>
      this.p.settings()?.roles.filter((r) => !['owner', 'public', 'kiosk'].includes(r.id)) ?? [],
  );
  protected expiry(value: string) {
    return value.includes('T') && value.endsWith('Z') ? new Date(value).toLocaleString() : value;
  }
  protected async assign(id: number, role: string, duration: string, guard: DraftGuard) {
    if (!confirm('Change access for ' + this.p.label(id) + '?')) return;
    if (await this.p.send({ type: 'assign', id, role, duration }, 'Assignment saved'))
      guard.saved();
  }
  protected toggle(id: number) {
    if (!this.stack.discardDrafts()) return;
    this.open.update((current) => (current === id ? 0 : id));
    this.link.set('');
    this.qr.set('');
  }
  protected readonly link = signal('');
  protected readonly qr = signal('');
  protected readonly invited = signal(0);
  protected readonly copied = signal(false);
  protected async copy() {
    try {
      await navigator.clipboard.writeText(this.link());
      this.copied.set(true);
    } catch {
      this.p.error.set('Select and copy the invitation manually.');
    }
  }
  protected async act(type: string, id: number, email = '', guard?: DraftGuard) {
    if (type !== 'invite' && !confirm(type + ' · ' + this.p.label(id) + '?')) return;

    this.link.set('');
    this.qr.set('');
    this.copied.set(false);
    if (
      (await this.p.send({ type, id, email: email.trim() || undefined }, 'Updated', (key) => {
        this.invited.set(id);
        this.link.set(location.origin + location.pathname + '#claim/' + key);
      })) &&
      this.link()
    ) {
      guard?.saved();
      const link = this.link();
      try {
        const { default: code } = await import('qrcode');
        const url = await code.toDataURL(link, { width: 240 });
        if (this.link() === link) this.qr.set(url);
      } catch {
        this.p.error.set('QR preview unavailable. Copy the invitation link instead.');
      }
    }
  }
}
