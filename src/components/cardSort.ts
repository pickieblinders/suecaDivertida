import { PlayingCard, strengthIndex, SUITS } from '../engine';

/** Groups by suit (fixed paus/ouros/copas/espadas order), weakest-to-strongest within each
 * suit, so a hand reads left-to-right the way a player would naturally fan real cards. */
export function sortedForDisplay(cards: PlayingCard[]): PlayingCard[] {
  return [...cards].sort((a, b) => {
    const suitDiff = SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
    if (suitDiff !== 0) return suitDiff;
    return strengthIndex(a.rank) - strengthIndex(b.rank);
  });
}
