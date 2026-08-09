import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PlayedCard, PlayerId, PlayingCard, Suit } from '../../engine';
import { Card } from '../Card';

const SUIT_SYMBOL: Record<Suit, string> = { paus: '♣', ouros: '♦', copas: '♥', espadas: '♠' };

interface TrickAreaProps {
  plays: PlayedCard[];
  positions: Record<PlayerId, 'top' | 'left' | 'right' | 'bottom'>;
  trumpSuit: Suit | null;
}

export function TrickArea({ plays, positions, trumpSuit }: TrickAreaProps) {
  const byPosition = { top: null, left: null, right: null, bottom: null } as Record<
    'top' | 'left' | 'right' | 'bottom',
    PlayedCard | null
  >;
  for (const play of plays) {
    byPosition[positions[play.playerId]] = play;
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Slot play={byPosition.top} orientation="top" trumpSuit={trumpSuit} />
      </View>
      <View style={styles.middleRow}>
        <Slot play={byPosition.left} orientation="left" trumpSuit={trumpSuit} />
        <View style={styles.center}>
          {trumpSuit && <Text style={styles.trumpSymbol}>{SUIT_SYMBOL[trumpSuit]}</Text>}
        </View>
        <Slot play={byPosition.right} orientation="right" trumpSuit={trumpSuit} />
      </View>
      <View style={styles.row}>
        <Slot play={byPosition.bottom} orientation="bottom" trumpSuit={trumpSuit} />
      </View>
    </View>
  );
}

// The effective card stays "medium" (56x82); the ghost renders smaller ("small", 44x64) and
// sits flush against it — offset by exactly the effective card's own height/width — to keep
// the extra footprint as small as possible on a phone-height screen.
const EFFECTIVE_CARD_W = 56;
const EFFECTIVE_CARD_H = 82;

/** Where the ghost (originally-played) card sits relative to the effective card, so it ends up
 * between the effective card and that seat's player — above for the top seat, right of it for
 * the right seat, etc. */
const GHOST_OFFSET: Record<'top' | 'left' | 'right' | 'bottom', { top?: number; bottom?: number; left?: number; right?: number }> = {
  top: { bottom: EFFECTIVE_CARD_H, left: 0 },
  bottom: { top: EFFECTIVE_CARD_H, left: 0 },
  left: { right: EFFECTIVE_CARD_W, top: 0 },
  right: { left: EFFECTIVE_CARD_W, top: 0 },
};

function Slot({
  play,
  orientation,
  trumpSuit,
}: {
  play: PlayedCard | null;
  orientation: 'top' | 'left' | 'right' | 'bottom';
  trumpSuit: Suit | null;
}) {
  if (!play) return <View style={styles.slot} />;

  const modified = play.modifiedSuit || play.modifiedRank;
  // The card actually played never changes — a power only changes what it counts as for
  // resolving the trick. Show that effective card up front (it's what decides the winner),
  // with the real card fully visible next to it (toward the player who played it) so it's
  // still obvious what was physically played.
  const effectiveCard: PlayingCard = { id: play.card.id, suit: play.effectiveSuit, rank: play.effectiveRank };
  const becameTrump = modified && !!trumpSuit && play.effectiveSuit === trumpSuit;

  return (
    <View style={styles.slot}>
      <View style={styles.stack}>
        {modified && (
          <View style={[styles.ghostCard, GHOST_OFFSET[orientation]]}>
            <Card card={play.card} size="small" />
          </View>
        )}
        <Card card={modified ? effectiveCard : play.card} size="medium" highlighted={modified} />
        {modified && <Text style={styles.modifiedTag}>✦</Text>}
        {becameTrump && <Text style={styles.trumpTag}>{SUIT_SYMBOL[trumpSuit!]}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  row: {
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 220,
  },
  slot: {
    width: 60,
    height: 86,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stack: {
    position: 'relative',
  },
  ghostCard: {
    position: 'absolute',
  },
  center: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ffffff18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trumpSymbol: {
    fontSize: 28,
    color: '#f4c542',
  },
  modifiedTag: {
    position: 'absolute',
    top: -6,
    right: -4,
    color: '#f4c542',
    fontSize: 16,
  },
  trumpTag: {
    position: 'absolute',
    bottom: -6,
    left: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#8a5a00',
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 18,
    overflow: 'hidden',
  },
});
