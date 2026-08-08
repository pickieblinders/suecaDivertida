import { strengthIndex } from './ranking';
import { PlayedCard, PlayerId, Suit, TrumpState } from './types';

function priority(play: PlayedCard, ledSuit: Suit, trump: TrumpState): [number, number, number] {
  const trumpDeclareIndex = trump.history.lastIndexOf(play.effectiveSuit);
  if (trumpDeclareIndex >= 0) {
    return [2, trumpDeclareIndex, strengthIndex(play.effectiveRank)];
  }
  if (play.effectiveSuit === ledSuit) {
    return [1, -1, strengthIndex(play.effectiveRank)];
  }
  return [0, -1, -1];
}

function isOriginal(play: PlayedCard): boolean {
  return !play.modifiedSuit && !play.modifiedRank;
}

/** Returns true if `challenger` beats the current best play, applying the manual's tie-break:
 * an unmodified card always beats a power-modified one; if neither is original, the one played later wins. */
function beats(challenger: PlayedCard, best: PlayedCard, ledSuit: Suit, trump: TrumpState): boolean {
  const pc = priority(challenger, ledSuit, trump);
  const pb = priority(best, ledSuit, trump);
  for (let i = 0; i < 3; i++) {
    if (pc[i] !== pb[i]) return pc[i] > pb[i];
  }
  // Exact tie on category/trump-recency/strength.
  const challengerOriginal = isOriginal(challenger);
  const bestOriginal = isOriginal(best);
  if (challengerOriginal !== bestOriginal) return challengerOriginal;
  return challenger.playIndex > best.playIndex;
}

export function resolveTrickWinner(plays: PlayedCard[], ledSuit: Suit, trump: TrumpState): PlayerId {
  let best = plays[0];
  for (let i = 1; i < plays.length; i++) {
    if (beats(plays[i], best, ledSuit, trump)) best = plays[i];
  }
  return best.playerId;
}
