import { useRef, useState } from 'react';
import type { GilliDandaEngine } from '../game/GilliDandaEngine';
import type { TurnPhase } from '../types/game';

interface MobileControlsProps {
  engine: GilliDandaEngine | null;
  phase: TurnPhase;
  isAITurn: boolean;
}

export function MobileControls({ engine, phase, isAITurn }: MobileControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const lookDragDist = useRef(0);

  if (phase === 'menu' || phase === 'match-over') return null;

  const actionLabel =
    phase === 'positioning'
      ? 'FLICK'
      : phase === 'airborne-flick'
        ? 'STRIKE!'
        : 'WAIT';

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    engine?.setMobileJoystick(kx / maxR, ky / maxR);
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-end">
      {/* Camera Swipe + Tap-to-Action Zone across upper/middle screen */}
      <div
        className="absolute inset-x-0 top-20 bottom-36 pointer-events-auto"
        onTouchStart={(e) => {
          if (lookTouchId.current === null && e.changedTouches.length > 0) {
            const t = e.changedTouches[0];
            lookTouchId.current = t.identifier;
            lastLook.current = { x: t.clientX, y: t.clientY };
            lookDragDist.current = 0;
          }
        }}
        onTouchMove={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchId.current) {
              const dx = t.clientX - lastLook.current.x;
              const dy = t.clientY - lastLook.current.y;
              lookDragDist.current += Math.hypot(dx, dy);
              lastLook.current = { x: t.clientX, y: t.clientY };
              engine?.addMobileLookDelta(dx, dy);
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchId.current) {
              lookTouchId.current = null;
              if (lookDragDist.current < 10 && !isAITurn) {
                engine?.triggerMobileAction(true);
                engine?.triggerMobileAction(false);
              }
            }
          }
        }}
      />

      {/* Bottom Touch Controls */}
      <div className="relative flex items-end justify-between px-4 pb-5 pointer-events-none">
        {/* Virtual Joystick */}
        <div
          ref={joyRef}
          className="pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-amber-950/45 border-2 border-amber-300/40 backdrop-blur-sm flex items-center justify-center touch-none"
          onTouchStart={(e) => {
            if (joyTouchId.current === null && e.changedTouches.length > 0) {
              const t = e.changedTouches[0];
              joyTouchId.current = t.identifier;
              updateJoystick(t.clientX, t.clientY);
            }
          }}
          onTouchMove={(e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === joyTouchId.current) {
                updateJoystick(t.clientX, t.clientY);
              }
            }
          }}
          onTouchEnd={(e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === joyTouchId.current) {
                joyTouchId.current = null;
                setKnob({ x: 0, y: 0 });
                engine?.setMobileJoystick(0, 0);
              }
            }
          }}
        >
          <div
            className="w-12 h-12 rounded-full bg-amber-400/85 border-2 border-amber-100 shadow-lg"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>

        {/* Large Flick / Strike Action Button */}
        <button
          type="button"
          disabled={isAITurn || (phase !== 'positioning' && phase !== 'airborne-flick')}
          onTouchStart={(e) => {
            e.preventDefault();
            engine?.triggerMobileAction(true);
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            engine?.triggerMobileAction(false);
          }}
          className={`pointer-events-auto w-24 h-24 rounded-full font-bold text-base tracking-wide shadow-2xl border-4 transition-transform active:scale-95 ${
            phase === 'airborne-flick' && !isAITurn
              ? 'bg-gradient-to-br from-orange-500 to-red-600 border-amber-200 text-white animate-pulse'
              : phase === 'positioning' && !isAITurn
                ? 'bg-gradient-to-br from-amber-500 to-orange-600 border-amber-200 text-amber-950'
                : 'bg-stone-800/60 border-stone-500/40 text-stone-300'
          }`}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
