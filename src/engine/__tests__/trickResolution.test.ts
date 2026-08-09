import { strengthIndex } from '../ranking';
import { resolveTrickWinner } from '../trickResolution';
import { PlayedCard, PlayingCard, Suit, TrumpState } from '../types';

function card(suit: Suit, rank: PlayingCard['rank']): PlayingCard {
  return { id: `${suit}-${rank}`, suit, rank };
}

function play(
  playerId: 0 | 1 | 2 | 3,
  playIndex: number,
  c: PlayingCard,
  overrides: Partial<PlayedCard> = {}
): PlayedCard {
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
    ...overrides,
  };
}

describe('resolveTrickWinner', () => {
  it('highest card of the led suit wins when nobody trumps', () => {
    const trump: TrumpState = { history: ['espadas'] };
    const plays = [
      play(0, 0, card('paus', 'Q')),
      play(1, 1, card('paus', 'A')),
      play(2, 2, card('paus', '7')),
      play(3, 3, card('paus', 'K')),
    ];
    expect(resolveTrickWinner(plays, 'paus', trump)).toBe(1); // Ace is strongest
  });

  it('a trump card beats any non-trump card regardless of rank', () => {
    const trump: TrumpState = { history: ['copas'] };
    const plays = [
      play(0, 0, card('paus', 'A')),
      play(1, 1, card('copas', '2')),
      play(2, 2, card('paus', '7')),
      play(3, 3, card('paus', 'K')),
    ];
    expect(resolveTrickWinner(plays, 'paus', trump)).toBe(1);
  });

  it('the original secret trump beats a later Espadas-declared trump outright, regardless of strength', () => {
    const trump: TrumpState = { history: ['copas', 'paus'] }; // copas is the original; paus declared later via Espadas
    const plays = [
      play(0, 0, card('copas', '2')), // weakest possible card, but the original trump suit
      play(1, 1, card('paus', 'A')), // highest possible card, but a later Espadas-declared suit
      play(2, 2, card('espadas', '7')),
      play(3, 3, card('ouros', 'K')),
    ];
    expect(resolveTrickWinner(plays, 'copas', trump)).toBe(0);
  });

  it('when neither clashing trump suit is the original (multiple Espadas activations), the one played later wins regardless of strength', () => {
    // copas is the original trump but nobody plays it here, so it can't overshadow the clash —
    // paus and espadas were both declared later via Espadas, so neither is "original".
    const trump: TrumpState = { history: ['copas', 'paus', 'espadas'] };
    const plays = [
      play(0, 0, card('ouros', 'K')), // follows the led suit, not trump-relevant
      play(1, 1, card('paus', 'A')), // highest possible card, but played before the espadas cut
      play(2, 2, card('espadas', '2')), // weakest possible card, but played after — and neither suit is original
      play(3, 3, card('ouros', '2')),
    ];
    expect(resolveTrickWinner(plays, 'ouros', trump)).toBe(2);
  });

  it('an unmodified card beats a power-modified card on an exact strength tie', () => {
    const trump: TrumpState = { history: ['espadas'] };
    const plays = [
      // Paus power boosted this '5' up to effective '7' strength.
      play(0, 0, card('paus', '5'), { effectiveRank: '7', effectiveStrength: strengthIndex('7'), modifiedRank: true }),
      play(1, 1, card('paus', '7')), // original 7, same effective strength, not modified
      play(2, 2, card('paus', '2')),
      play(3, 3, card('paus', '3')),
    ];
    expect(resolveTrickWinner(plays, 'paus', trump)).toBe(1);
  });

  it('when both tied cards are modified, the one played later wins', () => {
    const trump: TrumpState = { history: ['espadas'] };
    const plays = [
      play(0, 0, card('paus', '5'), { effectiveRank: '7', effectiveStrength: strengthIndex('7'), modifiedRank: true }),
      play(1, 1, card('paus', 'Q'), { effectiveRank: '7', effectiveStrength: strengthIndex('7'), modifiedRank: true }),
      play(2, 2, card('paus', '2')),
      play(3, 3, card('paus', '3')),
    ];
    expect(resolveTrickWinner(plays, 'paus', trump)).toBe(1); // played after index 0
  });

  it('a Paus boost that pushes past the top of the scale (7 or A) beats a real Ace outright, not just ties it', () => {
    const trump: TrumpState = { history: ['espadas'] };
    const plays = [
      play(0, 0, card('paus', 'A')), // original, unmodified Ace
      // A Paus boost that overflows past 'A' strength — genuinely stronger, not a tie.
      play(1, 1, card('paus', '7'), { effectiveRank: 'A', effectiveStrength: strengthIndex('A') + 2, modifiedRank: true }),
      play(2, 2, card('paus', '2')),
      play(3, 3, card('paus', '3')),
    ];
    expect(resolveTrickWinner(plays, 'paus', trump)).toBe(1);
  });

  it("Ouros can turn an off-suit card into the led suit", () => {
    const trump: TrumpState = { history: ['copas'] };
    const plays = [
      play(0, 0, card('paus', 'K')),
      // Actually holds copas but Ouros-declared as paus to follow suit weakly.
      play(1, 1, card('copas', '2'), { effectiveSuit: 'paus', modifiedSuit: true, ourosActivated: true }),
      play(2, 2, card('espadas', '3')),
      play(3, 3, card('ouros', '4')),
    ];
    expect(resolveTrickWinner(plays, 'paus', trump)).toBe(0); // K still beats the disguised 2
  });
});
