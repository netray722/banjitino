import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { SIDES } from '../../../../domain/pickup.constants';
import type { Sheet } from '../../../../domain/pickup.types';
import { changePlayer } from '../roster';

@Component({
  selector: 'app-roster-editor',
  templateUrl: './roster-editor.component.html',
  styleUrl: './roster-editor.component.scss',
})
export class RosterEditor {
  protected readonly p = inject(Pickup);
  readonly sheet = input.required<Sheet>();
  readonly changed = output<Sheet>();
  protected readonly roster = computed(() => this.sheet().roster!);
  protected readonly sides = SIDES;
  protected readonly groups = ['starters', 'subs'] as const;
  protected readonly side = signal(0);
  protected readonly group = signal<'starters' | 'subs'>('starters');
  protected readonly replacing = signal(0);
  protected readonly search = signal('');
  protected readonly options = computed(() => {
    const roster = this.roster();
    const used = new Set([...roster.starters.flat(), ...roster.subs.flat()]);
    const query = this.search().trim().toLowerCase();
    return this.p
      .league()
      .players.filter(
        (v) => !used.has(v.id) && (this.p.label(v.id) + ' ' + v.name).toLowerCase().includes(query),
      );
  });
  protected pick(side: number, group: 'starters' | 'subs', old = 0) {
    this.side.set(side);
    this.group.set(group);
    this.replacing.set(old);
    this.search.set('');
  }
  protected select(id: number) {
    const old = this.replacing();
    if (
      old &&
      !confirm(
        'Replace ' +
          this.p.name(old) +
          ' with ' +
          this.p.name(id) +
          ' and transfer all stats and plays?',
      )
    )
      return;
    this.change(old, id, this.side(), this.group());
  }
  protected change(old: number, id: number, side: number, group: 'starters' | 'subs') {
    if (
      !id &&
      !confirm(
        'Remove ' +
          this.p.name(old) +
          ' and discard their individual stats? Linked plays will need review. To transfer stats, cancel and choose Replace.',
      )
    )
      return;
    const next = changePlayer(this.sheet(), old, id, side, group);
    this.changed.emit(next);
    this.pick(side, group);
  }
  protected async create() {
    const name = this.search().trim();
    if (
      name &&
      (await this.p.send({ type: 'register', player: { name, positions: [] } }, 'Player created'))
    ) {
      this.select(this.p.league().serial);
    }
  }
}
