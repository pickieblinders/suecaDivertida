import { pickBotName } from '../src/ai/botNames';
import { chooseBotAction } from '../src/ai/botPlayer';
import { Difficulty } from '../src/ai/types';
import {
  createMatch,
  HandAction,
  HandState,
  matchReducer,
  MatchState,
  pendingActors,
  PLAYER_IDS,
  PlayerId,
  powerJustActivated,
  randomSeed,
} from '../src/engine';
import { SeatInfo } from '../src/net/protocol';

interface Seat {
  playerId: PlayerId;
  name: string | null;
  token: string | null;
  connected: boolean;
  isBot: boolean;
}

const BOT_DELAY_MS = 900;
/** Extra breathing room after a power was just used so every connected client's "power used"
 * toast is actually noticeable before the next bot acts. */
const POWER_REVEAL_DELAY_MS = 1900;

function randomToken(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** One game room's authoritative state. The server is the only place that ever calls
 * matchReducer for a networked match — clients only ever see a redacted view and send
 * intents, exactly like the local single-player controller does against its own reducer. */
export class Room {
  readonly code: string;
  targetPoints: number;
  botDifficulty: Difficulty;
  seats: Seat[];
  match: MatchState | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private prevHand: HandState | null = null;
  /** The room creator's identity, tracked by token rather than seat index, so host privileges
   * follow them if they later swap seats instead of silently transferring to whoever lands in
   * seat 0. */
  private hostToken: string | null = null;
  private readonly onChange: () => void;

  constructor(code: string, targetPoints: number, botDifficulty: Difficulty, onChange: () => void) {
    this.code = code;
    this.targetPoints = targetPoints;
    this.botDifficulty = botDifficulty;
    this.onChange = onChange;
    this.seats = PLAYER_IDS.map((playerId) => ({ playerId, name: null, token: null, connected: false, isBot: false }));
  }

  get started(): boolean {
    return this.match !== null;
  }

  get hostPlayerId(): PlayerId {
    const seat = this.seats.find((s) => s.token !== null && s.token === this.hostToken);
    return seat ? seat.playerId : 0;
  }

  seatInfos(): SeatInfo[] {
    return this.seats.map((s) => ({ playerId: s.playerId, name: s.name, connected: s.connected, isBot: s.isBot }));
  }

  addPlayer(name: string): { playerId: PlayerId; token: string } | null {
    const seat = this.seats.find((s) => s.name === null);
    if (!seat) return null;
    const token = randomToken();
    seat.name = name.slice(0, 24) || `Jogador ${seat.playerId}`;
    seat.token = token;
    seat.connected = true;
    if (this.hostToken === null) this.hostToken = token;
    return { playerId: seat.playerId, token };
  }

  reconnect(token: string): PlayerId | null {
    const seat = this.seats.find((s) => s.token === token);
    if (!seat) return null;
    seat.connected = true;
    return seat.playerId;
  }

  disconnect(playerId: PlayerId): void {
    const seat = this.seats[playerId];
    if (seat) seat.connected = false;
  }

  isEmpty(): boolean {
    return this.seats.every((s) => !s.connected);
  }

  addBot(): boolean {
    if (this.started) return false;
    const seat = this.seats.find((s) => s.name === null);
    if (!seat) return false;
    const usedNames = this.seats.filter((s) => s.name !== null).map((s) => s.name!);
    seat.isBot = true;
    seat.name = pickBotName(usedNames);
    seat.connected = true;
    return true;
  }

  canStart(): boolean {
    return !this.started && this.seats.every((s) => s.name !== null);
  }

  /** Moves the requester into `targetSeat`, swapping places with whatever's there. Only allowed
   * into an empty seat or a bot's seat — swapping with another connected human would require
   * also remapping *their* live connection, which the caller (a single request from one
   * connection) has no way to identify. */
  swapSeat(requesterPlayerId: PlayerId, targetSeat: PlayerId): boolean {
    if (this.started) return false;
    if (requesterPlayerId === targetSeat) return false;
    const from = this.seats[requesterPlayerId];
    const to = this.seats[targetSeat];
    if (!from || !to) return false;
    if (from.name === null) return false;
    if (to.name !== null && !to.isBot) return false;

    const fromRest = { name: from.name, token: from.token, connected: from.connected, isBot: from.isBot };
    const toRest = { name: to.name, token: to.token, connected: to.connected, isBot: to.isBot };
    this.seats[requesterPlayerId] = { playerId: requesterPlayerId, ...toRest };
    this.seats[targetSeat] = { playerId: targetSeat, ...fromRest };
    return true;
  }

  /** Clears a bot seat or a disconnected human seat (pre-match only) so it can be filled again.
   * Refuses a currently-connected human — they'd have no way to know they'd been kicked out
   * from under them. Host-only, enforced by the caller. */
  removeSeat(targetSeat: PlayerId): boolean {
    if (this.started) return false;
    const seat = this.seats[targetSeat];
    if (!seat || seat.name === null) return false;
    if (!seat.isBot && seat.connected) return false;
    this.seats[targetSeat] = { playerId: targetSeat, name: null, token: null, connected: false, isBot: false };
    return true;
  }

  /** Randomly reshuffles all 4 seats (players and bots alike). Returns the permutation as an
   * old-seat -> new-seat map so the caller can update every affected connection's tracked seat
   * (host identity itself needs no such fixup — it already follows the host's token). */
  shuffleSeats(): Record<PlayerId, PlayerId> {
    const order: PlayerId[] = [...PLAYER_IDS];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const oldSeats = this.seats;
    this.seats = PLAYER_IDS.map((playerId, newIndex) => ({ ...oldSeats[order[newIndex]], playerId }));
    const map = {} as Record<PlayerId, PlayerId>;
    order.forEach((oldPlayerId, newIndex) => {
      map[oldPlayerId] = newIndex as PlayerId;
    });
    return map;
  }

  startMatch(): void {
    if (!this.canStart()) throw new Error('A sala ainda não está pronta para começar');
    this.match = createMatch(0, this.targetPoints, randomSeed());
    this.scheduleBotIfNeeded();
  }

  applyAction(senderId: PlayerId, action: HandAction): void {
    if (!this.match) throw new Error('O jogo ainda não começou');
    if (this.seats[senderId].isBot) throw new Error('Seat is a bot');
    if ('playerId' in action && action.playerId !== senderId) {
      throw new Error('Não podes jogar por outro jogador');
    }
    this.match = matchReducer(this.match, action);
    this.scheduleBotIfNeeded();
  }

  continueMatch(senderId: PlayerId): void {
    if (!this.match) throw new Error('O jogo ainda não começou');
    if (senderId !== this.hostPlayerId) throw new Error('Só o anfitrião pode continuar o jogo');
    this.match = matchReducer(this.match, { type: 'CONTINUE_MATCH', seed: randomSeed() });
    this.scheduleBotIfNeeded();
  }

  destroy(): void {
    if (this.botTimer) clearTimeout(this.botTimer);
  }

  private scheduleBotIfNeeded(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    if (!this.match || !this.match.hand) {
      this.prevHand = null;
      return;
    }
    const hand = this.match.hand;
    const delay = powerJustActivated(this.prevHand, hand) ? POWER_REVEAL_DELAY_MS : BOT_DELAY_MS;
    this.prevHand = hand;

    if (hand.phase === 'handScoring' && hand.result === null) {
      this.botTimer = setTimeout(() => {
        if (!this.match || !this.match.hand || this.match.hand.phase !== 'handScoring' || this.match.hand.result !== null) return;
        this.match = matchReducer(this.match, { type: 'RESOLVE_TIE_BREAK', pick: Math.random() < 0.5 ? 0 : 1 });
        this.onChange();
        this.scheduleBotIfNeeded();
      }, delay);
      return;
    }

    const actors = pendingActors(hand);
    const botActor = actors.find((p) => this.seats[p].isBot);
    if (botActor === undefined) return;

    this.botTimer = setTimeout(() => {
      if (!this.match || !this.match.hand) return;
      const stillPending = pendingActors(this.match.hand);
      if (!stillPending.includes(botActor)) {
        this.scheduleBotIfNeeded();
        return;
      }
      const action = chooseBotAction(this.match.hand, botActor, this.botDifficulty, Math.random);
      this.match = matchReducer(this.match, action);
      this.onChange();
      this.scheduleBotIfNeeded();
    }, delay);
  }
}
