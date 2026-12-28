import { X } from 'lucide-react';
import type {
  DandaStyle,
  Difficulty,
  GameSettings,
  GilliSkin,
  GraphicsQuality,
  RulesetId,
  TimeOfDay,
} from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl border-2 border-amber-400/50 bg-stone-900 text-amber-50 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-amber-300">Game Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-800 text-amber-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Ruleset */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Traditional Ruleset
            </label>
            <select
              value={settings.ruleset}
              onChange={(e) =>
                onChange({ ...settings, ruleset: e.target.value as RulesetId })
              }
              className="w-full rounded-xl bg-stone-800 border border-stone-700 px-3 py-2 text-amber-50"
            >
              <option value="classic-kutti">Classic Village (Kutti-Danda • 3 Outs)</option>
              <option value="distance-duel">Distance Duel (5 Rounds)</option>
              <option value="quick-three">Quick Match (3 Rounds)</option>
            </select>
          </div>

          {/* Difficulty */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Computer Opponent Difficulty
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChange({ ...settings, difficulty: d })}
                  className={`py-2 rounded-xl capitalize font-semibold border transition ${
                    settings.difficulty === d
                      ? 'bg-amber-500 text-amber-950 border-amber-300'
                      : 'bg-stone-800 text-amber-100 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Danda Style */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Danda Wood Style
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'sheesham', label: 'Sheesham' },
                  { id: 'bamboo', label: 'Bamboo' },
                  { id: 'royal', label: 'Royal Brass' },
                ] as { id: DandaStyle; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChange({ ...settings, dandaStyle: s.id })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    settings.dandaStyle === s.id
                      ? 'bg-amber-500 text-amber-950 border-amber-300'
                      : 'bg-stone-800 text-amber-100 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Gilli Skin */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Gilli Paint Skin
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'classic', label: 'Classic' },
                  { id: 'holi', label: 'Holi Pink' },
                  { id: 'gold', label: 'Golden' },
                ] as { id: GilliSkin; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChange({ ...settings, gilliSkin: s.id })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    settings.gilliSkin === s.id
                      ? 'bg-amber-500 text-amber-950 border-amber-300'
                      : 'bg-stone-800 text-amber-100 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Graphics Quality
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(['auto', 'low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...settings, graphicsQuality: q })}
                  className={`py-2 rounded-xl capitalize text-xs font-semibold border transition ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-500 text-amber-950 border-amber-300'
                      : 'bg-stone-800 text-amber-100 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Time of Day */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Village Atmosphere
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['dynamic', 'day', 'evening'] as TimeOfDay[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChange({ ...settings, timeOfDay: t })}
                  className={`py-2 rounded-xl capitalize font-semibold border transition ${
                    settings.timeOfDay === t
                      ? 'bg-amber-500 text-amber-950 border-amber-300'
                      : 'bg-stone-800 text-amber-100 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Master Volume */}
          <div>
            <div className="flex justify-between text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1">
              <span>Master Volume</span>
              <span>{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) =>
                onChange({ ...settings, masterVolume: Number(e.target.value) })
              }
              className="w-full accent-amber-500"
            />
          </div>

          {/* Ambient Toggle */}
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span className="text-amber-100 font-medium">Village Birds &amp; Breeze Audio</span>
            <input
              type="checkbox"
              checked={settings.ambientEnabled}
              onChange={(e) =>
                onChange({ ...settings, ambientEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-amber-500"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
