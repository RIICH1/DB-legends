import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ELEMENT_META, EQUIPMENT_PRESETS, RARITY_META } from '../data/catalog';
import type {
  CatalogCharacter,
  ElementType,
  Equipment,
  OwnedCharacter,
  RarityType,
} from '../types';
import { CharacterStatProjection } from './CharacterStatProjection';
import { StarRating } from './StarRating';

interface CajaViewProps {
  catalog: CatalogCharacter[];
  roster: OwnedCharacter[];
  editingUnitId: string | null;
  onSetEditingUnitId: (id: string | null) => void;
  onUpsertUnit: (unit: OwnedCharacter) => void;
  onRemoveUnit: (id: string) => void;
}

type OwnershipFilter = 'todos' | 'mios' | 'faltantes';

const ELEMENT_LIST: ElementType[] = ['RED', 'YEL', 'PUR', 'GRN', 'BLU', 'LGT'];
const RARITY_LIST: RarityType[] = ['ULTRA', 'LL', 'SPARKING'];

export function CajaView({
  catalog,
  roster,
  editingUnitId,
  onSetEditingUnitId,
  onUpsertUnit,
  onRemoveUnit,
}: CajaViewProps) {
  const [query, setQuery] = useState('');
  const [ownership, setOwnership] = useState<OwnershipFilter>('todos');
  const [elementFilter, setElementFilter] = useState<ElementType | 'ALL'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<RarityType | 'ALL'>('ALL');

  const [scanning, setScanning] = useState(false);
  const [ocrMatches, setOcrMatches] = useState<CatalogCharacter[] | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ownedMap = useMemo(() => new Map(roster.map((r) => [r.id, r])), [roster]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((c) => {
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
  }, [catalog, ownedMap, ownership, elementFilter, rarityFilter, query]);

  const editingCatalog = useMemo(
    () => catalog.find((c) => c.id === editingUnitId) ?? null,
    [catalog, editingUnitId],
  );
  const editingOwned = editingCatalog ? ownedMap.get(editingCatalog.id) ?? null : null;

  const handleQuickToggle = (cat: CatalogCharacter) => {
    if (ownedMap.has(cat.id)) {
      onSetEditingUnitId(cat.id);
      return;
    }
    const defaultStars = cat.rarity === 'ULTRA' ? 5 : 6;
    onUpsertUnit({
      id: cat.id,
      stars: defaultStars,
      zenkai: 0,
      level: 2500,
      equipment: [],
      artsBoost: false,
      notes: '',
      updatedAt: new Date().toISOString(),
    });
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

  const updateEditingField = (patch: Partial<OwnedCharacter>) => {
    if (!editingCatalog) return;
    const base = editingOwned ?? buildFallbackOwned(editingCatalog);
    onUpsertUnit({
      ...base,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleEquipment = (item: Equipment) => {
    if (!editingCatalog) return;
    const base = editingOwned ?? buildFallbackOwned(editingCatalog);
    const exists = base.equipment.some((eq) => eq.id === item.id);
    if (exists) {
      updateEditingField({ equipment: base.equipment.filter((eq) => eq.id !== item.id) });
      return;
    }
    if (base.equipment.length >= 3) {
      updateEditingField({ equipment: [...base.equipment.slice(1), item] });
      return;
    }
    updateEditingField({ equipment: [...base.equipment, item] });
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Search + OCR button */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar personaje o tag..."
            className="w-full rounded-xl border border-[#232329] bg-[#0B0B0D] py-2.5 pl-9 pr-8 text-sm text-white placeholder:text-zinc-500 focus:border-[#FFD60A] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={scanning}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#232329] bg-[#141418] px-3 text-xs font-semibold text-[#FFD60A] transition active:scale-95 disabled:opacity-60"
          title="Escanear captura de pantalla con OCR local"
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
        <div className="rounded-xl border border-[#FFD60A]/30 bg-[#121008] p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#FFD60A]">Resultado de escaneo local</p>
            <button
              type="button"
              onClick={() => {
                setOcrMatches(null);
                setOcrError(null);
              }}
              className="text-zinc-400 hover:text-white"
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
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      owned
                        ? 'border-[#30D158]/40 bg-[#0B120D] text-[#30D158]'
                        : 'border-[#FFD60A]/40 bg-black text-white'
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

      {/* Ownership & count strip */}
      <div className="flex items-center justify-between gap-2">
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
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                ownership === id ? 'bg-[#FFD60A] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="font-mono-num text-[11px] text-zinc-500">
          {filtered.length} resultados
        </span>
      </div>

      {/* Element & Rarity chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setElementFilter('ALL')}
          className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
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
              className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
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
              className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold transition ${
                active
                  ? 'border-[#FFD60A] bg-[#FFD60A] text-black'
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
            const el = ELEMENT_META[cat.element];
            const rar = RARITY_META[cat.rarity];

            return (
              <div
                key={cat.id}
                className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                  owned
                    ? 'border-[#FFD60A]/35 bg-[#0E0E11]'
                    : 'border-[#1E1E24] bg-[#09090B]'
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border ${el.bg} ${el.ring}`}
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
                  <h4 className="truncate font-display text-lg font-bold leading-tight text-white">
                    {cat.name}
                  </h4>
                  <p className="truncate text-xs text-zinc-500">
                    {cat.subtitle} · {cat.role}
                  </p>
                  {owned ? (
                    <div className="mt-1 flex items-center gap-2">
                      <StarRating stars={owned.stars} compact />
                      <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-400">
                        Nv.{owned.level}
                      </span>
                      {owned.zenkai > 0 && (
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#FFD60A]">
                          Z{owned.zenkai}
                        </span>
                      )}
                      {owned.artsBoost && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-300">
                          BOOST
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
                  onClick={() => handleQuickToggle(cat)}
                  className={`flex h-9 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-bold transition active:scale-95 ${
                    owned
                      ? 'border border-[#2E2E36] bg-[#16161C] text-zinc-200'
                      : 'bg-[#FFD60A] text-black'
                  }`}
                >
                  {owned ? 'Editar' : <Plus className="h-4 w-4" />}
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Edit drawer/modal (auto-saves immediately to IndexedDB) */}
      {editingCatalog && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
          onClick={() => onSetEditingUnitId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border border-[#2A2A32] bg-[#0C0C0F] p-5 pb-7 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] ${RARITY_META[editingCatalog.rarity].className}`}
                  >
                    {RARITY_META[editingCatalog.rarity].label}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${ELEMENT_META[editingCatalog.element].bg} ${ELEMENT_META[editingCatalog.element].text} ${ELEMENT_META[editingCatalog.element].ring}`}
                  >
                    {ELEMENT_META[editingCatalog.element].label}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-2xl font-extrabold leading-tight text-white">
                  {editingCatalog.name}
                </h3>
                <p className="text-xs text-zinc-400">{editingCatalog.zAbility}</p>
              </div>
              <button
                type="button"
                onClick={() => onSetEditingUnitId(null)}
                className="rounded-lg bg-zinc-900 p-2 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#1E1E24] bg-black/60 p-3 text-xs text-zinc-300">
              <p>
                <span className="font-semibold text-[#FFD60A]">Coach:</span>{' '}
                {editingCatalog.coachNote}
              </p>
              <p className="mt-1 text-zinc-400">
                <span className="font-semibold text-zinc-200">Equipo ideal:</span>{' '}
                {editingCatalog.recommendedEquip}
              </p>
            </div>

            {/* Stars control */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">Estrellas</span>
                <span className="font-mono-num text-sm font-bold text-[#FFD60A]">
                  {editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)} / 14
                </span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    updateEditingField({
                      stars: Math.max(
                        1,
                        (editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)) - 1,
                      ),
                    })
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2C2C35] bg-[#141418] text-white active:scale-95"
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
                  onClick={() =>
                    updateEditingField({
                      stars: Math.min(
                        14,
                        (editingOwned?.stars ?? (editingCatalog.rarity === 'ULTRA' ? 5 : 6)) + 1,
                      ),
                    })
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2C2C35] bg-[#141418] text-white active:scale-95"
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
                  <span className="font-mono-num text-sm font-bold text-[#FFD60A]">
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
                        className={`rounded-lg border py-2 font-mono-num text-xs font-bold transition ${
                          active
                            ? 'border-[#FFD60A] bg-[#FFD60A] text-black'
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
                <p className="text-xs text-zinc-500">Marca si ya invertiste semillas en esta unidad</p>
              </div>
              <button
                type="button"
                onClick={() => updateEditingField({ artsBoost: !(editingOwned?.artsBoost ?? false) })}
                className={`h-7 w-12 rounded-full p-1 transition ${
                  editingOwned?.artsBoost ? 'bg-[#30D158]' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white transition ${
                    editingOwned?.artsBoost ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Level control */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">Nivel actual</span>
                <span className="font-mono-num text-sm font-bold text-sky-400">
                  Nv. {editingOwned?.level ?? 2500} / 5000
                </span>
              </div>
              <input
                type="range"
                min={1000}
                max={5000}
                step={100}
                value={editingOwned?.level ?? 2500}
                onChange={(e) => updateEditingField({ level: Number(e.target.value) })}
                className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-sky-400"
              />
              <div className="mt-2 grid grid-cols-5 gap-1">
                {[1000, 2000, 2500, 3500, 5000].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateEditingField({ level: lvl })}
                    className={`rounded-lg border py-1 font-mono-num text-[10px] font-bold transition ${
                      (editingOwned?.level ?? 2500) === lvl
                        ? 'border-sky-400 bg-sky-400 text-black'
                        : 'border-[#232329] bg-black text-zinc-400'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Equipment slots (up to 3) */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">Equipamiento</span>
                <span className="font-mono-num text-xs font-bold text-zinc-400">
                  {(editingOwned?.equipment ?? []).length}/3 ranuras
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EQUIPMENT_PRESETS.map((eq) => {
                  const active = (editingOwned?.equipment ?? []).some((e) => e.id === eq.id);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => toggleEquipment(eq)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        active
                          ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                          : 'border-[#232329] bg-black text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {eq.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stat Projection Calculator */}
            <div className="mt-4">
              <CharacterStatProjection
                catalog={editingCatalog}
                owned={editingOwned ?? buildFallbackOwned(editingCatalog)}
              />
            </div>

            {/* Notes */}
            <div className="mt-4">
              <label className="block text-xs font-semibold text-zinc-300">Notas personales</label>
              <input
                type="text"
                value={editingOwned?.notes ?? ''}
                onChange={(e) => updateEditingField({ notes: e.target.value })}
                placeholder="Ej: usar en banca de Fusión o falta equipo platino"
                className="mt-1.5 w-full rounded-xl border border-[#232329] bg-black px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-[#FFD60A] focus:outline-none"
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
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#FF453A]/40 bg-[#1A0B0A] px-3.5 py-3 text-xs font-bold text-[#FF453A] transition active:scale-95"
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
                className="flex-1 rounded-xl bg-[#FFD60A] py-3 text-sm font-bold text-black transition active:scale-98"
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
