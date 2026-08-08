import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Difficulty } from '../ai/types';
import { useGame } from '../state/GameController';

const DIFFICULTIES: Difficulty[] = ['facil', 'medio', 'dificil'];
const TARGET_OPTIONS = [4, 7, 10];

interface HomeScreenProps {
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onOpenOnline: () => void;
}

export function HomeScreen({ onOpenRules, onOpenSettings, onOpenOnline }: HomeScreenProps) {
  const { t } = useTranslation();
  const { settings, updateSettings, startMatch, hasSavedSession, resumeSession } = useGame();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{t('app.title')}</Text>
        <Text style={styles.subtitle}>{t('home.subtitle')}</Text>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>{t('home.playerName')}</Text>
          <TextInput
            style={styles.textInput}
            value={settings.playerName}
            onChangeText={(text) => updateSettings({ playerName: text })}
            placeholder={t('home.playerNamePlaceholder')}
            placeholderTextColor="#ffffff60"
            maxLength={20}
          />

          <Text style={[styles.sectionLabel, { marginTop: 18 }]}>{t('home.difficulty')}</Text>
          <View style={styles.optionRow}>
            {DIFFICULTIES.map((d) => (
              <Pressable
                key={d}
                onPress={() => updateSettings({ difficulty: d })}
                style={[styles.pill, settings.difficulty === d && styles.pillActive]}
              >
                <Text style={[styles.pillText, settings.difficulty === d && styles.pillTextActive]}>
                  {t(`home.difficulty${capitalize(d)}`)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.sectionLabel, { marginTop: 18 }]}>{t('home.targetPoints')}</Text>
          <View style={styles.optionRow}>
            {TARGET_OPTIONS.map((n) => (
              <Pressable
                key={n}
                onPress={() => updateSettings({ targetPoints: n })}
                style={[styles.pill, settings.targetPoints === n && styles.pillActive]}
              >
                <Text style={[styles.pillText, settings.targetPoints === n && styles.pillTextActive]}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable style={styles.primaryButton} onPress={startMatch}>
          <Text style={styles.primaryButtonText}>{t('home.startMatch')}</Text>
        </Pressable>

        {hasSavedSession && (
          <Pressable style={styles.resumeButton} onPress={resumeSession}>
            <Text style={styles.resumeButtonText}>{t('home.resumeSession')}</Text>
          </Pressable>
        )}

        <Pressable style={styles.onlineButton} onPress={onOpenOnline}>
          <Text style={styles.onlineButtonText}>Jogar Online</Text>
        </Pressable>

        <View style={styles.secondaryRow}>
          <Pressable style={styles.secondaryButton} onPress={onOpenRules}>
            <Text style={styles.secondaryButtonText}>{t('home.rules')}</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={onOpenSettings}>
            <Text style={styles.secondaryButtonText}>{t('home.settings')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f3324' },
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: '#f4c542', fontSize: 34, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: '#cfcfcf', fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: 28 },
  card: { backgroundColor: '#ffffff10', borderRadius: 16, padding: 20, width: '100%', maxWidth: 420 },
  sectionLabel: { color: '#fff', fontWeight: '700', fontSize: 14, marginBottom: 10 },
  textInput: {
    backgroundColor: '#ffffff14',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 15,
  },
  optionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#ffffff14' },
  pillActive: { backgroundColor: '#f4c542' },
  pillText: { color: '#fff', fontWeight: '600' },
  pillTextActive: { color: '#1a1a1a' },
  primaryButton: { backgroundColor: '#f4c542', borderRadius: 12, paddingVertical: 16, paddingHorizontal: 48, marginTop: 28 },
  primaryButtonText: { color: '#1a1a1a', fontWeight: '800', fontSize: 17 },
  resumeButton: { marginTop: 10 },
  resumeButtonText: { color: '#f4c542', fontWeight: '700', fontSize: 13, textDecorationLine: 'underline' },
  onlineButton: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: '#f4c542',
  },
  onlineButtonText: { color: '#f4c542', fontWeight: '800', fontSize: 15 },
  secondaryRow: { flexDirection: 'row', gap: 12, marginTop: 18 },
  secondaryButton: { paddingVertical: 10, paddingHorizontal: 20 },
  secondaryButtonText: { color: '#cfcfcf', fontWeight: '600', textDecorationLine: 'underline' },
});
