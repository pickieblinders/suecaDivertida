import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HandState, legalCardIdsWithoutPower, PlayerId, powerJustActivated, PowerActivation, PowerType, teamOf, Trick, unusedPower, whoseTurn } from '../engine';
import { sortedForDisplay } from '../components/cardSort';
import { displayRank } from '../components/Card';
import { BackMenuModal } from '../components/game/BackMenuModal';
import { DisconnectedNoticeModal } from '../components/game/DisconnectedNoticeModal';
import { CopasModal, OurosModal } from '../components/game/PlayPowerModal';
import { EspadasWindowModal } from '../components/game/EspadasWindowModal';
import { GameLogModal } from '../components/game/GameLogModal';
import { Hand } from '../components/game/Hand';
import { HandResultModal } from '../components/game/HandResultModal';
import { MatchResultModal } from '../components/game/MatchResultModal';
import { OpponentSeat } from '../components/game/OpponentSeat';
import { PausWindowModal } from '../components/game/PausWindowModal';
import { PowerBadge } from '../components/game/PowerBadge';
import { PowerInfoModal } from '../components/game/PowerInfoModal';
import { PowerToast } from '../components/game/PowerToast';
import { ExchangeModal, ModeChoiceModal, SecretTrumpModal } from '../components/game/SetupModals';
import { TrickArea } from '../components/game/TrickArea';
import { useGame } from '../state/GameController';

const SUIT_SYMBOL: Record<string, string> = { paus: '♣', ouros: '♦', copas: '♥', espadas: '♠' };
const LAST_TRICK_AUTO_HOLD_MS = 2600;
const POWER_TOAST_MS = 2000;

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
  const { match, dispatch, backToMenu, humanPlayerId, seatNames, isOnline, saveSession, botSeatIds, connectionStatus } = useGame();
  const [powerUI, setPowerUI] = useState<'ouros' | 'copas' | null>(null);
  const [pendingActivation, setPendingActivation] = useState<PowerActivation | null>(null);
  const [showLastTrick, setShowLastTrick] = useState(false);
  const [powerInfoVisible, setPowerInfoVisible] = useState(false);
  const [backMenuVisible, setBackMenuVisible] = useState(false);
  const [logVisible, setLogVisible] = useState(false);
  const [powerToast, setPowerToast] = useState<{ playerId: PlayerId; power: PowerType } | null>(null);
  const resolvedTrickCount = useRef(0);
  const autoHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const powerToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevHandRef = useRef<HandState | null>(null);

  const hand = match?.hand ?? null;
  const lastCompletedTrick: Trick | null = hand ? [...hand.tricks].reverse().find((t) => t.winnerId !== null) ?? null : null;
  const resolvedCount = hand ? hand.tricks.filter((t) => t.winnerId !== null).length : 0;

  useEffect(() => {
    if (resolvedCount > resolvedTrickCount.current) {
      setShowLastTrick(true);
      if (autoHideTimer.current) clearTimeout(autoHideTimer.current);
      autoHideTimer.current = setTimeout(() => {
        setShowLastTrick(false);
        autoHideTimer.current = null;
      }, LAST_TRICK_AUTO_HOLD_MS);
    }
    resolvedTrickCount.current = resolvedCount;
  }, [resolvedCount]);

  useEffect(() => {
    if (hand) {
      const activated = powerJustActivated(prevHandRef.current, hand);
      if (activated) {
        setPowerToast(activated);
        if (powerToastTimer.current) clearTimeout(powerToastTimer.current);
        powerToastTimer.current = setTimeout(() => {
          setPowerToast(null);
          powerToastTimer.current = null;
        }, POWER_TOAST_MS);
      }
    }
    prevHandRef.current = hand;
  }, [hand]);

  const toggleLastTrick = () => {
    if (autoHideTimer.current) {
      clearTimeout(autoHideTimer.current);
      autoHideTimer.current = null;
    }
    setShowLastTrick((v) => !v);
  };

  if (!match || !hand) return null;

  const humanTeam = teamOf(humanPlayerId);
  const opponentTeam = (1 - humanTeam) as 0 | 1;
  const turn = whoseTurn(hand);
  const isHumanTurn = hand.phase === 'playing' && turn === humanPlayerId;
  const power = unusedPower(hand, humanPlayerId);

  const trumpKnown = !!hand.trump && (hand.dealerId === humanPlayerId || !['secretTrump', 'modeChoice', 'cardExchange'].includes(hand.phase));
  const activeTrump = hand.trump ? hand.trump.history[hand.trump.history.length - 1] : null;

  // Like the face-up trump card in classic Sueca, the exact card that set trump stays visible
  // to everyone (not just the dealer) for the first few tricks, or until it's actually played
  // if that happens sooner — after that it fades back to just the suit, same as before.
  // Local play has no redaction layer (the raw HandState is always fully populated), so
  // `trumpKnown` is what actually gates visibility here — hand.trumpLog itself is populated
  // the moment the dealer picks, long before other players are supposed to know about it.
  const secretTrumpEvent = trumpKnown ? hand.trumpLog.find((e) => e.source === 'secret') ?? null : null;
  const resolvedTricksSoFar = hand.tricks.filter((t) => t.winnerId !== null).length;
  const secretTrumpCardPlayed =
    !!secretTrumpEvent && hand.tricks.some((t) => t.plays.some((p) => p.card.id === secretTrumpEvent.cardId));
  const trumpCardStillVisible = !!secretTrumpEvent && resolvedTricksSoFar < 3 && !secretTrumpCardPlayed;
  const trumpCardHighlightId = trumpCardStillVisible ? secretTrumpEvent!.cardId! : null;

  const rawHandCards = ownHandCards(hand, humanPlayerId);
  const pendingCopas =
    pendingActivation && (pendingActivation.type === 'copas' || pendingActivation.type === 'joker-copas') ? pendingActivation : null;
  // Copas swaps a card out of hand for one from the team's cemetery BEFORE the play is chosen —
  // so the card the player actually taps has to come from the resulting hand (which may now
  // include the reclaimed card), not the pre-swap hand. Using the pre-swap hand here was the bug:
  // if the given-away card was the only legal follow, baseLegal went empty and the turn hard-locked.
  const displayHandCards = pendingCopas
    ? rawHandCards
        .filter((c) => c.id !== pendingCopas.giveCardId)
        .concat(hand.cemeteries[humanTeam].filter((c) => c.id === pendingCopas.takeCardId))
    : rawHandCards;
  const baseLegal = new Set(isHumanTurn ? legalCardIdsWithoutPower(hand, humanPlayerId, displayHandCards) : []);

  const clearPending = () => {
    setPendingActivation(null);
    setPowerUI(null);
  };

  const playCard = (cardId: string) => {
    dispatch({ type: 'PLAY_CARD', playerId: humanPlayerId, cardId, power: pendingActivation ?? undefined });
    setPendingActivation(null);
  };


  const positions = seatPositions(humanPlayerId);
  const rightId = ((humanPlayerId + 1) % 4) as PlayerId;
  const topId = ((humanPlayerId + 2) % 4) as PlayerId;
  const leftId = ((humanPlayerId + 3) % 4) as PlayerId;
  const seatName = (id: PlayerId) => seatNames?.[id] ?? `Bot ${id}`;
  const isBotSeat = (id: PlayerId) => botSeatIds.includes(id);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.hud}>
        <Pressable onPress={() => setBackMenuVisible(true)} hitSlop={8}>
          <Text style={styles.backButton}>‹</Text>
        </Pressable>
        <View style={styles.hudCenter}>
          <Text style={styles.hudText}>{t('game.handNumber', { number: match.handNumber })}</Text>
          <Text style={styles.hudScore}>
            {match.matchScore[humanTeam]} - {match.matchScore[opponentTeam]}
          </Text>
        </View>
        <View style={styles.hudRight}>
          {hand.mode && (
            <View style={styles.hudMode}>
              <Text style={styles.hudLabel}>{t('game.mode')}</Text>
              <Text style={[styles.hudModeValue, hand.mode === 'invertida' && styles.hudModeValueInvertida]}>
                {hand.mode === 'normal' ? t('game.modeShortNormal') : t('game.modeShortInvertida')}
              </Text>
            </View>
          )}
          <View style={styles.hudTrump}>
            <Text style={styles.hudLabel}>{t('game.trump')}</Text>
            <Text style={styles.hudTrumpValue}>
              {trumpKnown && activeTrump
                ? trumpCardStillVisible && secretTrumpEvent?.rank && secretTrumpEvent.suit === activeTrump
                  ? `${displayRank(secretTrumpEvent.rank, t)}${SUIT_SYMBOL[activeTrump]}`
                  : SUIT_SYMBOL[activeTrump]
                : '?'}
            </Text>
          </View>
          <Pressable onPress={() => setLogVisible(true)} hitSlop={8}>
            <Text style={styles.logButton}>📜</Text>
          </Pressable>
        </View>
      </View>

      {isOnline && connectionStatus === 'reconnecting' && (
        <View style={styles.reconnectBanner}>
          <Text style={styles.reconnectText}>{t('online.reconnecting')}</Text>
        </View>
      )}

      {powerToast && (
        <PowerToast
          name={seatName(powerToast.playerId)}
          power={powerToast.power}
          isYou={powerToast.playerId === humanPlayerId}
        />
      )}

      <View style={styles.topSeat}>
        <OpponentSeat
          name={seatName(topId)}
          cardCount={cardCountOf(hand.hands, topId)}
          power={hand.powers[topId]}
          isTurn={turn === topId}
          orientation="top"
          isBot={isBotSeat(topId)}
        />
      </View>

      <View style={styles.middleRow}>
        <OpponentSeat
          name={seatName(leftId)}
          cardCount={cardCountOf(hand.hands, leftId)}
          power={hand.powers[leftId]}
          isTurn={turn === leftId}
          orientation="left"
          isBot={isBotSeat(leftId)}
        />
        <View>
          {showLastTrick && <Text style={styles.lastTrickTag}>{t('game.lastTrickTag')}</Text>}
          <TrickArea
            plays={showLastTrick && lastCompletedTrick ? lastCompletedTrick.plays : currentTrickPlays(hand)}
            positions={positions}
            trumpSuit={trumpKnown ? activeTrump : null}
          />
        </View>
        <OpponentSeat
          name={seatName(rightId)}
          cardCount={cardCountOf(hand.hands, rightId)}
          power={hand.powers[rightId]}
          isTurn={turn === rightId}
          orientation="right"
          isBot={isBotSeat(rightId)}
        />
      </View>

      <View style={styles.statusRow}>
        <Text style={styles.statusText}>{isHumanTurn ? t('game.yourTurn') : turn !== null ? t('game.waitingFor', { name: seatName(turn) }) : ''}</Text>
        {lastCompletedTrick && (
          <Pressable onPress={toggleLastTrick} style={styles.lastTrickButton} hitSlop={6}>
            <Text style={styles.lastTrickButtonText}>
              {showLastTrick ? t('game.viewCurrentTrick') : t('game.viewLastTrick')}
            </Text>
          </Pressable>
        )}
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
      <PausWindowModal />

      <View style={styles.bottomBar}>
        <Pressable style={styles.yourPowerRow} onPress={() => setPowerInfoVisible(true)} hitSlop={4}>
          <Text style={styles.hudLabel}>{t('game.yourPower')}</Text>
          <PowerBadge power={power} reveal />
          <Text style={styles.infoHint}>ⓘ</Text>
        </Pressable>
        {hand.dealerId === humanPlayerId && trumpCardHighlightId && (
          <Text style={styles.trumpCardHint}>{t('game.yourTrumpCardHint')}</Text>
        )}
        <Hand
          cards={sortedForDisplay(displayHandCards)}
          legalIds={baseLegal}
          highlightedId={trumpCardHighlightId}
          onSelect={playCard}
        />
      </View>

      <SecretTrumpModal />
      <ModeChoiceModal />
      <ExchangeModal />
      <EspadasWindowModal />
      <HandResultModal />
      <MatchResultModal />
      <DisconnectedNoticeModal />
      <PowerInfoModal
        visible={powerInfoVisible}
        ownPower={hand.powers[humanPlayerId]}
        mode={hand.mode}
        onClose={() => setPowerInfoVisible(false)}
      />
      <BackMenuModal
        visible={backMenuVisible}
        canSave={!isOnline && !!saveSession}
        onReturn={() => {
          setBackMenuVisible(false);
          backToMenu();
        }}
        onSave={() => {
          saveSession?.();
          setBackMenuVisible(false);
          backToMenu();
        }}
        onClose={() => setBackMenuVisible(false)}
      />
      <GameLogModal
        visible={logVisible}
        match={match}
        hand={hand}
        humanPlayerId={humanPlayerId}
        seatName={seatName}
        onClose={() => setLogVisible(false)}
      />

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
        handCards={rawHandCards}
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
  return Array.isArray(v) ? sortedForDisplay(v) : [];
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
  hudRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hudTrump: { alignItems: 'center', width: 34 },
  hudMode: { alignItems: 'center', width: 56 },
  hudLabel: { color: '#cfcfcf', fontSize: 11 },
  hudTrumpValue: { color: '#f4c542', fontSize: 20, fontWeight: '800' },
  logButton: { fontSize: 20 },
  hudModeValue: { color: '#4caf7d', fontSize: 13, fontWeight: '800' },
  hudModeValueInvertida: { color: '#e08383' },
  topSeat: { alignItems: 'center' },
  middleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  statusRow: { alignItems: 'center', paddingVertical: 2, gap: 2 },
  statusText: { color: '#f4c542', fontWeight: '700', fontSize: 13 },
  reconnectBanner: {
    backgroundColor: '#5a4a1f',
    borderRadius: 8,
    paddingVertical: 6,
    marginHorizontal: 12,
    marginBottom: 6,
    alignItems: 'center',
  },
  reconnectText: { color: '#f4c542', fontSize: 12, fontWeight: '700' },
  lastTrickTag: {
    position: 'absolute',
    top: -16,
    alignSelf: 'center',
    color: '#f4c542',
    fontSize: 11,
    fontWeight: '700',
    zIndex: 1,
  },
  lastTrickButton: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#ffffff14',
  },
  lastTrickButtonText: { color: '#cfcfcf', fontSize: 11, fontWeight: '600' },
  bottomBar: { paddingBottom: 4 },
  yourPowerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginBottom: 2 },
  infoHint: { color: '#cfcfcf', fontSize: 12 },
  trumpCardHint: { color: '#4caf7d', fontSize: 11, fontWeight: '700', textAlign: 'center', marginBottom: 2 },
  powerOffer: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 4 },
  powerOfferButton: { backgroundColor: '#f4c542', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  powerOfferButtonText: { color: '#1a1a1a', fontWeight: '700', fontSize: 13 },
  powerOfferText: { color: '#f4c542', fontWeight: '700', alignSelf: 'center' },
  powerCancel: { paddingHorizontal: 10, paddingVertical: 6 },
  powerCancelText: { color: '#e08383', fontWeight: '700' },
});
