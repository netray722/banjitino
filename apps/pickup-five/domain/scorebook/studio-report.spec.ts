import { playingTime, studioReport } from './studio-report';
import { trends } from './studio-trends';
import { reportAnalysis } from './studio-analysis';

const starters = Object.fromEntries(
  Array.from({ length: 10 }, (_, i) => [(i < 5 ? 'W' : 'B') + ((i % 5) + 1), i + 1]),
);
const testReport = {
  format: 'pickup-five-game',
  version: 1,
  date: '2026-12-26',
  number: 1,
  start: 100,
  end: 200,
  starters,
  substitutions: [
    { slot: 'W1', at: 134, player: 11 },
    { slot: 'W1', at: 162, player: 1 },
  ],
  plays: [
    {
      team: 'white',
      kind: 'shot',
      points: 2,
      outcome: 'made',
      at: 104,
      player: 1,
      details: { zone: 'at rim', movement: 'cut', action: 'drive', pressure: 'open', defender: 6 },
    },
    { team: 'black', kind: 'dispute', points: null, outcome: 'made', at: 109, player: 6 },
    { team: 'black', kind: 'shot', points: 3, outcome: 'missed', at: 127, player: 7 },
    { team: 'white', kind: 'team rebound', points: null, outcome: 'other', at: 131, player: null },
    { team: 'white', kind: 'shot', points: 2, outcome: 'made', at: 135, player: 11 },
    { team: 'white', kind: 'shot', points: 3, outcome: 'missed', at: 167, player: 1 },
  ],
  score: [4, 0],
};
it('preserves sub minutes, missing observations and running score across filters', () => {
  const r = studioReport.parse(testReport);
  expect(playingTime(r).get(1)).toBe(72);
  expect(playingTime(r).get(11)).toBe(28);
  const a = reportAnalysis(r, 1, '', 'shot', 'zone');
  expect(a.timeline.map((p) => p.score)).toEqual(['2–0', '4–0']);
  expect(a.missing).toBe(1);
  expect(a.teams[0].points).toBe(4);
  expect(a.players.find((line) => line.id === 1)?.possessions).toBe(2);
  expect(a.groups).toEqual([{ label: 'at rim', attempts: 1, made: 1, points: 2 }]);
  const me = trends([r], 1, 5);
  expect(me).toMatchObject({ seconds: 72, eligible: 5, games: 1, points: 2, shots: 2 });
  expect(JSON.stringify(me)).not.toContain('defender');
  expect(me.dimensions.find((d) => d.field === 'movement')?.unknown).toBe(1);
});
it('rejects stale substitutions, teammate defenders, conflicting final scores and unexpected media', () => {
  const first = testReport.plays[0];
  for (const changes of [
    { score: [2, 0] },
    { source: 'file:///video.mp4' },
    { substitutions: [] },
    { plays: [{ ...first, details: { defender: 3 } }, ...testReport.plays.slice(1)] },
    { plays: [{ ...first, at: 99 }, ...testReport.plays.slice(1)] },
  ]) {
    expect(studioReport.safeParse({ ...testReport, ...changes }).success).toBe(false);
  }
});
