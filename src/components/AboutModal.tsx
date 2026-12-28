import { X } from 'lucide-react';

interface AboutModalProps {
  onClose: () => void;
}

export function AboutModal({ onClose }: AboutModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-2 border-amber-400/50 bg-stone-900 text-amber-50 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-amber-300">About Gilli Danda</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-800 text-amber-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-amber-100/90 leading-relaxed">
          <p>
            <strong>Gilli Danda – The Village Legend</strong> brings the beloved traditional
            Indian rural sport into full 3D with real-time rigid-body physics.
          </p>
          <p>
            Play in a sunlit or golden-evening Indian village surrounded by{' '}
            <em>kachche ghar</em>, neem and banyan trees, agricultural fields, a village well,
            bullock cart, and <em>charpais</em>.
          </p>
          <p className="text-xs text-stone-400 pt-2 border-t border-stone-800">
            Built with Three.js, Rapier 3D Physics, React, TypeScript, procedural Web Audio,
            and full offline PWA support.
          </p>
          <a
            href="https://kunalgupta.itch.io/gilli-danda"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 underline"
          >
            View on itch.io →
          </a>
        </div>
      </div>
    </div>
  );
}
