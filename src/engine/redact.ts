import { HandState, MatchState, PlayerId, PowerType, TrumpEvent } from './types';

/**
 * A per-viewer projection of HandState safe to send to a networked client: other players'
 * hand contents, unused-power identities, and the secret trump (until it's actually revealed)
 * are hidden. The single-player build never needs this today because everything runs in one
 * local reducer, but keeping the reducer's state serializable and free of hidden mutable
 * globals means a future host can reuse it unchanged and just redact per recipient.
 */
export interface RedactedHandState
  extends Omit<HandState, 'hands' | 'secondaryDeck' | 'powers' | 'trump' | 'trumpLog' | 'exchangeSubmissions'> {
  /** Own cards in full; other seats only reveal how many cards they hold. */
  hands: Record<PlayerId, HandState['hands'][PlayerId] | number>;
  powers: Record<PlayerId, { power: PowerType; used: boolean; usedAs?: PowerType } | { used: boolean } | null>;
  trump: HandState['trump'] | null;
  trumpLog: TrumpEvent[];
  exchangeSubmissions: Record<PlayerId, boolean>;
}

const TRUMP_HIDDEN_PHASES: HandState['phase'][] = ['secretTrump', 'modeChoice', 'cardExchange'];

/** Paus/Espadas window eligibility is derived from which power a player holds, so broadcasting
 * the full `eligible`/`decided` lists would leak other players' hidden power identity the
 * moment a window opens. Each viewer only ever needs to know about themselves. */
function redactWindow<T extends { eligible: PlayerId[]; decided: PlayerId[] }>(
  win: T | null,
  viewerId: PlayerId
): T | null {
  if (!win) return null;
  return { ...win, eligible: win.eligible.filter((p) => p === viewerId), decided: win.decided.filter((p) => p === viewerId) };
}

/** Hidden entirely while trump itself is still secret; once known, the suit/source/player of
 * each change is public, but `cardId` (which would reveal an exact card sitting in the dealer's
 * still-hidden hand) only stays visible to that same player. */
function redactTrumpLog(trumpLog: TrumpEvent[], trumpKnown: boolean, viewerId: PlayerId): TrumpEvent[] {
  if (!trumpKnown) return [];
  return trumpLog.map((e) => (e.playerId === viewerId ? e : { suit: e.suit, source: e.source, playerId: e.playerId }));
}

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
    } else if (id === viewerId || p.used) {
      // Using a power is what reveals it — once it's fired, everyone at the table already saw
      // what it was, so hiding it in the redacted state afterwards would just be inconsistent
      // with what players actually witnessed.
      powers[id] = { power: p.power, used: p.used, ...(p.usedAs ? { usedAs: p.usedAs } : {}) };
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

  const pausWindow = redactWindow(hand.pausWindow, viewerId);
  const espadasWindow = redactWindow(hand.espadasWindow, viewerId);
  const trumpLog = redactTrumpLog(hand.trumpLog, trumpKnown, viewerId);

  const {
    hands: _h,
    secondaryDeck: _s,
    powers: _p,
    trump: _t,
    trumpLog: _tl,
    exchangeSubmissions: _e,
    pausWindow: _pw,
    espadasWindow: _ew,
    ...rest
  } = hand;
  return { ...rest, hands, powers, trump, trumpLog, exchangeSubmissions, pausWindow, espadasWindow };
}

export interface RedactedMatchState extends Omit<MatchState, 'hand'> {
  hand: RedactedHandState | null;
}

/** Same idea as {@link redactHandForViewer}, but for the whole match — everything outside
 * `hand` (score, dealer, past-hand history) is already public once a hand is over. */
export function redactMatchForViewer(match: MatchState, viewerId: PlayerId): RedactedMatchState {
  return { ...match, hand: match.hand ? redactHandForViewer(match.hand, viewerId) : null };
}
