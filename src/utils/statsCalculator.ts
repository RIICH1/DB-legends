import type {
  CatalogCharacter,
  CharacterStats,
  Equipment,
  OwnedCharacter,
  StatMilestoneLevel,
  StatProjection,
} from '../types';

const MILESTONE_LEVELS: readonly StatMilestoneLevel[] = [1000, 2000, 3000, 4000, 5000];
const PERCENT_BONUS_KEYS: readonly ('hp' | 'strikeDamage' | 'artsDamage' | 'blastDamage')[] = [
  'hp',
  'strikeDamage',
  'artsDamage',
  'blastDamage',
];

function roundKi(value: number): number {
  return Number(value.toFixed(1));
}

function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 1000;
  return Math.max(1000, Math.min(5000, Math.round(level)));
}

/**
 * Linearly interpolates character stats between two known level milestones.
 * Uses Math.floor for HP and damage values, and 1 decimal place for Ki Recovery.
 */
export function interpolateStats(
  lower: CharacterStats,
  upper: CharacterStats,
  targetLevel: number,
): CharacterStats {
  const span = upper.level - lower.level;
  const clamped = Math.max(lower.level, Math.min(upper.level, targetLevel));
  const ratio = span === 0 ? 0 : (clamped - lower.level) / span;

  return {
    level: clamped,
    hp: Math.floor(lower.hp + (upper.hp - lower.hp) * ratio),
    strikeDamage: Math.floor(lower.strikeDamage + (upper.strikeDamage - lower.strikeDamage) * ratio),
    artsDamage: Math.floor(lower.artsDamage + (upper.artsDamage - lower.artsDamage) * ratio),
    blastDamage: Math.floor(lower.blastDamage + (upper.blastDamage - lower.blastDamage) * ratio),
    kiRecovery: roundKi(lower.kiRecovery + (upper.kiRecovery - lower.kiRecovery) * ratio),
  };
}

/**
 * Retrieves stats at any level (1000–5000) from catalog.statsByLevel,
 * interpolating linearly when the requested level falls between milestones.
 */
export function getStatsAtLevel(catalog: CatalogCharacter, level: number): CharacterStats {
  const target = clampLevel(level);

  const exactMatch = MILESTONE_LEVELS.find((milestone) => milestone === target);
  if (exactMatch !== undefined) {
    return { ...catalog.statsByLevel[exactMatch] };
  }

  let lowerLevel: StatMilestoneLevel = 1000;
  let upperLevel: StatMilestoneLevel = 5000;

  for (let i = 0; i < MILESTONE_LEVELS.length - 1; i += 1) {
    const cur = MILESTONE_LEVELS[i];
    const next = MILESTONE_LEVELS[i + 1];
    if (target > cur && target < next) {
      lowerLevel = cur;
      upperLevel = next;
      break;
    }
  }

  return interpolateStats(
    catalog.statsByLevel[lowerLevel],
    catalog.statsByLevel[upperLevel],
    target,
  );
}

/**
 * Applies equipped items to base stats:
 * 1) Adds all fixed bonuses first
 * 2) Applies cumulative percentage bonuses on top of the fixed total
 *    (e.g., 10 in percentBonuses multiplies the total by 1.10).
 */
export function applyEquipment(
  baseStats: CharacterStats,
  equipment: Equipment[],
): CharacterStats {
  const withFixed: CharacterStats = { ...baseStats };

  for (const item of equipment) {
    const fixed = item.fixedBonuses;
    if (!fixed) continue;
    withFixed.hp += fixed.hp ?? 0;
    withFixed.strikeDamage += fixed.strikeDamage ?? 0;
    withFixed.artsDamage += fixed.artsDamage ?? 0;
    withFixed.blastDamage += fixed.blastDamage ?? 0;
    withFixed.kiRecovery += fixed.kiRecovery ?? 0;
  }

  const totalPercent: Record<'hp' | 'strikeDamage' | 'artsDamage' | 'blastDamage', number> = {
    hp: 0,
    strikeDamage: 0,
    artsDamage: 0,
    blastDamage: 0,
  };

  for (const item of equipment) {
    const pct = item.percentBonuses;
    if (!pct) continue;
    for (const key of PERCENT_BONUS_KEYS) {
      totalPercent[key] += pct[key] ?? 0;
    }
  }

  return {
    level: baseStats.level,
    hp: Math.floor(withFixed.hp * (1 + totalPercent.hp / 100)),
    strikeDamage: Math.floor(withFixed.strikeDamage * (1 + totalPercent.strikeDamage / 100)),
    artsDamage: Math.floor(withFixed.artsDamage * (1 + totalPercent.artsDamage / 100)),
    blastDamage: Math.floor(withFixed.blastDamage * (1 + totalPercent.blastDamage / 100)),
    kiRecovery: roundKi(withFixed.kiRecovery),
  };
}

function subtractStats(end: CharacterStats, start: CharacterStats, levelLabel: number): CharacterStats {
  return {
    level: levelLabel,
    hp: Math.floor(end.hp - start.hp),
    strikeDamage: Math.floor(end.strikeDamage - start.strikeDamage),
    artsDamage: Math.floor(end.artsDamage - start.artsDamage),
    blastDamage: Math.floor(end.blastDamage - start.blastDamage),
    kiRecovery: roundKi(end.kiRecovery - start.kiRecovery),
  };
}

/**
 * Main projection calculator: compares current equipped stats against targetLevel
 * (defaults to 4500), returning the total delta and equipment contribution at target level.
 */
export function calculateStatProjection(
  catalog: CatalogCharacter,
  owned: OwnedCharacter,
  targetLevel = 4500,
): StatProjection {
  const safeTargetLevel = clampLevel(targetLevel);
  const equipment = owned.equipment ?? [];

  const baseCurrent = getStatsAtLevel(catalog, owned.level);
  const baseTarget = getStatsAtLevel(catalog, safeTargetLevel);

  const current = applyEquipment(baseCurrent, equipment);
  const target = applyEquipment(baseTarget, equipment);

  const difference = subtractStats(target, current, safeTargetLevel - current.level);
  const equipmentImpact = subtractStats(target, baseTarget, safeTargetLevel);

  return {
    current,
    target,
    difference,
    equipmentImpact,
  };
}
