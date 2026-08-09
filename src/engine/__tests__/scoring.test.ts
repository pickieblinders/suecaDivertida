import { computeHandResult, computeNonUseBonuses, determineWinType, handNeedsTieBreak } from '../scoring';
import { HandState, PlayerId, PlayingCard, Trick } from '../types';

function card(id: string, rank: PlayingCard['rank']): PlayingCard {
  return { id, suit: 'paus', rank };
}

function trickWonBy(index: number, winnerId: PlayerId): Trick {
  return { index, leaderId: winnerId, ledSuit: 'paus', winnerId, plays: [] };
}

function baseHand(overrides: Partial<HandState>): HandState {
  return {
    handNumber: 1,
    dealerId: 0,
    phase: 'handScoring',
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

describe('determineWinType', () => {
  it('Normal: opponents with 55 (not <30) is a simple win', () => {
    const r = determineWinType('normal', [65, 55], [6, 4], null);
    expect(r).toMatchObject({ winningTeam: 0, winBonus: { type: 'simples', matchPoints: 1 } });
  });

  it('Normal: opponents under 30 is a capote', () => {
    const r = determineWinType('normal', [95, 25], [8, 2], null);
    expect(r.winBonus).toEqual({ type: 'capote', matchPoints: 2 });
  });

  it('Normal: opponents at 0 is a bandeira', () => {
    const r = determineWinType('normal', [120, 0], [10, 0], null);
    expect(r.winBonus).toEqual({ type: 'bandeira', matchPoints: 4 });
  });

  it('Normal: exact tie requires a tie-break pick', () => {
    const r = determineWinType('normal', [60, 60], [5, 5], 1);
    expect(r.winningTeam).toBe(1);
    expect(r.wasTieBreak).toBe(true);
  });

  it('Invertida: fewer points wins; under 30 is a capote invertido', () => {
    const r = determineWinType('invertida', [20, 100], [5, 5], null);
    expect(r).toMatchObject({ winningTeam: 0, winBonus: { type: 'capote', matchPoints: 2 } });
  });

  it('Invertida: 0 points AND >=1 trick won is a bandeira invertida', () => {
    const r = determineWinType('invertida', [0, 120], [1, 9], null);
    expect(r.winBonus).toEqual({ type: 'bandeira', matchPoints: 4 });
  });

  it('Invertida: winning every trick is an automatic win even with 120 points', () => {
    const r = determineWinType('invertida', [120, 0], [10, 0], null);
    expect(r).toMatchObject({ winningTeam: 0, winBonus: { type: 'todasVazas', matchPoints: 4 } });
  });
});

describe('computeNonUseBonuses', () => {
  it('grants a bonus only when the power is unused AND the holder won >=1 trick', () => {
    const hand = baseHand({
      powers: {
        0: { power: 'paus', card: { id: 'p1', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        1: { power: 'joker', card: { id: 'p2', power: 'joker', face: { kind: 'joker' } }, used: false },
        2: { power: 'ouros', card: { id: 'p3', power: 'ouros', face: { kind: 'suited', suit: 'ouros', rank: '8' } }, used: true },
        3: { power: 'copas', card: { id: 'p4', power: 'copas', face: { kind: 'suited', suit: 'copas', rank: '8' } }, used: false },
      },
      tricks: [trickWonBy(0, 0)], // only player 0 has ever won a trick
    });
    const bonuses = computeNonUseBonuses(hand);
    expect(bonuses).toEqual([{ playerId: 0, power: 'paus', bonus: 5 }]);
  });
});

describe('non-use bonus sign depends on mode', () => {
  function handWithBonus(mode: 'normal' | 'invertida'): HandState {
    return baseHand({
      mode,
      powers: {
        0: { power: 'paus', card: { id: 'p1', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        1: null,
        2: null,
        3: null,
      },
      cemeteries: [[card('a', 'K')], []], // team 0: 4 card points, team 1: 0
      tricks: [trickWonBy(0, 0)],
    });
  }

  it('Normal: an unused power adds its bonus to the final score', () => {
    const result = computeHandResult(handWithBonus('normal'), null);
    expect(result.cardPoints).toEqual([4, 0]);
    expect(result.teamPoints).toEqual([9, 0]); // 4 + 5
  });

  it('Invertida: an unused power subtracts its bonus from the final score, since lower wins', () => {
    const result = computeHandResult(handWithBonus('invertida'), null);
    expect(result.cardPoints).toEqual([4, 0]);
    expect(result.teamPoints).toEqual([-1, 0]); // 4 - 5
  });
});

describe('handNeedsTieBreak / computeHandResult', () => {
  it('detects an exact final-points tie and lets a tie-break resolve it', () => {
    const hand2 = baseHand({
      mode: 'normal',
      cemeteries: [
        [card('a', 'A'), card('b', 'K'), card('c', 'Q'), card('d', 'J')], // 11+4+3+2=20
        [card('e', 'A'), card('f', 'K'), card('g', 'Q'), card('h', 'J')], // 20
      ],
      tricks: [trickWonBy(0, 0), trickWonBy(1, 1)],
    });
    expect(handNeedsTieBreak(hand2)).toBe(true);
    const result = computeHandResult(hand2, 1);
    expect(result.wasTieBreak).toBe(true);
    expect(result.winningTeam).toBe(1);
  });

  it('does not need a tie-break when Invertida is decided by a full sweep despite equal points being impossible anyway', () => {
    const hand = baseHand({
      mode: 'invertida',
      cemeteries: [[card('a', 'A')], []],
      tricks: Array.from({ length: 10 }, (_, i) => trickWonBy(i, 0)),
    });
    expect(handNeedsTieBreak(hand)).toBe(false);
  });
});
