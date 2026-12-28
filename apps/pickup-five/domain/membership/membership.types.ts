import type { Appearance } from '../player-face/appearance.types';
import type { Comparison } from '../shades-of/shades-of.types';
import type { Permission } from '../organizer/access.types';
import type { Key, Line, Score, Role } from '../pickup.types';

export interface LeagueViewer {
  subject: number;
  role: Role;
  owner: boolean;
  can: (...keys: Permission[]) => boolean;
}
export interface MemberSummary {
  roleName?: string;
  presetRole?: string;
  emailBound?: boolean;
  expires?: string;
  temporary?: boolean;
  player: number;
  status: 'claimed' | 'pending' | 'suspended' | 'invited' | 'unclaimed';
  email?: string;
  reclaim?: boolean;
}
export type ChangeDetails =
  | { kind: 'profile'; name: string; jersey: number }
  | {
      kind: 'stat';
      game: number;
      stat: Key;
      value: number;
      original?: number;
      explanation: string;
      version: string;
    };
export interface ChangeRequest {
  id: number;
  player: number;
  details: ChangeDetails;
  decision: 'approved' | 'rejected' | null;
  reason: string | null;
  reviewer: number | null;
}
export interface Matchup {
  id: number;
  wins: number;
  games: number;
}
export interface Participation {
  nights: number;
  games: number;
  seasons: number;
}
export interface PersonalGame {
  order?: number;
  night: number;
  season: number;
  pending?: boolean;
  id: number;
  date: string;
  won: boolean;
  score?: Score;
  stats: Line;
  published: boolean;
}
export interface ProfileDraft {
  positions: string[];
  appearance: Appearance;
}

export interface Membership {
  comparison?: Comparison & { notice?: string };
  playerRoleName?: string;
  appearance?: Appearance;
  email?: string;
  google?: boolean;
  password?: boolean;
  directory?: Record<number, Participation>;
  chemistry?: Matchup[];
  rivals?: Matchup[];
  recovery?: boolean;
  members: MemberSummary[];
  requests: ChangeRequest[];
  games: PersonalGame[];
  attendance: string[];
}
export interface LoginOptions {
  roleName?: string;
  googleClient?: string;
  lockdown: boolean;
  player?: string;
  invalid?: boolean;
  pending?: boolean;
}
export interface LoginResult {
  message?: string;
  pending?: boolean;
}
export interface GoogleButton {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (r: { credential: string }) => void;
      }): void;
      renderButton(el: Element, options: Record<string, string>): void;
    };
  };
}
