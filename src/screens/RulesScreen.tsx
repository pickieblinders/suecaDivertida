import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface RulesScreenProps {
  onBack: () => void;
}

const SECTIONS: [string, string][] = [
  ['overviewTitle', 'overview'],
  ['setupTitle', 'setupText'],
  ['powersTitle', 'powersText'],
  ['scoringTitle', 'scoringNormal'],
  ['', 'scoringInvertida'],
  ['tieBreakTitle', 'tieBreakText'],
];

export function RulesScreen({ onBack }: RulesScreenProps) {
  const { t } = useTranslation();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={8}>
          <Text style={styles.backButton}>‹</Text>
        </Pressable>
        <Text style={styles.title}>{t('rules.title')}</Text>
        <View style={{ width: 32 }} />
      </View>
      <ScrollView contentContainerStyle={styles.container}>
        {SECTIONS.map(([titleKey, bodyKey], i) => (
          <View key={i} style={styles.section}>
            {titleKey ? <Text style={styles.sectionTitle}>{t(`rules.${titleKey}`)}</Text> : null}
            <Text style={styles.sectionBody}>{t(`rules.${bodyKey}`)}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f3324' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: { color: '#fff', fontSize: 30, fontWeight: '300', width: 32 },
  title: { color: '#f4c542', fontSize: 18, fontWeight: '800', flexShrink: 1, textAlign: 'center' },
  container: { padding: 20, paddingTop: 4 },
  section: { marginBottom: 18 },
  sectionTitle: { color: '#f4c542', fontSize: 15, fontWeight: '800', marginBottom: 4 },
  sectionBody: { color: '#e8e8e8', fontSize: 14, lineHeight: 20 },
});
