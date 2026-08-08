import { GameMode, PlayerId, PowerActivation, Suit, TeamId } from './types';

export type HandAction =
  | { type: 'CHOOSE_SECRET_TRUMP'; playerId: PlayerId; cardId: string }
  | { type: 'CHOOSE_MODE'; playerId: PlayerId; mode: GameMode }
  | { type: 'SUBMIT_EXCHANGE'; playerId: PlayerId; cardIds: [string, string, string] }
  | { type: 'PLAY_CARD'; playerId: PlayerId; cardId: string; power?: PowerActivation }
  | { type: 'ACTIVATE_PAUS'; playerId: PlayerId; asJoker?: boolean }
  | { type: 'PASS_PAUS_WINDOW'; playerId: PlayerId }
  | { type: 'ESPADAS_DECISION'; playerId: PlayerId; activate: boolean; newSuit?: Suit; asJoker?: boolean }
  | { type: 'RESOLVE_TIE_BREAK'; pick: TeamId };

export type MatchAction = HandAction | { type: 'CONTINUE_MATCH'; seed: number };
