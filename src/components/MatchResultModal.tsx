import { ArrowRight, Coins, Home, RotateCcw, Star, Trophy } from 'lucide-react';
import { CAMPAIGN_LEVELS } from '../game/CampaignData';
import type { HudSnapshot } from '../types/game';

interface MatchResultModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onNextLevel: (nextLevelId: number) => void;
  onMainMenu: () => void;
}

export function MatchResultModal({
  hud,
  onPlayAgain,
  onNextLevel,
  onMainMenu,
}: MatchResultModalProps) {
  if (hud.phase !== 'match-over') return null;

  const isCampaign = hud.mode === 'campaign';
  const wonCampaign = isCampaign && hud.winnerIndex === 0;
  const hasNextLevel =
    wonCampaign && hud.campaignLevelId < CAMPAIGN_LEVELS.length;

  const p0 = hud.players[0];
  const p1 = hud.players[1];
  const title = isCampaign
    ? wonCampaign
      ? `Level ${hud.campaignLevelId} Complete!`
      : 'Out of Strikes!'
    : hud.winnerIndex === 'draw'
      ? 'Match Tied!'
      : `${hud.players[hud.winnerIndex ?? 0].name} Wins!`;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/60 bg-stone-900/95 text-amber-50 p-6 shadow-2xl text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-3">
          <Trophy className="w-8 h-8 text-amber-300" />
        </div>
        <h2 className="text-2xl font-extrabold text-amber-300 mb-1">{title}</h2>

        {isCampaign ? (
          <>
            <p className="text-xs text-amber-100/75 mb-3">
              {hud.campaignLevelName} • {Math.round(hud.campaignTotalDistM)}/
              {hud.campaignTargetM}m
            </p>

            {/* Stars */}
            <div className="flex items-center justify-center gap-2 mb-4">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-8 h-8 ${
                    s <= hud.campaignStarsEarned
                      ? 'text-yellow-400 fill-yellow-400 drop-shadow'
                      : 'text-stone-700'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5 text-left">
              <div className="rounded-2xl p-3 bg-stone-800/80 border border-stone-700">
                <div className="text-[11px] text-stone-400">Your Score</div>
                <div className="text-xl font-extrabold text-white">{p0.score} pts</div>
                <div className="text-[11px] text-amber-300 mt-0.5">
                  Best Shot: {p0.bestDistanceM.toFixed(1)}m
                </div>
              </div>
              <div className="rounded-2xl p-3 bg-stone-800/80 border border-stone-700">
                <div className="text-[11px] text-stone-400">Coins Earned</div>
                <div className="text-xl font-extrabold text-yellow-300 flex items-center gap-1.5">
                  <Coins className="w-5 h-5" /> +{hud.campaignCoinsEarned}
                </div>
                <div className="text-[11px] text-stone-300 mt-0.5">
                  Rival {hud.campaignRivalName}: {hud.campaignRivalScore}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs text-amber-100/75 mb-5">Village Match Complete</p>
            <div className="grid grid-cols-2 gap-3 mb-6 text-left">
              {[p0, p1].map((p, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-3.5 border ${
                    hud.winnerIndex === idx
                      ? 'bg-amber-500/15 border-amber-400/60'
                      : 'bg-stone-800/70 border-stone-700'
                  }`}
                >
                  <div className="text-xs font-bold text-amber-300 truncate">{p.name}</div>
                  <div className="text-2xl font-extrabold text-white mt-0.5">{p.score} pts</div>
                  <div className="text-[11px] text-stone-300 mt-1 space-y-0.5">
                    <div>Best Hit: {p.bestDistanceM.toFixed(1)}m</div>
                    <div>Total Dist: {p.totalDistanceM.toFixed(1)}m</div>
                    <div>Catches: {p.catchesMade}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex gap-2.5">
          {hasNextLevel ? (
            <button
              type="button"
              onClick={() => onNextLevel(hud.campaignLevelId + 1)}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-amber-950 font-bold shadow-lg"
            >
              <span>Next Level</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-amber-950 font-bold shadow-lg"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isCampaign ? 'Retry' : 'Play Again'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-semibold"
          >
            <Home className="w-4 h-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
