import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, Text, View } from 'react-native';

import { useGame } from '../../state/GameController';
import { sharedStyles as s } from './sharedStyles';

/** Online only: a match can't progress once a human seat drops (no bot takes over their turn),
 * so the remaining players would otherwise just sit staring at a frozen screen with no idea
 * why. This makes the dead end explicit and offers the only way out. */
export function DisconnectedNoticeModal() {
  const { t } = useTranslation();
  const { match, isOnline, disconnectedPlayerNames, backToMenu } = useGame();
  const names = disconnectedPlayerNames ?? [];
  const visible = isOnline && !!match && names.length > 0;

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('online.playerLeftTitle')}</Text>
          <Text style={s.body}>{t('online.playerLeftBody', { names: names.join(', ') })}</Text>
          <Pressable style={s.primaryButton} onPress={backToMenu}>
            <Text style={s.primaryButtonText}>{t('online.backToMainMenu')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
