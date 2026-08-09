import { dealHand } from '../handSetup';
import { redactHandForViewer } from '../redact';

describe('redactHandForViewer', () => {
  it('reveals only the viewer\'s own hand and hides the secret trump from non-dealers', () => {
    const hand = dealHand(0, 1, 123);

    const dealerView = redactHandForViewer(hand, 0);
    expect(dealerView.hands[0]).toEqual(hand.hands[0]);
    expect(typeof dealerView.hands[1]).toBe('number');
    expect(dealerView.hands[1]).toBe(hand.hands[1].length);

    const otherView = redactHandForViewer(hand, 1);
    expect(otherView.hands[1]).toEqual(hand.hands[1]);
    expect(typeof otherView.hands[0]).toBe('number');
  });

  it('hides the trump suit from non-dealers before it is publicly revealed, but not from the dealer', () => {
    let hand = dealHand(0, 1, 7);
    hand = { ...hand, trump: { history: [hand.hands[0][0].suit] }, phase: 'modeChoice' };

    const dealerView = redactHandForViewer(hand, 0);
    expect(dealerView.trump).not.toBeNull();

    const otherView = redactHandForViewer(hand, 1);
    expect(otherView.trump).toBeNull();
  });

  it('reveals trump to everyone once play has started', () => {
    let hand = dealHand(0, 1, 7);
    hand = { ...hand, trump: { history: ['espadas'] }, phase: 'playing' };

    const otherView = redactHandForViewer(hand, 2);
    expect(otherView.trump).toEqual({ history: ['espadas'] });
  });

  it('reveals the exact trump card (not just the suit) to every seat once trump is known, like the face-up card in classic Sueca', () => {
    let hand = dealHand(0, 1, 7);
    hand = {
      ...hand,
      trump: { history: ['espadas'] },
      trumpLog: [{ suit: 'espadas', source: 'secret', playerId: 0, cardId: 'espadas-K', rank: 'K' }],
      phase: 'playing',
    };

    const otherView = redactHandForViewer(hand, 2);
    expect(otherView.trumpLog).toEqual([{ suit: 'espadas', source: 'secret', playerId: 0, cardId: 'espadas-K', rank: 'K' }]);
  });

  it('never reveals another seat\'s power type while it is still unused, only whether it has been used', () => {
    const hand = dealHand(0, 1, 7);
    const withPowers = {
      ...hand,
      powers: {
        0: { power: 'espadas' as const, card: { id: 'x', power: 'espadas' as const, face: { kind: 'suited' as const, suit: 'espadas' as const, rank: '8' as const } }, used: false },
        1: null,
        2: null,
        3: null,
      },
    };
    const otherView = redactHandForViewer(withPowers, 1);
    expect(otherView.powers[0]).toEqual({ used: false });
    expect((otherView.powers[0] as any).power).toBeUndefined();

    const ownView = redactHandForViewer(withPowers, 0);
    expect(ownView.powers[0]).toEqual({ power: 'espadas', used: false });
  });

  it('reveals a power to every seat once it has actually been used, joker included', () => {
    const hand = dealHand(0, 1, 7);
    const withPowers = {
      ...hand,
      powers: {
        0: { power: 'espadas' as const, card: { id: 'x', power: 'espadas' as const, face: { kind: 'suited' as const, suit: 'espadas' as const, rank: '8' as const } }, used: true },
        1: { power: 'joker' as const, card: { id: 'j', power: 'joker' as const, face: { kind: 'joker' as const } }, used: true, usedAs: 'copas' as const },
        2: null,
        3: null,
      },
    };

    const otherView = redactHandForViewer(withPowers, 2);
    expect(otherView.powers[0]).toEqual({ power: 'espadas', used: true });
    expect(otherView.powers[1]).toEqual({ power: 'joker', used: true, usedAs: 'copas' });
  });

  it('never reveals which other seats are eligible for the Paus/Espadas windows, since that would leak who holds the power', () => {
    const hand = dealHand(0, 1, 7);
    const withWindows = {
      ...hand,
      phase: 'pausWindow' as const,
      pausWindow: { trickIndex: 0, eligible: [0, 2] as (0 | 1 | 2 | 3)[], decided: [0] as (0 | 1 | 2 | 3)[] },
      espadasWindow: { eligible: [1, 3] as (0 | 1 | 2 | 3)[], decided: [] as (0 | 1 | 2 | 3)[] },
    };

    const seat2View = redactHandForViewer(withWindows, 2);
    expect(seat2View.pausWindow).toEqual({ trickIndex: 0, eligible: [2], decided: [] });
    expect(seat2View.espadasWindow).toEqual({ eligible: [], decided: [] });

    const seat0View = redactHandForViewer(withWindows, 0);
    expect(seat0View.pausWindow).toEqual({ trickIndex: 0, eligible: [0], decided: [0] });
  });
});
