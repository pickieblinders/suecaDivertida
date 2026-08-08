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

// mistakeRate is deliberately low even on "easy" — real beginners still get obvious plays right
// (cutting a lone Ace when void of the led suit, following suit when they can). What should vary
// across difficulty is the *sophistication* of judgment calls (power timing, card counting,
// Invertida sweep-hunting), not whether the bot forgets how to play at all.
export const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  facil: { mistakeRate: 0.22, randomPowerUse: 0.6, countCards: false, huntsForSweep: false },
  medio: { mistakeRate: 0.1, randomPowerUse: 0.3, countCards: false, huntsForSweep: false },
  dificil: { mistakeRate: 0.03, randomPowerUse: 0.08, countCards: true, huntsForSweep: true },
};
