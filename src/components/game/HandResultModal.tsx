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
  const bonusOf = (team: 0 | 1) => result.teamPoints[team] - result.cardPoints[team];
  const hasBonuses = result.nonUseBonuses.length > 0;
  // The hand's result is already decided by the time this modal shows, but match.matchScore
  // itself only updates once the host dispatches CONTINUE_MATCH — project this hand's points
  // onto it now so the score shown here doesn't look stale for the hand that was just won.
  const projectedMatchScore: [number, number] = [...match.matchScore] as [number, number];
  projectedMatchScore[result.winningTeam] += result.winBonus.matchPoints;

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

            {hasBonuses ? (
              <View style={styles.breakdown}>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownRowLabel} />
                  <Text style={styles.breakdownColHeader}>{t('common.teamA')}</Text>
                  <Text style={styles.breakdownColHeader}>{t('common.teamB')}</Text>
                </View>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownRowLabel}>{t('results.cardPoints')}</Text>
                  <Text style={styles.breakdownCell}>{result.cardPoints[humanTeam]}</Text>
                  <Text style={styles.breakdownCell}>{result.cardPoints[opponentTeam]}</Text>
                </View>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownRowLabel}>{t('results.powerBonus')}</Text>
                  <Text style={styles.breakdownCell}>{formatSigned(bonusOf(humanTeam))}</Text>
                  <Text style={styles.breakdownCell}>{formatSigned(bonusOf(opponentTeam))}</Text>
                </View>
                <View style={[styles.breakdownRow, styles.breakdownTotalRow]}>
                  <Text style={styles.breakdownRowLabelTotal}>{t('results.total')}</Text>
                  <Text style={styles.breakdownCellTotal}>{result.teamPoints[humanTeam]}</Text>
                  <Text style={styles.breakdownCellTotal}>{result.teamPoints[opponentTeam]}</Text>
                </View>
              </View>
            ) : (
              <View style={styles.scoreRow}>
                <ScorePill label={t('common.teamA')} value={result.teamPoints[humanTeam]} />
                <ScorePill label={t('common.teamB')} value={result.teamPoints[opponentTeam]} />
              </View>
            )}

            {hasBonuses && (
              <View style={styles.bonusList}>
                {result.nonUseBonuses.map((b) => {
                  // The bonus is always a reward, but in Invertida (lower wins) that means
                  // subtracting, not adding — match the sign already baked into teamPoints.
                  const signedBonus = formatSigned(result.mode === 'invertida' ? -b.bonus : b.bonus);
                  return b.playerId === humanPlayerId ? (
                    <Text key={b.playerId} style={styles.bonusLine}>
                      {t('results.nonUseBonusYou', { power: t(`powers.${b.power}.name`), bonus: signedBonus })}
                    </Text>
                  ) : (
                    <Text key={b.playerId} style={styles.bonusLine}>
                      {t('results.nonUseBonusOther', {
                        name: seatNames?.[b.playerId] ?? `Bot ${b.playerId}`,
                        power: t(`powers.${b.power}.name`),
                        bonus: signedBonus,
                      })}
                    </Text>
                  );
                })}
              </View>
            )}

            <Text style={styles.matchScore}>
              {t('game.matchScore')}: {projectedMatchScore[humanTeam]} - {projectedMatchScore[opponentTeam]}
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

function formatSigned(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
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
  breakdown: { marginTop: 14, backgroundColor: '#ffffff0a', borderRadius: 10, padding: 10 },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3 },
  breakdownRowLabel: { flex: 1.3, color: '#cfcfcf', fontSize: 12 },
  breakdownRowLabelTotal: { flex: 1.3, color: '#f4c542', fontSize: 12, fontWeight: '800' },
  breakdownColHeader: { flex: 1, color: '#f4c542', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  breakdownCell: { flex: 1, color: '#fff', fontSize: 13, textAlign: 'center' },
  breakdownCellTotal: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '800', textAlign: 'center' },
  breakdownTotalRow: { marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#ffffff22' },
  matchScore: { color: '#fff', textAlign: 'center', marginTop: 14, fontWeight: '600' },
  waitingForHost: { color: '#cfcfcf', textAlign: 'center', marginTop: 16, fontStyle: 'italic' },
});
