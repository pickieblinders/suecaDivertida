import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { pickBotName } from '../ai/botNames';
import { chooseBotAction } from '../ai/botPlayer';
import { Difficulty } from '../ai/types';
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
} from '../engine';

export const HUMAN_PLAYER_ID: PlayerId = 0;
const LOCAL_BOT_SEAT_IDS = PLAYER_IDS.filter((p) => p !== HUMAN_PLAYER_ID);
const BOT_DELAY_MS = 900;
/** Extra breathing room after a power was just used so the on-screen "power used" toast is
 * actually noticeable before the next bot acts, instead of being instantly buried. */
const POWER_REVEAL_DELAY_MS = 1900;
const SETTINGS_KEY = 'sueca-divertida:settings';
const SESSION_KEY = 'sueca-divertida:session';

export interface Settings {
  difficulty: Difficulty;
  targetPoints: number;
  playerName: string;
}

const DEFAULT_SETTINGS: Settings = { difficulty: 'medio', targetPoints: 4, playerName: '' };

/** The UI only ever offers legal moves, but timing races (a tap landing just as a bot's move
 * resolves) can still produce a stale/invalid action. Rather than let matchReducer's throw
 * crash the whole tree, treat it as a no-op — the UI will already have moved on by the next
 * render, so the tap is simply dropped instead of surfaced as an error. */
function safeApply(prev: MatchState, action: Parameters<typeof matchReducer>[1]): MatchState {
  try {
    return matchReducer(prev, action);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('Ignored invalid game action:', action, err instanceof Error ? err.message : err);
    return prev;
  }
}

export interface GameContextValue {
  match: MatchState | null;
  settings: Settings;
  humanPlayerId: PlayerId;
  /** Only the host may advance to the next hand online; always true locally. */
  isHost: boolean;
  /** Real player names by seat, for online play; undefined locally (GameScreen falls back to "Bot N"). */
  seatNames?: Record<PlayerId, string>;
  /** False for the local (vs bots) game — online sessions live on the server and can't be
   * paused/saved client-side, so the back menu hides that option when this is true. */
  isOnline: boolean;
  startMatch: () => void;
  dispatch: (action: HandAction) => void;
  continueMatch: () => void;
  backToMenu: () => void;
  updateSettings: (partial: Partial<Settings>) => void;
  awaitingBot: boolean;
  /** Persists the in-progress local match so it can be resumed later. Undefined online. */
  saveSession?: () => void;
  hasSavedSession: boolean;
  resumeSession: () => void;
  /** Names of other human seats that have disconnected mid-match. Always undefined locally. */
  disconnectedPlayerNames?: string[];
  /** Seats controlled by a bot, so GameScreen can mark them — always [1,2,3] locally (a local
   * match is always the human vs 3 bots), derived from the room's seats when online. */
  botSeatIds: PlayerId[];
  /** The *viewer's own* connection to the server. Always undefined locally (there's no server
   * connection to lose). Online, 'reconnecting' means the socket dropped and the client is
   * trying to silently reclaim the seat with its saved token — distinct from
   * disconnectedPlayerNames, which is about *other* players' connections. */
  connectionStatus?: 'connected' | 'reconnecting';
}

interface SavedSession {
  match: MatchState;
  seatNames: Record<PlayerId, string>;
  difficulty: Difficulty;
  targetPoints: number;
}

/** Exported so OnlineGameController can provide a value of the same shape to this same
 * context — every screen/modal that calls useGame() then works unmodified for online play. */
export const GameContext = createContext<GameContextValue | null>(null);

export function GameControllerProvider({ children }: { children: React.ReactNode }) {
  const [match, setMatch] = useState<MatchState | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [seatNames, setSeatNames] = useState<Record<PlayerId, string> | undefined>(undefined);
  const [hasSavedSession, setHasSavedSession] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SETTINGS_KEY).then((raw) => {
      if (raw) {
        try {
          setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) });
        } catch {
          // ignore corrupt settings, keep defaults
        }
      }
      setSettingsLoaded(true);
    });
    AsyncStorage.getItem(SESSION_KEY).then((raw) => setHasSavedSession(!!raw));
  }, []);

  const updateSettings = useCallback((partial: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const startMatch = useCallback(() => {
    const dealerId = Math.floor(Math.random() * 4) as PlayerId;
    const humanName = settings.playerName.trim() || 'Tu';
    const names = {} as Record<PlayerId, string>;
    names[HUMAN_PLAYER_ID] = humanName;
    const used = [humanName];
    for (let p = 0; p < 4; p++) {
      if (p === HUMAN_PLAYER_ID) continue;
      const name = pickBotName(used);
      names[p as PlayerId] = name;
      used.push(name);
    }
    setSeatNames(names);
    setMatch(createMatch(dealerId, settings.targetPoints, randomSeed()));
  }, [settings.targetPoints, settings.playerName]);

  const backToMenu = useCallback(() => setMatch(null), []);

  const saveSession = useCallback(() => {
    setMatch((prev) => {
      if (!prev) return prev;
      const saved: SavedSession = {
        match: prev,
        seatNames: seatNames ?? ({} as Record<PlayerId, string>),
        difficulty: settings.difficulty,
        targetPoints: settings.targetPoints,
      };
      AsyncStorage.setItem(SESSION_KEY, JSON.stringify(saved)).catch(() => {});
      setHasSavedSession(true);
      return prev;
    });
  }, [seatNames, settings.difficulty, settings.targetPoints]);

  const resumeSession = useCallback(() => {
    AsyncStorage.getItem(SESSION_KEY).then((raw) => {
      if (!raw) return;
      try {
        const saved: SavedSession = JSON.parse(raw);
        setSeatNames(saved.seatNames);
        setSettings((prev) => ({ ...prev, difficulty: saved.difficulty, targetPoints: saved.targetPoints }));
        setMatch(saved.match);
      } catch {
        // ignore a corrupt saved session
      }
      AsyncStorage.removeItem(SESSION_KEY).catch(() => {});
      setHasSavedSession(false);
    });
  }, []);

  const dispatch = useCallback((action: HandAction) => {
    setMatch((prev) => (prev ? safeApply(prev, action) : prev));
  }, []);

  const continueMatch = useCallback(() => {
    setMatch((prev) => (prev ? safeApply(prev, { type: 'CONTINUE_MATCH', seed: randomSeed() }) : prev));
  }, []);

  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tieBreakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [awaitingBot, setAwaitingBot] = useState(false);
  const prevHandRef = useRef<HandState | null>(null);

  useEffect(() => {
    if (botTimer.current) clearTimeout(botTimer.current);
    if (tieBreakTimer.current) clearTimeout(tieBreakTimer.current);
    setAwaitingBot(false);

    const hand = match?.hand ?? null;
    const delay = hand && powerJustActivated(prevHandRef.current, hand) ? POWER_REVEAL_DELAY_MS : BOT_DELAY_MS;
    prevHandRef.current = hand;

    if (!match || !hand) return;

    if (hand.phase === 'handScoring' && hand.result === null) {
      tieBreakTimer.current = setTimeout(() => {
        setMatch((prev) => {
          if (!prev || !prev.hand || prev.hand.phase !== 'handScoring' || prev.hand.result !== null) return prev;
          return safeApply(prev, { type: 'RESOLVE_TIE_BREAK', pick: Math.random() < 0.5 ? 0 : 1 });
        });
      }, delay);
      return;
    }

    const actors = pendingActors(hand);
    const botActor = actors.find((p) => p !== HUMAN_PLAYER_ID);
    if (botActor === undefined) return;

    setAwaitingBot(true);
    botTimer.current = setTimeout(() => {
      setMatch((prev) => {
        if (!prev || !prev.hand) return prev;
        const stillPending = pendingActors(prev.hand);
        if (!stillPending.includes(botActor)) return prev;
        const action = chooseBotAction(prev.hand, botActor, settings.difficulty, Math.random);
        return safeApply(prev, action);
      });
    }, delay);

    return () => {
      if (botTimer.current) clearTimeout(botTimer.current);
      if (tieBreakTimer.current) clearTimeout(tieBreakTimer.current);
    };
  }, [match, settings.difficulty]);

  const value = useMemo<GameContextValue>(
    () => ({
      match,
      settings,
      humanPlayerId: HUMAN_PLAYER_ID,
      isHost: true,
      seatNames,
      isOnline: false,
      startMatch,
      dispatch,
      continueMatch,
      backToMenu,
      updateSettings,
      awaitingBot,
      saveSession,
      hasSavedSession,
      resumeSession,
      botSeatIds: LOCAL_BOT_SEAT_IDS,
    }),
    [
      match,
      settings,
      seatNames,
      startMatch,
      dispatch,
      continueMatch,
      backToMenu,
      updateSettings,
      awaitingBot,
      saveSession,
      hasSavedSession,
      resumeSession,
    ]
  );

  if (!settingsLoaded) return null;

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameControllerProvider');
  return ctx;
}
