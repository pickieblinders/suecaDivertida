import {
  CARD_POINTS,
  GameMode,
  HandResult,
  HandState,
  PLAYER_IDS,
  PlayerId,
  PlayingCard,
  POWER_NON_USE_BONUS,
  PowerType,
  TeamId,
  teamOf,
  WinBonus,
} from './types';

export function cardPointsTotal(cards: PlayingCard[]): number {
  return cards.reduce((sum, c) => sum + CARD_POINTS[c.rank], 0);
}

export function teamTricksWon(hand: HandState): [number, number] {
  const counts: [number, number] = [0, 0];
  for (const trick of hand.tricks) {
    if (trick.winnerId !== null) counts[teamOf(trick.winnerId)]++;
  }
  return counts;
}

/** A power's non-use bonus only counts if its holder won at least one trick this hand. */
export function computeNonUseBonuses(
  hand: HandState
): { playerId: PlayerId; power: PowerType; bonus: number }[] {
  const tricksWonBy = (id: PlayerId) => hand.tricks.filter((t) => t.winnerId === id).length;
  const bonuses: { playerId: PlayerId; power: PowerType; bonus: number }[] = [];
  for (const player of PLAYER_IDS) {
    const power = hand.powers[player];
    if (!power || power.used) continue;
    if (tricksWonBy(player) < 1) continue;
    bonuses.push({ playerId: player, power: power.power, bonus: POWER_NON_USE_BONUS[power.power] });
  }
  return bonuses;
}

function normalWinBonus(loserPoints: number): WinBonus {
  if (loserPoints === 0) return { type: 'bandeira', matchPoints: 4 };
  if (loserPoints < 30) return { type: 'capote', matchPoints: 2 };
  return { type: 'simples', matchPoints: 1 };
}

function invertidaWinBonus(winnerPoints: number, winnerTricks: number): WinBonus {
  if (winnerPoints === 0 && winnerTricks >= 1) return { type: 'bandeira', matchPoints: 4 };
  if (winnerPoints < 30) return { type: 'capote', matchPoints: 2 };
  return { type: 'simples', matchPoints: 1 };
}

export function determineWinType(
  mode: GameMode,
  finalTeamPoints: [number, number],
  tricksWon: [number, number],
  tieBreakPick: TeamId | null
): { winningTeam: TeamId; winBonus: WinBonus; wasTieBreak: boolean } {
  if (mode === 'invertida') {
    const sweepTeam: TeamId | null = tricksWon[0] === 10 ? 0 : tricksWon[1] === 10 ? 1 : null;
    if (sweepTeam !== null) {
      return { winningTeam: sweepTeam, winBonus: { type: 'todasVazas', matchPoints: 4 }, wasTieBreak: false };
    }
  }

  let winningTeam: TeamId;
  let wasTieBreak = false;
  if (finalTeamPoints[0] === finalTeamPoints[1]) {
    winningTeam = tieBreakPick ?? 0;
    wasTieBreak = true;
  } else if (mode === 'normal') {
    winningTeam = finalTeamPoints[0] > finalTeamPoints[1] ? 0 : 1;
  } else {
    winningTeam = finalTeamPoints[0] < finalTeamPoints[1] ? 0 : 1;
  }

  const loserTeam = (1 - winningTeam) as TeamId;
  const winBonus =
    mode === 'normal'
      ? normalWinBonus(finalTeamPoints[loserTeam])
      : invertidaWinBonus(finalTeamPoints[winningTeam], tricksWon[winningTeam]);

  return { winningTeam, winBonus, wasTieBreak };
}

export function computeFinalPoints(hand: HandState): {
  cardPoints: [number, number];
  finalPoints: [number, number];
  tricksWon: [number, number];
  nonUseBonuses: { playerId: PlayerId; power: PowerType; bonus: number }[];
} {
  const cardPoints: [number, number] = [
    cardPointsTotal(hand.cemeteries[0]),
    cardPointsTotal(hand.cemeteries[1]),
  ];
  const nonUseBonuses = computeNonUseBonuses(hand);
  // In Invertida, fewer points is better, so a "reward" for holding a power unused must lower
  // the team's score instead of raising it — otherwise it would be a penalty, not a bonus.
  const bonusSign = hand.mode === 'invertida' ? -1 : 1;
  const finalPoints: [number, number] = [...cardPoints];
  for (const b of nonUseBonuses) finalPoints[teamOf(b.playerId)] += bonusSign * b.bonus;
  return { cardPoints, finalPoints, tricksWon: teamTricksWon(hand), nonUseBonuses };
}

export function handNeedsTieBreak(hand: HandState): boolean {
  const { finalPoints, tricksWon } = computeFinalPoints(hand);
  if (hand.mode === 'invertida' && (tricksWon[0] === 10 || tricksWon[1] === 10)) return false;
  return finalPoints[0] === finalPoints[1];
}

export function computeHandResult(hand: HandState, tieBreakPick: TeamId | null): HandResult {
  if (!hand.mode) throw new Error('Hand mode not chosen yet');

  const { cardPoints, finalPoints, tricksWon, nonUseBonuses } = computeFinalPoints(hand);
  const { winningTeam, winBonus, wasTieBreak } = determineWinType(hand.mode, finalPoints, tricksWon, tieBreakPick);

  return {
    mode: hand.mode,
    cardPoints,
    teamPoints: finalPoints,
    teamTricksWon: tricksWon,
    nonUseBonuses,
    winningTeam,
    winBonus,
    wasTieBreak,
  };
}
