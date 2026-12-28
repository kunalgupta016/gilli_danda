export type GameMode = 'campaign' | 'practice' | 'vs-ai' | 'local-2p' | 'traditional';

export type RulesetId = 'classic-kutti' | 'distance-duel' | 'quick-three';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'auto';

export type TimeOfDay = 'day' | 'evening' | 'dynamic';

export type DandaStyle = 'sheesham' | 'bamboo' | 'royal';

export type GilliSkin = 'classic' | 'holi' | 'gold';

export type CameraMode = 'follow' | 'broadcast' | 'gilli-cam';

export type TurnPhase =
  | 'menu'
  | 'positioning'
  | 'flicking'
  | 'airborne-flick'
  | 'swinging'
  | 'flight'
  | 'settling'
  | 'turn-result'
  | 'match-over';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  timeOfDay: TimeOfDay;
  difficulty: Difficulty;
  ruleset: RulesetId;
  dandaStyle: DandaStyle;
  gilliSkin: GilliSkin;
  masterVolume: number;
  ambientEnabled: boolean;
  showControlsHint: boolean;
}

export interface PlayerStats {
  name: string;
  score: number;
  bestDistanceM: number;
  totalDistanceM: number;
  attemptsUsed: number;
  outs: number;
  maxOuts: number;
  catchesMade: number;
}

export interface ShotResult {
  outcome: 'hit' | 'caught-out' | 'missed-strike' | 'foul-pit';
  distanceM: number;
  dandas: number;
  pointsAwarded: number;
  zoneBonusLabel: string | null;
  timingQuality: 'perfect' | 'good' | 'glancing' | 'miss';
  message: string;
}

export interface HudSnapshot {
  mode: GameMode;
  ruleset: RulesetId;
  phase: TurnPhase;
  activePlayerIndex: 0 | 1;
  players: [PlayerStats, PlayerStats];
  round: number;
  maxRounds: number;
  currentAttemptsInTurn: number;
  maxAttemptsPerTurn: number;
  liveDistanceM: number;
  timingMeter: number; // 0..1, sweet spot around 0.5
  timingActive: boolean;
  powerCharge: number; // 0..1
  comboStreak: number;
  windSpeedKmh: number;
  windAngleDeg: number;
  campaignLevelId: number;
  campaignLevelName: string;
  campaignSubtitle: string;
  campaignTargetM: number;
  campaignHeartsLeft: number;
  campaignHeartsMax: number;
  campaignTotalDistM: number;
  campaignRivalName: string;
  campaignRivalScore: number;
  campaignStarsEarned: number;
  campaignCoinsEarned: number;
  timingCallout: string | null;
  cameraMode: CameraMode;
  lastShot: ShotResult | null;
  fps: number;
  effectiveQuality: 'low' | 'medium' | 'high';
  isMobile: boolean;
  winnerIndex: 0 | 1 | 'draw' | null;
  timeOfDayLabel: 'Afternoon' | 'Golden Evening';
}

export const DANDA_LENGTH_M = 0.75;

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'auto',
  timeOfDay: 'dynamic',
  difficulty: 'medium',
  ruleset: 'classic-kutti',
  dandaStyle: 'sheesham',
  gilliSkin: 'classic',
  masterVolume: 0.75,
  ambientEnabled: true,
  showControlsHint: true,
};
