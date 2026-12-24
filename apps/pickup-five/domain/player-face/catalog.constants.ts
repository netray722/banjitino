export const PARTS = {
  skin: ['Porcelain', 'Sand', 'Honey', 'Amber', 'Copper', 'Chestnut', 'Espresso', 'Umber'],
  hair: ['Shaved', 'Fade', 'Curls', 'Braids', 'Locks', 'Afro', 'Swept', 'Flat top'],
  color: ['Black', 'Brown', 'Blond', 'Ginger', 'Silver'],
  jersey: ['Orange', 'Red', 'Gold', 'Green', 'Blue', 'Violet', 'Black', 'White'],
  shoes: ['Ivory', 'Ink', 'Orange', 'Electric'],
} as const;

export const PLAYSTYLES = [
  'All-around',
  'Playmaker',
  'Sharpshooter',
  'Defender',
  'Slasher',
  'Rebounder',
] as const;

export const BORDERS = [
  [0, 'Standard'],
  [2, 'Bronze'],
  [3, 'Silver'],
  [5, 'Gold'],
  [8, 'Diamond'],
  [10, 'Prismatic'],
] as const;
