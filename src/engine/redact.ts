import { HandState, MatchState, PlayerId, PowerType } from './types';

/**
 * A per-viewer projection of HandState safe to send to a networked client: other players'
 * hand contents, unused-power identities, and the secret trump (until it's actually revealed)
 * are hidden. The single-player build never needs this today because everything runs in one
 * local reducer, but keeping the reducer's state serializable and free of hidden mutable
 * globals means a future host can reuse it unchanged and just redact per recipient.
 */
export interface RedactedHandState
  extends Omit<HandState, 'hands' | 'secondaryDeck' | 'powers' | 'trump' | 'exchangeSubmissions'> {
  /** Own cards in full; other seats only reveal how many cards they hold. */
  hands: Record<PlayerId, HandState['hands'][PlayerId] | number>;
  powers: Record<PlayerId, { power: PowerType; used: boolean } | { used: boolean } | null>;
  trump: HandState['trump'] | null;
  exchangeSubmissions: Record<PlayerId, boolean>;
}

const TRUMP_HIDDEN_PHASES: HandState['phase'][] = ['secretTrump', 'modeChoice', 'cardExchange'];

export function redactHandForViewer(hand: HandState, viewerId: PlayerId): RedactedHandState {
  const hands = {} as RedactedHandState['hands'];
  for (const id of Object.keys(hand.hands).map(Number) as PlayerId[]) {
    hands[id] = id === viewerId ? hand.hands[id] : hand.hands[id].length;
  }

  const powers = {} as RedactedHandState['powers'];
  for (const id of Object.keys(hand.powers).map(Number) as PlayerId[]) {
    const p = hand.powers[id];
    if (!p) {
      powers[id] = null;
    } else if (id === viewerId) {
      powers[id] = { power: p.power, used: p.used };
    } else {
      powers[id] = { used: p.used };
    }
  }

  const trumpKnown = hand.dealerId === viewerId || !TRUMP_HIDDEN_PHASES.includes(hand.phase);
  const trump = trumpKnown ? hand.trump : null;

  const exchangeSubmissions = {} as RedactedHandState['exchangeSubmissions'];
  for (const id of Object.keys(hand.exchangeSubmissions).map(Number) as PlayerId[]) {
    exchangeSubmissions[id] = !!hand.exchangeSubmissions[id];
  }

  const { hands: _h, secondaryDeck: _s, powers: _p, trump: _t, exchangeSubmissions: _e, ...rest } = hand;
  return { ...rest, hands, powers, trump, exchangeSubmissions };
}

export interface RedactedMatchState extends Omit<MatchState, 'hand'> {
  hand: RedactedHandState | null;
}

/** Same idea as {@link redactHandForViewer}, but for the whole match — everything outside
 * `hand` (score, dealer, past-hand history) is already public once a hand is over. */
export function redactMatchForViewer(match: MatchState, viewerId: PlayerId): RedactedMatchState {
  return { ...match, hand: match.hand ? redactHandForViewer(match.hand, viewerId) : null };
}
