import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayerId, teamOf } from '../../engine';
import { useGame } from '../../state/GameController';
import { GameLogModal } from './GameLogModal';
import { sharedStyles as s } from './sharedStyles';

export function HandResultModal() {
  const { t } = useTranslation();
  const { match, continueMatch, humanPlayerId, isHost, seatNames } = useGame();
  const [logVisible, setLogVisible] = useState(false);
  const hand = match?.hand ?? null;
  const result = hand?.result ?? null;
  const humanTeam = teamOf(humanPlayerId);
  const opponentTeam = (1 - humanTeam) as 0 | 1;
  const visible = !!match && !!hand && hand.phase === 'handOver' && !!result && match.matchWinner === null;
  const seatName = (id: PlayerId) => seatNames?.[id] ?? `Bot ${id}`;

  if (!result || !match || !hand) {
    return (
      <Modal visible={false} transparent>
        <View />
      </Modal>
    );
  }

  const winnerIsHumanTeam = result.winningTeam === humanTeam;
  const teamLabel = winnerIsHumanTeam ? t('common.teamA') : t('common.teamB');

  return (
    <>
      <Modal visible={visible} transparent animationType="none">
        <View style={s.overlay}>
          <View style={s.sheet}>
            <Pressable onPress={() => setLogVisible(true)} hitSlop={8} style={styles.logButton}>
              <Text style={styles.logButtonText}>📜</Text>
            </Pressable>
            <Text style={s.title}>{t('results.handOverTitle')}</Text>
            {result.wasTieBreak && <Text style={styles.tieNote}>{t('results.tieBreakDesc')}</Text>}
            <Text style={styles.winner}>{t('results.winnerIs', { team: teamLabel })}</Text>
            <Text style={styles.winType}>{t(`results.winType${capitalize(result.winBonus.type)}`)}</Text>
            <Text style={styles.matchPoints}>{t('results.matchPointsEarned', { points: result.winBonus.matchPoints })}</Text>

            <View style={styles.scoreRow}>
              <ScorePill label={t('common.teamA')} value={result.teamPoints[humanTeam]} />
              <ScorePill label={t('common.teamB')} value={result.teamPoints[opponentTeam]} />
            </View>

            {result.nonUseBonuses.length > 0 && (
              <View style={styles.bonusList}>
                {result.nonUseBonuses.map((b) =>
                  b.playerId === humanPlayerId ? (
                    <Text key={b.playerId} style={styles.bonusLine}>
                      {t('results.nonUseBonusYou', { power: t(`powers.${b.power}.name`), bonus: b.bonus })}
                    </Text>
                  ) : (
                    <Text key={b.playerId} style={styles.bonusLine}>
                      {t('results.nonUseBonusOther', {
                        name: seatNames?.[b.playerId] ?? `Bot ${b.playerId}`,
                        power: t(`powers.${b.power}.name`),
                        bonus: b.bonus,
                      })}
                    </Text>
                  )
                )}
              </View>
            )}

            <Text style={styles.matchScore}>
              {t('game.matchScore')}: {match.matchScore[humanTeam]} - {match.matchScore[opponentTeam]}
            </Text>

            {isHost ? (
              <Pressable style={s.primaryButton} onPress={continueMatch}>
                <Text style={s.primaryButtonText}>{t('results.continueMatch')}</Text>
              </Pressable>
            ) : (
              <Text style={styles.waitingForHost}>{t('common.loading')}</Text>
            )}
          </View>
        </View>
      </Modal>
      <GameLogModal
        visible={logVisible}
        match={match}
        hand={hand}
        humanPlayerId={humanPlayerId}
        seatName={seatName}
        onClose={() => setLogVisible(false)}
      />
    </>
  );
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function ScorePill({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillLabel}>{label}</Text>
      <Text style={styles.pillValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logButton: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
  logButtonText: { fontSize: 20 },
  tieNote: { color: '#f4c542', textAlign: 'center', marginBottom: 6 },
  winner: { color: '#fff', fontSize: 16, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  winType: { color: '#4caf7d', fontSize: 15, textAlign: 'center', marginTop: 2, fontWeight: '600' },
  matchPoints: { color: '#f4c542', textAlign: 'center', marginTop: 2, fontWeight: '700' },
  scoreRow: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 14 },
  pill: { alignItems: 'center', backgroundColor: '#ffffff14', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  pillLabel: { color: '#cfcfcf', fontSize: 12 },
  pillValue: { color: '#fff', fontSize: 20, fontWeight: '800' },
  bonusList: { marginTop: 12 },
  bonusLine: { color: '#cfcfcf', fontSize: 12, textAlign: 'center' },
  matchScore: { color: '#fff', textAlign: 'center', marginTop: 14, fontWeight: '600' },
  waitingForHost: { color: '#cfcfcf', textAlign: 'center', marginTop: 16, fontStyle: 'italic' },
});
