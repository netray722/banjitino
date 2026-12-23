import { DraftGuard } from '../navigation/draft-guard.directive';
import { SectionMemory } from '../navigation/section-memory.directive';
import { ChoiceSegments } from '../navigation/choice-segments.component';
import { DevicePreferences } from '../device-preferences';
import { SportIcon } from '../sport-icon/sport-icon.component';
import { RoleSettings } from './role-settings/role-settings.component';
import { ActivityLog } from './activity-log/activity-log.component';
import { Component, inject, computed, signal } from '@angular/core';
import { Pickup, download } from '../pickup.service';
import { form, FormField } from '@angular/forms/signals';
import { MemberManagement } from '../membership/member-management/member-management.component';
import { MVP_MINIMUMS, KEYS, LABELS, SIDES } from '../../../domain/pickup.constants';
import { box } from '../../../domain/scorebook/box-score';
import { board } from '../../../domain/leaders/standings';
@Component({
  selector: 'app-organizer',
  imports: [
    DraftGuard,
    SectionMemory,
    ChoiceSegments,
    SportIcon,
    FormField,
    MemberManagement,
    RoleSettings,
    ActivityLog,
  ],
  templateUrl: './organizer.component.html',
  styleUrl: './organizer.component.scss',
})
export class Organizer {
  protected readonly device = inject(DevicePreferences);
  protected readonly p = inject(Pickup);

  protected readonly groups = computed(() =>
    [
      {
        name: 'League',
        items: [
          { key: 'league', title: 'League preferences', show: true },
          {
            key: 'games',
            title: 'Seasons & games',
            show: this.p.can('seasons', 'openNight', 'closeNight', 'manageHistory'),
          },
          { key: 'awards', title: 'Awards & eligibility', show: this.p.can('minimums') },
        ],
      },
      {
        name: 'Access',
        items: [
          {
            key: 'membership',
            title: 'Membership & reviews',
            show: this.p.can('invite', 'profile', 'review'),
          },
          { key: 'roles', title: 'Roles & permissions', show: this.p.owner() },
        ],
      },
      {
        name: 'System',
        items: [
          { key: 'backup', title: 'Backup & export', show: this.p.can('export') },
          { key: 'activity', title: 'Activity log', show: this.p.owner() },
        ],
      },
    ]
      .map((group) => ({ ...group, items: group.items.filter((item) => item.show) }))
      .filter((group) => group.items.length),
  );
  protected readonly tab = computed(
    () =>
      this.groups()
        .flatMap((g) => g.items)
        .find((i) => i.key === this.p.section())?.key ?? 'league',
  );
  protected readonly eligibility = computed(() => this.p.league().mvpMinimums ?? MVP_MINIMUMS);
  private readonly loginData = signal({ password: '' });
  protected readonly auth = form(this.loginData);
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
  protected toggleLockdown() {
    const enabled = !this.p.lockdown();
    void this.p.send(
      { type: 'setLockdown', enabled },
      enabled ? 'Lockdown on. Owner access only.' : 'Lockdown off. Members only.',
    );
  }
  protected async login() {
    const password = this.loginData().password;
    this.loginData.set({ password: '' });
    if ((await this.p.send({ type: 'login', password })) && this.p.role() === 'admin')
      location.hash = 'settings';
  }
  protected async create(form: HTMLFormElement, historical: boolean, guard: DraftGuard) {
    const f = new FormData(form);
    const ok = await this.p.send(
      {
        type: 'night',
        name: f.get('name'),
        date: f.get('date'),
        historical,
        season: Number(f.get('season') || this.active()?.id),
        free: f.has('free'),
      },
      'Night created',
    );
    if (ok) {
      form.reset();
      guard.saved();
      if (historical) this.p.showNight(this.p.league().nights.at(-1)!.id);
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
  protected async restore(file?: File) {
    if (
      !file ||
      !confirm('Replace all basketball records with this backup? Download a current backup first.')
    )
      return;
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
                l.seasons.find((s) => s.id === n.season)?.name,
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
