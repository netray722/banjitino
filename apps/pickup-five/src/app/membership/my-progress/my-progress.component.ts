import { SectionMemory } from '../../navigation/section-memory.directive';
import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { PlayerFace } from '../../player-face/player-face.component';
import { ProgressChart } from '../progress-chart/progress-chart.component';
import { Component, computed, inject, signal, input } from '@angular/core';
import { Pickup, display } from '../../pickup.service';
import { KEYS, LABELS, SIDES } from '../../../../domain/pickup.constants';
import { Reviews } from '../reviews/reviews.component';
import type { Key } from '../../../../domain/pickup.types';
@Component({
  selector: 'app-my-progress',
  imports: [SectionMemory, ChoiceSegments, ProgressChart, PlayerFace, Reviews],
  templateUrl: './my-progress.component.html',
  styleUrl: './my-progress.component.scss',
})
export class MyProgress {
  protected readonly p = inject(Pickup);
  readonly other = input(false);
  readonly history = input(false);
  protected readonly sides = SIDES;
  protected readonly keys = KEYS;
  protected readonly labels = LABELS;
  protected readonly display = display;
  protected readonly section = signal(this.p.section() ? 'Game Log' : 'Overview');
  protected readonly games = computed(() =>
    this.other() ? this.p.reviewedGames() : (this.p.member()?.games ?? []),
  );
  protected readonly shooting = computed(() => {
    const shots = this.games().filter((g) => g.published && g.stats.fga && g.stats.fgm != null);
    const attempts = shots.reduce((sum, g) => sum + g.stats.fga!, 0);
    return attempts ? shots.reduce((sum, g) => sum + g.stats.fgm!, 0) / attempts : undefined;
  });
  protected readonly attendance = computed(() =>
    this.other()
      ? this.p
          .league()
          .nights.filter((n) => n.attendance.includes(this.p.focusPlayer()))
          .map((n) => n.date)
      : this.p.member()?.attendance,
  );
  protected readonly mine = signal(false);
  protected readonly nightFilter = signal(-1);
  protected readonly seasonNames = computed(
    () => new Map(this.p.league().seasons.map((s) => [s.id, s.name])),
  );
  protected readonly byGame = computed(() => new Map(this.games().map((g) => [g.id, g])));
  protected readonly lists = computed(() => [
    { name: 'Chemistry', entries: this.p.member()?.chemistry },
    { name: 'Rivals', entries: this.p.member()?.rivals },
  ]);
  protected readonly nights = computed(() =>
    this.p
      .league()
      .nights.filter((n) => this.nightFilter() === -1 || n.season === this.nightFilter())
      .map((n) => ({
        ...n,
        games: n.games
          .map((g, i) => ({ ...g, number: i + 1 }))
          .filter((g) => !this.mine() || this.byGame().has(g.id)),
      }))
      .filter((n) => n.games.length)
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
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
  protected readonly wins = computed(() => this.games().filter((g) => g.won).length);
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
  protected request(game: number, stat: string, value: string, explanation: string) {
    void this.p.send(
      { type: 'requestStat', game, stat: stat as Key, value: Number(value), explanation },
      'Request submitted',
    );
  }
}
