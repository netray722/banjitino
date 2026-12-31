import { z } from 'zod';
export const shotLabels = {
  zone: ['at rim', 'paint', 'short midrange', 'long two', 'three'],
  movement: ['stationary', 'cut', 'relocation', 'off-screen'],
  dribbles: ['0', '1', '2', '3–6', '7+'],
  technique: ['layup', 'floater', 'jump shot', 'hook', 'dunk', 'tip-in'],
  action: ['catch-and-shoot', 'pull-up', 'drive', 'post-up', 'putback'],
  pressure: ['wide open', 'open', 'contested', 'heavily contested'],
  screen: ['on ball', 'off ball', 'pick and roll', 'pick and pop', 'no screen'],
  phase: ['fast break', 'early offense', 'half court'],
  spacing: ['five out', 'four out', 'three out', 'crowded paint'],
  contest: ['primary', 'help', 'multiple', 'none'],
  recovery: ['loose ball', 'offensive rebound', 'steal'],
} as const;

const id = z.int().positive();
const seconds = z.number().min(0).max(604800);
const slot = z.string().regex(/^[WB][1-5]$/);
const kinds = [
  'shot',
  'assist',
  'rebound',
  'controlled tip',
  'team rebound',
  'block',
  'turnover',
  'steal',
  'foul',
  'shooting foul',
  'offensive foul',
  'check',
  'dispute',
  'other',
] as const;
const details = z.strictObject({
  zone: z.enum(shotLabels.zone).optional(),
  movement: z.enum(shotLabels.movement).optional(),
  dribbles: z.enum(shotLabels.dribbles).optional(),
  technique: z.enum(shotLabels.technique).optional(),
  action: z.enum(shotLabels.action).optional(),
  pressure: z.enum(shotLabels.pressure).optional(),
  screen: z.enum(shotLabels.screen).optional(),
  phase: z.enum(shotLabels.phase).optional(),
  spacing: z.enum(shotLabels.spacing).optional(),
  contest: z.enum(shotLabels.contest).optional(),
  recovery: z.enum(shotLabels.recovery).optional(),
  defender: id.optional(),
});
const play = z.strictObject({
  at: seconds,
  team: z.enum(['white', 'black', 'unknown']),
  player: id.nullable(),
  kind: z.enum(kinds),
  points: z.union([z.literal(2), z.literal(3), z.null()]),
  outcome: z.enum(['made', 'missed', 'other']),
  details: details.optional(),
});
export const studioReport = z
  .strictObject({
    format: z.literal('pickup-five-game'),
    version: z.literal(1),
    date: z.iso.date(),
    number: id,
    start: seconds,
    end: seconds,
    starters: z.record(slot, id),
    substitutions: z.array(z.strictObject({ slot, at: seconds, player: id })).max(200),
    plays: z.array(play).max(2000),
    score: z.tuple([z.int().nonnegative(), z.int().nonnegative()]),
  })
  .superRefine((r, c) => {
    const fail = (message: string) => c.addIssue({ code: 'custom', message });
    const active = { ...r.starters };
    if (
      Object.keys(active).length !== 10 ||
      new Set(Object.values(active)).size !== 10 ||
      r.start >= r.end
    )
      return fail('Confirm ten different starters and the game interval.');
    const sides = new Map(Object.entries(active).map(([s, p]) => [p, s[0]]));
    let cursor = r.start;
    for (const sub of r.substitutions) {
      if (
        sub.at <= r.start ||
        sub.at < cursor ||
        sub.at >= r.end ||
        Object.values(active).includes(sub.player) ||
        (sides.has(sub.player) && sides.get(sub.player) !== sub.slot[0])
      )
        return fail('Check the substitutions.');
      active[sub.slot] = sub.player;
      sides.set(sub.player, sub.slot[0]);
      cursor = sub.at;
    }
    Object.assign(active, r.starters);
    cursor = r.start;
    const total = [0, 0];
    let index = 0;
    for (const p of r.plays) {
      if (p.at < cursor || p.at >= r.end) return fail('Check play order and timestamps.');
      cursor = p.at;
      while (r.substitutions[index]?.at <= cursor) {
        const sub = r.substitutions[index++];
        active[sub.slot] = sub.player;
      }
      if (p.team === 'unknown' && (p.kind !== 'other' || p.player !== null))
        return fail('Resolve the team first.');
      const side = p.team === 'white' ? 0 : 1;
      if (
        p.player !== null &&
        !Object.entries(active).some(([s, v]) => v === p.player && s.startsWith(side ? 'B' : 'W'))
      )
        return fail('Check the credited player and lineup.');
      if (p.kind === 'shot') {
        if (
          p.details?.defender &&
          !Object.entries(active).some(
            ([s, v]) => v === p.details?.defender && s.startsWith(side ? 'W' : 'B'),
          )
        )
          return fail('Choose an opposing defender.');
        if (
          !p.points ||
          p.outcome === 'other' ||
          (p.details?.zone && (p.points === 3) !== (p.details.zone === 'three'))
        )
          return fail('Check shot outcome, zone and value.');
        if (p.outcome === 'made') total[side] += p.points;
      } else if (
        p.points !== null ||
        p.details ||
        (p.kind === 'dispute') === (p.outcome === 'other')
      )
        return fail('Check the non-scoring play.');
      if (p.kind === 'team rebound' && p.player !== null)
        return fail('Team rebounds cannot have an individual credit.');
      if (!p.player && !['team rebound', 'check', 'dispute', 'other'].includes(p.kind))
        return fail('Resolve missing individual credits first.');
    }
    if (total.some((n, i) => n !== r.score[i]) || total[0] === total[1])
      fail('Check the final score and winner.');
  });
export type StudioReport = z.infer<typeof studioReport>;
export function playingTime(report: StudioReport) {
  const seconds = new Map<number, number>();
  const active = { ...report.starters };
  let cursor = report.start;
  const add = (until: number) => {
    for (const p of Object.values(active)) seconds.set(p, (seconds.get(p) ?? 0) + until - cursor);
    cursor = until;
  };
  for (const sub of report.substitutions) {
    add(sub.at);
    active[sub.slot] = sub.player;
  }
  add(report.end);
  return seconds;
}
