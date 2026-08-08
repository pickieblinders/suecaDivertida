import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, Text, View } from 'react-native';

import { GameMode, PlayerPower } from '../../engine';
import { sharedStyles as s } from './sharedStyles';

interface PowerInfoModalProps {
  visible: boolean;
  power: PlayerPower | null;
  mode: GameMode | null;
  onClose: () => void;
}

export function PowerInfoModal({ visible, power, mode, onClose }: PowerInfoModalProps) {
  const { t } = useTranslation();
  if (!power) return null;

  const effectKey = mode === 'invertida' ? 'effectInvertida' : 'effectNormal';

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose}>
        <Pressable style={s.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={s.title}>{t(`powers.${power.power}.name`)}</Text>
          <Text style={s.body}>{t(`powers.${power.power}.short`)}</Text>
          <Text style={[s.body, { marginTop: 10, fontWeight: '700' }]}>{t(`powers.${power.power}.${effectKey}`)}</Text>
          <Text style={[s.body, { marginTop: 10, color: '#f4c542' }]}>{t(`powers.${power.power}.bonus`)}</Text>
          <Text style={[s.body, { marginTop: 14 }]}>
            {power.used ? t('game.powerUsed') : t('game.powerAvailable')}
          </Text>
          <Pressable style={s.primaryButton} onPress={onClose}>
            <Text style={s.primaryButtonText}>{t('common.close')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
