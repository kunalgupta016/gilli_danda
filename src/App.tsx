import { useCallback, useRef, useState } from 'react';
import { AboutModal } from './components/AboutModal';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { LevelSelectModal } from './components/LevelSelectModal';
import { MainMenu } from './components/MainMenu';
import { MatchResultModal } from './components/MatchResultModal';
import { MobileControls } from './components/MobileControls';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { TutorialVideoModal } from './components/TutorialVideoModal';
import { UpgradesModal } from './components/UpgradesModal';
import {
  getUpgradeCost,
  loadPlayerProgress,
  savePlayerProgress,
  type PlayerProgress,
} from './game/CampaignData';
import type { GilliDandaEngine } from './game/GilliDandaEngine';
import { createInitialPlayers } from './game/RulesEngine';
import { usePWAInstall } from './pwa/usePWAInstall';
import {
  DEFAULT_SETTINGS,
  type GameMode,
  type GameSettings,
  type HudSnapshot,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  mode: 'campaign',
  ruleset: DEFAULT_SETTINGS.ruleset,
  phase: 'menu',
  activePlayerIndex: 0,
  players: createInitialPlayers('vs-ai', DEFAULT_SETTINGS.ruleset),
  round: 1,
  maxRounds: 4,
  currentAttemptsInTurn: 0,
  maxAttemptsPerTurn: 3,
  liveDistanceM: 0,
  timingMeter: 0,
  timingActive: false,
  powerCharge: 0,
  comboStreak: 0,
  windSpeedKmh: 0,
  windAngleDeg: 0,
  campaignLevelId: 1,
  campaignLevelName: 'Evening Game',
  campaignSubtitle: 'Hit 120m in 4 strikes',
  campaignTargetM: 120,
  campaignHeartsLeft: 4,
  campaignHeartsMax: 4,
  campaignTotalDistM: 0,
  campaignRivalName: 'Chhotu',
  campaignRivalScore: 1100,
  campaignStarsEarned: 0,
  campaignCoinsEarned: 0,
  timingCallout: null,
  cameraMode: 'follow',
  lastShot: null,
  fps: 60,
  effectiveQuality: 'medium',
  isMobile: false,
  winnerIndex: null,
  timeOfDayLabel: 'Afternoon',
};

export function App() {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<PlayerProgress>(() => loadPlayerProgress());
  const [modal, setModal] = useState<
    'rules' | 'settings' | 'about' | 'levels' | 'upgrades' | 'tutorial' | null
  >(null);
  const [pendingStart, setPendingStart] = useState<
    { type: 'campaign'; levelId: number } | { type: 'mode'; mode: GameMode } | null
  >(null);
  const engineRef = useRef<GilliDandaEngine | null>(null);
  const { canInstall, promptInstall } = usePWAInstall();

  const hasSeenTutorial = (): boolean => {
    try {
      return localStorage.getItem('gilli_danda_tutorial_seen_v1') === '1';
    } catch {
      return true;
    }
  };

  const handleEngineReady = useCallback((engine: GilliDandaEngine) => {
    engineRef.current = engine;
  }, []);

  const handleHudUpdate = useCallback((snapshot: HudSnapshot) => {
    setHud(snapshot);
    if (snapshot.phase === 'match-over' && snapshot.mode === 'campaign') {
      setProgress(loadPlayerProgress());
    }
  }, []);

  const handleStartCampaign = useCallback((levelId: number) => {
    if (!hasSeenTutorial()) {
      setPendingStart({ type: 'campaign', levelId });
      setModal('tutorial');
      return;
    }
    setModal(null);
    engineRef.current?.startCampaignLevel(levelId);
  }, []);

  const handleStartMode = useCallback((mode: GameMode) => {
    if (!hasSeenTutorial()) {
      setPendingStart({ type: 'mode', mode });
      setModal('tutorial');
      return;
    }
    setModal(null);
    engineRef.current?.startMatch(mode);
  }, []);

  const handleTutorialComplete = useCallback(() => {
    setModal(null);
    if (pendingStart) {
      const target = pendingStart;
      setPendingStart(null);
      if (target.type === 'campaign') {
        engineRef.current?.startCampaignLevel(target.levelId);
      } else {
        engineRef.current?.startMatch(target.mode);
      }
    }
  }, [pendingStart]);

  const handleUpgrade = useCallback((key: keyof PlayerProgress['upgrades']) => {
    setProgress((prev) => {
      const curLvl = prev.upgrades[key];
      const cost = getUpgradeCost(curLvl);
      if (curLvl >= 3 || prev.coins < cost) return prev;
      const next: PlayerProgress = {
        ...prev,
        coins: prev.coins - cost,
        upgrades: { ...prev.upgrades, [key]: curLvl + 1 },
      };
      savePlayerProgress(next);
      engineRef.current?.reloadProgress();
      return next;
    });
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  const isAITurn =
    (hud.mode === 'vs-ai' || hud.mode === 'traditional') && hud.activePlayerIndex === 1;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <GameCanvas
        settings={settings}
        onHudUpdate={handleHudUpdate}
        onEngineReady={handleEngineReady}
      />

      {hud.phase === 'menu' && (
        <MainMenu
          unlockedLevel={progress.unlockedLevel}
          coins={progress.coins}
          difficulty={settings.difficulty}
          onChangeDifficulty={(d) => handleSettingsChange({ ...settings, difficulty: d })}
          onStartCampaign={() => handleStartCampaign(progress.unlockedLevel)}
          onOpenLevels={() => setModal('levels')}
          onOpenUpgrades={() => setModal('upgrades')}
          onStartMode={handleStartMode}
          onOpenRules={() => setModal('rules')}
          onOpenTutorial={() => {
            setPendingStart(null);
            setModal('tutorial');
          }}
          onOpenSettings={() => setModal('settings')}
          onOpenAbout={() => setModal('about')}
          canInstallPWA={canInstall}
          onInstallPWA={() => void promptInstall()}
        />
      )}

      <GameHUD
        hud={hud}
        showControlsHint={settings.showControlsHint}
        onToggleTimeOfDay={() => engineRef.current?.toggleTimeOfDay()}
        onCycleCamera={() => engineRef.current?.cycleCameraMode()}
        onOpenSettings={() => setModal('settings')}
        onExitToMenu={() => engineRef.current?.returnToMenu()}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {hud.isMobile && (
        <MobileControls engine={engineRef.current} phase={hud.phase} isAITurn={isAITurn} />
      )}

      <MatchResultModal
        hud={hud}
        onPlayAgain={() => engineRef.current?.startMatch(hud.mode)}
        onNextLevel={(nextId) => handleStartCampaign(nextId)}
        onMainMenu={() => engineRef.current?.returnToMenu()}
      />

      {modal === 'levels' && (
        <LevelSelectModal
          progress={progress}
          onSelectLevel={handleStartCampaign}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'upgrades' && (
        <UpgradesModal
          progress={progress}
          onUpgrade={handleUpgrade}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'rules' && <RulesModal onClose={() => setModal(null)} />}
      {modal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'tutorial' && (
        <TutorialVideoModal
          onComplete={handleTutorialComplete}
          onClose={() => {
            setPendingStart(null);
            setModal(null);
          }}
        />
      )}
      {modal === 'about' && <AboutModal onClose={() => setModal(null)} />}
    </div>
  );
}

export default App;
