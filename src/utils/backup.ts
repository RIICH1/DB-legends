import type { AccountState, BackupPayload, Equipment, OwnedCharacter } from '../types';

function validateNumericRecord<K extends string>(
  raw: unknown,
  allowedKeys: readonly K[],
): Partial<Record<K, number>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: Partial<Record<K, number>> = {};
  let hasAny = false;
  for (const key of allowedKeys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = val;
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

function validateEquipmentList(raw: unknown): Equipment[] {
  if (!Array.isArray(raw)) return [];
  const fixedKeys = ['hp', 'strikeDamage', 'artsDamage', 'blastDamage', 'kiRecovery'] as const;
  const percentKeys = ['hp', 'strikeDamage', 'artsDamage', 'blastDamage'] as const;

  const list: Equipment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const eq = item as Record<string, unknown>;
    if (typeof eq.id !== 'string' || typeof eq.name !== 'string') continue;
    list.push({
      id: eq.id,
      name: eq.name,
      fixedBonuses: validateNumericRecord(eq.fixedBonuses, fixedKeys),
      percentBonuses: validateNumericRecord(eq.percentBonuses, percentKeys),
    });
  }
  return list.slice(0, 3);
}

export function createBackupPayload(
  account: AccountState,
  roster: OwnedCharacter[],
): BackupPayload {
  return {
    app: 'legends-coach',
    version: 1,
    exportedAt: new Date().toISOString(),
    account,
    roster,
  };
}

export async function exportBackupJson(
  payload: BackupPayload,
): Promise<{ method: 'share' | 'download'; fileName: string }> {
  const datePart = new Date().toISOString().slice(0, 10);
  const fileName = `legends-coach-backup-${datePart}.json`;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });

  // Try native Web Share API with file (great on Android/mobile browsers)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: 'application/json' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Respaldo Legends Coach',
          text: `Respaldo de MI CAJA (${payload.roster.length} personajes)`,
          files: [file],
        });
        return { method: 'share', fileName };
      }
    } catch (err) {
      // If user canceled share sheet, rethrow so UI doesn't mark backup complete falsely
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
    }
  }

  // Fallback: browser file download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { method: 'download', fileName };
}

export function validateBackupJson(rawText: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estructura de respaldo inválida.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.roster)) {
    throw new Error('El archivo no contiene la lista de personajes (roster).');
  }

  const validRoster: OwnedCharacter[] = [];
  for (const item of obj.roster) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    if (typeof entry.id !== 'string' || !entry.id.trim()) continue;
    validRoster.push({
      id: entry.id,
      stars: Math.max(1, Math.min(14, Number(entry.stars) || 5)),
      zenkai: Math.max(0, Math.min(7, Number(entry.zenkai) || 0)),
      level: Math.max(1000, Math.min(5000, Math.round(Number(entry.level) || 2500))),
      equipment: validateEquipmentList(entry.equipment),
      artsBoost: Boolean(entry.artsBoost),
      notes: typeof entry.notes === 'string' ? entry.notes : '',
      updatedAt:
        typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
    });
  }

  const rawAccount =
    obj.account && typeof obj.account === 'object'
      ? (obj.account as Record<string, unknown>)
      : {};

  const focusMode =
    rawAccount.focusMode === 'coop' || rawAccount.focusMode === 'historia'
      ? rawAccount.focusMode
      : 'pvp';

  const account: AccountState = {
    profileName:
      typeof rawAccount.profileName === 'string' && rawAccount.profileName.trim()
        ? rawAccount.profileName.trim()
        : 'Mi Cuenta DBL',
    mainTag:
      typeof rawAccount.mainTag === 'string' && rawAccount.mainTag.trim()
        ? rawAccount.mainTag.trim()
        : 'Saiyajin',
    focusMode,
    lastBackupAt:
      typeof rawAccount.lastBackupAt === 'string'
        ? rawAccount.lastBackupAt
        : typeof obj.exportedAt === 'string'
          ? obj.exportedAt
          : null,
    completedTasksByDate:
      rawAccount.completedTasksByDate && typeof rawAccount.completedTasksByDate === 'object'
        ? (rawAccount.completedTasksByDate as Record<string, string[]>)
        : {},
    updatedAt: new Date().toISOString(),
  };

  return {
    app: 'legends-coach',
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    account,
    roster: validRoster,
  };
}
