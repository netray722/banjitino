import { DraftGuard } from '../navigation/draft-guard.directive';
import { BackStack } from '../navigation/back-stack';
import { SectionMemory } from '../navigation/section-memory.directive';
import { Component, inject, computed, signal, input } from '@angular/core';
import { Pickup } from '../pickup.service';
import { ProfileBadge } from '../profile-badge/profile-badge.component';
import { POSITIONS } from '../../../domain/pickup.constants';
import { availableNumbers } from '../../../domain/jersey-numbers';
import { PlayerEditor } from './player-editor/player-editor.component';
import { OwnerJersey } from '../membership/owner-jersey/owner-jersey.component';
import type { Player } from '../../../domain/pickup.types';
import { hasGameHistory } from '../../../domain/players/player-history';

@Component({
  selector: 'app-check-in',
  imports: [DraftGuard, SectionMemory, ProfileBadge, PlayerEditor, OwnerJersey],
  templateUrl: './check-in.component.html',
  styleUrl: './check-in.component.scss',
})
export class CheckIn {
  protected readonly p = inject(Pickup);
  private readonly stack = inject(BackStack);
  readonly management = input(false);
  protected readonly roles = POSITIONS;
  protected readonly search = signal('');
  protected readonly editing = signal(0);
  protected readonly showingArchive = signal(false);
  protected readonly numbers = computed(() => availableNumbers(this.p.activePlayers()));
  protected readonly registrationError = signal('');
  protected readonly registering = signal<'only' | 'checkIn' | null>(null);
  protected readonly chosen = signal('');
  protected readonly status = signal('All');
  protected readonly allNumbers = computed(() =>
    this.numbers().some((n) => n >= 100)
      ? this.numbers()
      : Array.from({ length: 100 }, (_, i) => i),
  );
  protected readonly players = computed(() =>
    this.p
      .activePlayers()
      .filter(
        (v) =>
          v.id === this.editing() ||
          !this.p.night() ||
          this.status() === 'All' ||
          this.checked().has(v.id) === (this.status() === 'Here'),
      )
      .sort(
        (a, b) =>
          Number(this.checked().has(a.id)) - Number(this.checked().has(b.id)) ||
          a.name.localeCompare(b.name),
      )
      .filter(
        (v) =>
          v.id === this.editing() ||
          (v.name + ' ' + this.p.label(v.id))
            .toLowerCase()
            .includes(this.search().trim().toLowerCase()),
      ),
  );
  protected readonly archived = computed(() => this.p.league().players.filter((p) => p.archived));
  protected readonly checked = computed(() => new Set(this.p.night()?.spots.map((v) => v.id)));
  protected editPlayer(id: number) {
    const next = this.editing() === id ? 0 : id;
    if (this.stack.discardDrafts()) this.editing.set(next);
  }
  protected chooseNumber(field: HTMLInputElement, value: string) {
    this.chosen.set(value);
    field.value = value;
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }
  protected async register(node: HTMLFormElement, event: SubmitEvent, guard: DraftGuard) {
    if (this.p.busy()) return;
    const f = new FormData(node);
    const checkIn = event.submitter?.getAttribute('value') === 'checkIn';
    this.registrationError.set('');
    this.registering.set(checkIn ? 'checkIn' : 'only');
    const saved = await this.p.send(
      {
        type: 'register',
        checkIn,
        player: {
          name: f.get('name'),
          nickname: f.get('nickname'),
          positions: f.getAll('position'),
          jersey: f.get('jersey') === '' ? undefined : Number(f.get('jersey')),
        },
      },
      checkIn ? 'Registered and checked in' : 'Player registered',
    );
    this.registering.set(null);
    if (!saved) {
      this.registrationError.set(this.p.takeError('Could not register this player. Try again.'));
    } else {
      node.reset();
      node.querySelector<HTMLInputElement>('[name=jersey]')!.value = '';
      this.chosen.set('');
      guard.saved();
      this.search.set('');
      this.status.set('All');
      node.closest('details')?.removeAttribute('open');
    }
  }
  protected toggle(id: number) {
    const leaving = this.checked().has(id);
    if (
      !leaving ||
      confirm('Check out ' + this.p.name(id) + '? If playing, their spot will be refilled.')
    )
      void this.p.send(
        { type: leaving ? 'checkout' : 'checkIn', id },
        leaving ? 'Checked out' : 'Checked in',
      );
  }
  protected archive(id: number) {
    const member = this.p.member()?.members.find((m) => m.player === id);
    return (
      member?.status === 'claimed' ||
      member?.status === 'suspended' ||
      hasGameHistory(this.p.league(), id)
    );
  }
  protected remove(player: Player) {
    const archived = this.archive(player.id);
    const message = archived
      ? 'Archive ' +
        player.name +
        '? Game history stays available and the jersey number will be released.'
      : 'Permanently delete ' +
        player.name +
        '? This player has no game history. This cannot be undone.';
    if (confirm(message))
      void this.p.send(
        { type: 'deletePlayer', id: player.id },
        archived ? 'Player archived' : 'Player deleted',
      );
  }
  protected restoreNumbers(player: Player) {
    return availableNumbers(this.p.league().players, player.id);
  }
}
