import { buildMainDeck, buildPowerDeck } from './deck';
import { createRng, shuffle } from './rng';
import { HandState, nextPlayer, PlayerId, PLAYER_IDS } from './types';

export function dealHand(dealerId: PlayerId, handNumber: number, seed: number): HandState {
  const rng = createRng(seed);
  const mainDeck = shuffle(buildMainDeck(), rng);
  const powerDeck = shuffle(buildPowerDeck(), rng);

  const seatOrder: PlayerId[] = [];
  let seat = nextPlayer(dealerId);
  for (let i = 0; i < 4; i++) {
    seatOrder.push(seat);
    seat = nextPlayer(seat);
  }

  const hands = {} as HandState['hands'];
  seatOrder.forEach((playerId, i) => {
    hands[playerId] = mainDeck.slice(i * 10, i * 10 + 10);
  });

  return {
    handNumber,
    dealerId,
    phase: 'secretTrump',
    hands,
    secondaryDeck: powerDeck,
    powers: { 0: null, 1: null, 2: null, 3: null },
    mode: null,
    trump: null,
    cemeteries: [[], []],
    tricks: [],
    currentTrickIndex: 0,
    pausWindow: null,
    espadasWindow: null,
    trumpLog: [],
    exchangeSubmissions: {},
    result: null,
  };
}

/** Deals one power card to each player (seats 0..3) from the pre-shuffled secondary deck. */
export function dealPowers(hand: HandState): HandState {
  const powers = { ...hand.powers };
  const dealt = hand.secondaryDeck.slice(0, 4);
  PLAYER_IDS.forEach((playerId, i) => {
    powers[playerId] = { power: dealt[i].power, card: dealt[i], used: false };
  });
  return {
    ...hand,
    powers,
    secondaryDeck: hand.secondaryDeck.slice(4),
  };
}
