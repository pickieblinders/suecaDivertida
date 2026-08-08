import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { teamOf } from '../../engine';
import { useGame } from '../../state/GameController';
import { sharedStyles as s } from './sharedStyles';

export function MatchResultModal() {
  const { t } = useTranslation();
  const { match, startMatch, backToMenu, humanPlayerId } = useGame();
  const visible = !!match && match.matchWinner !== null;
  const humanTeam = teamOf(humanPlayerId);

  if (!match || match.matchWinner === null) {
    return (
      <Modal visible={false} transparent>
        <View />
      </Modal>
    );
  }

  const humanWon = match.matchWinner === humanTeam;
  const teamLabel = humanWon ? t('common.teamA') : t('common.teamB');

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>{t('results.matchOverTitle')}</Text>
          <Text style={styles.champion}>{t('results.champion', { team: teamLabel })}</Text>
          <Text style={styles.finalScore}>
            {match.matchScore[humanTeam]} - {match.matchScore[1 - humanTeam]}
          </Text>
          <Pressable style={s.primaryButton} onPress={startMatch}>
            <Text style={s.primaryButtonText}>{t('results.playAgain')}</Text>
          </Pressable>
          <Pressable style={s.secondaryButton} onPress={backToMenu}>
            <Text style={s.secondaryButtonText}>{t('results.backToMenu')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  champion: { color: '#f4c542', fontSize: 18, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  finalScore: { color: '#fff', fontSize: 32, fontWeight: '800', textAlign: 'center', marginTop: 10 },
});
