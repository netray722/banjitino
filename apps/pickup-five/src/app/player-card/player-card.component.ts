import { Component, input, computed, signal, DestroyRef, inject } from '@angular/core';
import type { Player } from '../../../domain/pickup.types';
import type { Participation } from '../../../domain/membership/membership.types';
import { CardFigure } from './card-figure/card-figure.component';
import { BASE } from '../../../domain/player-face/card';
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
  protected readonly back = signal(false);
  showBack(value: boolean) {
    this.back.set(value);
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
