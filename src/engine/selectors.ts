import { nextPlayer, HandState, PLAYER_IDS, PlayerId, Trick } from './types';

/** The two players (never the dealer or the mode-chooser) who blind-swap cards during setup. */
export function exchangePlayers(hand: HandState): [PlayerId, PlayerId] {
  const chooser = nextPlayer(hand.dealerId);
  const remaining = PLAYER_IDS.filter((p) => p !== hand.dealerId && p !== chooser);
  return [remaining[0], remaining[1]];
}

export function currentTrick(hand: HandState): Trick | null {
  if (hand.tricks.length === 0) return null;
  const last = hand.tricks[hand.tricks.length - 1];
  return last.winnerId === null ? last : null;
}

/** Whose turn it is to play a card, or null if we're not in a card-playing moment. */
export function whoseTurn(hand: HandState): PlayerId | null {
  if (hand.phase !== 'playing') return null;
  const trick = currentTrick(hand);
  if (!trick) return null;
  if (trick.plays.length === 0) return trick.leaderId;
  if (trick.plays.length >= 4) return null;
  let p = trick.leaderId;
  for (let i = 0; i < trick.plays.length; i++) p = nextPlayer(p);
  return p;
}

export function hasSuit(hand: HandState, playerId: PlayerId, suit: string): boolean {
  return hand.hands[playerId].some((c) => c.suit === suit);
}

/** Cards this player may legally play right now WITHOUT activating a power. */
export function legalCardIdsWithoutPower(hand: HandState, playerId: PlayerId): string[] {
  const trick = currentTrick(hand);
  const cards = hand.hands[playerId];
  if (!trick || trick.plays.length === 0 || !trick.ledSuit) {
    return cards.map((c) => c.id);
  }
  const ledSuit = trick.ledSuit;
  const followable = cards.filter((c) => c.suit === ledSuit);
  if (followable.length > 0) return followable.map((c) => c.id);
  return cards.map((c) => c.id);
}

/** True if this player must invoke Ouros (or Joker-as-Ouros) to legally play `cardId` right now. */
export function requiresOurosToPlay(hand: HandState, playerId: PlayerId, cardId: string): boolean {
  const legalWithoutPower = legalCardIdsWithoutPower(hand, playerId);
  return !legalWithoutPower.includes(cardId);
}

export function unusedPower(hand: HandState, playerId: PlayerId) {
  const p = hand.powers[playerId];
  return p && !p.used ? p : null;
}

/** Every seat with an actionable decision pending right now (usually one, but card exchange
 * and the Paus/Espadas windows can have more than one player deciding independently).
 * Shared by the local bot orchestrator and the multiplayer server so "whose move is it"
 * is defined in exactly one place. */
export function pendingActors(hand: HandState | null): PlayerId[] {
  if (!hand) return [];
  switch (hand.phase) {
    case 'secretTrump':
      return [hand.dealerId];
    case 'modeChoice':
      return [nextPlayer(hand.dealerId)];
    case 'cardExchange': {
      const [pA, pB] = exchangePlayers(hand);
      const pending: PlayerId[] = [];
      if (!hand.exchangeSubmissions[pA]) pending.push(pA);
      if (!hand.exchangeSubmissions[pB]) pending.push(pB);
      return pending;
    }
    case 'playing': {
      const turn = whoseTurn(hand);
      return turn !== null ? [turn] : [];
    }
    case 'pausWindow':
      return hand.pausWindow!.eligible.filter((p) => !hand.pausWindow!.decided.includes(p));
    case 'espadasWindow':
      return hand.espadasWindow!.eligible.filter((p) => !hand.espadasWindow!.decided.includes(p));
    default:
      return [];
  }
}
