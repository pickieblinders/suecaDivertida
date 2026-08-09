import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameMode, PlayerPower, POWER_TYPES } from '../../engine';
import { sharedStyles as s } from './sharedStyles';

interface PowerInfoModalProps {
  visible: boolean;
  /** The player's own power, used or not — unlike the "unused" value shown elsewhere in the
   * HUD, this is only used here to highlight which entry in the list below is theirs. */
  ownPower: PlayerPower | null;
  mode: GameMode | null;
  onClose: () => void;
}

export function PowerInfoModal({ visible, ownPower, mode, onClose }: PowerInfoModalProps) {
  const { t } = useTranslation();
  const effectKey = mode === 'invertida' ? 'effectInvertida' : 'effectNormal';
  const ownPowerType = ownPower ? ownPower.usedAs ?? ownPower.power : null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose}>
        <Pressable style={s.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={s.title}>{t('game.allPowersTitle')}</Text>
          <ScrollView style={styles.scroll}>
            {POWER_TYPES.map((pt) => {
              const isMine = pt === ownPowerType;
              return (
                <View key={pt} style={[styles.entry, isMine && styles.entryMine]}>
                  <View style={styles.entryHeader}>
                    <Text style={styles.entryTitle}>{t(`powers.${pt}.name`)}</Text>
                    {isMine && (
                      <Text style={styles.mineTag}>
                        {ownPower!.used ? t('game.powerUsed') : t('game.powerAvailable')}
                      </Text>
                    )}
                  </View>
                  <Text style={s.body}>{t(`powers.${pt}.short`)}</Text>
                  <Text style={[s.body, styles.effect]}>{t(`powers.${pt}.${effectKey}`)}</Text>
                  <Text style={[s.body, styles.bonus]}>{t(`powers.${pt}.bonus`)}</Text>
                </View>
              );
            })}
          </ScrollView>
          <Pressable style={s.primaryButton} onPress={onClose}>
            <Text style={s.primaryButtonText}>{t('common.close')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 420 },
  entry: {
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    backgroundColor: '#ffffff0a',
  },
  entryMine: {
    backgroundColor: '#f4c54222',
    borderWidth: 1,
    borderColor: '#f4c542',
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 4,
  },
  entryTitle: {
    color: '#f4c542',
    fontSize: 16,
    fontWeight: '800',
  },
  mineTag: {
    color: '#1a1a1a',
    backgroundColor: '#f4c542',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
  effect: { marginTop: 6, fontWeight: '700' },
  bonus: { marginTop: 6, color: '#f4c542' },
});
