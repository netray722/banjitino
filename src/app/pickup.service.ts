import type { Activity, Permission } from './organizer/access.types';
import { Service, computed, signal, inject, DestroyRef, DOCUMENT } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom, timer } from 'rxjs';
import type { Game, League, Command, Snapshot, Score } from './pickup.types';
import { EMPTY } from './pickup.constants';
import { board } from './leaders/standings';
@Service()
export class Pickup {
  private readonly http = inject(HttpClient);
  private readonly privateMode =
    inject(DOCUMENT).documentElement.dataset['pickupPrivate'] !== 'false';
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
  readonly locked = computed(() => this.privateMode && !this.owner());
  readonly roleName = computed(() => this.state().access?.name ?? 'Public');
  readonly settings = computed(() => this.state().settings);
  readonly canLock = computed(() => !this.privateMode && this.admin() && !!this.state().canLock);
  readonly activePlayers = computed(() => this.league().players.filter((p) => !p.archived));
  readonly attendance = computed(() => this.can('checkIn', 'checkout', 'register'));
  readonly season = computed(() => this.league().seasons.at(-1));
  readonly night = computed(() => this.league().nights.find((n) => !n.closed));
  readonly directory = computed(() => new Map(this.league().players.map((p) => [p.id, p])));
  readonly tonight = computed(() => board(this.night() ? [this.night()!] : []));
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
    timer(0, 3500)
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.refresh());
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
  visit(id: number) {
    this.focusPlayer.set(id);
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
    this.state.set(s);
    if (s.role !== 'admin') this.editing.set(0);
    if (!this.privateMode && s.role === 'public')
      try {
        localStorage.setItem('pf-public', JSON.stringify(s.league));
      } catch {}
  }
  async refresh(force = false) {
    if (!force && (this.busy() || this.refreshing)) return;
    this.refreshing = true;
    const seq = ++this.request;
    const s = this.state();
    try {
      const reply = await firstValueFrom(
        this.http.get<Snapshot | null>(this.api, {
          params: { role: s.role, subject: s.subject ?? '', since: force ? -1 : s.revision },
          timeout: 9000,
        }),
      );
      if (seq !== this.request) return;
      if (reply) this.accept(reply);
      this.online.set(true);
    } catch (e) {
      if (seq !== this.request) return;
      this.online.set(false);
      try {
        this.state.set({
          league: this.privateMode
            ? EMPTY
            : (JSON.parse(localStorage.getItem('pf-public') || 'null') ?? EMPTY),
          revision: -1,
          role: 'public',
        });
      } catch {
        this.state.set({ league: EMPTY, revision: -1, role: 'public' });
      }
      if (e instanceof HttpErrorResponse && e.error?.error) this.error.set(e.error.error);
    } finally {
      this.loading.set(false);
      this.refreshing = false;
    }
  }
  async send(data: Command, msg = '', onKey?: (key: string) => void) {
    if (this.busy() || !this.online()) return false;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    ++this.request;
    try {
      const reply = await firstValueFrom(
        this.http.post<Snapshot & { key?: string }>(
          this.api,
          { ...data, revision: this.state().revision },
          { timeout: 20000 },
        ),
      );
      if (reply.league) {
        const { key, ...snapshot } = reply;
        this.accept(snapshot);
        if (key) onKey?.(key);
      } else {
        this.state.set({ league: EMPTY, revision: -1, role: reply.role });
        this.editing.set(0);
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
  async activity(before?: number) {
    return firstValueFrom(
      this.http.get<Activity[]>(this.api + '?activity&before=' + (before ?? '')),
    );
  }
  async backup() {
    return firstValueFrom(this.http.get<League>(this.api + '?backup'));
  }
  async upload(file: File) {
    const image = await createImageBitmap(file);
    const size = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    canvas
      .getContext('2d')!
      .drawImage(
        image,
        (image.width - size) / 2,
        (image.height - size) / 2,
        size,
        size,
        0,
        0,
        320,
        320,
      );
    image.close();
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.85),
    );
    return (await firstValueFrom(this.http.post<{ photo: string }>(this.api, blob))).photo;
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
