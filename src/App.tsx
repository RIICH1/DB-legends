import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppLayout } from './components/AppLayout';
import { CajaView } from './components/CajaView';
import { CuentaView } from './components/CuentaView';
import { HoyView } from './components/HoyView';
import { UpdateBanner } from './components/UpdateBanner';
import { EQUIPMENT_PRESETS, INITIAL_CATALOG } from './data/catalog';
import { useAutoUpdater } from './hooks/useAutoUpdater';
import {
  clearAllData,
  deleteRosterUnit,
  getDefaultAccount,
  loadAllData,
  replaceAllData,
  saveAccount,
  upsertRosterUnit,
} from './db/indexedDb';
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

  const notify = useCallback((text: string, tone: 'ok' | 'warn' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2600);
  }, []);

  const updater = useAutoUpdater(notify);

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

  const favoriteCharacter = useMemo(() => {
    const found = INITIAL_CATALOG.find((c) => c.id === account.favoriteCharacterId);
    if (!found) return undefined;
    return { name: found.name, image: found.image };
  }, [account.favoriteCharacterId]);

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

  const handleOpenSettings = () => {
    setActiveTab('settings');
    window.setTimeout(() => {
      document
        .getElementById('favorite-character-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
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
    <AppLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      playerLevel={account.playerLevel ?? 0}
      playerName={account.profileName}
      diamonds={account.diamonds ?? 0}
      favoriteCharacter={favoriteCharacter}
      onOpenSettings={handleOpenSettings}
      backupOverdue={overdue}
      toast={toast}
    >
      <UpdateBanner
        status={updater.status}
        progress={updater.progress}
        pendingVersion={updater.pendingVersion}
        onRestart={() => {
          void updater.restartApp();
        }}
      />
      {!hydrated ? (
        <div className="space-y-3" aria-label="Cargando datos locales">
          <div className="h-28 animate-pulse rounded-2xl border border-[#1E1E24] bg-[#0B0B0D]" />
          <div className="h-20 animate-pulse rounded-xl border border-[#1E1E24] bg-[#0B0B0D]" />
          <div className="h-20 animate-pulse rounded-xl border border-[#1E1E24] bg-[#0B0B0D]" />
          <div className="h-20 animate-pulse rounded-xl border border-[#1E1E24] bg-[#0B0B0D]" />
        </div>
      ) : (
        <div key={activeTab} className="tab-enter">
          {activeTab === 'hoy' ? (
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
              mainTag={account.mainTag}
              focusMode={account.focusMode}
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
        </div>
      )}
    </AppLayout>
  );
}
