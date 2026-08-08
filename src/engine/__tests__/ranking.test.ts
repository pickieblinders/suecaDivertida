import { isStronger, shiftedRank, strengthIndex } from '../ranking';

describe('ranking', () => {
  it('orders strength weakest to strongest as 2..6,J,Q,K,7,A', () => {
    expect(isStronger('A', '7')).toBe(true);
    expect(isStronger('7', 'K')).toBe(true);
    expect(isStronger('K', 'Q')).toBe(true);
    expect(isStronger('Q', 'J')).toBe(true);
    expect(isStronger('J', '6')).toBe(true);
    expect(isStronger('6', '2')).toBe(true);
  });

  it('Paus power shifts +2 positions in Normal mode', () => {
    expect(shiftedRank('4', 'normal')).toBe('6'); // 4->5->6
    expect(shiftedRank('Q', 'normal')).toBe('7'); // Q->K->7
  });

  it('Paus power shifts -2 positions in Invertida mode', () => {
    expect(shiftedRank('K', 'invertida')).toBe('J'); // K->Q->J
  });

  it('clamps at the strength boundaries instead of wrapping', () => {
    expect(shiftedRank('A', 'normal')).toBe('A'); // already strongest
    expect(shiftedRank('2', 'invertida')).toBe('2'); // already weakest
    expect(strengthIndex('A')).toBe(9);
    expect(strengthIndex('2')).toBe(0);
  });
});
