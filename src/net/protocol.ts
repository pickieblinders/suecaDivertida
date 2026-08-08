import { HandAction, PlayerId } from '../engine';
import { RedactedMatchState } from '../engine/redact';

export interface SeatInfo {
  playerId: PlayerId;
  name: string | null;
  connected: boolean;
  isBot: boolean;
}

export type ClientToServer =
  | { type: 'CREATE_ROOM'; name: string; targetPoints: number }
  | { type: 'JOIN_ROOM'; roomCode: string; name: string; token?: string }
  | { type: 'ADD_BOT' }
  | { type: 'START_MATCH' }
  | { type: 'GAME_ACTION'; action: HandAction }
  | { type: 'CONTINUE_MATCH' }
  | { type: 'LEAVE_ROOM' };

export type ServerToClient =
  | { type: 'JOINED'; roomCode: string; you: PlayerId; token: string }
  | { type: 'ROOM_STATE'; roomCode: string; seats: SeatInfo[]; hostPlayerId: PlayerId; targetPoints: number; started: boolean }
  | { type: 'MATCH_STATE'; match: RedactedMatchState }
  | { type: 'ERROR'; message: string };
