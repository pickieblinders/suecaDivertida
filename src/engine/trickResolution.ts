import { PlayedCard, PlayerId, Suit, TrumpState } from './types';

function priority(play: PlayedCard, ledSuit: Suit, trump: TrumpState): [number, number] {
  if (trump.history.includes(play.effectiveSuit)) return [2, play.effectiveStrength];
  if (play.effectiveSuit === ledSuit) return [1, play.effectiveStrength];
  return [0, -1];
}

function isOriginal(play: PlayedCard): boolean {
  return !play.modifiedSuit && !play.modifiedRank;
}

/** Only the dealer's original secret pick counts as "original" trump — every suit added later
 * via Espadas is equally power-modified, no matter which order they were declared in. */
function isOriginalTrumpSuit(suit: Suit, trump: TrumpState): boolean {
  return suit === trump.history[0];
}

/** Returns true if `challenger` beats the current best play, applying the manual's tie-break:
 * an unmodified card always beats a power-modified one; if neither is original, the one played
 * later wins. Two different suits can both be active trump at once (multiple Espadas
 * activations) — when they clash, that same tie-break governs at the suit level: the original
 * secret trump beats any later Espadas-declared suit outright, and if neither suit is the
 * original, strength is irrelevant — whichever was played later wins. */
function beats(challenger: PlayedCard, best: PlayedCard, ledSuit: Suit, trump: TrumpState): boolean {
  const challengerIsTrump = trump.history.includes(challenger.effectiveSuit);
  const bestIsTrump = trump.history.includes(best.effectiveSuit);

  if (challengerIsTrump && bestIsTrump && challenger.effectiveSuit !== best.effectiveSuit) {
    const challengerOriginalSuit = isOriginalTrumpSuit(challenger.effectiveSuit, trump);
    const bestOriginalSuit = isOriginalTrumpSuit(best.effectiveSuit, trump);
    if (challengerOriginalSuit !== bestOriginalSuit) return challengerOriginalSuit;
    return challenger.playIndex > best.playIndex;
  }

  const pc = priority(challenger, ledSuit, trump);
  const pb = priority(best, ledSuit, trump);
  if (pc[0] !== pb[0]) return pc[0] > pb[0];
  if (pc[1] !== pb[1]) return pc[1] > pb[1];
  // Exact tie on category/strength (same trump suit, same led suit, or both off-suit).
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
