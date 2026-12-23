import { Component, computed, input } from '@angular/core';
import { LABELS } from '../../../../domain/pickup.constants';
import { display } from '../../pickup.service';
import type { Key, Lines, Score } from '../../../../domain/pickup.types';
import { teamStatistics } from './team-statistics';

@Component({
  selector: 'tfoot[appTeamTotal]',
  styleUrl: './team-total.component.scss',
  templateUrl: './team-total.component.html',
})
export class TeamTotal {
  readonly team = input.required<number[]>();
  readonly lines = input.required<Lines>();
  readonly keys = input.required<Key[]>();
  readonly score = input<Score>();
  readonly side = input.required<number>();
  readonly compact = input(false);

  protected readonly labels = LABELS;
  protected readonly display = display;
  protected readonly stats = computed(() =>
    teamStatistics(this.team().map((id) => this.lines()[id])),
  );
  protected readonly margin = computed(() => {
    const score = this.score();
    if (!score) return '—';
    const diff = score[this.side()] - score[1 - this.side()];
    return diff > 0 ? '+' + diff : String(diff);
  });
}
