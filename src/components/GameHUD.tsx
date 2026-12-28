import { Camera, Flame, Heart, Home, Maximize2, Navigation, Settings, Sun, Sunset } from 'lucide-react';
import { DANDA_LENGTH_M, type HudSnapshot } from '../types/game';

interface GameHUDProps {
  hud: HudSnapshot;
  showControlsHint: boolean;
  onToggleTimeOfDay: () => void;
  onCycleCamera: () => void;
  onOpenSettings: () => void;
  onExitToMenu: () => void;
  onToggleFullscreen: () => void;
}

export function GameHUD({
  hud,
  showControlsHint,
  onToggleTimeOfDay,
  onCycleCamera,
  onOpenSettings,
  onExitToMenu,
  onToggleFullscreen,
}: GameHUDProps) {
  if (hud.phase === 'menu') return null;

  const activePlayer = hud.players[hud.activePlayerIndex];
  const opponent = hud.players[hud.activePlayerIndex === 0 ? 1 : 0];
  const liveDandas = Math.floor(hud.liveDistanceM / DANDA_LENGTH_M);
  const livesLeft = Math.max(0, activePlayer.maxOuts - activePlayer.outs);

  const isCampaign = hud.mode === 'campaign';
  const goalPct = isCampaign
    ? Math.min(100, Math.round((hud.campaignTotalDistM / Math.max(1, hud.campaignTargetM)) * 100))
    : 0;

  const phasePrompt =
    hud.phase === 'positioning'
      ? 'Tap / Click / Space to flip the gilli up'
      : hud.phase === 'airborne-flick'
        ? 'NOW! Tap / Space when the gilli enters the ring!'
        : hud.phase === 'flight'
          ? 'Gilli in flight...'
          : hud.phase === 'settling'
            ? 'Measuring distance...'
            : '';

  return (
    <div className="fixed inset-0 pointer-events-none z-10 flex flex-col justify-between p-2 sm:p-4">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        {/* Left Score / Campaign Goal Card */}
        <div className="pointer-events-auto flex flex-col gap-1 sm:gap-1.5 bg-stone-950/78 border border-amber-400/35 backdrop-blur-md rounded-2xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 text-amber-50 shadow-lg flex-1 max-w-[56%] sm:max-w-xs">
          {isCampaign ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Level {hud.campaignLevelId}: {hud.campaignLevelName}
                </span>
                <span className="text-[11px] font-bold text-amber-200">
                  {activePlayer.score} pts
                </span>
              </div>

              {/* Cumulative Distance Goal Bar */}
              <div>
                <div className="flex justify-between text-[11px] font-semibold mb-1">
                  <span className="text-amber-100/90">
                    Goal: {Math.round(hud.campaignTotalDistM)}/{hud.campaignTargetM}m
                  </span>
                  <span className="text-emerald-300">{goalPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-stone-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
              </div>

              {/* Hearts & Rival Target */}
              <div className="flex items-center justify-between pt-1 border-t border-amber-400/20">
                <div className="flex items-center gap-1">
                  {Array.from({ length: hud.campaignHeartsMax }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < hud.campaignHeartsLeft
                          ? 'text-rose-500 fill-rose-500'
                          : 'text-stone-600'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[10px] text-amber-200/80">
                  Rival {hud.campaignRivalName}: {hud.campaignRivalScore}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  {hud.mode === 'practice'
                    ? 'Endless Practice'
                    : `Round ${hud.round}/${hud.maxRounds}`}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-medium">
                  {hud.timeOfDayLabel}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <div className="text-xs text-amber-200/75">Turn: {activePlayer.name}</div>
                  <div className="text-xl font-extrabold text-amber-300 leading-tight">
                    {activePlayer.score}{' '}
                    <span className="text-xs font-semibold text-amber-100/80">pts</span>
                  </div>
                </div>

                {hud.mode !== 'practice' && (
                  <div className="text-right">
                    <div className="text-[11px] text-stone-300">{opponent.name}</div>
                    <div className="text-sm font-bold text-stone-100">{opponent.score} pts</div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-amber-100/85 pt-1 border-t border-amber-400/20">
                <span>
                  Attempts: {hud.currentAttemptsInTurn}/{hud.maxAttemptsPerTurn}
                </span>
                {hud.mode !== 'practice' ? (
                  <span>
                    Lives Left:{' '}
                    <strong className="text-emerald-300">
                      {livesLeft}/{activePlayer.maxOuts}
                    </strong>
                  </span>
                ) : (
                  <span>Best: {activePlayer.bestDistanceM.toFixed(1)}m</span>
                )}
              </div>
            </>
          )}
        </div>

        {/* Live Distance, Wind & Quick Actions */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1.5 bg-stone-950/75 border border-amber-400/35 backdrop-blur-md rounded-xl p-1 sm:p-1.5 shadow-lg">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              title={`Camera: ${hud.cameraMode}`}
              className="p-1.5 sm:p-2 rounded-lg hover:bg-amber-500/20 text-amber-200 transition flex items-center gap-1 text-[11px] font-semibold"
            >
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline capitalize">{hud.cameraMode}</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTimeOfDay();
              }}
              title="Toggle Day / Golden Evening"
              className="p-1.5 sm:p-2 rounded-lg hover:bg-amber-500/20 text-amber-200 transition"
            >
              {hud.timeOfDayLabel === 'Afternoon' ? (
                <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Sunset className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-300" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              title="Fullscreen"
              className="p-1.5 sm:p-2 rounded-lg hover:bg-amber-500/20 text-amber-200 transition"
            >
              <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings"
              className="p-1.5 sm:p-2 rounded-lg hover:bg-amber-500/20 text-amber-200 transition"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              title="Main Menu"
              className="p-1.5 sm:p-2 rounded-lg hover:bg-red-500/25 text-amber-200 transition"
            >
              <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <div className="bg-stone-950/75 border border-amber-400/35 backdrop-blur-md rounded-xl px-3 py-1.5 text-right text-amber-50 shadow">
            <div className="flex items-center justify-end gap-2 text-[10px] uppercase tracking-wider text-amber-300/80">
              <span>Distance</span>
              <span className="inline-flex items-center gap-0.5 text-sky-300">
                <Navigation
                  className="w-3 h-3"
                  style={{ transform: `rotate(${hud.windAngleDeg}deg)` }}
                />
                {hud.windSpeedKmh} km/h
              </span>
            </div>
            <div className="text-base font-bold leading-tight">
              {hud.liveDistanceM.toFixed(1)}m{' '}
              <span className="text-xs font-medium text-amber-300">({liveDandas} Dandas)</span>
            </div>
            <div className="flex items-center justify-end gap-2 text-[10px] text-stone-400">
              {hud.comboStreak >= 2 && (
                <span className="inline-flex items-center gap-0.5 text-orange-400 font-bold">
                  <Flame className="w-3 h-3" /> {hud.comboStreak}x Streak
                </span>
              )}
              <span>
                {hud.fps} FPS • {hud.effectiveQuality.toUpperCase()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Center Timing Callout & Shot Result */}
      <div className="flex flex-col items-center gap-2 my-auto">
        {hud.timingCallout && hud.phase !== 'positioning' && hud.phase !== 'turn-result' && (
          <div className="px-4 py-1.5 rounded-full bg-amber-500 text-amber-950 font-extrabold text-sm tracking-wider shadow-xl animate-bounce">
            {hud.timingCallout}
          </div>
        )}

        {hud.phase === 'turn-result' && hud.lastShot && (
          <div className="bg-stone-950/90 border-2 border-amber-400/70 rounded-2xl px-5 py-3 text-center shadow-2xl max-w-sm">
            <div className="text-base font-extrabold text-amber-300">
              {hud.lastShot.message}
            </div>
            {hud.lastShot.zoneBonusLabel && (
              <div className="text-xs text-yellow-300 font-bold mt-0.5">
                {hud.lastShot.zoneBonusLabel}
              </div>
            )}
            {hud.lastShot.pointsAwarded > 0 && (
              <div className="text-xs text-emerald-300 font-semibold mt-0.5">
                +{hud.lastShot.pointsAwarded} Points Added
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Prompt */}
      <div className={`flex flex-col items-center gap-1 ${hud.isMobile ? 'pb-28' : 'pb-1'}`}>
        {phasePrompt && (
          <div className="bg-stone-950/80 border border-amber-400/35 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold text-amber-100 shadow-lg">
            {phasePrompt}
          </div>
        )}
        {showControlsHint && !hud.isMobile && hud.phase === 'positioning' && (
          <div className="text-[11px] text-amber-100/75 bg-stone-950/55 px-3 py-1 rounded-full">
            WASD: Move • Drag Mouse: Aim • Click / Space: Flip &amp; Strike
          </div>
        )}
      </div>
    </div>
  );
}
