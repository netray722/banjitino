import type { League } from '../pickup.types';
import type { action } from '../league-schema';
import type { AccessRole, Permission } from './access.types';
import { requireRule } from '../scorebook/box-score';

export function isAssignableRole(role: AccessRole) {
  return !['owner', 'public'].includes(role.id);
}

export function authorize(
  league: League,
  command: ReturnType<typeof action.parse>,
  permissions: Permission[],
) {
  const need = (key: Permission) =>
    requireRule(permissions.includes(key), 'This action is not permitted for your role.');
  switch (command.type) {
    case 'score':
    case 'correctPlay': {
      const tracking = league.nights.find((n) => !n.closed)?.active?.tracker;
      if (tracking?.mode === 'Advanced') need('recordStats');
      else if (!permissions.includes('recordStats')) need('finish');
      return;
    }
    case 'register':
      need('register');
      if (command.checkIn) need('checkIn');
      return;
    case 'night':
      need(command.historical ? 'manageHistory' : 'openNight');
      return;
    case 'undoSwap':
    case 'swap':
    case 'start':
    case 'cancel':
    case 'sub':
    case 'rebalance':
      need('teams');
      return;
    case 'backfill':
    case 'pastSeason':
    case 'editSeason':
    case 'editNight':
    case 'editGame':
    case 'restoreHistory':
    case 'purgeHistory':
      need('manageHistory');
      return;
    case 'removeHistory':
      need('deleteHistory');
      return;
    case 'undo':
      need('result');
      return;
    case 'season':
    case 'closeSeason':
    case 'archive':
      need('seasons');
      return;
    case 'importDrafts': {
      need('history');
      need('lineups');
      for (const target of command.targets) need(target.replace ? 'editStats' : 'recordStats');
      return;
    }
    case 'sheet': {
      const g = league.nights.flatMap((n) => n.games).find((g) => g.id === command.id);
      if (command.publish) need('publishStats');
      if (command.useRecorded) need('result');
      if (
        command.publish &&
        g?.draft &&
        JSON.stringify({ ...g.draft, complete: true, acknowledged: false }) ===
          JSON.stringify({ ...command.sheet, complete: true, acknowledged: false })
      )
        return;
      need(g?.draft || g?.published ? 'editStats' : 'recordStats');
      return;
    }
    // Only the owner can submit a restore through the API.
    case 'restore':
      need('export');
      return;
    default:
      need(command.type);
  }
}
