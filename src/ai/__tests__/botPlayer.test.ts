import { handReducer } from '../../engine/handReducer';
import { dealHand } from '../../engine/handSetup';
import { strengthIndex } from '../../engine/ranking';
import { createRng } from '../../engine/rng';
import { cardPointsTotal } from '../../engine/scoring';
import { whoseTurn } from '../../engine/selectors';
import { HandState, nextPlayer, PLAYER_IDS, PlayedCard, PlayerId, PlayingCard, Trick } from '../../engine/types';
import { chooseBotAction } from '../botPlayer';
import { Difficulty } from '../types';

function card(id: string, suit: PlayingCard['suit'], rank: PlayingCard['rank']): PlayingCard {
  return { id, suit, rank };
}

function play(playerId: PlayerId, playIndex: number, c: PlayingCard): PlayedCard {
  return {
    playerId,
    card: c,
    playIndex,
    effectiveSuit: c.suit,
    effectiveRank: c.rank,
    effectiveStrength: strengthIndex(c.rank),
    modifiedSuit: false,
    modifiedRank: false,
    ourosActivated: false,
  };
}

function resolvedTrick(index: number, ledSuit: PlayingCard['suit'], winnerId: PlayerId, plays: PlayedCard[]): Trick {
  return { index, leaderId: plays[0].playerId, ledSuit, plays, winnerId };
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

function playFullHandWithBots(seed: number, dealerId: PlayerId, difficulty: Difficulty): HandState {
  const rng = createRng(seed * 7919 + 13);
  let hand = dealHand(dealerId, 1, seed);

  hand = handReducer(hand, chooseBotAction(hand, dealerId, difficulty, rng));
  const chooser = nextPlayer(dealerId);
  hand = handReducer(hand, chooseBotAction(hand, chooser, difficulty, rng));

  const remaining = PLAYER_IDS.filter((p) => p !== dealerId && p !== chooser);
  for (const p of remaining) {
    hand = handReducer(hand, chooseBotAction(hand, p, difficulty, rng));
  }

  let guard = 0;
  while (hand.phase !== 'handOver') {
    if (++guard > 2000) throw new Error('runaway loop while bots played out the hand');
    if (hand.phase === 'playing') {
      const turn = whoseTurn(hand)!;
      hand = handReducer(hand, chooseBotAction(hand, turn, difficulty, rng));
    } else if (hand.phase === 'pausWindow') {
      const next = hand.pausWindow!.eligible.find((p) => !hand.pausWindow!.decided.includes(p))!;
      hand = handReducer(hand, chooseBotAction(hand, next, difficulty, rng));
    } else if (hand.phase === 'espadasWindow') {
      const next = hand.espadasWindow!.eligible.find((p) => !hand.espadasWindow!.decided.includes(p))!;
      hand = handReducer(hand, chooseBotAction(hand, next, difficulty, rng));
    } else if (hand.phase === 'handScoring') {
      hand = handReducer(hand, { type: 'RESOLVE_TIE_BREAK', pick: 0 });
    } else {
      throw new Error(`Unexpected phase ${hand.phase}`);
    }
  }
  return hand;
}

describe('chooseBotAction always produces a legal, completable hand', () => {
  const difficulties: Difficulty[] = ['facil', 'medio', 'dificil'];
  for (const difficulty of difficulties) {
    it.each([1, 2, 3, 4, 5, 99])(`plays a full hand at ${difficulty} difficulty (seed %i)`, (seed) => {
      const hand = playFullHandWithBots(seed, 0, difficulty);
      expect(hand.phase).toBe('handOver');
      expect(hand.result).not.toBeNull();
      const totalCards = hand.cemeteries[0].length + hand.cemeteries[1].length;
      expect(totalCards).toBe(40);
      expect(cardPointsTotal(hand.cemeteries[0]) + cardPointsTotal(hand.cemeteries[1])).toBe(120);
    });
  }

  it('works from every starting dealer seat', () => {
    for (const dealerId of PLAYER_IDS) {
      const hand = playFullHandWithBots(11, dealerId, 'dificil');
      expect(hand.phase).toBe('handOver');
    }
  });
});

describe('difficulty calibration regressions', () => {
  it('cuts a valuable trick with trump when void of the led suit in Normal mode, even on facil', () => {
    // Player 0 has no paus at all and holds a lone low trump — the "obvious" beginner play.
    const hand = skeletonHand({
      mode: 'normal',
      hands: {
        0: [card('espadas-2', 'espadas', '2'), card('copas-3', 'copas', '3')],
        1: [],
        2: [],
        3: [],
      },
      tricks: [
        {
          index: 0,
          leaderId: 1,
          ledSuit: 'paus',
          winnerId: null,
          plays: [play(1, 0, card('paus-a', 'paus', 'A')), play(2, 1, card('paus-2', 'paus', '2')), play(3, 2, card('paus-3', 'paus', '3'))],
        },
      ],
    });
    // rng() always returns a value >= any mistakeRate, so the heuristic is never skipped.
    const action = chooseBotAction(hand, 0, 'facil', () => 0.99);
    expect(action).toMatchObject({ type: 'PLAY_CARD', playerId: 0, cardId: 'espadas-2' });
  });

  it('does not chase a full sweep in Invertida after only two lucky tricks (dificil)', () => {
    const hand = skeletonHand({
      mode: 'invertida',
      trump: { history: ['espadas'] },
      hands: {
        0: [card('paus-a', 'paus', 'A'), card('paus-2', 'paus', '2')],
        1: [],
        2: [],
        3: [],
      },
      tricks: [
        resolvedTrick(0, 'copas', 0, [play(0, 0, card('copas-a', 'copas', 'A')), play(1, 1, card('copas-2', 'copas', '2')), play(2, 2, card('copas-3', 'copas', '3')), play(3, 3, card('copas-4', 'copas', '4'))]),
        resolvedTrick(1, 'ouros', 2, [play(2, 0, card('ouros-a', 'ouros', 'A')), play(3, 1, card('ouros-2', 'ouros', '2')), play(0, 2, card('ouros-3', 'ouros', '3')), play(1, 3, card('ouros-4', 'ouros', '4'))]),
        {
          index: 2,
          leaderId: 1,
          ledSuit: 'paus',
          winnerId: null,
          plays: [play(1, 0, card('paus-k', 'paus', 'K')), play(2, 1, card('paus-3', 'paus', '3')), play(3, 2, card('paus-4', 'paus', '4'))],
        },
      ],
    });
    // Player 0's team (0 & 2) won both tricks so far, but that's only 2 — nowhere near enough
    // evidence to justify trying to win instead of ducking. paus-A would win this trick;
    // a correctly-calibrated Invertida bot should duck with paus-2 instead.
    const action = chooseBotAction(hand, 0, 'dificil', () => 0.99);
    expect(action).toMatchObject({ type: 'PLAY_CARD', playerId: 0, cardId: 'paus-2' });
  });
});
