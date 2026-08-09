import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PlayingCard } from '../../engine';
import { Card } from '../Card';

interface HandProps {
  cards: PlayingCard[];
  legalIds: Set<string>;
  selectedId?: string | null;
  /** Marks one card with the same visual treatment TrickArea uses for power-modified plays —
   * used to remind the dealer which card they secretly picked as trump. */
  highlightedId?: string | null;
  onSelect: (cardId: string) => void;
}

export function Hand({ cards, legalIds, selectedId, highlightedId, onSelect }: HandProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {cards.map((card) => (
        <View key={card.id} style={styles.cardSlot}>
          <Card
            card={card}
            size="large"
            selected={selectedId === card.id}
            dimmed={!legalIds.has(card.id)}
            highlighted={highlightedId === card.id}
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
