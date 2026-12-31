import { playingTime, shotLabels, type StudioReport } from './studio-report';

export function trends(reports: StudioReport[], player: number, eligible: number) {
  let seconds = 0,
    points = 0,
    games = 0,
    assists = 0,
    turnovers = 0;
  const shots: StudioReport['plays'] = [];
  for (const r of reports) {
    const duration = playingTime(r).get(player);
    if (!duration) continue;
    games++;
    seconds += duration;
    for (const p of r.plays) {
      if (p.player !== player) continue;
      if (p.kind === 'shot') {
        shots.push(p);
        if (p.outcome === 'made') points += p.points ?? 0;
      }
      if (p.kind === 'assist') assists++;
      if (p.kind === 'turnover' || p.kind === 'offensive foul') turnovers++;
    }
  }
  const dimensions = (Object.keys(shotLabels) as (keyof typeof shotLabels)[]).map((field) => {
    const buckets = shotLabels[field]
      .map((label) => {
        const attempts = shots.filter((p) => p.details?.[field] === label);
        const made = attempts.filter((p) => p.outcome === 'made');
        return {
          label,
          attempts: attempts.length,
          made: made.length,
          points: made.reduce((sum, p) => sum + (p.points ?? 0), 0),
        };
      })
      .filter((b) => b.attempts);
    return { field, buckets, unknown: shots.length - buckets.reduce((n, b) => n + b.attempts, 0) };
  });
  return { eligible, games, seconds, points, assists, turnovers, shots: shots.length, dimensions };
}
