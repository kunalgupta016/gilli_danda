import { useEffect, useRef } from 'react';
import { GilliDandaEngine } from '../game/GilliDandaEngine';
import type { GameSettings, HudSnapshot } from '../types/game';

interface GameCanvasProps {
  settings: GameSettings;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onEngineReady: (engine: GilliDandaEngine) => void;
}

export function GameCanvas({ settings, onHudUpdate, onEngineReady }: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GilliDandaEngine | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new GilliDandaEngine(el, settings, onHudUpdate);
    engineRef.current = engine;
    onEngineReady(engine);
    void engine.init();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount once; settings updates go through engine.updateSettings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full overflow-hidden select-none touch-none"
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
