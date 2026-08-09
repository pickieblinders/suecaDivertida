import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useGame } from '../../state/GameController';

/** Deliberately NOT a Modal: the whole point of this decision is seeing the just-completed
 * trick to judge whether shifting your card's rank would change the winner, so it renders
 * inline (like the Ouros/Copas offer row) instead of covering the screen. */
export function PausWindowModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId } = useGame();
  const hand = match?.hand ?? null;
  const win = hand?.pausWindow ?? null;
  const visible = !!hand && hand.phase === 'pausWindow' && !!win && win.eligible.includes(humanPlayerId) && !win.decided.includes(humanPlayerId);
  const power = hand?.powers[humanPlayerId] ?? null;
  const asJoker = power?.power === 'joker';

  if (!visible) return null;

  return (
    <View style={styles.row}>
      <Text style={styles.prompt}>
        {t('game.pausWindowPrompt')}
        {asJoker ? ` (${t('powers.joker.name')})` : ''}
      </Text>
      <View style={styles.buttons}>
        <Pressable style={styles.useButton} onPress={() => dispatch({ type: 'ACTIVATE_PAUS', playerId: humanPlayerId, asJoker })}>
          <Text style={styles.useButtonText}>{t('game.usePower')}</Text>
        </Pressable>
        <Pressable style={styles.skipButton} onPress={() => dispatch({ type: 'PASS_PAUS_WINDOW', playerId: humanPlayerId })}>
          <Text style={styles.skipButtonText}>{t('game.skipPower')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', paddingVertical: 4, gap: 6 },
  prompt: { color: '#f4c542', fontWeight: '700', fontSize: 12, textAlign: 'center', paddingHorizontal: 16 },
  buttons: { flexDirection: 'row', gap: 8 },
  useButton: { backgroundColor: '#f4c542', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  useButtonText: { color: '#1a1a1a', fontWeight: '700', fontSize: 13 },
  skipButton: { paddingHorizontal: 10, paddingVertical: 6 },
  skipButtonText: { color: '#e08383', fontWeight: '700' },
});
