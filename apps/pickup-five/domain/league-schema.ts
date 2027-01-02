import { z } from 'zod';
import { reviewFile } from './history/review-file';
import { PLAYSTYLES } from './player-face/catalog.constants';
import { KEYS, POSITIONS } from './pickup.constants';
const number = z.int().nonnegative();
const id = number.positive();
const name = z.string().trim().min(1).max(60);
const date = z.iso.date();
const side = z.union([z.literal(0), z.literal(1)]);
const ids = z.array(id);
const starters = z
  .tuple([ids.min(1), ids.min(1)])
  .refine((t) => new Set(t.flat()).size === t.flat().length);
const roster = z.object({ starters, subs: z.tuple([ids, ids]) }).refine((r) => {
  const players = [...r.starters.flat(), ...r.subs.flat()];
  return new Set(players).size === players.length;
});
const teams = z
  .tuple([ids.length(5), ids.length(5)])
  .refine((t) => new Set(t.flat()).size === 10, 'Choose ten distinct players.');
const score = z.tuple([number, number]).optional();
const play = z.object({
  kind: z.enum([
    'two',
    'three',
    'miss2',
    'miss3',
    'assist',
    'block',
    'rebound',
    'steal',
    'turnover',
    'foul',
    'offensive',
    'shooting',
    'free',
    'sub',
  ]),
  player: z.int().refine((n) => n !== 0),
  other: id.optional(),
  rebound: id.optional(),
  blocker: id.optional(),
  foul: id.optional(),
  score,
  made: number.optional(),
  attempts: number.optional(),
  note: z.string().max(100).optional(),
});
const changes = z.array(play.refine((p) => p.kind === 'sub'));
const line = z.partialRecord(z.enum(KEYS.filter((k) => k !== 'pm')), number);
const sheet = z.object({
  roster: roster.optional(),
  events: z.array(play),
  totals: z.record(z.string().regex(/^[1-9]\d*$/), line),
  complete: z.boolean(),
  fullLog: z.boolean(),
  acknowledged: z.boolean(),
});
export const jersey = z.union([number.max(999), z.literal('00')]);
const player = z.object({
  jersey: jersey.optional(),
  name,
  nickname: z.string().trim().max(40).optional(),
  positions: z.array(z.enum(POSITIONS)).max(3),
  rating: id.max(5).optional(),
  photo: z
    .string()
    .regex(/^[a-f0-9-]{36}$/)
    .optional(),
});

const basket = z.union([z.literal(1), z.literal(2)]);
const mode = z.enum(['Quick', 'Live', 'Advanced']);
const courtEvent = z.object({
  side,
  kind: z.enum([
    'two',
    'three',
    'miss2',
    'miss3',
    'assist',
    'steal',
    'rebound',
    'block',
    'turnover',
    'foul',
    'free',
  ]),
  player: id.optional(),
  substitutions: number,
});
const tracker = z.object({
  mode,
  basket,
  events: z.array(courtEvent).max(1000),
  undone: z.array(courtEvent).max(1000),
});
const game = z.object({
  scoringRun: z.array(z.int().min(-3).max(3)).max(1000).optional(),
  composition: z
    .record(
      z.string().regex(/^[1-9]\d*$/),
      z.object({
        positions: player.shape.positions,
        playstyle: z.enum(PLAYSTYLES).optional(),
      }),
    )
    .optional(),
  name: name.optional(),
  free: z.boolean().optional(),
  roster: roster.optional(),
  basket: basket.optional(),
  id,
  teams: starters,
  changes,
  winner: side,
  score,
  published: sheet.optional(),
  draft: sheet.optional(),
});
const position = z.object({ id, ticket: number, queue: z.enum(['warming', 'back']).optional() });
const spots = z.array(position.extend({ played: number, streak: number, returns: number }));
const review = z.object({
  history: z.array(
    z.object({
      teams,
      stay: ids,
      positions: z.array(position).max(2),
      kind: z.enum(['swap', 'rebalance']),
    }),
  ),
  held: z
    .tuple([ids.max(5), ids.max(5)])
    .refine((t) => new Set(t.flat()).size === t.flat().length)
    .optional(),
});
const rotation = z.object({
  spots,
  departed: spots,
  stay: ids,
  color: side,
  proposal: teams.optional(),
  active: z
    .object({
      teams,
      changes,
      tracker: tracker.optional(),
      original: spots,
      out: ids,
      protected: spots,
      staying: ids,
      rejoined: ids.optional(),
    })
    .optional(),
});
const night = rotation.extend({
  setup: z.object({ mode, basket }).optional(),
  review: review.optional(),
  id,
  name,
  season: number,
  closed: z.boolean(),
  date,
  free: z.boolean(),
  attendance: ids,
  serial: number,
  games: z.array(game),
  undo: rotation.optional(),
});
const awards = z.object({ games: id, field: id, three: id, win: id });
const mvpMinimums = z
  .object({ games: id, attendance: number.max(100), coverage: number.max(100) })
  .optional();
const minimums = z.tuple([awards, awards]);
const values = z.partialRecord(z.enum(KEYS), z.number());
const archived = z.object({
  id,
  gp: number,
  wins: number,
  complete: number,
  attendance: z.number(),
  totals: values,
  averages: values,
  coverage: values,
  advanced: z.record(z.string(), z.number()),
  raw: z.array(z.number().nullable()),
  percentiles: z.array(z.number()),
  weights: z.array(z.number()),
  eligible: z.boolean(),
  mvp: z.number(),
  rank: number,
  movement: z.int(),
  games: z.array(
    z.object({
      id,
      night: id,
      game: id,
      side,
      won: z.boolean(),
      stats: values,
      complete: z.boolean(),
      teammates: ids,
      rivals: ids,
      margin: z.number().optional(),
    }),
  ),
});
const layout = z.enum(['Arena', 'Ticket', 'Blacktop']).optional();
const season = z.object({
  cardEdition: z.int().positive().optional(),
  layout,
  id,
  name,
  start: date,
  end: date.optional(),
  archive: z.array(archived).optional(),
});
const minimumGames = id.max(10000);
export const advancedMinimums = z.strictObject({
  box: minimumGames,
  adjusted: minimumGames,
  clutch: minimumGames,
  small: minimumGames,
  large: minimumGames,
});
export const backup = z.object({
  advancedMinimums: advancedMinimums.optional(),
  players: z.array(player.extend({ id, archived: z.boolean().optional() })),
  seasons: z.array(season),
  trash: z
    .array(
      z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('season'), season, nights: z.array(night) }),
        z.object({ kind: z.literal('night'), night }),
        z.object({ kind: z.literal('game'), game, parent: id, index: number }),
      ]),
    )
    .optional(),
  nights: z.array(night),
  serial: number,
  mvpMinimums,
  minimums,
  previous: z.record(z.string().regex(/^\d+$/), ids),
});
export const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('register'), player, checkIn: z.boolean().optional() }),
  z.object({ type: z.literal('deletePlayer'), id }),
  z.object({ type: z.literal('restorePlayer'), id, jersey: jersey.optional() }),
  z.object({ type: z.literal('profile'), id, player }),
  z.object({ type: z.literal('merge'), id, duplicate: id }),
  z.object({ type: z.literal('season'), name, date }),
  z.object({ type: z.literal('closeSeason'), id, date }),
  z.object({ type: z.literal('archive'), id }),
  z.object({
    type: z.literal('night'),
    name,
    date,
    free: z.boolean(),
    season: number,
    historical: z.boolean(),
  }),
  z.object({
    type: z.literal('backfill'),
    id,
    teams: starters,
    subs: z.tuple([ids, ids]).optional(),
    name: name.optional(),
    winner: side,
    score,
  }),
  z.object({ type: z.literal('pastSeason'), name, start: date, end: date }),
  z.object({ type: z.literal('editSeason'), id, name, start: date, end: date.optional() }),
  z.object({ type: z.literal('editNight'), id, name, date, season: number }),
  z.object({
    type: z.literal('editGame'),
    id,
    name: name.optional(),
    night: id,
    index: number.optional(),
  }),
  z.object({ type: z.literal('removeHistory'), id }),
  z.object({ type: z.literal('restoreHistory'), id }),
  z.object({ type: z.literal('purgeHistory'), id }),
  z.object({ type: z.literal('result'), id, winner: side, score }),
  z.object({
    type: z.literal('importDrafts'),
    id,
    file: reviewFile,
    targets: z
      .array(z.strictObject({ id, replace: z.boolean() }))
      .min(1)
      .max(100),
  }),
  z.object({
    type: z.literal('sheet'),
    id,
    sheet,
    publish: z.boolean(),
    useRecorded: z.boolean().optional(),
  }),
  z.object({ type: z.literal('minimums'), minimums, mvpMinimums }),
  z.object({ type: z.literal('restore'), data: backup }),
  z.object({ type: z.enum(['checkIn', 'checkout', 'sub']), id: z.int(), score }),
  z.object({ type: z.enum(['closeNight', 'cancel', 'undo', 'rebalance', 'undoSwap']) }),
  z.object({ type: z.literal('start'), mode: mode.optional(), basket: basket.optional() }),
  z.object({ type: z.literal('score'), event: courtEvent }),
  z.object({ type: z.literal('correctPlay'), direction: z.enum(['undo', 'redo']) }),
  z.object({ type: z.literal('swap'), a: id, b: id }),
  z.object({ type: z.literal('finish'), winner: side, score }),
]);
