import { studioReport, type StudioReport } from '../domain/scorebook/studio-report';
import { box, requireRule } from '../domain/scorebook/box-score';
import type { Command, Play, Sheet, Teams } from '../domain/pickup.types';
import type { Transaction } from './member.types';
import { guarded } from './member-store';
import { leagueAction } from './league-actions';
import { trends } from '../domain/scorebook/studio-trends';

function convert(r: StudioReport): Sheet {
  const starters: Teams = ['W', 'B'].map((prefix) =>
    [1, 2, 3, 4, 5].map((i) => r.starters[prefix + i]),
  ) as Teams;
  const active = { ...r.starters };
  const subs: Teams = [[], []];
  const events: Play[] = [];
  const steps = [...r.substitutions, ...r.plays].sort((a, b) => a.at - b.at);
  for (const p of steps) {
    if ('slot' in p) {
      const side = p.slot.startsWith('W') ? 0 : 1;
      if (!starters[side].includes(p.player) && !subs[side].includes(p.player))
        subs[side].push(p.player);
      events.push({ kind: 'sub', player: active[p.slot], other: p.player });
      active[p.slot] = p.player;
      continue;
    }
    if (
      !p.player ||
      p.kind === 'team rebound' ||
      p.kind === 'check' ||
      p.kind === 'other' ||
      p.kind === 'dispute'
    )
      continue;
    const kind =
      p.kind === 'shot'
        ? p.outcome === 'made'
          ? p.points === 3
            ? 'three'
            : 'two'
          : p.points === 3
            ? 'miss3'
            : 'miss2'
        : p.kind === 'controlled tip'
          ? 'rebound'
          : p.kind === 'shooting foul'
            ? 'foul'
            : p.kind === 'offensive foul'
              ? 'offensive'
              : p.kind;
    events.push({ kind, player: p.player });
  }
  return {
    roster: { starters, subs },
    events,
    totals: {},
    complete: false,
    fullLog: true,
    acknowledged: false,
  };
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function signature(s?: Sheet) {
  return s
    ? JSON.stringify([s.roster?.starters, s.roster?.subs, s.events, s.totals, s.fullLog])
    : '';
}
// A new draft may change only shot annotations while leaving the scorebook identical.
// Publication must explicitly cover that revision before members see the new details.
export function markStudioPublished(t: Transaction, data: Command) {
  if (data.type !== 'sheet' || data['publish'] !== true) return;
  const n = t.league.nights.find((n) => n.games.some((g) => g.id === data['id']));
  const g = n?.games.find((g) => g.id === data['id']);
  if (!g?.published || !n || g.draft) return;
  guarded(
    t,
    'UPDATE studio_reports SET published=? WHERE game=? AND night=? AND scorebook=? AND revision=(SELECT MAX(revision) FROM studio_reports WHERE game=? AND night=?) AND',
    t.revision + 1,
    g.id,
    n.id,
    signature(g.published),
    g.id,
    n.id,
  );
}
export async function studioAction(t: Transaction, data: Command) {
  if (data.type === 'studioTrends') {
    requireRule(t.subject > 0 && t.can('ownStats'), 'Personal analysis not permitted.');
    const count = data['count'] === 10 ? 10 : 5;
    const games = t.league.nights
      .flatMap((n) => n.games.map((g, i) => ({ n, g, i })))
      .filter(
        ({ n, g }) => g.published && box(g, g.published, n.free).all.flat().includes(t.subject),
      )
      .sort((a, b) => b.n.date.localeCompare(a.n.date) || b.n.id - a.n.id || b.i - a.i)
      .slice(0, count);
    const verified: StudioReport[] = [];
    for (const { n, g } of games) {
      const row = await t.db
        .prepare(
          'SELECT report,scorebook FROM studio_reports WHERE night=? AND game=? AND published IS NOT NULL ORDER BY revision DESC LIMIT 1',
        )
        .bind(n.id, g.id)
        .first<{ report: string; scorebook: string }>();
      if (row && row.scorebook === signature(g.published)) {
        const r = studioReport.parse(JSON.parse(row.report));
        if (
          r.date === n.date &&
          (!g.score || same(r.score, g.score)) &&
          g.winner === (r.score[0] > r.score[1] ? 0 : 1)
        )
          verified.push(r);
      }
    }
    return { role: t.role, trends: trends(verified, t.subject, games.length) };
  }
  const n = t.league.nights.find((n) => n.games.some((g) => g.id === data['id']));
  const g = n?.games.find((g) => g.id === data['id']);
  const scorer = t.can('recordStats', 'editStats', 'publishStats') && t.can('lineups');
  requireRule(
    n &&
      g &&
      t.can('history') &&
      (scorer ||
        (data.type === 'studioRead' && g.published && t.can('allStats') && t.can('lineups'))),
    'Game access not permitted.',
  );
  const recovery = data.type === 'studioPreview' && data['sourceRevision'] !== undefined;
  if (data.type === 'studioVersions' || recovery) {
    requireRule(scorer && t.can('editStats') && t.can('allStats'), 'Report history not permitted.');
    if (data.type === 'studioVersions') {
      const rows = await t.db
        .prepare(
          'SELECT revision,created,published FROM studio_reports WHERE game=? AND night=? ORDER BY revision DESC LIMIT 50',
        )
        .bind(g.id, n.id)
        .all();
      return { role: t.role, versions: rows.results };
    }
  }
  const last = await t.db
    .prepare(
      'SELECT revision,report,scorebook,published FROM studio_reports WHERE game=? AND night=? AND (published IS NOT NULL OR ?=1) ORDER BY revision DESC LIMIT 1',
    )
    .bind(g.id, n.id, scorer ? 1 : 0)
    .first<{ revision: number; report: string; scorebook: string; published: number | null }>();
  const draft = !!last && signature(g.draft) === last.scorebook;
  const published =
    !!last?.published && signature(g.published) === last.scorebook && t.can('allStats');
  if (data.type === 'studioRead') {
    const visible = published || (scorer && draft);
    const report = visible && last ? studioReport.parse(JSON.parse(last.report)) : null;
    const current =
      report &&
      n.date === report.date &&
      (!g.score || same(g.score, report.score)) &&
      g.winner === (report.score[0] > report.score[1] ? 0 : 1);
    return {
      role: t.role,
      report: current ? report : null,
      receipt: current ? last?.revision : null,
      published: !!current && published,
    };
  }
  requireRule(scorer, 'Studio import not permitted.');
  let input = data['report'];
  if (recovery) {
    const version = data['sourceRevision'];
    requireRule(
      typeof version === 'number' && Number.isSafeInteger(version) && version > 0,
      'Select a report version.',
    );
    const saved = await t.db
      .prepare('SELECT report FROM studio_reports WHERE game=? AND night=? AND revision=?')
      .bind(g.id, n.id, version)
      .first<string>('report');
    requireRule(saved, 'Report version unavailable.');
    input = JSON.parse(saved);
  }
  const parsed = studioReport.safeParse(input);
  requireRule(parsed.success, parsed.success ? '' : parsed.error.issues[0].message);
  const r = parsed.data;
  requireRule(
    n.date === r.date && n.games.indexOf(g) + 1 === r.number,
    'Night or game order differs. Match the correct game first.',
  );
  requireRule(
    (g.basket ?? 2) === 2 &&
      (!g.score || same(g.score, r.score)) &&
      r.score[g.winner] > r.score[1 - g.winner],
    'Resolve the scoring rule, score or winner in Results first.',
  );
  const sheet = convert(r);
  const expected = box(g, g.published ?? g.draft, n.free).all;
  const incoming = box(g, sheet, n.free, true);
  requireRule(same(incoming.score, r.score), 'The scoring log does not reconcile.');
  for (const side of [0, 1]) {
    const players = incoming.all[side];
    requireRule(
      expected[side].length === players.length &&
        players.every(
          (id) =>
            expected[side].includes(id) && t.league.players.some((p) => p.id === id && !p.archived),
        ),
      'Roster conflict. Check registered IDs, teams and substitutes.',
    );
  }
  const text = JSON.stringify(r);
  requireRule(text.length < 400000, 'Report too large.');
  const identical = (draft || published) && last?.report === text;
  const existing = !!g.draft || !!g.published;
  requireRule(!g.published || t.can('allStats'), 'Comparing published credits is not permitted.');
  requireRule(t.can(existing ? 'editStats' : 'recordStats'), 'Import not permitted for this game.');
  const preview = {
    ...(recovery ? { report: r } : {}),
    role: t.role,
    revision: t.revision + 1,
    identical,
    hasDraft: !!g.draft,
    hasPublished: !!g.published,
    previousPlays: g.draft?.events.length ?? g.published?.events.length ?? 0,
    plays: sheet.events.length,
    score: r.score,
    lines: incoming.lines,
    previousLines: existing ? box(g, g.draft ?? g.published, n.free).lines : null,
  };
  if (data.type === 'studioPreview' || identical) return preview;
  requireRule(
    data.type === 'studioSave' && data['decision'] === (existing ? 'replaceDraft' : 'createDraft'),
    'Confirm this draft before importing.',
  );
  await leagueAction(t, { type: 'sheet', id: g.id, sheet, publish: false });
  guarded(
    t,
    'INSERT INTO studio_reports(game,night,revision,author,created,report,scorebook) SELECT ?,?,?,?,?,?,? WHERE',
    g.id,
    n.id,
    t.revision + 1,
    t.subject,
    t.now,
    text,
    signature(sheet),
  );
  return { ...preview, receipt: t.revision + 1 };
}
