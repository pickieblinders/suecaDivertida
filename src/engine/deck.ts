import { PlayingCard, PowerCard, RANKS, SUITS } from './types';

export function buildMainDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return deck;
}

/** The "monte secundário": 8 and 9 of every suit (each grants that suit's power) plus one Joker.
 * These cards never enter normal play — they only decide which power each player holds. */
export function buildPowerDeck(): PowerCard[] {
  const deck: PowerCard[] = [];
  for (const suit of SUITS) {
    for (const rank of ['8', '9'] as const) {
      deck.push({ id: `power-${suit}-${rank}`, power: suit, face: { kind: 'suited', suit, rank } });
    }
  }
  deck.push({ id: 'power-joker', power: 'joker', face: { kind: 'joker' } });
  return deck;
}
