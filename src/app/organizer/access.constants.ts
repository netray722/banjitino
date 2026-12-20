import type { AccessRole, Permission } from './access.types';

export const PERMISSION_GROUPS = [
  {
    name: 'Players',
    actions: [
      ['register', 'Register'],
      ['profile', 'Edit profile'],
      ['deletePlayer', 'Delete or archive'],
      ['restorePlayer', 'Restore'],
      ['merge', 'Merge duplicates'],
    ],
  },
  {
    name: 'Attendance',
    actions: [
      ['checkIn', 'Check in'],
      ['checkout', 'Check out'],
    ],
  },
  {
    name: 'Games',
    actions: [
      ['openNight', 'Open night'],
      ['closeNight', 'Close night'],
      ['teams', 'Manage teams'],
      ['finish', 'Record scores'],
      ['result', 'Edit results'],
    ],
  },
  {
    name: 'Statistics',
    actions: [
      ['recordStats', 'Record'],
      ['editStats', 'Edit'],
      ['publishStats', 'Publish'],
    ],
  },
  {
    name: 'League',
    actions: [
      ['seasons', 'Manage seasons'],
      ['manageHistory', 'Manage history'],
      ['minimums', 'Configure awards'],
      ['export', 'Export data'],
    ],
  },
] as const;

export const PERMISSIONS = PERMISSION_GROUPS.flatMap((g) => g.actions.map(([key]) => key));
export const KIOSK_ACTIONS: Permission[] = ['register', 'checkIn', 'checkout'];
export const DEFAULT_ROLES: AccessRole[] = [
  { id: 'owner', name: 'Owner', permissions: PERMISSIONS },
  { id: 'admin', name: 'Admin', permissions: PERMISSIONS },
  {
    id: 'organizer',
    name: 'Organizer',
    permissions: [
      ...KIOSK_ACTIONS,
      'openNight',
      'closeNight',
      'teams',
      'finish',
      'result',
      'recordStats',
      'editStats',
      'publishStats',
    ],
  },
  { id: 'scorekeeper', name: 'Scorekeeper', permissions: ['recordStats', 'editStats'] },
  { id: 'kiosk', name: 'Kiosk', permissions: KIOSK_ACTIONS },
  { id: 'public', name: 'Public', permissions: [] },
];
