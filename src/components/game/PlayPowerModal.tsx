import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayingCard, SUITS, Suit } from '../../engine';
import { Card } from '../Card';
import { sharedStyles as s } from './sharedStyles';

interface OurosModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (suit: Suit) => void;
}

export function OurosModal({ visible, onClose, onConfirm }: OurosModalProps) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('powers.ouros.name')}</Text>
          <Text style={s.body}>{t('game.chooseNewSuit')}</Text>
          {SUITS.map((suit) => (
            <Pressable key={suit} style={s.secondaryButton} onPress={() => onConfirm(suit)}>
              <Text style={s.secondaryButtonText}>{t(`suits.${suit}`)}</Text>
            </Pressable>
          ))}
          <Pressable style={s.secondaryButton} onPress={onClose}>
            <Text style={s.secondaryButtonText}>{t('common.cancel')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

interface CopasModalProps {
  visible: boolean;
  handCards: PlayingCard[];
  cemeteryCards: PlayingCard[];
  onClose: () => void;
  onConfirm: (giveCardId: string, takeCardId: string) => void;
}

export function CopasModal({ visible, handCards, cemeteryCards, onClose, onConfirm }: CopasModalProps) {
  const { t } = useTranslation();
  const [give, setGive] = useState<string | null>(null);
  const [take, setTake] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setGive(null);
      setTake(null);
    }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('powers.copas.name')}</Text>
          <Text style={s.body}>{t('game.copasGive')}</Text>
          <View style={styles.grid}>
            {handCards.map((c) => (
              <View key={c.id} style={styles.cardWrap}>
                <Card card={c} size="small" selected={give === c.id} onPress={() => setGive(c.id)} />
              </View>
            ))}
          </View>
          <Text style={[s.body, { marginTop: 10 }]}>{t('game.copasTake')}</Text>
          <View style={styles.grid}>
            {cemeteryCards.length === 0 && <Text style={s.body}>—</Text>}
            {cemeteryCards.map((c) => (
              <View key={c.id} style={styles.cardWrap}>
                <Card card={c} size="small" selected={take === c.id} onPress={() => setTake(c.id)} />
              </View>
            ))}
          </View>
          <Pressable
            style={[s.primaryButton, (!give || !take) && s.disabledButton]}
            disabled={!give || !take}
            onPress={() => give && take && onConfirm(give, take)}
          >
            <Text style={s.primaryButtonText}>{t('common.confirm')}</Text>
          </Pressable>
          <Pressable style={s.secondaryButton} onPress={onClose}>
            <Text style={s.secondaryButtonText}>{t('common.cancel')}</Text>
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
    gap: 6,
  },
  cardWrap: { margin: 2 },
});
