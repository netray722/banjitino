import type { Activity, Permission } from './organizer/access.types';
import { Service, computed, signal, inject, DestroyRef } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, fromEvent, timer } from 'rxjs';
import type { Game, League, BoardRow, Command, Snapshot, Score } from './pickup.types';
import type { LoginOptions, LoginResult, PersonalGame } from './membership/membership.types';
import { EMPTY } from './pickup.constants';
import { board } from './leaders/standings';
@Service()
export class Pickup {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/pickup';
  private readonly state = signal<Snapshot>({ revision: -1, league: EMPTY, role: 'public' });
  readonly loading = signal(true);
  readonly online = signal(false);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly route = signal(location.hash.slice(1) || 'court');
  readonly page = computed(() =>
    this.route() === 'organizer' ? 'settings' : this.route().split('/')[0],
  );
  readonly section = computed(() => this.route().split('/')[1]);
  readonly screen = signal(false);
  readonly league = computed(() => this.state().league);
  readonly role = computed(() => this.state().role);
  readonly admin = computed(() => this.role() === 'admin' && this.online());
  readonly owner = computed(() => this.admin() && !!this.state().owner);
  readonly subject = computed(() => this.state().subject);
  readonly member = computed(() => this.state().membership);
  readonly lockdown = computed(() => this.state().lockdown !== false);
  readonly locked = computed(
    () => !this.online() || this.role() === 'public' || (this.lockdown() && !this.owner()),
  );
  readonly roleName = computed(() => this.state().access?.name ?? 'Public');
  readonly settings = computed(() => this.state().settings);
  readonly canLock = computed(() => !this.lockdown() && this.admin() && !!this.state().canLock);
  readonly activePlayers = computed(() => this.league().players.filter((p) => !p.archived));
  readonly attendance = computed(() => this.can('checkIn', 'checkout', 'register'));
  readonly season = computed(() => this.league().seasons.at(-1));
  readonly night = computed(() => this.league().nights.find((n) => !n.closed));
  readonly directory = computed(() => new Map(this.league().players.map((p) => [p.id, p])));
  readonly tonight = computed(() => board(this.night() ? [this.night()!] : []));
  readonly preview = signal(false);
  readonly playersView = signal('');
  readonly boardRows = signal<BoardRow[]>([]);
  readonly rankings = computed(() => this.can('allStats') && this.can('viewRankings'));
  readonly reviewedGames = signal<PersonalGame[]>([]);
  readonly editing = signal(0);
  readonly focusPlayer = signal(0);
  readonly selectedSeason = signal(0);
  readonly selectedNight = signal(0);
  private request = 0;
  private refreshing = false;
  constructor() {
    const change = () => {
      this.route.set(location.hash.slice(1) || 'court');
      this.editing.set(0);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', change);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('hashchange', change));
    fromEvent(document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (!document.hidden) void this.refresh();
      });
    timer(0, 3500)
      .pipe(takeUntilDestroyed())
      .subscribe((tick) => {
        if (document.hidden || (this.online() && this.role() === 'public' && tick % 17)) return;
        void this.refresh();
      });
  }
  can(...actions: Permission[]) {
    return this.online() && actions.some((a) => this.state().access?.permissions.includes(a));
  }
  canRecord(game: Game) {
    return this.can(game.published || game.draft ? 'editStats' : 'recordStats');
  }
  player(id: number) {
    return this.directory().get(id);
  }
  name(id: number) {
    const p = this.player(id);
    return p?.nickname || p?.name || 'Open spot';
  }
  label(id: number) {
    const p = this.player(id);
    return (p?.archived ? 'Archived · ' : '#' + (p?.jersey ?? id) + ' ') + this.name(id);
  }
  private get previewHeaders(): Record<string, string> {
    return this.preview() ? { 'X-Pickup-Preview': 'player' } : {};
  }
  async togglePreview() {
    if (this.busy()) return;
    if (
      !this.preview() &&
      (!this.owner() || !this.subject() || !(await this.send({ type: 'previewPlayer' })))
    )
      return;
    this.preview.update((v) => !v);
    this.loading.set(true);
    this.accept({ league: EMPTY, revision: -1, role: 'public' });
    this.message.set('');
    this.error.set('');
    location.hash = 'court';
    await this.refresh(true);
  }
  returnScroll = 0;
  async visit(id: number) {
    this.returnScroll = window.scrollY;
    if (this.can('allStats') && (id !== this.subject() || !this.can('ownStats'))) {
      if (!(await this.send({ type: 'viewStats', id })) || !this.can('allStats')) return;
    }
    this.focusPlayer.set(id);
    if (!['players', 'statistics', 'progress', 'roster'].includes(this.page()))
      location.hash = 'players';
    window.scrollTo(0, 0);
  }
  showNight(id: number) {
    const n = this.league().nights.find((x) => x.id === id);
    if (n) {
      this.selectedSeason.set(n.season);
      this.selectedNight.set(n.id);
      location.hash = 'history';
    }
  }
  private accept(s: Snapshot) {
    if (
      s.role !== this.role() ||
      s.subject !== this.subject() ||
      s.permissionsKey !== this.state().permissionsKey ||
      JSON.stringify(s.access) !== JSON.stringify(this.state().access)
    ) {
      this.boardRows.set([]);
      this.playersView.set('');
      this.focusPlayer.set(0);
      this.reviewedGames.set([]);
      this.screen.set(false);
    }
    this.state.set(s);
    if (s.role !== 'admin') this.editing.set(0);
  }
  async refresh(force = false) {
    if (!force && (this.busy() || this.refreshing)) return;
    this.refreshing = true;
    const seq = ++this.request;
    const s = this.state();
    try {
      const reply = await firstValueFrom(
        this.http.get<Snapshot | null>(this.api, {
          headers: this.previewHeaders,
          params: {
            permissions: s.permissionsKey ?? '',
            role: s.role,
            subject: s.subject ?? '',
            since: force ? -1 : s.revision,
          },
          timeout: 9000,
        }),
      );
      if (seq !== this.request) return;
      if (reply) this.accept(reply);
      this.online.set(true);
    } catch (e) {
      if (seq !== this.request) return;
      // A locked API is reachable. Keep login enabled without retaining the previous league.
      const locked =
        e instanceof HttpErrorResponse &&
        e.status === 403 &&
        typeof e.error?.lockdown === 'boolean';
      this.accept({
        league: EMPTY,
        revision: -1,
        role: 'public',
        lockdown: locked ? e.error.lockdown : true,
      });
      this.online.set(locked);
      if (!locked && e instanceof HttpErrorResponse && e.error?.error)
        this.error.set(e.error.error);
    } finally {
      this.loading.set(false);
      this.refreshing = false;
    }
  }
  async send(data: Command, msg = '', onKey?: (key: string) => void) {
    if (this.busy() || !this.online()) return false;
    if (this.preview() && !['viewBoard', 'viewStats', 'viewGame'].includes(data.type)) {
      this.error.set('Read-only Player preview. Exit preview to make changes.');
      return false;
    }
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    ++this.request;
    try {
      const reply = await firstValueFrom(
        this.http.post<Snapshot & { key?: string; games?: PersonalGame[]; rows?: BoardRow[] }>(
          this.api,
          { ...data, revision: this.state().revision },
          { headers: this.previewHeaders, timeout: 20000 },
        ),
      );
      if (reply.league) {
        const { key, ...snapshot } = reply;
        this.accept(snapshot);
        if (key) onKey?.(key);
      } else {
        if (reply.key) onKey?.(reply.key);
        if (reply.rows) this.boardRows.set(reply.rows);
        if (reply.games) this.reviewedGames.set(reply.games);
        if (
          this.role() !== reply.role ||
          ['logout', 'transfer', 'deleteAccount', 'login'].includes(data.type)
        )
          this.accept({ league: EMPTY, revision: -1, role: reply.role });
        if (data.type !== 'viewStats' && data.type !== 'viewGame') this.editing.set(0);
        await this.refresh(true);
      }
      this.message.set(msg);
      if (msg)
        setTimeout(() => {
          if (this.message() === msg) this.message.set('');
        }, 3000);
      return true;
    } catch (e) {
      this.error.set(
        e instanceof HttpErrorResponse
          ? e.error?.error || 'Unable to save changes. Check your connection.'
          : 'Unable to save changes.',
      );
      if (e instanceof HttpErrorResponse && [0, 403, 409].includes(e.status))
        await this.refresh(true);
      return false;
    } finally {
      this.busy.set(false);
    }
  }
  loginOptions(invite: string) {
    return firstValueFrom(this.http.get<LoginOptions>(this.api, { params: { auth: '', invite } }));
  }
  async authenticate(data: Command) {
    if (this.preview()) throw Error('Exit Player preview to sign in.');
    const result = await firstValueFrom(
      this.http.post<LoginResult>(this.api, data, { timeout: 20000 }),
    );
    if (data.type !== 'sendCode' && !result.pending) await this.refresh(true);
    return result;
  }
  async activity(before?: number) {
    if (this.preview()) return [];
    return firstValueFrom(
      this.http.get<Activity[]>(this.api + '?activity&before=' + (before ?? '')),
    );
  }
  async backup() {
    if (this.preview()) throw Error('Exit Player preview first.');
    return firstValueFrom(this.http.get<League>(this.api + '?backup'));
  }
}
export function readScore(a: string, b: string): Score | undefined {
  if (!a && !b) return undefined;
  return [a === '' ? -1 : +a, b === '' ? -1 : +b];
}
export function display(n: number | undefined, percent = false) {
  return n == null ? '—' : percent ? (n * 100).toFixed(1) + '%' : Number(n.toFixed(2)).toString();
}
export function download(name: string, content: string) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([content], { type: name.endsWith('csv') ? 'text/csv' : 'application/json' }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
