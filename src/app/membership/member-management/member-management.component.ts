import { Component, inject, signal } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { Reviews } from '../reviews/reviews.component';
@Component({
  selector: 'app-member-management',
  imports: [Reviews],
  templateUrl: './member-management.component.html',
  styleUrl: './member-management.component.scss',
})
export class MemberManagement {
  protected readonly p = inject(Pickup);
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
  protected async act(type: string, id: number, email = '') {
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
