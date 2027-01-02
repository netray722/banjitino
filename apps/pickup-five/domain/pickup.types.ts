import type {
  Avatar,
  Appearance as CardAppearance,
  SeasonBorder,
} from './player-face/appearance.types';
import type { Membership } from './membership/membership.types';
import type { AccessRole, SettingsAccess } from './organizer/access.types';
export type Side = 0 | 1;
export type Teams = [number[], number[]];
export type Score = [number, number];
export type Role = 'public' | 'player' | 'admin';
export type JerseyNumber = number | '00';
export interface Player {
  level?: number;
  border?: SeasonBorder;
  playstyle?: CardAppearance['playstyle'];
  jersey?: JerseyNumber;
  archived?: boolean;
  id: number;
  name: string;
  nickname?: string;
  positions: string[];
  rating?: number;
  photo?: string;
  avatar?: Avatar;
}
export interface Spot {
  queue?: 'warming' | 'back';
  id: number;
  ticket: number;
  played: number;
  streak: number;
  returns: number;
}
export type Key =
  | 'pts'
  | 'reb'
  | 'ast'
  | 'stl'
  | 'blk'
  | 'tov'
  | 'fgm'
  | 'fga'
  | 'tpm'
  | 'tpa'
  | 'ftm'
  | 'fta'
  | 'oreb'
  | 'dreb'
  | 'pf'
  | 'pm';
export type Line = Partial<Record<Key, number>>;
export type Lines = Record<number, Line>;
export type Kind =
  | 'two'
  | 'three'
  | 'miss2'
  | 'miss3'
  | 'block'
  | 'assist'
  | 'rebound'
  | 'steal'
  | 'turnover'
  | 'foul'
  | 'offensive'
  | 'shooting'
  | 'free'
  | 'sub';
export interface Play {
  kind: Kind;
  player: number;
  other?: number;
  rebound?: number;
  blocker?: number;
  foul?: number;
  score?: Score;
  made?: number;
  attempts?: number;
  note?: string;
}
export interface Roster {
  starters: Teams;
  subs: Teams;
}
export interface Sheet {
  roster?: Roster;
  events: Play[];
  totals: Lines;
  complete: boolean;
  acknowledged: boolean;
  fullLog: boolean;
}

export type ScoreMode = 'Quick' | 'Live' | 'Advanced';
export interface CourtEvent {
  side: Side;
  kind:
    | 'two'
    | 'three'
    | 'miss2'
    | 'miss3'
    | 'assist'
    | 'steal'
    | 'rebound'
    | 'block'
    | 'turnover'
    | 'foul'
    | 'free';
  player?: number;
  substitutions: number;
}
export interface ScoreTracker {
  mode: ScoreMode;
  basket: 1 | 2;
  events: CourtEvent[];
  undone: CourtEvent[];
}
export interface Game {
  // Read-only Open Night result. Never use this as a scorebook draft.
  sharedBox?: { all: Teams; lines: Lines; complete: boolean };
  // Read-only recording status for staff who cannot see the published sheet.
  recordingStatus?: 'Partial' | 'Complete' | 'Draft';
  scoringRun?: number[];
  composition?: Record<number, Pick<Player, 'positions' | 'playstyle'>>;
  name?: string;
  free?: boolean;
  roster?: Roster;
  basket?: 1 | 2;
  id: number;
  teams: Teams;
  winner: Side;
  score?: Score;
  published?: Sheet;
  draft?: Sheet;
  changes: Play[];
}
export interface Live {
  score?: Score;
  tracker?: ScoreTracker;
  rejoined?: number[];
  teams: Teams;
  changes: Play[];
  original: Spot[];
  out: number[];
  protected: Spot[];
  staying: number[];
}
export interface Rotation {
  departed: Spot[];
  spots: Spot[];
  stay: number[];
  color: Side;
  active?: Live;
  proposal?: Teams;
}
export interface LineupChange {
  teams: Teams;
  stay: number[];
  positions: Pick<Spot, 'id' | 'ticket' | 'queue'>[];
  kind: 'swap' | 'rebalance';
}
export interface Night extends Rotation {
  setup?: Pick<ScoreTracker, 'mode' | 'basket'>;
  review?: { history: LineupChange[]; held?: Teams };
  id: number;
  /** Zero identifies a night outside every season. Season IDs are positive. */
  season: number;
  date: string;
  name: string;
  closed: boolean;
  free: boolean;
  attendance: number[];
  serial: number;
  games: Game[];
  undo?: Rotation;
}
export interface Awards {
  games: number;
  field: number;
  three: number;
  win: number;
}
export interface Season {
  /** Snapshot-only change marker for ranking viewers with filtered game history. */
  awardVersion?: string;
  cardEdition?: number;
  layout?: 'Arena' | 'Ticket' | 'Blacktop';
  id: number;
  name: string;
  start: string;
  end?: string;
  archive?: BoardRow[];
}
export type TrashItem =
  | { kind: 'season'; season: Season; nights: Night[] }
  | { kind: 'night'; night: Night }
  | { kind: 'game'; game: Game; parent: number; index: number };
export interface MvpMinimums {
  games: number;
  attendance: number;
  coverage: number;
}
export interface League {
  advancedMinimums?: import('./advanced/advanced.types').AdvancedMinimums;
  mvpMinimums?: MvpMinimums;
  trash?: TrashItem[];
  players: Player[];
  seasons: Season[];
  nights: Night[];
  serial: number;
  minimums: [Awards, Awards];
  previous: Record<string, number[]>;
}
export interface Snapshot {
  membership?: Membership;
  permissionsKey?: string;
  lockdown?: boolean;
  owner?: boolean;
  access?: AccessRole;
  settings?: SettingsAccess;
  subject?: number;
  league: League;
  role: Role;
  revision: number;
}
export interface Appearance {
  id: number;
  night: number;
  game: number;
  side: Side;
  won: boolean;
  stats: Line;
  complete: boolean;
  teammates: number[];
  rivals: number[];
  margin?: number;
}
export interface BoardRow {
  awardStats?: { clutch?: number; appearances: number; winners: number; total: number };
  defense?: { games: number; average?: number };
  improvement?: number;
  id: number;
  gp: number;
  wins: number;
  complete: number;
  attendance: number;
  totals: Line;
  averages: Line;
  coverage: Line;
  advanced: Record<string, number | undefined>;
  raw: (number | null)[];
  percentiles: number[];
  weights: number[];
  eligible: boolean;
  mvp: number;
  rank: number;
  movement: number;
  games: Appearance[];
}
export interface Rating {
  ability: number;
  form: number;
}
export interface AbilityRating extends Rating {
  gp: number;
  complete: number;
  calculated: number;
  components: { score: number | null; points: number }[];
}
export interface AbilityReport {
  ratings: Record<number, AbilityRating>;
  checkedIn: number[];
}
export interface Split {
  teams: Teams;
  similarity: number;
  roles: number;
  variety: number;
  value: number;
}
export type Command = Record<string, unknown> & { type: string };
