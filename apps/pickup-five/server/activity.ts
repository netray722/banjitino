import { trashId, trashLabel } from '../domain/history/history-records';
import type { League, Command } from '../domain/pickup.types';
import { SIDES } from '../domain/pickup.constants';

export function historyTarget(league: League, id: number) {
  const item = league.trash?.find((t) => trashId(t) === id);
  if (item) return trashLabel(item);
  const season = league.seasons.find((s) => s.id === id);
  if (season) return season.name + ' (' + season.start + ' – ' + (season.end ?? 'ongoing') + ')';
  const n = league.nights.find((n) => n.id === id || n.games.some((g) => g.id === id));
  if (!n) return 'ID ' + id;
  const night =
    n.name +
    ' ' +
    n.date +
    ' · ' +
    (league.seasons.find((s) => s.id === n.season)?.name ?? 'Open Night');
  if (n.id === id) return night;
  const index = n.games.findIndex((g) => g.id === id);
  return 'Game ' + (index + 1) + ' ' + (n.games[index].name ?? '') + ' on ' + night;
}

export function describeChange(league: League, a: Command) {
  const night = league.nights.find((n) => !n.closed);
  const player = league.players.find((p) => p.id === a['id']);
  const who = player ? player.name + ' (ID ' + player.id + ')' : 'ID ' + a['id'];
  const result = () =>
    SIDES[Number(a['winner'])] +
    ' won' +
    (Array.isArray(a['score']) ? ' ' + a['score'].join('–') : '');
  const id = Number(a['id']);
  switch (a.type) {
    case 'pastSeason':
      return 'Added past season ' + historyTarget(league, league.serial);
    case 'editSeason':
    case 'editNight':
    case 'editGame':
      return 'Updated ' + a['previous'] + ' → ' + historyTarget(league, id) + ' (ID ' + id + ')';
    case 'removeHistory':
      return 'Moved ' + a['previous'] + ' to Trash (ID ' + id + ')';
    case 'restoreHistory':
      return 'Restored ' + historyTarget(league, id) + ' (ID ' + id + ')';
    case 'purgeHistory':
      return 'Permanently deleted ' + a['previous'] + ' (ID ' + id + ')';
    case 'profile':
      return (
        'Updated ' +
        who +
        ' · #' +
        player?.jersey +
        ' ' +
        player?.positions.join(', ') +
        ' · rating ' +
        (player?.rating ?? 'unset')
      );
    case 'register': {
      const p = league.players.at(-1)!;
      return 'Registered ' + p.name + ' #' + p.jersey + (a['checkIn'] ? ' and checked in' : '');
    }
    case 'restorePlayer':
      return 'Restored ' + who + ' #' + player?.jersey;
    case 'merge':
      return 'Merged ID ' + a['duplicate'] + ' into ' + who;
    case 'checkIn':
      return 'Checked in ' + who;
    case 'checkout':
      return 'Checked out ' + who;
    case 'result':
      return 'Corrected game ' + a['id'] + ' · ' + result();
    case 'importDrafts':
      return (
        'Imported play-by-play drafts on ' +
        historyTarget(league, id) +
        ' · Game IDs ' +
        (a['targets'] as { id: number }[]).map((t) => t.id).join(', ')
      );
    case 'sheet': {
      const game = league.nights.flatMap((n) => n.games).find((g) => g.id === id);
      const sheet = a['publish'] ? game?.published : game?.draft;
      const roster = sheet?.roster;
      const teams = roster
        ? SIDES.map(
            (name, i) =>
              name +
              ' ' +
              roster.starters[i].join(', ') +
              ' (subs ' +
              (roster.subs[i].join(', ') || 'none') +
              ')',
          ).join(' · ')
        : '';
      return (
        (a['publish'] ? 'Published stats' : 'Saved draft') +
        ' for game ' +
        id +
        (a['useRecorded']
          ? ' · Adopted recorded score ' + game?.score?.join('–')
          : sheet?.acknowledged
            ? ' · Kept official result after review'
            : '') +
        (teams ? ' · Roster IDs · ' + teams : '')
      );
    }
    case 'score': {
      const e = night?.active?.tracker?.events.at(-1);
      return (
        'Recorded ' +
        e?.kind +
        ' for ' +
        (e?.player
          ? league.players.find((p) => p.id === e.player)?.name
          : e?.side
            ? 'Black'
            : 'White') +
        ' on ' +
        night?.name
      );
    }
    case 'correctPlay':
      return (a['direction'] === 'undo' ? 'Undid' : 'Redid') + ' play on ' + night?.name;
    case 'finish':
      return 'Recorded game ' + night?.games.at(-1)?.id + ' · ' + result();
    case 'backfill':
      return 'Added ' + historyTarget(league, league.serial) + ' · ' + result();
    case 'night':
      return 'Added night ' + historyTarget(league, league.serial);
    case 'season':
      return 'Created season ' + league.seasons.at(-1)?.name;
    case 'restore':
      return 'Restored basketball backup';
    case 'minimums':
      return 'Changed award minimums ' + JSON.stringify([league.minimums, league.mvpMinimums]);
    case 'undo':
      return 'Undid result on ' + night?.name;
    case 'closeNight':
      return 'Closed night ' + league.nights.find((n) => n.id === a['nightId'])?.name;
    case 'closeSeason':
      return 'Closed season ' + league.seasons.find((s) => s.id === a['id'])?.name;
    case 'archive':
      return 'Recalculated standings for ' + league.seasons.find((s) => s.id === a['id'])?.name;
    case 'undoSwap':
      return 'Undid lineup change on ' + night?.name;
    case 'swap':
      return 'Swapped players ' + a['a'] + ' and ' + a['b'] + ' on ' + night?.name;
    case 'sub':
      return 'Changed lineup for ' + who + ' on ' + night?.name;
    case 'rebalance':
      return 'Rebalanced teams on ' + night?.name;
    case 'start':
      return 'Started game on ' + night?.name;
    case 'cancel':
      return 'Cancelled game on ' + night?.name;
    default:
      return a.type;
  }
}
