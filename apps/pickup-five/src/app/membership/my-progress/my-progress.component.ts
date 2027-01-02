import { SectionMemory } from '../../navigation/section-memory.directive';
import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { PlayerCard } from '../../player-card/player-card.component';
import { PlayerAttendance } from '../player-attendance/player-attendance.component';
import { PlayerMatchups } from '../player-matchups/player-matchups.component';
import { ProgressChart } from '../progress-chart/progress-chart.component';
import { Component, computed, inject, signal, input } from '@angular/core';
import { Pickup, display } from '../../pickup.service';
import { KEYS, LABELS } from '../../../../domain/pickup.constants';
import { Reviews } from '../reviews/reviews.component';
import type { Key, Player } from '../../../../domain/pickup.types';
@Component({
  selector: 'app-my-progress',
  imports: [
    SectionMemory,
    ChoiceSegments,
    ProgressChart,
    PlayerCard,
    PlayerAttendance,
    PlayerMatchups,
    Reviews,
  ],
  templateUrl: './my-progress.component.html',
  styleUrl: './my-progress.component.scss',
})
export class MyProgress {
  protected readonly p = inject(Pickup);
  readonly other = input(false);
  readonly overviewPlayer = input<Player>();
  readonly logPeriod = input<{ night?: number; season?: number; label: string }>();
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly display = display;
  protected readonly linkedGame = computed(() =>
    this.p.section() && this.p.page() === 'progress' ? this.p.section() : undefined,
  );
  protected readonly section = signal(this.linkedGame() ? 'Game Log' : 'Overview');
  protected readonly games = computed(() =>
    this.other() ? this.p.reviewedGames() : (this.p.member()?.games ?? []),
  );
  protected readonly logGames = computed(() => {
    const period = this.logPeriod();
    if (!period) return this.games();
    return this.games().filter((game) =>
      period.night ? game.night === period.night : game.season === period.season,
    );
  });
  protected readonly insights = computed(() => {
    const games = this.games(),
      dates = new Set(this.p.member()?.attendance ?? []);
    const nights = this.p
      .league()
      .nights.filter((n) => n.games.length)
      .sort((a, b) => b.date.localeCompare(a.date));
    const messages: string[] = [];
    let streak = 0;
    for (const n of nights) {
      if (!dates.has(n.date)) break;
      streak++;
    }
    if (streak >= 2) messages.push('You attended the last ' + streak + ' league nights.');
    const assists = games.reduce((a, g) => a + (g.stats.ast ?? 0), 0);
    if (assists >= 10)
      messages.push('Career milestone · ' + Math.floor(assists / 10) * 10 + ' assists reached.');
    for (const k of ['ast', 'tov'] as const) {
      const means = nights.flatMap((n) => {
        const samples = games.filter((g) => g.night === n.id && g.stats[k] != null);
        return samples.length
          ? [samples.reduce((a, g) => a + g.stats[k]!, 0) / samples.length]
          : [];
      });
      if (means.length < 6) continue;
      const diff = (means[0] + means[1] + means[2] - means[3] - means[4] - means[5]) / 3;
      if (Math.abs(diff) >= 0.1)
        messages.push(
          display(Math.abs(diff)) +
            ' ' +
            (diff > 0 ? 'more ' : 'fewer ') +
            (k === 'ast' ? 'assists' : 'turnovers') +
            ' per game over your last three recorded nights compared with the previous three.',
        );
    }
    return messages;
  });
  protected readonly metrics = computed(() =>
    (this.section() === 'Personal Bests' ? KEYS : (['pts', 'reb', 'ast'] as const)).map((key) => {
      const values = this.games()
        .map((g) => g.stats[key])
        .filter((v) => v != null);
      const mean = (a: number[]) =>
        a.length ? a.reduce((sum, n) => sum + n, 0) / a.length : undefined;
      return {
        key,
        average: mean(values),
        best: values.length ? Math.max(...values) : undefined,
        count: values.length,
      };
    }),
  );
  protected saveCorrection(game: number, form: HTMLFormElement) {
    const fields = new FormData(form);
    const stat = fields.get('stat') as Key;
    const value = Number(fields.get('value'));
    const explanation = fields.get('explanation') ?? undefined;
    void this.p.send(
      { type: 'requestStat', game, stat, value, explanation },
      this.p.owner() ? 'Correction saved' : 'Request submitted',
    );
  }
}
