import { GameMode, Rank, STRENGTH_ORDER } from './types';

const STRENGTH_INDEX: Record<Rank, number> = STRENGTH_ORDER.reduce(
  (acc, rank, i) => ({ ...acc, [rank]: i }),
  {} as Record<Rank, number>
);

export function strengthIndex(rank: Rank): number {
  return STRENGTH_INDEX[rank];
}

/** The strength a Paus-power activation shifts a card to: +3 positions (Normal) or -3
 * (Invertida) — deliberately NOT clamped to the existing 10 ranks. Only the edge ranks whose
 * shift would land past the strongest (or weakest) existing rank actually go out of range;
 * every other rank's shift stays within it. That's the whole point of the power at the
 * boundary: a boosted card can end up genuinely stronger (or weaker) than a real Ace (or 2),
 * not merely tied with one — there's just no card face to show for "beyond Ace"/"below 2", so
 * display code should still cap at 'A'/'2' via {@link shiftedRank} while comparisons use this
 * raw number. */
export function shiftedStrength(rank: Rank, mode: GameMode): number {
  const delta = mode === 'normal' ? 3 : -3;
  return STRENGTH_INDEX[rank] + delta;
}

/** The *display* rank a Paus-power activation shows: same shift as {@link shiftedStrength}, but
 * clamped to a real card face since there's no rank above 'A' or below '2' to draw. */
export function shiftedRank(rank: Rank, mode: GameMode): Rank {
  const clamped = Math.max(0, Math.min(STRENGTH_ORDER.length - 1, shiftedStrength(rank, mode)));
  return STRENGTH_ORDER[clamped];
}

export function isStronger(a: Rank, b: Rank): boolean {
  return STRENGTH_INDEX[a] > STRENGTH_INDEX[b];
}
