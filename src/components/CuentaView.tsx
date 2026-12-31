import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Gem,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Star,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { ALL_TAGS, ELEMENT_META, RARITY_META } from '../data/catalog';
import type {
  AccountState,
  BackupPayload,
  CatalogCharacter,
  OwnedCharacter,
  PlayStyle,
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

const PLAY_STYLES: readonly PlayStyle[] = ['Casual', 'Competitivo', 'Hardcore'];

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
  const [showFavPicker, setShowFavPicker] = useState(false);
  const [favQuery, setFavQuery] = useState('');

  const favoriteCharacter = useMemo(
    () => catalog.find((c) => c.id === account.favoriteCharacterId) ?? null,
    [catalog, account.favoriteCharacterId],
  );

  const filteredFavorites = useMemo(() => {
    const q = favQuery.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((c) =>
      `${c.name} ${c.code} ${c.tags.join(' ')}`.toLowerCase().includes(q),
    );
  }, [catalog, favQuery]);

  // Local buffered state for 400ms debounced resource auto-save
  const [nameDraft, setNameDraft] = useState(account.profileName);
  const [levelDraft, setLevelDraft] = useState(account.playerLevel ?? 0);
  const [diamondsDraft, setDiamondsDraft] = useState(account.diamonds ?? 0);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    setNameDraft(account.profileName);
    setLevelDraft(account.playerLevel ?? 0);
    setDiamondsDraft(account.diamonds ?? 0);
  }, [account.profileName, account.playerLevel, account.diamonds]);

  const scheduleSave = (patch: Partial<AccountState>) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      onUpdateAccount(patch);
      debounceRef.current = null;
    }, 400);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const plan = buildDailyPlan(catalog, roster, account);
  const overdue = isBackupOverdue(account.lastBackupAt, roster.length);
  const daysSince = getDaysSinceBackup(account.lastBackupAt);

  const initials = (nameDraft.trim() || 'R').slice(0, 2).toUpperCase();
  const hasEmptyResources = levelDraft === 0 && diamondsDraft === 0;

  const updateNumericField = (field: 'playerLevel' | 'diamonds', value: number) => {
    const clean = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
    if (field === 'playerLevel') setLevelDraft(clean);
    if (field === 'diamonds') setDiamondsDraft(clean);
    scheduleSave({ [field]: clean });
  };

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
      {/* Personaje Favorito (mirrors into global TopBar) */}
      <section
        id="favorite-character-section"
        className="scroll-mt-24 rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
            Personaje favorito
          </h2>
          {account.legendsRanking && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#FACC15]/40 bg-[#FACC15]/15 px-2 py-1 font-mono-num text-[10px] font-bold text-[#FACC15]">
              <Trophy className="h-3 w-3" />
              LR
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3.5">
          <div className="fav-fade flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#FACC15] bg-black">
            {favoriteCharacter?.image ? (
              <img
                src={favoriteCharacter.image}
                alt={favoriteCharacter.name}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <span className="font-display text-2xl font-extrabold text-[#FACC15]">
                {initials}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            {favoriteCharacter ? (
              <>
                <p className="truncate font-display text-2xl font-extrabold leading-tight text-white">
                  {favoriteCharacter.name}
                </p>
                <p className="font-mono-num text-[11px] text-zinc-400">
                  {favoriteCharacter.code} · {RARITY_META[favoriteCharacter.rarity].short}
                </p>
              </>
            ) : (
              <p className="text-xs leading-snug text-zinc-400">
                Sin favorito — elegí uno para que aparezca en el header.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setFavQuery('');
              setShowFavPicker(true);
            }}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#FACC15] px-3.5 text-xs font-bold text-black transition active:scale-95"
          >
            Cambiar favorito
          </button>
        </div>
      </section>

      {/* Resources & editable name */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <div className="mb-3">
          <label
            htmlFor="profile-name-input"
            className="block text-xs font-semibold text-zinc-400"
          >
            Nombre del jugador
          </label>
          <input
            id="profile-name-input"
            type="text"
            value={nameDraft}
            onChange={(e) => {
              setNameDraft(e.target.value);
              scheduleSave({ profileName: e.target.value });
            }}
            placeholder="RIICHI"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-[#232329] bg-black px-3 text-sm font-bold text-white placeholder:text-zinc-600 focus:border-[#FACC15] focus:outline-none"
          />
        </div>

        {/* 3 resource chips */}
        <div className="grid grid-cols-1 gap-2.5">
          {/* Nivel */}
          <div className="rounded-xl border border-[#26262F] bg-black p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Star className="h-4 w-4 text-[#FACC15]" />
                <span className="text-xs font-semibold text-zinc-300">Nivel</span>
                {levelDraft === 0 && (
                  <span className="text-[10px] text-zinc-500">Tocá para editar</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Bajar nivel"
                  onClick={() => updateNumericField('playerLevel', Math.max(0, levelDraft - 1))}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262F] bg-[#121216] text-zinc-200 active:scale-95"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Nivel de cuenta"
                  value={levelDraft}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    updateNumericField('playerLevel', digits ? Number(digits) : 0);
                  }}
                  className="min-h-[44px] w-16 rounded-xl border border-[#26262F] bg-[#0E0E12] px-2 text-center font-mono-num text-sm font-bold text-[#FACC15] focus:border-[#FACC15] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Subir nivel"
                  onClick={() => updateNumericField('playerLevel', levelDraft + 1)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262F] bg-[#121216] text-zinc-200 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Diamantes */}
          <div className="rounded-xl border border-[#26262F] bg-black p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gem className="h-4 w-4 text-sky-400" />
                <span className="text-xs font-semibold text-zinc-300">Diamantes</span>
                {diamondsDraft === 0 && (
                  <span className="text-[10px] text-zinc-500">Tocá para editar</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Restar 100 diamantes"
                  onClick={() => updateNumericField('diamonds', Math.max(0, diamondsDraft - 100))}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262F] bg-[#121216] text-zinc-200 active:scale-95"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Cantidad de diamantes"
                  value={diamondsDraft}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    updateNumericField('diamonds', digits ? Number(digits) : 0);
                  }}
                  className="min-h-[44px] w-20 rounded-xl border border-[#26262F] bg-[#0E0E12] px-2 text-center font-mono-num text-sm font-bold text-sky-300 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Sumar 100 diamantes"
                  onClick={() => updateNumericField('diamonds', diamondsDraft + 100)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262F] bg-[#121216] text-zinc-200 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {hasEmptyResources && (
          <p className="mt-2.5 text-center text-[11px] text-zinc-500">
            Copiá tus números desde el juego: se guardan solos al editar.
          </p>
        )}
      </section>

      {/* Synergy Row */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4 space-y-3.5">
        <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
          Sinergias y perfil
        </h3>

        <div>
          <label htmlFor="main-tag-select" className="block text-xs font-semibold text-zinc-400">
            Tag principal
          </label>
          <select
            id="main-tag-select"
            value={account.mainTag}
            onChange={(e) => onUpdateAccount({ mainTag: e.target.value })}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-[#232329] bg-black px-3 text-sm text-white focus:border-[#FACC15] focus:outline-none"
          >
            {ALL_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-xs font-semibold text-zinc-400">Estilo de juego</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-[#232329] bg-black p-1">
            {PLAY_STYLES.map((style) => {
              const active = (account.playStyle ?? 'Competitivo') === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateAccount({ playStyle: style })}
                  className={`min-h-[44px] rounded-lg px-2 text-xs font-bold transition ${
                    active ? 'bg-[#FACC15] text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#232329] bg-black px-3.5 py-2">
          <div>
            <p className="text-sm font-semibold text-white">Legends Ranking</p>
            <p className="text-[11px] text-zinc-500">Participás en clasificación mensual</p>
          </div>
          <div className="flex rounded-lg border border-[#26262F] bg-[#0E0E12] p-1">
            <button
              type="button"
              onClick={() => onUpdateAccount({ legendsRanking: true })}
              className={`min-h-[36px] min-w-[44px] rounded-md px-2.5 font-mono-num text-xs font-bold transition ${
                account.legendsRanking ? 'bg-[#FACC15] text-black' : 'text-zinc-500'
              }`}
            >
              SÍ
            </button>
            <button
              type="button"
              onClick={() => onUpdateAccount({ legendsRanking: false })}
              className={`min-h-[36px] min-w-[44px] rounded-md px-2.5 font-mono-num text-xs font-bold transition ${
                !account.legendsRanking ? 'bg-zinc-700 text-white' : 'text-zinc-500'
              }`}
            >
              NO
            </button>
          </div>
        </div>
      </section>

      {/* Rarity-accented Box KPIs */}
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-700/80 bg-[#0B0B0D] p-3">
          <p className="font-mono-num text-[10px] uppercase text-zinc-400">Unidades</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-white">
            {plan.stats.ownedCount}
            <span className="text-base text-zinc-500">/{plan.stats.catalogCount}</span>
          </p>
        </div>
        <div className="rounded-xl border border-amber-400/35 bg-amber-950/15 p-3">
          <p className="font-mono-num text-[10px] uppercase text-amber-300/80">Prom. ★</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-300">
            {plan.stats.avgStars}
          </p>
        </div>
        <div className="rounded-xl border border-[#FACC15]/45 bg-[#FACC15]/10 p-3">
          <p className="font-mono-num text-[10px] uppercase text-[#FACC15]">ULTRA</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#FACC15]">
            {plan.stats.ultraCount}
          </p>
        </div>
        <div className="rounded-xl border border-indigo-400/40 bg-indigo-950/25 p-3">
          <p className="font-mono-num text-[10px] uppercase text-indigo-300">LL</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-indigo-200">
            {plan.stats.llCount}
          </p>
        </div>
      </section>

      {/* JSON Backup section */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Respaldo de tu caja (JSON)
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Formato v2 compatible con respaldos anteriores v1. Guardado automático en IndexedDB.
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
              ? 'border-[#FF9F0A]/40 bg-[#1A1205] text-[#FACC15]'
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
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-bold text-black transition active:scale-[0.98]"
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
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#2C2C35] bg-[#141418] px-4 py-3 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            <Upload className="h-4 w-4 text-[#FACC15]" />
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

        {pendingImport && (
          <div className="mt-3 rounded-xl border border-[#FACC15]/40 bg-[#121008] p-3.5">
            <p className="text-sm font-bold text-[#FACC15]">Confirmar restauración</p>
            <p className="mt-1 text-xs text-zinc-300">
              Se restaurará la cuenta{' '}
              <span className="font-semibold text-white">{pendingImport.account.profileName}</span>{' '}
              con <span className="font-semibold text-white">{pendingImport.roster.length}</span>{' '}
              personajes. Esto reemplaza tu caja actual en IndexedDB.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={confirmImport}
                className="min-h-[44px] flex-1 rounded-lg bg-[#FACC15] py-2 text-xs font-bold text-black"
              >
                Restaurar ahora
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[44px] rounded-lg border border-[#2C2C35] bg-black px-3 py-2 text-xs font-semibold text-zinc-300"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Local data reset */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <h3 className="font-display text-lg font-bold uppercase tracking-wide text-zinc-300">
          Datos locales
        </h3>
        <p className="mt-1 text-xs text-zinc-500">
          Borra tu perfil y MI CAJA guardados en este dispositivo. Exportá JSON antes si querés conservarlos.
        </p>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#FF453A]/35 bg-[#160B0A] px-3.5 py-2.5 text-xs font-bold text-[#FF453A]"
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
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FF453A] px-3.5 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Confirmar borrado
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] rounded-xl border border-[#2C2C35] bg-black px-3 py-2 text-xs font-semibold text-zinc-300"
            >
              Cancelar
            </button>
          </div>
        )}
      </section>

      {/* Favorite character bottom-sheet picker */}
      {showFavPicker && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80"
          onClick={() => setShowFavPicker(false)}
        >
          <div
            className="sheet-enter flex max-h-[85vh] w-full max-w-[480px] flex-col rounded-t-3xl border-x border-t border-[#2A2A32] bg-[#0C0C0F] p-5 pb-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
                Elegir favorito
              </h3>
              <button
                type="button"
                aria-label="Cerrar selector de favorito"
                onClick={() => setShowFavPicker(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={favQuery}
                onChange={(e) => setFavQuery(e.target.value)}
                placeholder="Buscar por nombre o código..."
                className="min-h-[44px] w-full rounded-xl border border-[#232329] bg-black py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            {account.favoriteCharacterId && (
              <button
                type="button"
                onClick={() => {
                  onUpdateAccount({ favoriteCharacterId: undefined });
                  setShowFavPicker(false);
                }}
                className="mt-2.5 min-h-[40px] rounded-xl border border-zinc-800 bg-black text-xs font-semibold text-zinc-400 hover:text-white"
              >
                Quitar favorito (mostrar iniciales)
              </button>
            )}

            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {filteredFavorites.map((cat) => {
                const isSelected = cat.id === account.favoriteCharacterId;
                const el = ELEMENT_META[cat.element];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onUpdateAccount({ favoriteCharacterId: cat.id });
                      setShowFavPicker(false);
                      onNotify(`${cat.name} ahora aparece en tu header.`, 'ok');
                    }}
                    className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-[#FACC15] bg-[#FACC15]/10'
                        : 'border-[#1E1E24] bg-black/70 hover:border-zinc-700'
                    }`}
                  >
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="h-10 w-10 shrink-0 rounded-full border border-zinc-700 object-cover"
                      />
                    ) : (
                      <div
                        className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-full border ${el.bg} ${el.ring}`}
                      >
                        <span className={`font-mono-num text-[9px] font-bold leading-none ${el.text}`}>
                          {el.short}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg font-bold leading-tight text-white">
                        {cat.name}
                      </p>
                      <p className="font-mono-num text-[10px] text-zinc-500">
                        {cat.code} · {RARITY_META[cat.rarity].short}
                      </p>
                    </div>
                    {isSelected && <Check className="h-5 w-5 shrink-0 text-[#FACC15]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
