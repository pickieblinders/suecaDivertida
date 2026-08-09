import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Difficulty } from '../ai/types';
import { useGame } from '../state/GameController';
import { useOnlineRoom } from '../state/OnlineGameController';

const TARGET_OPTIONS = [4, 7, 10];
const DIFFICULTIES: Difficulty[] = ['facil', 'medio', 'dificil'];

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

interface OnlineLobbyScreenProps {
  onBack: () => void;
}

export function OnlineLobbyScreen({ onBack }: OnlineLobbyScreenProps) {
  const { t } = useTranslation();
  const { status, error, createRoom, joinRoom, clearError } = useOnlineRoom();
  const { settings } = useGame();
  const [roomCode, setRoomCode] = useState('');
  const [targetPoints, setTargetPoints] = useState(4);
  const [botDifficulty, setBotDifficulty] = useState<Difficulty>(settings.difficulty);

  const name = settings.playerName.trim();
  const canAct = name.length > 0;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={8}>
            <Text style={styles.backButton}>‹</Text>
          </Pressable>
          <Text style={styles.title}>Multijogador Online</Text>
          <View style={{ width: 32 }} />
        </View>

        {canAct ? (
          <Text style={styles.playingAs}>{t('online.playingAs', { name })}</Text>
        ) : (
          <Pressable onPress={onBack} style={styles.errorBox}>
            <Text style={styles.errorText}>{t('online.setNameFirst')}</Text>
          </Pressable>
        )}

        {error && (
          <Pressable onPress={clearError} style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </Pressable>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Criar sala</Text>
          <Text style={styles.sectionLabel}>{t('home.targetPoints')}</Text>
          <View style={styles.optionRow}>
            {TARGET_OPTIONS.map((n) => (
              <Pressable
                key={n}
                onPress={() => setTargetPoints(n)}
                style={[styles.pill, targetPoints === n && styles.pillActive]}
              >
                <Text style={[styles.pillText, targetPoints === n && styles.pillTextActive]}>{n}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.sectionLabel}>{t('online.botDifficulty')}</Text>
          <View style={styles.optionRow}>
            {DIFFICULTIES.map((d) => (
              <Pressable
                key={d}
                onPress={() => setBotDifficulty(d)}
                style={[styles.pill, botDifficulty === d && styles.pillActive]}
              >
                <Text style={[styles.pillText, botDifficulty === d && styles.pillTextActive]}>
                  {t(`home.difficulty${capitalize(d)}`)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            style={[styles.primaryButton, !canAct && styles.disabled]}
            disabled={!canAct}
            onPress={() => createRoom(name, targetPoints, botDifficulty)}
          >
            <Text style={styles.primaryButtonText}>Criar sala</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Entrar numa sala</Text>
          <TextInput
            value={roomCode}
            onChangeText={(v) => setRoomCode(v.toUpperCase())}
            placeholder="CÓDIGO"
            placeholderTextColor="#8a8a8a"
            style={[styles.input, styles.codeInput]}
            autoCapitalize="characters"
            maxLength={5}
          />
          <Pressable
            style={[styles.primaryButton, (!canAct || roomCode.length < 4) && styles.disabled]}
            disabled={!canAct || roomCode.length < 4}
            onPress={() => joinRoom(roomCode, name)}
          >
            <Text style={styles.primaryButtonText}>Entrar</Text>
          </Pressable>
        </View>

        {status === 'connecting' && <Text style={styles.status}>A ligar...</Text>}
        {status === 'error' && <Text style={styles.status}>Não foi possível ligar ao servidor.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f3324' },
  container: { padding: 20, alignItems: 'stretch' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  backButton: { color: '#fff', fontSize: 30, fontWeight: '300', width: 32 },
  title: { color: '#f4c542', fontSize: 18, fontWeight: '800' },
  label: { color: '#fff', fontWeight: '600', marginBottom: 6 },
  playingAs: { color: '#cfcfcf', fontSize: 13, textAlign: 'center', marginBottom: 16 },
  input: {
    backgroundColor: '#ffffff14',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 15,
    marginBottom: 16,
  },
  codeInput: { textAlign: 'center', letterSpacing: 4, fontWeight: '800', fontSize: 20 },
  card: { backgroundColor: '#ffffff10', borderRadius: 16, padding: 18, marginBottom: 16 },
  sectionTitle: { color: '#f4c542', fontWeight: '800', fontSize: 15, marginBottom: 10 },
  sectionLabel: { color: '#fff', fontWeight: '600', fontSize: 13, marginBottom: 8 },
  optionRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#ffffff14' },
  pillActive: { backgroundColor: '#f4c542' },
  pillText: { color: '#fff', fontWeight: '600' },
  pillTextActive: { color: '#1a1a1a' },
  primaryButton: { backgroundColor: '#f4c542', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryButtonText: { color: '#1a1a1a', fontWeight: '800' },
  disabled: { opacity: 0.4 },
  errorBox: { backgroundColor: '#5a1f1f', borderRadius: 10, padding: 10, marginBottom: 16 },
  errorText: { color: '#ffb4b4', textAlign: 'center' },
  status: { color: '#cfcfcf', textAlign: 'center', marginTop: 8 },
});
