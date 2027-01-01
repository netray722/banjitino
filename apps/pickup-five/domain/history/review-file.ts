import { z } from 'zod';

const name = z.string().trim().min(1).max(60);
const count = z.int().nonnegative();
const five = z.array(name).length(5);
const bench = z.array(name);
const event = z.strictObject({
  atMs: count,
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
  player: name,
  other: name.optional(),
  rebound: name.optional(),
  blocker: name.optional(),
  foul: name.optional(),
  made: count.optional(),
  attempts: count.positive().optional(),
  note: z.string().max(100).optional(),
});

export const reviewFile = z.strictObject({
  format: z.literal('pickup-five-review-v1'),
  date: z.iso.date(),
  games: z
    .array(
      z.strictObject({
        number: z.int().positive(),
        durationMs: z.int().positive(),
        starters: z.tuple([five, five]),
        subs: z.tuple([bench, bench]),
        reviewedScore: z.tuple([count, count]),
        events: z.array(event).min(1).max(1000),
      }),
    )
    .min(1)
    .max(100),
});

export type ReviewFile = z.infer<typeof reviewFile>;
export type ReviewedGame = ReviewFile['games'][number];
