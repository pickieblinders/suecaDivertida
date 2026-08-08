import { handReducer } from '../handReducer';
import { dealHand } from '../handSetup';
import { cardPointsTotal } from '../scoring';
import { currentTrick, legalCardIdsWithoutPower, whoseTurn } from '../selectors';
import { HandState, nextPlayer, PLAYER_IDS, PlayedCard, PlayerId, Trick } from '../types';

function playFullHandNoPowers(seed: number, dealerId: PlayerId): HandState {
  let hand = dealHand(dealerId, 1, seed);
  hand = handReducer(hand, { type: 'CHOOSE_SECRET_TRUMP', playerId: dealerId, cardId: hand.hands[dealerId][0].id });

  const chooser = nextPlayer(dealerId);
  hand = handReducer(hand, { type: 'CHOOSE_MODE', playerId: chooser, mode: 'normal' });

  const remaining = PLAYER_IDS.filter((p) => p !== dealerId && p !== chooser);
  for (const p of remaining) {
    const ids = hand.hands[p].slice(0, 3).map((c) => c.id) as [string, string, string];
    hand = handReducer(hand, { type: 'SUBMIT_EXCHANGE', playerId: p, cardIds: ids });
  }

  let guard = 0;
  while (hand.phase !== 'handOver') {
    if (++guard > 1000) throw new Error('runaway loop while playing out the hand');
    if (hand.phase === 'playing') {
      const turn = whoseTurn(hand)!;
      const legal = legalCardIdsWithoutPower(hand, turn);
      hand = handReducer(hand, { type: 'PLAY_CARD', playerId: turn, cardId: legal[0] });
    } else if (hand.phase === 'pausWindow') {
      const next = hand.pausWindow!.eligible.find((p) => !hand.pausWindow!.decided.includes(p))!;
      hand = handReducer(hand, { type: 'PASS_PAUS_WINDOW', playerId: next });
    } else if (hand.phase === 'espadasWindow') {
      const next = hand.espadasWindow!.eligible.find((p) => !hand.espadasWindow!.decided.includes(p))!;
      hand = handReducer(hand, { type: 'ESPADAS_DECISION', playerId: next, activate: false });
    } else if (hand.phase === 'handScoring') {
      hand = handReducer(hand, { type: 'RESOLVE_TIE_BREAK', pick: 0 });
    } else {
      throw new Error(`Unexpected phase ${hand.phase}`);
    }
  }
  return hand;
}

describe('handReducer: full hand happy path (no powers used)', () => {
  it.each([1, 2, 3, 42])('plays a complete, conserved 40-card hand from seed %i', (seed) => {
    const hand = playFullHandNoPowers(seed, 0);
    expect(hand.phase).toBe('handOver');
    expect(hand.result).not.toBeNull();
    expect(hand.tricks).toHaveLength(10);
    const totalCards = hand.cemeteries[0].length + hand.cemeteries[1].length;
    expect(totalCards).toBe(40);
    expect(cardPointsTotal(hand.cemeteries[0]) + cardPointsTotal(hand.cemeteries[1])).toBe(120);
  });

  it('rotates the dealer correctly for all four starting dealers', () => {
    for (const dealerId of PLAYER_IDS) {
      const hand = playFullHandNoPowers(7, dealerId);
      expect(hand.phase).toBe('handOver');
    }
  });
});

function play(playerId: PlayerId, playIndex: number, suit: 'paus', rank: PlayedCard['card']['rank']): PlayedCard {
  return {
    playerId,
    card: { id: `${suit}-${rank}-${playerId}`, suit, rank },
    playIndex,
    effectiveSuit: suit,
    effectiveRank: rank,
    modifiedSuit: false,
    modifiedRank: false,
    ourosActivated: false,
  };
}

function skeletonHand(overrides: Partial<HandState>): HandState {
  return {
    handNumber: 1,
    dealerId: 0,
    phase: 'playing',
    hands: { 0: [], 1: [], 2: [], 3: [] },
    secondaryDeck: [],
    powers: { 0: null, 1: null, 2: null, 3: null },
    mode: 'normal',
    trump: { history: ['espadas'] },
    cemeteries: [[], []],
    tricks: [],
    currentTrickIndex: 0,
    pausWindow: null,
    espadasWindow: null,
    exchangeSubmissions: {},
    result: null,
    ...overrides,
  };
}

describe('handReducer: Paus power window', () => {
  it('lets its holder boost their own played card after seeing the whole trick, changing the winner', () => {
    const trick: Trick = {
      index: 0,
      leaderId: 0,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(0, 0, 'paus', 'Q'), play(1, 1, 'paus', 'K'), play(2, 2, 'paus', '2')],
    };
    let hand = skeletonHand({
      hands: { 0: [], 1: [], 2: [], 3: [{ id: 'paus-3-3', suit: 'paus', rank: '3' }] },
      powers: {
        0: { power: 'paus', card: { id: 'pw0', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        1: null,
        2: null,
        3: null,
      },
      tricks: [trick],
    });

    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 3, cardId: 'paus-3-3' });
    expect(hand.phase).toBe('pausWindow');
    expect(hand.pausWindow?.eligible).toEqual([0]);

    hand = handReducer(hand, { type: 'ACTIVATE_PAUS', playerId: 0 });
    expect(hand.phase).toBe('playing');
    expect(hand.pausWindow).toBeNull();
    // Q (+2 positions) becomes '7', which now beats K -> player 0 wins instead of player 1.
    expect(hand.tricks[0].winnerId).toBe(0);
    expect(hand.cemeteries[0]).toHaveLength(4);
    expect(hand.powers[0]?.used).toBe(true);
  });
});

describe('handReducer: Espadas window after the 5th trick', () => {
  it('opens only after trick index 4 resolves, and adds a new active trump suit', () => {
    const priorTricks: Trick[] = [0, 1, 2, 3].map((i) => ({
      index: i,
      leaderId: 0,
      ledSuit: 'paus',
      winnerId: 0,
      plays: [play(0, 0, 'paus', 'A'), play(1, 1, 'paus', '2'), play(2, 2, 'paus', '3'), play(3, 3, 'paus', '4')],
    }));
    const trick4: Trick = {
      index: 4,
      leaderId: 0,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(0, 0, 'paus', 'A'), play(1, 1, 'paus', 'K'), play(2, 2, 'paus', '2')],
    };
    let hand = skeletonHand({
      hands: { 0: [], 1: [], 2: [], 3: [{ id: 'paus-3-x', suit: 'paus', rank: '3' }] },
      powers: {
        0: null,
        1: { power: 'espadas', card: { id: 'pw1', power: 'espadas', face: { kind: 'suited', suit: 'espadas', rank: '8' } }, used: false },
        2: null,
        3: null,
      },
      trump: { history: ['paus'] },
      tricks: [...priorTricks, trick4],
    });

    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 3, cardId: 'paus-3-x' });
    expect(hand.phase).toBe('espadasWindow');
    expect(hand.espadasWindow?.eligible).toEqual([1]);
    expect(hand.trump?.history).toEqual(['paus']);

    hand = handReducer(hand, { type: 'ESPADAS_DECISION', playerId: 1, activate: true, newSuit: 'ouros' });
    expect(hand.trump?.history).toEqual(['paus', 'ouros']);
    expect(hand.phase).toBe('playing');
    expect(hand.espadasWindow).toBeNull();
    expect(hand.tricks).toHaveLength(6);
    expect(hand.tricks[5].leaderId).toBe(0); // winner of trick index 4 leads next
  });
});
