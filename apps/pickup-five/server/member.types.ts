import type { AccessRole, Assignment, Permission } from '../domain/organizer/access.types';
import type { Role, League } from '../domain/pickup.types';
import type { Env } from './pickup-env.types';
export interface MemberRow extends Assignment {
  status: 'pending' | 'claimed' | 'suspended';
  email: string;
  appearance: string | null;
  card_nights: number;
  free_throw: string | null;
  reactions_enabled: number;
  google: string | null;
  password: string | null;
}
export interface SessionRow {
  revision: number;
  roles: string | null;
  lockdown: number;
  player: number | null;
  elevated: number | null;
  kiosk: number | null;
  role: string | null;
  temporary: string | null;
  until_ms: number | null;
  night: number | null;
  season: number | null;
  status: string | null;
}
export interface Context {
  db: D1Database;
  env: Env;
  request: Request;
  token: string;
  now: number;
  revision: number;
  lockdown: boolean;
  roles: AccessRole[];
  role: Role;
  subject: number;
  owner: boolean;
  access: AccessRole;
  assigned?: AccessRole;

  can: (...permissions: Permission[]) => boolean;
}
export interface Transaction extends Context {
  autoClaim?: { player: number; role: string };
  league: League;
  writer: string;
  statements: D1PreparedStatement[];
  key?: string;
  saveLeague: boolean;
}
export interface ReviewRow {
  id: number;
  player: number;
  details: string;
  decision: 'approved' | 'rejected' | null;
  reason: string | null;
  reviewer: number | null;
}
