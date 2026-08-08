import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { PowerType } from '../../engine';

interface PowerToastProps {
  name: string;
  power: PowerType;
  isYou: boolean;
}

export function PowerToast({ name, power, isYou }: PowerToastProps) {
  const { t } = useTranslation();
  const text = isYou
    ? t('game.powerUsedToastYou', { power: t(`powers.${power}.name`) })
    : t('game.powerUsedToastOther', { name, power: t(`powers.${power}.name`) });
  return (
    <View style={styles.wrap} pointerEvents="none">
      <Text style={styles.text}>✦ {text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 58,
    alignSelf: 'center',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  text: {
    color: '#1a1a1a',
    backgroundColor: '#f4c542',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    overflow: 'hidden',
    fontWeight: '800',
    fontSize: 14,
    elevation: 6,
  },
});
