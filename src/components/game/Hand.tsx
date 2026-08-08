import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PlayingCard } from '../../engine';
import { Card } from '../Card';

interface HandProps {
  cards: PlayingCard[];
  legalIds: Set<string>;
  selectedId?: string | null;
  onSelect: (cardId: string) => void;
}

export function Hand({ cards, legalIds, selectedId, onSelect }: HandProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {cards.map((card) => (
        <View key={card.id} style={styles.cardSlot}>
          <Card
            card={card}
            size="large"
            selected={selectedId === card.id}
            dimmed={!legalIds.has(card.id)}
            onPress={() => legalIds.has(card.id) && onSelect(card.id)}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'flex-end',
  },
  cardSlot: {
    marginRight: -18,
  },
});
