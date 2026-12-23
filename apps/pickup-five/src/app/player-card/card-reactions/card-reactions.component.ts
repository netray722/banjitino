import { Component, input, inject, signal } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { REACTIONS } from '../../../../domain/player-face/card';
@Component({
  selector: 'pf-card-reactions',
  templateUrl: './card-reactions.component.html',
  styleUrl: './card-reactions.component.scss',
})
export class CardReactions {
  readonly recipient = input.required<number>();
  protected readonly p = inject(Pickup);
  protected readonly kinds = REACTIONS;
  protected readonly sent = signal(0);
  protected async react(kind: string) {
    const recipient = this.recipient();
    if (await this.p.send({ type: 'cardReaction', recipient, kind }, 'Reaction sent'))
      this.sent.set(recipient);
  }
}
