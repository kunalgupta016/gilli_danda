import {
  DANDA_LENGTH_M,
  type GameMode,
  type PlayerStats,
  type RulesetId,
  type ShotResult,
} from '../types/game';
import { TARGET_ZONES } from './VillageEnvironment';

export function createInitialPlayers(
  mode: GameMode,
  ruleset: RulesetId,
  difficulty: 'easy' | 'medium' | 'hard' = 'medium'
): [PlayerStats, PlayerStats] {
  const maxOuts = ruleset === 'classic-kutti' ? 3 : ruleset === 'quick-three' ? 3 : 5;
  const aiName =
    difficulty === 'easy'
      ? 'Chhotu (Easy)'
      : difficulty === 'hard'
        ? 'Sarpanch (Hard)'
        : 'Raju (Medium)';
  const p2Name =
    mode === 'local-2p'
      ? 'Player 2'
      : mode === 'practice'
        ? 'Fielder'
        : aiName;

  return [
    {
      name: mode === 'local-2p' ? 'Player 1' : 'You',
      score: 0,
      bestDistanceM: 0,
      totalDistanceM: 0,
      attemptsUsed: 0,
      outs: 0,
      maxOuts,
      catchesMade: 0,
    },
    {
      name: p2Name,
      score: 0,
      bestDistanceM: 0,
      totalDistanceM: 0,
      attemptsUsed: 0,
      outs: 0,
      maxOuts,
      catchesMade: 0,
    },
  ];
}

export function getMaxRounds(ruleset: RulesetId): number {
  if (ruleset === 'distance-duel') return 5;
  if (ruleset === 'quick-three') return 3;
  return 6;
}

export function evaluateShot(
  outcome: ShotResult['outcome'],
  distanceM: number,
  landingX: number,
  landingZ: number,
  timingQuality: ShotResult['timingQuality'],
  ruleset: RulesetId,
  comboStreak = 0
): ShotResult {
  const dandas = Math.floor(distanceM / DANDA_LENGTH_M);

  if (outcome === 'caught-out') {
    return {
      outcome,
      distanceM: 0,
      dandas: 0,
      pointsAwarded: 0,
      zoneBonusLabel: null,
      timingQuality,
      message: 'CAUGHT OUT! Fielder snatched it out of the air!',
    };
  }

  if (outcome === 'missed-strike') {
    return {
      outcome,
      distanceM: 0,
      dandas: 0,
      pointsAwarded: 0,
      zoneBonusLabel: null,
      timingQuality: 'miss',
      message: 'Missed the strike! Gilli fell back to the dust.',
    };
  }

  if (outcome === 'foul-pit' || distanceM < 1.2) {
    return {
      outcome: 'foul-pit',
      distanceM,
      dandas,
      pointsAwarded: 0,
      zoneBonusLabel: null,
      timingQuality,
      message: 'Short tap inside the circle — no distance scored.',
    };
  }

  let points = dandas;
  let zoneBonusLabel: string | null = null;

  // Check if Gilli landed inside one of the painted Chuna Target Zones
  for (const z of TARGET_ZONES) {
    if (Math.hypot(landingX - z.x, landingZ - z.z) <= z.radius) {
      points = Math.round(points * z.multiplier) + z.bonusPoints;
      zoneBonusLabel = `${z.label} (+${z.bonusPoints})`;
      break;
    }
  }

  if (ruleset === 'classic-kutti' && distanceM >= 25) {
    points += 10;
  }
  if (timingQuality === 'perfect') {
    points += 5;
  }
  if (comboStreak >= 2) {
    points = Math.round(points * (1 + Math.min(0.5, (comboStreak - 1) * 0.25)));
  }

  const label =
    timingQuality === 'perfect'
      ? `TOOFANI HIT! ${distanceM.toFixed(1)}m (${dandas} Dandas)!`
      : timingQuality === 'good'
        ? `Solid shot: ${distanceM.toFixed(1)}m (${dandas} Dandas)`
        : `Glancing hit: ${distanceM.toFixed(1)}m (${dandas} Dandas)`;

  return {
    outcome: 'hit',
    distanceM,
    dandas,
    pointsAwarded: points,
    zoneBonusLabel,
    timingQuality,
    message: label,
  };
}

export function resolveWinner(
  players: [PlayerStats, PlayerStats],
  ruleset: RulesetId
): 0 | 1 | 'draw' {
  if (ruleset === 'distance-duel') {
    if (Math.abs(players[0].totalDistanceM - players[1].totalDistanceM) < 0.1) return 'draw';
    return players[0].totalDistanceM > players[1].totalDistanceM ? 0 : 1;
  }
  if (players[0].score === players[1].score) {
    if (Math.abs(players[0].bestDistanceM - players[1].bestDistanceM) < 0.1) return 'draw';
    return players[0].bestDistanceM > players[1].bestDistanceM ? 0 : 1;
  }
  return players[0].score > players[1].score ? 0 : 1;
}
