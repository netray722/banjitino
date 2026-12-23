import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { BackStack } from '../navigation/back-stack';
import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  computed,
  signal,
  input,
  output,
  viewChild,
  ElementRef,
} from '@angular/core';
import { Pickup, display, readScore } from '../pickup.service';

import { KEYS, CORE, LABELS, SIDES, BLANK } from '../../../domain/pickup.constants';
import { ACTIONS, SHORTCUTS, EVENTS } from './scorebook.constants';
import type { Game, Sheet, Play, Night, Key } from '../../../domain/pickup.types';
import { TeamTotal } from './team-total/team-total.component';
import { RosterEditor } from './roster-editor/roster-editor.component';
import { initialRoster, preview } from './roster';
import { lineup, shooting, validateLine, completeCounts } from '../../../domain/scorebook/box-score';
@Component({
  selector: 'app-scorebook',
  imports: [SectionMemory, ChoiceSegments, SportIcon, RosterEditor, TeamTotal],
  templateUrl: './scorebook.component.html',
  styleUrl: './scorebook.component.scss',
  host: { '(window:keydown)': 'key($event)' },
})
export class Scorebook implements OnInit {
  protected readonly p = inject(Pickup);
  protected readonly display = display;

  readonly game = input.required<Game>();
  readonly night = input.required<Night>();
  readonly close = output<void>();
  protected readonly sheet = signal<Sheet>(structuredClone(BLANK));
  protected readonly free = computed(() => this.game().free ?? this.night().free);
  private readonly review = computed(() => preview(this.game(), this.sheet(), this.free()));
  protected readonly result = computed(() => this.review().result);
  protected readonly issues = computed(() => this.review().issues);
  protected readonly incomplete = computed(() =>
    this.sheet().roster?.starters.some((t) => !t.length),
  );
  protected readonly starters = computed(
    () => this.sheet().roster?.starters ?? this.game().roster?.starters ?? this.game().teams,
  );
  protected readonly events = computed(() => this.sheet().events);
  protected readonly timeline = computed(() => {
    const issues = this.issues();
    const scores = this.result().timeline;
    let valid = 0;
    return this.events()
      .map((event, index) => ({
        index,
        event,
        warning: issues.has(index),
        status: issues.get(index) ?? scores[valid++].join('–'),
      }))
      .reverse();
  });
  protected readonly cursor = signal(-1);
  protected readonly index = computed(() =>
    this.cursor() < 0 ? this.events().length : this.cursor(),
  );
  protected readonly active = computed(() =>
    lineup(
      this.starters(),
      this.events()
        .slice(0, this.index())
        .filter((_, i) => !this.issues().has(i)),
    ),
  );
  protected readonly edit = signal(false);
  protected readonly existing = computed(() =>
    this.edit() ? this.events()[this.index()] : undefined,
  );
  protected readonly player = signal(0);
  protected readonly picked = computed(() =>
    this.active().flat().includes(this.player()) ? this.player() : this.active().flat()[0],
  );
  protected readonly side = computed(() => (this.active()[0].includes(this.picked()) ? 0 : 1));
  protected readonly mates = computed(() =>
    this.active()[this.side()].filter((id) => id !== this.picked() && id > 0),
  );
  protected readonly opponents = computed(() =>
    this.active()[1 - this.side()].filter((id) => id > 0),
  );
  protected readonly action = signal('Made shot');
  protected readonly foul = signal('Non-shooting');
  protected readonly shooting = computed(
    () => this.action() === 'Foul' && ['Shooting miss', 'And-one'].includes(this.foul()),
  );
  protected readonly mode = signal('Play-by-play');
  protected readonly single = signal(0);
  protected readonly percentages = shooting;
  protected readonly labels = LABELS;
  protected readonly sides = SIDES;
  protected readonly allActions = ACTIONS;
  protected readonly titles = EVENTS;
  protected readonly shortcuts = Object.entries(SHORTCUTS);
  protected readonly keys = computed(() =>
    KEYS.filter((k) => k !== 'pm' && (this.free() || !['ftm', 'fta'].includes(k))),
  );
  protected readonly reportKeys = computed<Key[]>(() => [...this.keys(), 'pm']);
  protected readonly discrepancy = viewChild.required<ElementRef<HTMLDialogElement>>('discrepancy');
  protected readonly invalidLines = computed(() => {
    const errors = new Map<number, string>();
    for (const [id, line] of Object.entries(this.result().lines)) {
      const totals = this.sheet().totals[+id];
      try {
        validateLine(line);
        if (totals?.pts != null && totals.pts !== line.pts)
          errors.set(+id, 'Points disagree with shooting.');
        if (totals?.reb != null && totals.reb !== line.reb)
          errors.set(+id, 'Rebounds disagree with splits.');
      } catch (e) {
        errors.set(+id, (e as Error).message);
      }
    }
    return errors;
  });
  private readonly missing = computed(() =>
    Object.values(this.result().lines).some((line) => CORE.some((k) => line[k] == null)),
  );
  protected readonly changed = signal(false);
  private readonly undoStack: Sheet[] = [];
  private baseline = '';
  protected readonly stale = computed(() => this.baseline !== JSON.stringify(this.game()));
  private readonly stack = inject(BackStack);
  private readonly destroy = inject(DestroyRef);
  ngOnInit() {
    const release = this.stack.push(() => this.back());
    this.destroy.onDestroy(release);
    this.load();
  }
  private load() {
    const g = this.game();
    this.baseline = JSON.stringify(g);
    const sheet = structuredClone(
      g.draft ?? g.published ?? { ...BLANK, events: g.roster ? [] : g.changes },
    );
    if (this.p.canRecord(g)) sheet.roster = initialRoster(g, sheet);
    this.sheet.set(sheet);
  }
  protected back() {
    if (this.changed() && !confirm('Leave without saving these edits?')) return false;
    this.close.emit();
    return true;
  }
  protected choose(action: string) {
    this.action.set(action);
    this.foul.set('Non-shooting');
  }
  protected jump(i = -1, editing = false) {
    this.cursor.set(i);
    this.edit.set(editing);
    const e = this.existing();
    if (!e) return;
    this.player.set(e.player);
    this.choose(
      {
        two: 'Made shot',
        three: 'Made shot',
        miss2: 'Miss',
        miss3: 'Miss',
        block: 'Block',
        assist: 'Assist',
        rebound: 'Rebound',
        steal: 'Steal',
        turnover: 'Turnover',
        offensive: 'Foul',
        shooting: 'Foul',
        foul: 'Foul',
        sub: 'Substitution',
        free: 'Free throws',
      }[e.kind],
    );
    if (e.kind === 'offensive') this.foul.set('Offensive');
    if (e.kind === 'shooting' || e.foul) {
      this.player.set(e.foul!);
      this.action.set('Foul');
      this.foul.set(e.kind === 'shooting' ? 'Shooting miss' : 'And-one');
    }
  }
  protected key(e: KeyboardEvent) {
    if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (
      !this.p.canRecord(this.game()) ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement)?.tagName)
    )
      return;
    const k = e.key.toLowerCase();
    if (k === 'z') {
      this.undo();
      return;
    }
    if (this.mode() !== 'Play-by-play') return;
    if (/^\d$/.test(k)) {
      const player = this.active().flat()[(Number(k) + 9) % 10];
      if (player) this.player.set(player);
    }
    if (SHORTCUTS[k]) this.choose(SHORTCUTS[k]);
  }
  protected gridKey(e: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const cell = (e.target as HTMLElement).closest('td');
    const row = cell?.parentElement as HTMLTableRowElement;
    if (!cell || !row) return;
    const vertical = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    const horizontal = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const next = row
      .closest('table')
      ?.rows[row.rowIndex + vertical]?.cells[cell.cellIndex + horizontal]?.querySelector('input');
    if (next) {
      e.preventDefault();
      next.focus();
      next.select();
    }
  }
  protected editRoster(next: Sheet) {
    this.update(next, true);
    this.jump();
    this.single.set(0);
  }
  private update(next: Sheet, rosterEdit = false) {
    if (next.events !== this.sheet().events) next.acknowledged = false;
    if (!rosterEdit && next.events !== this.sheet().events) {
      const issues = preview(this.game(), next, this.free()).issues;
      if (issues.size > this.issues().size) {
        this.p.error.set(issues.values().next().value ?? 'Review the lineup.');
        return false;
      }
    }
    this.undoStack.push(this.sheet());
    this.sheet.set(next);
    this.changed.set(true);
    this.p.error.set('');
    return true;
  }
  protected undo() {
    const prev = this.undoStack.pop();
    if (prev) {
      this.sheet.set(prev);
      this.jump();
      this.changed.set(true);
    } else if (this.events().length) this.remove(this.events().length - 1);
  }
  protected remove(i: number) {
    const next = structuredClone(this.sheet());
    next.events.splice(i, 1);
    if (this.update(next)) this.jump();
  }
  protected append(node: HTMLFormElement) {
    const f = new FormData(node),
      num = (k: string) => Number(f.get(k)) || undefined;
    const action = this.action(),
      three = f.get('shot') === '3',
      other = num('other'),
      id = this.picked();
    let e: Play = { kind: 'two', player: id };
    const shot = three ? 'three' : 'two';
    switch (action) {
      case 'Made shot':
        e = {
          ...e,
          kind: shot,
          other,
          note: other ? undefined : String(f.get('assistNote') || 'Unknown'),
        };
        break;
      case 'Assist':
        e = other ? { kind: shot, player: other, other: id } : { kind: 'assist', player: id };
        break;
      case 'Miss':
      case 'Block':
        if (action === 'Block' && !other) {
          e = { kind: 'block', player: id };
          break;
        }
        e = {
          kind: three ? 'miss3' : 'miss2',
          player: action === 'Block' ? other! : id,
          blocker: action === 'Block' ? id : other,
          rebound: num('rebound'),
          note: String(f.get('rebound') || 'Unknown'),
        };
        break;
      case 'Rebound':
        e = { ...e, kind: 'rebound', note: String(f.get('note')) };
        break;
      case 'Steal':
      case 'Turnover':
        e = {
          ...e,
          kind: action === 'Steal' ? 'steal' : 'turnover',
          other,
          note: String(f.get('note') || ''),
        };
        break;
      case 'Foul':
        if (this.shooting())
          e = { player: other!, foul: id, kind: this.foul() === 'And-one' ? shot : 'shooting' };
        else e = { ...e, kind: this.foul() === 'Offensive' ? 'offensive' : 'foul' };
        break;
      case 'Free throws':
        e.kind = 'free';
        break;
      case 'Substitution':
        e = {
          ...e,
          kind: 'sub',
          other,
          score: readScore(String(f.get('white') || ''), String(f.get('black') || '')),
        };
        break;
    }
    if (num('attempts')) {
      e.attempts = num('attempts');
      e.made = num('made') ?? 0;
    }
    const next = structuredClone(this.sheet());
    const i = this.index();
    if (
      e.kind === 'sub' &&
      e.other &&
      next.roster &&
      ![...next.roster.starters.flat(), ...next.roster.subs.flat()].includes(e.other)
    ) {
      next.roster.subs[this.side()].push(e.other);
    }
    next.events.splice(i, this.edit() ? 1 : 0, e);
    if (this.update(next)) {
      this.jump(i + 1 < next.events.length ? i + 1 : -1);
      node.reset();
      this.choose('Made shot');
    }
  }
  protected describe(e: Play) {
    const ids = [e.other, e.blocker, e.rebound, e.foul].filter((v) => v != null);
    return [
      this.p.name(e.player),
      this.game().basket === 1
        ? EVENTS[e.kind].replace('2', '1').replace('3', '2')
        : EVENTS[e.kind],
      ...ids.map((v) => this.p.name(v)),
      e.score?.join('–'),
      e.attempts ? (e.made ?? 0) + '/' + e.attempts + ' FT' : '',
      e.note && !Number(e.note) ? e.note : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  protected cell(id: number, k: Key, el: HTMLInputElement) {
    const next = structuredClone(this.sheet());
    const values = (next.totals[id] ??= {});
    if (!el.validity.valid) {
      this.p.error.set('Use whole, nonnegative numbers.');
      el.value = String(this.result().lines[id][k] ?? '');
      return;
    }
    if (!el.value || this.result().eventLines[id]?.[k] === +el.value) delete values[k];
    else values[k] = +el.value;
    if (['fgm', 'tpm', 'ftm'].includes(k)) delete values.pts;
    if (
      k === 'pts' &&
      el.value &&
      this.result().lines[id].fgm != null &&
      this.result().lines[id].tpm != null &&
      this.result().lines[id].ftm != null
    ) {
      this.p.error.set(
        'Points are calculated. Edit shooting or clear the shooting breakdown first.',
      );
      el.value = String(this.result().lines[id].pts);
      return;
    }
    if (['oreb', 'dreb'].includes(k)) delete values.reb;
    this.update(next);
    el.value = String(this.result().lines[id][k] ?? '');
  }
  protected zeroes() {
    if (!confirm('Confirm blanks for tracked counts are zero? Save a draft if any are unknown.'))
      return;
    const next = structuredClone(this.sheet());
    for (const [id, line] of Object.entries(this.result().lines)) {
      const completed = { ...line };
      completeCounts(completed);
      for (const k of KEYS) {
        if (line[k] == null && completed[k] != null && k !== 'pts')
          (next.totals[+id] ??= {})[k] = completed[k];
      }
    }
    this.update(next);
  }
  protected flag(key: 'fullLog', value: boolean) {
    this.update({ ...this.sheet(), [key]: value });
  }

  protected async save(publish: boolean, decision?: 'keep' | 'recorded') {
    if (publish && this.p.canRecord(this.game()) && this.missing()) {
      this.zeroes();
      if (this.missing()) return;
    }
    const invalid = this.invalidLines().entries().next().value;
    if (invalid) {
      this.p.error.set(this.p.name(invalid[0]) + ' · ' + invalid[1]);
      this.mode.set('Box score');
      this.single.set(0);
      return;
    }
    if (
      publish &&
      !decision &&
      (this.result().mismatch ||
        this.result().conflict ||
        this.result().score[this.game().winner] <= this.result().score[1 - this.game().winner])
    ) {
      this.discrepancy().nativeElement.showModal();
      return;
    }
    if (this.discrepancy().nativeElement.open) this.discrepancy().nativeElement.close();
    if (this.incomplete() || this.issues().size) {
      this.p.error.set(
        'Choose a starter for each team and resolve highlighted plays before saving.',
      );
      return;
    }
    if (this.stale()) {
      this.p.error.set('This game changed on another device. Reopen it to review.');
      return;
    }
    if (
      await this.p.send(
        {
          type: 'sheet',
          id: this.game().id,
          sheet: { ...this.sheet(), complete: publish, acknowledged: !!decision },
          useRecorded: decision === 'recorded',
          publish,
        },
        publish ? 'Stats published' : 'Draft saved',
      )
    )
      this.close.emit();
  }
}
