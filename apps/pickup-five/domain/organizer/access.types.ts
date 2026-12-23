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
  temporary?: string | null;
  until_ms?: number | null;
  night?: number | null;
  season?: number | null;
}
export interface Activity {
  id: number;
  actor: string;
  summary: string;
  time: number;
}
export interface SettingsAccess {
  prior?: Assignment[];
  roles: AccessRole[];
  assignments: Assignment[];
}
