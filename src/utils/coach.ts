import type {
  AccountState,
  CatalogCharacter,
  EvaluatedUnit,
  FocusMode,
  OwnedCharacter,
} from '../types';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysSinceBackup(lastBackupAt: string | null): number | null {
  if (!lastBackupAt) return null;
  const ms = Date.now() - new Date(lastBackupAt).getTime();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
}

export function isBackupOverdue(lastBackupAt: string | null, rosterCount: number): boolean {
  if (rosterCount === 0) return false;
  const days = getDaysSinceBackup(lastBackupAt);
  return days === null || days >= 7;
}

export function computeStarLabel(stars: number): { yellow: number; red: number } {
  const clamped = Math.max(1, Math.min(14, Math.round(stars)));
  if (clamped <= 7) {
    return { yellow: clamped, red: 0 };
  }
  const red = clamped - 7;
  return { yellow: 7 - red, red };
}

export function evaluateUnit(
  catalog: CatalogCharacter,
  owned: OwnedCharacter,
  mainTag: string,
  focusMode: FocusMode,
): EvaluatedUnit {
  // Base meta adjusted by stars, zenkai, arts boost, and tag synergy
  const starDelta =
    catalog.rarity === 'ULTRA'
      ? Math.min(10, Math.max(-10, (owned.stars - 5) * 1.4))
      : Math.min(14, Math.max(-14, (owned.stars - 6) * 2.1));

  let zenkaiBonus = 0;
  if (catalog.zenkaiAvailable) {
    if (owned.zenkai === 7) zenkaiBonus = 10;
    else if (owned.zenkai >= 4) zenkaiBonus = 2;
    else zenkaiBonus = -18;
  }

  const artsBonus = owned.artsBoost ? 3 : 0;
  const tagSynergy = catalog.tags.includes(mainTag) ? 4 : catalog.leaderFriendly ? 2 : 0;
  const modeAdjustment =
    focusMode === 'historia'
      ? catalog.id === 'sp-shallot'
        ? 10
        : 6
      : focusMode === 'coop'
        ? catalog.year >= 2024
          ? 4
          : 0
        : 0;

  const rawScore =
    catalog.baseMetaScore + starDelta + zenkaiBonus + artsBonus + tagSynergy + modeAdjustment;
  const powerScore = Math.max(15, Math.min(100, Math.round(rawScore)));

  let status: EvaluatedUnit['status'];
  let reason: string;

  if (catalog.zenkaiAvailable && owned.stars < 7) {
    status = 'evitar';
    reason = `Requiere 7★ para desbloquear Zenkai. Hoy tiene ${owned.stars}★ y rinde bajo en PvP.`;
  } else if (catalog.zenkaiAvailable && owned.zenkai < 7) {
    status = 'potenciar';
    reason = `Ya tiene estrellas suficientes: completá Zenkai (${owned.zenkai}/7) en el Rush para activarlo.`;
  } else if (catalog.baseMetaScore < 72 && focusMode === 'pvp') {
    status = 'evitar';
    reason = catalog.avoidNote ?? 'Superado en el meta actual. Ahorrá recursos para titulares 2024.';
  } else if (powerScore >= 86) {
    status = 'jugar';
    reason = catalog.tags.includes(mainTag)
      ? `Sinergia directa con ${mainTag}. Núcleo fuerte para hoy.`
      : catalog.leaderFriendly
        ? 'Rinde excelente en casilla Líder sin romper sinergias.'
        : catalog.coachNote;
  } else if (powerScore >= 72) {
    status = 'potenciar';
    reason =
      owned.stars < 6
        ? `Buena base, pero a ${owned.stars}★ le falta margen defensivo. Candidato a Multi-Z Power.`
        : catalog.coachNote;
  } else {
    status = 'banca';
    reason = catalog.avoidNote ?? 'Útil como Z-Ability o banca de apoyo mientras sumás titulares.';
  }

  return {
    catalog,
    owned,
    powerScore,
    status,
    reason,
  };
}

export function buildDailyPlan(
  catalog: CatalogCharacter[],
  roster: OwnedCharacter[],
  account: AccountState,
) {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const evaluated: EvaluatedUnit[] = [];

  for (const owned of roster) {
    const cat = byId.get(owned.id);
    if (!cat) continue;
    evaluated.push(evaluateUnit(cat, owned, account.mainTag, account.focusMode));
  }

  evaluated.sort((a, b) => b.powerScore - a.powerScore);

  const playToday = evaluated.filter((e) => e.status === 'jugar').slice(0, 3);
  const coreTeam = evaluated.slice(0, 3);
  const investPriority = evaluated
    .filter((e) => e.status === 'potenciar' || (e.catalog.rarity === 'LL' && e.owned.stars < 6 && e.catalog.baseMetaScore >= 88))
    .slice(0, 3);
  const avoidList = evaluated
    .filter((e) => e.status === 'evitar' || e.status === 'banca')
    .sort((a, b) => a.powerScore - b.powerScore)
    .slice(0, 4);

  const avgStars =
    roster.length > 0
      ? Number((roster.reduce((sum, u) => sum + u.stars, 0) / roster.length).toFixed(1))
      : 0;
  const zenkaiMaxCount = roster.filter((u) => u.zenkai === 7).length;
  const powerIndex =
    evaluated.length > 0
      ? Math.round(
          evaluated.slice(0, Math.min(6, evaluated.length)).reduce((s, e) => s + e.powerScore, 0) /
            Math.min(6, evaluated.length),
        )
      : 0;

  // Suggest top missing units matching user's main tag
  const ownedIds = new Set(roster.map((r) => r.id));
  const missingTargets = catalog
    .filter((c) => !ownedIds.has(c.id))
    .sort((a, b) => {
      const aScore = a.baseMetaScore + (a.tags.includes(account.mainTag) ? 8 : 0);
      const bScore = b.baseMetaScore + (b.tags.includes(account.mainTag) ? 8 : 0);
      return bScore - aScore;
    })
    .slice(0, 3);

  return {
    evaluated,
    playToday,
    coreTeam,
    investPriority,
    avoidList,
    missingTargets,
    stats: {
      ownedCount: roster.length,
      catalogCount: catalog.length,
      avgStars,
      zenkaiMaxCount,
      powerIndex,
      ultraCount: evaluated.filter((e) => e.catalog.rarity === 'ULTRA').length,
      llCount: evaluated.filter((e) => e.catalog.rarity === 'LL').length,
    },
  };
}
