import { type CSSProperties, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Gem,
  HelpCircle,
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

const CONFETTI_PIECES = [
  { left: '8%', color: '#FACC15', x: '-16px', delay: '0ms' },
  { left: '20%', color: '#38BDF8', x: '18px', delay: '90ms' },
  { left: '34%', color: '#30D158', x: '-10px', delay: '160ms' },
  { left: '48%', color: '#FACC15', x: '22px', delay: '40ms' },
  { left: '62%', color: '#38BDF8', x: '-18px', delay: '120ms' },
  { left: '76%', color: '#FFFFFF', x: '14px', delay: '200ms' },
  { left: '88%', color: '#FACC15', x: '-12px', delay: '70ms' },
  { left: '54%', color: '#30D158', x: '10px', delay: '150ms' },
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
  const [openHelpId, setOpenHelpId] = useState<string | null>(null);

  const plan = buildDailyPlan(catalog, roster, account);
  const todayKey = getTodayKey();
  const completedToday = new Set(account.completedTasksByDate[todayKey] ?? []);
  const overdue = isBackupOverdue(account.lastBackupAt, roster.length);
  const daysSince = getDaysSinceBackup(account.lastBackupAt);

  const totalGuaranteedDiamonds = DAILY_TASKS.reduce(
    (sum, task) => sum + (task.rewardDiamonds ?? 0),
    0,
  );
  const earnedDiamonds = DAILY_TASKS.reduce(
    (sum, task) => sum + (completedToday.has(task.id) ? task.rewardDiamonds ?? 0 : 0),
    0,
  );
  const allCompleted = completedToday.size === DAILY_TASKS.length && DAILY_TASKS.length > 0;
  const progressPct = Math.round((completedToday.size / DAILY_TASKS.length) * 100);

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
          ? 'border-[#FACC15]/30 bg-[#121008]'
          : 'border-[#FF453A]/30 bg-[#140B0B]';
    const scoreColor =
      tone === 'play'
        ? 'text-[#30D158]'
        : tone === 'invest'
          ? 'text-[#FACC15]'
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
              <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-400">
                Nv.{item.owned.level}
              </span>
            </div>
            <h4 className="mt-1.5 truncate font-display text-xl font-bold leading-tight tracking-wide text-white">
              {item.catalog.name}
            </h4>
            <p className="mt-0.5 text-xs leading-snug text-zinc-400">{item.reason}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end">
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
      {/* Diamond Coach Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#FACC15]/35 bg-[#0B0B0D] p-4">
        {allCompleted && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="confetti-piece"
                style={
                  {
                    left: piece.left,
                    backgroundColor: piece.color,
                    animationDelay: piece.delay,
                    '--confetti-x': piece.x,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}

        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-[#FACC15]">
              Rutina de hoy
            </p>
            <h2 className="mt-0.5 font-display text-3xl font-extrabold leading-tight tracking-wide text-white">
              {allCompleted ? '¡Diamantes asegurados! 💎' : `Ganá ~${totalGuaranteedDiamonds}+ hoy`}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {allCompleted
                ? 'Completaste todas las tareas del día. Volvé mañana tras el reset.'
                : `Llevás ${earnedDiamonds} de ${totalGuaranteedDiamonds} estimados fijos (+ extras variables).`}
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border border-sky-400/40 bg-sky-500/15 text-sky-300">
            <Gem className="h-5 w-5" />
            <span className="font-mono-num text-[10px] font-bold leading-none">
              {completedToday.size}/{DAILY_TASKS.length}
            </span>
          </div>
        </div>

        <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-zinc-900">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-sky-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* 7-day backup reminder */}
      {overdue && (
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="flex min-h-[44px] w-full items-start gap-3 rounded-2xl border border-[#FF9F0A]/40 bg-[#1A1205] p-3.5 text-left transition active:scale-[0.99]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF9F0A]" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#FACC15]">
              {daysSince === null
                ? 'Aún no exportaste un respaldo'
                : `Llevás ${daysSince} días sin respaldo`}
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              Exportá tu copia JSON desde SETTINGS para proteger MI CAJA.
            </p>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#FF9F0A]" />
        </button>
      )}

      {/* Daily Diamond Checklist */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
            Misiones de diamantes
          </h3>
          <span className="font-mono-num text-[11px] font-bold text-sky-400">
            {progressPct}% listo
          </span>
        </div>

        {DAILY_TASKS.map((task) => {
          const done = completedToday.has(task.id);
          const isOpen = openHelpId === task.id;
          return (
            <div
              key={task.id}
              className={`rounded-xl border transition ${
                done
                  ? 'border-[#30D158]/30 bg-[#0B120D]'
                  : 'border-[#232329] bg-[#0B0B0D]'
              }`}
            >
              <div className="flex items-center gap-2 p-3">
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={done ? `Desmarcar ${task.title}` : `Completar ${task.title}`}
                  className="flex min-h-[44px] flex-1 items-start gap-3 text-left"
                >
                  {done ? (
                    <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-[#30D158]" />
                  ) : (
                    <Circle className="mt-1 h-5 w-5 shrink-0 text-zinc-600" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-bold leading-snug ${
                        done ? 'text-zinc-400 line-through' : 'text-white'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">{task.detail}</p>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 font-mono-num text-[10px] font-bold text-sky-300">
                      <Gem className="h-3 w-3" />
                      {task.rewardLabel}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setOpenHelpId(isOpen ? null : task.id)}
                  aria-label={`Cómo completar ${task.title}`}
                  className={`flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition ${
                    isOpen
                      ? 'border-[#FACC15]/60 bg-[#FACC15]/15 text-[#FACC15]'
                      : 'border-[#26262F] bg-black text-zinc-300 hover:text-white'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  ¿Cómo?
                </button>
              </div>

              {isOpen && (
                <div className="border-t border-[#1E1E24] bg-black/70 px-4 py-3">
                  <ol className="space-y-1.5 text-xs text-zinc-300">
                    {task.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono-num font-bold text-[#FACC15]">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Account Focus switcher */}
      <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-mono-num text-[10px] uppercase tracking-wider text-zinc-500">
              Coach de cuenta · {account.mainTag}
            </p>
            <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
              Qué jugar y evitar
            </h3>
          </div>
          <div className="flex rounded-xl border border-[#232329] bg-black p-1">
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeFocus(opt.id)}
                className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  account.focusMode === opt.id
                    ? 'bg-[#FACC15] text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {roster.length === 0 ? (
        <section className="rounded-2xl border border-[#232329] bg-[#0B0B0D] p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
            <Sparkles className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-display text-2xl font-extrabold tracking-wide text-white">
            Cargá tus personajes para recomendaciones
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            Agregá unidades en <span className="font-semibold text-white">MI CAJA</span> para
            ver tu núcleo ideal y qué evitar hoy.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onNavigate('caja')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-bold text-black transition active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Ir a MI CAJA
            </button>
            <button
              type="button"
              onClick={onQuickAddStarter}
              className="min-h-[44px] w-full rounded-xl border border-[#2C2C35] bg-[#141418] px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-[#1C1C22]"
            >
              Probar con 4 unidades de ejemplo
            </button>
          </div>
        </section>
      ) : (
        <>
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

          {plan.investPriority.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 px-0.5">
                <TrendingUp className="h-4 w-4 text-[#FACC15]" />
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wider text-white">
                  Prioridad de recursos
                </h3>
              </div>
              {plan.investPriority.map((unit) => renderCompactUnit(unit, 'invest'))}
            </section>
          )}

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
    </div>
  );
}
