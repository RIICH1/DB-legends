import type { AccountState, BackupPayload, OwnedCharacter } from '../types';

const DB_NAME = 'legends-coach-db';
const DB_VERSION = 1;
const STORE_ROSTER = 'roster';
const STORE_META = 'meta';
const ACCOUNT_KEY = 'account';

export function getDefaultAccount(): AccountState {
  return {
    profileName: 'Mi Cuenta DBL',
    mainTag: 'Saiyajin',
    focusMode: 'pvp',
    lastBackupAt: null,
    completedTasksByDate: {},
    updatedAt: new Date().toISOString(),
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible en este navegador'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ROSTER)) {
        db.createObjectStore(STORE_ROSTER, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error al abrir IndexedDB'));
  });
}

export async function loadAllData(): Promise<{
  account: AccountState;
  roster: OwnedCharacter[];
}> {
  const db = await openDatabase();

  const [account, roster] = await Promise.all([
    new Promise<AccountState>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(ACCOUNT_KEY);
      req.onsuccess = () => {
        const val = req.result as AccountState | undefined;
        resolve(val ? { ...getDefaultAccount(), ...val } : getDefaultAccount());
      };
      req.onerror = () => reject(req.error);
    }),
    new Promise<OwnedCharacter[]>((resolve, reject) => {
      const tx = db.transaction(STORE_ROSTER, 'readonly');
      const req = tx.objectStore(STORE_ROSTER).getAll();
      req.onsuccess = () => {
        const raw = (req.result as Partial<OwnedCharacter>[]) ?? [];
        const normalized: OwnedCharacter[] = raw
          .filter((item): item is Partial<OwnedCharacter> & { id: string } => typeof item.id === 'string')
          .map((item) => ({
            id: item.id,
            stars: typeof item.stars === 'number' ? item.stars : 5,
            zenkai: typeof item.zenkai === 'number' ? item.zenkai : 0,
            level: typeof item.level === 'number' ? item.level : 2500,
            equipment: Array.isArray(item.equipment) ? item.equipment : [],
            artsBoost: Boolean(item.artsBoost),
            notes: typeof item.notes === 'string' ? item.notes : '',
            updatedAt:
              typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
          }));
        resolve(normalized);
      };
      req.onerror = () => reject(req.error);
    }),
  ]);

  db.close();
  return { account, roster };
}

export async function saveAccount(account: AccountState): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(
      { ...account, updatedAt: new Date().toISOString() },
      ACCOUNT_KEY,
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function upsertRosterUnit(unit: OwnedCharacter): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ROSTER, 'readwrite');
    tx.objectStore(STORE_ROSTER).put({ ...unit, updatedAt: new Date().toISOString() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteRosterUnit(id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ROSTER, 'readwrite');
    tx.objectStore(STORE_ROSTER).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function replaceAllData(payload: BackupPayload): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_ROSTER], 'readwrite');
    const rosterStore = tx.objectStore(STORE_ROSTER);
    rosterStore.clear();
    for (const unit of payload.roster) {
      rosterStore.put(unit);
    }
    tx.objectStore(STORE_META).put(
      { ...getDefaultAccount(), ...payload.account, updatedAt: new Date().toISOString() },
      ACCOUNT_KEY,
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearAllData(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_ROSTER], 'readwrite');
    tx.objectStore(STORE_ROSTER).clear();
    tx.objectStore(STORE_META).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
