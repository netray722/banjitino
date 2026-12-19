import { DatePipe } from '@angular/common';
import { Component, inject, signal, OnInit } from '@angular/core';
import { Pickup } from '../../pickup.service';
import type { Activity } from '../access.types';
@Component({
  selector: 'app-activity-log',
  imports: [DatePipe],
  styleUrl: './activity-log.component.scss',
  templateUrl: './activity-log.component.html',
})
export class ActivityLog implements OnInit {
  protected readonly p = inject(Pickup);
  protected readonly entries = signal<Activity[]>([]);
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
