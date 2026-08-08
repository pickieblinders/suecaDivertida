import { handReducer } from '../../engine/handReducer';
import { dealHand } from '../../engine/handSetup';
import { createRng } from '../../engine/rng';
import { cardPointsTotal } from '../../engine/scoring';
import { whoseTurn } from '../../engine/selectors';
import { HandState, nextPlayer, PLAYER_IDS, PlayerId } from '../../engine/types';
import { chooseBotAction } from '../botPlayer';
import { Difficulty } from '../types';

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
