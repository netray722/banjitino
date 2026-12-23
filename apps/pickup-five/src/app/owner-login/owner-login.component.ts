import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { SignIn } from '../membership/sign-in/sign-in.component';
import { Pickup } from '../pickup.service';

@Component({
  imports: [FormField, SignIn],
  selector: 'app-owner-login',
  styleUrl: './owner-login.component.scss',
  templateUrl: './owner-login.component.html',
})
export class OwnerLogin {
  protected readonly p = inject(Pickup);
  private readonly credentials = signal({ password: '' });
  protected readonly auth = form(this.credentials, (fields) => required(fields.password));
  protected readonly recovery = computed(() => this.p.page() === 'owner-recovery');
  protected readonly error = signal('');

  protected async unlock() {
    const { password } = this.credentials();
    if (!password || this.p.busy() || !this.p.online()) return;
    this.credentials.set({ password: '' });
    this.error.set('');
    const accepted = await this.p.send({ type: 'login', password });
    if (!accepted) {
      this.error.set(this.p.error());
    } else if (!this.p.owner()) {
      this.error.set('An owner password is required.');
    } else {
      this.p.screen.set(false);
      this.p.route.set('court');
      location.hash = 'court';
    }
  }
}
