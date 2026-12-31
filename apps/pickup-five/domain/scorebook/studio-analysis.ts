import { playingTime, type StudioReport } from './studio-report';
import type { shotLabels } from './studio-report';

export function reportAnalysis(
  report: StudioReport,
  player = 0,
  side = '',
  kind = '',
  dimension: keyof typeof shotLabels | 'defender' = 'zone',
  sequence = 0,
) {
  const score = [0, 0];
  let possession = 1,
    last = '',
    ended = false;
  const timeline = report.plays.map((p) => {
    const index = p.team === 'white' ? 0 : 1;
    if (
      !['check', 'dispute', 'other', 'foul', 'shooting foul', 'block', 'steal', 'assist'].includes(
        p.kind,
      )
    ) {
      if (last && (ended || last !== p.team)) possession++;
      last = p.team;
      ended =
        p.kind === 'turnover' ||
        p.kind === 'offensive foul' ||
        (p.kind === 'shot' && p.outcome === 'made');
    }
    if (p.kind === 'shot' && p.outcome === 'made') score[index] += p.points ?? 0;
    return { ...p, score: score.join('–'), elapsed: p.at - report.start, sequence: possession };
  });
  const filtered = timeline.filter(
    (p) =>
      (!sequence || p.sequence === sequence) &&
      (!player || p.player === player) &&
      (!side || p.team === side) &&
      (!kind || p.kind === kind),
  );
  const shots = filtered.filter((p) => p.kind === 'shot');
  const groups = new Map<
    string,
    { label: string; made: number; attempts: number; points: number }
  >();
  let missing = 0;
  for (const p of shots) {
    const raw = p.details?.[dimension];
    if (!raw) {
      missing++;
      continue;
    }
    const label = String(raw);
    const row = groups.get(label) ?? { label, made: 0, attempts: 0, points: 0 };
    row.attempts++;
    if (p.outcome === 'made') {
      row.made++;
      row.points += p.points ?? 0;
    }
    groups.set(label, row);
  }
  const active = { ...report.starters };
  let sub = 0;
  const possessions = new Map<number, Set<number>>();
  const opportunities: Record<string, Set<number>> = { white: new Set(), black: new Set() };
  for (const t of timeline) {
    while (report.substitutions[sub]?.at <= t.at) {
      const s = report.substitutions[sub++];
      active[s.slot] = s.player;
    }
    if (!['shot', 'turnover', 'offensive foul'].includes(t.kind)) continue;
    opportunities[t.team].add(t.sequence);
    for (const [slot, id] of Object.entries(active)) {
      if (slot.startsWith(t.team === 'white' ? 'W' : 'B')) {
        if (!possessions.has(id)) possessions.set(id, new Set());
        possessions.get(id)!.add(t.sequence);
      }
    }
  }
  const teams = ['white', 'black'].map((team) => {
    const rows = timeline.filter((p) => p.team === team);
    const shots = rows.filter((p) => p.kind === 'shot');
    const points = shots.reduce((n, p) => n + (p.outcome === 'made' ? (p.points ?? 0) : 0), 0);
    const possessions = opportunities[team].size;
    return {
      team,
      points,
      attempts: shots.length,
      assists: rows.filter((p) => p.kind === 'assist').length,
      possessions,
      ppp: possessions ? (points / possessions).toFixed(2) : '—',
    };
  });
  const players = Array.from(playingTime(report), ([id, seconds]) => {
    const attempts = timeline.filter((p) => p.player === id && p.kind === 'shot');
    const made = attempts.filter((p) => p.outcome === 'made');
    const points = made.reduce((sum, p) => sum + (p.points ?? 0), 0);
    const count = possessions.get(id)?.size ?? 0;
    return {
      id,
      possessions: count,
      perTenPossessions: count ? ((10 * points) / count).toFixed(1) : '—',
      seconds,
      attempts: attempts.length,
      made: made.length,
      points,
      perTen: seconds > 0 ? ((600 * points) / seconds).toFixed(1) : '—',
    };
  });
  return {
    sequences: Array.from(new Set(timeline.map((t) => t.sequence))),
    timeline: filtered,
    teams,
    players,
    shots: shots.length,
    missing,
    groups: Array.from(groups.values()),
  };
}
