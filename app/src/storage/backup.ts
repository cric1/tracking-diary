import type { AppData } from '../types/cycle';
import { createInitialData } from './store';
import { decryptLegacyBackup, decryptVerifiedBackup, validateAndMigrateData } from './vault';

export class BackupError extends Error {}

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Vrai si le contenu est une sauvegarde chiffrée (donc une phrase secrète est nécessaire). */
export function isEncryptedBackup(text: string): boolean {
  try {
    const p: unknown = JSON.parse(text);
    return isRecord(p) && typeof p.iv === 'string' && typeof p.data === 'string';
  } catch {
    return false;
  }
}

/**
 * Lit une sauvegarde chiffrée (v1 ou v2) ou un export JSON lisible, puis valide chaque champ.
 * Les messages d'erreur sont destinés à l'écran.
 */
export async function readBackup(text: string, passphrase: string): Promise<AppData> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Tracking Diary.');
  }
  if (!isRecord(parsed)) throw new BackupError('Ce fichier n’est pas une sauvegarde Tracking Diary.');

  let raw: unknown = parsed;
  if (isEncryptedBackup(text)) {
    if (!passphrase) throw new BackupError('Entrez la phrase secrète de cette sauvegarde.');
    try {
      raw =
        typeof parsed.sha256 === 'string'
          ? await decryptVerifiedBackup(text, passphrase)
          : await decryptLegacyBackup(text, passphrase);
    } catch {
      throw new BackupError('Phrase secrète incorrecte ou fichier abîmé.');
    }
  }
  if (!isRecord(raw) || !Array.isArray(raw.periods) || !isRecord(raw.settings)) {
    throw new BackupError('Ce fichier n’est pas une sauvegarde Tracking Diary.');
  }
  const data = validateAndMigrateData(raw, () => createInitialData());
  return { ...data, settings: { ...data.settings, onboardingDone: true } };
}

/** Restaure le contenu sans toucher au verrouillage : une sauvegarde ne doit ni l'enlever ni le changer. */
export function mergeRestored(current: AppData, restored: AppData): AppData {
  const { appLockEnabled, appLockHash, appLockSalt, appLockFingerprint } = current.settings;
  return {
    ...restored,
    settings: {
      ...restored.settings,
      onboardingDone: true,
      appLockPin: undefined,
      appLockEnabled,
      appLockHash,
      appLockSalt,
      appLockFingerprint
    }
  };
}
