import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  Camera,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ELEMENT_META, EQUIPMENT_PRESETS, RARITY_META } from '../data/catalog';
import type {
  CatalogCharacter,
  ElementType,
  Equipment,
  EvaluatedUnit,
  OwnedCharacter,
  RarityType,
} from '../types';
import { evaluateUnit } from '../utils/coach';
import { calculateStatProjection } from '../utils/statsCalculator';
import { CharacterStatProjection } from './CharacterStatProjection';
import { StarRating } from './StarRating';

interface CajaViewProps {
  catalog: CatalogCharacter[];
  roster: OwnedCharacter[];
  mainTag: string;
  focusMode: 'pvp' | 'coop' | 'historia';
  editingUnitId: string | null;
  onSetEditingUnitId: (id: string | null) => void;
  onUpsertUnit: (unit: OwnedCharacter) => void;
  onRemoveUnit: (id: string) => void;
}

type OwnershipFilter = 'todos' | 'mios' | 'faltantes';
type SortMode = 'power' | 'level';

const ELEMENT_LIST: ElementType[] = ['RED', 'YEL', 'PUR', 'GRN', 'BLU', 'LGT'];
const RARITY_LIST: RarityType[] = ['ULTRA', 'LL', 'SPARKING'];

const STATUS_BADGE: Record<
  EvaluatedUnit['status'],
  { label: string; className: string }
> = {
  jugar: {
    label: 'Jugar',
    className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  potenciar: {
    label: 'Potenciar',
    className: 'border-[#FACC15]/40 bg-[#FACC15]/15 text-[#FACC15]',
  },
  banca: {
    label: 'Banca',
    className: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  evitar: {
    label: 'Evitar',
    className: 'border-red-500/40 bg-red-500/15 text-red-300',
  },
};

export function CajaView({
  catalog,
  roster,
  mainTag,
  focusMode,
  editingUnitId,
  onSetEditingUnitId,
  onUpsertUnit,
  onRemoveUnit,
}: CajaViewProps) {
  const [query, setQuery] = useState('');
  const [ownership, setOwnership] = useState<OwnershipFilter>('todos');
  const [elementFilter, setElementFilter] = useState<ElementType | 'ALL'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<RarityType | 'ALL'>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('power');
  const [showCatalogFromEmpty, setShowCatalogFromEmpty] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [ocrMatches, setOcrMatches] = useState<CatalogCharacter[] | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const ownedMap = useMemo(() => new Map(roster.map((r) => [r.id, r])), [roster]);

  const evaluatedMap = useMemo(() => {
    const map = new Map<string, EvaluatedUnit>();
    for (const cat of catalog) {
      const owned = ownedMap.get(cat.id);
      if (!owned) continue;
      map.set(cat.id, evaluateUnit(cat, owned, mainTag, focusMode));
    }
    return map;
  }, [catalog, ownedMap, mainTag, focusMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog.filter((c) => {
      const isOwned = ownedMap.has(c.id);
      if (ownership === 'mios' && !isOwned) return false;
      if (ownership === 'faltantes' && isOwned) return false;
      if (elementFilter !== 'ALL' && c.element !== elementFilter) return false;
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (q) {
        const haystack = `${c.name} ${c.subtitle} ${c.code} ${c.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      const ownA = ownedMap.get(a.id);
      const ownB = ownedMap.get(b.id);
      if (sortMode === 'level') {
        const lvlDiff = (ownB?.level ?? 0) - (ownA?.level ?? 0);
        if (lvlDiff !== 0) return lvlDiff;
      }
      const scoreA = evaluatedMap.get(a.id)?.powerScore ?? a.baseMetaScore - 20;
      const scoreB = evaluatedMap.get(b.id)?.powerScore ?? b.baseMetaScore - 20;
      return scoreB - scoreA;
    });
  }, [catalog, ownedMap, evaluatedMap, ownership, elementFilter, rarityFilter, query, sortMode]);

  const editingCatalog = useMemo(
    () => catalog.find((c) => c.id === editingUnitId) ?? null,
    [catalog, editingUnitId],
  );
  const editingOwned = editingCatalog ? ownedMap.get(editingCatalog.id) ?? null : null;

  const buildFallbackOwned = (cat: CatalogCharacter): OwnedCharacter => ({
    id: cat.id,
    stars: cat.rarity === 'ULTRA' ? 5 : 6,
    zenkai: 0,
    level: 2500,
    equipment: [],
    artsBoost: false,
    notes: '',
    updatedAt: new Date().toISOString(),
  });

  const handleQuickToggle = (cat: CatalogCharacter) => {
    if (ownedMap.has(cat.id)) {
      onSetEditingUnitId(cat.id);
      return;
    }
    const base = buildFallbackOwned(cat);
    onUpsertUnit(base);
    onSetEditingUnitId(cat.id);
  };

  const handleScanFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanning(true);
    setOcrError(null);
    setOcrMatches(null);

    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const {
        data: { text },
      } = await worker.recognize(file);
      await worker.terminate();

      const normalized = text.toLowerCase();
      const matches = catalog.filter((cat) => {
        const tokens = cat.name
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length >= 4 && !['super', 'saiyajin', 'goku'].includes(t));
        if (tokens.some((t) => normalized.includes(t))) return true;
        return normalized.includes(cat.name.toLowerCase());
      });

      setOcrMatches(matches);
      if (matches.length === 0) {
        setOcrError('No se reconocieron nombres claros en la captura. Probá con el buscador.');
      }
    } catch {
      setOcrError('No se pudo analizar la captura en este navegador.');
    } finally {
      setScanning(false);
    }
  };

  const updateEditingField = (patch: Partial<OwnedCharacter>) => {
    if (!editingCatalog) return;
    const base = editingOwned ?? buildFallbackOwned(editingCatalog);
    onUpsertUnit({
      ...base,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const setEquipmentSlot = (slotIndex: number, presetId: string) => {
    if (!editingCatalog) return;
    const base = editingOwned ?? buildFallbackOwned(editingCatalog);
    const slots: (Equipment | null)[] = [
      base.equipment[0] ?? null,
      base.equipment[1] ?? null,
      base.equipment[2] ?? null,
    ];
    slots[slotIndex] = presetId
      ? EQUIPMENT_PRESETS.find((eq) => eq.id === presetId) ?? null
      : null;
    updateEditingField({
      equipment: slots.filter((s): s is Equipment => s !== null),
    });
  };

  const showEmptyBanner = roster.length === 0 && !showCatalogFromEmpty && !query;

  return (
    <div className="space-y-3 pb-6">
      {/* Empty state */}
      {showEmptyBanner && (
        <section className="rounded-2xl border border-[#FACC15]/30 bg-[#0B0B0D] p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]">
            <Sparkles className="h-8 w-8" />
          </div>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-wide text-white">
            Tu caja está vacía
          </h2>
          <p className="mx-auto mt-1.5 max-w-xs text-sm text-zinc-400">
            Tocá <span className="font-bold text-[#FACC15]">+</span> y buscá por nombre o código
            (ej: <span className="font-mono-num text-zinc-200">UL-03</span> o{' '}
            <span className="font-mono-num text-zinc-200">DBL45-01S</span>).
          </p>
          <button
            type="button"
            onClick={() => {
              setShowCatalogFromEmpty(true);
              window.setTimeout(() => searchInputRef.current?.focus(), 60);
            }}
            className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-bold text-black transition active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" />
            Agregar mi primer personaje
          </button>
        </section>
      )}

      {/* Search + OCR button */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, tag o código..."
            className="min-h-[44px] w-full rounded-xl border border-[#232329] bg-[#0B0B0D] py-2.5 pl-9 pr-10 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-zinc-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={scanning}
          aria-label="Escanear captura de pantalla con OCR local"
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#232329] bg-[#141418] px-3 text-xs font-semibold text-[#FACC15] transition active:scale-95 disabled:opacity-60"
        >
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          <span className="hidden sm:inline">OCR</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleScanFile}
          className="hidden"
        />
      </div>

      {/* OCR feedback */}
      {(ocrMatches || ocrError) && (
        <div className="rounded-xl border border-[#FACC15]/30 bg-[#121008] p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#FACC15]">Resultado de escaneo local</p>
            <button
              type="button"
              aria-label="Cerrar resultado de escaneo"
              onClick={() => {
                setOcrMatches(null);
                setOcrError(null);
              }}
              className="flex h-9 w-9 items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {ocrError && <p className="mt-1 text-xs text-zinc-300">{ocrError}</p>}
          {ocrMatches && ocrMatches.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ocrMatches.map((m) => {
                const owned = ownedMap.has(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleQuickToggle(m)}
                    className={`inline-flex min-h-[40px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      owned
                        ? 'border-[#30D158]/40 bg-[#0B120D] text-[#30D158]'
                        : 'border-[#FACC15]/40 bg-black text-white'
                    }`}
                  >
                    {owned ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                    {m.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Ownership & Sort strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-xl border border-[#232329] bg-[#0B0B0D] p-1">
          {([
            ['todos', 'Todos'],
            ['mios', `Míos (${roster.length})`],
            ['faltantes', 'Faltantes'],
          ] as [OwnershipFilter, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setOwnership(id)}
              className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ownership === id ? 'bg-[#FACC15] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSortMode((m) => (m === 'power' ? 'level' : 'power'))}
          aria-label="Cambiar criterio de orden"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#232329] bg-[#0B0B0D] px-2.5 font-mono-num text-[11px] font-bold text-zinc-200 transition active:scale-95"
        >
          <ArrowDownWideNarrow className="h-3.5 w-3.5 text-[#FACC15]" />
          {sortMode === 'power' ? 'Poder' : 'Nivel'}
        </button>
      </div>

      {/* Element & Rarity chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setElementFilter('ALL')}
          className={`min-h-[36px] shrink-0 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
            elementFilter === 'ALL'
              ? 'border-white bg-white text-black'
              : 'border-[#232329] bg-[#0B0B0D] text-zinc-400'
          }`}
        >
          TODOS
        </button>
        {ELEMENT_LIST.map((el) => {
          const meta = ELEMENT_META[el];
          const active = elementFilter === el;
          return (
            <button
              key={el}
              type="button"
              onClick={() => setElementFilter(active ? 'ALL' : el)}
              className={`min-h-[36px] shrink-0 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
                active
                  ? `${meta.bg} ${meta.text} ${meta.ring}`
                  : 'border-[#232329] bg-[#0B0B0D] text-zinc-400'
              }`}
            >
              {meta.short}
            </button>
          );
        })}
        <span className="mx-0.5 self-center text-zinc-700">|</span>
        {RARITY_LIST.map((rar) => {
          const meta = RARITY_META[rar];
          const active = rarityFilter === rar;
          return (
            <button
              key={rar}
              type="button"
              onClick={() => setRarityFilter(active ? 'ALL' : rar)}
              className={`min-h-[36px] shrink-0 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
                active
                  ? 'border-[#FACC15] bg-[#FACC15] text-black'
                  : 'border-[#232329] bg-[#0B0B0D] text-zinc-400'
              }`}
            >
              {meta.short}
            </button>
          );
        })}
      </div>

      {/* Catalog list */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-6 text-center">
            <p className="text-sm text-zinc-400">
              No hay personajes que coincidan con los filtros actuales.
            </p>
          </div>
        ) : (
          filtered.map((cat) => {
            const owned = ownedMap.get(cat.id);
            const evaluated = evaluatedMap.get(cat.id);
            const el = ELEMENT_META[cat.element];
            const rar = RARITY_META[cat.rarity];
            const miniProj = owned ? calculateStatProjection(cat, owned, 4500) : null;
            const statusMeta = evaluated ? STATUS_BADGE[evaluated.status] : null;

            return (
              <div
                key={cat.id}
                className={`rounded-xl border p-3 transition ${
                  owned
                    ? 'border-[#FACC15]/35 bg-[#0E0E11]'
                    : 'border-[#1E1E24] bg-[#09090B]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border ${el.bg} ${el.ring}`}
                  >
                    <span className={`font-mono-num text-[10px] font-bold leading-none ${el.text}`}>
                      {el.short}
                    </span>
                    <span className="mt-1 font-mono-num text-[9px] font-bold leading-none text-zinc-300">
                      {rar.short}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSetEditingUnitId(cat.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <h4 className="truncate font-display text-lg font-bold leading-tight text-white">
                        {cat.name}
                      </h4>
                      {statusMeta && (
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-num text-[9px] font-bold uppercase leading-none ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-zinc-500">
                      {cat.code} · {cat.role}
                    </p>
                    {owned ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <StarRating stars={owned.stars} compact />
                        <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-400">
                          Nv.{owned.level}
                        </span>
                        {owned.zenkai > 0 && (
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#FACC15]">
                            Z{owned.zenkai}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 font-mono-num text-[10px] text-zinc-600">
                        {cat.tags.slice(0, 2).join(' · ')}
                      </p>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={owned ? `Editar ${cat.name}` : `Agregar ${cat.name}`}
                    onClick={() => handleQuickToggle(cat)}
                    className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl px-3 text-xs font-bold transition active:scale-95 ${
                      owned
                        ? 'border border-[#2E2E36] bg-[#16161C] text-zinc-200'
                        : 'bg-[#FACC15] text-black'
                    }`}
                  >
                    {owned ? 'Editar' : <Plus className="h-5 w-5" />}
                  </button>
                </div>

                {/* Mini projected stats for owned units */}
                {miniProj && (
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg border border-zinc-800/80 bg-black/70 px-2.5 py-1.5 font-mono-num text-[10px]">
                    <div>
                      <span className="text-zinc-500">HP→4.5k </span>
                      <span className="font-bold text-emerald-400">
                        {Math.round(miniProj.target.hp / 1000)}k
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="text-zinc-500">ATK </span>
                      <span className="font-bold text-[#FACC15]">
                        {Math.round(
                          Math.max(miniProj.target.strikeDamage, miniProj.target.blastDamage) / 1000,
                        )}
                        k
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-zinc-500">PWR </span>
                      <span className="font-bold text-white">{evaluated?.powerScore ?? 0}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Sheet Editor */}
      {editingCatalog && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80"
          onClick={() => onSetEditingUnitId(null)}
        >
          <div
            className="sheet-enter max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border-x border-t border-[#2A2A32] bg-[#0C0C0F] p-5 pb-7"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sheet drag handle */}
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {editingCatalog.image ? (
                  <img
                    src={editingCatalog.image}
                    alt={editingCatalog.name}
                    className="h-14 w-14 shrink-0 rounded-xl border border-[#2A2A32] object-cover"
                  />
                ) : (
                  <div
                    className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border ${ELEMENT_META[editingCatalog.element].bg} ${ELEMENT_META[editingCatalog.element].ring}`}
                  >
                    <span
                      className={`font-mono-num text-xs font-bold ${ELEMENT_META[editingCatalog.element].text}`}
                    >
                      {ELEMENT_META[editingCatalog.element].short}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold text-zinc-200">
                      {RARITY_META[editingCatalog.rarity].short}
                    </span>
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] ${RARITY_META[editingCatalog.rarity].className}`}
                    >
                      {RARITY_META[editingCatalog.rarity].label}
                    </span>
                    <span className="font-mono-num text-[10px] text-zinc-500">
                      {editingCatalog.code}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate font-display text-2xl font-extrabold leading-tight text-white">
                    {editingCatalog.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar panel de edición"
                onClick={() => onSetEditingUnitId(null)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-[#1E1E24] bg-black/60 p-3 text-xs text-zinc-300">
              <p>
                <span className="font-semibold text-[#FACC15]">Coach:</span>{' '}
                {editingCatalog.coachNote}
              </p>
              <p className="mt-1 text-zinc-400">
                <span className="font-semibold text-zinc-200">Z-Ability:</span>{' '}
                {editingCatalog.zAbility}
              </p>
            </div>

            {/* Level slider (1–5000, step 100) + numeric input */}
            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="unit-level-input" className="text-xs font-semibold text-zinc-300">
                  Nivel actual
                </label>
                <input
                  id="unit-level-input"
                  type="text"
                  inputMode="numeric"
                  value={editingOwned?.level ?? 2500}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    const num = digits ? Math.max(1, Math.min(5000, Number(digits))) : 1;
                    updateEditingField({ level: num });
                  }}
                  className="min-h-[40px] w-20 rounded-lg border border-[#2C2C35] bg-black px-2 text-center font-mono-num text-sm font-bold text-sky-400 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <input
                type="range"
                min={1}
                max={5000}
                step={100}
                aria-label="Deslizar nivel del personaje"
                value={editingOwned?.level ?? 2500}
                onChange={(e) => updateEditingField({ level: Number(e.target.value) })}
                className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-sky-400"
              />
            </div>

            {/* Stars control */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">Estrellas</span>
                <span className="font-mono-num text-sm font-bold text-[#FACC15]">
                  {editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)} / 14
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Restar estrella"
                  onClick={() =>
                    updateEditingField({
                      stars: Math.max(
                        1,
                        (editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)) - 1,
                      ),
                    })
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2C2C35] bg-[#141418] text-white active:scale-95"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <div className="flex flex-1 justify-center">
                  <StarRating
                    stars={editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)}
                  />
                </div>
                <button
                  type="button"
                  aria-label="Sumar estrella"
                  onClick={() =>
                    updateEditingField({
                      stars: Math.min(
                        14,
                        (editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)) + 1,
                      ),
                    })
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2C2C35] bg-[#141418] text-white active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Zenkai control */}
            {editingCatalog.zenkaiAvailable && (
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300">Rango Zenkai</span>
                  <span className="font-mono-num text-sm font-bold text-[#FACC15]">
                    Z{editingOwned?.zenkai ?? 0}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-8 gap-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((z) => {
                    const active = (editingOwned?.zenkai ?? 0) === z;
                    return (
                      <button
                        key={z}
                        type="button"
                        onClick={() => updateEditingField({ zenkai: z })}
                        className={`min-h-[44px] rounded-lg border font-mono-num text-xs font-bold transition ${
                          active
                            ? 'border-[#FACC15] bg-[#FACC15] text-black'
                            : 'border-[#232329] bg-black text-zinc-400'
                        }`}
                      >
                        {z}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Arts boost toggle */}
            <div className="mt-4 flex items-center justify-between rounded-xl border border-[#232329] bg-black/60 px-3.5 py-2.5">
              <div>
                <p className="text-sm font-semibold text-white">Arts Boost aplicado</p>
                <p className="text-xs text-zinc-500">Marca si ya invertiste semillas</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={editingOwned?.artsBoost ?? false}
                aria-label="Alternar Arts Boost"
                onClick={() => updateEditingField({ artsBoost: !(editingOwned?.artsBoost ?? false) })}
                className={`h-8 w-14 rounded-full p-1 transition ${
                  editingOwned?.artsBoost ? 'bg-[#30D158]' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`block h-6 w-6 rounded-full bg-white transition ${
                    editingOwned?.artsBoost ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* 3 Equipment slot selects */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">
                  Equipamiento (3 ranuras)
                </span>
                <span className="font-mono-num text-[11px] text-sky-400">
                  {(editingOwned?.equipment ?? []).length}/3
                </span>
              </div>
              {[0, 1, 2].map((slot) => (
                <select
                  key={slot}
                  aria-label={`Ranura de equipamiento ${slot + 1}`}
                  value={editingOwned?.equipment[slot]?.id ?? ''}
                  onChange={(e) => setEquipmentSlot(slot, e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#232329] bg-black px-3 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="">Ranura {slot + 1} — Sin equipar</option>
                  {EQUIPMENT_PRESETS.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.name}
                    </option>
                  ))}
                </select>
              ))}
            </div>

            {/* Live Stat Projection Calculator */}
            <div className="mt-4">
              <CharacterStatProjection
                catalog={editingCatalog}
                owned={editingOwned ?? buildFallbackOwned(editingCatalog)}
              />
            </div>

            <div className="mt-5 flex items-center gap-2">
              {editingOwned && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveUnit(editingCatalog.id);
                    onSetEditingUnitId(null);
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#FF453A]/40 bg-[#1A0B0A] px-3.5 py-3 text-xs font-bold text-[#FF453A] transition active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                  Quitar
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!editingOwned) {
                    updateEditingField({});
                  }
                  onSetEditingUnitId(null);
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-[#FACC15] py-3 text-sm font-bold text-black transition active:scale-[0.98]"
              >
                {editingOwned ? 'Listo (autoguardado)' : 'Agregar a MI CAJA'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
