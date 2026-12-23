import { Component, input, output, computed, signal, DestroyRef, inject } from '@angular/core';
import type { Player } from '../../../domain/pickup.types';
import type { Participation } from '../../../domain/membership/membership.types';
import { CardFigure } from './card-figure/card-figure.component';
import {
  badgeReward,
  BASE,
  ALL_REWARDS,
  requirement,
  FREE_BADGES,
  type Reward,
} from '../../../domain/player-face/card';
import { DevicePreferences } from '../device-preferences';
@Component({
  selector: 'pf-player-card',
  imports: [CardFigure],
  templateUrl: './player-card.component.html',
  styleUrls: [
    './player-card.component.scss',
    './card-surface.scss',
    './card-effects.scss',
    './card-grid.scss',
  ],
})
export class PlayerCard {
  readonly player = input.required<Player>();
  readonly roster = input(false);
  readonly self = input(false);
  readonly compact = input(false);
  readonly showcase = input(false);
  readonly totals = input<Participation>();
  protected readonly d = computed(() => this.player().design ?? BASE);
  readonly editAvatar = output<void>();
  protected readonly details = signal(false);
  protected readonly requirement = requirement;
  protected readonly awards = computed(() => {
    const look = this.d(),
      emblem = this.player().edition?.emblem;
    const result: Reward[] = ALL_REWARDS.filter(([, field, value]) =>
      field === 'badges'
        ? look.badges.includes(value)
        : look[field] === value &&
          !(field === 'border' && look.frame) &&
          !(field === 'glow' && look.lighting),
    );
    for (const b of look.badges) {
      if (!FREE_BADGES.some((x) => x === b) && !result.some((r) => r[2] === b))
        result.push(badgeReward(b));
    }
    if (emblem) {
      const frame = ALL_REWARDS.find((r) => r[1] === 'frame' && r[2] === emblem);
      result.unshift([
        (frame ? emblem : 'Season') + ' emblem',
        'frame',
        emblem,
        'season',
        frame?.[4] ?? 1,
        frame?.[5] ?? 'Common',
      ]);
    }
    return result;
  });
  protected readonly icons: Record<string, string> = {
    Hooper: 'M9 19h22m-11-11v22M12 11q10 8 0 16m16-16q-10 8 0 16M20 8a11 11 0 1 1-.1 0',
    'Team first': 'M10 16l10 5 10-5M10 23l10 5 10-5M11 10l9 5 9-5',
    Hustle: 'M23 8 11 22h8l-2 10 12-15h-8Z',
    Rookie: 'M10 23l3-10 7 7 7-7 3 10ZM13 28h14',
    'Full house': 'M9 18l11-9 11 9m-18 0v10h14V18M20 28v-6',
    'Game on': 'M11 12h18l-3 10-6 4-6-4ZM20 26v5m-6 0h12',
    'Mix it up': 'M10 12l20 16m-6 0h6v-6M10 28l20-16m-6 0h6v6',
  };
  protected mark(name: string) {
    let hash = 0;
    for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) % 360;
    return hash;
  }
  protected readonly action = signal('');
  protected readonly tilt = signal('');
  protected readonly light = signal(42);
  protected readonly still = inject(DevicePreferences).still;
  private timer?: ReturnType<typeof setTimeout>;
  private tap?: ReturnType<typeof setTimeout>;
  private start = 0;
  private moved = false;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      clearTimeout(this.tap);
    });
  }
  protected down(e: PointerEvent) {
    this.start = e.clientX;
    this.moved = false;
    (e.target as Element).closest('button')?.setPointerCapture?.(e.pointerId);
  }
  protected drag(e: PointerEvent) {
    if (
      !e.buttons ||
      this.still() ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (Math.abs(e.clientX - this.start) > 6) this.moved = true;
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    this.light.set(x * 100);
    this.tilt.set(
      'rotateY(' +
        (x - 0.5) * 32 +
        'deg) rotateX(' +
        (0.5 - (e.clientY - r.top) / r.height) * 18 +
        'deg)',
    );
  }
  protected release() {
    this.tilt.set('');
    this.light.set(42);
  }
  protected respond(e: MouseEvent) {
    if (this.moved && e.detail) {
      this.moved = false;
      return;
    }
    if (this.tap) {
      clearTimeout(this.tap);
      this.tap = undefined;
      this.celebrate();
      return;
    }
    this.tap = setTimeout(() => {
      this.tap = undefined;
      this.animate(Math.random() < 0.5 ? 'Spin' : 'Bounce');
    }, 260);
  }
  celebrate() {
    this.animate(this.d().celebration);
  }
  private animate(kind: string) {
    clearTimeout(this.timer);
    this.action.set(kind);
    this.timer = setTimeout(() => this.action.set(''), 1250);
  }
}
