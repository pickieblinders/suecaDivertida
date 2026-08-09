import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface RulesScreenProps {
  onBack: () => void;
}

function Paragraphs({ keys }: { keys: string[] }) {
  const { t } = useTranslation();
  return (
    <>
      {keys.map((key) => (
        <Text key={key} style={styles.paragraph}>
          {t(key)}
        </Text>
      ))}
    </>
  );
}

function BulletList({ itemsKey }: { itemsKey: string }) {
  const { t } = useTranslation();
  const items = t(itemsKey, { returnObjects: true }) as string[];
  return (
    <View style={styles.list}>
      {items.map((item, i) => (
        <View key={i} style={styles.listRow}>
          <Text style={styles.listBullet}>{i + 1}.</Text>
          <Text style={styles.listText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/** Renders a table whose first column stays fixed-width and the rest share the remaining space
 * evenly. Wrapped in its own horizontal ScrollView so wide tables (e.g. 5 columns) don't force
 * the whole screen to scroll sideways on a phone. */
function Table({ headersKey, rowsKey }: { headersKey: string; rowsKey: string }) {
  const { t } = useTranslation();
  const headers = t(headersKey, { returnObjects: true }) as string[];
  const rows = t(rowsKey, { returnObjects: true }) as string[][];
  const colWidth = headers.length > 3 ? 130 : 110;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator style={styles.tableScroll}>
      <View style={styles.table}>
        <View style={[styles.tableRow, styles.tableHeaderRow]}>
          {headers.map((h, i) => (
            <Text key={i} style={[styles.tableHeaderCell, { width: colWidth }]}>
              {h}
            </Text>
          ))}
        </View>
        {rows.map((row, ri) => (
          <View key={ri} style={[styles.tableRow, ri % 2 === 1 && styles.tableRowAlt]}>
            {row.map((cell, ci) => (
              <Text key={ci} style={[styles.tableCell, { width: colWidth }]}>
                {cell}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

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
        <Text style={styles.sourceNote}>{t('rules.sourceNote')}</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.overviewTitle')}</Text>
          <Paragraphs keys={['rules.overview']} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.setupTitle')}</Text>
          <Paragraphs keys={['rules.setupIntro1', 'rules.setupIntro2']} />
          <Text style={styles.tableTitle}>{t('rules.setupTableTitle')}</Text>
          <Table headersKey="rules.setupTableHeaders" rowsKey="rules.setupTableRows" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.powersIconsTitle')}</Text>
          <Paragraphs keys={['rules.powersIconsIntro']} />
          <BulletList itemsKey="rules.powersIconsList" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.powersDetailTitle')}</Text>
          <Paragraphs keys={['rules.powersDetailIntro']} />
          <Table headersKey="rules.powersTableHeaders" rowsKey="rules.powersTableRows" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.trickTitle')}</Text>
          <Paragraphs keys={['rules.trickText1', 'rules.trickText2']} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.scoringTitle')}</Text>
          <Paragraphs keys={['rules.scoringIntro1', 'rules.scoringIntro2']} />
          <Table headersKey="rules.victoryTableHeaders" rowsKey="rules.victoryTableRows" />
          <Paragraphs keys={['rules.victoryTableNote']} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.tieBreakTitle')}</Text>
          <Paragraphs keys={['rules.tieBreakText']} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.specialRulesTitle')}</Text>
          <Paragraphs keys={['rules.specialRulesIntro']} />
          <BulletList itemsKey="rules.specialRulesList" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rules.strategyTitle')}</Text>
          <Paragraphs keys={['rules.strategyText1', 'rules.strategyText2', 'rules.strategyText3']} />
        </View>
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
  sourceNote: { color: '#8fae9d', fontSize: 11, fontStyle: 'italic', textAlign: 'center', marginBottom: 16 },
  section: { marginBottom: 22 },
  sectionTitle: { color: '#f4c542', fontSize: 15, fontWeight: '800', marginBottom: 6 },
  paragraph: { color: '#e8e8e8', fontSize: 14, lineHeight: 20, marginBottom: 8 },
  list: { marginTop: 4 },
  listRow: { flexDirection: 'row', marginBottom: 6 },
  listBullet: { color: '#f4c542', fontSize: 13, fontWeight: '700', width: 20 },
  listText: { color: '#e8e8e8', fontSize: 13, lineHeight: 19, flex: 1 },
  tableTitle: { color: '#cfcfcf', fontSize: 12, fontWeight: '700', marginTop: 4, marginBottom: 6 },
  tableScroll: { marginTop: 4, marginBottom: 8 },
  table: { borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#ffffff22' },
  tableRow: { flexDirection: 'row' },
  tableHeaderRow: { backgroundColor: '#1f5c46' },
  tableRowAlt: { backgroundColor: '#ffffff08' },
  tableHeaderCell: { color: '#f4c542', fontSize: 11, fontWeight: '800', padding: 8 },
  tableCell: { color: '#e8e8e8', fontSize: 12, padding: 8 },
});
