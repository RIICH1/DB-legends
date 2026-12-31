import { type ChangeEvent, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { ALL_TAGS } from '../data/catalog';
import type {
  AccountState,
  BackupPayload,
  CatalogCharacter,
  OwnedCharacter,
} from '../types';
import {
  createBackupPayload,
  exportBackupJson,
  validateBackupJson,
} from '../utils/backup';
import { buildDailyPlan, getDaysSinceBackup, isBackupOverdue } from '../utils/coach';

interface CuentaViewProps {
  catalog: CatalogCharacter[];
  roster: OwnedCharacter[];
  account: AccountState;
  onUpdateAccount: (patch: Partial<AccountState>) => void;
  onBackupExported: () => void;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
  onResetAll: () => Promise<void>;
  onNotify: (msg: string, tone?: 'ok' | 'warn') => void;
}

export function CuentaView({
  catalog,
  roster,
  account,
  onUpdateAccount,
  onBackupExported,
  onImportBackup,
  onResetAll,
  onNotify,
}: CuentaViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const plan = buildDailyPlan(catalog, roster, account);
  const overdue = isBackupOverdue(account.lastBackupAt, roster.length);
  const daysSince = getDaysSinceBackup(account.lastBackupAt);

  const handleExport = async () => {
    try {
      const payload = createBackupPayload(account, roster);
      const res = await exportBackupJson(payload);
      onBackupExported();
      onNotify(
        res.method === 'share'
          ? 'Respaldo compartido correctamente.'
          : `Descargado ${res.fileName}`,
        'ok',
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      onNotify('No se pudo exportar el respaldo JSON.', 'warn');
    }
  };

  const handleSelectImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const validated = validateBackupJson(text);
      setPendingImport(validated);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Archivo JSON inválido.', 'warn');
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    await onImportBackup(pendingImport);
    setPendingImport(null);
    onNotify(`Cuenta restaurada (${pendingImport.roster.length} personajes).`, 'ok');
  };

  const formattedLastBackup = account.lastBackupAt
    ? new Date(account.lastBackupAt).toLocaleDateString('es-AR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Nunca';

  return (
    <div className="space-y-4 pb-6">
      {/* Profile Card */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
          Perfil de cuenta
        </h2>
        <div className="mt-3 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-400">Nombre</label>
            <input
              type="text"
              value={account.profileName}
              onChange={(e) => onUpdateAccount({ profileName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#232329] bg-black px-3 py-2 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-400">
              Tag principal (prioridad de sinergia)
            </label>
            <select
              value={account.mainTag}
              onChange={(e) => onUpdateAccount({ mainTag: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#232329] bg-black px-3 py-2 text-sm text-white focus:border-[#FFD60A] focus:outline-none"
            >
              {ALL_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 p-2.5">
            <p className="font-mono-num text-[10px] text-zinc-500">Unidades</p>
            <p className="font-display text-xl font-extrabold text-white">
              {plan.stats.ownedCount}/{plan.stats.catalogCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 p-2.5">
            <p className="font-mono-num text-[10px] text-zinc-500">Prom. ★</p>
            <p className="font-display text-xl font-extrabold text-[#FFD60A]">
              {plan.stats.avgStars}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 p-2.5">
            <p className="font-mono-num text-[10px] text-zinc-500">ULTRA</p>
            <p className="font-display text-xl font-extrabold text-white">
              {plan.stats.ultraCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 p-2.5">
            <p className="font-mono-num text-[10px] text-zinc-500">LL</p>
            <p className="font-display text-xl font-extrabold text-indigo-300">
              {plan.stats.llCount}
            </p>
          </div>
        </div>
      </section>

      {/* JSON Backup section (mirrors README exactly) */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Respaldo de tu caja (JSON)
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Todo se guarda automáticamente en IndexedDB. Exportá una copia externa cada semana.
            </p>
          </div>
          {overdue ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#FF9F0A]" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#30D158]" />
          )}
        </div>

        <div
          className={`mt-3 rounded-xl border p-3 text-xs ${
            overdue
              ? 'border-[#FF9F0A]/40 bg-[#1A1205] text-[#FFD60A]'
              : 'border-[#1E1E24] bg-black/60 text-zinc-300'
          }`}
        >
          <span className="font-semibold">Último respaldo:</span> {formattedLastBackup}
          {daysSince !== null && ` (hace ${daysSince} ${daysSince === 1 ? 'día' : 'días'})`}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFD60A] px-4 py-3 text-sm font-bold text-black transition active:scale-[0.98]"
          >
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
              <Share2 className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Exportar / Compartir JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#2C2C35] bg-[#141418] px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            <Upload className="h-4 w-4 text-[#FFD60A]" />
            Importar archivo JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleSelectImport}
            className="hidden"
          />
        </div>

        {/* Inline confirmation for JSON import */}
        {pendingImport && (
          <div className="mt-3 rounded-xl border border-[#FFD60A]/40 bg-[#121008] p-3.5">
            <p className="text-sm font-bold text-[#FFD60A]">Confirmar restauración</p>
            <p className="mt-1 text-xs text-zinc-300">
              Se restaurará la cuenta <span className="font-semibold text-white">{pendingImport.account.profileName}</span>{' '}
              con <span className="font-semibold text-white">{pendingImport.roster.length}</span> personajes.
              Esto reemplaza tu caja actual en IndexedDB.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={confirmImport}
                className="flex-1 rounded-lg bg-[#FFD60A] py-2 text-xs font-bold text-black"
              >
                Restaurar ahora
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-lg border border-[#2C2C35] bg-black px-3 py-2 text-xs font-semibold text-zinc-300"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Reset local data */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide text-zinc-300">
          Datos locales
        </h3>
        <p className="mt-1 text-xs text-zinc-500">
          Borra tu perfil y MI CAJA guardados en este navegador. Exportá un respaldo JSON antes si querés conservarlos.
        </p>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#FF453A]/35 bg-[#160B0A] px-3.5 py-2.5 text-xs font-bold text-[#FF453A]"
          >
            <Trash2 className="h-4 w-4" />
            Reiniciar datos locales
          </button>
        ) : (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await onResetAll();
                setConfirmReset(false);
                onNotify('Datos locales reiniciados.', 'ok');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF453A] px-3.5 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Confirmar borrado
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-xl border border-[#2C2C35] bg-black px-3 py-2 text-xs font-semibold text-zinc-300"
            >
              Cancelar
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
