import { Component, computed, inject, signal } from '@angular/core';
import { PreviewGame } from '../preview-game';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { PlayerFace } from '../player-face/player-face.component';
@Component({
  selector: 'app-player-card',
  imports: [SportIcon, PlayerFace],
  templateUrl: './player-card.component.html',
  styleUrl: './player-card.component.scss',
})
export class PlayerCard {
  protected readonly g = inject(PreviewGame);
  protected readonly p = computed(() => this.g.person(this.g.profile()));
  protected readonly period = signal('Season');
  protected readonly rank = computed(
    () => this.g.ranked().findIndex((v) => v.id === this.p().id) + 1,
  );
  protected readonly trend = computed(() =>
    Array.from({ length: 10 }, (_, i) => ({
      points: Math.max(0, Math.floor(this.p().points) + ((i * 7 + this.p().id) % 9) - 4),
      won: (i * 3 + this.p().id) % 8 < 5,
    })),
  );
  protected readonly stats = computed(() => {
    const p = this.p(),
      tonight = this.period() === 'Tonight',
      career = this.period() === 'Career';
    const known = p.points > 0 && (!tonight || p.gp > 0);
    const offset = tonight ? 1 : career ? -0.5 : 0;
    const avg = (v: number) => (known ? (v + offset).toFixed(1) : '—');
    return [
      ['PPG', avg(p.points)],
      ['RPG', avg(p.rebounds)],
      ['APG', avg(p.assists)],
      [
        'Win rate',
        known
          ? (tonight
              ? Math.round((100 * Math.ceil(p.gp / 2)) / p.gp)
              : p.wins + (career ? -4 : 0)) + '%'
          : '—',
      ],
      ['Games', tonight ? p.gp : known ? (career ? 64 : 24) + p.id : 0],
      ['FG%', known ? p.percentage + offset * 4 + '%' : '—'],
    ];
  });
}
