import { Injectable, inject } from '@angular/core';
import { apply } from '../../../domain/league';
import { practiceNight } from '../../../domain/court/practice-night';
import type { AccessRole } from '../../../domain/organizer/access.types';
import type { Command } from '../../../domain/pickup.types';
import { Pickup } from '../pickup.service';
import { BackStack } from '../navigation/back-stack';

// Only the practice component tree receives this instance. Even a delayed event
// from a destroyed practice screen cannot reach the live command handler.
@Injectable()
export class PracticePickup extends Pickup {
  private readonly live = inject(Pickup, { skipSelf: true });
  private readonly back = inject(BackStack);
  private readonly organizer: AccessRole = {
    id: 'practice',
    name: 'Practice',
    permissions: [
      'register',
      'checkIn',
      'checkout',
      'court',
      'history',
      'lineups',
      'allStats',
      'teams',
      'finish',
      'closeNight',
      'result',
      'recordStats',
      'editStats',
      'publishStats',
    ],
  };
  override get practicing() {
    return true;
  }

  constructor() {
    super();
    const setup = this.live.practiceSetup();
    if (!setup || !this.live.owner()) throw Error('Owner access required.');
    const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
    this.state.set({
      league: practiceNight(this.live.league(), setup, date),
      revision: 0,
      role: 'admin',
      access: this.organizer,
      lockdown: false,
    });
    this.online.set(true);
    this.loading.set(false);
    this.go(setup.scenario === 'check-in' ? 'check-in' : 'court');
  }

  go(page: 'court' | 'check-in' | 'history') {
    if (!this.back.discardDrafts()) return;
    this.route.set(page);
    this.editing.set(0);
    this.error.set('');
    window.scrollTo(0, 0);
  }

  override showNight(id: number, game = 0) {
    this.feed.reset(0, id, game);
    this.go('history');
  }

  override async send(data: Command, msg = '') {
    if (!this.live.owner() || !this.live.practiceSetup()) return false;
    this.error.set('');
    try {
      const s = this.state();
      if (data.type === 'viewGame' && this.can('allStats')) return true;
      // Apply to a copy so a failed validation cannot leave a partially edited night.
      const league = apply(structuredClone(s.league), data, s.role, s.access!.permissions);
      this.state.set({ ...s, league, revision: s.revision + 1 });
      this.message.set(msg);
      if (msg)
        setTimeout(() => {
          if (this.message() === msg) this.message.set('');
        }, 2500);
      return true;
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not update practice.');
      return false;
    }
  }
}
