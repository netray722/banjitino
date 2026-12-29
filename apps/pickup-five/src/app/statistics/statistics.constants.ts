export const STATISTICS_MODES = ['Per game', 'Totals', 'Advanced metrics', 'Coverage'] as const;
const ADVANCED_HELP = {
  'FG%': 'Percentage of field goal attempts made, including three-pointers.',
  '3P%': 'Percentage of three-point attempts made.',
  'FT%': 'Percentage of free throws made.',
  'eFG%': 'Effective field goal percentage gives each made three an extra half make.',
  '2P%': 'Percentage of two-point attempts made.',
  'TS%':
    'True shooting percentage measures scoring efficiency including free throws. Points divided by twice the sum of field goal attempts and 0.44 times free throw attempts.',
  'AST/TO': 'Assists per turnover. A dash means no turnovers or missing data.',
  STOCKS: 'Steals and blocks combined per game.',
  PRA: 'Points, rebounds and assists combined per game.',
  PPS: 'Total points per field goal attempt, including points from free throws.',
  EFF: 'Efficiency per game adds points, rebounds, assists, steals and blocks, then subtracts turnovers and missed shots, including free throws.',
  DD: 'Games with at least 10 in two or more of points, rebounds, assists, steals and blocks.',
  TD: 'Games with at least 10 in three or more of points, rebounds, assists, steals and blocks.',
};
// JSON omits missing values. Keep the columns stable even with a single partial line.
export const ADVANCED_COLUMNS = Object.keys(ADVANCED_HELP);
export const STAT_HELP: Record<string, string> = {
  ...ADVANCED_HELP,
  'Win%': 'Percentage of games won.',
  'Loss%': 'Percentage of games lost.',
  'W–L': 'Wins and losses.',
  GP: 'Games played.',
};
export const SHOOTING_RATES = new Map([
  ['fga', 'FG%'],
  ['tpa', '3P%'],
  ['fta', 'FT%'],
]);
