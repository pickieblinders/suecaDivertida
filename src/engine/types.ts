export type Suit = 'paus' | 'ouros' | 'copas' | 'espadas';
export const SUITS: Suit[] = ['paus', 'ouros', 'copas', 'espadas'];

export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | 'J' | 'Q' | 'K';
export const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', 'J', 'Q', 'K'];

/** Weakest -> strongest trick-taking order. */
export const STRENGTH_ORDER: Rank[] = ['2', '3', '4', '5', '6', 'Q', 'J', 'K', '7', 'A'];

export const CARD_POINTS: Record<Rank, number> = {
  A: 11,
  '7': 10,
  K: 4,
  J: 3,
  Q: 2,
  '2': 0,
  '3': 0,
  '4': 0,
  '5': 0,
  '6': 0,
};

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type PlayerId = 0 | 1 | 2 | 3;
export const PLAYER_IDS: PlayerId[] = [0, 1, 2, 3];
export type TeamId = 0 | 1;

export function teamOf(playerId: PlayerId): TeamId {
  return (playerId % 2) as TeamId;
}

export function partnerOf(playerId: PlayerId): PlayerId {
  return ((playerId + 2) % 4) as PlayerId;
}

export function nextPlayer(playerId: PlayerId): PlayerId {
  return ((playerId + 1) % 4) as PlayerId;
}

export type PowerType = 'paus' | 'ouros' | 'copas' | 'espadas' | 'joker';
export const POWER_TYPES: PowerType[] = ['paus', 'ouros', 'copas', 'espadas', 'joker'];

/** Bonus points a player's team scores at hand-end if the power is never used (needs >=1 trick won). */
export const POWER_NON_USE_BONUS: Record<PowerType, number> = {
  paus: 5,
  ouros: 5,
  copas: 5,
  espadas: 5,
  joker: 10,
};

export interface PowerCard {
  id: string;
  power: PowerType;
  face: { kind: 'suited'; suit: Suit; rank: '8' | '9' } | { kind: 'joker' };
}

export type GameMode = 'normal' | 'invertida';

/** What a player's power resolved to for this hand (Joker included, once chosen). */
export interface PlayerPower {
  power: PowerType;
  card: PowerCard;
  used: boolean;
  /** Which underlying power the Joker was used as, once activated. */
  usedAs?: Exclude<PowerType, 'joker'>;
}

export type PowerActivation =
  | { type: 'ouros'; newSuit: Suit }
  | { type: 'copas'; giveCardId: string; takeCardId: string }
  | { type: 'joker-ouros'; newSuit: Suit }
  | { type: 'joker-copas'; giveCardId: string; takeCardId: string };

export interface PlayedCard {
  playerId: PlayerId;
  card: PlayingCard;
  playIndex: number;
  effectiveSuit: Suit;
  /** Display-only rank, capped to a real card face ('2'..'A') — see {@link effectiveStrength}
   * for the actual comparison value, which a Paus boost can push past that cap. */
  effectiveRank: Rank;
  /** The value actually used to resolve the trick. Equal to `strengthIndex(effectiveRank)` for
   * an unmodified play; for a Paus-boosted 7 or A it goes past the top of that scale (there's no
   * card face above Ace to display, but the boosted card still wins outright over a real one). */
  effectiveStrength: number;
  modifiedSuit: boolean;
  modifiedRank: boolean;
  /** True once this play resolved a "must exchange for a different suit" via Ouros/Joker-Ouros. */
  ourosActivated: boolean;
}

export interface Trick {
  index: number; // 0..9
  leaderId: PlayerId;
  ledSuit: Suit | null;
  plays: PlayedCard[];
  winnerId: PlayerId | null;
}

export interface TrumpState {
  /** [initial secret trump, ...suits declared later via Espadas, in declaration order]. */
  history: Suit[];
}

/** One entry per time the trump suit was set — the dealer's secret pick, then any later
 * Espadas activations — kept purely for the game log, since `TrumpState.history` alone can't
 * say which card or player was behind a given suit. */
export interface TrumpEvent {
  suit: Suit;
  source: 'secret' | 'espadas';
  playerId: PlayerId;
  /** Only set for the initial secret pick — the literal card whose suit became trump. */
  cardId?: string;
  /** Same card's rank, stored directly rather than looked up from a hand — like classic Sueca's
   * face-up trump card, this is shown to every player once trump is known, so it must be safe
   * to read without reaching into the dealer's still-private hand. */
  rank?: Rank;
}

export type HandPhase =
  | 'dealing'
  | 'secretTrump'
  | 'modeChoice'
  | 'cardExchange'
  | 'powerDeal'
  | 'trumpReveal'
  | 'playing'
  | 'pausWindow'
  | 'espadasWindow'
  | 'handScoring'
  | 'handOver';

export interface PendingPausWindow {
  trickIndex: number;
  /** Players still eligible to decide (own card in this trick, unused Paus/Joker-as-Paus power). */
  eligible: PlayerId[];
  decided: PlayerId[];
}

export interface PendingEspadasWindow {
  eligible: PlayerId[];
  decided: PlayerId[];
}

export interface WinBonus {
  type: 'simples' | 'capote' | 'bandeira' | 'todasVazas';
  matchPoints: number;
}

export interface HandResult {
  mode: GameMode;
  /** Points made from cards alone (cemetery contents), before any power non-use bonus. */
  cardPoints: [number, number];
  /** Final points after non-use bonuses are applied — cardPoints plus (Normal) or minus
   * (Invertida, where lower is better) each team's bonuses. This is what actually decides the
   * hand's winner. */
  teamPoints: [number, number];
  teamTricksWon: [number, number];
  nonUseBonuses: { playerId: PlayerId; power: PowerType; bonus: number }[];
  winningTeam: TeamId;
  winBonus: WinBonus;
  wasTieBreak: boolean;
}

export interface HandState {
  handNumber: number;
  dealerId: PlayerId;
  phase: HandPhase;
  hands: Record<PlayerId, PlayingCard[]>;
  secondaryDeck: PowerCard[]; // remaining undealt power cards (kept for transparency/debug; not otherwise used)
  powers: Record<PlayerId, PlayerPower | null>;
  mode: GameMode | null;
  trump: TrumpState | null;
  cemeteries: [PlayingCard[], PlayingCard[]]; // by TeamId
  tricks: Trick[];
  currentTrickIndex: number;
  pausWindow: PendingPausWindow | null;
  espadasWindow: PendingEspadasWindow | null;
  trumpLog: TrumpEvent[];
  exchangeSubmissions: Partial<Record<PlayerId, string[]>>;
  result: HandResult | null;
}

export interface MatchState {
  targetPoints: number;
  matchScore: [number, number];
  dealerId: PlayerId;
  handNumber: number;
  hand: HandState | null;
  matchWinner: TeamId | null;
  history: HandResult[];
}
