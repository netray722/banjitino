import { Component, computed, inject, input, signal } from '@angular/core';
import type { Game } from '../../../../domain/pickup.types';
import { studioReport, type StudioReport } from '../../../../domain/scorebook/studio-report';
import { reportAnalysis } from '../../../../domain/scorebook/studio-analysis';
import { Pickup } from '../../pickup.service';
@Component({
  selector: 'app-studio-game',
  templateUrl: './studio-game.component.html',
  styleUrl: './studio-game.component.scss',
})
export class StudioGame {
  readonly game = input.required<Game>();
  protected readonly p = inject(Pickup);
  protected readonly result = computed(() =>
    this.p.studioResult()?.id === this.game().id ? this.p.studioResult() : undefined,
  );
  protected readonly upload = signal<StudioReport | null>(null);
  protected readonly issue = signal('');
  protected readonly player = signal(0);
  protected readonly team = signal('');
  protected readonly kind = signal('');
  protected readonly sequence = signal(0);
  protected readonly zone = signal('');
  protected readonly visiblePlays = computed(() => {
    const plays = this.analysis()?.timeline ?? [];
    return this.zone()
      ? plays.filter((p) => p.kind === 'shot' && (p.details?.zone ?? 'unknown') === this.zone())
      : plays;
  });
  protected readonly dimensions = [
    'zone',
    'movement',
    'dribbles',
    'action',
    'pressure',
    'technique',
    'screen',
    'phase',
    'spacing',
    'contest',
    'recovery',
    'defender',
  ] as const;
  protected readonly dimension = signal<(typeof this.dimensions)[number]>('zone');
  protected readonly report = computed(() =>
    this.result()?.lines ? undefined : this.result()?.report,
  );
  protected readonly types = computed(() =>
    Array.from(new Set(this.report()?.plays.map((p) => p.kind))),
  );
  protected readonly analysis = computed(() => {
    const r = this.report();
    return r
      ? reportAnalysis(
          r,
          this.player(),
          this.team(),
          this.kind(),
          this.dimension(),
          this.sequence(),
        )
      : null;
  });
  protected readonly ids = computed(() => Object.keys(this.result()?.lines ?? {}).map(Number));
  protected clock(s: number) {
    return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  }
  protected async preview(file?: File) {
    this.upload.set(null);
    this.issue.set('');
    if (!file) return;
    try {
      if (file.size > 800000) throw Error();
      const report = studioReport.parse(JSON.parse(await file.text()));
      if (await this.p.send({ type: 'studioPreview', id: this.game().id, report }))
        this.upload.set(report);
    } catch {
      this.issue.set('Choose a reviewed Pickup Five game JSON with confirmed player IDs.');
    }
  }
  protected async versions() {
    this.upload.set(null);
    this.issue.set('');
    await this.p.send({ type: 'studioVersions', id: this.game().id });
  }
  protected async restorePreview(sourceRevision: number) {
    this.upload.set(null);
    if (await this.p.send({ type: 'studioPreview', id: this.game().id, sourceRevision })) {
      this.upload.set(this.result()?.report ?? null);
    }
  }
  protected savedAt(ms: number) {
    return new Date(ms).toLocaleString();
  }
  protected async read() {
    this.upload.set(null);
    this.issue.set('');
    this.player.set(0);
    this.kind.set('');
    this.team.set('');
    this.sequence.set(0);
    this.zone.set('');
    await this.p.send({ type: 'studioRead', id: this.game().id });
  }
  protected async save() {
    const r = this.result(),
      report = this.upload();
    if (!r || r.identical || !report || !r.lines) return;
    if (
      await this.p.send({
        type: 'studioSave',
        id: r.id,
        report,
        decision: r.hasDraft || r.hasPublished ? 'replaceDraft' : 'createDraft',
      })
    ) {
      await this.read();
      if (JSON.stringify(this.report()) !== JSON.stringify(report))
        this.issue.set('The draft could not be verified. Reload before retrying.');
    }
  }
}
