import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { PERMISSION_GROUPS, DEFAULT_ROLES, KIOSK_ACTIONS } from '../access.constants';
import type { AccessRole } from '../access.types';

@Component({
  selector: 'app-role-settings',
  imports: [DatePipe],
  styleUrl: './role-settings.component.scss',
  templateUrl: './role-settings.component.html',
})
export class RoleSettings {
  protected readonly p = inject(Pickup);

  protected readonly selected = signal('admin');
  protected readonly groups = PERMISSION_GROUPS;
  protected readonly kiosk = KIOSK_ACTIONS;
  protected readonly roles = computed(() => this.p.settings()?.roles ?? []);
  protected readonly assignable = computed(() =>
    this.roles().filter((r) => !['owner', 'public', 'kiosk'].includes(r.id)),
  );
  protected readonly assignments = computed(() => this.p.settings()?.assignments ?? []);

  protected readonly current = computed<AccessRole>(
    () =>
      this.roles().find((r) => r.id === this.selected()) ?? { id: '', name: '', permissions: [] },
  );
  protected readonly builtin = computed(() =>
    DEFAULT_ROLES.some((r) => r.id === this.current().id),
  );
  protected readonly used = computed(() =>
    this.assignments().some(
      (a) => a.role === this.current().id || a.temporary === this.current().id,
    ),
  );
  protected async save(form: HTMLFormElement) {
    const values = new FormData(form);
    const name = String(values.get('name')).trim();
    const role = this.current().id || undefined;
    if (
      await this.p.send(
        { type: 'saveRole', role, name, permissions: values.getAll('permission') },
        'Role saved',
      )
    ) {
      this.selected.set(this.roles().find((v) => v.name === name)!.id);
    }
  }
  protected async remove() {
    if (
      confirm('Delete ' + this.current().name + '?') &&
      (await this.p.send({ type: 'deleteRole', role: this.current().id }, 'Role deleted'))
    )
      this.selected.set('admin');
  }
  protected name(id: string) {
    return this.roles().find((r) => r.id === id)?.name;
  }
  protected assign(id: number, role: string, duration: string, date: string) {
    if (duration === 'date' && (!date || Date.parse(date) <= Date.now())) {
      this.p.error.set('Choose a future date.');
      return;
    }
    if (confirm('Change permissions for ' + this.p.label(id) + '?'))
      void this.p.send(
        {
          type: 'assign',
          id,
          role,
          duration,
          until: duration === 'date' ? Date.parse(date) : undefined,
        },
        'Assignment saved',
      );
  }
  protected transfer(id: number) {
    if (
      confirm(
        'Transfer sole owner access to ' + this.p.label(id) + '? Current owner sessions will end.',
      )
    )
      void this.p.send({ type: 'transfer', id });
  }
}
