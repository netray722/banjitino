import type { StarProfile } from './shades-of.types';

// Curated style targets, not historical NBA statistics. Percent of own shots
// beyond the arc, then team shares of assists, attempts, rebounds, steals and blocks.
export const WEIGHTS = [20, 20, 20, 15, 10, 15] as const;
// Percentage-point gaps that count as one step on each dimension. A ten-point
// difference in shot share is more distinctive than the same gap in shot mix.
export const STYLE_SCALES = [20, 15, 10, 10, 15, 20] as const;
export const PROFILES: Readonly<Record<string, StarProfile>> = {
  // Perimeter shooters
  'Stephen Curry': { positions: ['Guard'], target: [60, 32, 33, 12, 24, 4] },
  'Ray Allen': { positions: ['Guard', 'Wing'], target: [52, 16, 26, 12, 18, 4] },
  'Reggie Miller': { positions: ['Guard', 'Wing'], target: [58, 14, 25, 10, 17, 4] },
  'Klay Thompson': { positions: ['Guard', 'Wing'], target: [62, 10, 25, 10, 14, 7] },
  'Damian Lillard': { positions: ['Guard'], target: [50, 38, 33, 11, 16, 3] },
  'Kyle Korver': { positions: ['Wing'], target: [74, 12, 16, 12, 14, 7] },
  // Playmakers
  'Trae Young': { positions: ['Guard'], target: [48, 58, 33, 8, 17, 2] },
  'Steve Nash': { positions: ['Guard'], target: [39, 59, 19, 10, 14, 2] },
  'Chris Paul': { positions: ['Guard'], target: [31, 54, 21, 12, 36, 3] },
  'John Stockton': { positions: ['Guard'], target: [24, 64, 16, 9, 35, 4] },
  'Jason Kidd': { positions: ['Guard'], target: [36, 47, 14, 24, 38, 9] },
  'Rajon Rondo': { positions: ['Guard'], target: [8, 54, 11, 19, 32, 3] },
  'Tyrese Haliburton': { positions: ['Guard'], target: [52, 52, 22, 12, 22, 10] },
  // Scorers
  'Anthony Edwards': { positions: ['Guard', 'Wing'], target: [48, 26, 36, 18, 25, 14] },
  'Michael Jordan': { positions: ['Guard', 'Wing'], target: [10, 27, 39, 18, 37, 19] },
  'Kobe Bryant': { positions: ['Guard', 'Wing'], target: [24, 26, 38, 16, 24, 8] },
  'Kevin Durant': { positions: ['Wing'], target: [35, 24, 35, 22, 14, 25] },
  'James Harden': { positions: ['Guard'], target: [52, 44, 36, 18, 27, 12] },
  'Carmelo Anthony': { positions: ['Wing'], target: [29, 14, 37, 22, 14, 9] },
  'Devin Booker': { positions: ['Guard', 'Wing'], target: [36, 29, 32, 12, 16, 4] },
  'Tracy McGrady': { positions: ['Guard', 'Wing'], target: [30, 31, 34, 19, 23, 18] },
  'Shai Gilgeous-Alexander': { positions: ['Guard'], target: [19, 33, 37, 15, 32, 19] },
  'Kyrie Irving': { positions: ['Guard'], target: [37, 31, 33, 12, 23, 5] },
  // All-around creators
  'LeBron James': { positions: ['Wing'], target: [24, 42, 31, 24, 23, 15] },
  'Luka Dončić': { positions: ['Guard', 'Wing'], target: [45, 48, 38, 25, 24, 8] },
  'Nikola Jokić': { positions: ['Big'], target: [19, 49, 27, 34, 23, 15] },
  'Jayson Tatum': { positions: ['Wing'], target: [44, 25, 32, 26, 20, 16] },
  'Jimmy Butler': { positions: ['Wing'], target: [14, 32, 26, 20, 35, 12] },
  'Draymond Green': { positions: ['Wing', 'Big'], target: [32, 39, 12, 26, 31, 30] },
  // Slashers
  'Dwyane Wade': { positions: ['Guard', 'Wing'], target: [9, 32, 33, 16, 29, 22] },
  'Derrick Rose': { positions: ['Guard'], target: [18, 39, 32, 12, 18, 6] },
  'Allen Iverson': { positions: ['Guard'], target: [23, 32, 40, 10, 39, 3] },
  'Russell Westbrook': { positions: ['Guard'], target: [21, 48, 32, 29, 30, 6] },
  'Ja Morant': { positions: ['Guard'], target: [22, 40, 30, 17, 20, 8] },
  'Giannis Antetokounmpo': { positions: ['Wing', 'Big'], target: [15, 27, 32, 36, 19, 32] },
  // Perimeter defenders
  'Gary Payton': { positions: ['Guard'], target: [25, 38, 25, 14, 41, 4] },
  'Kawhi Leonard': { positions: ['Wing'], target: [33, 20, 29, 21, 39, 16] },
  'Scottie Pippen': { positions: ['Wing'], target: [21, 30, 23, 22, 36, 20] },
  'Jrue Holiday': { positions: ['Guard'], target: [39, 32, 20, 14, 31, 11] },
  'Paul George': { positions: ['Wing'], target: [46, 23, 28, 19, 34, 13] },
  // Rebounders
  'Dennis Rodman': { positions: ['Big'], target: [4, 12, 7, 49, 12, 10] },
  'Charles Barkley': { positions: ['Big'], target: [15, 22, 29, 39, 26, 17] },
  'Kevin Love': { positions: ['Big'], target: [45, 15, 24, 36, 12, 5] },
  'Karl-Anthony Towns': { positions: ['Big'], target: [36, 15, 28, 37, 13, 23] },
  'Ben Wallace': { positions: ['Big'], target: [0, 9, 8, 40, 26, 48] },
  'Domantas Sabonis': { positions: ['Big'], target: [8, 34, 22, 42, 15, 12] },
  // Rim protectors
  'Hakeem Olajuwon': { positions: ['Big'], target: [2, 15, 30, 32, 30, 53] },
  'Dikembe Mutombo': { positions: ['Big'], target: [0, 6, 12, 38, 9, 64] },
  'Rudy Gobert': { positions: ['Big'], target: [0, 7, 12, 39, 11, 54] },
  'Dwight Howard': { positions: ['Big'], target: [1, 8, 18, 41, 16, 46] },
  'David Robinson': { positions: ['Big'], target: [2, 16, 28, 32, 24, 57] },
  'Victor Wembanyama': { positions: ['Big'], target: [38, 19, 30, 33, 20, 70] },
  'Bam Adebayo': { positions: ['Big'], target: [5, 24, 23, 32, 26, 30] },
  // Versatile bigs and post scorers
  'Shaquille O’Neal': { positions: ['Big'], target: [0, 14, 31, 35, 9, 42] },
  'Joel Embiid': { positions: ['Big'], target: [20, 22, 37, 33, 15, 38] },
  'Tim Duncan': { positions: ['Big'], target: [3, 18, 27, 34, 12, 45] },
  'Kevin Garnett': { positions: ['Big'], target: [10, 26, 25, 33, 24, 32] },
  'Dirk Nowitzki': { positions: ['Big'], target: [32, 14, 32, 25, 12, 14] },
  'Pau Gasol': { positions: ['Big'], target: [6, 24, 24, 31, 13, 38] },
  'Anthony Davis': { positions: ['Big'], target: [12, 13, 29, 33, 23, 46] },
};
