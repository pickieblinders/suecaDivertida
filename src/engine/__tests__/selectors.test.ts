import { strengthIndex } from '../ranking';
import { legalCardIdsWithoutPower, trumpHasBeenCut } from '../selectors';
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

function resolvedTrick(index: number, ledSuit: PlayingCard['suit'], plays: PlayedCard[]): Trick {
  return { index, leaderId: plays[0].playerId, ledSuit, plays, winnerId: plays[0].playerId };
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

describe('trumpHasBeenCut', () => {
  it('is false when no trump card has ever been played', () => {
    const hand = skeletonHand({
      tricks: [resolvedTrick(0, 'paus', [play(0, 0, card('paus-a', 'paus', 'A')), play(1, 1, card('paus-k', 'paus', 'K')), play(2, 2, card('paus-q', 'paus', 'Q')), play(3, 3, card('paus-j', 'paus', 'J'))])],
    });
    expect(trumpHasBeenCut(hand)).toBe(false);
  });

  it('is false when trump was simply led (not a cut)', () => {
    const hand = skeletonHand({
      tricks: [resolvedTrick(0, 'espadas', [play(0, 0, card('espadas-a', 'espadas', 'A')), play(1, 1, card('espadas-k', 'espadas', 'K')), play(2, 2, card('espadas-q', 'espadas', 'Q')), play(3, 3, card('espadas-j', 'espadas', 'J'))])],
    });
    expect(trumpHasBeenCut(hand)).toBe(false);
  });

  it('is true once someone trumps in on a different led suit', () => {
    const hand = skeletonHand({
      tricks: [resolvedTrick(0, 'paus', [play(0, 0, card('paus-2', 'paus', '2')), play(1, 1, card('espadas-3', 'espadas', '3')), play(2, 2, card('paus-4', 'paus', '4')), play(3, 3, card('paus-5', 'paus', '5'))])],
    });
    expect(trumpHasBeenCut(hand)).toBe(true);
  });
});

describe('legalCardIdsWithoutPower — leading with trump', () => {
  it('excludes trump-suited cards when leading and trump has not been cut, if a non-trump card exists', () => {
    const hand = skeletonHand({
      hands: { 0: [card('espadas-a', 'espadas', 'A'), card('paus-2', 'paus', '2'), card('ouros-3', 'ouros', '3')], 1: [], 2: [], 3: [] },
      tricks: [inProgressTrick(0, 0)],
    });
    const legal = legalCardIdsWithoutPower(hand, 0);
    expect(legal).toEqual(['paus-2', 'ouros-3']);
  });

  it('allows leading trump when it is the only suit left in hand', () => {
    const hand = skeletonHand({
      hands: { 0: [card('espadas-a', 'espadas', 'A'), card('espadas-2', 'espadas', '2')], 1: [], 2: [], 3: [] },
      tricks: [inProgressTrick(0, 0)],
    });
    const legal = legalCardIdsWithoutPower(hand, 0);
    expect(legal.sort()).toEqual(['espadas-2', 'espadas-a'].sort());
  });

  it('allows leading trump once trump has already been cut earlier in the hand', () => {
    const hand = skeletonHand({
      hands: { 0: [card('espadas-a', 'espadas', 'A'), card('paus-2', 'paus', '2')], 1: [], 2: [], 3: [] },
      tricks: [
        resolvedTrick(0, 'paus', [play(0, 0, card('paus-3', 'paus', '3')), play(1, 1, card('espadas-4', 'espadas', '4')), play(2, 2, card('paus-5', 'paus', '5')), play(3, 3, card('paus-6', 'paus', '6'))]),
        inProgressTrick(1, 0),
      ],
    });
    const legal = legalCardIdsWithoutPower(hand, 0);
    expect(legal.sort()).toEqual(['espadas-a', 'paus-2'].sort());
  });

  it('does not restrict following suit mid-trick (only affects leading)', () => {
    const hand = skeletonHand({
      hands: { 0: [card('espadas-a', 'espadas', 'A'), card('paus-2', 'paus', '2')], 1: [], 2: [], 3: [] },
      tricks: [{ index: 0, leaderId: 1, ledSuit: 'paus', winnerId: null, plays: [play(1, 0, card('paus-7', 'paus', '7'))] }],
    });
    // Player 0 has a paus card and must follow suit — trump restriction is irrelevant here.
    const legal = legalCardIdsWithoutPower(hand, 0);
    expect(legal).toEqual(['paus-2']);
  });
});
