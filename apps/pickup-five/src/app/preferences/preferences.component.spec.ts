import { TestBed } from '@angular/core/testing';
import { DevicePreferences } from '../device-preferences';
import { Preferences } from './preferences.component';

describe('Device preferences', () => {
  afterEach(() => {
    for (const key of ['large', 'compact', 'still', 'haptic', 'theme', 'mode', 'me']) {
      localStorage.removeItem('pf-device-' + key);
    }
    vi.unstubAllGlobals();
  });

  it('applies and persists spacing, then resets just the display and feedback choices', async () => {
    const device = TestBed.inject(DevicePreferences);
    device.setMode('Live');
    device.identify(17);
    device.setTheme('System');
    device.toggle('still');
    device.toggle('haptic');
    device.toggle('large');
    const fixture = TestBed.createComponent(Preferences);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const compact = [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Compact spacing'),
    )!;
    compact.click();
    await fixture.whenStable();
    expect(compact.getAttribute('aria-checked')).toBe('true');
    expect(device.large()).toBe(true);
    expect(localStorage.getItem('pf-device-compact')).toBe('true');
    el.querySelector<HTMLButtonElement>('.reset')!.click();
    const restored = TestBed.runInInjectionContext(() => new DevicePreferences());
    expect([
      restored.theme(),
      restored.large(),
      restored.compact(),
      restored.still(),
      restored.haptic(),
    ]).toEqual(['Dark', false, false, false, true]);
    expect([restored.me(), restored.mode()]).toEqual([17, 'Live']);
  });

  it.each([true, false])('shows haptics only with vibration support (%s)', async (supported) => {
    vi.stubGlobal('navigator', { vibrate: supported ? vi.fn() : undefined });
    const fixture = TestBed.createComponent(Preferences);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.includes('Haptic feedback')).toBe(supported);
  });
});
