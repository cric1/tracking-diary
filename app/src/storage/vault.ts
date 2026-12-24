import type {
  AppData,
  ColorMode,
  FlowId,
  JournalEntry,
  MoodId,
  PainId,
  PeriodRecord,
  PillConfig,
  ReliefId,
  SignId,
  ThemeId
} from '../types/cycle';

const PIN_PBKDF2_ITERATIONS = 100_000;
const BACKUP_PBKDF2_ITERATIONS = 120_000;

export const SNAPSHOTS_STORAGE_KEY = 'tracking_diary_snapshots_v1';
const MAX_SNAPSHOTS = 5;
const MIN_SNAPSHOT_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_THEMES = new Set<ThemeId>(['rose', 'sauge', 'bleu', 'jaune']);
const VALID_COLOR_MODES = new Set<ColorMode>(['light', 'dark', 'auto']);
const VALID_MOODS = new Set<MoodId>(['joie', 'calme', 'fatigue', 'irritee', 'triste']);
const VALID_FLOWS = new Set<FlowId>(['aucun', 'traces', 'leger', 'moyen', 'abondant']);
const VALID_PAINS = new Set<PainId>(['crampes', 'dos', 'tete', 'seins', 'ballonnements']);
const VALID_RELIEFS = new Set<ReliefId>(['medicament', 'chaleur', 'repos', 'mouvement', 'massage', 'rien']);
const VALID_SIGNS = new Set<SignId>([
  'acne',
  'nausees',
  'fringales',
  'sommeil',
  'energie',
  'anxiete',
  'concentration',
  'libido',
  'transit',
  'caillots',
  'bouffees'
]);

export interface RecoverySnapshotMeta {
  id: string;
  createdAt: string;
  periodsCount: number;
  journalCount: number;
}

interface StoredRecoverySnapshot extends RecoverySnapshotMeta {
  data: AppData;
}

interface VerifiedBackupEnvelope {
  app: 'tracking-diary';
  alg: 'AES-256-GCM';
  v: 2;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  sha256: string;
  data: string;
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

function constantTimeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(a), enc.encode(b));
}

async function derivePinBits(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    baseKey,
    256
  );
  return new Uint8Array(bits);
}

/**
 * Hashes a user PIN using Web Crypto PBKDF2-SHA256 (100,000 iterations)
 * with a cryptographically random 16-byte salt (base64 encoded).
 */
export async function hashPin(pin: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePinBits(pin, saltBytes);
  return {
    hash: toBase64(derived),
    salt: toBase64(saltBytes)
  };
}

/**
 * Verifies a PIN against a stored base64 PBKDF2 hash and salt
 * using a constant-time byte comparison.
 */
export async function verifyPin(pin: string, hash: string, salt: string): Promise<boolean> {
  if (!pin || !hash || !salt) return false;
  try {
    const saltBytes = fromBase64(salt);
    const expectedBytes = fromBase64(hash);
    if (saltBytes.length === 0 || expectedBytes.length === 0) return false;
    const derivedBytes = await derivePinBits(pin, saltBytes);
    return constantTimeEqualBytes(derivedBytes, expectedBytes);
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizePeriods(rawPeriods: unknown, fallback: PeriodRecord[]): PeriodRecord[] {
  if (!Array.isArray(rawPeriods)) return fallback;
  const valid: PeriodRecord[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < rawPeriods.length; i++) {
    const item = rawPeriods[i];
    if (!isRecord(item) || !isIsoDate(item.startDate)) continue;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `period-${i + 1}`;
    while (seenIds.has(id)) {
      id = `${id}-${i + 1}`;
    }
    seenIds.add(id);

    const record: PeriodRecord = {
      id,
      startDate: item.startDate
    };
    if (isIsoDate(item.endDate) && item.endDate >= item.startDate) {
      record.endDate = item.endDate;
    }
    valid.push(record);
  }
  return valid;
}

function sanitizeJournal(
  rawJournal: unknown,
  fallback: Record<string, JournalEntry>
): Record<string, JournalEntry> {
  if (!isRecord(rawJournal)) return fallback;
  const result: Record<string, JournalEntry> = {};
  for (const [key, value] of Object.entries(rawJournal)) {
    if (!isRecord(value)) continue;
    const date = isIsoDate(value.date) ? value.date : isIsoDate(key) ? key : null;
    if (!date) continue;

    const mood =
      typeof value.mood === 'string' && VALID_MOODS.has(value.mood as MoodId)
        ? (value.mood as MoodId)
        : undefined;
    const flow =
      typeof value.flow === 'string' && VALID_FLOWS.has(value.flow as FlowId)
        ? (value.flow as FlowId)
        : 'aucun';
    const pains = Array.isArray(value.pains)
      ? Array.from(
          new Set(
            value.pains.filter(
              (p): p is PainId => typeof p === 'string' && VALID_PAINS.has(p as PainId)
            )
          )
        )
      : [];
    const signs = Array.isArray(value.signs)
      ? Array.from(
          new Set(
            value.signs.filter(
              (s): s is SignId => typeof s === 'string' && VALID_SIGNS.has(s as SignId)
            )
          )
        )
      : [];
    const reliefs = Array.isArray(value.reliefs)
      ? Array.from(
          new Set(
            value.reliefs.filter(
              (r): r is ReliefId => typeof r === 'string' && VALID_RELIEFS.has(r as ReliefId)
            )
          )
        )
      : [];
    const customSigns = Array.isArray(value.customSigns)
      ? Array.from(
          new Set(
            value.customSigns
              .filter((s): s is string => typeof s === 'string')
              .map((s) => s.trim())
              .filter(Boolean)
          )
        )
      : undefined;

    const entry: JournalEntry = {
      date,
      flow,
      pains,
      painIntensity: clampInt(value.painIntensity, 0, 10, 0),
      signs,
      note: typeof value.note === 'string' ? value.note : '',
      updatedAt:
        typeof value.updatedAt === 'string' && value.updatedAt.trim()
          ? value.updatedAt
          : new Date().toISOString()
    };
    if (mood !== undefined) entry.mood = mood;
    if (reliefs.length > 0) entry.reliefs = reliefs;
    if (customSigns && customSigns.length > 0) entry.customSigns = customSigns;

    result[date] = entry;
  }
  return result;
}

function sanitizeSound(raw: unknown): PillConfig['alarmSound'] {
  if (!isRecord(raw) || typeof raw.uri !== 'string' || !raw.uri.startsWith('content://')) return undefined;
  return { uri: raw.uri, name: typeof raw.name === 'string' ? raw.name.slice(0, 80) : '' };
}

function sanitizePill(rawPill: unknown, fallback: PillConfig): PillConfig {
  if (!isRecord(rawPill)) return fallback;
  const takenDates = Array.isArray(rawPill.takenDates)
    ? Array.from(new Set(rawPill.takenDates.filter(isIsoDate))).sort()
    : fallback.takenDates;

  const alarmSound = sanitizeSound(rawPill.alarmSound);

  return {
    ...(alarmSound ? { alarmSound } : {}),
    enabled: typeof rawPill.enabled === 'boolean' ? rawPill.enabled : fallback.enabled,
    reminderMinutes: clampInt(rawPill.reminderMinutes, 0, 23 * 60 + 59, fallback.reminderMinutes),
    dailyActive:
      typeof rawPill.dailyActive === 'boolean' ? rawPill.dailyActive : fallback.dailyActive,
    alarm: typeof rawPill.alarm === 'boolean' ? rawPill.alarm : fallback.alarm,
    snooze30Min:
      typeof rawPill.snooze30Min === 'boolean' ? rawPill.snooze30Min : fallback.snooze30Min,
    discreetNotification:
      typeof rawPill.discreetNotification === 'boolean'
        ? rawPill.discreetNotification
        : fallback.discreetNotification,
    discreetText:
      typeof rawPill.discreetText === 'string' ? rawPill.discreetText : fallback.discreetText,
    refillReminder:
      typeof rawPill.refillReminder === 'boolean'
        ? rawPill.refillReminder
        : fallback.refillReminder,
    activePills: clampInt(rawPill.activePills, 1, 90, fallback.activePills),
    placeboPills: clampInt(rawPill.placeboPills, 0, 30, fallback.placeboPills),
    packStartDate: isIsoDate(rawPill.packStartDate) ? rawPill.packStartDate : fallback.packStartDate,
    takenDates
  };
}

/**
 * Safely validates and migrates arbitrary parsed storage data into a valid AppData object.
 * Preserves valid periods, journal entries, pill config, and settings, migrates legacy
 * `appLockPin` values gracefully, and never throws on corrupt or partial data.
 */
export function validateAndMigrateData(raw: unknown, fallbackFactory: () => AppData): AppData {
  const fallback = fallbackFactory();
  if (!isRecord(raw)) return fallback;

  const rawSettings = isRecord(raw.settings) ? raw.settings : null;
  const settings: AppData['settings'] = { ...fallback.settings };

  if (rawSettings) {
    if (typeof rawSettings.onboardingDone === 'boolean') {
      settings.onboardingDone = rawSettings.onboardingDone;
    }
    settings.defaultCycleLength = clampInt(
      rawSettings.defaultCycleLength,
      18,
      60,
      fallback.settings.defaultCycleLength
    );
    settings.defaultPeriodLength = clampInt(
      rawSettings.defaultPeriodLength,
      1,
      15,
      fallback.settings.defaultPeriodLength
    );
    if (typeof rawSettings.theme === 'string' && VALID_THEMES.has(rawSettings.theme as ThemeId)) {
      settings.theme = rawSettings.theme as ThemeId;
    }
    if (
      typeof rawSettings.colorMode === 'string' &&
      VALID_COLOR_MODES.has(rawSettings.colorMode as ColorMode)
    ) {
      settings.colorMode = rawSettings.colorMode as ColorMode;
    }
    if (typeof rawSettings.periodReminder2Days === 'boolean') {
      settings.periodReminder2Days = rawSettings.periodReminder2Days;
    }
    if (typeof rawSettings.cloudBackupEnabled === 'boolean') {
      settings.cloudBackupEnabled = rawSettings.cloudBackupEnabled;
    }
    if (typeof rawSettings.lastBackupAt === 'string' && rawSettings.lastBackupAt.trim()) {
      settings.lastBackupAt = rawSettings.lastBackupAt;
    }
    if (Array.isArray(rawSettings.customSignTags)) {
      settings.customSignTags = Array.from(
        new Set(
          rawSettings.customSignTags
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim())
            .filter(Boolean)
        )
      );
    }
    if (isIsoDate(rawSettings.lastBackupIso)) settings.lastBackupIso = rawSettings.lastBackupIso;
    if (typeof rawSettings.showOvulation === 'boolean') settings.showOvulation = rawSettings.showOvulation;
    if (typeof rawSettings.showPhases === 'boolean') settings.showPhases = rawSettings.showPhases;
    if (typeof rawSettings.journalReminderMinutes === 'number') {
      settings.journalReminderMinutes = clampInt(rawSettings.journalReminderMinutes, 0, 1439, 20 * 60);
    }

    // PIN haché, ou ancien PIN en clair (haché ensuite au démarrage)
    const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const hash = text(rawSettings.appLockHash);
    const salt = text(rawSettings.appLockSalt);
    const legacyPin = text(rawSettings.appLockPin);
    const hasHashedPin = Boolean(hash && salt);
    const hasLegacyPin = Boolean(legacyPin);
    delete settings.appLockPin;
    if (hasHashedPin) {
      settings.appLockHash = hash;
      settings.appLockSalt = salt;
    } else if (hasLegacyPin) {
      settings.appLockPin = legacyPin;
    }

    if (typeof rawSettings.appLockEnabled === 'boolean') {
      // Never leave appLockEnabled=true if neither legacy PIN nor hashed PIN exists
      settings.appLockEnabled = rawSettings.appLockEnabled && (hasLegacyPin || hasHashedPin);
    }
    if (settings.appLockEnabled && rawSettings.appLockFingerprint === true) settings.appLockFingerprint = true;
  }

  return {
    version: typeof raw.version === 'number' && Number.isFinite(raw.version) ? raw.version : fallback.version,
    periods: sanitizePeriods(raw.periods, fallback.periods),
    journal: sanitizeJournal(raw.journal, fallback.journal),
    pill: sanitizePill(raw.pill, fallback.pill),
    settings
  };
}

function readStoredSnapshots(): StoredRecoverySnapshot[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is StoredRecoverySnapshot =>
        isRecord(s) &&
        typeof s.id === 'string' &&
        typeof s.createdAt === 'string' &&
        typeof s.periodsCount === 'number' &&
        typeof s.journalCount === 'number' &&
        isRecord(s.data)
    );
  } catch {
    return [];
  }
}

/**
 * Saves a rolling recovery snapshot in localStorage (max 5 snapshots,
 * rate-limited to at most 1 every 10 minutes unless `force` is true).
 */
export function saveRecoverySnapshot(data: AppData, force = false): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const existing = readStoredSnapshots();
    const now = Date.now();

    if (!force && existing.length > 0) {
      const latestTs = Date.parse(existing[0].createdAt);
      if (Number.isFinite(latestTs) && now - latestTs < MIN_SNAPSHOT_INTERVAL_MS) {
        return;
      }
    }

    const clonedData = JSON.parse(JSON.stringify(data)) as AppData;
    const snapshot: StoredRecoverySnapshot = {
      id: `snap-${now}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date(now).toISOString(),
      periodsCount: Array.isArray(clonedData.periods) ? clonedData.periods.length : 0,
      journalCount: isRecord(clonedData.journal) ? Object.keys(clonedData.journal).length : 0,
      data: clonedData
    };

    const next = [snapshot, ...existing].slice(0, MAX_SNAPSHOTS);
    localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or unavailable localStorage errors
  }
}

/** Efface tous les points de récupération (« Tout effacer » doit réellement tout effacer). */
export function clearRecoverySnapshots(): void {
  try {
    localStorage.removeItem(SNAPSHOTS_STORAGE_KEY);
  } catch {
    // Stockage indisponible
  }
}

/**
 * Lists metadata for all available rolling recovery snapshots (newest first).
 */
export function listRecoverySnapshots(): RecoverySnapshotMeta[] {
  return readStoredSnapshots().map(({ id, createdAt, periodsCount, journalCount }) => ({
    id,
    createdAt,
    periodsCount,
    journalCount
  }));
}

/**
 * Restores a deep-cloned AppData snapshot by its ID, or returns null if not found.
 */
export function restoreRecoverySnapshot(id: string): AppData | null {
  if (!id) return null;
  const found = readStoredSnapshots().find((s) => s.id === id);
  if (!found) return null;
  try {
    return JSON.parse(JSON.stringify(found.data)) as AppData;
  } catch {
    return null;
  }
}

/**
 * Computes the lowercase hexadecimal SHA-256 digest of a UTF-8 string.
 */
export async function computeSha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  let hex = '';
  for (let i = 0; i < digest.length; i++) {
    hex += digest[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function deriveBackupKey(
  passphrase: string,
  salt: Uint8Array,
  iterations = BACKUP_PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts AppData with AES-256-GCM and embeds a SHA-256 integrity checksum
 * that is verified upon decryption.
 */
export async function encryptVerifiedBackup(data: AppData, passphrase: string): Promise<string> {
  if (!passphrase) {
    throw new Error('Passphrase is required for encrypted backup');
  }
  const plaintext = JSON.stringify(data);
  const sha256 = await computeSha256Hex(plaintext);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(passphrase, salt, BACKUP_PBKDF2_ITERATIONS);

  const innerPayload = JSON.stringify({ sha256, data });
  const encoded = new TextEncoder().encode(innerPayload);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoded)
  );

  const envelope: VerifiedBackupEnvelope = {
    app: 'tracking-diary',
    alg: 'AES-256-GCM',
    v: 2,
    kdf: 'PBKDF2-SHA256',
    iterations: BACKUP_PBKDF2_ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    sha256,
    data: toBase64(cipher)
  };
  return JSON.stringify(envelope);
}

/**
 * Decrypts a verified AES-256-GCM backup payload and verifies its embedded
 * SHA-256 integrity checksum. Throws on wrong passphrase or tampered payload.
 */
export async function decryptVerifiedBackup(payload: string, passphrase: string): Promise<AppData> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new Error('Invalid backup format: malformed JSON');
  }

  if (
    !isRecord(parsed) ||
    typeof parsed.salt !== 'string' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.data !== 'string' ||
    typeof parsed.sha256 !== 'string'
  ) {
    throw new Error('Invalid backup format: missing required fields');
  }

  const iterations =
    typeof parsed.iterations === 'number' && Number.isFinite(parsed.iterations) && parsed.iterations >= 10_000
      ? Math.round(parsed.iterations)
      : BACKUP_PBKDF2_ITERATIONS;

  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const cipher = fromBase64(parsed.data);
  const key = await deriveBackupKey(passphrase, salt, iterations);

  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    cipher as BufferSource
  );
  const decoded = new TextDecoder().decode(plainBuf);
  const inner = JSON.parse(decoded) as unknown;

  if (!isRecord(inner) || typeof inner.sha256 !== 'string' || !isRecord(inner.data)) {
    throw new Error('Invalid backup payload structure');
  }

  const recomputed = await computeSha256Hex(JSON.stringify(inner.data));
  if (
    !constantTimeEqualStrings(recomputed, inner.sha256) ||
    !constantTimeEqualStrings(recomputed, parsed.sha256)
  ) {
    throw new Error('Backup integrity verification failed (SHA-256 mismatch)');
  }

  return inner.data as unknown as AppData;
}

/** Lit les sauvegardes v1 (premières versions de l'app, sans somme de contrôle). */
export async function decryptLegacyBackup(payload: string, passphrase: string): Promise<unknown> {
  const parsed = JSON.parse(payload) as { salt: string; iv: string; data: string };
  const key = await deriveBackupKey(passphrase, fromBase64(parsed.salt), 120_000);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(parsed.iv) as BufferSource },
    key,
    fromBase64(parsed.data) as BufferSource
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
