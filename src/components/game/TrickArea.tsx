import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PlayedCard, PlayerId, Suit } from '../../engine';
import { Card } from '../Card';

const SUIT_SYMBOL: Record<Suit, string> = { paus: '♣', ouros: '♦', copas: '♥', espadas: '♠' };

interface TrickAreaProps {
  plays: PlayedCard[];
  positions: Record<PlayerId, 'top' | 'left' | 'right' | 'bottom'>;
  trumpSuit: Suit | null;
}

export function TrickArea({ plays, positions, trumpSuit }: TrickAreaProps) {
  const byPosition = { top: null, left: null, right: null, bottom: null } as Record<
    'top' | 'left' | 'right' | 'bottom',
    PlayedCard | null
  >;
  for (const play of plays) {
    byPosition[positions[play.playerId]] = play;
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Slot play={byPosition.top} />
      </View>
      <View style={styles.middleRow}>
        <Slot play={byPosition.left} />
        <View style={styles.center}>
          {trumpSuit && <Text style={styles.trumpSymbol}>{SUIT_SYMBOL[trumpSuit]}</Text>}
        </View>
        <Slot play={byPosition.right} />
      </View>
      <View style={styles.row}>
        <Slot play={byPosition.bottom} />
      </View>
    </View>
  );
}

function Slot({ play }: { play: PlayedCard | null }) {
  return (
    <View style={styles.slot}>
      {play && (
        <View>
          <Card card={play.card} size="medium" highlighted={play.modifiedSuit || play.modifiedRank} />
          {(play.modifiedSuit || play.modifiedRank) && <Text style={styles.modifiedTag}>✦</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  row: {
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 220,
  },
  slot: {
    width: 60,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ffffff18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trumpSymbol: {
    fontSize: 28,
    color: '#f4c542',
  },
  modifiedTag: {
    position: 'absolute',
    top: -6,
    right: -4,
    color: '#f4c542',
    fontSize: 16,
  },
});
