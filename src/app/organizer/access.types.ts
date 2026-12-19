import type { PERMISSION_GROUPS } from './access.constants';
export type Permission = (typeof PERMISSION_GROUPS)[number]['actions'][number][0];
export interface AccessRole {
  id: string;
  name: string;
  permissions: Permission[];
}
export interface Assignment {
  player: number;
  role: string;
}
export interface Activity {
  id: number;
  actor: string;
  summary: string;
  time: number;
}
export interface SettingsAccess {
  roles: AccessRole[];
  assignments: Assignment[];
}
