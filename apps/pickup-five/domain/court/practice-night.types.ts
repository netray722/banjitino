export type PracticeScenario = 'empty' | 'check-in' | 'teams' | 'live' | 'tied';

export interface PracticeSetup {
  scenario: PracticeScenario;
  fictional: boolean;
  mode: 'Live' | 'Advanced';
  free: boolean;
}
