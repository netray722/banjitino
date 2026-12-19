import { Component, inject, computed, input, output } from '@angular/core';
import { Pickup, display } from '../../pickup.service';
import type { Player } from '../../pickup.types';
import { POSITIONS } from '../../pickup.constants';
import { availableNumbers } from '../../jersey-numbers';
import { ratings } from '../../leaders/standings';

@Component({
  selector: 'app-player-editor',
  templateUrl: './player-editor.component.html',
  styleUrl: './player-editor.component.scss',
})
export class PlayerEditor {
  protected readonly p = inject(Pickup);
  readonly player = input.required<Player>();
  readonly saved = output<void>();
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
    const file = f.get('photo') as File;
    try {
      const photo = file.size ? await this.p.upload(file) : v.photo;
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
              photo,
            },
          },
          'Profile saved',
        )
      )
        this.saved.emit();
    } catch {
      this.p.error.set('Photo upload failed. Check image and storage configuration.');
    }
  }
}
