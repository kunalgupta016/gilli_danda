export interface CampaignLevel {
  id: number;
  name: string;
  subtitle: string;
  targetDistanceM: number;
  hearts: number;
  windSpeedKmh: number;
  fielders: number;
  hasPond: boolean;
  matkaCount: number;
  rivalName: string;
  rivalScore: number;
  timeOfDay: 'day' | 'evening';
}

export interface PlayerProgress {
  unlockedLevel: number;
  coins: number;
  starsByLevel: Record<number, number>;
  bestScoreByLevel: Record<number, number>;
  upgrades: {
    sweetSpot: number; // 0..3
    strongArm: number; // 0..3
    slowFlip: number;  // 0..3
  };
}

export const CAMPAIGN_LEVELS: CampaignLevel[] = [
  {
    id: 1,
    name: 'Evening Game',
    subtitle: 'Hit 120m in 4 strikes',
    targetDistanceM: 120,
    hearts: 4,
    windSpeedKmh: 0,
    fielders: 0,
    hasPond: false,
    matkaCount: 0,
    rivalName: 'Chhotu',
    rivalScore: 1100,
    timeOfDay: 'evening',
  },
  {
    id: 2,
    name: 'Breezy Field',
    subtitle: 'Hit 175m in 5 strikes • Watch the wind!',
    targetDistanceM: 175,
    hearts: 5,
    windSpeedKmh: 8,
    fielders: 1,
    hasPond: false,
    matkaCount: 0,
    rivalName: 'Bittu',
    rivalScore: 1650,
    timeOfDay: 'day',
  },
  {
    id: 3,
    name: 'Two Catchers',
    subtitle: 'Hit 190m • Avoid the 2 fielders!',
    targetDistanceM: 190,
    hearts: 5,
    windSpeedKmh: 6,
    fielders: 2,
    hasPond: false,
    matkaCount: 0,
    rivalName: 'Suresh',
    rivalScore: 1900,
    timeOfDay: 'day',
  },
  {
    id: 4,
    name: 'Matkas at the Mela',
    subtitle: 'Smash clay matkas for +250 bonus!',
    targetDistanceM: 210,
    hearts: 5,
    windSpeedKmh: 5,
    fielders: 1,
    hasPond: false,
    matkaCount: 5,
    rivalName: 'Kallu',
    rivalScore: 2250,
    timeOfDay: 'evening',
  },
  {
    id: 5,
    name: 'Over the Pond',
    subtitle: 'Clear the village pond • 220m target',
    targetDistanceM: 220,
    hearts: 5,
    windSpeedKmh: 7,
    fielders: 2,
    hasPond: true,
    matkaCount: 2,
    rivalName: 'Meena',
    rivalScore: 2400,
    timeOfDay: 'day',
  },
  {
    id: 6,
    name: 'Four Catchers',
    subtitle: 'Aim between 4 patrolling fielders!',
    targetDistanceM: 240,
    hearts: 5,
    windSpeedKmh: 8,
    fielders: 4,
    hasPond: false,
    matkaCount: 3,
    rivalName: 'Raju',
    rivalScore: 2650,
    timeOfDay: 'evening',
  },
  {
    id: 7,
    name: 'Aandhi Evening',
    subtitle: 'Strong crosswinds • 250m target',
    targetDistanceM: 250,
    hearts: 5,
    windSpeedKmh: 16,
    fielders: 2,
    hasPond: true,
    matkaCount: 3,
    rivalName: 'Vikram',
    rivalScore: 2800,
    timeOfDay: 'evening',
  },
  {
    id: 8,
    name: 'The Deep Fielder',
    subtitle: 'Watch the deep boundary catcher!',
    targetDistanceM: 270,
    hearts: 5,
    windSpeedKmh: 10,
    fielders: 3,
    hasPond: true,
    matkaCount: 4,
    rivalName: 'Prakash',
    rivalScore: 3100,
    timeOfDay: 'day',
  },
  {
    id: 9,
    name: 'Mela Showdown',
    subtitle: 'Matkas, wind & 4 fielders!',
    targetDistanceM: 295,
    hearts: 5,
    windSpeedKmh: 12,
    fielders: 4,
    hasPond: true,
    matkaCount: 6,
    rivalName: 'Gopal',
    rivalScore: 3400,
    timeOfDay: 'evening',
  },
  {
    id: 10,
    name: 'Village Legend',
    subtitle: 'Final Championship • 320m in 5 strikes',
    targetDistanceM: 320,
    hearts: 5,
    windSpeedKmh: 14,
    fielders: 4,
    hasPond: true,
    matkaCount: 6,
    rivalName: 'Sarpanch Champ',
    rivalScore: 3800,
    timeOfDay: 'evening',
  },
];

const STORAGE_KEY = 'gilli_danda_progress_v1';

export function loadPlayerProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProgress;
      if (parsed && typeof parsed.coins === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    unlockedLevel: 1,
    coins: 100,
    starsByLevel: {},
    bestScoreByLevel: {},
    upgrades: { sweetSpot: 0, strongArm: 0, slowFlip: 0 },
  };
}

export function savePlayerProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export function getUpgradeCost(level: number): number {
  return 150 + level * 150;
}
