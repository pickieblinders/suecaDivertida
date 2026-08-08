import { MatchAction } from './actions';
import { handReducer } from './handReducer';
import { dealHand } from './handSetup';
import { MatchState, nextPlayer } from './types';

export function createMatch(dealerId: 0 | 1 | 2 | 3, targetPoints: number, seed: number): MatchState {
  return {
    targetPoints,
    matchScore: [0, 0],
    dealerId,
    handNumber: 1,
    hand: dealHand(dealerId, 1, seed),
    matchWinner: null,
    history: [],
  };
}

export function matchReducer(match: MatchState, action: MatchAction): MatchState {
  if (action.type === 'CONTINUE_MATCH') {
    return continueMatch(match, action.seed);
  }
  if (!match.hand) throw new Error('No hand in progress');
  return { ...match, hand: handReducer(match.hand, action) };
}

function continueMatch(match: MatchState, seed: number): MatchState {
  if (!match.hand || match.hand.phase !== 'handOver' || !match.hand.result) {
    throw new Error('Current hand has not finished');
  }
  if (match.matchWinner !== null) throw new Error('Match already over');

  const result = match.hand.result;
  const matchScore: [number, number] = [...match.matchScore];
  matchScore[result.winningTeam] += result.winBonus.matchPoints;
  const history = [...match.history, result];

  if (matchScore[0] >= match.targetPoints || matchScore[1] >= match.targetPoints) {
    return { ...match, matchScore, history, matchWinner: matchScore[0] > matchScore[1] ? 0 : 1 };
  }

  const dealerId = nextPlayer(match.dealerId);
  const handNumber = match.handNumber + 1;
  return {
    ...match,
    matchScore,
    history,
    dealerId,
    handNumber,
    hand: dealHand(dealerId, handNumber, seed),
  };
}
