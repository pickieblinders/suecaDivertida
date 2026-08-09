import { PlayedCard, PlayerId, Suit, TrumpState } from './types';

function priority(play: PlayedCard, ledSuit: Suit, trump: TrumpState): [number, number] {
  if (trump.history.includes(play.effectiveSuit)) return [2, play.effectiveStrength];
  if (play.effectiveSuit === ledSuit) return [1, play.effectiveStrength];
  return [0, -1];
}

function isOriginal(play: PlayedCard): boolean {
  return !play.modifiedSuit && !play.modifiedRank;
}

/** Returns true if `challenger` beats the current best play. Card strength is always what
 * decides among trump cards, regardless of which active trump suit each belongs to — when two
 * different trump suits clash (multiple Espadas activations), whichever card has the higher
 * effective strength wins outright, no matter which suit it is or when it was played. The
 * manual's tie-break (an unmodified card always beats a power-modified one; if neither is
 * original, the one played later wins) only comes into play on an exact strength tie — whether
 * that's two trump cards of equal strength (same suit or different), or, when nobody trumps,
 * two cards of the led suit tied for strength. */
function beats(challenger: PlayedCard, best: PlayedCard, ledSuit: Suit, trump: TrumpState): boolean {
  const pc = priority(challenger, ledSuit, trump);
  const pb = priority(best, ledSuit, trump);
  if (pc[0] !== pb[0]) return pc[0] > pb[0];
  if (pc[1] !== pb[1]) return pc[1] > pb[1];
  // Exact tie on category/strength (same trump suit, different trump suits at equal strength,
  // same led suit, or both off-suit).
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
