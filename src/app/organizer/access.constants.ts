import type { AccessRole, Permission } from './access.types';

export const PERMISSION_GROUPS = [
  {
    name: 'Personal',
    actions: [
      ['ownStats', 'View own statistics'],
      ['ownProfile', 'Edit own profile'],
      ['ownCheckIn', 'Check self in'],
      ['request', 'Request corrections'],
    ],
  },
  {
    name: 'Visibility',
    actions: [
      ['court', 'Live court'],
      ['history', 'Shared results'],
      ['viewRankings', 'View rankings and awards (requires all individual statistics)'],
      ['allStats', 'All individual statistics'],
      ['lineups', 'Historical lineups'],
      ['attendance', 'Attendance history'],
      ['ratings', 'Ability ratings'],
    ],
  },
  {
    name: 'Membership',
    actions: [
      ['invite', 'Issue invitations'],

      ['review', 'Review corrections'],
    ],
  },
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
      ['manageHistory', 'Edit history'],
      ['deleteHistory', 'Delete history'],
      ['minimums', 'Configure awards'],
      ['export', 'Export data'],
    ],
  },
] as const;

export const PERMISSIONS = PERMISSION_GROUPS.flatMap((g) => g.actions.map(([key]) => key));
export const KIOSK_ACTIONS: Permission[] = ['register', 'checkIn', 'checkout'];
export const DEFAULT_ROLES: AccessRole[] = [
  { id: 'owner', name: 'Owner', permissions: PERMISSIONS },
  {
    id: 'player',
    name: 'Player',
    permissions: ['ownStats', 'ownProfile', 'ownCheckIn', 'request', 'court', 'history', 'lineups'],
  },
  {
    id: 'admin',
    name: 'Admin',
    permissions: PERMISSIONS.filter(
      (p) =>
        ![
          'viewRankings',
          'ratings',
          'deletePlayer',
          'restorePlayer',
          'merge',
          'export',
          'manageHistory',
          'deleteHistory',
          'minimums',
        ].includes(p),
    ),
  },
  { id: 'kiosk', name: 'Kiosk', permissions: KIOSK_ACTIONS },
  { id: 'public', name: 'Public', permissions: [] },
];
