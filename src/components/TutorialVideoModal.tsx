import { Play, RotateCcw, SkipForward, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface TutorialVideoModalProps {
  onComplete: () => void;
  onClose?: () => void;
}

const DURATION_SEC = 9.0;

/**
 * Self-contained 60 FPS animated canvas tutorial video demonstrating
 * the 3-step Gilli Danda gameplay (Aim -> Flip -> Strike in the Green Ring)
 * with zero external video downloads (works 100% offline in PWA & itch.io).
 */
export function TutorialVideoModal({ onComplete, onClose }: TutorialVideoModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let t = elapsed;

    const drawFrame = (timeSec: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Sky gradient (warm golden village evening)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      skyGrad.addColorStop(0, '#3b2640');
      skyGrad.addColorStop(0.55, '#c2653c');
      skyGrad.addColorStop(1, '#f3b366');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h * 0.65);

      // Sun glow
      ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.25, 42, 0, Math.PI * 2);
      ctx.fill();

      // Distant hut silhouette
      ctx.fillStyle = '#5c3824';
      ctx.fillRect(w * 0.08, h * 0.48, 68, 44);
      ctx.beginPath();
      ctx.moveTo(w * 0.06, h * 0.48);
      ctx.lineTo(w * 0.145, h * 0.36);
      ctx.lineTo(w * 0.23, h * 0.48);
      ctx.closePath();
      ctx.fill();

      // Dusty maidan ground
      const groundGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
      groundGrad.addColorStop(0, '#b9834f');
      groundGrad.addColorStop(1, '#7c512c');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);

      // Guchchi pit
      const pitX = w * 0.32;
      const pitY = h * 0.77;
      ctx.fillStyle = '#4a2e16';
      ctx.beginPath();
      ctx.ellipse(pitX, pitY, 22, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Player character (left of pit)
      const px = w * 0.22;
      const py = h * 0.76;
      // Legs
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - 6, py - 34);
      ctx.lineTo(px - 8, py);
      ctx.moveTo(px + 6, py - 34);
      ctx.lineTo(px + 8, py);
      ctx.stroke();

      // Kurta torso
      ctx.fillStyle = '#f5ebd6';
      ctx.beginPath();
      ctx.roundRect(px - 14, py - 74, 28, 42, 8);
      ctx.fill();
      // Gamcha sash
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px - 10, py - 72);
      ctx.lineTo(px + 8, py - 42);
      ctx.stroke();

      // Head + Saffron Pagdi
      ctx.fillStyle = '#a66e46';
      ctx.beginPath();
      ctx.arc(px, py - 88, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(px, py - 97, 15, 7, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Determine step phase
      // 0..2.8s: Aiming
      // 2.8..5.6s: Step 1 Flip + Gilli rises into ring
      // 5.6..9.0s: Step 2 Strike in Green Ring -> Gilli rockets right!
      let dandaAngle = 0.55;
      let gilliX = pitX;
      let gilliY = pitY - 3;
      let gilliRot = 0.2;
      let showRing = false;
      let ringGreen = false;
      let stepTitle = 'STEP 1: AIM YOUR SHOT';
      let actionBadge = 'DRAG / WASD TO AIM';
      let pulseAction = false;

      const ringY = h * 0.48;

      if (timeSec < 2.8) {
        // Dotted aiming arc sweeping gently
        const sweep = Math.sin(timeSec * 2.4) * 18;
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pitX, pitY - 6);
        ctx.quadraticCurveTo(w * 0.56, h * 0.36 + sweep, w * 0.85, h * 0.74);
        ctx.stroke();
        ctx.restore();
      } else if (timeSec < 5.6) {
        const p = (timeSec - 2.8) / 2.8;
        stepTitle = 'STEP 2: TAP ONCE TO FLIP!';
        actionBadge = p < 0.25 ? 'TAP / SPACE NOW!' : 'WAIT FOR THE RING...';
        pulseAction = p < 0.25;

        // Danda flicks upward
        dandaAngle = p < 0.2 ? 0.55 - (p / 0.2) * 1.1 : -0.55 + Math.min(1, (p - 0.2) * 2) * 0.8;

        // Gilli rises smoothly into the target ring
        const rise = Math.min(1, p / 0.85);
        const eased = 1 - Math.pow(1 - rise, 2);
        gilliY = pitY - 3 - eased * (pitY - 3 - ringY);
        gilliRot = timeSec * 9;
        showRing = p > 0.15;
        ringGreen = Math.abs(gilliY - ringY) < 22;
      } else {
        const p = (timeSec - 5.6) / 3.4;
        if (p < 0.22) {
          stepTitle = 'STEP 3: TAP AGAIN IN GREEN RING!';
          actionBadge = 'STRIKE NOW! (SPACE / TAP)';
          pulseAction = true;
          showRing = true;
          ringGreen = true;
          gilliY = ringY;
          dandaAngle = -0.3 + (p / 0.22) * 1.8;
        } else {
          stepTitle = 'SMASH! WATCH IT FLY!';
          actionBadge = 'PERFECT HIT! +420 PTS';
          const flightP = (p - 0.22) / 0.78;
          gilliX = pitX + flightP * (w * 0.65);
          gilliY =
            ringY - Math.sin(Math.min(1, flightP * 1.1) * Math.PI) * (h * 0.34) +
            flightP * (pitY - ringY);
          gilliRot = timeSec * 22;

          // Shockwave ring at strike point
          if (flightP < 0.35) {
            const sp = flightP / 0.35;
            ctx.strokeStyle = `rgba(254, 240, 138, ${1 - sp})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(pitX + 8, ringY, 18 + sp * 45, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Flight trail
          ctx.strokeStyle = 'rgba(253, 213, 132, 0.75)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(pitX, ringY);
          ctx.lineTo(gilliX, gilliY);
          ctx.stroke();
        }
      }

      // Draw Danda in player's hand
      ctx.save();
      ctx.translate(px + 10, py - 52);
      ctx.rotate(dandaAngle);
      ctx.strokeStyle = '#7c4c27';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(48, 22);
      ctx.stroke();
      ctx.restore();

      // Draw 3D-style Glowing Strike Target Ring
      if (showRing) {
        ctx.save();
        ctx.strokeStyle = ringGreen ? '#4ade80' : '#fef08a';
        ctx.lineWidth = ringGreen ? 5 : 3;
        ctx.shadowColor = ringGreen ? '#22c55e' : '#eab308';
        ctx.shadowBlur = ringGreen ? 16 : 8;
        ctx.beginPath();
        ctx.arc(pitX, ringY, ringGreen ? 26 : 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Gilli
      ctx.save();
      ctx.translate(gilliX, gilliY);
      ctx.rotate(gilliRot);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-5, -4);
      ctx.lineTo(5, -4);
      ctx.lineTo(13, 0);
      ctx.lineTo(5, 4);
      ctx.lineTo(-5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-4, -3.5, 8, 7);
      ctx.restore();

      // Top Step Caption Banner inside video
      ctx.fillStyle = 'rgba(28, 25, 23, 0.78)';
      ctx.beginPath();
      ctx.roundRect(14, 14, w - 28, 34, 12);
      ctx.fill();
      ctx.fillStyle = '#fcd34d';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(stepTitle, w / 2, 36);

      // Action Pill inside video
      ctx.fillStyle = pulseAction ? '#22c55e' : 'rgba(28, 25, 23, 0.85)';
      ctx.beginPath();
      ctx.roundRect(w / 2 - 115, h - 46, 230, 32, 16);
      ctx.fill();
      ctx.fillStyle = pulseAction ? '#052e16' : '#fef3c7';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(actionBadge, w / 2, h - 25);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!paused) {
        t = (t + dt) % DURATION_SEC;
        setElapsed(t);
      }
      drawFrame(t);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const handleFinish = () => {
    if (dontShowAgain) {
      try {
        localStorage.setItem('gilli_danda_tutorial_seen_v1', '1');
      } catch {
        // ignore storage errors
      }
    }
    onComplete();
  };

  const progressPct = Math.min(100, (elapsed / DURATION_SEC) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border-2 border-amber-400/60 bg-stone-900 text-amber-50 p-4 sm:p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-amber-300">
              How to Play (Quick Video Guide)
            </h2>
            <p className="text-xs text-amber-200/75">
              Watch 9-second demo: Aim → Tap to Flip → Tap in Green Ring
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-stone-800 text-amber-200"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Animated Tutorial Video Player */}
        <div className="relative rounded-2xl overflow-hidden border border-amber-500/40 bg-stone-950">
          <canvas
            ref={canvasRef}
            width={480}
            height={270}
            className="w-full h-auto block cursor-pointer"
            onClick={() => setPaused((p) => !p)}
          />

          {/* Video Timeline Bar */}
          <div className="bg-stone-950/90 px-3 py-2 flex items-center gap-2.5 border-t border-stone-800">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="text-xs font-bold text-amber-300 hover:text-amber-200"
            >
              {paused ? 'PLAY' : 'PAUSE'}
            </button>
            <div className="flex-1 h-1.5 rounded-full bg-stone-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-none"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-[11px] font-mono text-stone-400">
              0:0{Math.floor(elapsed)} / 0:09
            </span>
          </div>
        </div>

        {/* Controls Footer */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
            <span>Don&apos;t show automatically next time</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                setElapsed(0);
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-semibold text-amber-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-amber-950 font-extrabold text-sm shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Let&apos;s Play!</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
