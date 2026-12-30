import {
  BookOpen,
  Bot,
  Coins,
  Download,
  ExternalLink,
  Info,
  Map,
  Play,
  Settings,
  Sparkles,
  Target,
  Trophy,
  Users,
  Video,
} from 'lucide-react';
import type { Difficulty, GameMode } from '../types/game';

interface MainMenuProps {
  unlockedLevel: number;
  coins: number;
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  onStartCampaign: () => void;
  onOpenLevels: () => void;
  onOpenUpgrades: () => void;
  onStartMode: (mode: GameMode) => void;
  onOpenRules: () => void;
  onOpenTutorial: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  canInstallPWA: boolean;
  onInstallPWA: () => void;
}

export function MainMenu({
  unlockedLevel,
  coins,
  difficulty,
  onChangeDifficulty,
  onStartCampaign,
  onOpenLevels,
  onOpenUpgrades,
  onStartMode,
  onOpenRules,
  onOpenTutorial,
  onOpenSettings,
  onOpenAbout,
  canInstallPWA,
  onInstallPWA,
}: MainMenuProps) {
  return (
    <div className="fixed inset-0 z-30 overflow-y-auto flex items-start sm:items-center justify-center p-3 sm:p-4 bg-gradient-to-b from-amber-950/65 via-stone-950/55 to-amber-950/80 backdrop-blur-[2px]">
      <div className="w-full max-w-md my-auto rounded-3xl border-2 border-amber-400/50 bg-stone-900/92 text-amber-50 shadow-2xl p-4 sm:p-6">
        {/* Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-semibold tracking-widest uppercase mb-2">
            3D Village Arcade &amp; Match
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-300 to-amber-400">
            GILLI DANDA
          </h1>
          <p className="text-xs text-amber-200/80 font-medium mt-1">
            The Village Legend • 3D Physics Edition
          </p>
        </div>

        {/* Primary Campaign Play + Levels + Upgrades */}
        <div className="space-y-2.5 mb-4">
          <button
            type="button"
            onClick={onStartCampaign}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-amber-950 font-bold shadow-lg transition active:scale-[0.98]"
          >
            <span className="flex items-center gap-3">
              <Play className="w-5 h-5 fill-current" />
              <span>Play Campaign (Level {unlockedLevel}/10)</span>
            </span>
            <span className="text-xs font-extrabold bg-amber-950/15 px-2 py-0.5 rounded-full">
              PLAY
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenLevels}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-900/50 hover:bg-amber-800/60 border border-amber-500/35 text-amber-100 text-xs font-bold transition"
            >
              <Map className="w-4 h-4 text-amber-300" />
              <span>All Levels</span>
            </button>
            <button
              type="button"
              onClick={onOpenUpgrades}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-900/50 hover:bg-amber-800/60 border border-amber-500/35 text-amber-100 text-xs font-bold transition"
            >
              <Sparkles className="w-4 h-4 text-yellow-300" />
              <span>Upgrades</span>
              <span className="inline-flex items-center gap-0.5 text-yellow-300">
                <Coins className="w-3 h-3" />
                {coins}
              </span>
            </button>
          </div>

          <div className="rounded-xl bg-stone-800/85 border border-stone-600/50 p-2 space-y-2">
            <button
              type="button"
              onClick={() => onStartMode('vs-ai')}
              className="w-full flex items-center justify-between px-2 py-1 text-amber-100 text-sm font-semibold hover:text-amber-300 transition"
            >
              <span className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-amber-300" />
                <span>Play vs Computer</span>
              </span>
              <span className="text-[11px] font-bold uppercase text-amber-300">Start →</span>
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeDifficulty(d)}
                  className={`py-1 rounded-lg text-[11px] font-bold capitalize border transition ${
                    difficulty === d
                      ? 'bg-amber-500 text-amber-950 border-amber-300'
                      : 'bg-stone-900/70 text-stone-300 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onStartMode('local-2p')}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-stone-800/80 hover:bg-stone-700/80 border border-stone-600/50 text-amber-100 text-xs font-semibold transition"
            >
              <Users className="w-4 h-4 text-orange-300" />
              <span>2P Local</span>
            </button>
            <button
              type="button"
              onClick={() => onStartMode('practice')}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-stone-800/80 hover:bg-stone-700/80 border border-stone-600/50 text-amber-100 text-xs font-semibold transition"
            >
              <Target className="w-4 h-4 text-emerald-400" />
              <span>Endless Practice</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onStartMode('traditional')}
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-stone-800/65 hover:bg-stone-700/75 border border-stone-700 text-amber-200/90 text-xs font-semibold transition"
          >
            <span className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Traditional Kutti-Danda Match</span>
            </span>
            <span className="text-[11px] text-amber-300/75">3 Outs</span>
          </button>
        </div>

        {/* Footer Actions */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={onOpenTutorial}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[11px] font-semibold text-amber-200 transition"
          >
            <Video className="w-4 h-4 text-amber-300" />
            <span>Tutorial</span>
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-stone-800/70 hover:bg-stone-700/80 border border-stone-700 text-[11px] font-medium text-amber-100 transition"
          >
            <BookOpen className="w-4 h-4 text-amber-300" />
            <span>Rules</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-stone-800/70 hover:bg-stone-700/80 border border-stone-700 text-[11px] font-medium text-amber-100 transition"
          >
            <Settings className="w-4 h-4 text-amber-300" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={onOpenAbout}
            className="flex flex-col items-center gap-1 py-2 rounded-xl bg-stone-800/70 hover:bg-stone-700/80 border border-stone-700 text-[11px] font-medium text-amber-100 transition"
          >
            <Info className="w-4 h-4 text-amber-300" />
            <span>About</span>
          </button>
        </div>

        {canInstallPWA && (
          <button
            type="button"
            onClick={onInstallPWA}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-sm font-semibold shadow transition"
          >
            <Download className="w-4 h-4" />
            <span>Install Village App (Offline Ready)</span>
          </button>
        )}

        <a
          href="https://kunalgupta.itch.io/gilli-danda"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-stone-800/60 hover:bg-stone-700/80 border border-stone-700 text-amber-200/90 text-xs font-semibold transition"
        >
          <ExternalLink className="w-3.5 h-3.5 text-rose-400" />
          <span>Play &amp; Rate on itch.io</span>
        </a>
      </div>
    </div>
  );
}
