import { buildMainDeck } from '../engine/deck';
import { isStronger } from '../engine/ranking';
import { HandState, PlayerId, PlayingCard } from '../engine/types';

let cachedDeck: PlayingCard[] | null = null;
function fullDeck(): PlayingCard[] {
  return cachedDeck ?? (cachedDeck = buildMainDeck());
}

function allEverPlayedCardIds(hand: HandState): Set<string> {
  const ids = new Set<string>();
  for (const trick of hand.tricks) {
    for (const p of trick.plays) ids.add(p.card.id);
  }
  return ids;
}

/** Cards not in this player's own hand and never seen played — i.e. still hidden in some other hand.
 * Only ever reasons from `playerId`'s own hand + public trick history, never another seat's hand,
 * so bot teammates don't get to "see" the human's cards. */
export function remainingUnseenCards(hand: HandState, playerId: PlayerId): PlayingCard[] {
  const played = allEverPlayedCardIds(hand);
  const ownIds = new Set(hand.hands[playerId].map((c) => c.id));
  return fullDeck().filter((c) => !played.has(c.id) && !ownIds.has(c.id));
}

export function isCurrentlyHighestOfSuit(card: PlayingCard, unseen: PlayingCard[]): boolean {
  return !unseen.some((c) => c.suit === card.suit && isStronger(c.rank, card.rank));
}
