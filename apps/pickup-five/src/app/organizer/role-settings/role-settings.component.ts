import { BackStack } from '../../navigation/back-stack';
import { DraftGuard } from '../../navigation/draft-guard.directive';
import { ChoiceSegments } from '../../navigation/choice-segments.component';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Pickup } from '../../pickup.service';
import { PERMISSION_GROUPS, DEFAULT_ROLES, KIOSK_ACTIONS } from '../../../../domain/organizer/access.constants';
import type { AccessRole } from '../../../../domain/organizer/access.types';
import { isAssignableRole } from '../../../../domain/organizer/authorize';

@Component({
  selector: 'app-role-settings',
  imports: [ChoiceSegments, DatePipe, DraftGuard],
  styleUrl: './role-settings.component.scss',
  templateUrl: './role-settings.component.html',
})
export class RoleSettings {
  protected readonly p = inject(Pickup);

  private readonly stack = inject(BackStack);
  protected readonly selected = signal('admin');
  protected readonly groups = PERMISSION_GROUPS;
  protected readonly kiosk = KIOSK_ACTIONS;
  protected readonly roles = computed(() => this.p.settings()?.roles ?? []);
  protected readonly assignable = computed(() => this.roles().filter(isAssignableRole));
  protected readonly assignments = computed(() => this.p.settings()?.assignments ?? []);

  protected readonly current = computed<AccessRole>(
    () =>
      this.roles().find((r) => r.id === this.selected()) ?? { id: '', name: '', permissions: [] },
    {
      equal: (a, b) =>
        a.id === b.id &&
        a.name === b.name &&
        JSON.stringify(a.permissions) === JSON.stringify(b.permissions),
    },
  );
  protected readonly draft = linkedSignal({
    source: () => this.current(),
    computation: (role) => this.permissions(role),
  });
  private permissions(role: AccessRole) {
    const permissions = new Set(role.permissions);
    if (!permissions.has('allStats')) permissions.delete('viewRankings');
    return permissions;
  }
  protected revert() {
    this.draft.set(this.permissions(this.current()));
  }
  protected chooseRole(id: string, picker?: HTMLSelectElement) {
    if (this.stack.discardDrafts()) this.selected.set(id);
    else if (picker) picker.value = this.selected();
  }
  protected togglePermission(key: AccessRole['permissions'][number], box: HTMLInputElement) {
    const list = new Set(this.draft());
    if (key === 'allStats' && !box.checked && list.has('viewRankings')) {
      if (
        !confirm(
          'Remove access to individual statistics and rankings? Both changes take effect when you save permissions.',
        )
      ) {
        box.checked = true;
        return;
      }
      list.delete('viewRankings');
    }
    if (box.checked) list.add(key);
    else list.delete(key);
    this.draft.set(list);
  }
  protected readonly builtin = computed(() =>
    DEFAULT_ROLES.some((r) => r.id === this.current().id),
  );
  protected readonly used = computed(() =>
    this.assignments().some(
      (a) => a.role === this.current().id || a.temporary === this.current().id,
    ),
  );
  protected async save(form: HTMLFormElement, guard: DraftGuard) {
    const values = new FormData(form);
    const name = String(values.get('name')).trim();
    const role = this.current().id || undefined;
    if (
      await this.p.send(
        { type: 'saveRole', role, name, permissions: values.getAll('permission') },
        'Role saved',
      )
    ) {
      guard.saved();
      this.selected.set(this.roles().find((v) => v.name === name)?.id ?? this.selected());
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
  protected async assign(
    id: number,
    role: string,
    duration: string,
    date: string,
    guard: DraftGuard,
  ) {
    if (duration === 'date' && (!date || Date.parse(date) <= Date.now())) {
      this.p.error.set('Choose a future date.');
      return;
    }
    if (!confirm('Change permissions for ' + this.p.label(id) + '?')) return;
    if (
      await this.p.send(
        {
          type: 'assign',
          id,
          role,
          duration,
          until: duration === 'date' ? Date.parse(date) : undefined,
        },
        'Assignment saved',
      )
    )
      guard.saved();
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
