import { HistoryState } from './history/history-state';
import type { StudioResponse } from '../../domain/scorebook/studio-response.types';
import { openNightResults } from './advanced-stats/open-night-results';
import { reportInputs } from './advanced-stats/report-inputs';
import { BackStack } from './navigation/back-stack';
import type { AdvancedReport } from '../../domain/advanced/advanced.types';
import type { Activity, Permission } from '../../domain/organizer/access.types';
import { Service, computed, signal, inject, DestroyRef } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, fromEvent, of, retry, timer } from 'rxjs';
import type {
  AbilityReport,
  Game,
  League,
  BoardRow,
  Command,
  Snapshot,
  Score,
} from '../../domain/pickup.types';
import type {
  LoginOptions,
  LoginResult,
  PersonalGame,
  ProfileDraft,
} from '../../domain/membership/membership.types';
import { EMPTY } from '../../domain/pickup.constants';
import { board } from '../../domain/leaders/standings';

function sameSharedResults(a: Snapshot, b: Snapshot, id?: number) {
  if (!id) return true;
  const results = (s: Snapshot) => openNightResults(s.league.nights.find((n) => n.id === id));
  const current = results(b);
  return current !== undefined && current === results(a);
}

function sameAccess(a: Snapshot, b: Snapshot) {
  return (
    a.role === b.role &&
    a.owner === b.owner &&
    a.subject === b.subject &&
    a.permissionsKey === b.permissionsKey &&
    JSON.stringify(a.access) === JSON.stringify(b.access)
  );
}

@Service()
export class Pickup {
  private readonly http = inject(HttpClient);
  private readonly stack = inject(BackStack);
  readonly origin = signal('');
  private closeVisit?: () => void;
  private returnScroll = 0;
  private readonly routeScroll = new Map<string, number>();
  private trigger?: HTMLElement;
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
  lastSettingsSection?: string;
  readonly screen = signal(false);
  readonly league = computed(() => this.state().league);
  private readonly studioReply = signal<StudioResponse | undefined>(undefined);
  readonly studioResult = computed(() => {
    const value = this.studioReply();
    return value && this.online() && !this.preview() && value.revision === this.state().revision
      ? value
      : undefined;
  });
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
  readonly activePlayers = computed(() => this.league().players.filter((p) => !p.archived));
  readonly attendance = computed(() => this.can('checkIn', 'checkout', 'register'));
  readonly seasonsAvailable = computed(
    () => this.admin() && this.can('seasons', 'openNight', 'closeNight', 'manageHistory'),
  );
  readonly season = computed(() => this.league().seasons.at(-1));
  readonly night = computed(() => this.league().nights.find((n) => !n.closed));
  readonly directory = computed(() => new Map(this.league().players.map((p) => [p.id, p])));
  readonly tonight = computed(() => board(this.night() ? [this.night()!] : []));
  readonly preview = signal(false);
  readonly playersView = signal('');
  readonly boardRows = signal<BoardRow[]>([]);
  readonly abilities = signal<(AbilityReport & { revision: number }) | undefined>(undefined);
  readonly abilitiesStale = computed(() => this.abilities()?.revision !== this.state().revision);
  readonly advanced = signal<AdvancedReport | undefined>(undefined);
  private readonly advancedSource = signal<
    { night: number; season: number; inputs: string } | undefined
  >(undefined);
  readonly advancedStale = computed(() => {
    const source = this.advancedSource();
    if (!this.advanced() || !source) return false;
    return source.inputs !== reportInputs(this.state(), source.night, source.season);
  });
  readonly rankings = computed(() => this.can('allStats') && this.can('viewRankings'));
  readonly reviewedGames = signal<PersonalGame[]>([]);
  readonly editing = signal(0);
  readonly focusPlayer = signal(0);
  readonly feed = new HistoryState();
  private openingNight = false;
  // Keep a failed edit in this tab only while reconnecting to the same account.
  private interrupted?: { subject: number; draft: ProfileDraft };
  private request = 0;
  private refreshing = false;
  constructor() {
    const previousRestoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const change = (event: HashChangeEvent) => {
      const returning = history.state?.pickupRoute;
      if (this.page() === 'settings') this.lastSettingsSection = this.section();
      if (!this.focusPlayer()) this.routeScroll.set(this.route(), window.scrollY);
      const previous = new URL(event.oldURL || location.href).hash;
      if (
        !history.state &&
        (location.hash.startsWith('#settings/') || location.hash === '#check-in')
      )
        history.replaceState({ previous }, '');
      history.replaceState({ ...history.state, pickupRoute: true }, '');
      const from = this.origin();
      this.origin.set('');
      this.focusPlayer.set(0);
      this.closeVisit = undefined;
      this.reviewedGames.set([]);
      this.interrupted = undefined;
      if (location.hash === '#history' && !returning && !this.openingNight) this.feed.reset();
      this.openingNight = false;
      this.route.set(location.hash.slice(1) || 'court');
      this.editing.set(0);
      if (from && from.toLowerCase() === this.page()) void this.restorePosition();
      else this.restoreScroll(returning ? (this.routeScroll.get(this.route()) ?? 0) : 0);
    };
    history.replaceState({ ...history.state, pickupRoute: true }, '');
    inject(DestroyRef).onDestroy(() => {
      history.scrollRestoration = previousRestoration;
    });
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
    // A redacted sheet cannot safely seed an edit.
    if (game.recordingStatus && !game.draft && !game.published) return false;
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

  // Deferred routes can grow after the first paint. Stop retrying when the user scrolls.
  private scrollRequest = 0;
  private restoreScroll(top: number) {
    const request = ++this.scrollRequest;
    let frames = 60;
    let last = window.scrollY;
    const restore = () => {
      if (request !== this.scrollRequest || window.scrollY !== last) return;
      window.scrollTo(0, top);
      last = window.scrollY;
      if (last < top && --frames) requestAnimationFrame(restore);
    };
    requestAnimationFrame(restore);
  }
  private async restorePosition() {
    const trigger = this.trigger;
    this.trigger = undefined;
    await this.stack.settled();
    requestAnimationFrame(() => {
      trigger?.focus({ preventScroll: true });
      this.restoreScroll(this.returnScroll);
    });
  }
  backTo(target: string) {
    if (history.state?.pickup || history.state?.previous === '#' + target) history.back();
    else location.replace('#' + target);
  }
  leavePlayer(restore = true) {
    this.origin.set('');
    this.focusPlayer.set(0);
    this.reviewedGames.set([]);

    this.closeVisit?.();
    this.closeVisit = undefined;
    if (restore) this.restorePosition();
  }
  async visit(id: number) {
    await this.stack.settled();
    const route = this.route();
    this.trigger =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.returnScroll = window.scrollY;
    if (this.can('allStats') && (id !== this.subject() || !this.can('ownStats'))) {
      if (!(await this.send({ type: 'viewStats', id })) || !this.can('allStats')) return;
    }
    if (this.route() !== route || !this.player(id)) return;
    this.focusPlayer.set(id);
    if (!['players', 'statistics', 'progress', 'roster'].includes(this.page())) {
      this.origin.set(this.page() === 'history' ? 'History' : 'Court');
      history.pushState(null, '', '#players');
      this.route.set('players');
    } else {
      this.closeVisit = this.stack.push(() => {
        this.leavePlayer();
        return true;
      });
    }
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('app-players .pf-back')?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }
  showNight(id: number, game = 0) {
    const n = this.league().nights.find((x) => x.id === id);
    if (n) {
      this.feed.reset(n.season, n.id, game);
      this.openingNight = this.page() !== 'history';
      void this.stack.navigate('history');
    }
  }
  createNight(form: HTMLFormElement, historical: boolean) {
    const f = new FormData(form);
    return this.send(
      {
        type: 'night',
        name: f.get('name'),
        date: f.get('date'),
        historical,
        season: Number(f.get('season')),
        free: f.has('free'),
      },
      'Night created',
    );
  }
  async saveProfile(draft: ProfileDraft) {
    const subject = this.subject();
    if (subject && this.page() === 'profile') this.interrupted = { subject, draft };
    const saved = await this.send({ type: 'editSelf', ...draft }, 'Profile updated');
    if (saved || this.online()) this.interrupted = undefined;
    return saved;
  }
  resumeProfile() {
    const interrupted = this.interrupted;
    this.interrupted = undefined;
    if (
      interrupted &&
      interrupted.subject === this.subject() &&
      this.can('ownProfile') &&
      !this.preview()
    )
      return interrupted.draft;
    return undefined;
  }
  private accept(s: Snapshot) {
    if (
      this.interrupted &&
      (s.subject !== this.interrupted.subject || !s.access?.permissions.includes('ownProfile'))
    )
      this.interrupted = undefined;
    if (!sameSharedResults(this.state(), s, this.advanced()?.openNight))
      this.advanced.set(undefined);
    if (!sameAccess(s, this.state())) {
      this.studioReply.set(undefined);
      this.boardRows.set([]);
      this.abilities.set(undefined);
      this.advanced.set(undefined);
      this.advancedSource.set(undefined);
      this.stack.reset();
      this.lastSettingsSection = undefined;
      this.routeScroll.clear();
      this.scrollRequest++;
      this.feed.reset();
      this.origin.set('');
      this.closeVisit = undefined;
      this.trigger = undefined;
      this.editing.set(0);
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
        this.http
          .get<Snapshot | null>(this.api, {
            headers: this.previewHeaders,
            params: {
              permissions: s.permissionsKey ?? '',
              role: s.role,
              subject: s.subject ?? '',
              since: force ? -1 : s.revision,
            },
            timeout: 9000,
          })
          .pipe(
            retry({
              count: 1,
              delay: (error) => {
                if (error instanceof HttpErrorResponse && error.status === 409) return of(null);
                throw error;
              },
            }),
          ),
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
      const interrupted = this.interrupted;
      this.accept({
        league: EMPTY,
        revision: -1,
        role: 'public',
        lockdown: locked ? e.error.lockdown : true,
      });
      if (e instanceof HttpErrorResponse && e.status === 0) this.interrupted = interrupted;
      this.online.set(locked);
      if (!locked && e instanceof HttpErrorResponse && e.error?.error)
        this.error.set(e.error.error);
    } finally {
      this.loading.set(false);
      this.refreshing = false;
    }
  }
  // Forms with an inline error own the message instead of showing a second toast.
  takeError(fallback: string) {
    const message = this.error() || fallback;
    this.error.set('');
    return message;
  }
  async send(data: Command, msg = '', onKey?: (key: string) => void) {
    if (this.busy() || !this.online()) return false;
    if (['logout', 'previewPlayer', 'transfer'].includes(data.type) && !this.stack.discardDrafts())
      return false;
    if (
      this.preview() &&
      !['viewBoard', 'viewStats', 'viewGame', 'viewAdvanced', 'viewRatings'].includes(data.type)
    ) {
      this.error.set('Read-only Player preview. Exit preview to make changes.');
      return false;
    }
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    ++this.request;
    try {
      return await this.sendCommand(data, msg, onKey);
    } finally {
      this.busy.set(false);
    }
  }
  private async sendCommand(
    data: Command,
    msg: string,
    onKey?: (key: string) => void,
    retryReport = true,
  ): Promise<boolean> {
    const before = this.state();
    if (data.type.startsWith('studio')) this.studioReply.set(undefined);
    try {
      const reply = await firstValueFrom(
        this.http.post<
          Snapshot &
            Partial<StudioResponse> & {
              key?: string;
              games?: PersonalGame[];
              rows?: BoardRow[];
              advanced?: AdvancedReport;
              abilities?: AbilityReport;
            }
        >(
          this.api,
          { ...data, revision: before.revision },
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
        const current = this.state();
        if (data.type.startsWith('studio')) {
          if (
            !sameAccess(before, current) ||
            current.revision !== before.revision + 1 ||
            this.preview()
          )
            return false;
          this.studioReply.set({
            ...reply,
            id: Number(data['id'] ?? 0),
            revision: current.revision,
          });
        }
        if (reply.abilities) {
          if (
            !sameAccess(before, current) ||
            !this.can('ratings') ||
            current.revision <= before.revision
          )
            return false;
          this.abilities.set({ ...reply.abilities, revision: before.revision + 1 });
        }
        if (reply.advanced) {
          if (
            !sameAccess(before, current) ||
            current.revision <= before.revision ||
            !sameSharedResults(before, current, reply.advanced.openNight)
          )
            return false;
          // The server calculated this report before the verification GET.
          const night = Number(data['night'] ?? 0);
          const season = Number(data['season'] ?? 0);
          this.advancedSource.set({ night, season, inputs: reportInputs(before, night, season) });
          this.advanced.set(reply.advanced);
        }
      }
      this.message.set(msg);
      if (msg)
        setTimeout(() => {
          if (this.message() === msg) this.message.set('');
        }, 3000);
      return true;
    } catch (e) {
      // A rejected report request is safe to repeat. Never replay a court edit.
      if (
        (data.type === 'viewAdvanced' || data.type === 'viewRatings') &&
        e instanceof HttpErrorResponse &&
        e.status === 409
      ) {
        await this.refresh(true);
        if (!retryReport || !sameAccess(before, this.state())) return false;
        return this.sendCommand(data, msg, onKey, false);
      }
      this.error.set(
        e instanceof HttpErrorResponse
          ? e.error?.error || 'Unable to save changes. Check your connection.'
          : 'Unable to save changes.',
      );
      if (e instanceof HttpErrorResponse && [0, 403, 409].includes(e.status))
        await this.refresh(true);
      return false;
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
