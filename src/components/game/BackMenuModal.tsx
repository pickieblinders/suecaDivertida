import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, Text } from 'react-native';

import { sharedStyles as s } from './sharedStyles';

interface BackMenuModalProps {
  visible: boolean;
  /** Only offered for local games against bots — online sessions are already server-persisted. */
  canSave: boolean;
  onReturn: () => void;
  onSave: () => void;
  onClose: () => void;
}

export function BackMenuModal({ visible, canSave, onReturn, onSave, onClose }: BackMenuModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose}>
        <Pressable style={s.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={s.title}>{t('common.back')}</Text>

          {canSave && (
            <>
              <Pressable style={s.primaryButton} onPress={onSave}>
                <Text style={s.primaryButtonText}>{t('game.backMenuSave')}</Text>
              </Pressable>
              <Text style={[s.body, { marginTop: 4 }]}>{t('game.backMenuSaveDesc')}</Text>
            </>
          )}

          <Pressable style={s.secondaryButton} onPress={onReturn}>
            <Text style={s.secondaryButtonText}>{t('game.backMenuReturn')}</Text>
          </Pressable>
          <Text style={[s.body, { marginTop: 4 }]}>{t('game.backMenuReturnDesc')}</Text>

          <Pressable style={[s.secondaryButton, { marginTop: 14 }]} onPress={onClose}>
            <Text style={s.secondaryButtonText}>{t('common.cancel')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
