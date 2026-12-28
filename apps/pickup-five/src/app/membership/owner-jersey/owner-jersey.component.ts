import { Component, computed, inject, output } from '@angular/core';
import { availableNumbers } from '../../../../domain/jersey-numbers';
import { DraftGuard } from '../../navigation/draft-guard.directive';
import { Pickup } from '../../pickup.service';

@Component({
  imports: [DraftGuard],
  selector: 'app-owner-jersey',
  styleUrl: './owner-jersey.component.scss',
  templateUrl: './owner-jersey.component.html',
})
export class OwnerJersey {
  protected readonly p = inject(Pickup);
  readonly closed = output<void>();
  protected readonly player = computed(() => this.p.player(this.p.subject() ?? 0));
  protected readonly numbers = computed(() =>
    availableNumbers(this.p.activePlayers(), this.p.subject()),
  );

  protected async save(jersey: number, draft: DraftGuard) {
    if (await this.p.send({ type: 'setOwnJersey', jersey }, 'Jersey number saved')) {
      draft.saved();
      this.closed.emit();
    }
  }
}
