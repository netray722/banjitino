import { Component, computed, input, output, signal, inject, DestroyRef } from '@angular/core';
import type { Player } from '../../../../domain/pickup.types';
import type { Shot } from '../../../../domain/player-face/card.types';
import { trajectory, REWARDS, unlocked, type Progress } from '../../../../domain/player-face/card';
import { CardFigure } from '../card-figure/card-figure.component';
import { Pickup } from '../../pickup.service';
import { DevicePreferences } from '../../device-preferences';
@Component({
  selector: 'pf-free-throw',
  imports: [CardFigure],
  templateUrl: './free-throw.component.html',
  styleUrl: './free-throw.component.scss',
})
export class FreeThrow {
  readonly player = input.required<Player>();
  readonly progress = input.required<Progress>();
  readonly earned = output<string[]>();
  protected readonly p = inject(Pickup);
  protected readonly device = inject(DevicePreferences);
  protected readonly shots = signal<Shot[]>([]);
  protected readonly made = computed(() => this.shots().filter((s) => trajectory(s).made).length);
  protected readonly flying = signal(false);
  protected readonly status = signal('Swipe up toward the hoop or set power and shoot.');
  protected readonly power = signal(55);
  protected readonly saved = signal(false);
  protected readonly ball = signal({ x: 41, y: 56, r: 4.4 });
  protected readonly sound = signal(false);
  private start?: { x: number; y: number };
  private frame = 0;
  protected round = 0;
  private audio?: AudioContext;
  private destroyed = false;
  constructor() {
    try {
      this.sound.set(localStorage.getItem('pf-device-court-sound') === 'true');
    } catch {}
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      cancelAnimationFrame(this.frame);
      void this.audio?.close();
    });
  }
  protected toggleSound() {
    this.sound.update((v) => !v);
    try {
      localStorage.setItem('pf-device-court-sound', String(this.sound()));
    } catch {}
  }
  protected down(e: PointerEvent) {
    if (this.flying() || this.shots().length === 5) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.start = { x: e.clientX, y: e.clientY };
  }
  protected cancel() {
    this.start = undefined;
  }
  protected up(e: PointerEvent) {
    const start = this.start;
    this.start = undefined;
    if (!start) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dy = start.y - e.clientY;
    if (dy < 12) {
      if (Math.abs(dy) < 8) this.shoot();
      return;
    }
    this.shoot({
      aim: Math.max(-1, Math.min(1, ((e.clientX - start.x) * 3) / rect.width)),
      power: Math.min(1, (dy * 2.25) / rect.height),
    });
  }
  protected shoot(shot: Shot = { aim: 0, power: this.power() / 100 }) {
    if (this.flying() || this.shots().length >= 5) return;
    if (this.sound() && typeof AudioContext !== 'undefined') {
      this.audio ??= new AudioContext();
      void this.audio.resume();
    }
    if (!this.shots().length) this.round = this.progress().rounds;
    this.flying.set(true);
    const result = trajectory(shot),
      start = performance.now();
    const reduced =
      this.device.still() || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let hit = false;
    const tick = (time: number) => {
      const t = reduced ? 2 : Math.min(2, (time - start) / 780);
      if (t < 1) {
        this.ball.set({
          x: 41 + (result.x - 41) * t,
          y: 56 + (result.y - 56) * t - 110 * t * (1 - t),
          r: 4.4 - 1.6 * t,
        });
      } else {
        if (!hit) {
          hit = true;
          this.feedback(result.made);
          this.status.set(
            result.made
              ? 'Swish!'
              : Math.abs(shot.aim) > 0.16
                ? 'Off target'
                : shot.power < 0.72
                  ? 'Short · more power'
                  : 'Long · less power',
          );
        }
        const u = t - 1;
        const rim = !result.made && Math.abs(result.x - 50) < 10 && Math.abs(result.y - 28) < 9;
        this.ball.set({
          x: result.x + (result.made ? 0 : (shot.aim < 0 ? -1 : 1) * 20 * u),
          y: Math.min(
            88,
            result.y + (result.made ? 42 : 0) * u + (rim ? 116 : 70) * u * u - (rim ? 50 : 0) * u,
          ),
          r: 2.8 + u,
        });
      }
      if (t < 2) {
        this.frame = requestAnimationFrame(tick);
        return;
      }
      this.ball.set({ x: 41, y: 56, r: 4.4 });
      this.flying.set(false);
      this.shots.update((arr) => [...arr, shot]);
      this.power.set(45 + Math.floor(Math.random() * 20));
      if (this.shots().length === 5) void this.save();
    };
    this.frame = requestAnimationFrame(tick);
  }
  private feedback(made: boolean) {
    if (made) this.device.feedback();
    const ctx = this.audio;
    if (!ctx || !this.sound()) return;
    const gain = ctx.createGain(),
      now = ctx.currentTime;
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    gain.connect(ctx.destination);
    if (made) {
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.33), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2700;
      noise.connect(filter).connect(gain);
      noise.start();
    } else {
      const ring = ctx.createOscillator();
      ring.frequency.value = 423;
      ring.type = 'triangle';
      ring.connect(gain);
      ring.start();
      ring.stop(now + 0.33);
    }
  }
  protected async save() {
    const before = this.progress();
    if (
      !(await this.p.send({ type: 'freeThrow', round: this.round, shots: this.shots() })) ||
      this.destroyed
    )
      return;
    this.saved.set(true);
    const after = this.p.member()?.cardProgress ?? this.progress();
    const prizes = REWARDS.filter((r) => !unlocked(r, before) && unlocked(r, after)).map(
      (r) => 'Unlocked ' + r[0],
    );
    if (prizes.length) this.earned.emit(prizes);
  }
  protected replay() {
    this.shots.set([]);
    this.saved.set(false);
    this.status.set('Ready for your first shot.');
  }
}
