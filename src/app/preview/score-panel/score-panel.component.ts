import { Component, inject, signal } from '@angular/core';
import { PreviewGame } from '../preview-game';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { TEAMS } from '../preview.constants';
import type { Mode } from '../preview.types';
@Component({
  selector: 'app-score-panel',
  imports: [SportIcon],
  templateUrl: './score-panel.component.html',
  styleUrl: './score-panel.component.scss',
})
export class ScorePanel {
  protected readonly g = inject(PreviewGame);
  protected readonly teams = TEAMS;
  protected readonly pending = signal(0);
  protected readonly modes = ['Quick', 'Live', 'Advanced'] as const;
  protected readonly events = ['Miss', 'Rebound', 'Assist', 'Steal', 'Block', 'Turnover', 'Foul'];
  protected choose(id: number) {
    if (
      this.g.sheet() === 'Lineups' &&
      this.pending() &&
      this.g.teams()[0].includes(this.pending()) !== this.g.teams()[0].includes(id)
    ) {
      this.g.swap(this.pending(), id);
      this.pending.set(0);
      return;
    }
    this.pending.set(id === this.pending() ? 0 : id);
  }
  protected readonly mode = signal<Mode>(this.g.active() ? this.g.mode() : 'Quick');
  protected readonly format = signal(this.g.active() ? this.g.format() : 2);
  protected setup() {
    this.g.mode.set(this.mode());
    this.g.format.set(this.format());
    this.g.plays.set([]);
    this.g.undone.set([]);
    if (!this.g.active()) this.g.sheet.set('Lineups');
    else this.g.openScore();
  }
  protected record(value: number, label?: string) {
    const id = this.pending();
    if (!id) return;
    this.g.add(this.g.teams()[0].includes(id) ? 0 : 1, value, label, id);
  }
  protected undoFinal() {
    this.g.undo();
    this.g.openScore();
  }
}
