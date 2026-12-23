import type { ChangeRequest } from '../../../../domain/membership/membership.types';
import { Component, computed, inject, input } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { LABELS } from '../../../../domain/pickup.constants';
@Component({
  selector: 'app-reviews',
  templateUrl: './reviews.component.html',
  styleUrl: './reviews.component.scss',
})
export class Reviews {
  protected readonly p = inject(Pickup);
  readonly queue = input<ChangeRequest[]>();
  protected readonly manage = computed(() => !!this.queue());
  protected readonly labels = LABELS;
  protected readonly items = computed(
    () =>
      this.queue() ?? this.p.member()?.requests.filter((r) => r.player === this.p.subject()) ?? [],
  );
  protected review(id: number, approve: boolean, reason: string) {
    if (!reason.trim()) {
      this.p.error.set('Enter a review reason.');
      return;
    }
    void this.p.send({ type: 'reviewRequest', id, approve, reason }, 'Review saved');
  }
}
