import { getPhoneInfo, Phone } from '../utils/phone';
import { compareVersions } from './ota';

const RELEASE_URL = 'https://api.github.com/repos/cric1/tracking-diary/releases/latest';
const TRUSTED_PREFIX = 'https://github.com/cric1/tracking-diary/releases/download/';

export interface ApkRelease {
  version: string;
  url: string;
  sha256: string;
}

/** Refuse une version sans somme SHA-256 ou hors du dépôt officiel. */
export function parseRelease(raw: unknown): ApkRelease | null {
  if (!raw || typeof raw !== 'object') return null;
  const { tag_name: tag, assets } = raw as { tag_name?: unknown; assets?: unknown };
  if (typeof tag !== 'string' || !/^v\d+(\.\d+)*$/.test(tag) || !Array.isArray(assets)) return null;
  const apk = assets.find((a) => a?.name === 'tracking-diary.apk') as { browser_download_url?: unknown; digest?: unknown } | undefined;
  const url = apk?.browser_download_url;
  const sha256 = typeof apk?.digest === 'string' ? apk.digest.replace(/^sha256:/, '') : '';
  if (typeof url !== 'string' || !url.startsWith(TRUSTED_PREFIX) || !/^[0-9a-f]{64}$/.test(sha256)) return null;
  return { version: tag.slice(1), url, sha256 };
}

/** APK plus récent que celui installé, s'il y en a un et si cette app sait l'installer. */
export async function checkForApk(): Promise<ApkRelease | null> {
  const info = await getPhoneInfo();
  if (!info?.apkVersion) return null;
  try {
    const res = await fetch(RELEASE_URL, { cache: 'no-store' });
    const release = res.ok ? parseRelease(await res.json()) : null;
    return release && compareVersions(release.version, info.apkVersion) > 0 ? release : null;
  } catch {
    return null;
  }
}

const ERRORS: Record<string, string> = {
  permission: 'Activez « Autoriser cette source », puis revenez ici. Si le réglage est grisé, il se débloque dans Family Link.',
  download: 'Téléchargement interrompu. Réessayez avec une connexion internet.',
  checksum: 'Fichier refusé : il ne correspond pas à la version publiée.',
  cancelled: 'Installation annulée.',
  blocked: 'Ce téléphone bloque l’installation (Family Link ou Play Protect).',
  storage: 'Il manque de place sur le téléphone.'
};

/** Ne revient qu'en cas d'échec, avec le message à afficher : sinon Android ferme et remplace l'app. */
export async function installApk({ url, sha256 }: ApkRelease): Promise<string> {
  try {
    await Phone.installApk({ url, sha256 });
    return '';
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code === 'permission') await Phone.openSettings({ page: 'install' }).catch(() => {});
    return ERRORS[code] ?? 'L’installation n’a pas fonctionné. Réessayez.';
  }
}
