import { Lock, Star, X } from 'lucide-react';
import { CAMPAIGN_LEVELS, type PlayerProgress } from '../game/CampaignData';

interface LevelSelectModalProps {
  progress: PlayerProgress;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}

export function LevelSelectModal({
  progress,
  onSelectLevel,
  onClose,
}: LevelSelectModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[86vh] overflow-y-auto rounded-3xl border-2 border-amber-400/50 bg-stone-900 text-amber-50 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-amber-300">Village Campaign (10 Levels)</h2>
            <p className="text-xs text-amber-200/70">
              Clear distance goals in limited strikes to unlock new village challenges
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-800 text-amber-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CAMPAIGN_LEVELS.map((lvl) => {
            const unlocked = lvl.id <= progress.unlockedLevel;
            const stars = progress.starsByLevel[lvl.id] ?? 0;

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl.id)}
                className={`text-left p-3.5 rounded-2xl border transition ${
                  unlocked
                    ? 'bg-stone-800/85 hover:bg-amber-900/45 border-amber-500/35 cursor-pointer'
                    : 'bg-stone-900/60 border-stone-800 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Level {lvl.id}
                  </span>
                  {unlocked ? (
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= stars
                              ? 'text-yellow-400 fill-yellow-400'
                              : 'text-stone-600'
                          }`}
                        />
                      ))}
                    </div>
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-stone-500" />
                  )}
                </div>
                <div className="font-bold text-sm text-amber-50">{lvl.name}</div>
                <div className="text-[11px] text-stone-300 mt-0.5">{lvl.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
