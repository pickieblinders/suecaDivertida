import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PlayerPower } from '../../engine';
import { CardBack } from '../Card';
import { PowerBadge } from './PowerBadge';

interface OpponentSeatProps {
  name: string;
  cardCount: number;
  power: PlayerPower | null;
  isTurn: boolean;
  orientation: 'top' | 'left' | 'right';
  isBot?: boolean;
}

export function OpponentSeat({ name, cardCount, power, isTurn, orientation, isBot }: OpponentSeatProps) {
  const fanCount = Math.min(cardCount, 5);
  return (
    <View style={[styles.container, isTurn && styles.active]}>
      <View style={styles.info}>
        <Text style={styles.name}>
          {name}
          {isBot ? ' 🤖' : ''}
        </Text>
        <PowerBadge power={power} reveal={!!power?.used} />
      </View>
      <View style={orientation === 'top' ? styles.fanRow : styles.fanColumn}>
        {Array.from({ length: fanCount }).map((_, i) => (
          <View key={i} style={orientation === 'top' ? { marginLeft: i === 0 ? 0 : -22 } : { marginTop: i === 0 ? 0 : -40 }}>
            <CardBack size="small" />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: 6,
    borderRadius: 10,
  },
  active: {
    backgroundColor: '#ffffff22',
  },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  name: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 13,
  },
  fanRow: {
    flexDirection: 'row',
  },
  fanColumn: {
    flexDirection: 'column',
  },
});
