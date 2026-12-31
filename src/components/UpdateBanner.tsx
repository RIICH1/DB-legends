import { Download, RefreshCw } from 'lucide-react';
import type { UpdaterStatus } from '../hooks/useAutoUpdater';

interface UpdateBannerProps {
  status: UpdaterStatus;
  progress: number;
  pendingVersion: string | null;
  onRestart: () => void;
}

export function UpdateBanner({
  status,
  progress,
  pendingVersion,
  onRestart,
}: UpdateBannerProps) {
  if (status === 'idle') return null;

  if (status === 'downloading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mb-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
            <Download className="h-3.5 w-3.5 text-[#FACC15]" />
            Actualizando {progress}%
          </span>
          <span className="font-mono-num text-[10px] text-zinc-500">OTA</span>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-[#FACC15] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-[#FACC15]/45 bg-[#161306] px-3.5 py-2.5"
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#FACC15]">
          Reiniciá para aplicar la actualización
          {pendingVersion ? ` v${pendingVersion}` : ''}
        </p>
        <p className="text-[10px] text-zinc-400">Tu caja e IndexedDB se conservan intactos.</p>
      </div>
      <button
        type="button"
        onClick={onRestart}
        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#FACC15] px-3 text-xs font-bold text-black transition active:scale-95"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Reiniciar
      </button>
    </div>
  );
}
