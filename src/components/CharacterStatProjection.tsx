import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Crosshair,
  Flame,
  Shield,
  Sparkles,
  Sword,
  Zap,
} from 'lucide-react';
import type { CatalogCharacter, CharacterStats, OwnedCharacter } from '../types';
import { calculateStatProjection } from '../utils/statsCalculator';

interface CharacterStatProjectionProps {
  catalog: CatalogCharacter;
  owned: OwnedCharacter;
  targetLevel?: number;
}

type StatKey = Exclude<keyof CharacterStats, 'level'>;

interface StatRowConfig {
  key: StatKey;
  label: string;
  accentClass: string;
  icon: typeof Shield;
  isDecimal?: boolean;
}

const STAT_ROWS: readonly StatRowConfig[] = [
  {
    key: 'hp',
    label: 'Vida (HP)',
    accentClass: 'text-emerald-400',
    icon: Shield,
  },
  {
    key: 'strikeDamage',
    label: 'Daño Golpe',
    accentClass: 'text-[#FFD60A]',
    icon: Sword,
  },
  {
    key: 'blastDamage',
    label: 'Daño Ráfaga',
    accentClass: 'text-sky-400',
    icon: Crosshair,
  },
  {
    key: 'artsDamage',
    label: 'Daño Artes',
    accentClass: 'text-orange-400',
    icon: Flame,
  },
  {
    key: 'kiRecovery',
    label: 'Recup. Ki',
    accentClass: 'text-cyan-300',
    icon: Zap,
    isDecimal: true,
  },
];

const QUICK_TARGETS = [3000, 4000, 4500, 5000] as const;

function formatStat(value: number, isDecimal = false): string {
  if (isDecimal) {
    return value.toLocaleString('es-AR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return Math.floor(value).toLocaleString('es-AR');
}

function formatDelta(value: number, isDecimal = false): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatStat(value, isDecimal)}`;
}

export function CharacterStatProjection({
  catalog,
  owned,
  targetLevel: initialTargetLevel = 4500,
}: CharacterStatProjectionProps) {
  const [targetLevel, setTargetLevel] = useState<number>(initialTargetLevel);

  const projection = useMemo(
    () => calculateStatProjection(catalog, owned, targetLevel),
    [catalog, owned, targetLevel],
  );

  const hasEquipment = owned.equipment.length > 0;
  const levelDiff = targetLevel - owned.level;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100">
      {/* Header: Name + Current -> Target */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-800/80 pb-3">
        <div className="min-w-0">
          <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-sky-400">
            Proyección de Stats
          </p>
          <h4 className="truncate font-display text-xl font-extrabold tracking-wide text-white">
            {catalog.name}
          </h4>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-black px-2.5 py-1.5 font-mono-num text-xs font-bold">
          <span className="text-zinc-300">Nv. {owned.level}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#FFD60A]" />
          <span className="text-[#FFD60A]">Nv. {targetLevel}</span>
        </div>
      </div>

      {/* Target level quick selector & slider */}
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-400">Nivel objetivo</span>
          <span
            className={`font-mono-num font-bold ${
              levelDiff > 0 ? 'text-emerald-400' : levelDiff < 0 ? 'text-red-400' : 'text-zinc-400'
            }`}
          >
            {levelDiff >= 0 ? `+${levelDiff}` : levelDiff} niveles
          </span>
        </div>

        <input
          type="range"
          min={1000}
          max={5000}
          step={100}
          value={targetLevel}
          onChange={(e) => setTargetLevel(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-[#FFD60A]"
          aria-label="Seleccionar nivel objetivo"
        />

        <div className="grid grid-cols-4 gap-1.5">
          {QUICK_TARGETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTargetLevel(preset)}
              className={`rounded-lg border py-1 font-mono-num text-[11px] font-bold transition ${
                targetLevel === preset
                  ? 'border-[#FFD60A] bg-[#FFD60A] text-black'
                  : 'border-zinc-800 bg-black text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Comparative grid */}
      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800/90 bg-black">
        <div className="grid grid-cols-[1.35fr_0.95fr_0.95fr_0.9fr] gap-2 border-b border-zinc-800 bg-zinc-900/70 px-3 py-2 font-mono-num text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          <span>Stat</span>
          <span className="text-right">Actual</span>
          <span className="text-right text-[#FFD60A]">Objetivo</span>
          <span className="text-right text-sky-400">Diferencia</span>
        </div>

        <div className="divide-y divide-zinc-900">
          {STAT_ROWS.map((row) => {
            const Icon = row.icon;
            const currentVal = projection.current[row.key];
            const targetVal = projection.target[row.key];
            const diffVal = projection.difference[row.key];

            return (
              <div
                key={row.key}
                className="grid grid-cols-[1.35fr_0.95fr_0.95fr_0.9fr] items-center gap-2 px-3 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${row.accentClass}`} />
                  <span className="truncate font-medium text-zinc-200">{row.label}</span>
                </div>

                <span className="text-right font-mono-num text-[11px] text-zinc-300">
                  {formatStat(currentVal, row.isDecimal)}
                </span>

                <span className="text-right font-mono-num text-[11px] font-bold text-white">
                  {formatStat(targetVal, row.isDecimal)}
                </span>

                <span
                  className={`text-right font-mono-num text-[11px] font-bold ${
                    diffVal > 0
                      ? 'text-emerald-400'
                      : diffVal < 0
                        ? 'text-red-400'
                        : 'text-zinc-500'
                  }`}
                >
                  {formatDelta(diffVal, row.isDecimal)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Equipment Impact Section */}
      <div className="mt-4 rounded-xl border border-sky-500/25 bg-sky-950/15 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            <h5 className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-sky-300">
              Impacto del Equipamiento
            </h5>
          </div>
          <span className="font-mono-num text-[10px] text-zinc-400">
            {owned.equipment.length}/3 objetos · Nv. {targetLevel}
          </span>
        </div>

        {!hasEquipment ? (
          <p className="mt-2 text-xs text-zinc-400">
            Sin equipamiento equipado. Agregá objetos para calcular su aporte fijo y porcentual
            sobre el total proyectado.
          </p>
        ) : (
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {STAT_ROWS.map((row) => {
              const Icon = row.icon;
              const impact = projection.equipmentImpact[row.key];
              return (
                <div
                  key={`eq-${row.key}`}
                  className="rounded-lg border border-zinc-800/80 bg-black/80 px-2.5 py-2"
                >
                  <div className="flex items-center gap-1.5">
                    <Icon className={`h-3 w-3 shrink-0 ${row.accentClass}`} />
                    <span className="truncate text-[10px] text-zinc-400">{row.label}</span>
                  </div>
                  <p
                    className={`mt-1 font-mono-num text-xs font-bold ${
                      impact > 0 ? 'text-sky-300' : 'text-zinc-500'
                    }`}
                  >
                    {formatDelta(impact, row.isDecimal)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
