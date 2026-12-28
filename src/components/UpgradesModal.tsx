import { Coins, Sparkles, X } from 'lucide-react';
import { getUpgradeCost, type PlayerProgress } from '../game/CampaignData';

interface UpgradesModalProps {
  progress: PlayerProgress;
  onUpgrade: (key: keyof PlayerProgress['upgrades']) => void;
  onClose: () => void;
}

const UPGRADE_ITEMS: {
  key: keyof PlayerProgress['upgrades'];
  name: string;
  desc: string;
}[] = [
  {
    key: 'sweetSpot',
    name: 'Sweet Spot',
    desc: 'Widens the 3D strike ring & timing window for Perfect Hits.',
  },
  {
    key: 'strongArm',
    name: 'Strong Arm',
    desc: 'Increases launch power so every clean hit flies further.',
  },
  {
    key: 'slowFlip',
    name: 'Slow Flip',
    desc: 'Gilli hangs longer at the apex so you can time smashes easily.',
  },
];

export function UpgradesModal({ progress, onUpgrade, onClose }: UpgradesModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/50 bg-stone-900 text-amber-50 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <h2 className="text-xl font-bold text-amber-300">Village Upgrades</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
              <Coins className="w-3.5 h-3.5" /> {progress.coins}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-stone-800 text-amber-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {UPGRADE_ITEMS.map((item) => {
            const lvl = progress.upgrades[item.key];
            const maxed = lvl >= 3;
            const cost = getUpgradeCost(lvl);
            const canAfford = progress.coins >= cost;

            return (
              <div
                key={item.key}
                className="p-3.5 rounded-2xl bg-stone-800/80 border border-stone-700 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-amber-100">{item.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-700 text-amber-300 font-semibold">
                      Lv {lvl}/3
                    </span>
                  </div>
                  <p className="text-xs text-stone-300 mt-0.5">{item.desc}</p>
                </div>

                <button
                  type="button"
                  disabled={maxed || !canAfford}
                  onClick={() => onUpgrade(item.key)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition ${
                    maxed
                      ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-700/50'
                      : canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-amber-950'
                        : 'bg-stone-700 text-stone-400 cursor-not-allowed'
                  }`}
                >
                  {maxed ? 'MAX' : `${cost} Coins`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
