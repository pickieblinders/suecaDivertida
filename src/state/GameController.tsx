import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { chooseBotAction } from '../ai/botPlayer';
import { Difficulty } from '../ai/types';
import {
  createMatch,
  HandAction,
  matchReducer,
  MatchState,
  pendingActors,
  PlayerId,
  randomSeed,
} from '../engine';

export const HUMAN_PLAYER_ID: PlayerId = 0;
const BOT_DELAY_MS = 700;
const SETTINGS_KEY = 'sueca-divertida:settings';

export interface Settings {
  difficulty: Difficulty;
  targetPoints: number;
}

const DEFAULT_SETTINGS: Settings = { difficulty: 'medio', targetPoints: 4 };

export interface GameContextValue {
  match: MatchState | null;
  settings: Settings;
  humanPlayerId: PlayerId;
  /** Only the host may advance to the next hand online; always true locally. */
  isHost: boolean;
  /** Real player names by seat, for online play; undefined locally (GameScreen falls back to "Bot N"). */
  seatNames?: Record<PlayerId, string>;
  startMatch: () => void;
  dispatch: (action: HandAction) => void;
  continueMatch: () => void;
  backToMenu: () => void;
  updateSettings: (partial: Partial<Settings>) => void;
  awaitingBot: boolean;
}

/** Exported so OnlineGameController can provide a value of the same shape to this same
 * context — every screen/modal that calls useGame() then works unmodified for online play. */
export const GameContext = createContext<GameContextValue | null>(null);

export function GameControllerProvider({ children }: { children: React.ReactNode }) {
  const [match, setMatch] = useState<MatchState | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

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
    setMatch(createMatch(dealerId, settings.targetPoints, randomSeed()));
  }, [settings.targetPoints]);

  const backToMenu = useCallback(() => setMatch(null), []);

  const dispatch = useCallback((action: HandAction) => {
    setMatch((prev) => (prev ? matchReducer(prev, action) : prev));
  }, []);

  const continueMatch = useCallback(() => {
    setMatch((prev) => (prev ? matchReducer(prev, { type: 'CONTINUE_MATCH', seed: randomSeed() }) : prev));
  }, []);

  const botTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tieBreakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [awaitingBot, setAwaitingBot] = useState(false);

  useEffect(() => {
    if (botTimer.current) clearTimeout(botTimer.current);
    if (tieBreakTimer.current) clearTimeout(tieBreakTimer.current);
    setAwaitingBot(false);
    if (!match || !match.hand) return;

    if (match.hand.phase === 'handScoring' && match.hand.result === null) {
      tieBreakTimer.current = setTimeout(() => {
        setMatch((prev) => {
          if (!prev || !prev.hand || prev.hand.phase !== 'handScoring' || prev.hand.result !== null) return prev;
          return matchReducer(prev, { type: 'RESOLVE_TIE_BREAK', pick: Math.random() < 0.5 ? 0 : 1 });
        });
      }, BOT_DELAY_MS);
      return;
    }

    const actors = pendingActors(match.hand);
    const botActor = actors.find((p) => p !== HUMAN_PLAYER_ID);
    if (botActor === undefined) return;

    setAwaitingBot(true);
    botTimer.current = setTimeout(() => {
      setMatch((prev) => {
        if (!prev || !prev.hand) return prev;
        const stillPending = pendingActors(prev.hand);
        if (!stillPending.includes(botActor)) return prev;
        const action = chooseBotAction(prev.hand, botActor, settings.difficulty, Math.random);
        return matchReducer(prev, action);
      });
    }, BOT_DELAY_MS);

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
      startMatch,
      dispatch,
      continueMatch,
      backToMenu,
      updateSettings,
      awaitingBot,
    }),
    [match, settings, startMatch, dispatch, continueMatch, backToMenu, updateSettings, awaitingBot]
  );

  if (!settingsLoaded) return null;

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameControllerProvider');
  return ctx;
}
