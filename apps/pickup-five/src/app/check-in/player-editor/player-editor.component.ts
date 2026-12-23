import { Component, inject, computed, input, output } from '@angular/core';
import { DraftGuard } from '../../navigation/draft-guard.directive';
import { Pickup, display } from '../../pickup.service';
import type { Player } from '../../../../domain/pickup.types';
import { POSITIONS } from '../../../../domain/pickup.constants';
import { availableNumbers } from '../../../../domain/jersey-numbers';
import { ratings } from '../../../../domain/leaders/standings';

@Component({
  selector: 'app-player-editor',
  imports: [DraftGuard],
  templateUrl: './player-editor.component.html',
  styleUrl: './player-editor.component.scss',
})
export class PlayerEditor {
  protected readonly p = inject(Pickup);
  readonly player = input.required<Player>();
  readonly saved = output<void>();
  readonly discarded = output<void>();
  protected readonly positions = POSITIONS;
  protected readonly numbers = computed(() =>
    availableNumbers(this.p.activePlayers(), this.player().id),
  );
  protected readonly ability = computed(() =>
    display(ratings(this.p.league())[this.player().id]?.ability),
  );
  protected async save(el: HTMLFormElement) {
    const v = this.player();
    const f = new FormData(el);

    if (
      await this.p.send(
        {
          type: 'profile',
          id: v.id,
          player: {
            name: f.get('name'),
            nickname: f.get('nickname'),
            positions: f.getAll('pos'),
            rating: Number(f.get('rating')) || undefined,
            jersey: Number(f.get('jersey')),
          },
        },
        'Profile saved',
      )
    )
      this.saved.emit();
  }
}
