import { nextPlayer, HandState, PLAYER_IDS, PlayerId, PlayingCard, PowerType, Trick } from './types';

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

/** True once any active trump suit has actually cut a trick (a player, unable to follow the
 * led suit, played trump) — the conventional signal that it's now fine to lead trump. */
export function trumpHasBeenCut(hand: HandState): boolean {
  const trumpSuits = hand.trump?.history;
  if (!trumpSuits || trumpSuits.length === 0) return false;
  for (const trick of hand.tricks) {
    if (!trick.ledSuit) continue;
    for (const play of trick.plays) {
      if (play.effectiveSuit !== trick.ledSuit && trumpSuits.includes(play.effectiveSuit)) return true;
    }
  }
  return false;
}

/** Cards this player may legally play right now WITHOUT activating a power. `cardsOverride`
 * lets a caller check legality against a hypothetical hand (e.g. the Copas power's post-swap
 * hand) instead of the player's actual current hand. */
export function legalCardIdsWithoutPower(hand: HandState, playerId: PlayerId, cardsOverride?: PlayingCard[]): string[] {
  const trick = currentTrick(hand);
  const cards = cardsOverride ?? hand.hands[playerId];
  if (!trick || trick.plays.length === 0 || !trick.ledSuit) {
    // Leading: trump can't open the trick unless it's the only suit left in hand, or trump
    // has already been cut into at least once this hand.
    const trumpSuits = hand.trump?.history;
    if (trumpSuits && trumpSuits.length > 0 && !trumpHasBeenCut(hand)) {
      const nonTrump = cards.filter((c) => !trumpSuits.includes(c.suit));
      if (nonTrump.length > 0) return nonTrump.map((c) => c.id);
    }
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

/** Detects a power flipping from unused to used between two hand snapshots of the SAME hand
 * (e.g. across renders, or across a bot's applied action) — used to surface a "power used"
 * notification and to pace bot timing so the reveal is actually noticeable. Returns the player
 * and the concrete power (Joker resolves to whatever it was used as) or null if nothing changed. */
export function powerJustActivated(
  prev: HandState | null,
  next: HandState
): { playerId: PlayerId; power: PowerType } | null {
  if (!prev) return null;
  for (const playerId of PLAYER_IDS) {
    const before = prev.powers[playerId];
    const after = next.powers[playerId];
    if (after?.used && !before?.used) {
      return { playerId, power: after.usedAs ?? after.power };
    }
  }
  return null;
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
