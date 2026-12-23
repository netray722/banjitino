import {
  Component,
  ElementRef,
  OnInit,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, readonly as readOnly } from '@angular/forms/signals';
import { DevicePreferences } from '../../device-preferences';
import { Pickup } from '../../pickup.service';
import { SportIcon } from '../../sport-icon/sport-icon.component';
import { passwordKey } from '../password-key';
import type { LoginOptions, GoogleButton } from '../../../../domain/membership/membership.types';
@Component({
  selector: 'app-sign-in',
  imports: [FormField, SportIcon],
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.scss',
})
export class SignIn implements OnInit {
  protected readonly p = inject(Pickup);
  private readonly device = inject(DevicePreferences);
  readonly link = input(false);
  protected readonly google = signal<GoogleButton | undefined>(undefined);
  private readonly googleButton = viewChild.required<ElementRef<HTMLElement>>('googleButton');
  private readonly values = signal({ email: '', password: '', code: '' });
  protected readonly fields = form(this.values, (f) => readOnly(f.email, () => this.sent()));
  protected readonly options = signal<LoginOptions | undefined>(undefined);
  protected readonly mode = signal<'password' | 'code' | 'reset'>('password');
  protected readonly sent = signal(false);
  protected readonly busy = signal(false);
  protected readonly notice = signal('');
  protected readonly fieldError = signal<{ field: string; message: string } | null>(null);
  private readonly formElement = viewChild<ElementRef<HTMLFormElement>>('signInForm');
  protected readonly error = signal('');
  protected readonly reveal = signal(false);
  private invite = '';

  constructor() {
    effect((onCleanup) => {
      const google = this.google();
      if (!google) return;
      const theme = this.device.light() ? 'outline' : 'outline_dark';
      const el = this.googleButton().nativeElement;
      // Account and security starts collapsed. Wait for a visible width before rendering.
      let renderedWidth = 0;
      const observer = new ResizeObserver(([entry]) => {
        const width = Math.min(400, Math.floor(entry.contentRect.width));
        if (!width || width === renderedWidth) return;
        renderedWidth = width;
        el.replaceChildren();
        google.accounts.id.renderButton(el, {
          theme,
          width: String(width),
          text: 'continue_with',
          size: 'large',
          shape: 'pill',
          logo_alignment: 'center',
        });
      });
      observer.observe(el);
      onCleanup(() => observer.disconnect());
    });
  }

  async ngOnInit() {
    this.invite = this.link() ? '' : (location.hash.match(/^#claim\/([a-f0-9-]+)$/)?.[1] ?? '');
    this.values.update((v) => ({ ...v, email: this.p.member()?.email ?? '' }));
    try {
      const options = await this.p.loginOptions(this.invite);
      this.options.set(options);
      if (options.googleClient && !options.invalid) this.loadGoogle(options.googleClient);
    } catch {
      this.error.set('Could not load sign-in options. Reload to retry.');
    }
  }
  private loadGoogle(client: string) {
    const el = this.googleButton().nativeElement;
    const initialize = () => {
      const google = (window as Window & { google?: GoogleButton }).google;
      if (!google || !el.isConnected) return;
      google.accounts.id.initialize({
        client_id: client,
        callback: (r) => {
          if (el.isConnected) void this.submit(r.credential);
        },
      });
      this.google.set(google);
    };
    if ('google' in window) {
      initialize();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = initialize;
    script.onerror = () => this.error.set('Google is unavailable. Use email to continue.');
    document.head.append(script);
  }
  protected choose(mode: 'password' | 'code' | 'reset') {
    this.reveal.set(false);
    this.fieldError.set(null);
    this.mode.set(mode);
    this.sent.set(false);
    this.error.set('');
    this.notice.set('');
    this.values.update((v) => ({ ...v, code: '', password: '' }));
  }
  protected decline() {
    this.invite = '';
    location.hash = 'court';
    this.options.update((o) => ({ ...o!, player: undefined, invalid: false }));
    this.choose('password');
    const client = this.options()?.googleClient;
    if (client && !this.google()) this.loadGoogle(client);
  }
  private invalid(field: string, message: string) {
    this.fieldError.set({ field, message });
    this.formElement()
      ?.nativeElement.querySelector<HTMLInputElement>('#sign-in-' + field)
      ?.focus();
  }

  protected async submit(google?: string) {
    if (this.busy()) return;
    const purpose = this.link()
      ? 'link'
      : this.invite
        ? 'claim'
        : !google && this.mode() === 'reset'
          ? 'reset'
          : 'login';
    const send = !google && !this.sent() && (purpose !== 'login' || this.mode() === 'code');
    this.fieldError.set(null);
    this.error.set('');
    const { email, password, code } = this.values();
    if (!google) {
      if (!email.trim()) {
        this.invalid('email', 'Enter an email address.');
        return;
      }
      if (
        this.formElement()?.nativeElement.querySelector<HTMLInputElement>('#sign-in-email')
          ?.validity.typeMismatch
      ) {
        this.invalid('email', 'Enter a valid email address.');
        return;
      }
      if (this.sent() && !/^\d{6}$/.test(code)) {
        this.invalid('code', 'Enter the six-digit code.');
        return;
      }
      if (!send && purpose === 'login' && this.mode() === 'password' && !password) {
        this.invalid('password', 'Enter a password.');
        return;
      }
      if (
        !send &&
        purpose !== 'login' &&
        (password || purpose === 'reset') &&
        password.length < 15
      ) {
        this.invalid('password', 'Use at least 15 characters.');
        return;
      }
    }
    this.busy.set(true);
    this.notice.set('');
    try {
      const result = await this.p.authenticate({
        type: send ? 'sendCode' : this.link() ? 'linkAccount' : 'signIn',
        purpose,
        invite: this.invite || undefined,
        ...(google
          ? { google }
          : {
              email: email.trim(),
              passwordKey: !send && password ? await passwordKey(email, password) : undefined,
              code: send ? undefined : code || undefined,
            }),
      });
      if (send) {
        this.sent.set(true);
      } else {
        if (this.invite || this.mode() === 'reset') this.decline();
        this.values.set({ email: '', password: '', code: '' });
        if (!result.pending) location.hash = 'court';
      }
      this.notice.set(result.message ?? '');
      if (this.link() && !send) alert('Account updated. Sign in again.');
    } catch (e) {
      this.error.set(
        (e as { error?: { error?: string } }).error?.error ?? 'Could not sign in. Try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
