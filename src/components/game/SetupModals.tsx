import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { exchangePlayers, nextPlayer } from '../../engine';
import { useGame } from '../../state/GameController';
import { sortedForDisplay } from '../cardSort';
import { Card } from '../Card';
import { sharedStyles as s } from './sharedStyles';

export function SecretTrumpModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId } = useGame();
  const hand = match?.hand ?? null;
  const visible = !!hand && hand.phase === 'secretTrump' && hand.dealerId === humanPlayerId;
  const myCards = hand?.hands[humanPlayerId] ? sortedForDisplay(hand.hands[humanPlayerId]) : undefined;

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('setup.secretTrumpTitle')}</Text>
          <Text style={s.body}>{t('setup.secretTrumpPrompt')}</Text>
          <View style={styles.grid}>
            {Array.isArray(myCards) && myCards.map((card) => (
              <View key={card.id} style={styles.cardWrap}>
                <Card card={card} size="small" onPress={() => dispatch({ type: 'CHOOSE_SECRET_TRUMP', playerId: humanPlayerId, cardId: card.id })} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ModeChoiceModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId } = useGame();
  const hand = match?.hand ?? null;
  const chooser = hand ? nextPlayer(hand.dealerId) : null;
  const visible = !!hand && hand.phase === 'modeChoice' && chooser === humanPlayerId;
  const myCards = hand?.hands[humanPlayerId] ? sortedForDisplay(hand.hands[humanPlayerId]) : undefined;

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('setup.modeChoiceTitle')}</Text>
          <Text style={s.body}>{t('setup.modeChoicePrompt')}</Text>
          <ScrollView style={styles.handScroll} contentContainerStyle={styles.grid}>
            {Array.isArray(myCards) && myCards.map((card) => (
              <View key={card.id} style={styles.cardWrap}>
                <Card card={card} size="small" />
              </View>
            ))}
          </ScrollView>
          <Pressable
            style={styles.optionButton}
            onPress={() => dispatch({ type: 'CHOOSE_MODE', playerId: humanPlayerId, mode: 'normal' })}
          >
            <Text style={styles.optionTitle}>{t('setup.modeNormal')}</Text>
            <Text style={styles.optionDesc}>{t('setup.modeNormalDesc')}</Text>
          </Pressable>
          <Pressable
            style={styles.optionButton}
            onPress={() => dispatch({ type: 'CHOOSE_MODE', playerId: humanPlayerId, mode: 'invertida' })}
          >
            <Text style={styles.optionTitle}>{t('setup.modeInvertida')}</Text>
            <Text style={styles.optionDesc}>{t('setup.modeInvertidaDesc')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function ExchangeModal() {
  const { t } = useTranslation();
  const { match, dispatch, humanPlayerId } = useGame();
  const hand = match?.hand ?? null;
  const [selected, setSelected] = useState<string[]>([]);
  const myCards = hand?.hands[humanPlayerId] ? sortedForDisplay(hand.hands[humanPlayerId]) : undefined;

  const isParticipant = !!hand && exchangePlayers(hand).includes(humanPlayerId);
  const alreadySubmitted = !!hand && !!hand.exchangeSubmissions[humanPlayerId];
  const visible = !!hand && hand.phase === 'cardExchange' && isParticipant && !alreadySubmitted;

  useEffect(() => {
    if (!visible) setSelected([]);
  }, [visible]);

  const toggle = (cardId: string) => {
    setSelected((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 3) return prev;
      return [...prev, cardId];
    });
  };

  const confirm = () => {
    if (selected.length !== 3) return;
    dispatch({ type: 'SUBMIT_EXCHANGE', playerId: humanPlayerId, cardIds: selected as [string, string, string] });
    setSelected([]);
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('setup.exchangeTitle')}</Text>
          <Text style={s.body}>{t('setup.exchangePrompt')}</Text>
          {hand && (
            <View style={styles.modeBadge}>
              <Text style={styles.modeBadgeLabel}>{t('game.mode')}</Text>
              <Text style={styles.modeBadgeValue}>
                {hand.mode === 'normal' ? t('setup.modeNormal') : t('setup.modeInvertida')}
              </Text>
              <Text style={styles.modeBadgeDesc}>
                {hand.mode === 'normal' ? t('setup.modeNormalDesc') : t('setup.modeInvertidaDesc')}
              </Text>
            </View>
          )}
          <Text style={styles.counter}>{t('setup.exchangeCount', { count: selected.length })}</Text>
          <View style={styles.grid}>
            {Array.isArray(myCards) && myCards.map((card) => (
              <View key={card.id} style={styles.cardWrap}>
                <Card card={card} size="small" selected={selected.includes(card.id)} onPress={() => toggle(card.id)} />
              </View>
            ))}
          </View>
          <Pressable style={[s.primaryButton, selected.length !== 3 && s.disabledButton]} onPress={confirm} disabled={selected.length !== 3}>
            <Text style={s.primaryButtonText}>{t('common.confirm')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 12,
  },
  cardWrap: { margin: 2 },
  handScroll: { maxHeight: 220, flexGrow: 0 },
  optionButton: {
    backgroundColor: '#ffffff14',
    borderRadius: 10,
    padding: 14,
    marginTop: 10,
    width: '100%',
  },
  optionTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  optionDesc: { color: '#cfcfcf', fontSize: 13, marginTop: 2 },
  counter: { color: '#f4c542', textAlign: 'center', marginBottom: 4, fontWeight: '600' },
  modeBadge: {
    backgroundColor: '#ffffff14',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  modeBadgeLabel: { color: '#cfcfcf', fontSize: 11 },
  modeBadgeValue: { color: '#f4c542', fontSize: 16, fontWeight: '800', marginTop: 1 },
  modeBadgeDesc: { color: '#e8e8e8', fontSize: 12, marginTop: 2, textAlign: 'center' },
});
