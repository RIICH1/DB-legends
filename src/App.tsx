import { useEffect, useState } from 'react';
import { CalendarCheck, LayoutGrid, UserCog } from 'lucide-react';
import { EQUIPMENT_PRESETS, INITIAL_CATALOG } from './data/catalog';
import {
  clearAllData,
  deleteRosterUnit,
  getDefaultAccount,
  loadAllData,
  replaceAllData,
  saveAccount,
  upsertRosterUnit,
} from './db/indexedDb';
import { CajaView } from './components/CajaView';
import { CuentaView } from './components/CuentaView';
import { HoyView } from './components/HoyView';
import type {
  AccountState,
  AppTab,
  BackupPayload,
  FocusMode,
  OwnedCharacter,
} from './types';
import { getTodayKey, isBackupOverdue } from './utils/coach';

const STARTER_IDS = [
  { id: 'ul-ssj4-gogeta', stars: 5, zenkai: 0, level: 2500, eqIds: ['eq-plat-warrior', 'eq-fusion-potara'] },
  { id: 'll-super-vegito-fuse', stars: 6, zenkai: 0, level: 3000, eqIds: ['eq-fusion-potara'] },
  { id: 'll-cmz', stars: 7, zenkai: 3, level: 3500, eqIds: [] },
  { id: 'll-dragon-fist', stars: 4, zenkai: 0, level: 2000, eqIds: [] },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('hoy');
  const [account, setAccount] = useState<AccountState>(getDefaultAccount);
  const [roster, setRoster] = useState<OwnedCharacter[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const notify = (text: string, tone: 'ok' | 'warn' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2600);
  };

  useEffect(() => {
    let active = true;
    loadAllData()
      .then((data) => {
        if (!active) return;
        setAccount(data.account);
        setRoster(data.roster);
      })
      .catch(() => {
        // Fallback gracefully to in-memory defaults if IndexedDB is blocked
      })
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateAccount = (patch: Partial<AccountState>) => {
    setAccount((prev) => {
      const next: AccountState = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      void saveAccount(next);
      return next;
    });
  };

  const handleChangeFocus = (mode: FocusMode) => {
    handleUpdateAccount({ focusMode: mode });
  };

  const handleToggleTask = (taskId: string) => {
    const today = getTodayKey();
    setAccount((prev) => {
      const current = new Set(prev.completedTasksByDate[today] ?? []);
      if (current.has(taskId)) current.delete(taskId);
      else current.add(taskId);
      const next: AccountState = {
        ...prev,
        completedTasksByDate: {
          ...prev.completedTasksByDate,
          [today]: Array.from(current),
        },
        updatedAt: new Date().toISOString(),
      };
      void saveAccount(next);
      return next;
    });
  };

  const handleUpsertUnit = (unit: OwnedCharacter) => {
    setRoster((prev) => {
      const idx = prev.findIndex((u) => u.id === unit.id);
      if (idx === -1) return [...prev, unit];
      const next = [...prev];
      next[idx] = unit;
      return next;
    });
    void upsertRosterUnit(unit);
  };

  const handleRemoveUnit = (id: string) => {
    setRoster((prev) => prev.filter((u) => u.id !== id));
    void deleteRosterUnit(id);
    notify('Personaje quitado de MI CAJA.', 'ok');
  };

  const handleQuickAddStarter = () => {
    const now = new Date().toISOString();
    const starters: OwnedCharacter[] = STARTER_IDS.map((s) => ({
      id: s.id,
      stars: s.stars,
      zenkai: s.zenkai,
      level: s.level,
      equipment: EQUIPMENT_PRESETS.filter((eq) => s.eqIds.includes(eq.id)),
      artsBoost: s.id === 'ul-ssj4-gogeta',
      notes: '',
      updatedAt: now,
    }));
    setRoster(starters);
    for (const u of starters) {
      void upsertRosterUnit(u);
    }
    notify('4 unidades cargadas para probar HOY.', 'ok');
  };

  const handleImportBackup = async (payload: BackupPayload) => {
    await replaceAllData(payload);
    setAccount(payload.account);
    setRoster(payload.roster);
  };

  const handleResetAll = async () => {
    await clearAllData();
    setAccount(getDefaultAccount());
    setRoster([]);
    setEditingUnitId(null);
  };

  const handleSelectUnitForEdit = (catalogId: string) => {
    setEditingUnitId(catalogId);
    setActiveTab('caja');
  };

  const overdue = isBackupOverdue(account.lastBackupAt, roster.length);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="mx-auto flex min-h-screen max-w-[480px] flex-col bg-black sm:border-x sm:border-[#1B1B20]">
        {/* Header */}
        <header className="safe-pt sticky top-0 z-30 border-b border-[#19191E] bg-black/95 px-4 pb-3 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wider text-white">
                Legends <span className="text-[#FFD60A]">Coach</span>
              </h1>
              <p className="mt-1 font-mono-num text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                {activeTab === 'hoy' && 'Qué jugar hoy y qué evitar'}
                {activeTab === 'caja' && `MI CAJA · ${roster.length} unidades`}
                {activeTab === 'cuenta' && 'Cuenta y respaldo JSON'}
              </p>
            </div>
            <div className="rounded-lg border border-[#232329] bg-[#0B0B0D] px-2.5 py-1.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-zinc-300">
              {account.focusMode}
            </div>
          </div>
        </header>

        {/* Main view */}
        <main className="flex-1 px-4 pt-4 pb-24">
          {!hydrated ? (
            <div className="flex h-48 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#FFD60A] border-t-transparent" />
            </div>
          ) : activeTab === 'hoy' ? (
            <HoyView
              catalog={INITIAL_CATALOG}
              roster={roster}
              account={account}
              onChangeFocus={handleChangeFocus}
              onToggleTask={handleToggleTask}
              onNavigate={setActiveTab}
              onQuickAddStarter={handleQuickAddStarter}
              onSelectUnitForEdit={handleSelectUnitForEdit}
            />
          ) : activeTab === 'caja' ? (
            <CajaView
              catalog={INITIAL_CATALOG}
              roster={roster}
              editingUnitId={editingUnitId}
              onSetEditingUnitId={setEditingUnitId}
              onUpsertUnit={handleUpsertUnit}
              onRemoveUnit={handleRemoveUnit}
            />
          ) : (
            <CuentaView
              catalog={INITIAL_CATALOG}
              roster={roster}
              account={account}
              onUpdateAccount={handleUpdateAccount}
              onBackupExported={() =>
                handleUpdateAccount({ lastBackupAt: new Date().toISOString() })
              }
              onImportBackup={handleImportBackup}
              onResetAll={handleResetAll}
              onNotify={notify}
            />
          )}
        </main>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 w-[90%] max-w-[420px] -translate-x-1/2">
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-center text-xs font-semibold shadow-2xl ${
                toast.tone === 'warn'
                  ? 'border-[#FF9F0A]/50 bg-[#1A1205] text-[#FFD60A]'
                  : 'border-[#30D158]/40 bg-[#0B120D] text-[#30D158]'
              }`}
            >
              {toast.text}
            </div>
          </div>
        )}

        {/* Fixed Bottom Navigation */}
        <nav
          aria-label="Navegación principal"
          className="safe-pb fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-[#1E1E24] bg-black/95 px-2 pt-2 backdrop-blur-md"
        >
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('hoy')}
              className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
                activeTab === 'hoy' ? 'text-[#FFD60A]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <CalendarCheck className="h-5 w-5" />
              <span className="font-mono-num text-[10px] font-bold tracking-wider">HOY</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('caja')}
              className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
                activeTab === 'caja' ? 'text-[#FFD60A]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <LayoutGrid className="h-5 w-5" />
              <span className="font-mono-num text-[10px] font-bold tracking-wider">MI CAJA</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cuenta')}
              className={`relative flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
                activeTab === 'cuenta' ? 'text-[#FFD60A]' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <div className="relative">
                <UserCog className="h-5 w-5" />
                {overdue && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-[#FF9F0A]" />
                )}
              </div>
              <span className="font-mono-num text-[10px] font-bold tracking-wider">CUENTA</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
