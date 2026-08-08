import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, Text, View } from 'react-native';

import { useGame } from '../../state/GameController';
import { sharedStyles as s } from './sharedStyles';

export function PausWindowModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId } = useGame();
  const hand = match?.hand ?? null;
  const win = hand?.pausWindow ?? null;
  const visible = !!hand && hand.phase === 'pausWindow' && !!win && win.eligible.includes(humanPlayerId) && !win.decided.includes(humanPlayerId);
  const power = hand?.powers[humanPlayerId] ?? null;

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('game.pausWindowTitle')}</Text>
          <Text style={s.body}>{t('game.pausWindowPrompt')}</Text>
          {power && hand && (
            <Text style={s.body}>{t(`powers.paus.${hand.mode === 'normal' ? 'effectNormal' : 'effectInvertida'}`)}</Text>
          )}
          <Pressable
            style={s.primaryButton}
            onPress={() => dispatch({ type: 'ACTIVATE_PAUS', playerId: humanPlayerId, asJoker: power?.power === 'joker' })}
          >
            <Text style={s.primaryButtonText}>{t('game.usePower')}</Text>
          </Pressable>
          <Pressable style={s.secondaryButton} onPress={() => dispatch({ type: 'PASS_PAUS_WINDOW', playerId: humanPlayerId })}>
            <Text style={s.secondaryButtonText}>{t('game.skipPower')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
