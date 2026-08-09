import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { Difficulty } from '../ai/types';
import { HandAction, MatchState, PlayerId } from '../engine';
import { ClientToServer, SeatInfo, ServerToClient } from '../net/protocol';
import { GameContext, GameContextValue } from './GameController';

type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

export interface RoomState {
  roomCode: string;
  seats: SeatInfo[];
  hostPlayerId: PlayerId;
  targetPoints: number;
  botDifficulty: Difficulty;
  started: boolean;
}

interface OnlineContextValue {
  status: ConnectionStatus;
  error: string | null;
  you: PlayerId | null;
  room: RoomState | null;
  createRoom: (name: string, targetPoints: number, botDifficulty: Difficulty) => void;
  joinRoom: (code: string, name: string) => void;
  addBot: () => void;
  startMatch: () => void;
  leaveRoom: () => void;
  clearError: () => void;
  swapSeat: (targetSeat: PlayerId) => void;
  shuffleSeats: () => void;
}

const OnlineContext = createContext<OnlineContextValue | null>(null);

export function useOnlineRoom(): OnlineContextValue {
  const ctx = useContext(OnlineContext);
  if (!ctx) throw new Error('useOnlineRoom must be used within OnlineGameControllerProvider');
  return ctx;
}

function tokenKey(roomCode: string) {
  return `sueca-divertida:token:${roomCode}`;
}

export function OnlineGameControllerProvider({ serverUrl, children }: { serverUrl: string; children: React.ReactNode }) {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [you, setYou] = useState<PlayerId | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [match, setMatch] = useState<MatchState | null>(null);

  const send = useCallback(
    (msg: ClientToServer) => {
      const existing = wsRef.current;
      if (existing && existing.readyState === WebSocket.OPEN) {
        existing.send(JSON.stringify(msg));
        return;
      }

      setStatus('connecting');
      const ws = new WebSocket(serverUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        ws.send(JSON.stringify(msg));
      };
      ws.onmessage = (ev) => handleServerMessage(JSON.parse(String(ev.data)));
      ws.onerror = () => setStatus('error');
      ws.onclose = () => setStatus('disconnected');
    },
    [serverUrl]
  );

  const handleServerMessage = useCallback((msg: ServerToClient) => {
    if (msg.type === 'JOINED') {
      setYou(msg.you);
      setError(null);
      AsyncStorage.setItem(tokenKey(msg.roomCode), msg.token).catch(() => {});
    } else if (msg.type === 'ROOM_STATE') {
      setRoom({
        roomCode: msg.roomCode,
        seats: msg.seats,
        hostPlayerId: msg.hostPlayerId,
        targetPoints: msg.targetPoints,
        botDifficulty: msg.botDifficulty,
        started: msg.started,
      });
    } else if (msg.type === 'MATCH_STATE') {
      // The server already redacted this per-viewer; downstream UI only ever reads the
      // viewer's own hand contents/power and card *counts* for other seats, both of which
      // survive redaction, so this is safe to treat as a MatchState here.
      setMatch(msg.match as unknown as MatchState);
    } else if (msg.type === 'YOU_ARE') {
      setYou(msg.playerId);
    } else if (msg.type === 'ERROR') {
      setError(msg.message);
    }
  }, []);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const createRoom = useCallback(
    (name: string, targetPoints: number, botDifficulty: Difficulty) => send({ type: 'CREATE_ROOM', name, targetPoints, botDifficulty }),
    [send]
  );

  const joinRoom = useCallback(
    (code: string, name: string) => send({ type: 'JOIN_ROOM', roomCode: code.trim().toUpperCase(), name }),
    [send]
  );

  const addBot = useCallback(() => send({ type: 'ADD_BOT' }), [send]);
  const startMatchOnline = useCallback(() => send({ type: 'START_MATCH' }), [send]);
  const dispatchOnline = useCallback((action: HandAction) => send({ type: 'GAME_ACTION', action }), [send]);
  const continueMatchOnline = useCallback(() => send({ type: 'CONTINUE_MATCH' }), [send]);
  const swapSeat = useCallback((targetSeat: PlayerId) => send({ type: 'SWAP_SEAT', targetSeat }), [send]);
  const shuffleSeats = useCallback(() => send({ type: 'SHUFFLE_SEATS' }), [send]);

  const leaveRoom = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'LEAVE_ROOM' } satisfies ClientToServer));
    }
    wsRef.current?.close();
    wsRef.current = null;
    setRoom(null);
    setMatch(null);
    setYou(null);
    setStatus('idle');
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const onlineValue = useMemo<OnlineContextValue>(
    () => ({
      status,
      error,
      you,
      room,
      createRoom,
      joinRoom,
      addBot,
      startMatch: startMatchOnline,
      leaveRoom,
      clearError,
      swapSeat,
      shuffleSeats,
    }),
    [status, error, you, room, createRoom, joinRoom, addBot, startMatchOnline, leaveRoom, clearError, swapSeat, shuffleSeats]
  );

  const gameValue = useMemo<GameContextValue | null>(() => {
    if (you === null || !room) return null;
    const seatNames = {} as Record<PlayerId, string>;
    for (const seat of room.seats) seatNames[seat.playerId] = seat.name ?? `Jogador ${seat.playerId}`;
    // Once a match is running, a disconnected human seat leaves the other players stuck waiting
    // on a turn that will never come — surface who's gone so GameScreen can offer a way out.
    const disconnectedPlayerNames = room.seats
      .filter((s) => s.playerId !== you && s.name !== null && !s.isBot && !s.connected)
      .map((s) => s.name!);
    const botSeatIds = room.seats.filter((s) => s.isBot).map((s) => s.playerId);

    return {
      match,
      settings: { difficulty: room.botDifficulty, targetPoints: room.targetPoints, playerName: seatNames[you] ?? '' },
      humanPlayerId: you,
      isHost: you === room.hostPlayerId,
      seatNames,
      isOnline: true,
      disconnectedPlayerNames,
      startMatch: leaveRoom,
      dispatch: dispatchOnline,
      continueMatch: continueMatchOnline,
      backToMenu: leaveRoom,
      updateSettings: () => {},
      awaitingBot: false,
      hasSavedSession: false,
      resumeSession: () => {},
      botSeatIds,
    };
  }, [you, room, match, leaveRoom, dispatchOnline, continueMatchOnline]);

  return (
    <OnlineContext.Provider value={onlineValue}>
      {room?.started && gameValue ? <GameContext.Provider value={gameValue}>{children}</GameContext.Provider> : children}
    </OnlineContext.Provider>
  );
}
