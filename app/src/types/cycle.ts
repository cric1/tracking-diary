export type PhaseId = 'regles' | 'folliculaire' | 'ovulation' | 'luteale';

export type MoodId = 'joie' | 'calme' | 'fatigue' | 'irritee' | 'triste';
export type FlowId = 'aucun' | 'traces' | 'leger' | 'moyen' | 'abondant';
export type PainId = 'crampes' | 'dos' | 'tete' | 'seins' | 'ballonnements';
export type SignId = 'acne' | 'nausees' | 'fringales' | 'sommeil' | 'energie';

export type ThemeId = 'rose' | 'sauge' | 'bleu' | 'jaune';
export type ColorMode = 'light' | 'dark' | 'auto';
export type TabId = 'accueil' | 'calendrier' | 'journal' | 'pilule' | 'reglages';

export interface PeriodRecord {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string;  // YYYY-MM-DD (undefined if ongoing)
}

export interface JournalEntry {
  date: string; // YYYY-MM-DD
  mood?: MoodId;
  flow: FlowId;
  pains: PainId[];
  painIntensity: number; // 0..10
  signs: SignId[];
  customSigns?: string[];
  note: string;
  updatedAt: string;
}

export interface PillConfig {
  enabled: boolean;
  reminderMinutes: number; // minutes from midnight, default 21*60 = 1260
  dailyActive: boolean;
  snooze30Min: boolean;
  discreetNotification: boolean;
  discreetText: string;
  refillReminder: boolean; // alert when 3 pills left
  activePills: number; // default 24
  placeboPills: number; // default 4
  packStartDate: string; // YYYY-MM-DD
  takenDates: string[]; // YYYY-MM-DD[]
}

export interface AppSettings {
  onboardingDone: boolean;
  defaultCycleLength: number; // e.g. 28
  defaultPeriodLength: number; // e.g. 5
  theme: ThemeId;
  colorMode?: ColorMode;
  periodReminder2Days: boolean;
  cloudBackupEnabled: boolean;
  lastBackupAt?: string;
  lastBackupIso?: string;
  appLockEnabled: boolean;
  appLockPin?: string;
  appLockHash?: string;
  appLockSalt?: string;
  customSignTags?: string[];
  otaManifestUrl?: string;
}

export interface AppData {
  version: number;
  periods: PeriodRecord[];
  journal: Record<string, JournalEntry>;
  pill: PillConfig;
  settings: AppSettings;
}

export interface PhaseInfo {
  id: PhaseId;
  nom: string;
  shortRange: string;
  startDay: number;
  endDay: number;
  color: string;
  bg: string;
  softBg: string;
  ink: string;
  summary: string;
  bodyNote: string;
  tip: string;
}

export interface CycleSnapshot {
  today: string;
  cycleDay: number;
  cycleLength: number;
  periodLength: number;
  isPeriodActive: boolean;
  activePeriodDay?: number;
  activePeriodId?: string;
  currentPhase: PhaseInfo;
  phases: PhaseInfo[];
  nextPeriodDate: string;
  daysUntilNextPeriod: number;
  ovulationDate: string;
  daysUntilOvulation: number;
  fertileStart: string;
  fertileEnd: string;
  predictionRangeDays: number; // +/- days uncertainty
  completedCyclesCount: number;
  regularityLabel: string;
}

export type CalendarDayKind =
  | 'period_logged'
  | 'period_predicted'
  | 'ovulation_predicted'
  | 'fertile_predicted'
  | 'none';

export interface SymptomTrend {
  label: string;
  detail: string;
  count: number;
}
