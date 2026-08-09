import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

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
  removeSeat: (targetSeat: PlayerId) => void;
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
  // Tracks the room membership we're supposed to hold, independent of the current socket's
  // life span, so a fresh connection (after a blip, a backgrounded app, or a reconnect retry)
  // can silently reclaim the same seat with JOIN_ROOM instead of leaving the player stranded.
  // Cleared only on an intentional leaveRoom(), never on a mere disconnect.
  const nameRef = useRef<string | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [you, setYou] = useState<PlayerId | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [match, setMatch] = useState<MatchState | null>(null);

  const clearReconnectTimer = () => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  };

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
        clearReconnectTimer();
        reconnectAttemptRef.current = 0;
        const isJoinOrCreate = msg.type === 'CREATE_ROOM' || msg.type === 'JOIN_ROOM';
        if (!isJoinOrCreate && roomCodeRef.current && nameRef.current) {
          // A brand-new socket has no session on the server yet — silently reclaim our seat
          // first so this pending action lands on an authenticated connection instead of being
          // rejected and dropped.
          ws.send(
            JSON.stringify({
              type: 'JOIN_ROOM',
              roomCode: roomCodeRef.current,
              name: nameRef.current,
              token: tokenRef.current ?? undefined,
            } satisfies ClientToServer)
          );
        }
        ws.send(JSON.stringify(msg));
      };
      ws.onmessage = (ev) => handleServerMessage(JSON.parse(String(ev.data)));
      ws.onerror = () => setStatus('error');
      ws.onclose = () => {
        wsRef.current = null;
        setStatus('disconnected');
        // A blip, a backgrounded app, or a network switch all end up here. If we were mid-session
        // (not an intentional leaveRoom, which clears these refs first), keep trying to reclaim
        // the seat instead of leaving the player stuck showing as "disconnected" forever.
        if (roomCodeRef.current && nameRef.current) {
          const attempt = reconnectAttemptRef.current++;
          const delay = Math.min(1500 * 2 ** attempt, 10000);
          clearReconnectTimer();
          reconnectTimerRef.current = setTimeout(() => {
            reconnectTimerRef.current = null;
            send({
              type: 'JOIN_ROOM',
              roomCode: roomCodeRef.current!,
              name: nameRef.current!,
              token: tokenRef.current ?? undefined,
            });
          }, delay);
        }
      };
    },
    [serverUrl]
  );

  // On backgrounding, mobile OSes (and some mobile browsers) can silently kill the WebSocket
  // well before the backoff timer above would retry. Reconnect immediately when the app/tab
  // comes back to the foreground instead of waiting.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (!roomCodeRef.current || !nameRef.current) return;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;
      clearReconnectTimer();
      reconnectAttemptRef.current = 0;
      send({ type: 'JOIN_ROOM', roomCode: roomCodeRef.current, name: nameRef.current, token: tokenRef.current ?? undefined });
    });
    return () => sub.remove();
  }, [send]);

  const handleServerMessage = useCallback((msg: ServerToClient) => {
    if (msg.type === 'JOINED') {
      setYou(msg.you);
      setError(null);
      roomCodeRef.current = msg.roomCode;
      tokenRef.current = msg.token;
      reconnectAttemptRef.current = 0;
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
      clearReconnectTimer();
      wsRef.current?.close();
    };
  }, []);

  const createRoom = useCallback(
    (name: string, targetPoints: number, botDifficulty: Difficulty) => {
      nameRef.current = name;
      send({ type: 'CREATE_ROOM', name, targetPoints, botDifficulty });
    },
    [send]
  );

  const joinRoom = useCallback(
    (code: string, name: string) => {
      nameRef.current = name;
      roomCodeRef.current = code.trim().toUpperCase();
      send({ type: 'JOIN_ROOM', roomCode: roomCodeRef.current, name });
    },
    [send]
  );

  const addBot = useCallback(() => send({ type: 'ADD_BOT' }), [send]);
  const startMatchOnline = useCallback(() => send({ type: 'START_MATCH' }), [send]);
  const dispatchOnline = useCallback((action: HandAction) => send({ type: 'GAME_ACTION', action }), [send]);
  const continueMatchOnline = useCallback(() => send({ type: 'CONTINUE_MATCH' }), [send]);
  const swapSeat = useCallback((targetSeat: PlayerId) => send({ type: 'SWAP_SEAT', targetSeat }), [send]);
  const shuffleSeats = useCallback(() => send({ type: 'SHUFFLE_SEATS' }), [send]);
  const removeSeat = useCallback((targetSeat: PlayerId) => send({ type: 'REMOVE_SEAT', targetSeat }), [send]);

  const leaveRoom = useCallback(() => {
    clearReconnectTimer();
    reconnectAttemptRef.current = 0;
    nameRef.current = null;
    roomCodeRef.current = null;
    tokenRef.current = null;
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
      removeSeat,
    }),
    [status, error, you, room, createRoom, joinRoom, addBot, startMatchOnline, leaveRoom, clearError, swapSeat, shuffleSeats, removeSeat]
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
      connectionStatus: status === 'connected' ? 'connected' : 'reconnecting',
    };
  }, [you, room, match, leaveRoom, dispatchOnline, continueMatchOnline, status]);

  return (
    <OnlineContext.Provider value={onlineValue}>
      {room?.started && gameValue ? <GameContext.Provider value={gameValue}>{children}</GameContext.Provider> : children}
    </OnlineContext.Provider>
  );
}
