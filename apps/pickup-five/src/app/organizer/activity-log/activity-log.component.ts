import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { Pickup } from '../../pickup.service';
import type { Activity } from '../../../../domain/organizer/access.types';
@Component({
  selector: 'app-activity-log',
  imports: [DatePipe],
  styleUrl: './activity-log.component.scss',
  templateUrl: './activity-log.component.html',
})
export class ActivityLog implements OnInit {
  protected readonly p = inject(Pickup);
  protected readonly entries = signal<Activity[]>([]);
  protected readonly filter = signal('');
  protected readonly filtered = computed(() =>
    this.entries().filter((e) =>
      (e.actor + ' ' + e.summary).toLowerCase().includes(this.filter().toLowerCase()),
    ),
  );
  protected readonly more = signal(false);
  protected readonly loading = signal(false);
  ngOnInit() {
    void this.load();
  }
  protected async load(older = false) {
    this.loading.set(true);
    try {
      const entries = await this.p.activity(older ? this.entries().at(-1)?.id : undefined);
      this.entries.set(older ? [...this.entries(), ...entries] : entries);
      this.more.set(entries.length === 50);
    } catch {
      this.p.error.set('Could not load the activity log.');
    } finally {
      this.loading.set(false);
    }
  }
}
