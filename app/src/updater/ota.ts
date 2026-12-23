import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

/** Injectée par la CI (VITE_APP_VERSION) ; le bundle connaît ainsi sa propre version, même intégré à l'APK. */
export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION ?? '1.0.0';
const MANIFEST_URL = 'https://cric1.github.io/tracking-diary/ota/latest.json';
const TRUSTED_PREFIX = 'https://cric1.github.io/tracking-diary/ota/';

export interface OtaManifest {
  version: string;
  url: string;
  checksum?: string;
}

export interface OtaResult {
  status: 'up_to_date' | 'ready' | 'web_only' | 'error';
  message: string;
  /** Présents quand une version est téléchargée et prête. */
  bundleId?: string;
  version?: string;
}

/** Compare deux versions « a.b.c » : > 0 si `a` est plus récente. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Refuse tout manifeste incomplet, sans somme SHA-256 ou pointant hors du dépôt officiel. */
export function parseManifest(raw: unknown): Required<OtaManifest> | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<OtaManifest>;
  if (typeof m.version !== 'string' || !/^\d+(\.\d+)*$/.test(m.version)) return null;
  if (typeof m.url !== 'string' || !m.url.startsWith(TRUSTED_PREFIX)) return null;
  if (typeof m.checksum !== 'string' || !/^[0-9a-f]{64}$/.test(m.checksum)) return null;
  return { version: m.version, url: m.url, checksum: m.checksum };
}

/**
 * Confirme que ce bundle fonctionne. À appeler seulement une fois l'app réellement affichée :
 * sans cet appel, la version précédente est restaurée automatiquement.
 */
export async function confirmBundleWorks(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Plugin absent
  }
}

const TRIES_KEY = 'tracking_diary_ota_essais';
const MAX_TRIES = 3;

function readTries(version: string): number {
  try {
    const saved = JSON.parse(localStorage.getItem(TRIES_KEY) ?? '{}') as { version?: string; tries?: number };
    return saved.version === version ? (saved.tries ?? 0) : 0;
  } catch {
    return 0;
  }
}

let inFlight: Promise<OtaResult> | null = null;

/**
 * Télécharge et vérifie une nouvelle version. L'app se recharge ensuite dès qu'elle est au repos
 * (voir `canInstallNow`) ; sinon, la version s'active au prochain passage en arrière-plan.
 */
export function checkForUpdate(): Promise<OtaResult> {
  inFlight ??= runCheck().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runCheck(): Promise<OtaResult> {
  if (!Capacitor.isNativePlatform()) {
    return { status: 'web_only', message: 'Les mises à jour s’appliquent sur l’app Android installée.' };
  }
  try {
    const res = await fetch(`${MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { status: 'error', message: 'Serveur de mise à jour injoignable.' };
    const manifest = parseManifest(await res.json());
    if (!manifest) return { status: 'error', message: 'Mise à jour refusée : fichier de version invalide.' };

    if (compareVersions(manifest.version, APP_VERSION) <= 0) {
      return { status: 'up_to_date', message: `Vous avez la dernière version (${APP_VERSION}).` };
    }

    const { bundles } = await CapacitorUpdater.list();
    const existing = bundles.find(
      (b) => b.version === manifest.version && (b.status === 'success' || b.status === 'pending')
    );
    if (!existing) {
      // Une version qui ne démarre pas est retirée par le plugin : ne pas la retélécharger sans fin
      const tries = readTries(manifest.version);
      if (tries >= MAX_TRIES) {
        return { status: 'error', message: `La version ${manifest.version} ne fonctionne pas ici. La prochaine sera essayée.` };
      }
      localStorage.setItem(TRIES_KEY, JSON.stringify({ version: manifest.version, tries: tries + 1 }));
    }
    const bundle = existing ?? (await CapacitorUpdater.download(manifest));
    await CapacitorUpdater.next({ id: bundle.id });
    return {
      status: 'ready',
      message: `Version ${manifest.version} prête : elle s’activera quand vous quitterez l’app.`,
      bundleId: bundle.id,
      version: manifest.version
    };
  } catch {
    return { status: 'error', message: 'Vérification impossible. Réessayez avec une connexion internet.' };
  }
}

const APPLIED_KEY = 'tracking_diary_ota_appliquee';
/** Temps sans toucher l'écran avant de recharger l'app. */
export const IDLE_BEFORE_INSTALL_MS = 4000;

/** Vrai seulement si recharger l'app n'interrompt rien et ne redemande pas un code déjà entré. */
export function canInstallNow(s: { onHome: boolean; somethingOpen: boolean; visible: boolean; idleMs: number; codeAlreadyEntered: boolean }): boolean {
  return s.onHome && !s.somethingOpen && s.visible && !s.codeAlreadyEntered && s.idleMs >= IDLE_BEFORE_INSTALL_MS;
}

/** Une version n'est rechargée automatiquement qu'une fois : aucun risque de rechargements en boucle. */
export function alreadyApplied(version: string): boolean {
  try {
    return localStorage.getItem(APPLIED_KEY) === version;
  } catch {
    return true;
  }
}

/** Active la version prête et recharge l'app. En cas d'échec, elle reste prévue pour l'arrière-plan. */
export async function installNow(bundleId: string, version: string): Promise<void> {
  try {
    localStorage.setItem(APPLIED_KEY, version);
    await CapacitorUpdater.set({ id: bundleId });
  } catch {
    // La version précédente continue de fonctionner
  }
}

/** Vrai une seule fois, au premier démarrage qui suit un rechargement réussi. */
export function justUpdated(): boolean {
  try {
    const key = `${APPLIED_KEY}_vue`;
    if (localStorage.getItem(APPLIED_KEY) !== APP_VERSION || localStorage.getItem(key) === APP_VERSION) return false;
    localStorage.setItem(key, APP_VERSION);
    return true;
  } catch {
    return false;
  }
}
