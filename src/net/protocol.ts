import { Difficulty } from '../ai/types';
import { HandAction, PlayerId } from '../engine';
import { RedactedMatchState } from '../engine/redact';

export interface SeatInfo {
  playerId: PlayerId;
  name: string | null;
  connected: boolean;
  isBot: boolean;
}

export type ClientToServer =
  | { type: 'CREATE_ROOM'; name: string; targetPoints: number; botDifficulty: Difficulty }
  | { type: 'JOIN_ROOM'; roomCode: string; name: string; token?: string }
  | { type: 'ADD_BOT' }
  | { type: 'START_MATCH' }
  | { type: 'GAME_ACTION'; action: HandAction }
  | { type: 'CONTINUE_MATCH' }
  | { type: 'LEAVE_ROOM' }
  | { type: 'SWAP_SEAT'; targetSeat: PlayerId }
  | { type: 'SHUFFLE_SEATS' }
  | { type: 'REMOVE_SEAT'; targetSeat: PlayerId };

export type ServerToClient =
  | { type: 'JOINED'; roomCode: string; you: PlayerId; token: string }
  | {
      type: 'ROOM_STATE';
      roomCode: string;
      seats: SeatInfo[];
      hostPlayerId: PlayerId;
      targetPoints: number;
      botDifficulty: Difficulty;
      started: boolean;
    }
  | { type: 'MATCH_STATE'; match: RedactedMatchState }
  | { type: 'YOU_ARE'; playerId: PlayerId }
  | { type: 'ERROR'; message: string };
