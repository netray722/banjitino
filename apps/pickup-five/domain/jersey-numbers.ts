import type { JerseyNumber, Player } from './pickup.types';
import { requireRule } from './scorebook/box-score';

export function parseJersey(value: string): JerseyNumber {
  return value === '00' ? value : Number(value);
}

export function availableNumbers(players: Player[], except?: number) {
  const taken = new Set(players.filter((p) => !p.archived).map((p) => p.jersey));
  const current = players.find((p) => p.id === except);
  const numbers: JerseyNumber[] = [];
  if (!taken.has('00') || (current?.jersey === '00' && !current.archived)) numbers.push('00');
  let full = true;
  for (let i = 0; i < 1000; i++) {
    if (i === 100 && !full) break;
    if (!taken.has(i)) {
      numbers.push(i);
      full = false;
    } else if (current && !current.archived && i === current.jersey) numbers.push(i);
  }
  const previous = current?.jersey;
  if (
    typeof previous === 'number' &&
    previous >= 100 &&
    (!current?.archived || !taken.has(previous)) &&
    !numbers.includes(previous)
  )
    numbers.push(previous);
  return numbers;
}

export function jerseyNumber(players: Player[], preferred?: JerseyNumber, except?: number) {
  const available = availableNumbers(players, except);
  requireRule(available.length, 'All jersey numbers are taken.');
  requireRule(
    preferred === undefined || available.includes(preferred),
    'That jersey number is unavailable. Choose another.',
  );
  // Keep automatic assignments in their original order. Reserve #00 for explicit picks until full.
  return preferred ?? available.find((n) => n !== '00') ?? '00';
}

// Reserve existing IDs in the original range before assigning any overflow players.
export function assignLegacyNumbers(players: Player[]) {
  const active = players.filter((p) => !p.archived);
  const taken = new Set<JerseyNumber>();
  for (const p of active)
    if (p.jersey !== undefined) {
      requireRule(!taken.has(p.jersey), 'Duplicate jersey number.');
      taken.add(p.jersey);
    }
  for (const p of active)
    if (p.jersey === undefined && p.id < 100 && !taken.has(p.id)) {
      p.jersey = p.id;
      taken.add(p.id);
    }
  let next = 0;
  for (const p of active)
    if (p.jersey === undefined) {
      while (taken.has(next)) next++;
      requireRule(next < 1000 || !taken.has('00'), 'All jersey numbers are taken.');
      p.jersey = next < 1000 ? next++ : '00';
      taken.add(p.jersey);
    }
}
