import type { Line } from '../pickup.types';
export function efficiency(l: Line) {
  const value =
    l.pts! + l.reb! + l.ast! + l.stl! + l.blk! - l.tov! - (l.fga! - l.fgm!) - (l.fta! - l.ftm!);
  return Number.isFinite(value) ? value : undefined;
}
export function components(l: Line) {
  const values = [
    l.pts!,
    1.5 * l.oreb!,
    0.8 * l.dreb!,
    1.5 * l.ast!,
    2 * l.stl!,
    1.5 * l.blk!,
    -1.5 * l.tov!,
    -0.7 * (l.fga! - l.fgm!),
    -0.5 * (l.fta! - l.ftm!),
  ];
  return values.every(Number.isFinite) ? values : undefined;
}
export function clutchValue(l: Line) {
  return (
    (l.pts ?? 0) +
    1.2 * (l.reb ?? 0) +
    1.5 * (l.ast ?? 0) +
    2 * ((l.stl ?? 0) + (l.blk ?? 0)) -
    1.5 * (l.tov ?? 0) -
    0.5 * ((l.fga ?? 0) - (l.fgm ?? 0) + (l.fta ?? 0) - (l.ftm ?? 0))
  );
}
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export function spread(values: number[]) {
  if (values.length < 2) return undefined;
  const mean = sum(values) / values.length;
  return Math.sqrt(sum(values.map((x) => (x - mean) ** 2)) / values.length);
}
