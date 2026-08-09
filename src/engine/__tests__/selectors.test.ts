import { strengthIndex } from '../ranking';
import { legalCardIdsWithoutPower } from '../selectors';
import { HandState, PlayedCard, PlayingCard, Trick } from '../types';

function card(id: string, suit: PlayingCard['suit'], rank: PlayingCard['rank']): PlayingCard {
  return { id, suit, rank };
}

function play(playerId: 0 | 1 | 2 | 3, playIndex: number, c: PlayingCard, effectiveSuit = c.suit): PlayedCard {
  return {
    playerId,
    card: c,
    playIndex,
    effectiveSuit,
    effectiveRank: c.rank,
    effectiveStrength: strengthIndex(c.rank),
    modifiedSuit: effectiveSuit !== c.suit,
    modifiedRank: false,
    ourosActivated: effectiveSuit !== c.suit,
  };
}

function inProgressTrick(index: number, leaderId: 0 | 1 | 2 | 3): Trick {
  return { index, leaderId, ledSuit: null, plays: [], winnerId: null };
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
    trumpLog: [],
    exchangeSubmissions: {},
    result: null,
    ...overrides,
  };
}

describe('legalCardIdsWithoutPower — leading with trump', () => {
  it('allows leading trump from the very first trick, alongside any other card', () => {
    const hand = skeletonHand({
      hands: { 0: [card('espadas-a', 'espadas', 'A'), card('paus-2', 'paus', '2'), card('ouros-3', 'ouros', '3')], 1: [], 2: [], 3: [] },
      tricks: [inProgressTrick(0, 0)],
    });
    const legal = legalCardIdsWithoutPower(hand, 0);
    expect(legal.sort()).toEqual(['espadas-a', 'ouros-3', 'paus-2'].sort());
  });

  it('does not restrict following suit mid-trick', () => {
    const hand = skeletonHand({
      hands: { 0: [card('espadas-a', 'espadas', 'A'), card('paus-2', 'paus', '2')], 1: [], 2: [], 3: [] },
      tricks: [{ index: 0, leaderId: 1, ledSuit: 'paus', winnerId: null, plays: [play(1, 0, card('paus-7', 'paus', '7'))] }],
    });
    // Player 0 has a paus card and must follow suit.
    const legal = legalCardIdsWithoutPower(hand, 0);
    expect(legal).toEqual(['paus-2']);
  });
});
