import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HandState, legalCardIdsWithoutPower, PlayerId, PowerActivation, teamOf, unusedPower, whoseTurn } from '../engine';
import { CopasModal, OurosModal } from '../components/game/PlayPowerModal';
import { EspadasWindowModal } from '../components/game/EspadasWindowModal';
import { Hand } from '../components/game/Hand';
import { HandResultModal } from '../components/game/HandResultModal';
import { MatchResultModal } from '../components/game/MatchResultModal';
import { OpponentSeat } from '../components/game/OpponentSeat';
import { PausWindowModal } from '../components/game/PausWindowModal';
import { PowerBadge } from '../components/game/PowerBadge';
import { ExchangeModal, ModeChoiceModal, SecretTrumpModal } from '../components/game/SetupModals';
import { TrickArea } from '../components/game/TrickArea';
import { useGame } from '../state/GameController';

const SUIT_SYMBOL: Record<string, string> = { paus: '♣', ouros: '♦', copas: '♥', espadas: '♠' };

function seatPositions(me: PlayerId): Record<PlayerId, 'top' | 'left' | 'right' | 'bottom'> {
  const positions = {} as Record<PlayerId, 'top' | 'left' | 'right' | 'bottom'>;
  positions[me] = 'bottom';
  positions[((me + 1) % 4) as PlayerId] = 'right';
  positions[((me + 2) % 4) as PlayerId] = 'top';
  positions[((me + 3) % 4) as PlayerId] = 'left';
  return positions;
}

function cardCountOf(hands: HandState['hands'], playerId: PlayerId): number {
  const v = hands[playerId] as unknown;
  return typeof v === 'number' ? v : Array.isArray(v) ? v.length : 0;
}

export function GameScreen() {
  const { t } = useTranslation();
  const { match, dispatch, backToMenu, humanPlayerId, seatNames } = useGame();
  const [powerUI, setPowerUI] = useState<'ouros' | 'copas' | null>(null);
  const [pendingActivation, setPendingActivation] = useState<PowerActivation | null>(null);

  const hand = match?.hand ?? null;
  if (!match || !hand) return null;

  const humanTeam = teamOf(humanPlayerId);
  const opponentTeam = (1 - humanTeam) as 0 | 1;
  const turn = whoseTurn(hand);
  const isHumanTurn = hand.phase === 'playing' && turn === humanPlayerId;
  const power = unusedPower(hand, humanPlayerId);

  const trumpKnown = !!hand.trump && (hand.dealerId === humanPlayerId || !['secretTrump', 'modeChoice', 'cardExchange'].includes(hand.phase));
  const activeTrump = hand.trump ? hand.trump.history[hand.trump.history.length - 1] : null;

  const baseLegal = new Set(hand.phase === 'playing' ? legalCardIdsWithoutPower(hand, humanPlayerId) : []);
  if (pendingActivation && (pendingActivation.type === 'copas' || pendingActivation.type === 'joker-copas')) {
    baseLegal.delete(pendingActivation.giveCardId);
  }

  const clearPending = () => {
    setPendingActivation(null);
    setPowerUI(null);
  };

  const playCard = (cardId: string) => {
    dispatch({ type: 'PLAY_CARD', playerId: humanPlayerId, cardId, power: pendingActivation ?? undefined });
    setPendingActivation(null);
  };

  const confirmBack = () => {
    Alert.alert(t('results.backToMenu'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), style: 'destructive', onPress: backToMenu },
    ]);
  };

  const positions = seatPositions(humanPlayerId);
  const rightId = ((humanPlayerId + 1) % 4) as PlayerId;
  const topId = ((humanPlayerId + 2) % 4) as PlayerId;
  const leftId = ((humanPlayerId + 3) % 4) as PlayerId;
  const seatName = (id: PlayerId) => seatNames?.[id] ?? `Bot ${id}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.hud}>
        <Pressable onPress={confirmBack} hitSlop={8}>
          <Text style={styles.backButton}>‹</Text>
        </Pressable>
        <View style={styles.hudCenter}>
          <Text style={styles.hudText}>{t('game.handNumber', { number: match.handNumber })}</Text>
          <Text style={styles.hudScore}>
            {match.matchScore[humanTeam]} - {match.matchScore[opponentTeam]}
          </Text>
        </View>
        <View style={styles.hudTrump}>
          <Text style={styles.hudLabel}>{t('game.trump')}</Text>
          <Text style={styles.hudTrumpValue}>{trumpKnown && activeTrump ? SUIT_SYMBOL[activeTrump] : '?'}</Text>
        </View>
      </View>

      <View style={styles.topSeat}>
        <OpponentSeat name={seatName(topId)} cardCount={cardCountOf(hand.hands, topId)} power={hand.powers[topId]} isTurn={turn === topId} orientation="top" />
      </View>

      <View style={styles.middleRow}>
        <OpponentSeat name={seatName(leftId)} cardCount={cardCountOf(hand.hands, leftId)} power={hand.powers[leftId]} isTurn={turn === leftId} orientation="left" />
        <TrickArea plays={currentTrickPlays(hand)} positions={positions} trumpSuit={trumpKnown ? activeTrump : null} />
        <OpponentSeat name={seatName(rightId)} cardCount={cardCountOf(hand.hands, rightId)} power={hand.powers[rightId]} isTurn={turn === rightId} orientation="right" />
      </View>

      <View style={styles.statusRow}>
        <Text style={styles.statusText}>{isHumanTurn ? t('game.yourTurn') : turn !== null ? t('game.waitingFor', { name: seatName(turn) }) : ''}</Text>
      </View>

      {isHumanTurn && power && (power.power === 'ouros' || power.power === 'copas' || power.power === 'joker') && (
        <PowerOfferRow
          power={power.power}
          pendingActivation={pendingActivation}
          onOpenOuros={() => setPowerUI('ouros')}
          onOpenCopas={() => setPowerUI('copas')}
          onCancel={clearPending}
        />
      )}

      <View style={styles.bottomBar}>
        <View style={styles.yourPowerRow}>
          <Text style={styles.hudLabel}>{t('game.yourPower')}</Text>
          <PowerBadge power={power} reveal />
        </View>
        <Hand cards={ownHandCards(hand, humanPlayerId)} legalIds={baseLegal} onSelect={playCard} />
      </View>

      <SecretTrumpModal />
      <ModeChoiceModal />
      <ExchangeModal />
      <PausWindowModal />
      <EspadasWindowModal />
      <HandResultModal />
      <MatchResultModal />

      <OurosModal
        visible={powerUI === 'ouros'}
        onClose={() => setPowerUI(null)}
        onConfirm={(suit) => {
          setPendingActivation(power?.power === 'joker' ? { type: 'joker-ouros', newSuit: suit } : { type: 'ouros', newSuit: suit });
          setPowerUI(null);
        }}
      />
      <CopasModal
        visible={powerUI === 'copas'}
        handCards={ownHandCards(hand, humanPlayerId)}
        cemeteryCards={hand.cemeteries[humanTeam]}
        onClose={() => setPowerUI(null)}
        onConfirm={(give, take) => {
          setPendingActivation(power?.power === 'joker' ? { type: 'joker-copas', giveCardId: give, takeCardId: take } : { type: 'copas', giveCardId: give, takeCardId: take });
          setPowerUI(null);
        }}
      />
    </SafeAreaView>
  );
}

function currentTrickPlays(hand: HandState | null) {
  if (!hand || hand.tricks.length === 0) return [];
  return hand.tricks[hand.tricks.length - 1].plays;
}

function ownHandCards(hand: HandState, playerId: PlayerId) {
  const v = hand.hands[playerId] as unknown;
  return Array.isArray(v) ? v : [];
}

function PowerOfferRow({
  power,
  pendingActivation,
  onOpenOuros,
  onOpenCopas,
  onCancel,
}: {
  power: 'ouros' | 'copas' | 'joker';
  pendingActivation: PowerActivation | null;
  onOpenOuros: () => void;
  onOpenCopas: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();

  if (pendingActivation) {
    return (
      <View style={styles.powerOffer}>
        <Text style={styles.powerOfferText}>{t('game.usePower')} ✦</Text>
        <Pressable onPress={onCancel} style={styles.powerCancel}>
          <Text style={styles.powerCancelText}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.powerOffer}>
      {(power === 'ouros' || power === 'joker') && (
        <Pressable onPress={onOpenOuros} style={styles.powerOfferButton}>
          <Text style={styles.powerOfferButtonText}>{power === 'joker' ? 'Joker → Ouros' : t('powers.ouros.name')}</Text>
        </Pressable>
      )}
      {(power === 'copas' || power === 'joker') && (
        <Pressable onPress={onOpenCopas} style={styles.powerOfferButton}>
          <Text style={styles.powerOfferButtonText}>{power === 'joker' ? 'Joker → Copas' : t('powers.copas.name')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f3324' },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backButton: { color: '#fff', fontSize: 30, fontWeight: '300', width: 32 },
  hudCenter: { alignItems: 'center' },
  hudText: { color: '#cfcfcf', fontSize: 12 },
  hudScore: { color: '#fff', fontSize: 18, fontWeight: '800' },
  hudTrump: { alignItems: 'center', width: 40 },
  hudLabel: { color: '#cfcfcf', fontSize: 11 },
  hudTrumpValue: { color: '#f4c542', fontSize: 20, fontWeight: '800' },
  topSeat: { alignItems: 'center' },
  middleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  statusRow: { alignItems: 'center', paddingVertical: 2 },
  statusText: { color: '#f4c542', fontWeight: '700', fontSize: 13 },
  bottomBar: { paddingBottom: 4 },
  yourPowerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginBottom: 2 },
  powerOffer: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 4 },
  powerOfferButton: { backgroundColor: '#f4c542', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  powerOfferButtonText: { color: '#1a1a1a', fontWeight: '700', fontSize: 13 },
  powerOfferText: { color: '#f4c542', fontWeight: '700', alignSelf: 'center' },
  powerCancel: { paddingHorizontal: 10, paddingVertical: 6 },
  powerCancelText: { color: '#e08383', fontWeight: '700' },
});
