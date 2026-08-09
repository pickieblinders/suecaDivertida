import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayingCard, Rank, Suit } from '../engine';

const SUIT_SYMBOL: Record<Suit, string> = { paus: '♣', ouros: '♦', copas: '♥', espadas: '♠' };
const RED_SUITS: Suit[] = ['ouros', 'copas'];

export function displayRank(rank: Rank, t: (key: string) => string): string {
  if (rank === 'J' || rank === 'Q' || rank === 'K') return t(`ranks.${rank}`);
  return rank;
}

interface CardProps {
  card: PlayingCard;
  size?: 'small' | 'medium' | 'large';
  selected?: boolean;
  dimmed?: boolean;
  highlighted?: boolean;
  onPress?: () => void;
}

const SIZES = {
  small: { width: 44, height: 64, font: 12, symbol: 18 },
  medium: { width: 56, height: 82, font: 15, symbol: 26 },
  large: { width: 72, height: 104, font: 18, symbol: 34 },
};

export function Card({ card, size = 'medium', selected, dimmed, highlighted, onPress }: CardProps) {
  const { t } = useTranslation();
  const dims = SIZES[size];
  const color = RED_SUITS.includes(card.suit) ? '#c0392b' : '#1c1c1c';
  const rankLabel = displayRank(card.rank, t);
  const symbol = SUIT_SYMBOL[card.suit];
  // Suit glyphs (♣♦♥♠) don't share alphanumeric font metrics and can render with a much taller
  // box than their fontSize implies, so every Text below pins an explicit lineHeight — without
  // it the corners and the center symbol visually collide on the smaller card sizes.
  const cornerLine = dims.font * 1.1;
  const centerLine = dims.symbol * 1.15;

  const content = (
    <View
      style={[
        styles.card,
        { width: dims.width, height: dims.height },
        selected && styles.selected,
        highlighted && styles.highlighted,
        dimmed && styles.dimmed,
      ]}
    >
      <Text style={[styles.corner, { color, fontSize: dims.font, lineHeight: cornerLine }]}>
        {rankLabel}
        {symbol}
      </Text>
      <Text style={[styles.symbolBig, { color, fontSize: dims.symbol, lineHeight: centerLine }]}>{symbol}</Text>
      <Text style={[styles.corner, styles.cornerBottom, { color, fontSize: dims.font, lineHeight: cornerLine }]}>
        {rankLabel}
        {symbol}
      </Text>
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} disabled={dimmed} hitSlop={4}>
      {content}
    </Pressable>
  );
}

export function CardBack({ size = 'medium' }: { size?: 'small' | 'medium' | 'large' }) {
  const dims = SIZES[size];
  return (
    <View style={[styles.card, styles.back, { width: dims.width, height: dims.height }]}>
      <View style={styles.backPattern} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fdfdfd',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#00000022',
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  selected: {
    borderColor: '#f4c542',
    borderWidth: 2,
    transform: [{ translateY: -10 }],
  },
  highlighted: {
    borderColor: '#4caf7d',
    borderWidth: 2,
  },
  dimmed: {
    opacity: 0.4,
  },
  corner: {
    position: 'absolute',
    top: 3,
    left: 4,
    fontWeight: '700',
  },
  cornerBottom: {
    top: undefined,
    bottom: 3,
    left: undefined,
    right: 4,
    transform: [{ rotate: '180deg' }],
  },
  symbolBig: {
    fontWeight: '700',
  },
  back: {
    backgroundColor: '#1f5c46',
    borderColor: '#0d3323',
  },
  backPattern: {
    width: '70%',
    height: '70%',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#f4c54255',
  },
});
