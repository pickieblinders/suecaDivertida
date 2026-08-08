import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, Text, View } from 'react-native';

import { SUITS, Suit } from '../../engine';
import { useGame } from '../../state/GameController';
import { sharedStyles as s } from './sharedStyles';

export function EspadasWindowModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId } = useGame();
  const hand = match?.hand ?? null;
  const win = hand?.espadasWindow ?? null;
  const visible = !!hand && hand.phase === 'espadasWindow' && !!win && win.eligible.includes(humanPlayerId) && !win.decided.includes(humanPlayerId);
  const power = hand?.powers[humanPlayerId] ?? null;
  const asJoker = power?.power === 'joker';

  const choose = (suit: Suit) => {
    dispatch({ type: 'ESPADAS_DECISION', playerId: humanPlayerId, activate: true, newSuit: suit, asJoker });
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('game.espadasWindowTitle')}</Text>
          <Text style={s.body}>{t('game.espadasWindowPrompt')}</Text>
          <Text style={[s.body, { marginTop: 10, fontWeight: '700' }]}>{t('game.chooseNewTrump')}</Text>
          {SUITS.map((suit) => (
            <Pressable key={suit} style={s.secondaryButton} onPress={() => choose(suit)}>
              <Text style={s.secondaryButtonText}>{t(`suits.${suit}`)}</Text>
            </Pressable>
          ))}
          <Pressable
            style={s.secondaryButton}
            onPress={() => dispatch({ type: 'ESPADAS_DECISION', playerId: humanPlayerId, activate: false })}
          >
            <Text style={s.secondaryButtonText}>{t('game.skipPower')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
