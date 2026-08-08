import { buildMainDeck, buildPowerDeck } from '../deck';

describe('deck', () => {
  it('main deck has 40 unique cards, 10 per suit', () => {
    const deck = buildMainDeck();
    expect(deck).toHaveLength(40);
    expect(new Set(deck.map((c) => c.id)).size).toBe(40);
    const bySuit = deck.filter((c) => c.suit === 'paus');
    expect(bySuit).toHaveLength(10);
  });

  it('power deck has 8 suited cards + 1 joker, none overlapping the main deck', () => {
    const powerDeck = buildPowerDeck();
    expect(powerDeck).toHaveLength(9);
    const jokers = powerDeck.filter((c) => c.face.kind === 'joker');
    expect(jokers).toHaveLength(1);
    const suited = powerDeck.filter((c) => c.face.kind === 'suited');
    expect(suited).toHaveLength(8);
    for (const suit of ['paus', 'ouros', 'copas', 'espadas'] as const) {
      expect(suited.filter((c) => c.power === suit)).toHaveLength(2);
    }
  });
});
