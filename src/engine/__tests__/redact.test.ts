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

  it('never reveals another seat\'s power type, only whether it has been used', () => {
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
});
