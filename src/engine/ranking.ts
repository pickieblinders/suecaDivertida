import { GameMode, Rank, STRENGTH_ORDER } from './types';

const STRENGTH_INDEX: Record<Rank, number> = STRENGTH_ORDER.reduce(
  (acc, rank, i) => ({ ...acc, [rank]: i }),
  {} as Record<Rank, number>
);

export function strengthIndex(rank: Rank): number {
  return STRENGTH_INDEX[rank];
}

/** Rank a Paus-power activation shifts a card to: +2 positions (Normal) or -2 (Invertida), clamped. */
export function shiftedRank(rank: Rank, mode: GameMode): Rank {
  const delta = mode === 'normal' ? 2 : -2;
  const idx = STRENGTH_INDEX[rank];
  const clamped = Math.max(0, Math.min(STRENGTH_ORDER.length - 1, idx + delta));
  return STRENGTH_ORDER[clamped];
}

export function isStronger(a: Rank, b: Rank): boolean {
  return STRENGTH_INDEX[a] > STRENGTH_INDEX[b];
}
