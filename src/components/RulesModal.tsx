import { X } from 'lucide-react';

interface RulesModalProps {
  onClose: () => void;
}

export function RulesModal({ onClose }: RulesModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border-2 border-amber-400/50 bg-stone-900 text-amber-50 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-amber-300">Traditional Gilli Danda Rules</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-800 text-amber-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-amber-100/90 leading-relaxed">
          <section>
            <h3 className="font-bold text-amber-300 mb-1">1. How to Play (2-Step Shot)</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Position &amp; Aim:</strong> Use <code>WASD</code> (or mobile joystick) to
                position near the <em>Guchchi</em> pit, and drag the camera to aim down the village
                maidan.
              </li>
              <li>
                <strong>Step 1 — Flick:</strong> Tap <code>Space</code> or <code>Click</code> (or
                the Flick button) to pop the wooden gilli into the air.
              </li>
              <li>
                <strong>Step 2 — Strike:</strong> While the gilli is airborne, watch the Strike
                Timing bar and press <code>Space</code> or <code>Click</code> in the gold zone to
                launch it across the village!
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-bold text-amber-300 mb-1">2. Scoring in Dandas</h3>
            <p>
              Just like traditional village play, distance is measured from the <em>Guchchi</em>{' '}
              pit to where the gilli stops rolling. Every <strong>0.75 meters = 1 Danda</strong>.
              Hitting past 25m earns a traditional +10 bonus!
            </p>
          </section>

          <section>
            <h3 className="font-bold text-amber-300 mb-1">3. Outs &amp; Rule Variations</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Catch Out:</strong> If the opponent catches the gilli before it touches the
                ground, you are immediately OUT!
              </li>
              <li>
                <strong>Missed Strikes:</strong> You get up to 3 attempts to strike the flicked
                gilli cleanly. Missing all 3 counts as an Out.
              </li>
              <li>
                <strong>Classic Kutti-Danda:</strong> 3 Outs per player, highest Danda score wins.
              </li>
              <li>
                <strong>Distance Duel:</strong> 5 rounds per player, highest total distance wins.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
