import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Plus,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingUp,
} from 'lucide-react';
import { DAILY_TASKS, ELEMENT_META, RARITY_META } from '../data/catalog';
import type {
  AccountState,
  AppTab,
  CatalogCharacter,
  EvaluatedUnit,
  FocusMode,
  OwnedCharacter,
} from '../types';
import { buildDailyPlan, getDaysSinceBackup, getTodayKey, isBackupOverdue } from '../utils/coach';
import { StarRating } from './StarRating';

interface HoyViewProps {
  catalog: CatalogCharacter[];
  roster: OwnedCharacter[];
  account: AccountState;
  onChangeFocus: (mode: FocusMode) => void;
  onToggleTask: (taskId: string) => void;
  onNavigate: (tab: AppTab) => void;
  onQuickAddStarter: () => void;
  onSelectUnitForEdit: (catalogId: string) => void;
}

const FOCUS_OPTIONS: { id: FocusMode; label: string }[] = [
  { id: 'pvp', label: 'PvP' },
  { id: 'coop', label: 'Co-op' },
  { id: 'historia', label: 'Historia' },
];

export function HoyView({
  catalog,
  roster,
  account,
  onChangeFocus,
  onToggleTask,
  onNavigate,
  onQuickAddStarter,
  onSelectUnitForEdit,
}: HoyViewProps) {
  const plan = buildDailyPlan(catalog, roster, account);
  const todayKey = getTodayKey();
  const completedToday = new Set(account.completedTasksByDate[todayKey] ?? []);
  const overdue = isBackupOverdue(account.lastBackupAt, roster.length);
  const daysSince = getDaysSinceBackup(account.lastBackupAt);

  const renderCompactUnit = (
    item: EvaluatedUnit,
    tone: 'play' | 'invest' | 'avoid',
  ) => {
    const el = ELEMENT_META[item.catalog.element];
    const rar = RARITY_META[item.catalog.rarity];
    const accentBorder =
      tone === 'play'
        ? 'border-[#30D158]/30 bg-[#0B120D]'
        : tone === 'invest'
          ? 'border-[#FFD60A]/30 bg-[#121008]'
          : 'border-[#FF453A]/30 bg-[#140B0B]';
    const scoreColor =
      tone === 'play'
        ? 'text-[#30D158]'
        : tone === 'invest'
          ? 'text-[#FFD60A]'
          : 'text-[#FF453A]';

    return (
      <button
        key={item.catalog.id}
        type="button"
        onClick={() => onSelectUnitForEdit(item.catalog.id)}
        className={`w-full rounded-xl border p-3 text-left transition active:scale-[0.99] ${accentBorder}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] leading-none ${rar.className}`}
              >
                {rar.short}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-bold leading-none ${el.bg} ${el.text} ${el.ring}`}
              >
                {el.short}
              </span>
              <StarRating stars={item.owned.stars} compact />
              {item.owned.zenkai > 0 && (
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#FFD60A]">
                  Z{item.owned.zenkai}
                </span>
              )}
            </div>
            <h4 className="mt-1.5 truncate font-display text-xl font-bold leading-tight tracking-wide text-white">
              {item.catalog.name}
            </h4>
            <p className="mt-0.5 text-xs leading-snug text-zinc-400">{item.reason}</p>
          </div>
          <div className="flex flex-col items-end shrink-0">
            <span className={`font-display text-2xl font-extrabold leading-none ${scoreColor}`}>
              {item.powerScore}
            </span>
            <span className="mt-0.5 font-mono-num text-[9px] uppercase tracking-wider text-zinc-500">
              índice
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Focus mode & quick KPIs */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-mono-num text-[11px] uppercase tracking-wider text-zinc-500">
              Enfoque de hoy
            </p>
            <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">
              {account.mainTag}
            </h2>
          </div>
          <div className="flex rounded-xl border border-[#232329] bg-black p-1">
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFocus(opt.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  account.focusMode === opt.id
                    ? 'bg-[#FFD60A] text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 px-3 py-2.5">
            <p className="font-mono-num text-[10px] uppercase text-zinc-500">Caja</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {plan.stats.ownedCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 px-3 py-2.5">
            <p className="font-mono-num text-[10px] uppercase text-zinc-500">Poder Top</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-[#FFD60A]">
              {plan.stats.powerIndex > 0 ? plan.stats.powerIndex : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[#1E1E24] bg-black/70 px-3 py-2.5">
            <p className="font-mono-num text-[10px] uppercase text-zinc-500">Zenkai 7</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-[#30D158]">
              {plan.stats.zenkaiMaxCount}
            </p>
          </div>
        </div>
      </section>

      {/* 7-day backup reminder */}
      {overdue && (
        <button
          type="button"
          onClick={() => onNavigate('cuenta')}
          className="flex w-full items-start gap-3 rounded-2xl border border-[#FF9F0A]/40 bg-[#1A1205] p-3.5 text-left transition active:scale-[0.99]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF9F0A]" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#FFD60A]">
              {daysSince === null
                ? 'Aún no exportaste un respaldo'
                : `Llevás ${daysSince} días sin respaldo`}
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              Guardá una copia JSON de MI CAJA desde CUENTA para no perder tu progreso.
            </p>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#FF9F0A]" />
        </button>
      )}

      {/* Empty box onboarding */}
      {roster.length === 0 ? (
        <section className="rounded-2xl border border-[#FFD60A]/30 bg-[#0B0B0D] p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFD60A]/15 text-[#FFD60A]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-display text-3xl font-extrabold tracking-wide text-white">
            Cargá tus primeros personajes
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            Agregá 2 o 3 unidades en <span className="font-semibold text-white">MI CAJA</span> para
            que el asistente calcule qué equipo jugar hoy, en qué invertir Multi-Z Power y qué evitar.
            Todo se guarda automáticamente en este dispositivo.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate('caja')}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFD60A] px-4 py-3 text-sm font-bold text-black transition active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Ir a MI CAJA
            </button>
            <button
              type="button"
              onClick={onQuickAddStarter}
              className="w-full rounded-xl border border-[#2C2C35] bg-[#141418] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-[#1C1C22]"
            >
              Probar con 4 unidades de ejemplo
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* What to play today */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-2">
                <Swords className="h-4 w-4 text-[#30D158]" />
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
                  Qué jugar hoy
                </h3>
              </div>
              <span className="font-mono-num text-[11px] text-zinc-500">
                Top {Math.min(3, plan.coreTeam.length)} núcleo
              </span>
            </div>
            {(plan.playToday.length > 0 ? plan.playToday : plan.coreTeam).map((unit) =>
              renderCompactUnit(unit, 'play'),
            )}
          </section>

          {/* Priority investments */}
          {plan.investPriority.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 px-0.5">
                <TrendingUp className="h-4 w-4 text-[#FFD60A]" />
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
                  Prioridad de recursos
                </h3>
              </div>
              {plan.investPriority.map((unit) => renderCompactUnit(unit, 'invest'))}
            </section>
          )}

          {/* What to avoid */}
          {plan.avoidList.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 px-0.5">
                <ShieldAlert className="h-4 w-4 text-[#FF453A]" />
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
                  Qué evitar hoy
                </h3>
              </div>
              {plan.avoidList.map((unit) => renderCompactUnit(unit, 'avoid'))}
            </section>
          )}
        </>
      )}

      {/* Daily checklist */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
            Rutina diaria
          </h3>
          <span className="font-mono-num text-xs font-bold text-[#FFD60A]">
            {completedToday.size}/{DAILY_TASKS.length}
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {DAILY_TASKS.map((task) => {
            const done = completedToday.has(task.id);
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onToggleTask(task.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                  done
                    ? 'border-[#30D158]/30 bg-[#0B120D]'
                    : 'border-[#1E1E24] bg-black/60 hover:border-[#2E2E36]'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#30D158]" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-zinc-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-semibold ${
                      done ? 'text-zinc-400 line-through' : 'text-white'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">{task.detail}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
