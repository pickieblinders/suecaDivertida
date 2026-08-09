import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { PlayerPower } from '../../engine';

interface PowerBadgeProps {
  power: PlayerPower | null;
  /** Reveal the actual power (the human's own seat always; an opponent's only once they've
   * actually used it — using a power is what makes it public knowledge). */
  reveal: boolean;
}

export function PowerBadge({ power, reveal }: PowerBadgeProps) {
  const { t } = useTranslation();
  if (!power) return null;
  // `power.power` can be missing even when `reveal` is true if it's coming from a server build
  // that predates revealing used powers — fall back to '?' rather than a broken label.
  const label = reveal && power.power ? t(`powers.${power.usedAs ?? power.power}.name`) : '?';
  return (
    <View style={[styles.badge, power.used ? styles.used : styles.available]}>
      <Text style={[styles.text, power.used && styles.textUsed]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    minWidth: 24,
    alignItems: 'center',
  },
  available: { backgroundColor: '#f4c542' },
  used: { backgroundColor: '#5a5a5a' },
  text: { fontSize: 11, fontWeight: '700', color: '#1a1a1a' },
  textUsed: { color: '#e8e8e8' },
});
