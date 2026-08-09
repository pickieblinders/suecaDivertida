import { HandAction } from '../engine/actions';
import { shiftedRank, shiftedStrength, strengthIndex } from '../engine/ranking';
import { currentTrick, legalCardIdsWithoutPower, unusedPower } from '../engine/selectors';
import { resolveTrickWinner } from '../engine/trickResolution';
import {
  CARD_POINTS,
  HandState,
  PlayerId,
  PlayingCard,
  PowerActivation,
  Suit,
  SUITS,
  teamOf,
} from '../engine/types';
import { isCurrentlyHighestOfSuit, remainingUnseenCards } from './cardTracking';
import { cardScore, findCheapestWinningCard, pickBestCard, pickWorstCard } from './heuristics';
import { Difficulty, DIFFICULTY_PROFILES, DifficultyProfile } from './types';

export function chooseBotAction(
  hand: HandState,
  playerId: PlayerId,
  difficulty: Difficulty,
  rng: () => number
): HandAction {
  const profile = DIFFICULTY_PROFILES[difficulty];
  switch (hand.phase) {
    case 'secretTrump':
      return chooseSecretTrump(hand, playerId);
    case 'modeChoice':
      return chooseMode(hand, playerId);
    case 'cardExchange':
      return chooseExchange(hand, playerId);
    case 'playing':
      return choosePlay(hand, playerId, profile, rng);
    case 'pausWindow':
      return choosePausDecision(hand, playerId, profile, rng);
    case 'espadasWindow':
      return chooseEspadasDecision(hand, playerId, profile, rng);
    default:
      throw new Error(`Bot cannot act during phase ${hand.phase}`);
  }
}

function suitStrength(cards: PlayingCard[]): Map<Suit, number> {
  const map = new Map<Suit, number>(SUITS.map((s) => [s, 0]));
  for (const c of cards) map.set(c.suit, map.get(c.suit)! + cardScore(c));
  return map;
}

function chooseSecretTrump(hand: HandState, playerId: PlayerId): HandAction {
  const strengths = suitStrength(hand.hands[playerId]);
  const bestSuit = [...strengths.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const card = hand.hands[playerId].find((c) => c.suit === bestSuit)!;
  return { type: 'CHOOSE_SECRET_TRUMP', playerId, cardId: card.id };
}

function chooseMode(hand: HandState, playerId: PlayerId): HandAction {
  const cards = hand.hands[playerId];
  const points = cards.reduce((s, c) => s + CARD_POINTS[c.rank], 0);
  const bigCards = cards.filter((c) => c.rank === 'A' || c.rank === '7').length;
  const score = points + bigCards * 3;
  return { type: 'CHOOSE_MODE', playerId, mode: score >= 34 ? 'normal' : 'invertida' };
}

function chooseExchange(hand: HandState, playerId: PlayerId): HandAction {
  const scored = hand.hands[playerId].map((c) => ({ c, score: cardScore(c) }));
  scored.sort((a, b) => (hand.mode === 'invertida' ? b.score - a.score : a.score - b.score));
  const cardIds = scored.slice(0, 3).map((x) => x.c.id) as [string, string, string];
  return { type: 'SUBMIT_EXCHANGE', playerId, cardIds };
}

/** Deliberately conservative: a lucky first trick or two proves nothing, and committing to
 * "try to win everything" too early is exactly the bug that made hard bots chase points in
 * Invertida. Only bite once the team has won *every* trick past the halfway point AND every
 * card left in hand is a guaranteed winner (trump, or provably the highest unseen card of its
 * suit) — real evidence, not optimism. */
function isOnSweepPace(hand: HandState, playerId: PlayerId, unseen: PlayingCard[]): boolean {
  const resolved = hand.tricks.filter((t) => t.winnerId !== null);
  if (resolved.length < 5) return false;
  const myTeam = teamOf(playerId);
  if (!resolved.every((t) => teamOf(t.winnerId!) === myTeam)) return false;
  const activeTrump = hand.trump?.history ?? [];
  return hand.hands[playerId].every((c) => activeTrump.includes(c.suit) || isCurrentlyHighestOfSuit(c, unseen));
}

function choosePlay(hand: HandState, playerId: PlayerId, profile: DifficultyProfile, rng: () => number): HandAction {
  const trick = currentTrick(hand)!;
  const legalIds = new Set(legalCardIdsWithoutPower(hand, playerId));
  const legalCards = hand.hands[playerId].filter((c) => legalIds.has(c.id));
  const power = unusedPower(hand, playerId);
  const mode = hand.mode!;

  if (rng() < profile.mistakeRate) {
    const card = legalCards[Math.floor(rng() * legalCards.length)];
    return { type: 'PLAY_CARD', playerId, cardId: card.id };
  }

  const unseen = profile.countCards || profile.huntsForSweep ? remainingUnseenCards(hand, playerId) : [];
  const wantsToWin = mode === 'normal' ? true : profile.huntsForSweep && isOnSweepPace(hand, playerId, unseen);

  let chosenCard: PlayingCard;

  if (trick.plays.length === 0) {
    if (mode === 'normal') {
      const surefire = legalCards.find(
        (c) => c.rank === 'A' || c.rank === '7' || (profile.countCards && isCurrentlyHighestOfSuit(c, unseen))
      );
      chosenCard = surefire ?? pickWorstCard(legalCards);
    } else {
      chosenCard = wantsToWin ? pickBestCard(legalCards) : pickWorstCard(legalCards);
    }
  } else {
    const currentWinner = resolveTrickWinner(trick.plays, trick.ledSuit!, hand.trump!);
    const partnerWinning = teamOf(currentWinner) === teamOf(playerId);

    if (partnerWinning && mode === 'normal') {
      chosenCard = pickWorstCard(legalCards);
    } else if (!wantsToWin) {
      chosenCard = pickWorstCard(legalCards);
    } else {
      const winner = findCheapestWinningCard(playerId, legalCards, trick, hand.trump!);
      chosenCard = winner ?? pickWorstCard(legalCards);
    }
  }

  let powerActivation: PowerActivation | undefined;
  if (trick.plays.length > 0 && power && (power.power === 'ouros' || power.power === 'joker')) {
    const hasLedSuit = hand.hands[playerId].some((c) => c.suit === trick.ledSuit);
    const currentWinner = resolveTrickWinner(trick.plays, trick.ledSuit!, hand.trump!);
    const opponentWinning = teamOf(currentWinner) !== teamOf(playerId);
    const activeTrump = hand.trump!.history[hand.trump!.history.length - 1];

    if (!hasLedSuit && wantsToWin && (opponentWinning || rng() < profile.randomPowerUse)) {
      const cheapest = pickWorstCard(legalCards);
      const wouldSteal = resolveTrickWinner(
        [
          ...trick.plays,
          {
            playerId,
            card: cheapest,
            playIndex: trick.plays.length,
            effectiveSuit: activeTrump,
            effectiveRank: cheapest.rank,
            effectiveStrength: strengthIndex(cheapest.rank),
            modifiedSuit: true,
            modifiedRank: false,
            ourosActivated: true,
          },
        ],
        trick.ledSuit!,
        hand.trump!
      ) === playerId;
      if (wouldSteal) {
        chosenCard = cheapest;
        powerActivation = power.power === 'ouros' ? { type: 'ouros', newSuit: activeTrump } : { type: 'joker-ouros', newSuit: activeTrump };
      }
    }
  }

  if (!powerActivation && power && (power.power === 'copas' || power.power === 'joker')) {
    const team = teamOf(playerId);
    const cemetery = hand.cemeteries[team];
    const reclaimable = cemetery.filter((c) => c.rank === 'A' || c.rank === '7');
    const wantsReclaim = mode === 'normal' && reclaimable.length > 0 && (rng() < 0.5 || rng() < profile.randomPowerUse);
    if (wantsReclaim) {
      const take = pickBestCard(reclaimable);
      const give = pickWorstCard(hand.hands[playerId].filter((c) => c.id !== chosenCard.id));
      // Swapping give/take can change which suit the player is holding of the led suit, which
      // can in turn make the already-chosen card illegal to play post-swap (e.g. reclaiming a
      // card of the led suit while void forces following it instead). Only activate if the play
      // still holds up against the resulting hand.
      const postSwapHand = give ? hand.hands[playerId].filter((c) => c.id !== give.id).concat([take]) : null;
      const stillLegal = postSwapHand && legalCardIdsWithoutPower(hand, playerId, postSwapHand).includes(chosenCard.id);
      if (give && stillLegal) {
        powerActivation =
          power.power === 'copas'
            ? { type: 'copas', giveCardId: give.id, takeCardId: take.id }
            : { type: 'joker-copas', giveCardId: give.id, takeCardId: take.id };
      }
    }
  }

  return { type: 'PLAY_CARD', playerId, cardId: chosenCard.id, power: powerActivation };
}

function choosePausDecision(hand: HandState, playerId: PlayerId, profile: DifficultyProfile, rng: () => number): HandAction {
  const pw = hand.powers[playerId]!;
  const trick = hand.tricks[hand.tricks.length - 1];
  const myPlay = trick.plays.find((p) => p.playerId === playerId)!;
  const boostedRank = shiftedRank(myPlay.card.rank, hand.mode!);
  const boostedStrength = shiftedStrength(myPlay.card.rank, hand.mode!);
  const hypotheticalPlays = trick.plays.map((p) =>
    p.playerId === playerId ? { ...p, effectiveRank: boostedRank, effectiveStrength: boostedStrength, modifiedRank: true } : p
  );
  const currentWinner = resolveTrickWinner(trick.plays, trick.ledSuit!, hand.trump!);
  const hypotheticalWinner = resolveTrickWinner(hypotheticalPlays, trick.ledSuit!, hand.trump!);
  const iCurrentlyWin = currentWinner === playerId;
  const iWouldWinAfterBoost = hypotheticalWinner === playerId;

  const beneficial = hand.mode === 'normal' ? !iCurrentlyWin && iWouldWinAfterBoost : iCurrentlyWin && !iWouldWinAfterBoost;
  const activate = beneficial || rng() < profile.randomPowerUse;

  if (!activate) return { type: 'PASS_PAUS_WINDOW', playerId };
  return { type: 'ACTIVATE_PAUS', playerId, asJoker: pw.power === 'joker' };
}

function chooseEspadasDecision(hand: HandState, playerId: PlayerId, profile: DifficultyProfile, rng: () => number): HandAction {
  const pw = hand.powers[playerId]!;
  const strengths = suitStrength(hand.hands[playerId]);
  const currentTrump = hand.trump!.history[hand.trump!.history.length - 1];
  const [bestSuit, bestScore] = [...strengths.entries()].sort((a, b) => b[1] - a[1])[0];
  const currentScore = strengths.get(currentTrump)!;

  const meaningfulImprovement = bestSuit !== currentTrump && bestScore > currentScore + 3;
  const activate = meaningfulImprovement || rng() < profile.randomPowerUse;

  if (!activate) return { type: 'ESPADAS_DECISION', playerId, activate: false };
  return { type: 'ESPADAS_DECISION', playerId, activate: true, newSuit: bestSuit, asJoker: pw.power === 'joker' };
}
