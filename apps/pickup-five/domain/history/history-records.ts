import type { League, Night, Season, TrashItem } from '../pickup.types';
import type { action } from '../league-schema';
import { box, requireRule } from '../scorebook/box-score';
import { seasonBoard } from '../leaders/standings';

export function refreshArchive(l: League, id: number) {
  const season = l.seasons.find((s) => s.id === id);
  if (season?.end) season.archive = seasonBoard(l, id);
}
export function checkDate(s: Season, date: string) {
  requireRule(
    date >= s.start && (!s.end || date <= s.end),
    'Night date must fall within ' + s.name + ' (' + s.start + ' – ' + (s.end ?? 'ongoing') + ').',
  );
}
export function trashId(item: TrashItem) {
  switch (item.kind) {
    case 'game':
      return item.game.id;
    case 'night':
      return item.night.id;
    case 'season':
      return item.season.id;
  }
}
export function deletedNights(item: TrashItem) {
  return item.kind === 'season' ? item.nights : item.kind === 'night' ? [item.night] : [];
}
export function deletedGames(item: TrashItem) {
  return item.kind === 'game' ? [item.game] : deletedNights(item).flatMap((n) => n.games);
}
export function parentItem(trash: TrashItem[], item: TrashItem) {
  if (item.kind === 'game')
    return trash.find((t) => deletedNights(t).some((n) => n.id === item.parent));
  if (item.kind === 'night')
    return trash.find((t) => t.kind === 'season' && t.season.id === item.night.season);
  return undefined;
}
export function trashLabel(item: TrashItem) {
  switch (item.kind) {
    case 'game':
      return (
        'Game ' +
        (item.index + 1) +
        (item.game.name ? ' · ' + item.game.name : '') +
        ' · ' +
        (item.game.score?.join('–') ?? 'ID ' + item.game.id)
      );
    case 'night':
      return item.night.name + ' · ' + item.night.date + ' · ' + item.night.games.length + ' games';
    case 'season':
      return (
        item.season.name +
        ' · ' +
        item.nights.length +
        ' nights · ' +
        deletedGames(item).length +
        ' games'
      );
  }
}
function orderSeasons(l: League) {
  l.seasons.sort(
    (a, b) => Number(!a.end) - Number(!b.end) || a.start.localeCompare(b.start) || a.id - b.id,
  );
}
function closed(n?: Night): asserts n is Night {
  requireRule(n?.closed, 'Choose a closed night. Close active nights on Court first.');
}
function remove(l: League, id: number): TrashItem {
  const season = l.seasons.find((s) => s.id === id);
  if (season) {
    requireRule(season.end, 'Close the season first.');
    const nights = l.nights.filter((n) => n.season === id);
    nights.forEach(closed);
    l.seasons = l.seasons.filter((s) => s !== season);
    l.nights = l.nights.filter((n) => n.season !== id);
    delete l.previous[id];
    return { kind: 'season', season, nights };
  }
  const night = l.nights.find((n) => n.id === id || n.games.some((g) => g.id === id));
  closed(night);
  if (night.id === id) {
    l.nights = l.nights.filter((n) => n !== night);
    return { kind: 'night', night };
  }
  const index = night.games.findIndex((g) => g.id === id);
  // Reserve slots for games still in trash so recovery order cannot reverse adjacent games.
  let position = index;
  for (const slot of reservedSlots(l, night.id)) if (slot <= position) position++;
  return { kind: 'game', parent: night.id, game: night.games.splice(index, 1)[0], index: position };
}
function reservedSlots(l: League, night: number) {
  return (l.trash ?? [])
    .flatMap((t) => (t.kind === 'game' && t.parent === night ? [t.index] : []))
    .sort((a, b) => a - b);
}
export function restoreItem(l: League, item: TrashItem) {
  const trash = l.trash!;
  const parent = parentItem(trash, item);
  if (parent) restoreItem(l, parent);
  if (item.kind === 'game') {
    const n = l.nights.find((n) => n.id === item.parent);
    closed(n);
    const offset = reservedSlots(l, n.id).filter((i) => i < item.index).length;
    n.games.splice(Math.max(0, item.index - offset), 0, item.game);
  } else {
    if (item.kind === 'season') {
      requireRule(
        item.season.end && item.nights.every((n) => n.season === item.season.id),
        'Invalid removed season.',
      );
      l.seasons.push(item.season);
      orderSeasons(l);
    }
    for (const n of deletedNights(item)) {
      closed(n);
      const s = l.seasons.find((s) => s.id === n.season);
      if (n.season) {
        requireRule(s, 'Missing parent season.');
        checkDate(s, n.date);
      }
      l.nights.push(n);
    }
  }
  trash.splice(trash.indexOf(item), 1);
}
function checkSeason(l: League, s: Season) {
  requireRule(!s.end || s.end >= s.start, 'End date must be on or after the start date.');
  for (const n of [...l.nights, ...(l.trash ?? []).flatMap(deletedNights)])
    if (n.season === s.id) checkDate(s, n.date);
}

export function changeHistory(l: League, a: ReturnType<typeof action.parse>) {
  const trash = (l.trash ??= []);
  const affected = new Set<number>();
  switch (a.type) {
    case 'pastSeason': {
      const s = { id: l.serial + 1, name: a.name, start: a.start, end: a.end };
      checkSeason(l, s);
      l.serial++;
      l.seasons.push(s);
      affected.add(s.id);
      orderSeasons(l);
      break;
    }
    case 'editSeason': {
      const s = l.seasons.find((v) => v.id === a.id);
      requireRule(s && !!s.end === !!a.end, 'Use season settings to close an active season.');
      checkSeason(l, { ...s, start: a.start, end: a.end });
      Object.assign(s, { name: a.name, start: a.start, end: a.end });
      orderSeasons(l);
      break;
    }
    case 'editNight': {
      const n = l.nights.find((v) => v.id === a.id),
        s = l.seasons.find((v) => v.id === a.season);
      requireRule(n && (s || !a.season), 'Choose a night and season.');
      requireRule(
        n.closed || (n.season === a.season && n.date === a.date),
        'Close this night before moving or changing its date.',
      );
      if (s) checkDate(s, a.date);
      affected.add(n.season);
      affected.add(a.season);
      Object.assign(n, { name: a.name, date: a.date, season: a.season });
      break;
    }
    case 'editGame': {
      const source = l.nights.find((n) => n.games.some((g) => g.id === a.id));
      const target = l.nights.find((n) => n.id === a.night);
      requireRule(source && target, 'Choose a game and night.');
      const index = source.games.findIndex((g) => g.id === a.id);
      const game = source.games[index];
      if (source !== target || (a.index !== undefined && a.index !== index)) {
        closed(source);
        closed(target);
        requireRule(
          a.index === undefined || a.index < target.games.length + Number(target !== source),
          'Choose a valid game number.',
        );
        affected.add(source.season);
        affected.add(target.season);
        if (source !== target) game.free ??= source.free;
        const ids = box(game, game.published, source.free).all.flat();
        source.games.splice(index, 1);
        target.games.splice(a.index ?? target.games.length, 0, game);
        for (const id of ids) if (!target.attendance.includes(id)) target.attendance.push(id);
      }
      game.name = a.name;
      break;
    }
    case 'removeHistory': {
      const item = remove(l, a.id);
      trash.push(item);
      if (item.kind === 'night') affected.add(item.night.season);
      if (item.kind === 'game') affected.add(l.nights.find((n) => n.id === item.parent)!.season);
      break;
    }
    case 'restoreHistory':
    case 'purgeHistory': {
      const item = trash.find((t) => trashId(t) === a.id);
      requireRule(item, 'Item is no longer in trash.');
      if (a.type === 'restoreHistory') {
        restoreItem(l, item);
        if (item.kind === 'season') affected.add(item.season.id);
        if (item.kind === 'night') affected.add(item.night.season);
        if (item.kind === 'game') affected.add(l.nights.find((n) => n.id === item.parent)!.season);
      } else {
        requireRule(
          !trash.some((t) => parentItem(trash, t) === item),
          'Restore or permanently delete separately removed child items first.',
        );
        if (item.kind === 'game')
          for (const t of trash)
            if (t.kind === 'game' && t.parent === item.parent && t.index > item.index) t.index--;
        trash.splice(trash.indexOf(item), 1);
      }
      break;
    }
    default:
      throw new Error('Unknown history action.');
  }
  for (const id of affected) refreshArchive(l, id);
}
