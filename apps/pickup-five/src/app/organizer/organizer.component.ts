import { StartNight } from '../court/start-night/start-night.component';
import { FreeThrows } from '../court/free-throws/free-throws.component';
import { DraftGuard } from '../navigation/draft-guard.directive';
import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { RoleSettings } from './role-settings/role-settings.component';
import { ActivityLog } from './activity-log/activity-log.component';
import { ChangeDetectorRef, Component, inject, computed, signal } from '@angular/core';
import { Pickup, download } from '../pickup.service';
import { MemberManagement } from '../membership/member-management/member-management.component';
import { MVP_MINIMUMS, KEYS, LABELS, SIDES } from '../../../domain/pickup.constants';
import { box } from '../../../domain/scorebook/box-score';
import { board } from '../../../domain/leaders/standings';
@Component({
  selector: 'app-organizer',
  imports: [
    StartNight,
    FreeThrows,
    DraftGuard,
    SectionMemory,
    ChoiceSegments,
    SportIcon,
    MemberManagement,
    RoleSettings,
    ActivityLog,
  ],
  templateUrl: './organizer.component.html',
  styleUrl: './organizer.component.scss',
})
export class Organizer {
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly p = inject(Pickup);
  protected readonly restoreFile = signal<File | null>(null);
  protected readonly restoreImpact =
    'Restoring replaces all basketball records and clears outstanding invitations, pending claims and unresolved requests.';

  protected readonly groups = computed(() =>
    [
      {
        name: 'League',
        items: [
          {
            key: 'games',
            icon: 'calendar',
            title: 'Seasons',
            show: this.p.seasonsAvailable(),
          },
          {
            key: 'awards',
            icon: 'Leaders',
            title: 'Awards',
            show: this.p.can('minimums'),
          },
        ],
      },
      {
        name: 'Access',
        items: [
          {
            key: 'membership',
            icon: 'Players',
            title: 'Members',
            show: this.p.can('invite', 'profile', 'review'),
          },
          { key: 'roles', icon: 'shield', title: 'Roles', show: this.p.owner() },
          { key: 'lockdown', icon: 'lock', title: 'Lockdown', show: this.p.owner() },
        ],
      },
      {
        name: 'System',
        items: [
          { key: 'backup', icon: 'download', title: 'Data', show: this.p.can('export') },
          { key: 'activity', icon: 'History', title: 'Activity', show: this.p.owner() },
        ],
      },
    ]
      .map((group) => ({ ...group, items: group.items.filter((item) => item.show) }))
      .filter((group) => group.items.length),
  );
  protected readonly items = computed(() => this.groups().flatMap((group) => group.items));
  protected readonly selected = computed(() =>
    this.items().find((item) => item.key === this.p.section()),
  );
  protected readonly tab = computed(() => this.selected()?.key ?? this.items()[0]?.key);
  protected readonly eligibility = computed(() => this.p.league().mvpMinimums ?? MVP_MINIMUMS);
  protected readonly today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  protected readonly keys = ['games', 'field', 'three', 'win'] as const;
  protected readonly names = [
    'Recorded games',
    'FG attempts',
    '3PT attempts',
    'Games for win rate',
  ];
  protected readonly active = computed(() => this.p.league().seasons.find((s) => !s.end));
  protected setLockdown(enabled: boolean) {
    if (!this.p.owner() || this.p.busy() || enabled === this.p.lockdown()) return;
    void this.p.send(
      { type: 'setLockdown', enabled },
      enabled ? 'Lockdown on. Owner access only.' : 'Lockdown off. Members only.',
    );
  }
  protected async createPast(form: HTMLFormElement, guard: DraftGuard) {
    if (await this.p.createNight(form, true)) {
      form.reset();
      guard.saved();
      this.p.showNight(this.p.league().nights.at(-1)!.id);
    }
  }
  protected confirm(type: string, msg: string, id?: number, date?: string) {
    if (confirm(msg)) void this.p.send({ type, id, date }, 'Saved');
  }
  protected async minimums(node: HTMLFormElement, guard: DraftGuard) {
    const f = new FormData(node);
    const minimums = [0, 1].map((i) =>
      Object.fromEntries(this.keys.map((k) => [k, Number(f.get(i + k))])),
    );
    const mvpMinimums = this.p.owner()
      ? {
          games: Number(f.get('mvpGames')),
          attendance: Number(f.get('attendance')),
          coverage: Number(f.get('coverage')),
        }
      : undefined;
    if (await this.p.send({ type: 'minimums', minimums, mvpMinimums }, 'Minimums updated'))
      guard.saved();
  }
  protected async backup() {
    try {
      download('pickup-five-' + this.today + '.json', JSON.stringify(await this.p.backup()));
    } catch {
      this.p.error.set('Could not export backup. Refresh and retry.');
    }
  }
  protected chooseBackup(input: HTMLInputElement, dialog: HTMLDialogElement) {
    const file = input.files?.[0];
    if (!file || !this.p.owner() || this.p.busy()) return;
    this.restoreFile.set(file);
    input.value = '';
    // Render the selected filename before the browser announces the dialog.
    this.changes.detectChanges();
    dialog.showModal();
  }
  protected async restore(dialog: HTMLDialogElement) {
    const file = this.restoreFile();
    if (!file || !this.p.owner() || this.p.busy()) return;
    dialog.close();
    try {
      await this.p.send({ type: 'restore', data: JSON.parse(await file.text()) }, 'Restored');
    } catch {
      this.p.error.set('Select a valid JSON backup.');
    }
  }
  protected async export(kind: string) {
    const l = await this.p.backup().catch(() => undefined);
    if (!l) {
      this.p.error.set('Could not export data.');
      return;
    }
    const rows =
      kind === 'games'
        ? [
            ['Season', 'Date', 'Game', 'White', 'Black', 'Winner', 'White score', 'Black score'],
            ...l.nights.flatMap((n) =>
              n.games.map((g, i) => [
                l.seasons.find((s) => s.id === n.season)?.name ?? 'Open Night',
                n.date,
                g.name ? i + 1 + ' · ' + g.name : i + 1,
                ...box(g, g.published, n.free).all.map((t) =>
                  t.map((id) => this.p.label(id)).join(' / '),
                ),
                SIDES[g.winner],
                g.score?.[0],
                g.score?.[1],
              ]),
            ),
          ]
        : [
            [
              'Player',
              'GP',
              'Wins',
              'Losses',
              ...KEYS.map((k) => LABELS[k]),
              ...KEYS.map((k) => LABELS[k] + '/G'),
            ],
            ...board(l.nights)
              .sort((a, b) => a.id - b.id)
              .map((r) => [
                this.p.label(r.id),
                r.gp,
                r.wins,
                r.gp - r.wins,
                ...KEYS.map((k) => r.totals[k]),
                ...KEYS.map((k) => r.averages[k]),
              ]),
          ];
    download(
      'pickup-' + kind + '.csv',
      rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                String(v ?? '')
                  .replace(/^[=+@-]/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(','),
        )
        .join('\r\n'),
    );
  }
}
