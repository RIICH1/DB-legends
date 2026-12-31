export type ElementType = 'RED' | 'YEL' | 'PUR' | 'GRN' | 'BLU' | 'LGT';

export type RarityType = 'ULTRA' | 'LL' | 'SPARKING';

export type RoleType = 'Ataque' | 'Defensa' | 'Apoyo' | 'Ráfaga';

export type FocusMode = 'pvp' | 'coop' | 'historia';

export type AppTab = 'hoy' | 'caja' | 'cuenta';

export interface CatalogCharacter {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  element: ElementType;
  rarity: RarityType;
  role: RoleType;
  tags: string[];
  baseMetaScore: number; // 1–100
  year: number;
  zenkaiAvailable: boolean;
  leaderFriendly: boolean;
  zAbility: string;
  recommendedEquip: string;
  coachNote: string;
  avoidNote?: string;
  image?: string;
}

export interface OwnedCharacter {
  id: string;
  stars: number; // 1–14
  zenkai: number; // 0–7
  artsBoost: boolean;
  notes: string;
  updatedAt: string; // ISO
}

export interface DailyTask {
  id: string;
  title: string;
  detail: string;
  category: 'pvp' | 'recursos' | 'equipo' | 'evento';
}

export interface AccountState {
  profileName: string;
  mainTag: string;
  focusMode: FocusMode;
  lastBackupAt: string | null;
  completedTasksByDate: Record<string, string[]>;
  updatedAt: string;
}

export interface BackupPayload {
  app: 'legends-coach';
  version: 1;
  exportedAt: string;
  account: AccountState;
  roster: OwnedCharacter[];
}

export interface EvaluatedUnit {
  catalog: CatalogCharacter;
  owned: OwnedCharacter;
  powerScore: number; // computed 0–100+
  status: 'jugar' | 'potenciar' | 'banca' | 'evitar';
  reason: string;
}
