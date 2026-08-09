import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { SUITS, Suit } from '../../engine';
import { useGame } from '../../state/GameController';
import { sharedStyles as s } from './sharedStyles';

export function EspadasWindowModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId, seatNames } = useGame();
  const hand = match?.hand ?? null;
  const win = hand?.espadasWindow ?? null;
  const visible = !!hand && hand.phase === 'espadasWindow' && !!win && win.eligible.includes(humanPlayerId) && !win.decided.includes(humanPlayerId);
  const power = hand?.powers[humanPlayerId] ?? null;
  const asJoker = power?.power === 'joker';
  // Every eligible player decides within this same window, one at a time, so trump may already
  // have changed by the time it's this player's turn — make that visible instead of leaving them
  // to guess, and still let them activate their own Espadas on top of it if they want to.
  const priorChanges = (hand?.trumpLog ?? []).filter((e) => e.source === 'espadas');
  const currentTrumpSuits = hand?.trump?.history ?? [];

  const choose = (suit: Suit) => {
    dispatch({ type: 'ESPADAS_DECISION', playerId: humanPlayerId, activate: true, newSuit: suit, asJoker });
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('game.espadasWindowTitle')}</Text>
          <Text style={s.body}>{t('game.espadasWindowPrompt')}</Text>
          <Text style={[s.body, { marginTop: 8, fontWeight: '700' }]}>
            {t('game.currentTrumpLabel')}: {currentTrumpSuits.map((suit) => t(`suits.${suit}`)).join(', ')}
          </Text>
          {priorChanges.length > 0 && (
            <View style={styles.notice}>
              {priorChanges.map((e, i) => (
                <Text key={i} style={styles.noticeText}>
                  {t('game.espadasAlreadyChanged', {
                    name: seatNames?.[e.playerId] ?? `Bot ${e.playerId}`,
                    suit: t(`suits.${e.suit}`),
                  })}
                </Text>
              ))}
            </View>
          )}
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

const styles = StyleSheet.create({
  notice: { backgroundColor: '#5a4a1f', borderRadius: 8, padding: 8, marginTop: 8 },
  noticeText: { color: '#f4c542', fontSize: 12, fontWeight: '700', textAlign: 'center' },
});
