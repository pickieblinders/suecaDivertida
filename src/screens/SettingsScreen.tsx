import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SUPPORTED_LANGUAGES, SupportedLanguage, setLanguage } from '../i18n';

interface SettingsScreenProps {
  onBack: () => void;
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  'pt-PT': 'Português',
  en: 'English',
  es: 'Español',
};

export function SettingsScreen({ onBack }: SettingsScreenProps) {
  const { t, i18n } = useTranslation();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={8}>
            <Text style={styles.backButton}>‹</Text>
          </Pressable>
          <Text style={styles.title}>{t('settings.title')}</Text>
          <View style={{ width: 32 }} />
        </View>

        <Text style={styles.sectionLabel}>{t('settings.language')}</Text>
        <View style={styles.optionRow}>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <Pressable
              key={lang}
              onPress={() => setLanguage(lang)}
              style={[styles.pill, i18n.language === lang && styles.pillActive]}
            >
              <Text style={[styles.pillText, i18n.language === lang && styles.pillTextActive]}>{LANGUAGE_LABELS[lang]}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f3324' },
  container: { padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  backButton: { color: '#fff', fontSize: 30, fontWeight: '300', width: 32 },
  title: { color: '#f4c542', fontSize: 20, fontWeight: '800' },
  sectionLabel: { color: '#fff', fontWeight: '700', fontSize: 14, marginBottom: 10 },
  optionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#ffffff14' },
  pillActive: { backgroundColor: '#f4c542' },
  pillText: { color: '#fff', fontWeight: '600' },
  pillTextActive: { color: '#1a1a1a' },
});
