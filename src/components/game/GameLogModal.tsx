import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HandState, MatchState, nextPlayer, PLAYER_IDS, PlayerId, teamOf } from '../../engine';
import { sharedStyles as s } from './sharedStyles';

const SUIT_SYMBOL: Record<string, string> = { paus: '♣', ouros: '♦', copas: '♥', espadas: '♠' };

interface GameLogModalProps {
  visible: boolean;
  match: MatchState;
  hand: HandState;
  humanPlayerId: PlayerId;
  seatName: (id: PlayerId) => string;
  onClose: () => void;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function GameLogModal({ visible, match, hand, humanPlayerId, seatName, onClose }: GameLogModalProps) {
  const { t } = useTranslation();
  const humanTeam = teamOf(humanPlayerId);
  const modeChooser = nextPlayer(hand.dealerId);
  const modeLabel = (mode: string) => (mode === 'normal' ? t('game.modeShortNormal') : t('game.modeShortInvertida'));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose}>
        <Pressable style={s.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={s.title}>{t('game.gameLogTitle')}</Text>
          <ScrollView style={styles.scroll}>
            {match.history.length > 0 && (
              <>
                <Text style={styles.sectionHeader}>{t('game.previousHands')}</Text>
                {match.history.map((h, i) => (
                  <Text key={i} style={styles.line}>
                    {t('game.handSummaryLine', {
                      number: i + 1,
                      mode: modeLabel(h.mode),
                      winner: h.winningTeam === humanTeam ? t('common.teamA') : t('common.teamB'),
                      winType: t(`results.winType${capitalize(h.winBonus.type)}`),
                    })}
                  </Text>
                ))}
              </>
            )}

            <Text style={styles.sectionHeader}>
              {t('game.currentHand')} — {t('game.handNumber', { number: hand.handNumber })}
            </Text>
            <Text style={styles.line}>
              {t('game.dealer')}: {seatName(hand.dealerId)}
            </Text>
            {hand.mode && (
              <Text style={styles.line}>{t('game.modeChosenBy', { name: seatName(modeChooser), mode: modeLabel(hand.mode) })}</Text>
            )}
            {hand.trump && (
              <Text style={styles.line}>
                {t('game.trumpChanges', { suits: hand.trump.history.map((suit) => SUIT_SYMBOL[suit]).join(' → ') })}
              </Text>
            )}

            <Text style={styles.sectionHeader}>{t('game.powersSection')}</Text>
            {PLAYER_IDS.map((p) => {
              const pw = hand.powers[p];
              if (!pw) return null;
              const powerName = t(`powers.${pw.usedAs ?? pw.power}.name`);
              return (
                <Text key={p} style={styles.line}>
                  {pw.used ? t('game.powerUsedLine', { name: seatName(p), power: powerName }) : t('game.powerUnusedLine', { name: seatName(p), power: powerName })}
                </Text>
              );
            })}

            <Text style={styles.sectionHeader}>{t('game.trickHistory')}</Text>
            {hand.tricks.length === 0 && <Text style={styles.line}>{t('game.noTricksYet')}</Text>}
            {hand.tricks.map((trick, i) => (
              <View key={i} style={styles.trickBlock}>
                <Text style={styles.trickHeader}>{t('game.trickNumber', { number: i + 1 })}</Text>
                {trick.plays.map((play, j) => (
                  <Text key={j} style={styles.line}>
                    {seatName(play.playerId)}: {play.card.rank}
                    {SUIT_SYMBOL[play.card.suit]}
                    {(play.modifiedSuit || play.modifiedRank) && ` (${t('game.viaPowerTag')})`}
                  </Text>
                ))}
                {trick.winnerId !== null && <Text style={styles.trickWinner}>{t('game.trickWonBy', { name: seatName(trick.winnerId) })}</Text>}
              </View>
            ))}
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
  sectionHeader: { color: '#f4c542', fontWeight: '800', fontSize: 13, marginTop: 14, marginBottom: 4 },
  line: { color: '#e8e8e8', fontSize: 13, marginBottom: 2 },
  trickBlock: { marginTop: 6, marginBottom: 2 },
  trickHeader: { color: '#cfcfcf', fontWeight: '700', fontSize: 12, marginBottom: 2 },
  trickWinner: { color: '#4caf7d', fontSize: 12, fontWeight: '700', marginTop: 1 },
});
