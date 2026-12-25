import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { FreeThrows } from '../../court/free-throws/free-throws.component';
import { Component, computed, inject, input, signal, viewChild, ElementRef } from '@angular/core';
import { Pickup, readScore } from '../../pickup.service';
import { BLANK, SIDES } from '../../../../domain/pickup.constants';
import type {
  Command,
  Game,
  Night,
  Season,
  Sheet,
  TrashItem,
} from '../../../../domain/pickup.types';
import { RosterEditor } from '../../scorebook/roster-editor/roster-editor.component';
import { parentItem, trashLabel, trashId } from '../../../../domain/history/history-records';

@Component({
  imports: [ChoiceSegments, FreeThrows, RosterEditor],
  selector: 'app-history-controls',
  styleUrl: './history-controls.component.scss',
  templateUrl: './history-controls.component.html',
})
export class HistoryControls {
  protected readonly p = inject(Pickup);
  readonly season = input<Season>();
  readonly night = input<Night>();
  readonly game = input<Game>();
  protected readonly form = signal('');
  private readonly menu = viewChild.required<ElementRef<HTMLDialogElement>>('menu');
  protected readonly title = computed(() =>
    this.game() ? 'Game ' + (this.position() + 1) : (this.night()?.name ?? 'History'),
  );
  protected readonly dragged = signal<Game | undefined>(undefined);
  protected readonly destination = signal(0);
  protected readonly sides = SIDES;
  protected readonly sheet = signal<Sheet>(this.emptySheet());
  protected readonly seasons = computed(() => this.p.league().seasons);
  protected readonly nights = computed(() => this.p.league().nights.filter((n) => n.closed));
  protected readonly trash = computed(() => this.p.league().trash ?? []);
  protected readonly children = computed(() =>
    this.nights().filter((n) => n.season === this.season()?.id),
  );
  protected readonly position = computed(
    () => this.night()?.games.findIndex((g) => g.id === this.game()?.id) ?? -1,
  );
  protected readonly trashLabel = trashLabel;
  protected readonly trashId = trashId;

  private emptySheet(): Sheet {
    return { ...BLANK, roster: { starters: [[], []], subs: [[], []] } };
  }
  protected open() {
    this.form.set('menu');
    this.menu().nativeElement.showModal();
  }
  protected reorder(game: Game, index: number) {
    const night = this.night();
    if (!night?.closed || night.games[index] === game) return;
    void this.save({ type: 'editGame', id: game.id, name: game.name, night: night.id, index });
  }
  protected async correct(game: Game, winner: string, a: string, b: string) {
    if (
      confirm('Update the official result? Published stats return to draft for review.') &&
      (await this.p.send(
        { type: 'result', id: game.id, winner: +winner, score: readScore(a, b) },
        'Updated',
      ))
    ) {
      this.menu().nativeElement.close();
    }
  }
  protected toggle(action: string) {
    if (action === 'game') this.sheet.set(this.emptySheet());
    this.destination.set(this.night()?.id ?? 0);
    this.form.set(action);
  }
  protected async save(command: Command) {
    const menu = this.menu().nativeElement;
    if (!(await this.p.send(command, 'History updated'))) return;
    menu.close();
    const league = this.p.league();
    switch (command.type) {
      case 'pastSeason':
        this.p.feed.reset(league.serial);
        break;
      case 'night':
        this.p.showNight(league.serial);
        break;
      case 'editNight':
        this.p.showNight(Number(command['id']));
        break;
      case 'editGame':
        if (Number(command['night']) !== this.night()?.id)
          this.p.showNight(Number(command['night']));
        break;
      case 'restoreHistory': {
        const id = command['id'];
        const night = league.nights.find((n) => n.id === id || n.games.some((g) => g.id === id));
        if (night) this.p.showNight(night.id);
        else if (league.seasons.some((s) => s.id === id)) {
          this.p.feed.reset(Number(id));
        }
        break;
      }
    }
    this.form.set('');
  }
  protected submit(node: HTMLFormElement) {
    const data = new FormData(node);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const name = value('name'),
      date = value('date'),
      start = value('start'),
      end = value('end') || undefined;
    const n = this.night(),
      s = this.season(),
      g = this.game();
    switch (this.form()) {
      case 'season':
        return this.save({ type: 'pastSeason', name, start, end });
      case 'editSeason':
        return this.save({ type: 'editSeason', id: s!.id, name, start, end });
      case 'night':
        return this.save({
          type: 'night',
          season: Number(value('season')),
          name,
          date,
          free: data.has('free'),
          historical: true,
        });
      case 'editNight':
        return this.save({
          type: 'editNight',
          id: n!.id,
          season: Number(value('season') || n!.season),
          name,
          date: date || n!.date,
        });
      case 'editGame': {
        const night = Number(value('night') || n!.id);
        return this.save({
          type: 'editGame',
          id: g!.id,
          night,
          name: name || undefined,
          index: night === n!.id ? Number(value('index') || this.position() + 1) - 1 : undefined,
        });
      }
      case 'game': {
        const roster = this.sheet().roster!;
        if (roster.starters.some((t) => !t.length)) {
          this.p.error.set('Add at least one starter per team.');
          return;
        }
        return this.save({
          type: 'backfill',
          id: n!.id,
          name: name || undefined,
          teams: roster.starters,
          subs: roster.subs,
          winner: Number(value('winner')),
          score: readScore(value('White'), value('Black')),
        });
      }
      default:
        return;
    }
  }
  protected remove() {
    const n = this.night(),
      g = this.game(),
      s = this.season()!;
    const games = g
      ? [g]
      : this.form() === 'editNight'
        ? n!.games
        : this.children().flatMap((v) => v.games);
    const id = g?.id ?? (this.form() === 'editNight' ? n!.id : s.id);
    const title = g
      ? 'Game ' + (this.position() + 1) + ' ' + (g.name ?? '')
      : id === s?.id
        ? s.name + ' and ' + this.children().length + ' nights'
        : n!.name;
    if (
      confirm(
        'Move ' +
          title +
          ' to Trash? This includes ' +
          games.length +
          ' game(s), ' +
          games.filter((v) => v.published).length +
          ' published stat sheet(s) and ' +
          games.filter((v) => v.draft).length +
          ' draft(s).',
      )
    ) {
      void this.save({ type: 'removeHistory', id });
    }
  }
  protected recover(item: TrashItem) {
    const parents: string[] = [];
    let parent = parentItem(this.trash(), item);
    while (parent) {
      parents.push(trashLabel(parent));
      parent = parentItem(this.trash(), parent);
    }
    if (!parents.length || confirm('Also restore the parent records? ' + parents.join(' / '))) {
      void this.save({ type: 'restoreHistory', id: trashId(item) });
    }
  }
  protected purge(item: TrashItem) {
    if (
      confirm(
        'Permanently delete ' +
          trashLabel(item) +
          ' and all included stats? This cannot be undone.',
      )
    ) {
      void this.save({ type: 'purgeHistory', id: trashId(item) });
    }
  }
}
