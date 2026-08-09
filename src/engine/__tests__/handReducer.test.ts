import { handReducer } from '../handReducer';
import { dealHand } from '../handSetup';
import { strengthIndex } from '../ranking';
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

function play(playerId: PlayerId, playIndex: number, suit: PlayedCard['card']['suit'], rank: PlayedCard['card']['rank']): PlayedCard {
  return {
    playerId,
    card: { id: `${suit}-${rank}-${playerId}`, suit, rank },
    playIndex,
    effectiveSuit: suit,
    effectiveRank: rank,
    effectiveStrength: strengthIndex(rank),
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
    trumpLog: [],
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
      plays: [play(0, 0, 'paus', 'J'), play(1, 1, 'paus', 'K'), play(2, 2, 'paus', '2')],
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
    // J (+2 positions) becomes '7', which now beats K -> player 0 wins instead of player 1.
    expect(hand.tricks[0].winnerId).toBe(0);
    expect(hand.cemeteries[0]).toHaveLength(4);
    expect(hand.powers[0]?.used).toBe(true);
  });

  it('never opens the window for a holder whose boost could not possibly change the winning team (already losing by too much)', () => {
    const trick: Trick = {
      index: 0,
      leaderId: 0,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(0, 0, 'paus', 'A'), play(1, 1, 'paus', '3'), play(2, 2, 'paus', '4')],
    };
    let hand = skeletonHand({
      hands: { 0: [], 1: [], 2: [], 3: [{ id: 'paus-2-3', suit: 'paus', rank: '2' }] },
      powers: {
        0: null,
        1: null,
        2: null,
        3: { power: 'paus', card: { id: 'pw3', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
      },
      tricks: [trick],
    });

    // Boosting '2' by 2 positions (normal mode) only reaches '4' — still far below player 0's 'A'.
    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 3, cardId: 'paus-2-3' });
    expect(hand.phase).toBe('playing');
    expect(hand.pausWindow).toBeNull();
    expect(hand.powers[3]?.used).toBe(false);
    expect(hand.tricks[0].winnerId).toBe(0);
    expect(hand.tricks).toHaveLength(2);
  });

  it('never opens the window when a boost would only swap the winner within the same team, not change which team wins', () => {
    const trick: Trick = {
      index: 0,
      leaderId: 1,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(1, 0, 'paus', '3'), play(2, 1, 'paus', '4'), play(3, 2, 'paus', '2')],
    };
    let hand = skeletonHand({
      hands: { 0: [{ id: 'paus-5-0', suit: 'paus', rank: '5' }], 1: [], 2: [], 3: [] },
      powers: {
        0: null,
        1: null,
        2: { power: 'paus', card: { id: 'pw2', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        3: null,
      },
      tricks: [trick],
    });

    // Player 0 (team 0) currently wins with '5'. Player 2 (also team 0) holds Paus and would
    // overtake with a boosted '4' -> '6', but that keeps the trick with the same team either way.
    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 0, cardId: 'paus-5-0' });
    expect(hand.phase).toBe('playing');
    expect(hand.pausWindow).toBeNull();
    expect(hand.powers[2]?.used).toBe(false);
    expect(hand.tricks[0].winnerId).toBe(0);
  });

  it('opens the window when boosting a 7 or Ace would push past the top of the scale and genuinely beat a real Ace', () => {
    const trick: Trick = {
      index: 0,
      leaderId: 1,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(1, 0, 'paus', 'A'), play(2, 1, 'paus', '3'), play(3, 2, 'paus', '4')],
    };
    let hand = skeletonHand({
      hands: { 0: [{ id: 'paus-7-0', suit: 'paus', rank: '7' }], 1: [], 2: [], 3: [] },
      powers: {
        0: { power: 'paus', card: { id: 'pw0', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        1: null,
        2: null,
        3: null,
      },
      tricks: [trick],
    });

    // A boosted 7 (+3 positions, normal mode) is one of the three ranks (K, 7 and A) whose boost
    // overflows past 'A' strength instead of clamping to it — it genuinely beats a real Ace, so
    // the window should open, and activating it should flip the trick to player 0.
    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 0, cardId: 'paus-7-0' });
    expect(hand.phase).toBe('pausWindow');
    expect(hand.pausWindow?.eligible).toEqual([0]);

    hand = handReducer(hand, { type: 'ACTIVATE_PAUS', playerId: 0 });
    expect(hand.phase).toBe('playing');
    expect(hand.tricks[0].winnerId).toBe(0);
  });

  it('a boosted King also overflows past Ace strength and beats a real Ace outright', () => {
    const trick: Trick = {
      index: 0,
      leaderId: 1,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(1, 0, 'paus', 'A'), play(2, 1, 'paus', '3'), play(3, 2, 'paus', '4')],
    };
    let hand = skeletonHand({
      hands: { 0: [{ id: 'paus-K-0', suit: 'paus', rank: 'K' }], 1: [], 2: [], 3: [] },
      powers: {
        0: { power: 'paus', card: { id: 'pw0', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        1: null,
        2: null,
        3: null,
      },
      tricks: [trick],
    });

    // A boosted King (+3 positions, normal mode) now overflows past 'A' strength by one step —
    // it genuinely beats a real Ace, so the window should open and flip the trick to player 0.
    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 0, cardId: 'paus-K-0' });
    expect(hand.phase).toBe('pausWindow');
    expect(hand.pausWindow?.eligible).toEqual([0]);

    hand = handReducer(hand, { type: 'ACTIVATE_PAUS', playerId: 0 });
    expect(hand.phase).toBe('playing');
    expect(hand.tricks[0].winnerId).toBe(0);
  });

  it('still never opens the window on a genuine tie — boosting a Jack only reaches Ace strength exactly, not past it', () => {
    const trick: Trick = {
      index: 0,
      leaderId: 1,
      ledSuit: 'paus',
      winnerId: null,
      plays: [play(1, 0, 'paus', 'A'), play(2, 1, 'paus', '3'), play(3, 2, 'paus', '4')],
    };
    let hand = skeletonHand({
      hands: { 0: [{ id: 'paus-J-0', suit: 'paus', rank: 'J' }], 1: [], 2: [], 3: [] },
      powers: {
        0: { power: 'paus', card: { id: 'pw0', power: 'paus', face: { kind: 'suited', suit: 'paus', rank: '8' } }, used: false },
        1: null,
        2: null,
        3: null,
      },
      tricks: [trick],
    });

    // A boosted Jack (+3 positions) lands exactly on 'A' strength — unlike K, 7 and A, it
    // doesn't overflow past it. On that exact tie the original (unmodified) Ace still wins, so
    // the boost can never flip the trick and the window should never even open.
    hand = handReducer(hand, { type: 'PLAY_CARD', playerId: 0, cardId: 'paus-J-0' });
    expect(hand.phase).toBe('playing');
    expect(hand.pausWindow).toBeNull();
    expect(hand.powers[0]?.used).toBe(false);
    expect(hand.tricks[0].winnerId).toBe(1);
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

describe('handReducer: Copas power', () => {
  // Player 0 is 4th to act on a `copas`-led trick and holds exactly one heart (their only
  // legal follow). Reported bug: giving that heart away via Copas left the player with no
  // legal card at all client-side, because legality was still checked against the pre-swap
  // hand. The played card must be legal against the hand AFTER the give/take swap.
  function copasSetupHand(): HandState {
    const trick: Trick = {
      index: 0,
      leaderId: 1,
      ledSuit: 'copas',
      winnerId: null,
      plays: [play(1, 0, 'copas', 'A'), play(2, 1, 'copas', '2'), play(3, 2, 'copas', '3')],
    };
    return skeletonHand({
      hands: {
        0: [
          { id: 'copas-Q-0', suit: 'copas', rank: 'Q' },
          { id: 'paus-2-0', suit: 'paus', rank: '2' },
          { id: 'ouros-3-0', suit: 'ouros', rank: '3' },
        ],
        1: [],
        2: [],
        3: [],
      },
      powers: {
        0: { power: 'copas', card: { id: 'pw0', power: 'copas', face: { kind: 'suited', suit: 'copas', rank: '8' } }, used: false },
        1: null,
        2: null,
        3: null,
      },
      cemeteries: [[{ id: 'paus-A-cem', suit: 'paus', rank: 'A' }], []],
      tricks: [trick],
    });
  }

  it('lets the player play a card that only becomes legal after the Copas swap (e.g. reclaiming void of the led suit)', () => {
    let hand = copasSetupHand();
    hand = handReducer(hand, {
      type: 'PLAY_CARD',
      playerId: 0,
      cardId: 'paus-A-cem',
      power: { type: 'copas', giveCardId: 'copas-Q-0', takeCardId: 'paus-A-cem' },
    });

    expect(hand.hands[0].map((c) => c.id).sort()).toEqual(['ouros-3-0', 'paus-2-0']);
    expect(hand.cemeteries[0]).toEqual([{ id: 'copas-Q-0', suit: 'copas', rank: 'Q' }]);
    expect(hand.powers[0]?.used).toBe(true);
    expect(hand.tricks[0].plays[3]).toMatchObject({ playerId: 0, card: { id: 'paus-A-cem' } });
  });

  it('still enforces follow-suit against the post-swap hand (rejects an off-suit play when a heart remains after the swap)', () => {
    const hand = copasSetupHand();
    // Give/take a non-heart card: player 0 still holds copas-Q afterwards and must play it.
    expect(() =>
      handReducer(hand, {
        type: 'PLAY_CARD',
        playerId: 0,
        cardId: 'ouros-3-0',
        power: { type: 'copas', giveCardId: 'paus-2-0', takeCardId: 'paus-A-cem' },
      })
    ).toThrow(/follow suit/i);
  });
});
