import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DevicePreferences {
  readonly themes = ['Dark', 'Light', 'System'] as const;
  readonly supportsHaptics = typeof navigator.vibrate === 'function';
  private readonly media = window.matchMedia?.('(prefers-color-scheme: light)');
  private readonly system = signal(this.media?.matches ?? false);
  readonly theme = signal(this.read('theme', 'Dark'));
  readonly large = signal(this.read('large') === 'true');
  readonly compact = signal(this.read('compact') === 'true');
  readonly still = signal(this.read('still') === 'true');
  readonly haptic = signal(this.read('haptic', 'true') === 'true');
  readonly me = signal(Number(this.read('me', '0')));
  readonly mode = signal(this.read('mode', 'Quick'));
  readonly light = computed(
    () => this.theme() === 'Light' || (this.theme() === 'System' && this.system()),
  );
  constructor() {
    const listener = () => this.system.set(!!this.media?.matches);
    this.media?.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => this.media?.removeEventListener('change', listener));
  }
  private read(key: string, fallback = 'false') {
    try {
      return localStorage.getItem('pf-device-' + key) ?? fallback;
    } catch {
      return fallback;
    }
  }
  private save(key: string, value: string) {
    try {
      localStorage.setItem('pf-device-' + key, value);
    } catch {
      /* Storage may be unavailable in private browsing. */
    }
  }
  setTheme(value: string) {
    this.theme.set(value);
    this.save('theme', value);
  }
  setMode(value: string) {
    this.mode.set(value);
    this.save('mode', value);
  }
  identify(id: number) {
    this.me.set(id);
    this.save('me', String(id));
  }
  toggle(key: 'large' | 'compact' | 'still' | 'haptic') {
    this[key].update((v) => !v);
    this.save(key, String(this[key]()));
  }
  resetPreferences() {
    this.setTheme('Dark');
    for (const key of ['large', 'compact', 'still', 'haptic'] as const) {
      const value = key === 'haptic';
      this[key].set(value);
      this.save(key, String(value));
    }
  }
  feedback() {
    if (this.haptic()) navigator.vibrate?.(15);
  }
}
