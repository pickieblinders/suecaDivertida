import { strengthIndex } from '../engine/ranking';
import { resolveTrickWinner } from '../engine/trickResolution';
import { CARD_POINTS, PlayedCard, PlayerId, PlayingCard, Trick, TrumpState } from '../engine/types';

export function cardScore(c: PlayingCard): number {
  return strengthIndex(c.rank) * 10 + CARD_POINTS[c.rank];
}

export function pickWorstCard(cards: PlayingCard[]): PlayingCard {
  return [...cards].sort((a, b) => cardScore(a) - cardScore(b))[0];
}

export function pickBestCard(cards: PlayingCard[]): PlayingCard {
  return [...cards].sort((a, b) => cardScore(b) - cardScore(a))[0];
}

export function wouldWinTrick(playerId: PlayerId, candidate: PlayingCard, trick: Trick, trump: TrumpState): boolean {
  const hypothetical: PlayedCard = {
    playerId,
    card: candidate,
    playIndex: trick.plays.length,
    effectiveSuit: candidate.suit,
    effectiveRank: candidate.rank,
    effectiveStrength: strengthIndex(candidate.rank),
    modifiedSuit: false,
    modifiedRank: false,
    ourosActivated: false,
  };
  const ledSuit = trick.ledSuit ?? candidate.suit;
  return resolveTrickWinner([...trick.plays, hypothetical], ledSuit, trump) === playerId;
}

export function findCheapestWinningCard(
  playerId: PlayerId,
  legalCards: PlayingCard[],
  trick: Trick,
  trump: TrumpState
): PlayingCard | null {
  const winners = legalCards.filter((c) => wouldWinTrick(playerId, c, trick, trump));
  if (winners.length === 0) return null;
  return winners.sort((a, b) => cardScore(a) - cardScore(b))[0];
}
