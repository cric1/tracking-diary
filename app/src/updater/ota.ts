import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const APP_BUNDLE_VERSION = '1.0.0';
export const DEFAULT_OTA_MANIFEST_URL =
  'https://cric1.github.io/tracking-diary/ota/latest.json';

export interface OtaManifest {
  version: string;
  url: string;
  notes?: string;
}

export interface OtaCheckResult {
  status: 'up_to_date' | 'updated' | 'web_only' | 'error';
  version?: string;
  message: string;
}

/**
 * À appeler dès le démarrage de l'app pour confirmer que le bundle actuel fonctionne
 * (évite le rollback automatique de sécurité).
 */
export async function initOta(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Ignore on non-native environments
  }
}

/**
 * Vérifie le manifeste OTA (JSON), télécharge le zip s'il y a une nouvelle version,
 * l'applique et recharge l'app sans réinstaller l'APK.
 */
export async function checkAndApplyOtaUpdate(
  manifestUrl?: string,
  autoReload = true
): Promise<OtaCheckResult> {
  if (!Capacitor.isNativePlatform()) {
    return {
      status: 'web_only',
      version: APP_BUNDLE_VERSION,
      message: 'Les mises à jour OTA s’appliquent sur l’app Android installée.'
    };
  }

  const targetUrl = (manifestUrl || DEFAULT_OTA_MANIFEST_URL).trim();

  try {
    const res = await fetch(`${targetUrl}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return {
        status: 'error',
        message: 'Impossible de joindre le serveur de mise à jour.'
      };
    }

    const manifest = (await res.json()) as OtaManifest;
    if (!manifest.version || !manifest.url) {
      return { status: 'error', message: 'Manifeste de mise à jour invalide.' };
    }

    const current = await CapacitorUpdater.current();
    const currentVer = current.bundle.version || APP_BUNDLE_VERSION;

    if (currentVer === manifest.version) {
      return {
        status: 'up_to_date',
        version: currentVer,
        message: `Votre app est à jour (${currentVer}).`
      };
    }

    const bundle = await CapacitorUpdater.download({
      url: manifest.url,
      version: manifest.version
    });

    await CapacitorUpdater.set({ id: bundle.id });
    if (autoReload) {
      await CapacitorUpdater.reload();
    }

    return {
      status: 'updated',
      version: manifest.version,
      message: `Mise à jour ${manifest.version} installée.`
    };
  } catch {
    return {
      status: 'error',
      message: 'Vérification impossible (vérifiez votre connexion ou l’URL OTA).'
    };
  }
}
