import { Component, computed, inject, input } from '@angular/core';
import { SectionMemory } from '../../navigation/section-memory.directive';
import { Pickup } from '../../pickup.service';

@Component({
  selector: 'app-player-attendance',
  imports: [SectionMemory],
  templateUrl: './player-attendance.component.html',
  styleUrl: './player-attendance.component.scss',
})
export class PlayerAttendance {
  private readonly p = inject(Pickup);
  readonly playerId = input.required<number>();
  readonly personal = input(false);
  protected readonly totals = computed(() => this.p.member()?.directory?.[this.playerId()]);
  protected readonly dates = computed(() => {
    if (this.personal() && this.playerId() === this.p.subject())
      return this.p.member()?.attendance ?? [];
    if (!this.p.can('attendance')) return undefined;
    return this.p
      .league()
      .nights.filter((n) => n.attendance.includes(this.playerId()))
      .map((n) => n.date);
  });
}
