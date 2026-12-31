import type { ReactNode } from 'react';
import { CalendarCheck, LayoutGrid, Settings } from 'lucide-react';
import type { AppTab } from '../types';
import { TopBar } from './TopBar';

interface AppLayoutProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  playerLevel: number;
  playerName: string;
  diamonds: number;
  favoriteCharacter?: { name: string; image?: string };
  onOpenSettings: () => void;
  backupOverdue: boolean;
  toast: { text: string; tone: 'ok' | 'warn' } | null;
  children: ReactNode;
}

export function AppLayout({
  activeTab,
  onSelectTab,
  playerLevel,
  playerName,
  diamonds,
  favoriteCharacter,
  onOpenSettings,
  backupOverdue,
  toast,
  children,
}: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col bg-black sm:border-x sm:border-[#1B1B20]">
        <TopBar
          playerLevel={playerLevel}
          playerName={playerName}
          diamonds={diamonds}
          favoriteCharacter={favoriteCharacter}
          onOpenSettings={onOpenSettings}
        />

        <main className="flex-1 px-4 pt-4 pb-24">{children}</main>

        {toast && (
          <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[90%] max-w-[420px] -translate-x-1/2">
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-center text-xs font-semibold shadow-2xl ${
                toast.tone === 'warn'
                  ? 'border-[#FF9F0A]/50 bg-[#1A1205] text-[#FACC15]'
                  : 'border-[#30D158]/40 bg-[#0B120D] text-[#30D158]'
              }`}
            >
              {toast.text}
            </div>
          </div>
        )}

        <nav
          aria-label="Navegación principal"
          className="safe-pb fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-zinc-800 bg-black/95 px-2 pt-2 backdrop-blur-md"
        >
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              aria-label="Ir a HOY"
              aria-current={activeTab === 'hoy' ? 'page' : undefined}
              onClick={() => onSelectTab('hoy')}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition ${
                activeTab === 'hoy' ? 'text-[#FACC15]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span
                className={`absolute top-0 h-0.5 w-8 rounded-full bg-[#FACC15] transition-opacity ${
                  activeTab === 'hoy' ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <CalendarCheck className="h-5 w-5" />
              <span className="font-mono-num text-[10px] font-bold tracking-wider">HOY</span>
            </button>

            <button
              type="button"
              aria-label="Ir a MI CAJA"
              aria-current={activeTab === 'caja' ? 'page' : undefined}
              onClick={() => onSelectTab('caja')}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition ${
                activeTab === 'caja' ? 'text-[#FACC15]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span
                className={`absolute top-0 h-0.5 w-8 rounded-full bg-[#FACC15] transition-opacity ${
                  activeTab === 'caja' ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <LayoutGrid className="h-5 w-5" />
              <span className="font-mono-num text-[10px] font-bold tracking-wider">MI CAJA</span>
            </button>

            <button
              type="button"
              aria-label="Ir a SETTINGS"
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              onClick={() => onSelectTab('settings')}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition ${
                activeTab === 'settings' ? 'text-[#FACC15]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span
                className={`absolute top-0 h-0.5 w-8 rounded-full bg-[#FACC15] transition-opacity ${
                  activeTab === 'settings' ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <div className="relative">
                <Settings className="h-5 w-5" />
                {backupOverdue && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#FF9F0A]" />
                )}
              </div>
              <span className="font-mono-num text-[10px] font-bold tracking-wider">SETTINGS</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
