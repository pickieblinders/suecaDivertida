import { HandAction } from './actions';
import { dealPowers } from './handSetup';
import { shiftedRank, shiftedStrength, strengthIndex } from './ranking';
import { computeHandResult, handNeedsTieBreak } from './scoring';
import { currentTrick, exchangePlayers, legalCardIdsWithoutPower, unusedPower, whoseTurn } from './selectors';
import { resolveTrickWinner } from './trickResolution';
import {
  HandState,
  PLAYER_IDS,
  PlayedCard,
  PlayerId,
  PlayingCard,
  PowerActivation,
  Suit,
  nextPlayer,
  teamOf,
  Trick,
} from './types';

function findCard(cards: PlayingCard[], cardId: string): PlayingCard {
  const card = cards.find((c) => c.id === cardId);
  if (!card) throw new Error(`Card ${cardId} not found`);
  return card;
}

function removeCard(cards: PlayingCard[], cardId: string): PlayingCard[] {
  return cards.filter((c) => c.id !== cardId);
}

export function handReducer(hand: HandState, action: HandAction): HandState {
  switch (action.type) {
    case 'CHOOSE_SECRET_TRUMP':
      return chooseSecretTrump(hand, action.playerId, action.cardId);
    case 'CHOOSE_MODE':
      return chooseMode(hand, action.playerId, action.mode);
    case 'SUBMIT_EXCHANGE':
      return submitExchange(hand, action.playerId, action.cardIds);
    case 'PLAY_CARD':
      return playCard(hand, action.playerId, action.cardId, action.power);
    case 'ACTIVATE_PAUS':
      return activatePaus(hand, action.playerId, !!action.asJoker);
    case 'PASS_PAUS_WINDOW':
      return decidePausWindow(hand, action.playerId);
    case 'ESPADAS_DECISION':
      return espadasDecision(hand, action.playerId, action.activate, action.newSuit, !!action.asJoker);
    case 'RESOLVE_TIE_BREAK':
      return resolveTieBreak(hand, action.pick);
    default:
      return hand;
  }
}

function chooseSecretTrump(hand: HandState, playerId: PlayerId, cardId: string): HandState {
  if (hand.phase !== 'secretTrump') throw new Error('Not the secret trump phase');
  if (playerId !== hand.dealerId) throw new Error('Only the dealer chooses the secret trump');
  const card = findCard(hand.hands[playerId], cardId);
  const trumpLog = [...hand.trumpLog, { suit: card.suit, source: 'secret' as const, playerId, cardId: card.id, rank: card.rank }];
  return { ...hand, trump: { history: [card.suit] }, trumpLog, phase: 'modeChoice' };
}

function chooseMode(hand: HandState, playerId: PlayerId, mode: 'normal' | 'invertida'): HandState {
  if (hand.phase !== 'modeChoice') throw new Error('Not the mode choice phase');
  const chooser = nextPlayer(hand.dealerId);
  if (playerId !== chooser) throw new Error('Only the player right of the dealer chooses the mode');
  return { ...hand, mode, phase: 'cardExchange' };
}

function submitExchange(hand: HandState, playerId: PlayerId, cardIds: [string, string, string]): HandState {
  if (hand.phase !== 'cardExchange') throw new Error('Not the card exchange phase');
  const [pA, pB] = exchangePlayers(hand);
  if (playerId !== pA && playerId !== pB) throw new Error('Player not part of the exchange');
  if (hand.exchangeSubmissions[playerId]) throw new Error('Player already submitted exchange');
  cardIds.forEach((id) => findCard(hand.hands[playerId], id));

  const submissions = { ...hand.exchangeSubmissions, [playerId]: cardIds };
  const other = playerId === pA ? pB : pA;
  if (!submissions[other]) {
    return { ...hand, exchangeSubmissions: submissions };
  }

  const idsA = submissions[pA]!;
  const idsB = submissions[pB]!;
  const cardsFromA = idsA.map((id) => findCard(hand.hands[pA], id));
  const cardsFromB = idsB.map((id) => findCard(hand.hands[pB], id));

  const newHands = { ...hand.hands };
  newHands[pA] = idsA.reduce((cards, id) => removeCard(cards, id), hand.hands[pA]).concat(cardsFromB);
  newHands[pB] = idsB.reduce((cards, id) => removeCard(cards, id), hand.hands[pB]).concat(cardsFromA);

  const afterPowers = dealPowers({ ...hand, hands: newHands, exchangeSubmissions: submissions });
  const leader = nextPlayer(hand.dealerId);
  const firstTrick: Trick = { index: 0, leaderId: leader, ledSuit: null, plays: [], winnerId: null };
  return { ...afterPowers, phase: 'playing', tricks: [firstTrick], currentTrickIndex: 0 };
}

function playCard(
  hand: HandState,
  playerId: PlayerId,
  cardId: string,
  power: PowerActivation | undefined
): HandState {
  if (hand.phase !== 'playing') throw new Error('Not the playing phase');
  const turn = whoseTurn(hand);
  if (turn !== playerId) throw new Error('Not this player\'s turn');
  const trick = currentTrick(hand);
  if (!trick) throw new Error('No trick in progress');

  let workingHand = hand;
  let playedCardObj: PlayingCard;

  if (power && (power.type === 'copas' || power.type === 'joker-copas')) {
    const pw = unusedPower(hand, playerId);
    if (!pw) throw new Error('No unused power available');
    if (power.type === 'copas' && pw.power !== 'copas') throw new Error('Player does not hold the Copas power');
    if (power.type === 'joker-copas' && pw.power !== 'joker') throw new Error('Player does not hold the Joker power');

    const team = teamOf(playerId);
    const giveCard = findCard(hand.hands[playerId], power.giveCardId);
    const takeCard = findCard(hand.cemeteries[team], power.takeCardId);

    const newHand = removeCard(hand.hands[playerId], giveCard.id).concat([takeCard]);
    const newCemetery = removeCard(hand.cemeteries[team], takeCard.id).concat([giveCard]);
    const legalAfterSwap = legalCardIdsWithoutPower(hand, playerId, newHand);
    if (!legalAfterSwap.includes(cardId)) throw new Error('Must follow suit with the hand resulting from the Copas swap');
    playedCardObj = findCard(newHand, cardId);

    const cemeteries: [PlayingCard[], PlayingCard[]] = [...hand.cemeteries] as [PlayingCard[], PlayingCard[]];
    cemeteries[team] = newCemetery;
    const hands = { ...hand.hands, [playerId]: removeCard(newHand, cardId) };
    const powers = { ...hand.powers, [playerId]: { ...pw, used: true, ...(power.type === 'joker-copas' ? { usedAs: 'copas' as const } : {}) } };
    workingHand = { ...hand, hands, cemeteries, powers };
  } else {
    playedCardObj = findCard(hand.hands[playerId], cardId);
    const legalWithoutPower = legalWithoutPowerCheck(hand, playerId, cardId);
    if (!legalWithoutPower && !(power && (power.type === 'ouros' || power.type === 'joker-ouros'))) {
      throw new Error('Must follow suit, or use the Ouros power to change suit');
    }
    const hands = { ...hand.hands, [playerId]: removeCard(hand.hands[playerId], cardId) };
    workingHand = { ...hand, hands };

    if (power && (power.type === 'ouros' || power.type === 'joker-ouros')) {
      const pw = unusedPower(hand, playerId);
      if (!pw) throw new Error('No unused power available');
      if (power.type === 'ouros' && pw.power !== 'ouros') throw new Error('Player does not hold the Ouros power');
      if (power.type === 'joker-ouros' && pw.power !== 'joker') throw new Error('Player does not hold the Joker power');
      const powers = { ...workingHand.powers, [playerId]: { ...pw, used: true, ...(power.type === 'joker-ouros' ? { usedAs: 'ouros' as const } : {}) } };
      workingHand = { ...workingHand, powers };
    }
  }

  const effectiveSuit = power && (power.type === 'ouros' || power.type === 'joker-ouros') ? power.newSuit : playedCardObj.suit;
  const modifiedSuit = effectiveSuit !== playedCardObj.suit;
  const playIndex = trick.plays.length;
  const played: PlayedCard = {
    playerId,
    card: playedCardObj,
    playIndex,
    effectiveSuit,
    effectiveRank: playedCardObj.rank,
    effectiveStrength: strengthIndex(playedCardObj.rank),
    modifiedSuit,
    modifiedRank: false,
    ourosActivated: modifiedSuit,
  };

  const updatedTrick: Trick = {
    ...trick,
    ledSuit: trick.ledSuit ?? effectiveSuit,
    plays: [...trick.plays, played],
  };
  const tricks = workingHand.tricks.slice(0, -1).concat([updatedTrick]);
  workingHand = { ...workingHand, tricks };

  if (updatedTrick.plays.length < 4) {
    return workingHand;
  }

  const eligible = updatedTrick.plays
    .map((p) => p.playerId)
    .filter((pid) => {
      const pw = workingHand.powers[pid];
      if (!pw || pw.used || (pw.power !== 'paus' && pw.power !== 'joker')) return false;
      return pausCouldChangeWinningTeam(updatedTrick, pid, workingHand.mode!, workingHand.trump!);
    });

  if (eligible.length === 0) {
    return resolveCurrentTrick(workingHand);
  }
  return { ...workingHand, phase: 'pausWindow', pausWindow: { trickIndex: updatedTrick.index, eligible, decided: [] } };
}

/** Paus only shifts one card's rank, so it can never be worth offering unless it would actually
 * flip which TEAM wins the completed trick — boosting a card that already loses, or that
 * already wins by more than enough margin, is never advantageous either way. */
function pausCouldChangeWinningTeam(trick: Trick, playerId: PlayerId, mode: HandState['mode'], trump: NonNullable<HandState['trump']>): boolean {
  const myPlay = trick.plays.find((p) => p.playerId === playerId)!;
  const boostedRank = shiftedRank(myPlay.card.rank, mode!);
  const boostedStrength = shiftedStrength(myPlay.card.rank, mode!);
  const hypotheticalPlays = trick.plays.map((p) =>
    p.playerId === playerId ? { ...p, effectiveRank: boostedRank, effectiveStrength: boostedStrength, modifiedRank: true } : p
  );
  const currentWinner = resolveTrickWinner(trick.plays, trick.ledSuit!, trump);
  const hypotheticalWinner = resolveTrickWinner(hypotheticalPlays, trick.ledSuit!, trump);
  return teamOf(currentWinner) !== teamOf(hypotheticalWinner);
}

function legalWithoutPowerCheck(hand: HandState, playerId: PlayerId, cardId: string): boolean {
  return legalCardIdsWithoutPower(hand, playerId).includes(cardId);
}

function activatePaus(hand: HandState, playerId: PlayerId, asJoker: boolean): HandState {
  if (hand.phase !== 'pausWindow' || !hand.pausWindow) throw new Error('Not the Paus window');
  const win = hand.pausWindow;
  if (!win.eligible.includes(playerId) || win.decided.includes(playerId)) {
    throw new Error('Player not eligible to decide now');
  }
  const pw = hand.powers[playerId];
  if (!pw || pw.used) throw new Error('No unused power available');
  if (asJoker && pw.power !== 'joker') throw new Error('Player does not hold the Joker power');
  if (!asJoker && pw.power !== 'paus') throw new Error('Player does not hold the Paus power');

  const trick = hand.tricks[hand.tricks.length - 1];
  const plays = trick.plays.map((p) =>
    p.playerId === playerId
      ? {
          ...p,
          effectiveRank: shiftedRank(p.card.rank, hand.mode!),
          effectiveStrength: shiftedStrength(p.card.rank, hand.mode!),
          modifiedRank: true,
        }
      : p
  );
  const tricks = hand.tricks.slice(0, -1).concat([{ ...trick, plays }]);
  const powers = { ...hand.powers, [playerId]: { ...pw, used: true, ...(asJoker ? { usedAs: 'paus' as const } : {}) } };

  return progressPausWindow({ ...hand, tricks, powers }, playerId);
}

function decidePausWindow(hand: HandState, playerId: PlayerId): HandState {
  if (hand.phase !== 'pausWindow' || !hand.pausWindow) throw new Error('Not the Paus window');
  const win = hand.pausWindow;
  if (!win.eligible.includes(playerId) || win.decided.includes(playerId)) {
    throw new Error('Player not eligible to decide now');
  }
  return progressPausWindow(hand, playerId);
}

function progressPausWindow(hand: HandState, playerId: PlayerId): HandState {
  const win = hand.pausWindow!;
  const decided = [...win.decided, playerId];
  if (decided.length < win.eligible.length) {
    return { ...hand, pausWindow: { ...win, decided } };
  }
  return resolveCurrentTrick({ ...hand, pausWindow: null });
}

function resolveCurrentTrick(hand: HandState): HandState {
  const trick = hand.tricks[hand.tricks.length - 1];
  const winnerId = resolveTrickWinner(trick.plays, trick.ledSuit!, hand.trump!);
  const resolvedTrick: Trick = { ...trick, winnerId };
  const tricks = hand.tricks.slice(0, -1).concat([resolvedTrick]);

  const team = teamOf(winnerId);
  const cemeteries: [PlayingCard[], PlayingCard[]] = [...hand.cemeteries] as [PlayingCard[], PlayingCard[]];
  cemeteries[team] = [...cemeteries[team], ...trick.plays.map((p) => p.card)];

  let next: HandState = { ...hand, tricks, cemeteries, phase: 'playing' };

  if (trick.index === 4) {
    const eligible = PLAYER_IDS.filter((pid) => {
      const pw = next.powers[pid];
      return !!pw && !pw.used && (pw.power === 'espadas' || pw.power === 'joker');
    });
    if (eligible.length > 0) {
      return { ...next, phase: 'espadasWindow', espadasWindow: { eligible, decided: [] } };
    }
  }

  if (trick.index === 9) {
    return finishHand(next);
  }

  const nextTrick: Trick = { index: trick.index + 1, leaderId: winnerId, ledSuit: null, plays: [], winnerId: null };
  return { ...next, tricks: [...next.tricks, nextTrick], currentTrickIndex: nextTrick.index };
}

function espadasDecision(
  hand: HandState,
  playerId: PlayerId,
  activate: boolean,
  newSuit: Suit | undefined,
  asJoker: boolean
): HandState {
  if (hand.phase !== 'espadasWindow' || !hand.espadasWindow) throw new Error('Not the Espadas window');
  const win = hand.espadasWindow;
  if (!win.eligible.includes(playerId) || win.decided.includes(playerId)) {
    throw new Error('Player not eligible to decide now');
  }
  let next = hand;
  if (activate) {
    const pw = hand.powers[playerId];
    if (!pw || pw.used) throw new Error('No unused power available');
    if (asJoker && pw.power !== 'joker') throw new Error('Player does not hold the Joker power');
    if (!asJoker && pw.power !== 'espadas') throw new Error('Player does not hold the Espadas power');
    if (!newSuit) throw new Error('Must choose a trump suit');
    const powers = { ...hand.powers, [playerId]: { ...pw, used: true, ...(asJoker ? { usedAs: 'espadas' as const } : {}) } };
    const trumpLog = [...hand.trumpLog, { suit: newSuit, source: 'espadas' as const, playerId }];
    next = { ...hand, trump: { history: [...hand.trump!.history, newSuit] }, powers, trumpLog };
  }

  const decided = [...win.decided, playerId];
  if (decided.length < win.eligible.length) {
    return { ...next, espadasWindow: { ...win, decided } };
  }

  const resolvedTrick = next.tricks[4];
  const closed: HandState = { ...next, espadasWindow: null, phase: 'playing' };
  if (resolvedTrick.index === 9) return finishHand(closed);
  const nextTrick: Trick = { index: 5, leaderId: resolvedTrick.winnerId!, ledSuit: null, plays: [], winnerId: null };
  return { ...closed, tricks: [...closed.tricks, nextTrick], currentTrickIndex: 5 };
}

function finishHand(hand: HandState): HandState {
  if (handNeedsTieBreak(hand)) {
    return { ...hand, phase: 'handScoring', result: null };
  }
  const result = computeHandResult(hand, null);
  return { ...hand, phase: 'handOver', result };
}

function resolveTieBreak(hand: HandState, pick: 0 | 1): HandState {
  if (hand.phase !== 'handScoring' || hand.result !== null) throw new Error('No tie-break pending');
  const result = computeHandResult(hand, pick);
  return { ...hand, phase: 'handOver', result };
}
