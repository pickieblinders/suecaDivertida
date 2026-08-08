export type Difficulty = 'facil' | 'medio' | 'dificil';

export interface DifficultyProfile {
  /** Chance [0,1] the bot ignores its heuristic and plays a random legal move instead. */
  mistakeRate: number;
  /** Chance [0,1] it activates an eligible power somewhat arbitrarily instead of by heuristic timing. */
  randomPowerUse: number;
  /** Tracks which cards are already accounted for to reason about what opponents can still hold. */
  countCards: boolean;
  /** Looks for a guaranteed full sweep in Invertida instead of always ducking tricks. */
  huntsForSweep: boolean;
}

export const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  facil: { mistakeRate: 0.55, randomPowerUse: 0.7, countCards: false, huntsForSweep: false },
  medio: { mistakeRate: 0.2, randomPowerUse: 0.35, countCards: false, huntsForSweep: false },
  dificil: { mistakeRate: 0.03, randomPowerUse: 0.1, countCards: true, huntsForSweep: true },
};
