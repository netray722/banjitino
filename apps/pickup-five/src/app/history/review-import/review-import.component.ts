import { Component, computed, inject, input, output, signal } from '@angular/core';
import { reviewFile, type ReviewFile } from '../../../../domain/history/review-file';
import { reviewDrafts } from '../../../../domain/history/review-drafts';
import type { Game, Night } from '../../../../domain/pickup.types';
import { Pickup } from '../../pickup.service';
import { EVENTS } from '../../scorebook/scorebook.constants';

@Component({
  selector: 'app-review-import',
  styleUrl: './review-import.component.scss',
  templateUrl: './review-import.component.html',
})
export class ReviewImport {
  private readonly p = inject(Pickup);
  readonly night = input.required<Night>();
  readonly edit = output<number>();
  protected readonly open = signal(true);
  protected readonly error = signal('');
  protected readonly busy = this.p.busy;
  protected readonly events = EVENTS;
  protected readonly selected = signal<number[]>([]);
  protected readonly rows = signal<ReturnType<typeof reviewDrafts>>([]);
  private readonly snapshot = computed(() =>
    JSON.stringify([this.night(), this.p.league().players.map((p) => [p.id, p.name])]),
  );
  private baseline = '';
  private file?: ReviewFile;
  private read = 0;

  protected reset(open: boolean) {
    ++this.read;
    this.open.set(open);
    this.error.set('');
    this.file = undefined;
    this.rows.set([]);
    this.selected.set([]);
  }

  protected allowed(game: Game) {
    return !game.published && !game.sharedBox && this.p.canRecord(game);
  }

  protected async preview(input: HTMLInputElement) {
    const file = input.files?.[0];
    this.reset(true);
    if (!file) return;
    const read = this.read;
    try {
      if (file.size > 2 * 1024 * 1024)
        throw Error('Choose a review file under 2 MB. Export fewer games at a time.');
      const raw = await file.text();
      if (read !== this.read) return;
      const result = reviewFile.safeParse(JSON.parse(raw.replace(/^\uFEFF/, '')));
      if (!result.success) {
        const issue = result.error.issues[0];
        throw Error(
          'Expected pickup-five-review-v1. Check ' +
            (issue.path.join('.') || 'the file') +
            ' · ' +
            issue.message,
        );
      }
      const rows = reviewDrafts(this.night(), this.p.league().players, result.data);
      this.file = result.data;
      this.baseline = this.snapshot();
      this.rows.set(rows);
      this.selected.set(
        rows.filter((r) => !r.game.draft && this.allowed(r.game)).map((r) => r.game.id),
      );
    } catch (e) {
      if (read === this.read) {
        input.value = '';
        this.error.set(
          e instanceof SyntaxError ? 'Choose a valid JSON review file.' : (e as Error).message,
        );
      }
    }
  }

  protected toggle(id: number) {
    this.selected.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  protected async save() {
    const chosen = this.rows().filter((r) => this.selected().includes(r.game.id));
    if (!this.file || !chosen.length || this.busy()) return;
    if (this.baseline !== this.snapshot() || chosen.some((r) => !this.allowed(r.game))) {
      this.reset(true);
      this.error.set('The night, roster or permissions changed. Choose the file again.');
      return;
    }
    const replacing = chosen.filter((r) => r.game.draft).map((r) => r.entry.number);
    if (
      replacing.length &&
      !confirm(
        'Replace existing drafts for game numbers ' +
          replacing.join(', ') +
          '? This discards their saved edits.',
      )
    )
      return;
    const ok = await this.p.send(
      {
        type: 'importDrafts',
        id: this.night().id,
        file: { ...this.file, games: chosen.map((r) => r.entry) },
        targets: chosen.map((r) => ({ id: r.game.id, replace: !!r.game.draft })),
      },
      chosen.length === 1
        ? 'Play-by-play draft saved'
        : chosen.length + ' play-by-play drafts saved',
    );
    if (ok) {
      this.reset(false);
      if (chosen.length === 1) this.edit.emit(chosen[0].game.id);
    }
  }
}
