import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from './src/components/ErrorBoundary';
import i18n, { initI18n } from './src/i18n';
import { GameScreen } from './src/screens/GameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OnlineLobbyScreen } from './src/screens/OnlineLobbyScreen';
import { OnlineRoomScreen } from './src/screens/OnlineRoomScreen';
import { RulesScreen } from './src/screens/RulesScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { GameControllerProvider, useGame } from './src/state/GameController';
import { OnlineGameControllerProvider, useOnlineRoom } from './src/state/OnlineGameController';

// Deployed on Render (see render.yaml). Falls back to the local dev server only if explicitly
// overridden — most testing (including from the Expo web build) should hit the real deployment.
const DEFAULT_SERVER_URL = 'wss://sueca-divertida-server.onrender.com';

type Nav = 'home' | 'settings' | 'rules' | 'online';

function LocalNavigator({ onOpenOnline }: { onOpenOnline: () => void }) {
  const { match } = useGame();
  const [nav, setNav] = useState<'home' | 'settings' | 'rules'>('home');

  if (match) return <GameScreen />;
  if (nav === 'settings') return <SettingsScreen onBack={() => setNav('home')} />;
  if (nav === 'rules') return <RulesScreen onBack={() => setNav('home')} />;
  return <HomeScreen onOpenRules={() => setNav('rules')} onOpenSettings={() => setNav('settings')} onOpenOnline={onOpenOnline} />;
}

function OnlineNavigator({ onBack }: { onBack: () => void }) {
  const { room } = useOnlineRoom();
  if (room?.started) return <GameScreen />;
  if (room) return <OnlineRoomScreen />;
  return <OnlineLobbyScreen onBack={onBack} />;
}

function RootNavigator() {
  const [nav, setNav] = useState<Nav>('home');

  if (nav === 'online') {
    return (
      <OnlineGameControllerProvider serverUrl={DEFAULT_SERVER_URL}>
        <OnlineNavigator onBack={() => setNav('home')} />
      </OnlineGameControllerProvider>
    );
  }
  return <LocalNavigator onOpenOnline={() => setNav('online')} />;
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [remountKey, setRemountKey] = useState(0);

  useEffect(() => {
    initI18n().then(() => setReady(true));
  }, []);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nextProvider i18n={i18n}>
          {/* Wraps the provider itself: an error thrown while processing a dispatch happens
              during GameControllerProvider's own render, not a descendant's, so the boundary
              has to sit outside it to catch it. Reset remounts the provider via `key` to clear
              all state, since there is no context to reach into from out here. */}
          <ErrorBoundary onReset={() => setRemountKey((k) => k + 1)}>
            <GameControllerProvider key={remountKey}>
              <RootNavigator />
            </GameControllerProvider>
          </ErrorBoundary>
        </I18nextProvider>
      </SafeAreaProvider>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
