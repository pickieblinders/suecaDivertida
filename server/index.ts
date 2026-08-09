import { WebSocket, WebSocketServer } from 'ws';

import { Difficulty } from '../src/ai/types';
import { PlayerId } from '../src/engine';
import { redactMatchForViewer } from '../src/engine/redact';
import { ClientToServer, ServerToClient } from '../src/net/protocol';
import { Room } from './room';

const VALID_DIFFICULTIES: Difficulty[] = ['facil', 'medio', 'dificil'];

const PORT = Number(process.env.PORT) || 8787;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid ambiguity

interface Connection {
  ws: WebSocket;
  roomCode: string | null;
  playerId: PlayerId | null;
}

const rooms = new Map<string, Room>();
const connections = new Set<Connection>();

function generateRoomCode(): string {
  let code: string;
  do {
    code = Array.from({ length: 5 }, () => ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function send(ws: WebSocket, message: ServerToClient): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

function connectionsInRoom(roomCode: string): Connection[] {
  return [...connections].filter((c) => c.roomCode === roomCode && c.playerId !== null);
}

function broadcastRoom(room: Room): void {
  const conns = connectionsInRoom(room.code);
  for (const conn of conns) {
    send(conn.ws, {
      type: 'ROOM_STATE',
      roomCode: room.code,
      seats: room.seatInfos(),
      hostPlayerId: room.hostPlayerId,
      targetPoints: room.targetPoints,
      botDifficulty: room.botDifficulty,
      started: room.started,
    });
    if (room.match && conn.playerId !== null) {
      send(conn.ws, { type: 'MATCH_STATE', match: redactMatchForViewer(room.match, conn.playerId) });
    }
  }
}

function getRoom(code: string | null): Room | null {
  if (!code) return null;
  return rooms.get(code) ?? null;
}

function cleanupRoomIfAbandoned(room: Room): void {
  if (!room.started && room.seats.every((s) => !s.connected)) {
    room.destroy();
    rooms.delete(room.code);
  }
}

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (ws) => {
  const conn: Connection = { ws, roomCode: null, playerId: null };
  connections.add(conn);

  ws.on('message', (raw) => {
    let msg: ClientToServer;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      send(ws, { type: 'ERROR', message: 'Mensagem inválida' });
      return;
    }

    try {
      handleMessage(conn, msg);
    } catch (err) {
      send(ws, { type: 'ERROR', message: err instanceof Error ? err.message : 'Erro desconhecido' });
    }
  });

  ws.on('close', () => {
    connections.delete(conn);
    const room = getRoom(conn.roomCode);
    if (room && conn.playerId !== null) {
      room.disconnect(conn.playerId);
      broadcastRoom(room);
      cleanupRoomIfAbandoned(room);
    }
  });
});

function handleMessage(conn: Connection, msg: ClientToServer): void {
  switch (msg.type) {
    case 'CREATE_ROOM': {
      const code = generateRoomCode();
      const targetPoints = [4, 7, 10].includes(msg.targetPoints) ? msg.targetPoints : 4;
      const botDifficulty = VALID_DIFFICULTIES.includes(msg.botDifficulty) ? msg.botDifficulty : 'medio';
      const room = new Room(code, targetPoints, botDifficulty, () => broadcastRoom(room));
      rooms.set(code, room);
      const result = room.addPlayer(msg.name);
      if (!result) throw new Error('Não foi possível criar a sala');
      conn.roomCode = code;
      conn.playerId = result.playerId;
      send(conn.ws, { type: 'JOINED', roomCode: code, you: result.playerId, token: result.token });
      broadcastRoom(room);
      return;
    }
    case 'JOIN_ROOM': {
      const room = getRoom(msg.roomCode.toUpperCase());
      if (!room) throw new Error('Sala não encontrada');

      if (msg.token) {
        const playerId = room.reconnect(msg.token);
        if (playerId !== null) {
          conn.roomCode = room.code;
          conn.playerId = playerId;
          send(conn.ws, { type: 'JOINED', roomCode: room.code, you: playerId, token: msg.token });
          broadcastRoom(room);
          return;
        }
      }

      const result = room.addPlayer(msg.name);
      if (!result) throw new Error('A sala está cheia ou o jogo já começou');
      conn.roomCode = room.code;
      conn.playerId = result.playerId;
      send(conn.ws, { type: 'JOINED', roomCode: room.code, you: result.playerId, token: result.token });
      broadcastRoom(room);
      return;
    }
    case 'ADD_BOT': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      if (conn.playerId !== room.hostPlayerId) throw new Error('Só o anfitrião pode adicionar bots');
      if (!room.addBot()) throw new Error('Não foi possível adicionar um bot');
      broadcastRoom(room);
      return;
    }
    case 'START_MATCH': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      if (conn.playerId !== room.hostPlayerId) throw new Error('Só o anfitrião pode começar o jogo');
      room.startMatch();
      broadcastRoom(room);
      return;
    }
    case 'GAME_ACTION': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      room.applyAction(conn.playerId, msg.action);
      broadcastRoom(room);
      return;
    }
    case 'CONTINUE_MATCH': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      room.continueMatch(conn.playerId);
      broadcastRoom(room);
      return;
    }
    case 'LEAVE_ROOM': {
      const room = getRoom(conn.roomCode);
      if (room && conn.playerId !== null) {
        room.disconnect(conn.playerId);
        broadcastRoom(room);
        cleanupRoomIfAbandoned(room);
      }
      conn.roomCode = null;
      conn.playerId = null;
      return;
    }
    case 'SWAP_SEAT': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      if (!room.swapSeat(conn.playerId, msg.targetSeat)) throw new Error('Não foi possível trocar de lugar');
      conn.playerId = msg.targetSeat;
      send(conn.ws, { type: 'YOU_ARE', playerId: conn.playerId });
      broadcastRoom(room);
      return;
    }
    case 'REMOVE_SEAT': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      if (conn.playerId !== room.hostPlayerId) throw new Error('Só o anfitrião pode remover jogadores');
      if (!room.removeSeat(msg.targetSeat)) throw new Error('Não foi possível remover esse jogador');
      broadcastRoom(room);
      return;
    }
    case 'SHUFFLE_SEATS': {
      const room = getRoom(conn.roomCode);
      if (!room || conn.playerId === null) throw new Error('Não estás numa sala');
      if (conn.playerId !== room.hostPlayerId) throw new Error('Só o anfitrião pode baralhar os lugares');
      const remap = room.shuffleSeats();
      for (const c of connectionsInRoom(room.code)) {
        if (c.playerId !== null) {
          c.playerId = remap[c.playerId];
          send(c.ws, { type: 'YOU_ARE', playerId: c.playerId });
        }
      }
      broadcastRoom(room);
      return;
    }
  }
}

// eslint-disable-next-line no-console
console.log(`Sueca Divertida multiplayer server listening on ws://localhost:${PORT}`);
