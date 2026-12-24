import { EMPTY, BLANK } from '../pickup.constants';
import type { Game, Night, Play, Teams } from '../pickup.types';
import type { LeagueViewer } from '../membership/membership.types';
import { advancedReport } from './report';
import { clutchAwards } from './game-evidence';
import { impacts } from './impact';
import { comparisons } from './combinations';
import { forgetPlaystyle } from './composition';
import { backup } from '../league-schema';
import type { ModelGame } from './advanced.types';

const owner: LeagueViewer = { subject: 1, owner: true, role: 'admin', can: () => true };
const teams: Teams = [
  [1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10],
];
const game = (more: Partial<Game> = {}): Game => ({
  id: 1,
  teams,
  changes: [],
  winner: 0,
  score: [17, 12],
  ...more,
});
const report = (games: Game[], viewer = owner) =>
  advancedReport(EMPTY, [{ id: 1, date: '2026-01-01', games, free: true } as Night], viewer);
const person: LeagueViewer = {
  subject: 1,
  owner: false,
  role: 'player',
  can: (...keys) => keys.some((k) => ['history', 'lineups', 'ownStats'].includes(k)),
};
const score = (player: number): Play => ({ kind: 'two', player });
function finish() {
  const events: Play[] = [];
  for (let i = 0; i < 8; i++) events.push(score(1), score(6));
  events.push({ kind: 'steal', player: 2, other: 7 }, { ...score(1), other: 2 });
  return game({ score: [18, 16], published: { ...BLANK, events, fullLog: true, complete: true } });
}
it('uses the pre-play score, credits the helper and keeps zero appearances', () => {
  const r = report([finish()]);
  const scorer = r.players.find((p) => p.id === 1)!;
  expect(scorer.clutch).toBe(4);
  expect(scorer.winners).toBe(1);
  expect(r.players[1]).toMatchObject({ clutch: 3.5, steals: 1, assists: 1 });
  expect(r.players[2]).toMatchObject({ appearances: 1, clutch: 0 });
  expect(r.players[6].clutch).toBe(-1.5);
  expect(r.teams[0].run).toBe(2);
  expect(scorer.pts).toBe(100);
  expect(scorer.reb).toBeUndefined();
});
it('counts a complete History timeline that reaches 16–16', () => {
  const g = finish();
  g.published!.fullLog = false;
  const r = report([g]);
  expect(r.players.map((p) => p.appearances)).toEqual(Array(10).fill(1));
  expect(r.players[1]).toMatchObject({ clutch: 3.5, assists: 1 });
  expect(r.teams[0].run).toBe(2);
  expect(report([g], person).players[0]).toMatchObject({ clutch: 4, winners: 1 });
  const restricted = report([g, game({ id: 2 })], { ...person, can: (key) => key === 'ownStats' });
  expect(restricted.players[0]).toMatchObject({
    verifiedGames: 1,
    games: 2,
    appearances: 1,
    logs: [],
  });
  expect(g.published!.fullLog).toBe(false);
});
it('uses the same verified plays for awards and Clutch without returning game logs', () => {
  const g = finish();
  g.published!.fullLog = false;
  const incomplete = finish();
  incomplete.published!.events.pop();
  const games = [g, { ...incomplete, id: 2 }, game({ id: 3 })];
  const awards = clutchAwards([{ date: '2026-01-01', free: true, games } as Night]);
  for (const { id, appearances, clutch, winners, total } of report(games).players) {
    expect(awards.get(id)).toEqual({ appearances, clutch, winners, total });
  }
  expect(awards.get(1)).toMatchObject({ appearances: 1, clutch: 4, winners: 1 });
  expect(clutchAwards([]).size).toBe(0);
});
it('replays an unchecked History lineup change at the recorded boundary', () => {
  const g = finish();
  const change: Play = { kind: 'sub', player: 5, other: 11, score: [12, 12] };
  g.published!.fullLog = false;
  g.published!.events.splice(12, 0, change);
  g.roster = { starters: teams, subs: [[11], []] };
  const r = report([g]);
  expect(r.players.find((p) => p.id === 5)?.appearances).toBe(0);
  expect(r.players.find((p) => p.id === 11)?.appearances).toBe(1);
  change.score = [10, 12];
  expect(report([g]).players.every((p) => p.appearances === 0)).toBe(true);
});
it('does not reconstruct missing scoring plays from hand-entered totals', () => {
  const g = finish();
  g.published!.fullLog = false;
  g.published!.events.pop();
  g.published!.totals = { 1: { pts: 18, fgm: 9, fga: 9 }, 2: { ast: 1 } };
  expect(report([g]).players.every((p) => !p.verifiedGames)).toBe(true);
  g.published!.events = [];
  expect(report([g]).players.every((p) => !p.logs.length)).toBe(true);
  const draft = finish();
  draft.draft = draft.published;
  delete draft.published;
  expect(report([draft]).players.every((p) => !p.logs.length)).toBe(true);
});
it('reconciles timeline changes and does not invent corrected events', () => {
  const g = finish();
  g.published!.totals = { 2: { stl: 2 } };
  const r = report([g]);
  expect(r.players[1].clutch).toBeUndefined();
  expect(r.groups.find((g) => g.ids.length === 5)?.wins).toBe(1);
  g.published!.totals = {};
  expect(report([g]).players[1].clutch).toBe(3.5);
});
it('counts stints separately from full combinations', () => {
  const r = report([
    game({
      winner: 1,
      score: [15, 17],
      changes: [{ kind: 'sub', player: 5, other: 11, score: [10, 2] }],
    }),
  ]);
  const row = (ids: string) => r.groups.find((g) => g.ids.join() === ids);
  expect(row('1,2,3,4,5')).toMatchObject({ pm: 8, games: 0 });
  expect(row('1,2,3,4,11')).toMatchObject({ pm: -10, games: 0 });
  expect(row('1,2,3,4')).toMatchObject({ pm: -2, games: 1, wins: 0 });
  expect(row('5,11')).toBeUndefined();
});
it('counts confirmed groups independently of final scores and roster ordering', () => {
  const r = report([
    game(),
    game({ teams: [[5, 3, 4, 2, 1], teams[1]], id: 2, score: undefined, winner: 1 }),
  ]);
  expect(r.groups.find((x) => x.ids.join() === '1,2,3,4,5')).toMatchObject({
    games: 2,
    wins: 1,
    margin: 5,
    scored: 1,
  });
  const unknown = report([game({ roster: { starters: teams, subs: [[11], []] } })]);
  expect(unknown.groups.every((g) => !g.ids.includes(1))).toBe(true);
});
it('excludes a comeback from four down and includes five down and final runs', () => {
  const r = report([
    game({ score: [17, 5], scoringRun: [-3, -2, 3, 3, 3, 3, 3, 2] }),
    game({ id: 2, score: [17, 4], scoringRun: [-2, -2, 3, 3, 3, 3, 3, 2] }),
  ]);
  expect(r.teams[0]).toMatchObject({ comeback: true, run: 17 });
  expect(r.teams[2].comeback).toBe(false);
});
it('limits personal responses and separates delegated comparisons from owner validation', () => {
  const games = Array.from({ length: 6 }, (_, id) => ({ ...finish(), id }));
  const r = report(games, person);
  expect(r.players.map((p) => p.id)).toEqual([1]);
  expect(r.groups.length).toBe(3);
  expect(r.groups.every((g) => g.ids.includes(1))).toBe(true);
  expect(r.validation).toBeUndefined();
  expect(r.players[0].impact).toBeUndefined();
  expect(r.teams).toEqual([]);
  expect(report(games, { ...owner, owner: false }).coverage).toBeUndefined();
  expect(() => report(games, { ...person, can: () => false })).toThrow(/not permitted/);
});
it('keeps positions and removes playstyles including trashed game snapshots', () => {
  const g = game({
    composition: Object.fromEntries(
      teams.flat().map((id) => [id, { positions: ['Guard', 'Wing'], playstyle: 'Defender' }]),
    ),
  });
  const l = structuredClone(EMPTY);
  l.trash = [{ kind: 'game', game: g, index: 0, parent: 1 }];
  expect(backup.parse(l).trash).toEqual(l.trash);
  expect(report([g]).mixes[0].label.split(' · ')).toHaveLength(5);
  forgetPlaystyle(l, 1);
  expect(g.composition![1]).toEqual({ positions: ['Guard', 'Wing'] });
  expect(report([g]).mixes.find((x) => x.kind === 'Playstyles')?.games).toBe(1);
});
it('requires five observations in both comparison groups', () => {
  const samples = Array.from({ length: 10 }, (_, i) => ({
    team: i < 5 ? [1, 2] : [1, 3],
    eff: i < 5 ? 8 : 4,
  }));
  const m = new Map([[1, samples]]);
  expect(comparisons(m)[0]).toMatchObject({ withEff: 8, withoutEff: 4 });
  samples.pop();
  expect(comparisons(m)).toEqual([]);
});
it('holds out whole dates and refuses to separate inseparable teammates', () => {
  const games: ModelGame[] = Array.from({ length: 30 }, (_, id) => ({
    id,
    teams,
    margin: 5,
    meanScore: 14.5,
    basket: 2,
    date: String(id).padStart(2, '0'),
    scores: new Map(teams.flat().map((i) => [i, i < 6 ? 4 : 3])),
  }));
  const before = impacts(games);
  const last = before.errors.at(-1)!;
  games.at(-1)!.margin = -9;
  const after = impacts(games);
  expect(last.predicted).toBeCloseTo(after.errors.at(-1)!.predicted);
  expect(before.estimates.get(1)?.varied).toBe(false);
  expect(before.validation.adjustedReady).toBe(false);
  const additional = { date: '08', basket: 2, scores: new Map([[11, 8]]) };
  const sub = impacts(games, [...games, additional]).estimates.get(11);
  expect(sub?.boxGames).toBe(1);
  expect(sub?.box).toBeGreaterThan(0);
  expect(sub?.adjusted).toBeUndefined();
});
it('records a blowout winner without awarding clutch credit', () => {
  const g = finish();
  g.published!.events = Array.from({ length: 9 }, () => score(1));
  g.score = [18, 0];
  expect(report([g]).players[0]).toMatchObject({ winners: 1, appearances: 0, clutch: undefined });
});
it('requires a linked winning assist and preserves a valid scoring run after a stat edit', () => {
  const g = finish();
  g.published!.events.at(-1)!.other = undefined;
  g.published!.events.splice(-1, 0, { kind: 'assist', player: 2 });
  expect(report([g]).players[1].assists).toBe(0);
  g.published!.totals = { 2: { ast: 2 } };
  const r = report([g]);
  expect(r.teams[0].run).toBe(2);
  expect(r.players[1].appearances).toBe(0);
});
