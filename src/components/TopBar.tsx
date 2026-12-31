import { Gem } from 'lucide-react';

interface TopBarProps {
  playerLevel: number;
  playerName: string;
  diamonds: number;
  favoriteCharacter?: { name: string; image?: string };
  onOpenSettings: () => void;
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'DB';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function TopBar({
  playerLevel,
  playerName,
  diamonds,
  favoriteCharacter,
  onOpenSettings,
}: TopBarProps) {
  const displayName = playerName.trim() || 'Tocá para editar';
  const initials = getInitials(playerName);
  const avatarKey = favoriteCharacter?.image ?? favoriteCharacter?.name ?? initials;

  return (
    <header className="safe-pt sticky top-0 z-50 border-b border-zinc-800 bg-black/95 px-4 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between gap-3">
        {/* Left + Center clickable area -> Settings (favorite picker) */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Abrir configuración y cambiar personaje favorito"
          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left transition active:opacity-80"
        >
          {/* 48x48 yellow-bordered circle with NVZ badge below */}
          <div className="relative flex shrink-0 flex-col items-center">
            <div
              key={avatarKey}
              className="fav-fade flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[#FACC15] bg-zinc-950"
            >
              {favoriteCharacter?.image ? (
                <img
                  src={favoriteCharacter.image}
                  alt={favoriteCharacter.name}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <span className="font-display text-lg font-extrabold tracking-wide text-[#FACC15]">
                  {initials}
                </span>
              )}
            </div>
            <span className="absolute -bottom-1.5 rounded-full border border-zinc-700 bg-black px-1.5 py-px font-mono-num text-[9px] font-bold leading-none text-white">
              NVZ {playerLevel}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-2xl font-extrabold uppercase leading-none tracking-wide text-white">
              {displayName}
            </p>
            {favoriteCharacter && (
              <p className="mt-1 truncate font-mono-num text-[10px] text-zinc-400">
                {favoriteCharacter.name}
              </p>
            )}
          </div>
        </button>

        {/* Right: Diamonds chip */}
        <div
          aria-label={`${diamonds} diamantes`}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-950/35 px-2.5 py-1 font-mono-num text-xs font-bold text-[#38BDF8]"
        >
          <Gem className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
          <span>{diamonds.toLocaleString('es-AR')}</span>
        </div>
      </div>
    </header>
  );
}
